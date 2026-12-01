# Lite WASM, Freestanding Runtime, MIR, and LVM Implementation Plan

Status: **Agreed architectural direction and phased implementation plan, 2026-12-01**. This document specifies the concrete execution plan for bringing WebAssembly (`wasm32`) to LiteLang, eliminating `libc` dependencies in the C11 runtime, introducing Typed Structured MIR (`--frontend=v2`), retiring the legacy string-emitting compiler backends, and adding the unified Lite Virtual Machine (`LVM`).

See [compiler architecture and performance roadmap](lite://repo/compiler/architecture-roadmap.md) for the completed foundation phases (**#1–#4 + #6a**) and [compiler status and gaps](lite://doc/compiler/gaps) for the Phase 18 baseline.

---

## 1. Guiding Principles & Non-Negotiables

1. **Lean, zero-Emscripten WebAssembly:** Emit freestanding `wasm32-unknown-unknown` (`-nostdlib`, linear-memory allocator, tiny ~80–150 line JS loader) and `wasm32-wasi` targets. Never pull in heavy wrapper frameworks such as Emscripten.
2. **Zero broken playground commits:** The online playground and `--platform web` ([`builder.lt`](lite://repo/lib/lite/builder.lt)) stay 100% green across every commit. Legacy `emit-ts` and `emit-c` remain intact until Step 3 proves full parity on Direct `.wasm` and `MIR -> C11`.
3. **Zero `MIR -> TS` backend work:** Typed Structured MIR targets only the backends Lite is keeping long-term: **Direct `.wasm` (+ optional `.wat`)**, **C11**, and **LVM**.
4. **Zero throwaway engineering:**
   - Step 0 freestanding runtime primitives (allocator, UTF-8, `itoa`/`dtoa`, number parsing, freestanding math) run across Native C11, C11-to-WASM, Direct `.wasm`, and LVM.
   - Step 1 Public WASM In/Out ABI (`pub`/`#export`, `#extern`, Core ABI, generated `.js`/`.d.ts`, WIT mapping) carries forward unchanged into Step 3 Direct `.wasm`.
5. **Signed-by-default numeric alignment:** Core WebAssembly `i32`/`i64` values are sign-agnostic bit patterns, and JS `Int32`/`BigInt64` views match Lite's signed-by-default integer model with zero conversion overhead. Unsigned JS conversions (`>>> 0` / `BigInt.asUintN`) apply only at boundaries for explicit `UnsignedInt*` types.
6. **Keep C11 optimization and FFI power:** MIR preserves structured control flow, concrete record layouts, `SimdBus<BITS>` / `Simd<T, N>`, `#packed`/`#align`, and `#extern` declarations so `clang`/`gcc` `-O0`..`-O3`/`-Os` and native C FFI remain uncompromised.
7. **Clean `#intrinsic` vs. `#extern` separation (retiring `#host`):** Split today's overloaded `#host` marker into `#intrinsic` (compiler/MIR-owned CPU, memory, and layout primitives restricted to a dedicated compiler-trusted `lib/internal/*` location, imported only by `lib/type/*` and `lib/core/*`) and `#extern` (external C, WASI, WASM, or host library bindings).

---

## 2. Architecture Overview

```mermaid
flowchart LR
    subgraph Legacy["Legacy Pipeline (Frozen until Step 4)"]
        LFE["frontend*.lt (fused)"] --> LETS["emit-ts.lt (Playground until Step 3)"]
        LFE --> LEC["emit-c.lt (Step 0/1 Freestanding + wasm32)"]
        LEC --> CWASM["compiler.wasm + wasm32 apps"]
    end

    subgraph V2["v2 Pipeline (Steps 2-5)"]
        LEX["lexer.lt (Phase #5)"] --> AST["Arena AST"]
        AST --> TC["TypeCheck (SymbolTable + TypeCache)"]
        TC --> MIR["Typed Structured MIR + Opts"]
        MIR --> DWASM["Direct .wasm / .wat (Step 3)"]
        MIR --> MC["Lean C11 Backend (Step 3)"]
        MIR --> LVM["LVM Bytecode Engine (Step 5)"]
    end
```

---

## 3. Step 0 — Freestanding C11 Runtime (Ditch `libc` Core)

Moving algorithmic runtime support out of OS `libc` into deterministic freestanding Lite/C primitives benefits native C11 immediately (eliminating cross-platform `printf`/`strtod`/locale differences across macOS, Linux, and Windows) and makes `wasm32-unknown-unknown -nostdlib` possible without Emscripten.

### Measured `libc` Audit in `emit-c.lt`

An audit of [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) (11,821 lines) identifies **524** core `libc` call sites across four algorithmic/runtime categories plus **14** OS/VM/process/file sites (**538** total):

- **Allocator (144):** `malloc` (43), `calloc` (7), `realloc` (16), `free` (78).
- **Output / panic / exit (206):** `fprintf` (74), `printf` (52), `fwrite` (4), `exit` (75), `abort` (1).
- **Memory / string primitives (141):** `memcpy` (63), `memset` (31), `strcmp` (22), `strlen` (11), `memcmp` (10), `memmove` (4).
- **Formatting / parsing / sorting (33):** `snprintf` (24), `strtod` (6), `strtoll` (2), `qsort` (1).
- **OS / VM / process / file (14):** `mmap` (3), `mprotect` (5), `fork` (2), `fopen` (1), `fclose` (3), plus POSIX headers (`unistd.h`, `fcntl.h`, `sys/stat.h`, `dirent.h`, `poll.h`, `sys/wait.h`) and macOS CoreGraphics/Mach headers.

### Implementation Sub-Steps (Atomic Commit Order: `0.1 -> 0.2 -> 0.3 -> 0.4`)

Land each sub-step as an independent atomic commit with `./bin/lite test --fast` / `--full` and bootstrap fixed-point verification passing at every boundary:

- **0.1 Compiler-only freestanding headers & memory/string ops:**
  - Depend only on C11 compiler-provided freestanding headers (`<stdint.h>`, `<stdbool.h>`, `<stddef.h>`, `<stdalign.h>`, `<limits.h>`) in core runtime output.
  - Provide freestanding `lt_memcpy`, `lt_memmove`, `lt_memset`, `lt_memcmp`, `lt_strlen`, and `lt_strcmp` (with `__builtin_memcpy`/`__builtin_memset` fast paths when permitted, falling back to clean word/byte loops).
- **0.2 Deterministic freestanding allocator:**
  - Implement `lt_alloc`, `lt_calloc`, `lt_realloc`, and `lt_free` backed by a compact TLSF/segregated freelist allocator.
  - Back arena growth with `lt_host_mem_grow` (`__builtin_wasm_memory_grow` on `wasm32`, `mmap`/`VirtualAlloc` or thin native OS heap on macOS/Linux/Windows).
  - Add a linear-memory/`lt_alloc` fallback for `VmArena` and `SlotPool` guarded by `#if defined(__wasm__)` so `mmap`/`mprotect` are never emitted on `wasm32`.
- **0.3 Deterministic formatting, parsing, sorting & math:**
  - Replace `snprintf`, `strtod`, `strtoll`, and `qsort` with freestanding `lt_i64_to_str`, `lt_u64_to_str`, `lt_f64_to_str`, `lt_str_to_i64`, `lt_str_to_f64`, and `lt_sort`.
  - Match Lite's float formatting and parsing verification contracts exactly in `lt_f64_to_str` / `lt_str_to_f64` (shortest round-trip Dragonbox/Ryu-style decimal conversion, exact `NaN`/`Inf`/`-0.0` handling).
  - Provide a freestanding `libm` subset (`sin`, `cos`, `tan`, `pow`, `sqrt`, `floor`, `ceil`, `fabs`, `round`, `fmod`, `exp`, `log`) so math behavior is bit-for-bit identical across Native and WASM.
- **0.4 Thin platform edge adapter (~6 primitives):**
  - Route all I/O and process control through six small edge hooks:
    1. `lt_host_write(fd, ptr, len)` (stdout/stderr)
    2. `lt_host_read(fd, ptr, cap)` (stdin)
    3. `lt_host_exit(code)`
    4. `lt_host_panic(ptr, len)`
    5. `lt_host_clock_ns()`
    6. `lt_host_mem_grow(pages)`
  - Keep POSIX/Win32 file, process (`fork`/`pipe`/`poll`), and native canvas/GUI adapters cleanly guarded under `#if !defined(__wasm__)`, preserving full macOS, Linux, and Windows portability.

### Step 0 Verification Gate

- `./bin/lite test --full` passes with zero regressions across TS and C11.
- `./bin/lite bootstrap verify` confirms 3-generation fixed points on both targets.
- `./bin/lite corpus-parity` passes all corpus programs with identical stdout/stderr/exit status.
- Audit check confirms zero stray `libc` calls outside the thin `#if !defined(__wasm__)` platform edge.

---

## 4. Step 1 — Lean `C11 -> WASM` Target, Public WASM In/Out ABI, and `compiler.wasm`

Step 1 delivers immediate, real WebAssembly output across all 18 shipped language phases using the freestanding C11 backend, and validates Lite's external WASM boundary contract in real browsers and Node/WASI.

### 4.1 Build Targets & Toolchain

- Extend `TargetPlatform` and `parsePlatform` in [`builder.lt`](lite://repo/lib/lite/builder.lt) and CLI flags in [`build.lts`](lite://repo/tools/src/build.lts):
  - `--platform wasm` / `--wasm`: compiles with `clang --target=wasm32-unknown-unknown -nostdlib -Wl,--no-entry` (freestanding browser/embedded library or app, emitting `.wasm` + minimal `.js`/`.d.ts` or single-file HTML5 app).
  - `--platform wasi`: compiles with `wasm32-wasi` for WASI CLI runtimes (`node --experimental-wasi` / `wasmtime`).
  - Optional `wasm-opt` pass when `-Os`/`-O3` is requested and `wasm-opt` is available on `PATH`.
- **Toolchain discovery:** Apple Clang on macOS does not ship `wasm32` targets or `wasm-ld` by default; auto-detect LLVM Clang (`brew --prefix llvm`, `WASI_SDK_PATH`, or `LITE_WASM_CC`) and report an explicit diagnostic with setup guidance when missing.
- **Test execution:** Run `wasm` and `wasi` test targets directly via Node.js built-in `WebAssembly` and `node:wasi`.

### 4.2 Public WASM In/Out ABI (3 Layered Tiers)

Core WASM functions only pass `i32`, `i64`, `f32`, and `f64` across module boundaries. Lite exposes external APIs cleanly across three composable layers:

- **Source boundary markers:**
  - `pub fn` (and/or explicit `#export` attributes for exported entrypoints) define WASM module exports.
  - `#extern` declarations define WASM module imports (`env` / named import namespaces). Legacy `#host` remains accepted as a compatibility alias through Step 3 before retirement in Step 4.
- **Tier 1 — Core ABI & Zero-Copy Buffers (Foundation):**
  - Export linear `memory`, `lt_wasm_alloc(size, align)`, and `lt_wasm_free(ptr, size, align)`.
  - Pass `Int32`/`Int64`/`Float32`/`Float64`/`Bool` directly as WASM scalar parameters/returns.
  - Pass `String`, `Slice<T>`, and pixel/audio buffers by `(ptr, byte_len)` directly in linear memory for zero-copy high-frequency calls (canvas, games, `Simd<T, N>` kernels).
  - **Boundary ownership & panic protocol:**
    - Returned heap-backed values (`String`, `List<T>`, `Record` with heap fields): the caller/generated wrapper decodes or copies the payload into host values and immediately calls `lt_wasm_free(ptr, byte_len, align)` (zero boundary leaks).
    - Panics: `lt_host_panic(ptr, len)` decodes the UTF-8 diagnostic in the host import, raises a host error (`LitePanicError` in JS), and executes a WASM `unreachable` trap.
- **Tier 2 — Tiny Generated `.js` + `.d.ts` Glue (Zero Framework Bloat):**
  - Generated directly from Lite `pub` signatures (~80–150 lines, zero dependencies).
  - Uses `TextEncoder`/`TextDecoder` for UTF-8 `lt_str` strings, `DataView` for records/lists/`Option<T>`/`T ! E`, and signed `Int32`/`BigInt64` defaults (converting only `UnsignedInt*` with `>>> 0` / `BigInt.asUintN`).
  - Maps `#extern` canvas/DOM/I/O functions directly to JS import callbacks.
- **Tier 3 — WIT / WebAssembly Component Model Mapping:**
  Lite's type system maps nearly 1-to-1 to WIT and the Canonical ABI:

  | Lite Declaration / Type | Core WASM Lowering | WIT / Component Model |
  |---|---|---|
  | `Int8..Int64` / `UnsignedInt8..64` / `Float32..64` / `Bool` | Direct scalar (`i32`/`i64`/`f32`/`f64`) | `s8..s64` / `u8..u64` / `f32..f64` / `bool` |
  | `String` (`lt_str`, UTF-8) | `(ptr, byte_len)` | `string` (Canonical ABI is UTF-8) |
  | `List<T>` / `Slice<T>` | `(ptr, len)` | `list<T>` |
  | `Record` | Linear memory struct / flattened scalars | `record` |
  | `Enum` / `A \| B` | Tag + payload | `enum` / `variant` |
  | `Option<T>` | Niche-packed or `(tag, payload)` | `option<T>` |
  | `T ! E` | `(tag, ok_or_err)` | `result<T, E>` |
  | `#extern` declaration *(legacy `#host`)* | WASM `import` | WIT `import` interface |
  | `pub fn` / `#export` | WASM `export` | WIT `export` interface |

  Emit optional `.wit` interface descriptions from `pub` declarations plus Canonical ABI `cabi_realloc` adapters so Lite WASM libraries interoperate directly with Rust, Python, Go, JS (`jco`), C#, and Wasmtime.

### 4.3 Self-Hosted `compiler.wasm`

- Compile [`compiler.c`](lite://repo/compiler/bootstrap/compiler.c) to `compiler.wasm` using the freestanding `wasm` / `wasi` pipeline.
- Wire compiler file/module I/O via `node:wasi` / Node FS imports in CLI mode and an in-memory virtual FS `#extern` import table inside the browser worker.
- Verify `compiler.wasm` executes inside both Node.js and the browser worker, producing byte-for-byte identical output to the native C11 compiler binary.

### Step 1 Verification Gate

- Corpus parity suite passes identically across Native C11, WASI, and Freestanding `wasm32`.
- Dedicated ABI round-trip tests verify scalars (`Int*`, `UnsignedInt*`, `Float*`, `Bool`), multi-byte UTF-8 `String`, `List<T>`, `Slice<T>`, nested `Record`, `Option<T>`, `T ! E`, `#extern` / `#host` callbacks, and WASM SIMD128 (`Simd<T, N>`).
- `compiler.wasm` self-compiles the compiler source graph identically to native `compiler.c`.
- Legacy `emit-ts` playground remains completely functional and green.

---

## 5. Step 2 — Typed Structured MIR (`--frontend=v2`) & Builtin De-baking

Step 2 builds out **Phase #5** (`lexer.lt`) and **Phase #6b** (`Tokens -> Arena AST -> TypeCheck -> Typed Structured MIR`) from the [compiler architecture roadmap](lite://repo/compiler/architecture-roadmap.md) behind `--frontend=v2`, leaving the legacy pipeline untouched until parity is proven. Execute in two sub-stages: **Step 2.1** (Lexer + Arena AST + TypeCheck parse/check parity across the repo) followed by **Step 2.2** (Typed Structured MIR lowering, `lib/internal/*` `#intrinsic`s, `$drop`/`$copy` hooks, and stdlib de-baking).

### 5.1 Design of Typed Structured MIR

- **Flat arena-indexed representation:** `MirFn`, `MirBlock`, `MirStmt`, `MirExpr`, `TypeId`, and `SymbolId` stored as integer indices into flat `List<...>` arenas (zero cyclic heap graphs, natural value semantics on C11 and WASM).
- **Typed & structured (never untyped `void*` + `goto`):**
  - Preserves exact types (`Record` fields, `[T; N]`, `Simd<T, N>`, `#packed`, `#align`, `const`/immutability) so `MIR -> C11` continues to unlock full `clang`/`gcc` `-O3` auto-vectorization, inlining, and C FFI.
  - Preserves structured control flow (`if`/`else`, `loop`, `block`, `break`, `continue`, `return`) — matching WebAssembly's native structured control flow 1-to-1 while emitting clean, readable C11.
- **Single-pass lowering & MIR optimizations (target-agnostic):**
  - Lower generics (monomorphization), static overloading, `match`, `A | B` unions, niche-packed `Option<T>`, `T ! E` propagation/`else`, `context(...)`, definite initialization, and deterministic ARC retain/release/drop calls **once** in MIR.
  - Run target-agnostic optimization passes on MIR: ARC copy/drop elision (copy+drop -> move), zero-init elision when definite-init proves full overwrite, slice/array bounds-check hoisting, constant folding, dead-code elimination, and `dyn` devirtualization.

#### Cleanup (`defer` / `finally` / `$drop`) & Panic Unwinding

- **Normal exits (compile-time LIFO lowering):** Every lexical exit edge (`return`, `break`, `continue`, `!` error propagation, or block end) lowers at compile time to the exact reverse-order (`LIFO`) sequence of `defer` / `finally` / `$drop` cleanup calls. Conditionally initialized (`maybe`) bindings use a 1-byte init/drop guard; moved or statically initialized bindings incur zero runtime guard overhead, and `T ! E` returns ordinary values with no unwinder.
- **Uncaught panics (zero-overhead trap):** When no recovery block encloses a panic, execution calls `lt_host_panic(ptr, len)` and traps (`unreachable` on WASM, exit on native) with zero unwinding tables.
- **Recoverable panic unwinding (`{ ... } else { ... }` / `({ ... })?`):**
  - Functions that can panic use lightweight **cooperative flag/status unwinding** (`lt_panicking` flag / status bit checked after potentially faulting calls), jumping directly to the frame's exact MIR `defer` / `finally` / `$drop` cleanup sequence before returning up the call stack to the enclosing recovery handler.
  - MIR-proven `no-panic` functions emit zero unwind checks.
  - This model works identically across strict ISO C11 (zero `setjmp`/`longjmp` UB or C++ DWARF unwinders), Direct `.wasm` (works everywhere today, with optional lowering to native WASM `try_table`/`throw` later), and LVM.

### 5.2 Removing Baked-In Compiler Builtins (`#intrinsic` + `#extern`)

Today, [`builtin-provider.lt`](lite://repo/lib/lite/compiler/builtin-provider.lt) (129 KB), [`frontend-expr.lt`](lite://repo/lib/lite/compiler/frontend-expr.lt), [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt), [`int.lt`](lite://repo/lib/type/int.lt), [`scalar.lt`](lite://repo/lib/type/scalar.lt), and [`simd.lt`](lite://repo/lib/type/simd.lt) declare 20+ separate `#host` numeric/SIMD primitives and hardcode `String`, `List`, `Map`, `Set`, `Slice`, and `Option` rewrites directly inside the frontend and codegen.

With Step 0 freestanding runtime primitives + Step 2 MIR, `#host` is retired completely in favor of two clean boundaries:
- **`#intrinsic`** = compiler/MIR-owned CPU, layout, and raw-memory primitives restricted to a dedicated compiler-trusted `lib/internal/*` location (imported only by `lib/type/*` and `lib/core/*`, never exposed to ordinary user code so Lite preserves its zero-raw-pointer safety contract).
- **`#extern`** = external library, OS, WASI, or JS host bindings, selected per target via `comptime { if ... }` over `TARGET_OS` / `TARGET_ARCH` (potential `#comptime` syntax shorthand remains a separate future discussion).

#### Structural Language Types vs. `#intrinsic` Primitives

- **Intrinsic structural language constructs:** `Never`, `record`, `enum`, unions (`A | B`), fallibles (`T ! E`), fixed arrays `[T; N]`, `SoA<R>`, callables `fn(...)`, and `dyn` trait objects (type tag + data pointer).
  - `pub Unit := distinct UnsignedBits<0>;` (0-bit storage, `bitSize == 0`); `pub Bool := distinct UnsignedBits<1>;` (1-bit storage, `bitSize == 1`, recognized by boolean control flow).
  - `Option<T>` is a pure Lite structure (record/enum) with zero special-case compiler magic, receiving automatic niche packing from MIR's general layout pass.
- **5 Parametric `#intrinsic` Primitive Type Families:**
  1. `SignedBits<BITS>`: parametric signed integer (`pub SignedInt64 := distinct SignedBits<64>;`, avoiding collision with the `SignedInteger` category union in [`scalar.lt`](lite://repo/lib/type/scalar.lt)).
  2. `UnsignedBits<BITS>`: parametric unsigned integer (`pub UnsignedInt8 := distinct UnsignedBits<8>;`).
  3. `FloatBits<BITS>`: IEEE-754 floating point (`32`, `64`; `Float8`/`Float16` can live as pure Lite `distinct UnsignedBits<8>`/`<16>` + `bitCast`).
  4. `SimdBus<BITS>`: raw hardware SIMD register bus (`128`, `256`, `512` bits — matching WASM `v128`, x86 `xmm`/`ymm`/`zmm`, ARM NEON):
     ```lite
     pub SimdBus := distinct<BITS: Int> #intrinsic;
     pub Simd := distinct<T: Type, N: Int> SimdBus<N * T.bitSize>;
     pub SimdNative := alias<T: Type> Simd<T, TARGET_SIMD_BITS / T.bitSize>;
     ```
     Type-agnostic bitwise ops (`bitAnd`, `bitOr`, `bitXor`, `bitNot`, `bitSelect`) and zero-cost `bitCast` live once on `SimdBus<BITS>`; only ~12 lane-interpreted `#intrinsic` ops (`splat`, `extractLane`, `replaceLane`, `shuffle`, `laneAdd`/`Sub`/`Mul`/`Div`/`Min`/`Max`/`Cmp`/`Sqrt`/`Fma`) remain on the compiler while `lanes`, `nativeLanes`, `load`/`store`, `fromArray`/`toArray`, `abs`, `neg`, and checked arithmetic become pure Lite.
  5. `RawPtr<T>`: opaque pointer (`32`-bit on `wasm32`, `64`-bit on 64-bit native), declared in `lib/internal/*` and restricted to `lib/type/*` and `lib/core/*` internals.

#### Minimal `#intrinsic` Operations, Target Constants & Lifecycle Hooks

- **Layout & target constants:** `T.bitSize`, `T.byteSize`, `T.byteAlign` (replacing C `sizeof` terminology and accurately modeling bit-packed `Int1..4`/`Bool`), plus `TARGET_PTR_BITS`, `TARGET_SIMD_BITS`, `TARGET_OS`, and `TARGET_ARCH`.
- **Pointer & memory (restricted to `lib/internal/*`):** `ptrNull`, `ptrAdd`, `ptrDiff`, `ptrCast`, `addrOf`, `ptrLoad`, `ptrStore`, `memCopy`, `memMove`, `memZero`, `memCmp`.
- **Scalars & control:** parametric integer/float arithmetic, wrapping ops, bitwise, shifts, comparisons, `intCast`, `floatToInt`, `intToFloat`, `bitCast`, and `trap`/`unreachable`.
- **Deterministic lifecycle hooks (`defer` / `$drop` / `$copy`):** standard `$drop`/`$copy` (and native `defer`/drop) hooks let pure-Lite containers (`String`, `List<T>`, `Map<K, V>`, `Set<T>`, `Rc<T>`, `VmArena`, `SlotPool`) release/retain their `RawPtr<T>` buffers automatically in MIR without hardcoded container names in the compiler.
- **Stdlib compiled as ordinary Lite:** implement `String` (UTF-8, slicing, hashing, `itoa`/`dtoa`), `List<T>`, `Map<K, V>`, `Set<T>`, `Slice<T>`, `TextBuilder`, `Option<T>`, math, and the freestanding allocator in `lib/type/*` and `lib/core/*`, retiring [`builtin-provider.lt`](lite://repo/lib/lite/compiler/builtin-provider.lt) and `normalizeCBuiltinCalls`-style compiler rewrites.

### Step 2 Verification Gate

- `--frontend=v2` parses and typechecks the entire repository (all `compiler/`, `lib/`, `tools/`, `site/`, `language/` sources) with identical diagnostics on all rejection corpus tests.
- Differential check confirms `lib/type/*` and `lib/core/*` compile cleanly through MIR using only the `#intrinsic` set.

---

## 6. Step 3 — Direct `MIR -> .wasm` (+ Optional `--emit wat`), `MIR -> C11`, and Playground Cutover

Once MIR is complete, adding backends becomes a bounded, one-time cost because every high-level language feature has already been lowered. Execute in order: **Step 3.1** (Direct `MIR -> .wasm` / `--emit wat`) -> **Step 3.2** (Lean `MIR -> C11` + 3-gen fixed points on both targets) -> **Step 3.3** (Browser playground cutover).

### 6.1 Direct `MIR -> .wasm` Binary Emitter (+ Optional `--emit wat`) [Step 3.1]

- **Zero-dependency `.wasm` binary encoder in Lite:** Emits WASM sections (Type, Import, Function, Memory, Global, Export, Table, Element, Code, Data) using LEB128 encoding directly from MIR — no `clang`, `wasm-ld`, or `wat2wasm` required for `wasm32` builds.
- **Baseline WASM feature profile:** MVP + `sign-ext` + `mutable-globals` + `multi-value` (returning `lt_str` `(ptr, len)`, `Option<T>`, and `T ! E` in registers without shadow-stack spills) + `bulk-memory` (`memory.copy`/`memory.fill` matching `memCopy`/`memZero` 1-to-1) + `simd128` (`SimdBus<128>`).
- **Lowering details:**
  - **Linear memory layout:** reserved null-guard region `[0..guard]`, immutable static data segment, downward-growing shadow stack (`__stack_pointer` global) for address-taken locals/`mut` parameters/`Slice<T>` borrows, and upward-growing heap managed by the Step 0 allocator + `memory.grow`.
  - **Indirect calls:** closures, callable values, and `dyn Interface` vtable dispatch lower to the WASM `table` (`funcref`) and `call_indirect`.
  - Deterministic struct/union/bit-field layout and alignment calculator computed directly from MIR `TypeId` tables.
  - Direct emission of Tier 1–3 Public WASM In/Out exports/imports from Step 1.
  - Optional post-pass invocation of `wasm-opt` when installed for maximum `-Os`/`-O3` code-size/speed tuning.
- **Optional `--emit wat`:** Emit clean, readable WebAssembly Text (`.wat`) directly from MIR (or via `.wasm` disassembly) for CLI inspection and an optional playground WAT output tab.

### 6.2 Lean `MIR -> C11` Backend [Step 3.2]

- Replace the legacy 737 KB [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) with a compact `MIR -> C11` backend emitting clean, strict `-std=c11 -Wall -Wextra -Werror` code using the Step 0 freestanding runtime.
- Structurally eliminates legacy string-emitter edge cases (such as narrowed-union missing `lt_s_*` typedefs tracked in [compiler gaps](lite://doc/compiler/gaps)).

### 6.3 Browser Playground Cutover [Step 3.3]

- Replace `compiler.js` + JS execution in the browser playground and `--platform web` with `compiler.wasm` compiling user Lite code directly into `.wasm` bytes inside the browser (`WebAssembly.instantiate`) with zero C compiler and zero `emit-ts`.
- Verify every interactive lesson (`/learn/`), drill (`/gym/`), canvas showcase (`/gallery/`), and playground sample passes in headless browser tests before proceeding to Step 4.

### Step 3 Verification Gate

- Full `./bin/lite test --full`, `./bin/lite corpus-parity`, and 3-generation self-hosting fixed-point verification on **both** `MIR -> C11` and `MIR -> .wasm` (`compiler.wasm` self-compiles byte-for-byte identically).
- All playground, Learn, Gym, and Canvas web tests pass on Direct `.wasm` with zero dependency on `emit-ts`.

---

## 7. Step 4 — Retire Legacy Compiler (`emit-ts.lt`, Legacy `emit-c.lt`, Legacy Frontend)

Only after Step 3's gates pass completely:

- Remove [`emit-ts.lt`](lite://repo/lib/lite/compiler/emit-ts.lt) (~306 KB), legacy [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) (~737 KB), the legacy character-offset [`frontend.lt`](lite://repo/lib/lite/compiler/frontend.lt) / [`frontend-expr.lt`](lite://repo/lib/lite/compiler/frontend-expr.lt) / [`frontend-types.lt`](lite://repo/lib/lite/compiler/frontend-types.lt) passes, and legacy [`builtin-provider.lt`](lite://repo/lib/lite/compiler/builtin-provider.lt) tables.
- Retire `TARGET_TS` branches and `tsc`-based generated-TS test harnesses.
- Replace the TypeScript Node bootstrap ([`igniter.ts`](lite://repo/compiler/bootstrap/igniter.ts) / [`seed.ts`](lite://repo/compiler/bootstrap/seed.ts)) with `compiler.wasm` + a tiny (~100-line) JS WASI/host bootstrap loader alongside the native C11 bootstrap ([`compiler.c`](lite://repo/compiler/bootstrap/compiler.c)).

### Step 4 Verification Gate

- Clean checkout builds from tracked `compiler.wasm` and `compiler.c` seeds, passes `./bin/lite bootstrap verify` (3-gen fixed point), and passes `./bin/lite test --full`.

---

## 8. Step 5 — `MIR -> LVM` (Lite Virtual Machine)

With MIR cleanly established, build `LVM` as a compact stack/register bytecode VM sharing the exact ~35 MIR operations and Step 0 freestanding runtime primitives.

### Unified Capabilities Unlocked by LVM

1. **Compile-time & runtime `eval` unification:** Retire the 282 KB source-walking [`comptime-eval.lt`](lite://repo/lib/lite/compiler/comptime-eval.lt) and execute both `comptime { ... }` and runtime `eval(...)` through the same LVM engine.
2. **Interactive REPL & instant `lite run`:** Zero-build execution of Lite expressions and scripts with instant startup.
3. **First-class debugger support:** Breakpoints, single-stepping, stack/local inspection, and deterministic execution traces for both CLI tooling and the browser playground (running alongside fast Direct `.wasm` execution, never replacing WASM speed for normal runs).
4. **Embedded scripting & deterministic sandboxing:** Embed Lite scripts inside native C/Lite host applications with optional instruction/memory budgets without embedding a full external WASM engine.

### Step 5 Verification Gate

- All `comptime` and Stage-1 `.lt` verification tests pass on LVM identically to compiled C11 and Direct `.wasm`.
- Differential test suite confirms identical runtime results across `MIR -> C11`, `MIR -> .wasm`, and `MIR -> LVM`.

---

## 9. Milestone Summary

| Step | Primary Deliverable | Playground Runtime | Exit Gate |
|---|---|---|---|
| **Step 0** | Freestanding C11 runtime (ditch `libc` core; ~6 host edge hooks) | Legacy `emit-ts` (green) | `--full`, `bootstrap verify`, `corpus-parity`, zero stray `libc` |
| **Step 1** | `clang --target=wasm32` (`-nostdlib`) + `wasi` + Public WASM ABI + `compiler.wasm` | Legacy `emit-ts` (green) | Native/WASI/WASM corpus parity, ABI round-trips, `compiler.wasm` self-compile |
| **Step 2** | Typed Structured MIR (`--frontend=v2`) + 5 `#intrinsic` families in `lib/internal/*` + `#extern` + `$drop`/`$copy` | Legacy `emit-ts` (green) | Repo-wide v2 parse/typecheck + rejection parity |
| **Step 3** | Direct `MIR -> .wasm` (+ `--emit wat`) + Lean `MIR -> C11` + Playground cutover | **Direct `.wasm`** (zero `emit-ts`) | 3-gen fixed point (`C11` + `.wasm`), all web/canvas/gym tests green |
| **Step 4** | Delete `emit-ts.lt`, legacy `emit-c.lt`, legacy frontend; `compiler.wasm` bootstrap | **Direct `.wasm`** | Clean bootstrap + `--full` with zero legacy compiler code |
| **Step 5** | `MIR -> LVM` (`comptime`, runtime `eval`, REPL, debugger, embedded scripting) | **Direct `.wasm`** + **LVM Debugger** | Differential parity across `C11`, `.wasm`, and `LVM` |
