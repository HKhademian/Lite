# Direct `.wasm` Linear-Memory Shadow Stack, `sret` ABI & True Inline Value Layout Plan (`Plan 15`)

Status: **Completed (2026-12-06) — Serial `Wave 3` (`Plan 15`, `Stages W0–W7`, `Steps W0.1–W7.4`, `Gates W0–W7`) shipped on `main` with 3-gen bit-exact Direct `.wasm` seed promotion (`4af89f9a`).**

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md), [atomic commits](lite://repo/.agents/rules/atomic-commits.md), [plan execution rules](lite://repo/.agents/rules/plan-execution.md), and [documentation rules](lite://repo/.agents/rules/documentation.md). Every stage ends with a **3-backend verification gate** (`C11 -std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), and `./bin/lite bootstrap promote` always lands in its own dedicated atomic commit.

---

## 1. Root-Cause Diagnosis (`614f9355` / `64e11ada`)

Both [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) and [`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt) consume the **exact same `LmirModule`**. The catastrophic memory-usage divergence surfaced during `Plan 11 Stage D4` (originally **4,051.8 MB** / 31.4M live 32-byte blocks hitting Wasm32's hard 4 GiB cap, and still **2,350.4 MB / 11.98 s** even after `3f276729`'s emergency reclamation patch) stems from **four interlocking architectural flaws** in [`lib/lite/compiler/emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt):

1. **Every value-type composite is heap-allocated via `__lite_alloc`:**
   - WebAssembly core locals only hold scalars (`i32`, `i64`, `f32`, `f64`, `v128`).
   - Instead of placing value-type composites (`Record`, `Tuple`, `Array`, `Option`, `Union`, `Fallible`) on a linear-memory **Shadow Stack** (the standard Clang/LLVM/Rust/Zig Wasm32 ABI matching C11's CPU call stack), `emit-wasm.lt` currently heap-boxes every composite on creation/load/copy:
     - `RecordInit` (`emit-wasm.lt`),
     - `PtrLoad` of any composite,
     - `LocalDecl`/`LocalSet` value copies (`needRecValCopy`),
     - Overflow arithmetic tuples `SignedIntAddOverflow`..`UnsignedIntMulOverflow`,
     - `IntrinsicCall(.AddrOf)` on `String`,
     - `.AddrOf` creating even non-capturing `Fn` values.
   - **Result:** Calling a hot compiler helper returning a 24-byte `(Int, String)` tuple or `List<T>.at(i)` costs **0 heap bytes in C11** vs. a **32-byte `__lite_alloc` per call in `.wasm`**.

2. **~700 lines of fragile, incomplete escape-analysis bandages (`autoFreeLocals`):**
   - To stem heap leaks, `614f9355` / `3f276729` had to bolt **~700+ lines** of ad-hoc escape heuristics onto `emit-wasm.lt`: `fnReturnsFreshPtr` (4-pass fixpoint), `fnParamNoEscape` (2-pass), `collectAutoFreeInfo`/`scanBlockAutoFree`/`scanExprAutoFree`, `collectSafeDropFreeNames`, ephemeral `FieldGet`/`PtrStore`/`DropCall` frees, and fragile name-prefix allowlists (`$cw_`, `$inlr_`, `$tdrop_`, `$al_`, `$asgn_`, `$lcol_`, `$CoroFrame_`, `$Dyn_`, `$Closure_`, `Slice$`).
   - Any missed call site, control-flow shape, or new lowering temp leaks silently until OOM; any over-eager heuristic risks double-free or use-after-free.

3. **Broken nested-composite byte layout (`inlineBytesTypes` split-brain):**
   - [`lib/lite/compiler/lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt) lays out every `Record`/`Tuple`/`Array`/`Option`/`Union`/`Fallible` field with **inline C11 byte sizes and offsets** (`byteOff += fTd.byteSize`).
   - Yet `emit-wasm.lt` only enables inline bytes (`inlineBytesTypes`) for `record #overlap` and `AddrOf(Array)`. For all other records embedding a nested record `Outer { inner: Inner }`, `RecordInit` writes a **4-byte heap pointer** at `fld.byteOffset`, wasting bytes `4..Inner.byteSize` and silently breaking:
     - Value-copy semantics on `PtrLoad` / `PtrStore` / `MemCopy` / `MemCmp` (shallow-copies interior heap pointers instead of value bytes!),
     - ABI parity with [`lib/lite/wasm-bindgen.lt`](lite://repo/lib/lite/wasm-bindgen.lt) (`encodeSlot`/`decodeSlot` expect inline C11 layout for nested records/options/results), and
     - Safe stack reclamation (because a parent container in `List<Outer>` would hold a dangling interior pointer to a child struct!).

4. **`$__stack_pointer` exists as a dead global with 0 reserved stack memory:**
   - [`lib/lite/compiler/emit-wasm-rt.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt.lt) defines `WasmGlobalId.StackPtr` (global index `0`), and `emit-wasm.lt` initializes **both** `$__stack_pointer` and `$__heap_ptr` to `ctx.stackTop = alignUp(dataEnd, 65536)` — reserving **0 dedicated bytes** for the stack!
   - Decrementing `$__stack_pointer` without a dedicated guarded region would immediately smash downward into static interned string data (`[8192..dataEnd)`) and fixed runtime tables (`RT_UTF8_CACHE`, `RT_SSO_RING_BASE`, `RT_FREE_HEADS`).
   - Furthermore, `encodeRtFree` in `emit-wasm-rt.lt` currently guards `ptr < RT_STATIC_BASE` instead of `ptr < i32.load(RT_HEAP_BASE)`, so a stack or static pointer passed to `__lite_free` would not be rejected.

---

## 2. Non-Negotiable Architecture Rules (`Plan 15`)

1. **100% C11 Memory-Model & Byte-Layout Parity:** Every value-type composite (`Record` except `$Env_*`, `Tuple`, `Array`, `Option`, `Union`, `Fallible`) MUST live in linear memory (Shadow Stack for locals/temporaries, static `.bss` for globals, inline bytes inside parent structs/arrays/heap buffers) with the **exact same `byteSize`, `byteAlign`, and `byteOffset`** as `emit-c.lt`. Zero value-type composites may call `__lite_alloc`.
2. **Only True Reference Entities Use the Heap:** Only `$Env_*` closure capture environments / `$Env_box_*` / `$Env_Box_*` (matching `emit-c.lt`'s `cIsEnvPtrType`), capturing closure cells, explicit `rt_alloc` buffers (`List`/`Map`/`Set`/`Rc`/`BoxedTask`/external `String`s), and `#export` ABI return buffers may call `__lite_alloc`.
3. **Zero Escape-Analysis Bandages:** Delete 100% of `autoFreeLocals`, `safeDropFreeLocals`, `fnReturnsFreshPtr`, `fnParamNoEscape`, `inlineBytesTypes`, `needRecValCopy`, and string-prefix freeing heuristics (`$cw_`, `$inlr_`, `$tdrop_`, etc.).
4. **Zero Dynamic Stack Growth Inside Loops:** Every function computes ONE fixed, 16-byte-aligned `frameSize` at compile time (combining liveness-pooled local slots and statement-scoped expression temporaries). Loops reuse the exact same frame bytes every iteration with **0 `$__stack_pointer` mutations inside the loop**.
5. **Deterministic Stack-Overflow Safety & Panic Unwind Balance:** Every non-zero frame prologue performs an overflow-proof unsigned stack limit check (`if (oldSp - stackBottom) <_u frameSize { unreachable }`), and every function exit (`Return`, implicit fallthrough, `UnwindCheck`, `PanicTrap`) restores `$__stack_pointer` via a single shared epilogue. Leaf scalar functions (`frameSize == 0`) emit **0 prologue/epilogue instructions**.
6. **External ABI & `wasm-bindgen` Preservation:** `#export`, `#extern`, WASI (`wasi_snapshot_preview1`), `lt_wasm_alloc`/`lt_wasm_free`/`cabi_realloc`, and `wasm-bindgen.lt` `.js`/`.d.ts`/`.wit` glue remain 100% functional (and gain full nested-record/option/result correctness).
7. **Hard Function-Size Budget:** Every new or modified function across `emit-wasm*.lt` MUST stay **<= 250 lines** (aligned with `Plan 11 Stage D5` hygiene rules).

---

## 3. Target Architecture Specification

### 3.1 Single-Source Type Classification (`WasmTypeRepr`)

Mirroring `emit-c.lt`'s `cTypeIsComposite` + `cIsEnvPtrType`, every `LmirType` maps to exactly one `WasmTypeRepr`:

| `LmirType` | `WasmTypeRepr` | Wasm Value Stack Slots | Linear Memory Storage |
|---|---|---:|---|
| `Unit`, `Never`, or 0-byte composite (`byteSize == 0`) | `.ZeroSized` | `0` | `0` bytes (no `sret`, no copy) |
| `Bool`, `Enum`, `RawPtr`, `Signed/UnsignedBits(<=32)`, `Any` | `.Scalar(.I32)` | `1` (`i32`) | Only if `addrTaken` |
| `Signed/UnsignedBits(>32)` | `.Scalar(.I64)` | `1` (`i64`) | Only if `addrTaken` |
| `FloatBits(<=32)` / `FloatBits(>32)` | `.Scalar(.F32)` / `.Scalar(.F64)` | `1` (`f32` / `f64`) | Only if `addrTaken` |
| `Simd`, `SimdBus` | `.Scalar(.V128)` | `1` (`v128`) | Only if `addrTaken` |
| `Fn` (closure handle) | `.Scalar(.I32)` | `1` (`i32`) | Static 8B cell if `env == 0`; heap 8B cell if capturing |
| `Record` where `name.startsWith("$Env_")` | `.HeapEnvRef` | `1` (`i32`) | Heap-allocated via `__lite_alloc`; captured fields stored **inline** |
| `String` | `.Pair(.I64, .I64)` | `2` (`i64, i64`) | Unboxed SSO/ext pair in locals; 16B on stack only if `addrTaken` |
| `Slice` (legacy kind), `Dyn` | `.Pair(.I32, .I32)` | `2` (`i32, i32`) | Unboxed pair in locals; 8B on stack only if `addrTaken` |
| All other `Record` (incl. `List`, `Map`, `Set`, `Slice$*`, `CoroFrame$*`, `record #overlap`), `Tuple`, `Array`, `Option`, `Union`, `Fallible` (`byteSize > 0`) | `.ValueMem(byteSize, byteAlign)` | `0` (passed/addressed by `i32` ptr) | **Shadow Stack** (locals/temps), **static `.bss`** (globals), **inline bytes** (fields of parent structs & `$Env_*`) |

### 3.2 Linear Memory Map (Layout A — Zero Changes to `RT_*` Offsets)

```text
0x00000000 ┌──────────────────────────────────────────────────────────────┐
           │ [0 .. 8192)        Fixed Runtime Area (UNCHANGED offsets!)   │
           │                    - [0..64)      null guard                 │
           │                    - [64..80)     RT_SIMD_SCRATCH (16B)      │
           │                    - [128..132)   RT_SSO_RING_POS            │
           │                    - [132..136)   RT_HEAP_BASE (init HeapPtr)│
           │                    - [1184..1280) RT_SCRATCH_0/1/2           │
           │                    - [1280..1424) RT_FREE_HEADS (36 x 4B)    │
           │                    - [2048..4096) RT_SSO_RING_BASE (2 KiB)   │
           │                    - [4096..8192) RT_UTF8_CACHE (4 KiB)      │
0x00002000 ├──────────────────────────────────────────────────────────────┤
           │ [8192 .. dataEnd)  Static Read-Only Data Segment             │
           │                    - Interned string literals (> 14 bytes)   │
           │                    - Static 8B non-capturing Fn cells        │
dataEnd    ├──────────────────────────────────────────────────────────────┤
           │ [dataEnd ..        Static .bss Globals (zero-initialized,    │
           │  globalsEnd)        aligned per type; NOT stored in .wasm!)  │
           │                    - All .ValueMem LmirGlobals               │
           │                    - All addrTaken scalar/String LmirGlobals │
stackBottom├──────────────────────────────────────────────────────────────┤ (16-byte aligned)
           │ [stackBottom ..    DEDICATED SHADOW STACK                    │
           │  stackTop)         - Default 1 MiB (16 pages), configurable  │
           │                    - Grows DOWNWARD from stackTop            │
           │                    - $__stack_pointer initialized = stackTop │
           │                    - Guarded: (sp - stackBottom) <_u frame   │
           │                      => unreachable (zero silent corruption) │
heapBase   ├──────────────────────────────────────────────────────────────┤ (64 KiB page-aligned,
           │ [heapBase ..       DYNAMIC HEAP                              │  heapBase == stackTop)
           │  memory.size)      - $__heap_ptr initialized = heapBase      │
           │                    - RT_HEAP_BASE stores heapBase            │
           │                    - Grows UPWARD via memory.grow            │
           │                    - __lite_free rejects ptr < RT_HEAP_BASE  │
           │                    - rt_arena_reset NEVER touches the stack! │
           └──────────────────────────────────────────────────────────────┘
```

> [!TIP]
> Because `[dataEnd .. heapBase)` is zero-initialized virtual Wasm linear memory (not serialized in the `.wasm` Data section), reserving a **1 MiB (16-page)** Shadow Stack (matching **Rust** and **Zig** `wasm32` defaults) adds **0 bytes** to `.wasm` file size. Stack size is **first-class configurable** across all three layers (API `WasmEmitOptions.stackSizeBytes`, project manifest `TargetConfig.wasmStackSize`, and CLI `--wasm-stack-size=<bytes|K|M>` — e.g. `64K` for minimal embedded modules, `1M` default, `2M`–`4M` for self-hosted `compiler.wasm` bootstrap builds).
>
> **100% Compatible with `gen` / `task` / `ColdFlow` Coroutines:** LiteScript coroutines are **stackless state machines** (`CoroFrame$<fnName>` records in [`lib/lite/compiler/lower-coro.lt`](lite://repo/lib/lite/compiler/lower-coro.lt)), not stackful goroutines. Local generators live directly on the caller's Shadow Stack (0 heap bytes), spawned `BoxedTask` frames live on the heap via `rt_alloc` + inline `PtrStore`, and every `.resume()` poll executes on the single shared Shadow Stack and pops its frame on `yield`/return. (If stackful fibers are ever added in the future, swapping the single mutable global `$__stack_pointer` is the standard Wasm32 stack-switch hook.)

### 3.3 Calling Convention (`sret` + Uniform Pointer Parameters)

| Function Kind | Wasm Parameter List | Wasm Result List | Notes |
|---|---|---|---|
| Internal fn returning `.ZeroSized` / `.Scalar` / `.Pair` / `.HeapEnvRef` | `[params...]` (each `.ValueMem` param is `i32` ptr) | `[]` / `[T]` / `[T1, T2]` | Unchanged for scalar/String returns |
| Internal fn returning `.ValueMem` | **`[$__sret: i32, params...]`** | **`[]` (void)** | Callee writes return bytes into `$__sret` |
| Closure / `dyn` trampoline (`$_cls_*`, `$_ifw_*`) returning `.ValueMem` | **`[$__sret: i32, $env: i32, userParams...]`** | **`[]` (void)** | `sret` is **always param 0**, uniform across direct and `call_indirect`! |
| `#export` returning `.ValueMem` (`kindTag = 12` thunk) | `[extParams...]` (JS passes inline `i32` ptr for composite params) | `[retPtr: i32]` | Thunk calls `__lite_alloc(retSize)`, invokes internal fn with `sret = retPtr`, returns `retPtr` (matches `wasm-bindgen.lt`) |
| `#extern` returning `.ValueMem` (`kindTag = 11` thunk) | Internal: `[$__sret: i32, params...]` | `[]` | Forwards `(extParams..., $__sret)` to raw JS import (matches `wasm-bindgen.lt`) |

### 3.4 Function Frame Layout, Prologue & Shared Epilogue

For each defined LMIR function `f`:

```text
$__fp (== new $__stack_pointer, 16-byte aligned)
  ├── [0 .. localsSize)                Liveness-pooled .ValueMem locals
  │                                     + addrTaken scalar/String locals
  │                                     + defensive copies of mutated non-mut .ValueMem params
  └── [localsSize .. frameSize)        Statement-scoped expression temporaries
                                        (sret buffers, rvalue RecordInit, PtrLoad,
                                         overflow tuples, AddrOf(rvalue))
                                        * Watermark resets at every statement boundary!
                                        * 0 stack growth across loop iterations!
```

- **Prologue (`frameSize > 0`):**
  ```wat
  ;; Overflow-proof unsigned stack guard:
  (if (i32.lt_u (i32.sub (local.tee $__saved_sp (global.get $__stack_pointer))
                         (i32.const $stackBottom))
                (i32.const $frameSize))
    (then (unreachable)))
  (global.set $__stack_pointer
    (local.tee $__fp (i32.sub (local.get $__saved_sp) (i32.const $frameSize))))
  ;; Zero-init locals region if any local can be read before full write:
  (memory.fill (local.get $__fp) (i32.const 0) (i32.const $zeroInitBytes))
  ```
- **Shared Epilogue (`frameSize > 0`):**
  - Body runs inside `(block $epilogue [result] ...)`.
  - Every `Return`, implicit fallthrough, and function-exiting `UnwindCheck`/`PanicTrap` branches via `br $epilogue` (after writing `$__sret` or pushing scalar/pair result).
  - Inside a `RecoverBlock`, `UnwindCheck`/`PanicTrap` branches to the `RecoverBlock` end (staying inside the same frame — `$__fp` stays intact).
  - Immediately after `end ;; $epilogue`:
    ```wat
    (global.set $__stack_pointer (i32.add (local.get $__fp) (i32.const $frameSize)))
    ```
  - For 2-value results (`String`/`Slice`/`Dyn`), use a multi-value block type `(type () -> (i64, i64))` (already supported by LiteScript's baseline Wasm feature profile) so the pair stays cleanly on the Wasm value stack across the `global.set $__stack_pointer`.

### 3.5 Destination-Driven Expression Codegen & Aliasing Rules

Every LMIR expression lowering routes through three clean, composable entry points:
1. **`emitExprVal(exprId)`** — for `.ZeroSized` / `.Scalar` / `.Pair` / `.HeapEnvRef` expressions.
2. **`emitExprInto(exprId, destAddr)`** — for `.ValueMem` expressions; materializes bytes directly into `destAddr`:
   - `RecordInit` (normal & `#overlap`): writes each field directly at `destAddr + fld.byteOffset`; nested `.ValueMem` field args recursively call `emitExprInto(argId, destAddr + fld.byteOffset)` (**zero intermediate copy!**).
   - `DirectCall` / `IndirectCall`: passes `destAddr` as hidden param 0 (`$__sret`).
   - `PtrLoad`: `memory.copy(destAddr, srcPtr, td.byteSize)` (or inline `i64`/`v128` load/store for `<= 24B`).
   - `SignedIntAddOverflow`..`UnsignedIntMulOverflow`: stores `(result, overflow)` directly at `destAddr + f0Off` / `destAddr + f1Off`.
   - `LocalGet` / `GlobalGet` / `FieldGet`: `memory.copy(destAddr, srcAddr, td.byteSize)` (skipped if `destAddr == srcAddr`).
   - `Cast` / `BitCast`: copies `min(srcBytes, dstBytes)` bytes into `destAddr` and zero-fills any tail.
3. **`emitExprAddr(exprId)`** — returns an `i32` address on the Wasm value stack for a `.ValueMem` expression:
   - Addressable lvalues (`LocalGet`, `GlobalGet`, `FieldGet` chain): returns `$__fp + off`, `i32.const staticAddr`, or `baseAddr + fld.byteOffset` (**zero copy!**).
   - Rvalues (`RecordInit`, `DirectCall`, `IndirectCall`, `PtrLoad`, `Overflow`, `Cast`): invokes `emitExprInto(exprId, $__fp + tempOff(exprId))` and pushes `$__fp + tempOff(exprId)`.

**Strict Aliasing Safety (`x = transform(x)` and `a = b`):**
- On `LocalDecl dst = expr`: `dst` is freshly introduced (`exprMentionsLocal(expr, dst) == false`) → safe to emit `emitExprInto(expr, &dst)` directly.
- On `LocalSet dst = expr` or `FieldSet target.f = expr`:
  - If `expr` is `DirectCall`/`IndirectCall`/`RecordInit` and `dst`/`target` may be read during `expr` (e.g. `x = transform(x)` or `p = Point { x = p.y, y = p.x }`), emit `expr` into its fixed stack temp slot `$__fp + tempOff`, then copy `$__fp + tempOff` → `&dst`.
  - If `expr` is a direct `LocalGet`/`FieldGet`/`GlobalGet` (e.g. `a = b` or `a = a.inner`), `memory.copy` is spec-defined as overlap-safe (`memmove` semantics per Wasm bulk-memory spec).

---

## 4. Master Dependency & Execution Graph (`Stages W0–W7`)

```mermaid
flowchart TB
    P11["Prerequisite: Wave 1 (Plan 11 D6) + Wave 2 (Plan 14 Q-B &amp; Q6) Completed<br/>(Pure-Lite containers settled, emit-wasm.lt &lt;= 250 lines/fn, lint.lt active &amp; repo formatted)"]
    W0["Stage W0 — Repr Contract, Baseline Metrics &amp; Zero-Heap Harness<br/>(WasmTypeRepr spec, baseline self-host memory/alloc metrics, wasm-shadow-stack.test.lts)"]
    W1["Stage W1 — Linear Memory Map, Guarded Stack &amp; Static .bss Globals<br/>(Layout A, 1 MiB configurable stack, RT_HEAP_BASE free guard, static .bss globals, static non-capturing Fn cells)"]
    W2["Stage W2 — WasmFramePlan: Liveness-Pooled Slots, addrTaken &amp; Temp Watermark<br/>(emit-wasm-frame.lt, fixed frameSize, stack-limit guard prologue, shared multi-value epilogue)"]
    W3["Stage W3 — sret Calling Convention, Inline Value Layout &amp; Destination Codegen<br/>(sret param 0, direct/indirect/closure calls, emitExprInto/Addr, nested inline fields, fix IndirectCall eval)"]
    W4["Stage W4 — External #export / #extern / WASI / wasm-bindgen ABI Thunks<br/>(Generalized kindTag 11/12 thunks for ValueMem returns, nested record/option/result JS round-trip)"]
    W5["Stage W5 — Delete Obsolete Heap-Boxing &amp; Escape-Analysis Bandages<br/>(Remove ~700 LOC: autoFreeLocals, safeDropFree, fnReturnsFreshPtr, inlineBytesTypes, needRecValCopy)"]
    W6["Stage W6 — Shadow-Stack Performance Optimizations<br/>(RVO/sret forwarding, &lt;=24B scalar/v128 struct copies, zero-copy PtrLoad.field projection, leaf elision)"]
    W7["Stage W7 — Torture Verification, Self-Host Benchmark, Audits &amp; 3-Gen Seed Promote<br/>(0-heap proof, aliasing/recover/overflow tests, 3-gen bit-exact self-host, docs sync, bootstrap promote)"]

    P11 --> W0
    W0 --> W1
    W1 --> W2
    W2 --> W3
    W3 --> W4
    W4 --> W5
    W5 --> W6
    W6 --> W7
```

**Locked Roadmap Placement (Option A — Serial Safe Wave, in [`plans-10-to-14-execution-roadmap.md`](lite://repo/docs/plans/plans-10-to-14-execution-roadmap.md)):**
- `Wave 1`: `Plan 11 (D4–D6)` ∥ `Plan 14 Slice Q-A`
- `Wave 2`: `Plan 14` (`Slice Q-B: Q2.1 + Q5`, then `Slice Q-C: Q6` repo-wide canonical format)
- **`Wave 3` (Serial):** **`Plan 15` (`Stages W0–W7`: Direct `.wasm` Shadow Stack, `sret` ABI & True Inline Layout)**
- `Wave 4`: `Plan 13` (`Stages K0–K7`: Canonical `lib/lite/intrinsic/`, `IntrinsicId`, Capabilities & Zero-Magic Sugars)
- `Wave 5`: `Plan 12` (`Stages S0–S5`: Unified `...` Spreads, Embedded Composition & Language Polish)

---

## 5. Stage-by-Stage Implementation Plan (`Stages W0–W7`)

### Stage W0 — Specification Lock, `WasmTypeRepr` Contract & Baseline Metrics

#### Step W0.1 — Define `WasmTypeRepr` Single-Source Classifier
- Add the canonical type classifier (`WasmTypeRepr`: `.ZeroSized`, `.Scalar(WasmValType)`, `.Pair(WasmValType, WasmValType)`, `.HeapEnvRef`, `.ValueMem`) and pure predicates (`isValueMemType`, `isHeapEnvType`, `isZeroSizedType`, `fnHasSret`).
- Unit-test `WasmTypeRepr` against every `LmirTypeKind` (`Unit`, `Never`, `Bool`, `SignedBits`, `UnsignedBits`, `FloatBits`, `Simd`, `SimdBus`, `RawPtr`, `String`, `Slice`, `Dyn`, `Fn`, `Any`, `$Env_*`, `$Env_box_*`, `$Env_Box_*`, `CoroFrame$*`, `record #overlap`, 0-byte `record {}`, nested `Record`/`Tuple`/`Array`/`Option`/`Union`/`Fallible`).

#### Step W0.2 — Record Pre-Migration Empirical Baseline
- Record pre-migration numbers:
  1. Direct `.wasm` Gen-1 → Gen-2 self-host wall time, `.wasm` byte size, peak Wasm linear memory, and `rt_arena_used_bytes()`.
  2. Micro-benchmark (`10,000,000` iterations returning 24B `(Int, String)` tuple + `List<Point>.at(i)`): record pre-fix heap bytes consumed vs. C11 (`0` bytes).

#### Step W0.3 — Add Shadow-Stack Verification Harness Skeleton
- Create `lib/tests/compiler/codegen/wasm-shadow-stack.test.lts` (expanded with strict `0`-heap assertions at Gates W3/W5/W7).

**Gate W0:** `WasmTypeRepr` unit checks pass; baseline numbers recorded; `./bin/lite test --fast` green.

---

### Stage W1 — Linear Memory Map, Guarded Configurable Shadow Stack & Static `.bss` Globals

#### Step W1.1 — Reserve Dedicated Configurable Shadow Stack & Static `.bss` Globals Region
- Add first-class stack-size configuration across all three layers (precedence: **CLI > `lite.lt` manifest > `1 MiB` default**):
  1. **Emitter API (`emit-wasm.lt`):** `WasmEmitOptions { stackSizeBytes: Int = 1048576 }` (default **1 MiB** = 16 Wasm pages, matching Rust & Zig; minimum `65536` / 64 KiB, rounded up to 64 KiB page boundary) with `emitWasmWithOptions(m, opts)` & `emitWatWithOptions(m, opts)` (`emitWasm(m)` delegates with default `1 MiB`).
  2. **Project Manifest ([`lib/lite/manifest.lt`](lite://repo/lib/lite/manifest.lt)):** Add optional `pub wasmStackSize: Int = 0;` to `TargetConfig` (`0` = default `1 MiB`), serialized cleanly in `manifest.lt` DataDoc/JSON codecs and honored by [`lib/lite/builder.lt`](lite://repo/lib/lite/builder.lt).
  3. **CLI ([`lib/lite/compiler/driver.lt`](lite://repo/lib/lite/compiler/driver.lt), [`lib/lite/builder.lt`](lite://repo/lib/lite/builder.lt), `tools/src/build.lts`):** Add `--wasm-stack-size=<size>` accepting exact byte counts or `K`/`KiB`/`M`/`MiB` suffixes (e.g. `64K`, `512K`, `1M`, `2M`, `4M`); reject invalid/negative/`< 64K` values with a clear CLI diagnostic; pass `--wasm-stack-size=2M` when building self-hosted `bootstrap/compiler.wasm` if deep recursion warrants extra headroom.
- Compute Layout A during `WasmEmitter.prepare`:
  1. Static read-only data (`[RT_STATIC_BASE .. dataEnd)`): interned strings + static 8-byte `(fnWasmIdx, 0)` cells for non-capturing `.AddrOf` expressions.
  2. Static `.bss` globals (`[globalsBase .. globalsEnd)`): aligned offsets for every `.ValueMem` `LmirGlobal` and every `addrTaken` scalar/`String` `LmirGlobal`.
  3. Shadow Stack (`[stackBottom .. stackTop)`): `stackBottom = alignUp(globalsEnd, 16)`; `stackTop = alignUp(stackBottom + stackSizeBytes, 65536)`; `heapBase = stackTop`.
  4. Initialize `WasmGlobalId.StackPtr = stackTop`, `WasmGlobalId.HeapPtr = heapBase`, and Data Segment 0 (`RT_HEAP_BASE`) = `heapBase`.
  5. Set `Memory` initial pages = `heapBase / 65536 + 1`.

#### Step W1.2 — Harden `__lite_free` Against Stack & Static Pointers in `emit-wasm-rt.lt`
- In [`lib/lite/compiler/emit-wasm-rt.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt.lt) (`encodeRtFree`), replace `ptr < RT_STATIC_BASE` with `ptr < i32.load(RT_HEAP_BASE)` so stack, static, and global pointers are always rejected in O(1).
- Verify `rt_arena_reset()` resets `HeapPtr = i32.load(RT_HEAP_BASE)` and clears `RT_FREE_HEADS`, leaving `[stackBottom .. stackTop)` and `[globalsBase .. globalsEnd)` untouched.

#### Step W1.3 — Static Non-Capturing Closure Cells
- Intern every non-capturing `.AddrOf` (`e.lhsId < 0`) once as an 8-byte `(fnWasmIdx: i32, 0: i32)` entry in `ctx.dataBytes` → `i32.const staticCellAddr` (0 `__lite_alloc` calls).

#### Step W1.4 — Update `formatWat` & Existing Memory-Page Assertion
- Update `WasmEmitter.formatWat` to emit accurate `$__stack_pointer`, `$__heap_ptr`, and `(memory (export "memory") N)` plus stack/heap boundary comments.
- Update [`lib/tests/compiler/codegen/wasm.test.lts`](lite://repo/lib/tests/compiler/codegen/wasm.test.lts) to assert the updated memory export & stack/heap layout.

**Gate W1:** `WebAssembly.validate` passes on all Wasm suites; `wasm.test.lts` and `stage-o7-wasm-wasi-cache-coro-cli.test.lts` pass 100%; `--wasm-stack-size` CLI/manifest tests pass.

---

### Stage W2 — `WasmFramePlan`: Liveness-Pooled Stack Slots, `addrTaken` & Fixed-Watermark Temporaries

Create dedicated modular file `lib/lite/compiler/emit-wasm-frame.lt` (every function <= 250 lines).

#### Step W2.1 — `addrTaken` & `paramIsWritten` Pre-Passes
- `collectAddrTaken(m, f)`: mark any local (scalar, `String`, `Slice`, `Dyn`, or `.ValueMem`) or global appearing under `IntrinsicCall(.AddrOf, ...)`.
- `collectWrittenParams(m, f)`: defensive scan for any non-`mut` `.ValueMem` parameter mutated inside the callee body (copied into a callee frame slot in prologue).

#### Step W2.2 — Liveness-Pooled Local Frame Slot Allocator
- Reuse linear-scan interval analysis (`LivenessAcc` / `scanBlockLive`) to pool disjoint-lifetime non-`addrTaken` `.ValueMem` locals in `[0 .. localsSize)`, keeping even 2,000-line compiler functions within ~1–4 KiB frames.
- Track `zeroInitBytes` for uninitialized or conditionally initialized locals.

#### Step W2.3 — Statement-Scoped Expression Temporary Watermark (`planExprTemps`)
- Reset `curTemp = localsSize` at the start of every statement; allocate disjoint temp offsets for simultaneously live sibling rvalues (`foo(bar(), baz())`); rewind after parent expression completes; round `frameSize = alignUp(maxFrameBytes, 16)`.
- **Guarantee:** Fixed compile-time `frameSize`; loops NEVER touch `$__stack_pointer`.

#### Step W2.4 — Prologue, Stack Guard & Multi-Value Shared Epilogue Emitter
- `frameSize == 0`: emit **0 prologue / 0 epilogue instructions**.
- `frameSize > 0`: emit overflow-proof unsigned stack guard + `$__stack_pointer` decrement + optional `memory.fill`, wrap body in `(block $epilogue ...)` (using multi-value block type for 2-slot `String`/`Slice`/`Dyn` returns), and restore `$__stack_pointer` once after `end`. Ensure `Return`, `UnwindCheck`, `PanicTrap`, and `RecoverBlock` keep `$__stack_pointer` balanced across all exits.

**Gate W2:** Unit tests on `WasmFramePlan` verify alignment, liveness-slot reuse, nested call temp disjointness, loop watermark stability, and stack-overflow guard trapping.

---

### Stage W3 — `sret` Calling Convention, Inline Value Layout & Destination-Driven Codegen

#### Step W3.1 — Switch Function & `call_indirect` Signatures to `sret` + Uniform Pointer Params
- Internal functions (`kindTag == 0`) returning `.ValueMem` prepend `$__sret: i32` at **param 0** with Wasm result `[]`.
- Every `.ValueMem` param (`mut` and non-`mut`) has Wasm param type `i32`; zero-sized composites contribute `0` params/results.
- `IndirectCall` signature interning prepends `$__sret: i32` at param 0 before `$env: i32` whenever returning `.ValueMem`.

#### Step W3.2 — Implement `emitExprInto`, `emitExprAddr`, and `emitCopyBytes`
- `RecordInit` (normal & `#overlap`): write fields directly at `destAddr + fld.byteOffset`; recursively call `emitExprInto` for nested `.ValueMem` fields (**true inline layout**); `$Env_*` remains heap-allocated via `__lite_alloc` with captured `.ValueMem` fields copied **inline**.
- `DirectCall` / `IndirectCall`: pass `destAddr` as param 0 (`$__sret`); fix `.IndirectCall` double-evaluation of `e.lhsId` by saving closure handle `$cls` once.
- `PtrLoad`, `SignedIntAddOverflow`..`UnsignedIntMulOverflow`, `LocalGet`/`GlobalGet`/`FieldGet`, `Cast`/`BitCast`, `ArrayInit`: materialize directly into `destAddr` (0 `__lite_alloc`).

#### Step W3.3 — Uniform Inline `FieldGet`, `FieldSet`, `AddrOf` & `PtrStore`
- `FieldGet` on `.ValueMem` field returns interior pointer `baseAddr + fld.byteOffset` (0 copy); scalar/pair field emits sized load at `fld.byteOffset`.
- `FieldSet` writes in place (or via temp + `memory.copy` if RHS may alias target).
- `IntrinsicCall(.AddrOf)` returns exact lvalue address (0 heap alloc for scalars, `String`, records, arrays, globals) or temp slot address for rvalues.
- `PtrStore` emits `.ValueMem` value directly into destination pointer (0 alloc, 0 free).

#### Step W3.4 — `LocalDecl`, `LocalSet`, `Return` & `DropCall` Under Shadow Stack
- `LocalDecl`/`LocalSet` writes into `$__fp + slotOff` (or static `.bss` global address), guarding aliasing (`x = transform(x)`) via fixed stack temp.
- `Return` writes into `$__sret` (when `fnHasSret`) and branches to `$epilogue`.
- `DropCall` invokes `Drop.drop(&local)` without ever calling `__lite_free(&local)`.

#### Step W3.5 — `LocalGet` / `GlobalGet` for `addrTaken` Scalars & Static `.bss` Globals
- Load `addrTaken` scalars/`String`/`Slice`/`Dyn` from `$__fp + slotOff` (or static `.bss` addr); emit `i32.const staticGlobalAddr` for `.ValueMem` globals.

**Gate W3:** All Wasm codegen suites (`wasm.test.lts`, `site-wasm.test.lts`, pure-Lite containers, `#overlap`, closures, `dyn`, coroutines, `recover`) pass `WebAssembly.validate` + execution with 100% C11 parity.

---

### Stage W4 — External `#export` / `#extern` / WASI / `wasm-bindgen` ABI Thunks

#### Step W4.1 — Generalized `#export` ABI Thunk (`kindTag = 12`)
- Trigger `needExpThunk` when `fnUsesStringAbi(m, f) or isValueMemType(m, f.retTypeId)`: allocate `retPtr = __lite_alloc(retTd.byteSize)`, pass as `$__sret`, return `retPtr` (matching [`wasm-bindgen.lt`](lite://repo/lib/lite/wasm-bindgen.lt)'s `decodeSlot` + `lt_wasm_free`).

#### Step W4.2 — Generalized `#extern` Import Thunk (`kindTag = 11`)
- Trigger `needImpThunk` when `fnUsesStringAbi(m, f) or isValueMemType(m, f.retTypeId)`: forward `(convertedParams..., $__sret)` as trailing `outPtr` to raw JS import (matching `wasm-bindgen.lt`).

#### Step W4.3 — Nested Composite Round-Trip Tests (`wasm-bindgen` + WASI)
- Extend [`lib/tests/compiler/codegen/stage-o7-wasm-wasi-cache-coro-cli.test.lts`](lite://repo/lib/tests/compiler/codegen/stage-o7-wasm-wasi-cache-coro-cli.test.lts) to round-trip nested records (`Outer { inner: Pair, flag: Bool }`), `Option<Pair>`, `Pair ! String`, `#extern` composite callbacks, and standalone WASI execution.

**Gate W4:** `stage-o7-wasm-wasi-cache-coro-cli.test.lts` + `site/features.test.ts` pass 100%.

---

### Stage W5 — Delete All Obsolete Heap-Boxing & Escape-Analysis Bandages

#### Step W5.1 — Delete Dead Machinery from `emit-wasm.lt` (~700+ LOC Removed)
- Delete `inlineBytesTypes`, `fnReturnsFreshPtr`, `blockOnlyReturnsFreshPtr`, `isFreshAllocExpr*`, `isHeapCompositeType`, `fnParamNoEscape`, `scanBlockParamEscape`, `autoFreeLocals`, `autoFreeLocalIds`, `hasAutoFreeEpilogue`, `freshInlrNames`, `collectAutoFreeInfo`, `scanBlockAutoFree`, `scanExprAutoFree`, `emitFreeAutoLocals`, `safeDropFreeLocals`, `collectSafeDropFreeNames`, `scanBlockSafeDrop`, `scanExprSafeDrop`, ephemeral `FieldGet`/`PtrStore`/`DropCall` frees, `needRecValCopy`, and `AddrOf(String)` heap alloc.

#### Step W5.2 — Audit Remaining `__lite_alloc` Call Sites
- Verify `__lite_alloc` is ONLY referenced in `emit-wasm*.lt` for `$Env_*`, capturing `.AddrOf` closure cells, `#export` composite return thunks, and runtime allocator/string/WASI helpers in `emit-wasm-rt.lt`. Zero `$cw_`/`$inlr_`/`$tdrop_`/`$CoroFrame_`/`Slice$` prefix hacks remain.

#### Step W5.3 — Enforce Modular Function-Size Hygiene
- Verify **0 functions > 250 lines** across all `lib/lite/compiler/emit-wasm*.lt` files.

**Gate W5:** Net LOC reduced sharply; zero escape-analysis bandages remain; `./bin/lite test --fast` and all Wasm suites pass 100%.

---

### Stage W6 — Shadow-Stack Performance Optimizations

#### Step W6.1 — Direct `sret` Forwarding & Safe RVO
- Pass `$__sret` directly on `Return(DirectCall/IndirectCall/RecordInit)` and `&dst` directly on unaliased `LocalDecl dst = DirectCall(...)`.

#### Step W6.2 — Inline Scalar / `v128` Copy Fast-Path for Small Composites (`<= 24` Bytes)
- `1/2/4/8` bytes → sized scalar load/store; `16` bytes (`List<T>`, `Slice<T>`, `Point`, `Option<Int>`) → single `v128.load` + `v128.store`; `24` bytes (`(Int, String)`, `Map`, `Set`) → `v128` + `i64`; `> 32` bytes → `memory.copy 0 0`.

#### Step W6.3 — Zero-Copy `PtrLoad(p).field` Projection
- Fold `FieldGet(PtrLoad(p), f)` for scalar/pair fields into a direct load at `p + fld.byteOffset` (zero stack copy on `List<T>.at(i).field`).

#### Step W6.4 — Leaf Function Frame Elision Audit
- Verify scalar-only and read-only composite-param functions emit `frameSize == 0` with zero `$__stack_pointer` traffic.

**Gate W6:** Micro-benchmark & self-host speed strictly improve over Stage W5 and Stage W0 baseline; all 3 backends pass 100% parity.

---

### Stage W7 — Torture Verification, Self-Host Benchmark, Permanent Audits & 3-Gen Seed Promotion

#### Step W7.1 — Comprehensive Shadow-Stack Correctness & Zero-Heap Test Suite
Expand `lib/tests/compiler/codegen/wasm-shadow-stack.test.lts` across C11, Direct `.wasm`, and LiteVM:
1. **Zero-Heap Hot-Loop Proof:** 10M-iteration loops returning `(Int, String)`, `Point`, `Option<Record>`, `Record ! String`, `List<Record>.at(i)`, `#overlap` unions → assert `rt_arena_used_bytes()` delta == **0 bytes**.
2. **Value Semantics & Aliasing Torture:** `x = transform(x)`, `Point { x = p.y, y = p.x }`, nested value-copy independence, chained mutation `mut a.b.c = 42`, deeply nested sibling rvalues `foo(bar(a), baz(b))`, 0-byte empty records/tuples.
3. **`AddrOf` on All Categories:** `Int`, `Bool`, `Float`, SSO `String`, external `String`, nested `rec.inner.field`, static globals.
4. **Closures, `dyn` & Coroutines:** Value-captured composites outliving creating frame (inline copy into `$Env_*`), mutable `$Env_box_*` captures, `IndirectCall` returning `.ValueMem` (single eval of closure expr), `dyn Trait` composite methods, stack & `BoxedTask` `gen`/`task` coroutines.
5. **Stack Unwinding & Overflow Safety:** 10,000 `recover` panics in deep recursion asserting exact `$__stack_pointer` restoration; `--wasm-stack-size=64K` unbounded recursion asserting clean deterministic trap without static corruption.
6. **`rt_arena_reset()` Safety:** Live shadow-stack structs intact across `rt_arena_reset()`.

#### Step W7.2 — Self-Hosting 3-Gen Fixed-Point & Memory/Speed Report
- Run Direct `.wasm` Gen-0 → Gen-1 → Gen-2 → Gen-3; verify bit-exact Gen-2 == Gen-3 convergence and record peak Wasm32 memory (expected massive reduction from 2,350 MB baseline), total `__lite_alloc` calls, compile time, and binary size.

#### Step W7.3 — Permanent Audit Guard & Living Docs Sync
- Add permanent `wasm-shadow-stack-audit` verifying zero escape-analysis regressions, allowed `__lite_alloc` sites only, and 0 functions > 250 lines in `emit-wasm*.lt`.
- Sync [`docs/compiler/internals/backends.md`](lite://repo/docs/compiler/internals/backends.md), [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md), and [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md).
- Run `./bin/lite test --full`, `./bin/lite docs --check`, `./bin/lite corpus-parity`, and `./bin/lite bootstrap verify`.

#### Step W7.4 — Dedicated Atomic 3-Gen Bootstrap Seed Promotion
- Run `./bin/lite bootstrap promote` (regenerating `bootstrap/compiler.c` and `bootstrap/compiler.wasm` with 3-gen fixed point) in its **own dedicated atomic commit**.

**Gate W7 (Completion Gate):** `./bin/lite test --full`, `./bin/lite bootstrap verify`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, `wasm-shadow-stack.test.lts` (`0` heap bytes on value composites), and 3-gen bit-exact `.wasm` self-hosting all pass 100%.

---

## 6. Risk Matrix & Mitigations

| Risk | Severity | Concrete Mitigation Built Into Plan |
|---|---|---|
| Aliasing corruption in `x = transform(x)` when passing `&x` as `$__sret` | High | `LocalSet`/`FieldSet` uses a fixed stack temp slot when RHS may read LHS (`Stage W3.4`); direct RVO only when unaliased (`Stage W6.1`) + torture tests (`Stage W7.1`). |
| Shadow stack overflow in deeply recursive self-hosted compiler functions | High | Default **1 MiB** dedicated stack (configurable via `--wasm-stack-size` / `TargetConfig.wasmStackSize`, e.g. `2M` for `compiler.wasm`) + liveness-pooled local frame slots (`Stage W2.2`) keeping mega-fn frames ~1–4 KiB + unsigned overflow-proof guard trapping cleanly before static data (`Stage W2.4`). |
| `call_indirect` type mismatch between direct fns, closures (`$_cls_*`), and `dyn` trampolines (`$_ifw_*`) | High | Uniform rule: `$__sret: i32` is **always param 0** (before `$env: i32` and all user params), and every `.ValueMem` param is `i32` regardless of `mut` (`Stage W3.1`). |
| Dangling shadow-stack pointer inside escaping closures | High | `$Env_*` remains heap-allocated (`WasmTypeRepr.HeapEnvRef`) and copies captured `.ValueMem` values **inline by value** into `$Env_*` (`Stage W3.2`); mutable captures already live in heap `$Env_box_*`. |
| Stack pointer leak on cooperative panic unwinding (`recover`) | Medium | Single shared function epilogue restores `$__stack_pointer` on `Return`, `UnwindCheck`, and `PanicTrap`; `RecoverBlock` stays inside the same frame (`Stage W2.4`) + 10,000-panic stress test (`Stage W7.1`). |
| Breaking `wasm-bindgen.lt` / JS / WIT / WASI external hosts | Medium | Generalized `kindTag = 11/12` thunks preserve JS `retPtr` + `lt_wasm_free` and `#extern` trailing `outPtr` contracts unchanged (`Stage W4`) while fixing nested-record inline layout parity. |
| Mega-function bloat in `emit-wasm.lt` | Low | Deleting ~700+ LOC of `autoFreeLocals` bandages + modular `emit-wasm-frame.lt` keeps every function **<= 250 lines** (`Stage W5.3`). |

---

## 7. Locked Owner Decisions (2026-12-06)

1. **Default Shadow Stack Size & Configurability — LOCKED:** **`1 MiB` (`1,048,576` B = 16 pages)** default (matching Rust & Zig), configurable across API (`WasmEmitOptions.stackSizeBytes`), `lite.lt` manifest (`TargetConfig.wasmStackSize`), and CLI (`--wasm-stack-size=<bytes|K|M>`), with `2M` available for self-hosted `compiler.wasm` bootstrap builds.
2. **Roadmap Scheduling — LOCKED (`Option A`, Serial `Wave 3`):** Execute **`Plan 15`** serially in **`Wave 3`** — immediately after **`Wave 2` (`Plan 14 Q-B + Q6`)** and immediately before **`Wave 4` (`Plan 13`)** and **`Wave 5` (`Plan 12`)**.

---

## 8. Final Delivery, Atomic Commits & Self-Host Benchmark (`Stage W7.2`)

### 8.1 Atomic Commit History (`main`)

| Stage | Commit | Summary |
|---|---|---|
| `W0` | `3ef88620` | `emit-wasm-types.lt` (`WasmTypeRepr` classifier), `wasm-shadow-stack.test.lts` skeleton, Stage W0 baseline |
| `W1` | `e3282566` | Layout A linear memory, configurable `1 MiB` Shadow Stack (`WasmEmitOptions` / `TargetConfig.wasmStackSize` / `--wasm-stack-size`), static `.bss` globals, static non-capturing `Fn` cells, `__lite_free` `RT_HEAP_BASE` guard |
| `W2` | `e5120b73` | `emit-wasm-frame.lt` (`addrTaken`, `paramIsWritten`, liveness-pooled local frame slots, statement temp watermark, overflow-proof prologue, shared epilogue) |
| `W3` | `0abe8e8c` | Uniform `$__sret` ABI + C11 inline nested composite layout (`emitExprInto` / `emitExprAddr`, `effectiveCompositeSize`, single-eval `IndirectCall`, `compiler-wasm-host.ts` time shims) |
| `W4` | `3d74d6b4` | `#export`/`#extern` (`kindTag = 11/12`) composite thunks + `pkg.lt` ABI JSON `size`/`off` parity + nested composite `wasm-bindgen` round-trip tests |
| `W5` | `a16c26ec` | Deleted all `-525 LOC` of obsolete `autoFreeLocals` / `safeDropFreeLocals` / `fnReturnsFreshPtr` / `fnParamNoEscape` / `inlineBytesTypes` escape-analysis bandages |
| `W6` | `749dd136` | Direct `$__sret` / unaliased `LocalDecl` RVO, overlap-safe inline scalar/`v128` copies (`<= 32B`), zero-copy `PtrLoad(p).field` folding, leaf frame elision |
| `W7.1 + W7.3a` | `8fb1ee29` | 20M-iteration zero-heap torture suite, 10,000 `recover` unwind proof, 64 KiB stack-overflow guard trap, `dyn Trait`/0-byte tests, permanent `wasm-shadow-stack-audit` |
| `W7.3b` | `143403cb` | Living docs sync (`backends.md`, `README.md`, `implementation-status.md`, roadmap & Plan 15 completion record) |
| `W7.3c` | `ac20af64` / `6aa3f1a9` | Zero-sized array target guards (`IndexGet`/`IndexSet`/`emitExprInto`/`emitRecordInitInto`) & dedicated `$__copy_dst`/`$__copy_src` locals in `emitCopyBytes` (fixing `samples/3d/orbital-orrery.lts` for 35/35 `site/build.test.ts` + `site/features.test.ts`) |
| `W7.4` | `4af89f9a` | Dedicated atomic 3-gen `./bin/lite bootstrap promote` (`source=f1723213`, `c=e5bd9cb1`, `wasm=e752b5e9`, `igniter=54fba2dd`) |

### 8.2 Direct `.wasm` Self-Hosting Benchmark (Stage W0 Baseline vs. Stage W7.2)

Measured on the exact same VFS Direct `.wasm` self-host harness (`site/wasm-runtime.ts`, compiling `/project/lib/lite/compiler/root.lts` with `--emit=wasm`):

| Metric | Stage W0 Baseline (`086a61ee`) | Stage W7.2 Post-Plan-15 (`4af89f9a`) | Delta |
|---|---:|---:|---:|
| Peak Wasm32 Linear Memory (`PEAK_MEM_MB`) | `2,167.63 MiB` | **`880.63 MiB`** | **`-1,287.00 MiB` (`-59.4%`, `2.46×` lower)** |
| Gen-0 → Gen-1 Self-Host Wall Time | `6,780 ms` | **`2,652 ms`** | **`-4,128 ms` (`-60.9%`, `2.56×` faster)** |
| Gen-1 → Gen-2 Self-Host Wall Time | — | **`2,447 ms`** | **`2.77×` faster than baseline** |
| `bootstrap/compiler.wasm` Size | `2,942,331 B` | **`3,168,673 B`** | `+7.7%` (`0 B` for 1 MiB Shadow Stack) |
| 3-Gen Bit-Exact Fixed Point (`Gen0 == Gen1 == Gen2`) | Verified | **Verified (`e752b5e9…`)** | Exact SHA-256 match |
| Escape-Analysis Bandages (`autoFreeLocals` etc.) | `~700+ LOC` | **`0 LOC`** | **100% deleted** |
| Sanctioned `__lite_alloc` Sites in `emit-wasm.lt` | Unrestricted | **`3` (`$Env_*`, capturing `.AddrOf`, `#export` thunk)** | Permanently audited |
