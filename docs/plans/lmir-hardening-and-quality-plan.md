# Lite v2 Compiler Hardening, LiteMIR Refinement, Code Quality, and Internals Documentation Plan

Status: **Completed, 2026-12-04** (`Stages 0–4`, `Steps 0.1–4.2`, `Gates 0–4` all complete and verified across `C11`, Direct `.wasm`, `LiteVM`, site build, and 3-generation bootstrap fixed point). This document specifies the staged compiler-hardening plan running **after** the completed [WASM, Freestanding Runtime, LiteMIR, and LiteVM Implementation Plan](lite://repo/docs/plans/wasm-mir-plan.md) (`Steps 0–5`, v1 retired at `1e940f73`), and **before** the follow-up [Workspace, Project Config, Toolchain Manager, and Lib-First Tooling Plan](lite://repo/docs/plans/workspace-and-tooling-plan.md) (`Stages W1–W5`, `Steps W1.1–W5.2`). It covers codebase quality hardening, strict structured LiteMIR verification, Selective Structured ANF, Lite-aware semantic LiteMIR optimization passes, full compiler internals documentation (published in the repo and on the online site), and late language ergonomics cleanup.

> [!NOTE]
> **Plan Chain & Stable IDs:**
> 1. **Completed:** [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md) — `Steps 0–5` (v2 self-hosting + v1 retirement complete).
> 2. **Completed (this plan):** [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) — `Stages 0–4`, `Steps 0.1–4.2`, `Gates 0–4` (completed at `45662a11`).
> 3. **Completed (inserted after `Gate 0`):** [`freestanding-runtime-plan.md`](lite://repo/docs/plans/freestanding-runtime-plan.md) — `Stages R0–R4`, `Steps R0.1–R4.2`, `Gates R0–R4` (`v2` path/symbol flattening + `Lite*` code naming, freestanding zero-`libc` C11/WASM runtime, 16-byte SSO `lt_str` + SWAR + 256-entry cache, direct value-struct containers, `#intrinsic #protected` lifecycle interfaces, and canonical-op cleanups).
> 4. **Completed:** [`workspace-and-tooling-plan.md`](lite://repo/docs/plans/workspace-and-tooling-plan.md) — `Stages W1–W5`, `Steps W1.1–W5.2`, `Gates W1–W5` (post-hardening workspace, project config, toolchain manager, and lib-first tooling).
> 5. **Active Next:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — `Stages V0–V5`, `Steps V0.1–V5.2`, `Gates V0–V5` (legacy `#host`/`builtin/`/`$getIndex` retirement, idiomatic cleanup, test-import hygiene, retiring `compiler/` into `bootstrap/`/`lib/tests/compiler/`/`docs/`, binary `.ltbc`/`.lmir`, 3-tier `litevm`/`liblitevm`, Playground Pipeline Inspector, persistent `lite-lsp`/VS Code, `-O3`, and living docs).
> 6. **Queued Next:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — `Stages M0–M5`, `Steps M0.1–M5.2`, `Gates M0–M5` (uniform module propagation, parallel block-local imports, inline `module { ... }`, and parameterized `module<...> { ... }`).
> 7. **Queued Next:** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — `Stages C0–C7`, `Steps C0.1–C7.3` (`C1.0–C1.4`), `Gates C0–C7` (3-backend `Drop` audit, explicit FSMs, move-only stackless LiteMIR resumables, Submit/Park multiplexing, union yield lifting, flat `br_table` lowering, `[no-suspend]` elision, streams, and cooperative concurrency; `Stage C1` is independent).

---

## Guiding Principles & Non-Negotiables

1. **Zero regressions across all targets:** Every atomic commit keeps `LiteMIR -> .wasm`, `LiteMIR -> C11`, `LiteMIR -> LiteVM`, 3-generation bootstrap fixed points, and the browser playground 100% green.
2. **Strict Structured Control Flow in LiteMIR:** Never let LiteMIR drift into a flat CFG with arbitrary `goto` jumps. Keeping structured control flow (`if`/`else`, `loop`, `block`, `break`, `continue`, `return`) guarantees 1-to-1 `LiteMIR -> .wasm` emission with **zero Relooper/Stackifier** and keeps `LiteMIR -> C11` clean and readable.
3. **Clean Semantic vs. Low-Level Optimization Split:** Perform **Lite-aware semantic optimizations** in LiteMIR (where Lite type, ownership, interface, and panic semantics exist). Once lowered, delegate **Lite-agnostic low-level SSA optimizations** to downstream optimizers (`clang`/`gcc -O3`/`-Os`, `wasm-opt`, or future `.ll`/`.ssa`/`.clif` backends).
4. **Deterministic Evaluation Order Everywhere:** Guarantee exact left-to-right Lite evaluation order across `C11` (avoiding ISO C unspecified argument order), Direct `.wasm`, and `LiteVM` without GNU statement-expression extensions or backend-specific hacks.
5. **Monomorphization-First with First-Class `dyn`:** Prefer static specialization ("function copying") for zero-overhead generics and interfaces by default, while openly supporting `dyn` (tagged/vtable dynamic dispatch) and devirtualizing it when concrete types are statically known.
6. **Documentation as a First-Class Deliverable:** Every compiler stage (`LiteToken`, `LiteAST`, `LiteDecl`, `LiteCheck`, `LiteMIR`, `Backends`) is documented clearly for both contributors and online site readers, cross-linked to real source modules and `--dump-*` CLI inspection flags.

---

## Execution Reporting & Plan-Deviation Protocol

To keep multi-stage execution transparent and easy to track across sessions, the executor **must** report concisely and frequently:

1. **Per-Step Progress & Remaining Work:** After each completed step or atomic commit (and before starting a new stage), report:
   - **Active / Completed ID & Name:** exact Stage, Step, and sub-step IDs (e.g., `Stage 0 / Step 0.2 — Narrow lib/internal/primitives.lt Boundary`) plus commit hash(es).
   - **Remaining Steps:** ordered list of remaining steps in the current stage and the immediate next step up.
   - **Verification Status:** exact commands run (`--full`, `corpus-parity`, `bootstrap verify`, `docs --check`) and pass/fail results.
2. **Immediate Reporting of Plan Changes, Findings & Blocker Resolutions:** Whenever the executor hits an unplanned blocker, discovers a hidden invariant/bug, or implements an immediate workaround/resolution that was **not** part of the original step specification, report it immediately (do not silently absorb it):
   - **Finding / Blocker:** root cause with exact file/symbol references.
   - **Immediate Resolution:** what was done to unblock the step and keep gates green.
   - **Plan Impact:** whether the step scope changed, whether a follow-up cleanup item is needed in a later stage/plan, or whether user confirmation is required before deviating from a non-negotiable.

---

## Target Architecture & Optimization Boundary

```mermaid
flowchart LR
    SRC["Source (.lt)"] --> LTOK["LiteToken (Lite Tokens)"]
    LTOK --> LiteAST["LiteAST (Untyped Arena AST)"]
    LTOK --> LDECL["LiteDecl (DeclIndex + Early Cutoff)"]
    LiteAST --> LCHK["LiteCheck (Demand-Driven TypeCheck + LSP)"]
    LDECL --> LCHK
    LCHK --> ANF["LiteMIR Lowering (Strict Structured + Selective ANF)"]
    ANF --> LOPT["LiteMIR Semantic Opts (Lite-Aware)"]
    LOPT --> DWASM["Direct .wasm / .wat"]
    LOPT --> MC["Lean C11"]
    LOPT --> LiteVM["LiteVM Interpreter / Bytecode"]
    DWASM -.-> WOPT["Optional wasm-opt (SSA / -Os / -O3)"]
    MC -.-> CC["clang / gcc (SSA / -O3 / -Os)"]
    LOPT -.-> FUT["Future: .ll / .ssa / .clif (or In-House SSA)"]
```

> [!NOTE]
> **Canonical Readable `Lite*` Terminology:** Use clear `Lite*` names across documentation, diagnostics, and new APIs: **`LiteToken`**, **`LiteAST`**, **`LiteDecl`**, **`LiteCheck`**, **`LiteIR`** / **`LiteMIR`** (typed structured mid-level IR; `.lmir` / `--dump-lmir` CLI aliases retained), and **`LiteVM`** (`lvm` / `litevm` acceptable short forms).

---

## Stage 0 — Post-Cutover Baseline Audit & Code Quality Hardening

Before refining LiteMIR lowering or adding optimization passes, audit the completed v2 compiler codebase and land structural code quality improvements in atomic commit order (`0.1 -> 0.2 -> 0.3 -> 0.4 -> 0.5 -> 0.6`) so every subsequent stage builds on a clean, maintainable foundation.

### Step 0.1 — Baseline Audit, `lower.lt` Modularization & Backend Coverage Check
- **0.1.1 Split `lower.lt` monolith & extract `validate.lt` / `opt.lt`:** Break up the monolithic [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt) (and its giant `lowerExpr`) into focused modules (e.g., `lower-types.lt`, `lower-expr.lt`, `lower-stmt.lt`) and extract LiteMIR validation (`validate.lt`) and optimization passes (`opt.lt`) before adding Selective ANF (Stage 1) and semantic passes (Stage 2).
- **0.1.2 Verify pre-cutover boundaries & LiteMIR node coverage:** Confirm legacy v1 retirement is complete, audit remaining `lite_host` extern shims for migration onto `lib/internal/*` `#intrinsic`s, and close remaining backend LiteMIR node coverage gaps (`ArrayInit` in `emit-c.lt`, `AddrOf`/`IndirectCall` in `lvm.lt`, and `IndexGet`/`IndexSet`/`PtrLoad`/`PtrStore`/`DynCall`/`TupleInit`/`UnionWrap`/`FallibleOk`/`FallibleErr` where still desugared).
- **0.1.3 Structural & invariant audit:** Review module boundaries, file cohesion, naming consistency (`LiteToken`, `LiteAST`, `LiteDecl`, `LiteCheck`, `LiteMIR`, backends), and invariant assertions across the v2 compiler.

### Step 0.2 — Narrow `lib/internal/primitives.lt` Boundary & Explicit Hardware Intrinsic Semantics
- **0.2.1 Collapse to 4 hardware-exact `#intrinsic` families & move stdlib types out of `lib/internal/`:**
  - Keep only the 4 hardware register-class `#intrinsic` families—**signless `IntegerBits<BITS>`** (merging `SignedBits` + `UnsignedBits`, matching WASM `i32`/`i64`, LLVM IR, and CPU GPRs), **`FloatBits<BITS>`** (separate FP register class & ABI), **`SimdBus<BITS>`** (separate SIMD vector bus), and **`RawPtr<T>`**—plus `TARGET_*` constants and raw hardware `#intrinsic` ops in [`lib/internal/primitives.lt`](lite://repo/lib/internal/primitives.lt). Move `Unit` (`distinct IntegerBits<0>`), `Bool` (`distinct IntegerBits<1>`), `SignedInt*`, `UnsignedInt*`, `Int`, `Float*`, `Simd`, and `SimdNative` completely into `lib/type/*`.
  - **ABI & sub-word signedness boundary:** While internal integer storage and ops are signless/op-signed (`IntegerBits<BITS>`, with `intAddWrap`/`SubWrap`/`MulWrap` lowering through `uint*_t` in C11 to avoid ISO C signed-overflow UB), public `#export`/`#extern`/`.h`/`.wit`/`.lti` ABI descriptors (`int32_t`/`s32` vs. `uint32_t`/`u32`) and sub-word WASM memory loads (`i32.load8_s` vs. `i32.load8_u`, `i32.load16_s` vs. `i32.load16_u`) preserve signedness explicitly from the `lib/type/*` `SignedInt*`/`UnsignedInt*` types.
- **0.2.2 Decouple const-generic `BITS`, internal bools & target widths (`CompilerInt` / `CompilerBool` / `SignedIntPtrSize` / `UnsignedIntPtrSize`):**
  - Use private (non-`pub`) internal aliases inside [`lib/internal/primitives.lt`](lite://repo/lib/internal/primitives.lt): `CompilerInt := alias IntegerBits<64> #intrinsic;` (64-bit integer kind supporting `SimdBus<512>` / `T.bitSize` and Lite's integer literals while breaking the bootstrap cycle) and `CompilerBool := alias IntegerBits<1>;` (readable 1-bit return type for comparisons and overflow/carry flags with zero extra compiler magic). `lib/internal/` never defines or exports stdlib `Int` or `Bool`.
  - Keep **pointer width**, **native scalar data-word width**, and **SIMD bus width** explicitly separate with zero redundant `#intrinsic` constants: derive pointer width directly from the single source of truth `RawPtr<T>.bitSize` (`TARGET_PTR_BITS := RawPtr<IntegerBits<0>>.bitSize`, not a separate `#intrinsic`), alongside `#intrinsic` `TARGET_WORD_BITS` (`8`/`16`/`32`/`64`) and `TARGET_SIMD_BITS` (`0`/`128`/`256`/`512`)—supporting `wasm32` (32-bit pointers + 64-bit native ops for 100% browser/Safari portability), 64-bit native, and future embedded/microcontroller targets where data lane and pointer lane differ.
  - Define pointer-sized integer types in `lib/type/*` as **`distinct IntegerBits<TARGET_PTR_BITS>`** (`UnsignedIntPtrSize` for buffer `len`/`cap`, byte sizes, `memCopy`; `SignedIntPtrSize` for signed pointer offsets / `ptrDiff`, keeping them nominally distinct to the checker while `lib/internal/` operates on raw `IntegerBits<TARGET_PTR_BITS>`)—cutting `String`/`Slice` internal headers in half on `wasm32` (8 bytes instead of 16) while keeping public Lite APIs strictly `Int` (`SignedInt64`) with zero `usize` cast friction.
- **0.2.3 Explicit, long, flag-returning hardware intrinsic names & semantics (wired directly to `LmirIntrinsicOp`):**
  - **Sign-agnostic ops (defined once on `IntegerBits<BITS>`):** two's-complement wrapping arithmetic (`intAddWrap`, `intSubWrap`, `intMulWrap`), bitwise & left shift (`intBitAnd`, `intBitOr`, `intBitXor`, `intBitNot`, `intShiftLeft`), narrowing (`intTruncate: fn<FromBits, ToBits>(...): IntegerBits<ToBits>`, completing replacement of legacy `intCast` alongside widening), and bit equality (`intEq` returning `CompilerBool`).
  - **Flag-returning overflow/carry ops (pure `(result, overflowFlag)` tuples, zero mutable CPU flag state or built-in panic):** `signedIntAddOverflow`, `unsignedIntAddOverflow` (carry), `signedIntSubOverflow`, `unsignedIntSubOverflow` (borrow), `signedIntMulOverflow`, `unsignedIntMulOverflow` — each returning `(IntegerBits<BITS>, CompilerBool)` so `lib/type/*` implements panicking `+`, fallible `T ! E`, saturating, checked, or multi-precision arithmetic in pure Lite.
  - **Sign-sensitive ops:** division/remainder (`signedIntDiv`, `unsignedIntDiv`, `signedIntRem`, `unsignedIntRem`), right shifts (`signedIntShiftRight` arithmetic vs. `unsignedIntShiftRight` logical), widening (`signedIntExtend` vs. `unsignedIntExtend`), float conversions (`signedIntToFloat`, `unsignedIntToFloat`, `floatToSignedInt`, `floatToUnsignedInt`), and minimal 1-bit hardware comparisons (`signedIntLt`, `unsignedIntLt`, `floatEq`, `floatLt`, `floatLe` returning `CompilerBool`, retiring 3-way `intCmp(...): Int` / `floatCmp(...): Int`).
  - **Touch-once backend integration:** Introduce the `LmirIntrinsicOp` `enum` right here when lowering these intrinsics so backend dispatch in `emit-wasm.lt`, `emit-c.lt`, and `lvm.lt` is rewritten **once** (not first as strings in `0.2.3` and again as enums in `0.5.1`).
  - Keep `#intrinsic` ops pure hardware primitives; let `lib/type/*` own Lite's panic/fault/saturating/wrapping policies (including div-by-zero and `MIN / -1` checks).
- **0.2.4 Control intrinsics (`Never`):** `trap(): Never` is the defined halt/abort intrinsic; any `Never`-returning call automatically marks subsequent code as statically dead/unreachable in LiteCheck and LiteMIR (avoiding an unsafe C11 `__builtin_unreachable()` UB footgun unless explicitly needed later in `lib/internal/*`).

### Step 0.3 — Return Type-Owned Methods & `Formattable`/`Debug` Impls to Owning `lib/type/*` Modules
- **0.3.1 Move methods/impls back to owning types:** Leveraging v2's single-pass cyclic imports + demand-driven stdlib checking, move `Bool.toText`, `Float32`/`Float64.toText`, `SignedInt64.toText`, `UnsignedInt64.toText`, `String` `Formattable`/`Debug`, and `List<String>.join` out of [`lib/type/formattable.lt`](lite://repo/lib/type/formattable.lt) back to their owning modules (`bool.lt`, `int.lt`, `uint.lt`, `float.lt`, `string.lt`, `list.lt`), shrinking `formattable.lt` to just `Formattable`, `Debug`, `format`, and `debug`.
- **0.3.2 Shared helpers, cycle hygiene & `_fmt` cleanup:** Land strictly after legacy v1 retirement (so mutual imports across `lib/type/*` run exclusively on v2). Keep shared formatting helpers (like `decimalDigitChar`) in one shared internal/helper module instead of duplicating them across `int.lt`/`uint.lt`; restrict mutual-import cycles strictly to core `lib/type/*` pairs so incremental early-cutoff cache invalidation stays tight; remove all dead `_fmt := import "type/formattable";` side-effect imports (169 baseline sites across `lib/`, `tools/`, and `compiler/`).

### Step 0.4 — Strongly-Typed Arena IDs (`distinct Int` / `alias`), Shared Domain Types & Naming Consistency
- **0.4.1 Define concrete typed IDs & shared domain types:**
  - `LiteToken` (`lexer.lt`): `TokenId := distinct Int`, `ByteOffset := alias Int` (or `distinct Int`).
  - `LiteAST` / `LiteDecl` (`ast.lt`): `AstTypeId`, `AstExprId`, `AstStmtId`, `AstDeclId` (`distinct Int`).
  - `LiteCheck` / `Cache` (`check.lt`, `cache.lt`): `CheckTypeId := distinct Int`, `ContentHash := alias String`, `ModulePath := alias String`.
  - `LiteMIR` (`lmir.lt`, `lower.lt`): `LmirTypeId`, `LmirExprId`, `LmirStmtId`, `LmirBlockId`, `LmirLocalId`, `LmirFnId` (`distinct Int`).
  - `Direct .wasm` (`emit-wasm.lt`): `WasmTypeId`, `WasmFnId`, `WasmLocalId` (`distinct Int`), plus `WasmValType` (`enum` replacing raw `0x7F`/`0x7E` `Int` opcode bytes).
  - `LiteVM` (`lvm.lt`): `LvmPc`, `LvmSlot`, `LvmFnId`, `LvmObjId` (`distinct Int`).
  - Shared location records: `SourcePos` / `SourceSpan` replacing repeated `errorLine`/`errorColumn`/`endLine`/`endColumn` fields across `lexer.lt`, `ast.lt`, `parser.lt`, `cache.lt`, and `lsp.lt`.
- **0.4.2 Standardize naming & eliminate cryptic abbreviations across `lib/lite/compiler/v2/*`:** Replace cryptic or inconsistent abbreviations (`tokIdx` / `endTokIdx`, `tyId` vs. `typeId`, `errorCol` vs. `errorColumn`, `curModPath`, `st`, and inconsistent `*Idx` vs. `*Id` suffixes) with full, clear, self-documenting names (`tokenId`, `endTokenId`, `typeId`, `column`, `currentModulePath`, consistent `*Id` for handles), paired with `0.4.1` so each field is touched once.
- **0.4.3 Apply fallback, accessor & heterogeneous-pool guardrails:**
  - Where `distinct` hits a temporary ergonomic or interop blocker, use a documented `alias Int` (`DeclId := alias Int;`) as a 1-line-upgradeable stepping stone rather than leaving raw `Int`.
  - Provide domain sentinels/helpers (`DeclId.NONE`, `id.isNone()`, `id.isValid()`) and route arena indexing through typed accessors (`m.expr(id)`) or a typed `Arena<Id, T>` helper to avoid cast noise.
  - **Heterogeneous `childIds: List<Int>` pool trap:** Both [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt) and [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) store a single shared heterogeneous flat pool (`childIds: List<Int>`) whose slices hold different node kinds depending on the parent node (e.g., expressions, statements, parameters, fields, types). Do **not** force a single `distinct` ID type onto a heterogeneous pool—either encapsulate `childIds` behind typed parent-specific accessors (e.g., `m.exprArg(node, i): AstExprId`) or split it into typed child pools (`exprChildIds: List<AstExprId>`, `stmtChildIds: List<AstStmtId>`, etc.), and document the invariant clearly in both code and Step 3.1 internals docs.
  - Keep ordinary counts, lengths (`checkedDeclCount`, `n`), and loop indices (`i`) as plain `Int`.

### Step 0.5 — Replace Remaining Stringly-Typed Ops/Kinds & Magic Opcodes with Exhaustive `enum`s
- **0.5.1 Canonical LiteMIR op `enum`s (panic on unknown ops):** Complete the enum migration started with `LmirIntrinsicOp` in `0.2.3` by purging all remaining double-representation stringly-typed operator dispatch across [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt), [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt), [`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt), [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt), and [`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) (e.g., `if op == "+" or op == "floatAdd"`) in favor of exhaustive typed `enum`s (`LmirBinaryOp`, `LmirUnaryOp`, `LmirIntrinsicOp`). Normalize syntax tokens (`+`, `:/`, `=!=`) once during `AST -> LiteMIR` lowering so backends never match two representations or perform linear `String` comparison chains, and enforce **panic-by-default** for any unknown or unhandled op instead of silent fallthrough.
- **0.5.2 Named `WasmOpcode` constants/`enum`:** Replace raw decimal magic opcode bytes (`mut code.pushBack(160); /* 0xA0 */`) in [`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt) with named `WasmOpcode` constants/enum variants (`F64_ADD`, `I64_DIV_S`, etc.).
- **0.5.3 Replace stringly-typed kinds in `check.lt` & `lsp.lt`:** Convert stringly-typed `sym.kind == "Decl"` / `"Module"` in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) and [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) plus completion kinds (`"method"`, `"function"`, `"record"`, ...) in [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) into proper `enum`s (`SymbolKind`, `LspCompletionKind`) for exhaustiveness checking and zero string-dispatch overhead.

### Step 0.6 — Idiomatic Receiver-Based APIs & Value-Copy Investigation
- **0.6.1 Nested-arena in-place mutation & copy investigation (prerequisite):** Audit and benchmark whether embedding large arena records (such as `m: ast.ModuleAst` inside `Parser`) mutates nested fields (`self.m.exprs.push(...)`) strictly in-place and moves cleanly on return (`return p.m`) without accidental deep copies or extra ARC churn. Where current codegen still copies on nested-field return, either fix the move path or keep the arena parameter separate until Step 2.3 (last-use move elision) lands.
- **0.6.2 Migrate free-function state threading to pass-owned receivers:** Replace repetitive free-function chains (e.g., `(m: mut ast.ModuleAst, st: mut ParseCursor)` in [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt)) with clean instance methods on **pass-owned state records** (`Lexer`, `Parser`, `TypeChecker`, `LmirBuilder`, `WasmEmitter`, `C11Emitter`) and shared value types (`lexer.Token` for `tok.isSym`, `tok.isKw`, `tok.isNameTok`, etc.), keeping passive data products (`ModuleAst`, `LmirModule`) free of pass-specific methods.

### Gate 0 — Stage 0 Verification Gate
- `./bin/lite test --full` and `./bin/lite corpus-parity` pass with zero regressions across `C11`, `.wasm`, and `LiteVM`.
- `./bin/lite bootstrap verify` confirms 3-generation fixed points on both `C11` and `.wasm`.
- **Next before `Stage 1`:** Execute [`freestanding-runtime-plan.md`](lite://repo/docs/plans/freestanding-runtime-plan.md) (`Stages R0–R4`) so `Stage 1` (ANF + lifecycle cleanup unwinding) and `Stage 2` (semantic opts) operate on flattened `lib/lite/compiler/` paths, freestanding zero-`libc` SSO strings, direct value-struct containers, and `#intrinsic #protected` lifecycle interfaces.

---

## Stage 1 — Strict Structured LiteMIR Audit & Selective Structured ANF

Ensure LiteMIR strictly obeys structured control flow (eliminating any Relooper/Stackifier need) and introduce Selective Structured ANF during `AST -> LiteMIR` lowering in atomic commit order (`1.1 -> 1.2 -> 1.3`) so evaluation order, temporary drops, and panic checks are 100% deterministic across all backends.

### Step 1.1 — Audit & Enforce Strict Structured Control Flow in LiteMIR
- **1.1.1** Audit all LiteMIR node definitions, lowering passes (`match`, `defer`/`finally`/`Drop`, `T ! E` propagation, cooperative `lt_panicking` unwinding), and emitters to verify zero flat-CFG / arbitrary-jump drift.
- **1.1.2** Fix any unstructured jump shortcuts discovered in the implementation so every construct lowers cleanly to structured `if`/`else`, `loop`, `block`, `break`, `continue`, and `return`.
- **1.1.3** Add a LiteMIR structural validator check (run under debug/test builds and `--dump-lmir`) that enforces structured block nesting and valid branch targets.

### Step 1.2 — Implement Selective Structured ANF in `AST -> LiteMIR` Lowering
- **1.2.1** Keep `LiteAST` (Arena AST) completely nested and syntactic for LSP, formatter, and docgen.
- **1.2.2** During `AST -> LiteMIR` lowering, flatten any sub-expression that has **side effects, function calls, allocations/`Drop`, `T ! E` propagation, or potential panics** into sequential temporary `LmirStmt` bindings (`_t0`, `_t1`, ...) in exact left-to-right evaluation order.
- **1.2.3 Selective rule (avoid `-O0` Wasm bloat):** Keep pure leaf and side-effect-free scalar/arithmetic expressions (literals, local reads, pure `#intrinsic` ops) inline in `LmirExpr`—or fold single-use temps back onto the Wasm operand stack in the `.wasm` emitter—so unoptimized Direct `.wasm` avoids redundant `local.set`/`local.get` pairs.

### Step 1.3 — Cross-Backend Evaluation-Order & Temporary-Lifetime Verification
- **1.3.1** Add differential tests covering side-effecting call arguments (`f(a(), b())`), nested `T ! E` propagation inside expressions, temporary `Drop.drop` + `defer` LIFO order on normal and panicking paths, and Direct `.wasm` stack-hygiene checks.

### Gate 1 — Stage 1 Verification Gate
- LiteMIR structural validator (`1.1.3`) passes across the entire repository, stdlib, and test suite.
- Differential evaluation-order, temporary-drop, and panic-unwinding tests (`1.3.1`) produce identical stdout/stderr/exit status across `C11` (`-O0` and `-O3`), Direct `.wasm`, and `LiteVM`.
- Direct `.wasm` binary size and instruction count show no regression on pure arithmetic benchmarks.
- `./bin/lite test --full` and `./bin/lite bootstrap verify` (3-gen fixed point) pass.

---

## Stage 2 — Lite-Aware Semantic LiteMIR Optimization Passes

Implement high-value, Lite-specific semantic optimization passes on LiteMIR in atomic commit order (`2.1 -> 2.2 -> 2.3 -> 2.4`)—passes that downstream C/WASM optimizers cannot easily perform—while keeping Lite-agnostic low-level SSA optimizations cleanly delegated downstream.

### Step 2.1 — Small `#intrinsic` & Interface-Wrapper Inlining
- **2.1.1** Inline trivial `#intrinsic` and operator/indexing interface wrappers (e.g., `Plus`, `Minus`, `Mul`, `Div`, `Index`, `IndexMut` desugared from `a + b` and `x[i]`) directly in LiteMIR.
- **2.1.2** Verify zero wrapper call overhead in Direct `.wasm`, `LiteVM`, and `C11 -O0` without introducing general cost-based inlining complexity.

### Step 2.2 — Definite-Initialization Analysis & Redundant Zero-Init Elision
- **2.2.1** Run structured definite-initialization analysis over LiteMIR blocks and eliminate redundant zero-initializations whenever full overwrite before read is statically proven.
- **2.2.2** Remove runtime 1-byte `maybe` init/drop guards wherever initialization state is statically determined.

### Step 2.3 — Last-Use / ARC `Copy`+`Drop` → `Move` Elision & `no-panic` Propagation
- **2.3.1** Generalize last-use detection across flattened `LmirStmt` sequences (beyond adjacent same-block `CopyCall` + `DropCall`) and convert `Copy` + `Drop` pairs into zero-cost bitwise `Move`s.
- **2.3.2** Fix and complete `no-panic` call-graph propagation: recursively scan all nested `If`/`Loop`/`Block`/`RecoverBlock` bodies (fixing the baseline starter bug that only scanned top-level statements of `f.bodyBlockId`), iterate bottom-up to a true fixed point (removing the fixed 3-pass cap), and omit cooperative `lt_panicking` checks after calls to proven `no-panic` functions.

### Step 2.4 — `dyn` Devirtualization, Simple Constant Folding & Dead-Code Elimination
- **2.4.1** Implement `dyn Interface` devirtualization when the concrete type is statically known (complementing Lite's monomorphization-first default).
- **2.4.2** Expand lightweight constant folding (aligned with Step `0.2.3` canonical intrinsic enums) and DCE over LiteMIR to clean up post-lowering and post-inlining artifacts, and retire the unused `LmirOptStats.boundsHoisted` counter to stay consistent with Stage 2's downstream SSA boundary.

### Explicit Downstream Boundary (Out of Scope for Stage 2)
Once Stage 2 finishes, no Lite-specific semantics remain in the lowered code. The following Lite-agnostic SSA passes remain delegated to `clang`/`gcc` (`-O3`/`-Os`), `wasm-opt`, or future backends (`.ll`, `.ssa`, `.clif`):
- General cost-based function inlining heuristics.
- `-Os` code factoring / outlining (deduplicating repeated/cold sequences for code size).
- Aggressive loop-invariant code motion (LICM) and cross-block slice/array bounds-check hoisting.
- Global Value Numbering (GVN), instruction scheduling, and register/local coalescing.

### Gate 2 — Stage 2 Verification Gate
- Dedicated LiteMIR dump tests (`--dump-lmir`) verify:
  - `2.1` Operator/index wrappers inline to direct `#intrinsic` ops.
  - `2.2` Proven overwrites emit zero redundant zero-inits.
  - `2.3` Last-use values lower to moves without copy+drop churn, and proven `no-panic` call chains emit zero unwind checks.
  - `2.4` Known-concrete `dyn` calls devirtualize cleanly.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, and `./bin/lite bootstrap verify` pass identically across `C11`, `.wasm`, and `LiteVM`.

---

## Stage 3 — Complete Compiler Internals & Pipeline Documentation (Repo + Online Site)

Deliver thorough, readable technical documentation of the entire v2 compiler pipeline and internals in atomic commit order (`3.1 -> 3.2`), published both in the repository and on the online documentation site.

### Step 3.1 — Author Complete v2 Compiler Architecture & Stage Guides
- **3.1.1 `LiteToken` (Lite Tokens):** Single-pass lexer architecture, token encoding, pre-matched bracket spans, attached comments (`//`, nested `/* ... */`, raw `/*# ... #*/`), and `--dump-tokens` walkthrough.
- **3.1.2 `LiteAST` (Lite Arena AST):** Untyped flat arena layout (`ExprNode`, `StmtNode`, `DeclNode`, `TypeNode`), typed ID / `childIds` invariants, why the AST remains syntactic/untyped for LSP/formatter/docgen, per-file AST caching, and `--dump-ast` walkthrough.
- **3.1.3 `LiteDecl` (Lite DeclIndex):** Top-level `pub` declaration table (`name -> declId`), explicit import edges, `pub import` barrel forwarding, cyclic-import resolution without multi-pass parsing, and public interface hashing ("early cutoff").
- **3.1.4 `LiteCheck` (Demand-Driven TypeCheck):** On-demand checking for `lib/*`/deps vs. full checking for active projects, contextual dot resolution, interface/operator/property desugaring, and LSP integration.
- **3.1.5 `LiteMIR` (Lite MIR):** Typed Structured LiteMIR arenas, strict structured control-flow invariant (no Relooper/Stackifier), Selective Structured ANF, semantic optimization passes (Stage 2), `.lmir` serialization, and `--dump-lmir` walkthrough.
- **3.1.6 `Backends`:** Lowering paths for **Direct `.wasm` (+ `--emit wat`)**, **Lean `C11`** (freestanding runtime + `cc -O3`/`-Os`), and **`LiteVM`** (direct interpreter + flattened bytecode), plus the downstream SSA boundary and future backend hooks (`.ll`, `.ssa`, `.clif`).

### Step 3.2 — Wire Standalone CLI `--dump-*` Flags, Publish to Online Site & Cross-Link
- **3.2.1** Expose `--dump-tokens`, `--dump-ast`, and `--dump-lmir` on standalone [`driver.lt`](lite://repo/lib/lite/compiler/driver.lt) (matching [`tools/src/checker.lts`](lite://repo/tools/src/checker.lts)) so all documented inspection commands work directly from the standalone v2 CLI.
- **3.2.2** Wire the new compiler internals section into the online site navigation and search index.
- **3.2.3** Cross-link each stage page to its owning source files, relevant CLI flags (`--dump-tokens`, `--dump-ast`, `--dump-lmir`, `--emit wat`), and executable examples.

### Gate 3 — Stage 3 Verification Gate
- Online site builds cleanly with zero broken internal links, fragments, or missing navigation entries.
- Every documented `--dump-*` command and example output matches actual `litec` v2 output.

---

## Stage 4 — Late Language Ergonomics & Boilerplate Cleanup

Language-level ergonomic improvements identified during compiler hardening, sequenced in atomic commit order (`4.1 -> 4.2`) after core LiteMIR hardening and docs so language changes stay cleanly isolated.

### Step 4.1 — Built-in `Enum` Read-Only Variant-Name Property
- **4.1.1 Motivation:** Compiler modules repeat large hand-written `match` tables just to stringify enum variants (e.g., `LmirTypeKind.name`, `LmirStmtKind.name` in [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt), and similar helpers in `LiteToken`/`LiteAST`/`LiteCheck`).
- **4.1.2 Design & protection:** Expose a protected, compiler-owned **read-only property** on enums (exact name TBD: e.g., `name` / `text`, consistent with built-in read-only properties like `T.bitSize`) returning the variant's exact source identifier; reject conflicting user redefinitions with a clear compile-time diagnostic.
- **4.1.3 Zero-cost when unused:** Lower to a static O(1) tag-indexed `String` table in LiteMIR emitted lazily / dropped by DCE when unreferenced—so when a developer uses a custom method like `toReadableText` or `Formattable` instead, the built-in table costs zero bytes in the output binary.

### Step 4.2 — Compiler Enum-Stringifier Cleanup
- **4.2.1** Delete all 11 baseline hand-written `*.name` enum-stringifier `match` tables across `lib/lite/compiler/v2/*` (`TokenKind`, `CommentKind`, `TypeKind`, `ExprKind`, `StmtKind`, `DeclKind`, `TyKind`, `LmirTypeKind`, `LmirExprKind`, `LmirStmtKind`, `LvmOpKind`) in a separate cleanup commit once Step 4.1 lands.

### Gate 4 — Stage 4 Verification Gate
- Language spec, docs, and rejection tests cover the protected read-only enum property (including rejecting conflicting user definitions and verifying DCE drops unused tables).
- `./bin/lite test --full` and `./bin/lite bootstrap verify` (3-gen fixed point) pass after removing compiler `*.name` boilerplate.

---

## Milestone Summary

| Stage | Steps | Primary Deliverable | Key Outcome | Exit Gate |
|---|---|---|---|---|
| **Stage 0** | `0.1–0.6` | Post-cutover audit & code quality hardening | Clean `lib/internal/` & `lib/type/*` boundaries, typed IDs & naming, exhaustive `enum` ops/kinds, pass-owned receivers | **Gate 0:** `--full`, `corpus-parity`, 3-gen `bootstrap verify` green |
| **Stage 1** | `1.1–1.3` | Strict structured LiteMIR audit + Selective Structured ANF | Zero Relooper/Stackifier drift; deterministic eval order, drops & panics across all targets | **Gate 1:** LiteMIR validator green, eval-order/drop/panic parity across `C11`/`.wasm`/`LiteVM` |
| **Stage 2** | `2.1–2.4` | Lite-aware semantic LiteMIR passes | Zero-overhead operator inlining, zero-init elision, ARC move elision, `no-panic`, `dyn` devirt | **Gate 2:** `--dump-lmir` pass assertions + `--full` + 3-gen `bootstrap verify` |
| **Stage 3** | `3.1–3.2` | Complete compiler internals docs (Repo + Online Site) | Public, readable guides for `LiteToken`, `LiteAST`, `LiteDecl`, `LiteCheck`, `LiteMIR`, `Backends` | **Gate 3:** Site build green, zero broken links, verified `--dump-*` examples |
| **Stage 4** | `4.1–4.2` | Built-in `Enum` read-only variant-name property + cleanup | Protected built-in enum naming (zero-cost when unused) + removal of hand-written `*.name` tables | **Gate 4:** Spec/rejection/DCE tests + `--full` + 3-gen `bootstrap verify` |

---

## Post-Plan Future Horizon (Documented & Intentionally Postponed)

- **Workspace, Project Config, Toolchain Manager & Lib-First Tooling (`Stages W1–W5`):** See [Workspace, Project Config, Toolchain Manager, and Lib-First Tooling Plan](lite://repo/docs/plans/workspace-and-tooling-plan.md) (`Step W1.1`–`Step W5.2`, `Gates W1–W5`) for separating installed toolchains from user workspaces/projects (`Stage W1`), upgrading all `lib/lite/*` tools into project-aware library-first APIs (`Stage W2`), turning `lite` into a single user-facing orchestrator/toolchain manager/router over pure single-purpose leaf tools (`Stage W3`), dogfooding LiteScript itself as a Lite Workspace (`Stage W4`), and adding self-hosted `lib/data/{toml,yaml,xml}.lt` config codecs (`Stage W5`).
- **Explicit opt-in `--target wasm64` (`memory64`):** Keep `wasm32` (`TARGET_PTR_BITS = 32`, 64-bit `Int`/`Float` arithmetic) as the default WebAssembly target for 100% browser/Safari portability and half-size pointers; add explicit `--target wasm64` (`TARGET_PTR_BITS = 64`) later for server-side WASI / >4 GiB linear-memory workloads.
- **Optional downstream native/IR backends from LiteMIR:** LLVM IR (`.ll`), QBE (`.ssa`), and Cranelift (`.clif`) plug directly into LiteMIR with zero frontend changes, covering heavy SSA optimization natively.
- **Optional in-house SSA optimizer (post-LiteMIR):** Because downstream backends and `cc`/`wasm-opt` already handle Lite-agnostic SSA optimizations cleanly, an in-house SSA pass (general cost-based inlining, `-Os` code factoring/outlining, aggressive LICM/bounds-check hoisting, GVN) is intentionally postponed until/unless Lite needs standalone zero-dependency `-O3`/`-Os` for Direct `.wasm` or native machine code.
