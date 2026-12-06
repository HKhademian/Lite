# Backends — Direct `.wasm`, Lean `C11`, and `LiteVM`

**Owning sources:** [`lib/lite/compiler/emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt), [`lib/lite/compiler/emit-wasm-rt.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt.lt), [`lib/lite/compiler/emit-wasm-rt-coll.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt-coll.lt), [`lib/lite/compiler/emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt), [`lib/lite/compiler/lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt), [`lib/lite/compiler/pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt)  
**CLI flags:** `--emit wasm|wat|c|h|lti|wit|pkg|lvm`, `--run-lvm`, `--lvm-fn FN`, `--lvm-gas N`

Every backend consumes the exact same validated, optimized `LmirModule` from [LiteMIR](lite://doc/compiler/internals/lite-mir) and enforces identical evaluation order, deterministic `Drop`/`defer` cleanup, and cooperative panic semantics.

## Direct `.wasm` & WAT Backend

[`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt) encodes standard WebAssembly 1.0 + SIMD binary modules directly from LiteMIR with zero external toolchains (`wasm-ld` or Emscripten are not required):

- **Structured single-pass emission:** Because LiteMIR is strictly structured, `Block`, `If`, `Loop`, `Break`, and `Continue` emit native WASM structured opcodes directly.
- **Demand-driven freestanding WASM runtime:** [`emit-wasm-rt.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt.lt) emits only the allocator and SSO/UTF-8 string helpers actually referenced by the module (`List`, `Slice`, `Map`, `Set`, and `Rc` are 100% pure-Lite stdlib records with zero baked backend collection runtimes; [`emit-wasm-rt-coll.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt-coll.lt) is a retired empty stub).
- **Readable WAT (`--emit wat`):** Emits human-readable WebAssembly Text matching the binary section layout for inspection and playground views.
- **Default target profile:** `wasm32` (`TARGET_PTR_BITS = 32`, 64-bit `Int`/`Float` arithmetic, 128-bit SIMD) for 100% browser and WASI portability; the self-hosted compiler itself compiles cleanly to `compiler/bootstrap/compiler.wasm`.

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
