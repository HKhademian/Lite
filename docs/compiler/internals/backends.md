# Backends — Direct `.wasm`, Lean `C11`, and `LiteVM`

**Owning sources:** [`lib/lite/compiler/emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt), [`lib/lite/compiler/emit-wasm-types.lt`](lite://repo/lib/lite/compiler/emit-wasm-types.lt), [`lib/lite/compiler/emit-wasm-frame.lt`](lite://repo/lib/lite/compiler/emit-wasm-frame.lt), [`lib/lite/compiler/emit-wasm-rt.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt.lt), [`lib/lite/compiler/emit-wasm-rt-coll.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt-coll.lt), [`lib/lite/compiler/emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt), [`lib/lite/compiler/lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt), [`lib/lite/compiler/pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt)  
**CLI flags:** `--emit wasm|wat|c|h|lti|wit|pkg|lvm`, `--wasm-stack-size <bytes|K|KiB|M|MiB>`, `--run-lvm`, `--lvm-fn FN`, `--lvm-gas N`

Every backend consumes the exact same validated, optimized `LmirModule` from [LiteMIR](lite://doc/compiler/internals/lite-mir) and enforces identical evaluation order, deterministic `Drop`/`defer` cleanup, and cooperative panic semantics.

## Direct `.wasm` & WAT Backend

[`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt) encodes standard WebAssembly 1.0 + SIMD binary modules directly from LiteMIR with zero external toolchains (`wasm-ld` or Emscripten are not required):

- **Structured single-pass emission:** Because LiteMIR is strictly structured, `Block`, `If`, `Loop`, `Break`, and `Continue` emit native WASM structured opcodes directly.
- **Linear-memory Shadow Stack, `sret` ABI & C11 inline layout (`Plan 15`):**
  - [`emit-wasm-types.lt`](lite://repo/lib/lite/compiler/emit-wasm-types.lt) classifies every `LmirType` into a single `WasmTypeRepr` (`.ZeroSized`, `.Scalar`, `.Pair`, `.HeapEnvRef`, `.ValueMem`) with C11-identical inline field offsets and sizes across nested records, tuples, arrays, options, unions, and fallibles (zero `__lite_alloc` calls for value-type composites, zero `autoFreeLocals` escape-analysis heuristics).
  - **Layout A memory map:** `[0..8192)` fixed runtime area → `[8192..dataEnd)` read-only static strings & non-capturing 8-byte `Fn` cells → `[dataEnd..globalsEnd)` zero-initialized static `.bss` globals → `[stackBottom..stackTop)` dedicated downward-growing **Shadow Stack** (`$__stack_pointer`, default **`1 MiB` / 16 pages**, `0` bytes in the `.wasm` binary, configurable via `--wasm-stack-size`, `TargetConfig.wasmStackSize` in `lite.lt`, or `WasmEmitOptions.stackSizeBytes`) → `[heapBase..memory.size)` upward-growing dynamic heap (with `__lite_free` rejecting `ptr < RT_HEAP_BASE`).
  - [`emit-wasm-frame.lt`](lite://repo/lib/lite/compiler/emit-wasm-frame.lt) computes one fixed 16-byte-aligned `WasmFramePlan` per function (liveness-pooled local slots + statement-scoped expression temp watermark), emits an unsigned overflow-proof prologue guard (`(sp - stackBottom) <_u frameSize => unreachable`), restores `$__stack_pointer` via a single shared epilogue on return or `recover` unwind, and elides frames completely (`frameSize == 0`) on leaf scalar/RVO functions.
  - **Uniform `sret` ABI & optimizations:** Internal functions and `call_indirect` signatures pass `$__sret: i32` at param 0 for `.ValueMem` returns, forward `$__sret` / unaliased `&dst` directly (RVO), emit inline scalar / `v128` copies for `<= 32B` composites, fold `FieldGet(PtrLoad(p), f)` to zero-copy loads, and wrap `#export` / `#extern` boundaries via generalized `kindTag = 11/12` ABI thunks matching `wasm-bindgen.lt`.
- **Demand-driven freestanding WASM runtime:** [`emit-wasm-rt.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt.lt) emits only the allocator and SSO/UTF-8 string helpers actually referenced by the module (`List`, `Slice`, `Map`, `Set`, and `Rc` are 100% pure-Lite stdlib records with zero baked backend collection runtimes; [`emit-wasm-rt-coll.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt-coll.lt) is a retired empty stub).
- **Readable WAT (`--emit wat`):** Emits human-readable WebAssembly Text matching the binary section layout for inspection and playground views.
- **Default target profile:** `wasm32` (`TARGET_PTR_BITS = 32`, 64-bit `Int`/`Float` arithmetic, 128-bit SIMD) for 100% browser and WASI portability; the self-hosted compiler itself compiles cleanly to `bootstrap/compiler.wasm` (3-gen bit-exact fixed point in `~2.4s` and `880.5 MiB` peak linear memory).

## Lean Freestanding `C11` Backend

[`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) emits standalone, warning-free C11 compiled with `-std=c11 -Wall -Wextra -Werror` and **zero `-lm` dependency**:

- **Demand-emitted freestanding runtime:** Emits only referenced helper sections (shrinking minimal hello-world `.c` by >60%), covering compact `lt_alloc`/`lt_free` arena-backed memory management, 16-byte immutable SSO/external/jumbo UTF-8 `lt_str_t` strings with generation-guarded UTF-8 scalar caches, pure C11 float formatting/parsing and math helpers, and cooperative `lt_panicking` unwinding (`List`/`Slice`/`Map`/`Set`/`Rc` compile directly from pure-Lite stdlib `record` sources in `lib/type/`).
- **Zero-copy ABI conventions:** Composite records are passed by `const T *` (or `T *` for `mut` parameters) while scalars and `$Env_*` closure boxes stay in registers; definite-init elision removes synthetic zero-initializations and static `$alive_*` drop guards before `cc -O3`/`-Os` runs.
- **Native self-hosting:** `compiler/bootstrap/compiler.c` builds with any C11 compiler (`clang`, `gcc`) with zero runtime libraries beyond libc.

## `LiteVM` Bytecode Backend

[`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) compiles structured LiteMIR into flat stack-frame bytecode (`List<LvmOp>` with explicit `pc` jump targets):

- **Direct execution (`--run-lvm`, `--eval`):** Executes programs immediately without invoking a C compiler or WASM runtime, powering fast `comptime` evaluation, REPL expressions, and cross-backend differential tests.
- **Deterministic gas metering & debugging:** Supports bounded execution (`--lvm-gas N`), single-stepping (`stepLvm`), breakpoints (`Set<Int>`), and `.ltbc` bytecode serialization (`--emit lvm`).

## ABI & Packaging Emitters (`pkg.lt`)

[`pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt) emits cross-language interface artifacts directly from `LmirModule` exports:

- `--emit h` — C11 header declarations matching `emit-c.lt` symbols
- `--emit lti` — Lite binary/interface signature summary
- `--emit wit` — WebAssembly Interface Types (`.wit`) component contract
- `--emit pkg` — Packaged manifest bundle

## Downstream SSA Boundary & Future Backends

Once [LiteMIR Stage 2 passes](lite://doc/compiler/internals/lite-mir#lite-aware-semantic-optimization-passes-optlt) finish, no Lite-specific semantics remain in the IR. General-purpose SSA passes—cost-based inlining heuristics, `-Os` code outlining, LICM, cross-block bounds-check hoisting, GVN, instruction scheduling, and register allocation—are intentionally delegated to downstream optimizers (`cc -O3`/`-Os`, `wasm-opt`) or future native/SSA backends plugging directly into `LmirModule`:

- LLVM IR (`.ll`)
- QBE IR (`.ssa`)
- Cranelift IR (`.clif`)

Because `LmirModule` is strictly typed, flat, and validated, adding any new backend requires zero changes to `LiteToken`, `LiteAST`, `LiteDecl`, `LiteCheck`, or `LiteMIR` lowering.
