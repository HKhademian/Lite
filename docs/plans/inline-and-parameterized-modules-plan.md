# Lite Inline Modules, Parameterized Modules, and Unified Block-Scoped Imports Plan

Status: **Agreed architectural design & staged execution plan, 2026-12-04 (Queued Next after `Gate V5`)**. This document specifies the concrete execution plan (**`Stages M0–M5`**, **`Steps M0.1–M5.2`**, **`Gates M0–M5`**) for unifying Lite's compile-time module model across file imports, re-bindings/destructuring, parallel block-local `import`s, inline `module { ... }` blocks, and zero-cost parameterized `module<...> { ... }` templates.

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 1. **Completed:** [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md) — `Steps 0–5` (v2 self-hosting + v1 retirement complete).
> 2. **Completed:** [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) — `Stages 0–4`, `Steps 0.1–4.2`, `Gates 0–4` (completed at `45662a11`).
> 3. **Completed:** [`freestanding-runtime-plan.md`](lite://repo/docs/plans/freestanding-runtime-plan.md) — `Stages R0–R4`, `Steps R0.1–R4.2`, `Gates R0–R4` (`R` prefix = *Runtime*, plus `lt_math_*` freestanding math naming).
> 4. **Completed:** [`workspace-and-tooling-plan.md`](lite://repo/docs/plans/workspace-and-tooling-plan.md) — `Stages W1–W5`, `Steps W1.1–W5.2`, `Gates W1–W5` (`W` prefix = *Workspace & Tooling*, completed at `ffeed5ac`).
> 5. **Active Next — Legacy Cleanup, Portable VM, Inspector & DX Track:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — **`Stages V0–V5`**, **`Steps V0.1–V5.2`**, **`Gates V0–V5`** (`V` prefix = *VM, Visual Inspector & DX*; opens with `Stage V0` legacy retirement, idiomatic `const`/value-enum/`distinct`-`alias` cleanup, 3-mode `#inline` / `#inline(always)` / `#inline(never)`, test-import hygiene, and retiring the legacy `compiler/` folder into `bootstrap/`, `lib/tests/compiler/`, and `docs/`).
> 6. **Queued Next — Language Module Feature Track (this plan):** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — **`Stages M0–M5`**, **`Steps M0.1–M5.2`**, **`Gates M0–M5`** (`M` prefix = *Modules*, preventing ID collisions across cross-links, commits, and progress reports).
> 7. **Queued Next — Control, Resumables & Concurrency Track:** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — **`Stages C0–C7`**, **`Steps C0.1–C7.3`** (`C1.0–C1.4`), **`Gates C0–C7`** (`C` prefix = *Control State Machines, Coroutines & Concurrency*; Submit/Park multiplexing, move-only frames, union yield lifting, flat `br_table` lowering; `Stage C1` is pure-Lite and independent).
>
> **Cross-Track Synergy (`V0–V5` -> `M0–M5` -> `C0–C5`):** Executing [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) first retires all legacy v1 bindings (`#host`, `builtin/`, `$getIndex`/`$drop`, dead `"ts"` branches) and relative `../../tools/` test imports (`Stage V0`), upgrades `lite-lsp` + VS Code (`Stage V4`), adds `maxHeavy` test-runner concurrency capping (`Step V4.3`), and ships the live Playground Pipeline Inspector (`Stage V3`) and standalone `.ltbc` `litevm` (`Stages V1–V2`). All new `M1–M4` code follows `Stage V0`'s idiomatic style (named constants, value-enums, `distinct`/`alias` scalar types, and clean package imports in tests). Because `Stages M1–M3` erase inline and parameterized modules completely to flat LiteMIR with zero backend/VM changes, every `M1–M4` deliverable automatically works in the Playground Inspector, Tier 3 `litevm`, persistent `lite-lsp`, and the subsequent [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) (`Stage C3` `lower-coro.lt`) pass out of the box.

---

## 1. Motivation & Unified Language Model

Today, LiteScript restricts module definitions to separate `.lt` files and restricts `import` declarations to top-level file scope. This creates three concrete friction points and compiler inconsistencies:

1. **No in-file namespaces without phantom-type workarounds:** Authors wanting a grouped namespace inside a single file are forced to abuse a body-less `interface` or empty `record` with `Name.fn` extensions—which leaks a fake nominal type (`x: Namespace`, `impl T as Namespace`, `dyn Namespace`) and cannot hide private helpers, nest sub-types cleanly, or destructure `{ a, b } := ns`.
2. **No module-level comptime parameterization:** Families of types, constants, and functions sharing the same compile-time parameters (`W: Int`, `T: Type`) must repeat `<W: Int, T: Type>` on every individual declaration instead of factoring them once on a parameterized `module<W: Int, T: Type> { ... }`.
3. **Inconsistent module-symbol propagation & artificial import restrictions:**
   - Re-exported modules (`pub solver := import "./mySolver";`), module aliases (`solver := alias file1.solver;`), and destructured module imports (`{ solver } := import "./file1";`) all denote the same `TyKind.Module` semantically, but [`check.lt`](lite://repo/lib/lite/compiler/check.lt) currently only resolves `DeclKind.Alias` as type expressions and only classifies direct `DeclKind.Import` as `SymbolKind.Module` (breaking qualified type annotations `x: solver.State` after destructuring or aliasing), while [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt) only populates `modImportAlias` for direct `DeclKind.Import`.
   - Deeper block-local `import`s (such as `{ outputLine } := import "core/io";` inside a `fn` or `loop` block, or Jai-style bottom-of-file/bottom-of-block imports) are artificially rejected despite Lite's uniform lexical block model.

### Target Surface & Semantics

Lite already defines a `.lt` file as a declaration-only root code block with **invisible braces**, **no parent block**, and `pub` ([modules-and-packages.md](lite://doc/modules-and-packages#distinct-script-and-module-files)). Inline and parameterized `module` blocks simply make those braces explicit, matching Lite's existing `Name := <kind><...> { ... }` symmetry (`record`, `enum`, `interface`, `alias`, `distinct`, `fn`):

```lite
// 1. Inline module (explicit braces; zero runtime cost)
pub solver := module {
    helper := fn(x: Int): Int { x + 1 }; // private to `solver`
    pub State := record { count: Int; };
    pub solve := fn(s: State): Int { helper(s.count) };
};

// 2. Parameterized module (comptime-instantiated namespace; memoized identity)
pub solverT := module<W: Int, T: Type> {
    pub BITS := 2 ** W; // comptime-evaluated per unique instantiation
    pub Vec := alias [T; W];
    pub first := fn(v: Vec): T { v[0] };
};

// 3. Aliasing, concrete & partial specialization (using `alias` / `alias<...>`), destructuring & inline qualification
solver4f    := alias solverT<4, Float>;            // concrete specialization (same identity as solverT<4, Float>)
solverFloat := alias<W: Int> solverT<W, Float>;    // partial specialization
solver3f    := alias solverFloat<3>;               // resolves to the exact same canonical identity as solverT<3, Float>
copyRef     := alias solver;                       // module alias (symmetric with `alias` on types & generic functions)
{ Vec, first } := solverT<4, Float>;               // destructure directly from an instantiation
x: solverT<4, Float>.Vec = [1.0, 2.0, 3.0, 4.0];   // inline qualified type & member access

// 4. Parallel block-local imports (including bottom-of-block / bottom-of-file style)
run := fn(): Unit {
    loop 1..10 {
        outputLine(.index, ") Hello ", .item);
        { outputLine } := import "core/io"; // visible in parallel inside `loop`, NOT in `run`
    }
};
```

---

## 2. Guiding Principles & Non-Negotiables

1. **Zero runtime cost (100% erased comptime entity):**
   - A `module` has **0 bytes, 0 pointers, 0 vtables, and 0 runtime allocations**. Every member lowers to flat mangled top-level LiteMIR symbols/types (`m<idx>_d_<name>`).
2. **Immutable module bindings, explicit `alias` for re-binding/specialization, never runtime values:**
   - Module symbols are always immutable compile-time references (`var m := ...`, `mut m := ...`, and reassignment `m = ...` are rejected).
   - A module symbol (or `module<...>` template) may never appear in a runtime value position (`(...)` arguments, return values, record/tuple fields, containers, `is`/match subjects).
   - **Explicit `alias` / `alias<...>` required for module re-binding and specialization** (exact symmetry with `FVec2 := alias Vec<Float, 2>`, `Vec2 := alias<T> Vec<T, 2>`, `ivec2 := alias vecN<Int, 2>`, and `points := alias pointLib` in [`type-aliases.md`](lite://doc/type-aliases)):
     - Fresh module declarations use `:= import "..."`, `:= module { ... }`, or `:= module<...> { ... }`.
     - Naming an existing module, specializing a parameterized module, or partially specializing one uses `:= alias` / `:= alias<...>` (`solver := alias file1.solver;`, `solver4f := alias solverT<4, Float>;`, `solverFloat := alias<W: Int> solverT<W, Float>;`).
     - Bare value-style `solver := file1.solver;` or `solver4f := solverT<4, Float>;` without `alias` is rejected with a direct diagnostic pointing to `:= alias`—making shared canonical identity explicit (crucial when modules hold nominal types or per-instantiation `var`/`mut` storage) and keeping `distinct` cleanly reserved for potential future generative/isolated module instances.
3. **One uniform lexical scoping rule across all blocks:**
   - **Parallel comptime visibility:** Within any block (file root, inline `module { ... }`, or braced `{ ... }`), all comptime declarations (`import`, `module`, `module<...>`, `record`, `enum`, `interface`, `alias`, `distinct`, `fn`) exist in **parallel** regardless of source line order (supporting bottom-of-file and bottom-of-block imports).
   - **Strict parent → child visibility (never child → parent):**
     - A `.lt` file is a root block with **no parent block** → sees its own declarations + `$preload.lt`.
     - An inline `module { ... }` has a parent block → sees enclosing comptime declarations (imports, types, constants, `fn`s), **never** runtime locals; nothing leaks outward except `pub` members accessed via `m.x` or `{ x } := m`.
     - A block-local `import` inside `{ ... }` is visible in parallel to that block and its nested children, never to its parent block.
4. **Applicative (memoized) instantiation for `module<...>`:**
   - `solverT<4, Float>` is memoized by canonical `(moduleDefId, comptimeArgs)` so two separate files instantiating `solverT<4, Float>` obtain the **exact same** module identity and nominal types (`A.State` == `B.State`), while `solverT<3, Float>` is a distinct module instance.
   - Because each canonical instantiation is its own unique virtual `.lt` module, **comptime constants** (e.g. `pub BITS := 2 ** W;`) evaluate uniquely per instantiation, and **`var`/`mut` module globals** (with comptime-known initializers under Stage-1 `.lt` rules) lower to one unique static storage slot per canonical `(moduleDefId, comptimeArgs)` — shared across all references to the same instantiation and completely isolated from other instantiations.
5. **Strict `<...>` vs. `(...)` comptime boundary:**
   - `module<...>` accepts Lite's existing `<...>` comptime parameter kinds (`Type`, `Type<Constraint>`, `Int`, `Bool`, `String`, `enum`).
   - Passing a `Module` / `Module<Contract>` as a `<...>` comptime parameter is **explicitly deferred to V2+** (and when added, stays strictly in `<...>`, never `(...)`).
6. **Zero syntax regressions (contextual `module` keyword):**
   - Keep `module` as a contextual keyword (`TokenKind.Name`, matching `interface`, `alias`, `distinct` in [`lexer.lt`](lite://repo/lib/lite/compiler/lexer.lt) and [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt)), recognized when followed by `{` or `<...> {` in declaration/expression positions—preserving 100% compatibility with any user identifiers named `module`.
7. **Mandatory 3-backend + LSP parity & zero regressions:**
   - Every stage must pass identically across **`C11`** (`-std=c11 -Wall -Wextra -Werror`), **Direct `.wasm`**, **`LiteVM`**, and **`LSP`**, preserving 3-generation bootstrap fixed points at every promotion gate.

---

## 3. Agent Execution Guidelines & Protocol

Any agent executing this plan **must** follow these operational rules strictly:

### 3.1 Atomic Commit Order & Stage Discipline
- Execute strictly in dependency order:
  `M0.1 -> M0.2 -> [Gate M0] -> M1.1 -> M1.2 -> M1.3 -> [Gate M1] -> M2.1 -> M2.2 -> M2.3 -> M2.4 -> [Gate M2] -> M3.1 -> M3.2 -> M3.3 -> M3.4 -> [Gate M3] -> M4.1 -> M4.2 -> [Gate M4] -> M5.1 -> M5.2 -> [Gate M5]`.
- Land **one atomic commit per step** (following [`.agents/rules/atomic-commits.md`](lite://repo/.agents/rules/atomic-commits.md)). Never combine two stages or mix compiler-feature commits with bootstrap seed-promotion commits or compiler-source adoption commits.
- Never start the next stage until the current stage's **Gate** passes 100% with recorded command output.

### 3.2 Bootstrap & Self-Hosting Guardrails
- **Implement in Lite only:** All compiler logic belongs in [`lib/lite/compiler/`](lite://repo/lib/lite/compiler/) and [`lib/lite/`](lite://repo/lib/lite/). Never hand-edit generated bootstrap artifacts (`compiler/bootstrap/{seed.ts,compiler.c,compiler.wasm}`) to implement behavior.
- **Accept before adopting:** Do **not** use inline `module { ... }`, `module<...>`, or block-local `import`s inside `lib/lite/compiler/*`, `lib/*`, or `tools/src/*` during `Stages M1–M4`. Compiler and stdlib sources must remain buildable by the pre-M5 bootstrap seed until **`Step M5.1`** promotes and verifies the 3-generation fixed-point seed. Any self-hosted adoption happens exclusively in **`Step M5.2`** (or later).
- **No partial/single-backend landings:** Do not leave a feature working only in `check.lt` or only in `C11`. Every step with runtime/codegen impact must pass `C11`, Direct `.wasm`, and `LiteVM` before moving on.
- **Stage V0 idiomatic discipline:** Follow [`Stage V0`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md#35-stage-v0--legacy-binding-retirement-idiomatic-language-cleanup--test-import-hygiene) conventions in all new `M1–M4` compiler code and tests: use named constants instead of repeated string literals, value-enums instead of magic int/string tags (including replacing `DECL_TAG_*` with a typed enum), `distinct`/`alias` scalar types for self-documenting IDs/paths, and package imports (zero `import "../../tools/..."`) in new test suites.

### 3.3 Contract-First & Edge-Case Verification Rules
- Follow [`.agents/rules/compiler-development.md`](lite://repo/.agents/rules/compiler-development.md): for every rule implemented, add **both** positive cases and compile-time rejection cases (verifying diagnostic message, line/column, and non-zero exit code without partial artifact emission).
- Never weaken an existing test or silence a C11 warning (`-Wall -Wextra -Werror`) to pass a gate.
- Run `./bin/lite test --fast` plus focused phase tests during each step; run the full gate commands listed in each `Gate M#` before closing a stage.

### 3.4 Execution Reporting & Plan-Deviation Protocol
After **every** completed step/commit (and before entering a new stage), report concisely:
1. **Active / Completed ID & Name:** exact `Stage M# / Step M#.# — <Name>` and commit SHA(s).
2. **Remaining Steps:** ordered remaining steps in the current stage and the immediate next step.
3. **Verification Status:** exact commands executed (`--fast`, `--full`, `corpus-parity`, `bootstrap verify`, `docs --check`, `site/build.test.ts`) and pass/fail results.
4. **Immediate Blocker / Deviation Reporting:** If an unplanned blocker, hidden invariant, or parser/lowering ambiguity appears:
   - State the **root cause** with exact `file:line` references.
   - State the **immediate resolution** taken (or proposed) to unblock the step cleanly.
   - State the **plan impact**—and **pause for user confirmation** before changing any non-negotiable (Section 2) or altering public syntax.

---

## 4. Architecture & Stage Sequencing Overview

```mermaid
flowchart LR
    M0["Stage M0 (M0.1-M0.2): Normative Spec Lock & Test Matrix"] --> M1["Stage M1 (M1.1-M1.3): Uniform Module Propagation (file1/2/3) & Parallel Block-Local Imports"]
    M1 --> M2["Stage M2 (M2.1-M2.4): Inline & Nested module { ... } Blocks"]
    M2 --> M3["Stage M3 (M3.1-M3.4): Parameterized module<...> { ... } & Memoized Instantiation"]
    M3 --> M4["Stage M4 (M4.1-M4.2): Formatter, Docgen, VSCode/Site Highlighting & Verifications"]
    M4 --> M5["Stage M5 (M5.1-M5.2): 3-Gen Bootstrap Seed Promotion & Optional Cleanup"]
```

### Compiler Pipeline Touch Map

| Layer | Owning File(s) | Key Responsibilities in `Stages M1–M4` |
|---|---|---|
| **Lexer** | [`lexer.lt`](lite://repo/lib/lite/compiler/lexer.lt) | Keep `module` contextual (`TokenKind.Name`, zero identifier breakage). |
| **AST** | [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt) | Add `DeclKind.Module` (with `childStart`/`childCount` body decls + `paramStart`/`paramCount` comptime params), `ExprKind.ModuleInst` (or reuse generic instantiation expression node cleanly), and `ImportEdge` recording for block-local imports. |
| **Parser** | [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt) | Parse block-local `import` / `{ ... } := import`, module targets in `alias` / `alias<...>`, inline `[pub] m := module { ... }`, parameterized `[pub] m := module<...> { ... }`, and `m<args>` instantiation / `m<args>.member` qualification. |
| **Cache** | [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) | Include `pub` inline/parameterized modules (and nested `pub` exports) in `computeInterfaceHash` so Layer 2 early cutoff remains exact. |
| **TypeCheck** | [`check.lt`](lite://repo/lib/lite/compiler/check.lt) | Unify `resolveModuleSymbolTarget`; parallel block-entry comptime pre-pass; virtual module identities (`file.lt::m`, `file.lt::m<4,Float>`); parent → child comptime lookup; `TyKind.ModuleTemplate`; applicative memoization & constraint checks; immutability & runtime-misuse rejections. |
| **Lowering** | [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt), [`lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt), [`lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt), [`lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt), [`lower-stmt.lt`](lite://repo/lib/lite/compiler/lower-stmt.lt) | Canonical transitive module-alias resolution; flat `modIdx` mangling for virtual inline & memoized parameterized modules; zero runtime module emission; two-level comptime substitution (`module<T>` + `fn<U>`). |
| **Backends** | [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt), [`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt), [`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) | **Zero backend-specific module constructs needed**—because LiteMIR receives only already-monomorphized flat types, functions, and globals! Verify parity across all 3 targets. |
| **Tooling** | [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt), [`formatter.lt`](lite://repo/lib/lite/formatter.lt), [`docgen.lt`](lite://repo/lib/lite/docgen.lt) | Hover/go-to-def/dot-completions for file, re-bound, destructured, block-local, inline, and instantiated modules; formatting & doc generation. |

---

## 5. Detailed Stages, Steps & Verification Gates

### Stage M0 — Normative Specification Lock & Verification Matrix

Lock the language contract and test matrix before modifying compiler code (`M0.1 -> M0.2`).

#### Step M0.1 — Update Language Specification & Decisions Ledger
- Update [`docs/modules-and-packages.md`](lite://repo/docs/modules-and-packages.md):
  - Document the unified **pure comptime `module` symbol kind** across `import`, inline `module { ... }`, parameterized `module<...> { ... }`, explicit module aliases/specializations (`solver := alias file1.solver`, `solver4f := alias solverT<4, Float>`, `solverFloat := alias<W: Int> solverT<W, Float>`), and destructured imports (`{ solver } := import "./file1"`), along with the rejection of bare `:=` module value-bindings without `alias`.
  - Document the uniform **parallel parent → child block scoping rule** for both inline `module { ... }` blocks and block-local `import`s (including bottom-of-file / bottom-of-block imports).
  - Document **applicative memoization** of `module<...>` instantiations (`solverT<4, Float>` identity across files), per-instantiation comptime constant evaluation (`BITS := 2 ** W`), per-instantiation static storage for `var`/`mut` globals (under Stage-1 `.lt` comptime-known rules), and the V2+ deferral of `Module` / `Module<Contract>` as `<...>` comptime arguments.
- Cross-link from [`docs/blocks-and-results.md`](lite://repo/docs/blocks-and-results.md), [`docs/type-aliases.md`](lite://repo/docs/type-aliases.md), and [`docs/decisions-and-open-questions.md`](lite://repo/docs/decisions-and-open-questions.md).
- Mark executable compiler support clearly as **planned (`Stages M1–M4`)** until implemented.

#### Step M0.2 — Author Aspect-to-Case Verification Matrix
- Define the full aspect-to-case matrix (accepted forms, rejected forms, boundary cases, combined-feature interactions, LSP assertions) covering Stages `M1`–`M3` in the test plan section of `compiler/tests/codegen/` fixtures (ready to be activated incrementally at each stage):
  - **M1 aspects:** `file1` (`pub solver := import ...`), `file2` (`solver := alias file1.solver`), `file3` (`{ solver } := import "./file1"`), 3-hop re-exports, qualified types (`x: solver.State`), block-local `import`s (top and bottom of `fn`/`loop`/`if`/`do`), no child → parent leakage, bare `solver := file1.solver` rejection hinting `:= alias`, immutability rejections (`var`/`mut`/assignment), runtime-position rejections.
  - **M2 aspects:** inline `module { ... }`, nested `a.b.c`, parallel forward references to inline modules, parent → child comptime capture, runtime-local capture rejection, executable-statement rejection inside `module { ... }`, private-member isolation, `record`/`enum`/`interface`/`impl`/`Type.op`/`comptime { ... }` inside inline modules, cross-file `pub` inline module import, `alias`, & destructuring.
  - **M3 aspects:** `module<W: Int, T: Type<Bound>>`, concrete `alias solverT<4, Float>`, partial specialization `alias<W: Int> solverT<W, Float>` + `alias solverFloat<3>` resolving to the same identity as `solverT<3, Float>`, per-instantiation comptime constants (`BITS := 2 ** W` evaluating uniquely for `W=3` vs `W=4`), per-instantiation `var`/`mut` global storage (shared across two files referencing `M<4>`, isolated between `M<4>` and `M<3>`), fixed arrays `[T; W]`, applicative identity equality across files (`A.State == B.State`), distinct-args nominal separation (`solverT<4, Float>.State != solverT<3, Float>.State`), nested generic `fn<U>` inside `module<T>`, inline `solverT<4, Float>.solve(...)` and `x: solverT<4, Float>.Vec`, destructuring `{ Vec, solve } := solverT<4, Float>`, rejections (bare `solver4f := solverT<4, Float>` without `alias`, runtime arg in `<...>`, constraint failure, arity mismatch, uninstantiated member access `solverT.solve`, runtime-dependent global initializer inside `module<...>`, recursive module instantiation depth guard).

#### Gate M0
- `./bin/lite docs --check` passes with zero broken links or formatting errors.
- Spec rules and verification matrix are locked with no unresolved V1 ambiguities.

---

### Stage M1 — Uniform Module Symbol Propagation & Parallel Block-Local `import`s

Fix the existing compiler's module-symbol propagation (`file1`/`file2`/`file3`) and unlock parallel block-local `import`s first (`M1.1 -> M1.2 -> M1.3`), establishing a single clean module-resolution engine before adding inline or parameterized modules.

#### Step M1.1 — Unified Module Identity Resolution & Misuse Enforcement in `check.lt`
- Add a canonical helper `resolveModuleSymbol(sess, modPath, locals, name)` in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) that resolves any lexical module symbol to its target `modPath` regardless of how it was bound:
  1. Direct `DeclKind.Import` (`file1`: `pub solver := import "./mySolver"`).
  2. `DeclKind.DestructureImport` targeting an exported module (`file3`: `{ solver } := import "./file1"`, including multi-hop `pub import` barrels and renames `{ myS as solver } := import "./file1"`).
  3. `DeclKind.Alias` targeting a module (`file2`: `solver := alias file1.solver`, `points := alias pointLib`, chained `a := alias file1.b.c`)—upgrading `DeclKind.Alias` resolution in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) to recognize qualified and local module targets alongside type aliases.
  4. Block-local module bindings in `locals` (`b.isModule == true`, including block-local `import` and block-local `alias`).
- Guard against cyclic module aliases (`a := alias b; b := alias a;`) with a visited-key set emitting a clear compile-time cycle diagnostic.
- Wire `resolveModuleSymbol` into **all** module-qualified sites in [`check.lt`](lite://repo/lib/lite/compiler/check.lt):
  - `resolveAstTypeIn` `.Qualified` (`x: solver.MyType` in [`check.lt`](lite://repo/lib/lite/compiler/check.lt)) — fixing `file2` and `file3` qualified type annotations.
  - Expression `.Name` / `.Field` (`solver.foo`, `file1.solver.foo`) and generic call lookups (`solver.fn<T>()`).
  - Top-level and local destructuring from an existing module binding (`{ solve, State } := solver;`).
- Enforce explicit `alias`, module immutability & comptime-only boundaries in [`check.lt`](lite://repo/lib/lite/compiler/check.lt):
  - Reject bare value-style binding of a module (`solver := file1.solver;`) with a direct hint (`"module binding requires 'alias'; write 'solver := alias file1.solver'"`).
  - Reject `var m := import ...`, `mut m := import ...`, `var m := alias ...`, `mut m := alias ...`, and assignment `m = ...`.
  - Reject passing a `TyKind.Module` into any runtime value position: `(...)` call arguments, function return values, record/tuple fields, list/array/map/set elements, binary/unary operators, and `match`/`is` subjects.

#### Step M1.2 — Parallel Block-Local `import`s & Comptime Pre-Pass (`parser.lt`, `check.lt`)
- Update [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt) block-statement parsing (`parseBlockStmt` / `parseDeclInBlock`) to recognize:
  - `io := import "core/io";` (`DeclKind.Import` wrapped in `StmtKind.Decl`)
  - `{ outputLine, errorLine as err } := import "core/io";` (`DeclKind.DestructureImport` wrapped in `StmtKind.Decl`)
  - Reject `pub` on block-local `import`s (only root/module declaration blocks permit `pub`).
- Push every block-local `import` into `ModuleAst.imports` during parsing so the module dependency walker (`ensureModuleLoaded`, `cache.lt`, `driver.lt`) discovers all imported files without needing to re-scan bodies.
- Add a **parallel block-entry comptime pre-pass** in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) (`checkExpr` `.Block`):
  - Before checking statements top-to-bottom, scan the block's direct statements for comptime declarations (`DeclKind.Import`, `DeclKind.DestructureImport`, `DeclKind.Alias`, `DeclKind.Record`, `DeclKind.Enum`, `DeclKind.Fn`, and module re-bindings) and register them into `locals` at `depth` in parallel.
  - Enforce duplicate-name rejection within the same block depth, strict parent → child lexical lookup, and clean rollback (`restoreLocals`) at block exit so zero symbols leak to the enclosing scope.
  - Verify Jai-style bottom-of-file and bottom-of-block imports work identically to top-of-file/top-of-block imports.

#### Step M1.3 — Transitive Module Alias & Block-Local Import Lowering (`lower*.lt`) + `lsp.lt`
- Update [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt) module-alias table construction (`modImportAlias` / `modImportSymMod`) to run a fixed-point resolution pass across all loaded modules:
  - `file2` (`solver := alias file1.solver`) resolves transitively to `modImportAlias["file2#solver"] = <mySolver.lt>` with zero runtime global/initializer emitted.
  - `file3` (`{ solver } := import "./file1"`) resolves to `modImportAlias["file3#solver"] = <mySolver.lt>` when the imported export is itself a module (and `modImportSymMod` for non-module declarations).
  - Multi-hop re-exports and chained aliases (`a := alias file1.b.c`) resolve cleanly to the canonical target module path.
- Update [`lower-stmt.lt`](lite://repo/lib/lite/compiler/lower-stmt.lt), [`lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt), [`lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt), and [`lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt) to maintain a scoped block-local alias stack (`localModAliases`, `localImportSyms`) populated by a parallel block pre-pass matching `check.lt`—erasing block-local `import` declarations completely at lowering time (emitting zero LiteMIR statements).
- Update [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) (`collectLocalsInDecl`, `inferNameOrChainType`, `definitionAt`, `hoverAt`, `completionsAt`) so:
  - `file1`, `file2`, `file3`, and block-local `import`s all report `kind = "module"`, jump to the resolved module/declaration, and offer accurate `solver.` member completions.
  - Parallel pre-scan in `collectLocalsInDecl` lets LSP resolve bottom-of-block imports even when the cursor is on a line *above* the `import`.

#### Gate M1
- Dedicated test suite (`compiler/tests/codegen/module-propagation.test.lts` + LSP tests) passes across **`C11`**, **Direct `.wasm`**, **`LiteVM`**, and **`LSP`**, verifying:
  - `file1`, `file2`, `file3` + 3-hop re-exports for functions, constants, records, enums, qualified type annotations (`x: solver.State`), and destructuring.
  - Block-local `import`s (top and bottom of `fn`, `loop`, `if`, `do`) with strict non-leakage to parent scopes.
  - Compile-time rejections for `var`/`mut` module bindings, module reassignment, cyclic module aliases, and passing modules into runtime positions.
- `./bin/lite test --full` and `./bin/lite corpus-parity` pass with zero regressions.

---

### Stage M2 — Inline & Nested `module { ... }` Blocks

Introduce first-class in-file and nested `module { ... }` blocks backed by virtual canonical module identities (`M2.1 -> M2.2 -> M2.3 -> M2.4`).

#### Step M2.1 — AST, Parser & Layer-2 Interface Cache (`ast.lt`, `parser.lt`, `cache.lt`)
- Extend [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt):
  - Add `DeclKind.Module` (its `.name` property is automatically provided by Stage 4's built-in read-only `Enum.name` property; update any explicit `DeclKind` tag/dispatch switches such as `declKindTagOf` in [`check.lt`](lite://repo/lib/lite/compiler/check.lt)).
  - Store the inline module's body declarations in `childStart..childStart + childCount` (indexing `AstDeclId`s in `m.childIds`, matching the `DeclKind.Impl` convention in [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt)), and reserve `paramStart..paramStart + paramCount` for Stage M3's `module<...>`.
- Extend [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt):
  - In declaration parsing (`parseDecl`, right beside `interface` in [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt)), recognize contextual `rhsTok.isName("module") and (p.peekAt(1).isSym("{") or p.peekAt(1).isSym("<"))`:
    - Parse optional `<...>` comptime parameter list (wired in Stage M3; cleanly parsed into `paramStart`/`paramCount` here so AST shape never changes later).
    - Parse `{ ... }` using the declaration-only module item loop (accepting `pub` and private `fn`, `record`, `enum`, `interface`, `alias`, `distinct`, `impl`, `Type.op`, `property`, `import`, `pub import`, `{ ... } := import`, `comptime { ... }`, immutable/const values, `var`/`mut` comptime-known bindings, and nested `module { ... }`; rejecting standalone executable statements like `x = 5;` with the same diagnostic as `.lt` files).
    - Reject `var` or `mut` on the `module` declaration itself (`var m := module { ... }` / `mut m := module { ... }`).
  - Allow inline `module { ... }` declarations at file top level, nested inside another `module { ... }`, and inside inner `{ ... }` blocks (non-`pub`).
  - Record nested `import` edges inside inline modules into `ModuleAst.imports` so dependency loading remains single-pass.
- Extend [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) (`computeInterfaceHash`):
  - For any `pub` `DeclKind.Module`, recursively append its `pub` child declaration signatures (and `pub import` edges) in canonical order so edits to private helpers inside an inline `module` still trigger Layer 2 early cutoff, while edits to `pub` members invalidate dependents.

#### Step M2.2 — Virtual Module Materialization & Parent-Scope Lookup (`check.lt`)
- Introduce a clean virtual-module registration in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) (`storeInlineModules` called from `storeModule`):
  - Assign each inline module a canonical virtual `ModulePath`: `parentModPath + "::" + d.name` (e.g. `src/app.lt::solver`, `src/app.lt::outer::inner`).
  - Synthesize a lightweight virtual `ast.ModuleAst` view (or share the backing arenas + populate `pubIndex`, `pubExports`, `topDecls`, `topDeclByModName`, `destrList`, `typeMemberIdx`, and `virtualParentModPath: Map<ModulePath, ModulePath>`).
  - Register `d.kind == DeclKind.Module` in `declKindByKey` as `DECL_TAG_MODULE` so `lookupLocalModuleSymbol` and `resolveModuleSymbol` immediately return `SymbolKind.Module` targeting the virtual `ModulePath`!
- Implement **strict parent → child comptime lexical lookup**:
  - When `lookupLocalModuleSymbol(sess, modPath, symName)` misses in `modPath` and `sess.virtualParentModPath.has(modPath)`, walk `parent := sess.virtualParentModPath[modPath]` upward to find enclosing comptime declarations (imports, types, constants, `fn`s, sibling inline modules).
  - For inline `module { ... }` declared inside a function/braced block, permit reading enclosing comptime declarations (imports, local types/aliases/constants/modules) while **statically rejecting** any reference to an enclosing runtime local variable/parameter (`cannot capture runtime local "<name>" inside comptime module "<mod>"`).
  - Never allow parent scopes to see non-`pub` declarations inside a child `module { ... }`.
- Ensure type-owned declarations (`State.solve := fn(...)`), `impl State as Iface`, `#protected` visibility (scoped to the defining virtual module), and `comptime { ... }` initializers resolve cleanly inside inline modules.

#### Step M2.3 — Zero-Cost Flat Lowering for Inline & Nested Modules (`lower*.lt`)
- Register every virtual inline/nested module path in [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt) with its own `modIdxByPath` entry (ordered deterministically in topological/canonical order alongside file modules):
  - Every `fn`, `record`, `enum`, `distinct`, `interface`, `impl`, `Type.op`, constant, and global inside `src/app.lt::solver` lowers using the exact same `m<idx>_d_<name>` mangling as file modules—**emitting zero runtime representation for the `module` container itself**.
  - Register `ctx.modImportAlias.set(parentMod + "#" + d.name, virtualModPath)` so `solver.foo`, `outer.inner.bar`, `{ solve } := solver`, and cross-file `file1.solver.solve()` all lower through the exact same Stage M1 module-alias path!
  - Wire parent-scope comptime lookup fallback (`virtualParentModPath`) into [`lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt), [`lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt), and [`lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) so code inside an inline `module` resolves outer top-level functions, types, constants, and imports cleanly.
- Verify **zero backend changes** are required in `emit-c.lt`, `emit-wasm.lt`, and `lvm.lt` (confirming pure LiteMIR erasure).

#### Step M2.4 — LSP Support & Focused Inline-Module Test Suite
- Update [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt):
  - Hovering an inline `module` binding shows `module <name>` + its doc comment.
  - Go-to-definition on `solver` jumps to the `solver := module { ... }` declaration token in its source file (and on `solver.solve` jumps directly to the `pub solve := fn` token inside the inline module).
  - Dot-completion on `solver.` and `outer.inner.` lists only `pub` members of that virtual module; completion inside `module { ... }` includes both its own members and enclosing parent comptime declarations.
- Add comprehensive test suite (`compiler/tests/codegen/inline-modules.test.lts` + rejection & LSP fixtures) covering every M2 aspect from Step M0.2.

#### Gate M2
- All inline & nested module tests (positive + negative + cross-file + LSP) pass identically across **`C11`** (`-Wall -Wextra -Werror`), **Direct `.wasm`**, **`LiteVM`**, and **`LSP`**.
- Inspect emitted C11 / `.wat` / `--dump-lmir` to confirm **zero bytes / zero structs / zero globals** emitted for module containers themselves.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, and `./bin/lite bootstrap verify` (3-gen fixed point) pass.

---

### Stage M3 — Parameterized Modules (`module<...> { ... }`) & Memoized Instantiation

Add compile-time parameterized modules (`module<W: Int, T: Type> { ... }`) with applicative memoization and on-demand monomorphization (`M3.1 -> M3.2 -> M3.3 -> M3.4`).

#### Step M3.1 — Instantiation Syntax, AST & `TyKind.ModuleTemplate` (`ast.lt`, `parser.lt`, `check.lt`, `cache.lt`)
- Extend [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt) and [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt):
  - Support module template instantiation and partial specialization in all four syntactic positions:
    1. **Concrete specialization (`alias`):** `solver4f := alias solverT<4, Float>;` (and `pub solver4f := alias solverT<4, Float>;`, plus qualified `alias file1.solverT<4, Float>`)
    2. **Partial specialization (`alias<...>`):** `solverFloat := alias<W: Int> solverT<W, Float>;` (producing a new `TyKind.ModuleTemplate` that forwards its remaining `<W>` into `solverT<W, Float>`)
    3. **Destructuring:** `{ Vec, first } := solverT<4, Float>;` (and `pub { Vec, first } := ...`)
    4. **Inline qualification (expression & type):** `solverT<4, Float>.first(v)` and `x: solverT<4, Float>.Vec`
  - Preserve Lite's existing `<...>` disambiguation rules (avoiding ambiguity with `<` / `>` comparison operators in expressions by checking balanced `<...>` followed by `.`, `;`, `)`, `,`, or `}` — matching existing generic function call parsing in [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt)).
- Extend [`check.lt`](lite://repo/lib/lite/compiler/check.lt):
  - Add `TyKind.ModuleTemplate` (storing `modulePath` + `declId` of the parameterized `DeclKind.Module` or partial `DeclKind.Alias`; `TyKind.name` is compiler-provided, and update `formatType` to display e.g. `module<W: Int, T: Type>`).
  - Reject bare `solver4f := solverT<4, Float>;` without `alias` (hinting `solver4f := alias solverT<4, Float>;`).
  - Reject direct member access on an uninstantiated template (`solverT.first` → `"parameterized module solverT requires type/comptime arguments <...>"`).
  - Support aliasing and re-exporting an uninstantiated template (`pub mySolverT := alias file1.solverT;`, `{ solverT } := import "./file1";`).
- Update [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) (`computeInterfaceHash`) to hash `module<...>` parameter lists (including `Type<Bound>` constraints) and `pub` member signatures.

#### Step M3.2 — Memoized Applicative Instantiation & Constraint Validation (`check.lt`)
- Implement `instantiateModuleTemplate(sess, templateModPath, declId, astArgs, argLoc) -> (ok: Bool, instModPath: ModulePath, tyId: CheckTypeId)` in [`check.lt`](lite://repo/lib/lite/compiler/check.lt):
  1. **Arity & kind validation:** Match supplied `<...>` arguments against `d.paramStart..d.paramStart + d.paramCount`:
     - Type parameter (`T: Type` or `T: Type<Constraint>`): resolve type argument via `resolveAstTypeIn`, check `Type<Constraint>` satisfaction (reusing existing generic bound checking in [`check.lt`](lite://repo/lib/lite/compiler/check.lt)), reject non-type expressions.
     - Comptime value parameter (`W: Int`, `Flag: Bool`, `Tag: String`, `Mode: MyEnum`): evaluate via compile-time constant evaluator, verify type compatibility, and reject runtime-dependent expressions (`"comptime module argument W must be compile-time known"`).
  2. **Recursion depth guard:** Track active template instantiation depth (e.g. cap at 32) so accidental self-recursive module instantiation (`Bad := module<N: Int> { next := Bad<N + 1>; }`) fails cleanly with a compile-time diagnostic instead of infinite recursion.
  3. **Applicative memoization key:** Build canonical key `templateModPath + "::" + d.name + "<" + canonicalArgs.join(",") + ">"` (using canonical resolved type identities + canonical constant values, so `solverT<2 + 2, Float64>` and `solverT<4, Float>` produce the **exact same** `instModPath`!).
  4. **Virtual module creation (once per canonical key):**
     - If already memoized in `sess.instantiatedModules`, return the existing `instModPath` & `TyKind.Module` immediately.
     - Otherwise, register the instantiated virtual module with `virtualParentModPath = templateOwnerModPath`, inject each `<Param = Arg>` binding as a parallel comptime type/constant symbol in that virtual module's scope, and evaluate its per-instantiation comptime constants (`BITS := 2 ** W`) and Stage-1 comptime-known `var`/`mut` initializers under the same rules as a standalone `.lt` module.
- Wire `instantiateModuleTemplate` into:
  - `checkExpr` (instantiation expressions and inline `solverT<...>.member`),
  - `resolveAstTypeIn` (qualified types `solverT<4, Float>.Vec` and `solver4f.Vec`),
  - Top-level & local `alias` / `alias<...>` specializations (`solver4f := alias solverT<4, Float>;`, `solverFloat := alias<W: Int> solverT<W, Float>;`, collapsing partial-alias chains like `solverFloat<3>` straight onto the canonical `solverT<3, Float>` key!) and destructuring (`{ Vec, first } := solverT<4, Float>;`).

#### Step M3.3 — On-Demand Monomorphized Lowering (`lower*.lt`)
- Register each memoized instantiation `(instModPath -> templateModPath, declId, comptimeTypeBindings, comptimeConstBindings)` in `LowerCtx`:
  - Assign a unique deterministic `modIdx` per memoized instantiation (so `solverT<4, Float>` and `solverT<3, Float>` emit completely distinct, collision-free mangled symbols, nominal record/enum structs, per-instantiation comptime constants, and per-instantiation `var`/`mut` static globals).
  - Lower members **on demand** (or per referenced instantiation) with the module's `(comptimeTypeBindings, comptimeConstBindings)` active as the ambient substitution frame.
  - Ensure **two-level comptime substitution** composes cleanly: a generic `fn<U: Type>` or generic `record<U: Type>` declared *inside* `module<W: Int, T: Type>` merges outer module bindings (`W`, `T`) with inner call/type bindings (`U`) cleanly without clobbering or leaking frames.
  - Ensure fixed-array extents `[T; W]`, per-instantiation comptime constants (`BITS := 2 ** W`) and `comptime { ... }` initializers referencing `W`/`T`, per-instantiation `var`/`mut` globals, type-owned methods (`Vec.dot`), and `impl` blocks inside `module<...>` lower identically across `C11`, Direct `.wasm`, and `LiteVM`.
- Emit **zero** runtime symbols for the `module<...>` template itself or for any instantiated module namespace.

#### Step M3.4 — LSP Support & Comprehensive Parameterized Module Test Suite
- Update [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt):
  - Hover on `solverT` displays `module<W: Int, T: Type>` + doc comment.
  - Hover on `solver4f` displays `module solverT<4, Float>`.
  - Dot-completion on `solver4f.` and `solverT<4, Float>.` resolves through the instantiated virtual module so signatures display concrete substituted types (`first(v: [Float; 4]): Float`).
- Add comprehensive test suite (`compiler/tests/codegen/parameterized-modules.test.lts` + multi-file applicative-identity fixtures + rejection fixtures + LSP tests) covering all M3 aspects from Step M0.2.

#### Gate M3
- All parameterized module tests (positive, multi-file applicative identity, two-level generics, negative/rejections, LSP) pass identically across **`C11`** (`-std=c11 -Wall -Wextra -Werror`), **Direct `.wasm`**, **`LiteVM`**, and **`LSP`**.
- Emit/dump verification confirms zero runtime module overhead and zero unreferenced template emission.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, and `./bin/lite bootstrap verify` (3-gen fixed point) pass.

---

### Stage M4 — Ecosystem Consumers, Tooling, Highlighters & Verification Corpus

Complete all repository consumers so inline/parameterized modules and block-local imports are first-class across the entire Lite toolchain and documentation site (`M4.1 -> M4.2`).

#### Step M4.1 — Formatter, Docgen, VS Code Grammar & Site Highlighter
- Update [`lib/lite/formatter.lt`](lite://repo/lib/lite/formatter.lt) to format:
  - `[pub] name := module { ... };` and `[pub] name := module<...> { ... };` with proper indentation and spacing.
  - Block-local `import` and `{ ... } := import` declarations cleanly and idempotently (verify format-twice stability).
- Update [`lib/lite/docgen.lt`](lite://repo/lib/lite/docgen.lt) to emit structured module documentation for `pub` inline and parameterized modules (including `<...>` parameters and nested `pub` members).
- Update VS Code grammar (`editors/vscode/`) and site/playground syntax highlighters ([`site/highlight.ts`](lite://repo/site/highlight.ts), plus the Stage V3 Pipeline Inspector from [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md)) to recognize `module` in declaration position (`:= module {` / `:= module<`).

#### Step M4.2 — Official Verifications, Examples & Documentation Finalization
- Add official language verification contracts under `language/verifications/` (registered in `language/verifications/features.json`) covering:
  - Uniform module propagation (`file1`/`file2`/`file3`)
  - Parallel block-local `import`s (including bottom-of-block / bottom-of-file style)
  - Inline & nested `module { ... }` blocks
  - Parameterized `module<...> { ... }` templates & applicative identity
- Update [`docs/modules-and-packages.md`](lite://repo/docs/modules-and-packages.md), [`docs/tour.md`](lite://repo/docs/tour.md), [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md), and [`compiler/README.md`](lite://repo/docs/compiler/README.md) from *planned* to *implemented* (retiring the legacy "block-local `import`s prevented by compiler" caveat).

#### Gate M4
- `./bin/lite test --full` (Node suites, Lite unit tests, `verify --coverage`, `verify --all`, `docs --check`) passes 100%.
- `site/build.test.ts` and VS Code grammar checks pass 100%.
- Formatter idempotency tests pass on all new module & block-local import fixtures.

---

### Stage M5 — 3-Generation Bootstrap Seed Promotion & Optional Idiomatic Adoption

Promote the verified compiler into the bootstrap seeds first, then optionally adopt the feature cleanly in a separate follow-up commit (`M5.1 -> M5.2`).

#### Step M5.1 — 3-Generation Bootstrap Seed Promotion (Support Commit)
- Run `./bin/lite bootstrap promote` as its own dedicated atomic commit, updating `compiler/bootstrap/{seed.ts,compiler.c,compiler.wasm}` and confirming 3-generation byte-identical fixed points on both `C11` and Direct `.wasm`.
- Verify a clean rebuild from the newly promoted seed passes every test and corpus check.

#### Step M5.2 — Optional Self-Hosted & Stdlib Adoption Audit (Separate Commit)
- Strictly *after* `Gate M5.1` is green, audit whether any empty-`interface` namespace workarounds or helper files in `lib/` or `lib/lite/` benefit measurably from inline `module { ... }` or `module<...> { ... }`.
- Land any chosen refactors in a separate reviewable commit (never mixed into `M5.1`) and re-run `./bin/lite bootstrap verify` to prove clean self-hosting from the `M5.1` seed.

#### Gate M5
- `./bin/lite bootstrap verify` confirms 3-generation fixed points on both `C11` and Direct `.wasm`.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, and `site/build.test.ts` all pass 100%.

---

## 6. Milestone Summary

| Stage | Steps | Primary Deliverable | Key Outcome | Exit Gate |
|---|---|---|---|---|
| **Stage M0** | `M0.1–M0.2` | Normative spec lock & verification matrix | Agreed V1 semantics for uniform modules, parallel block-local imports, inline `module`, and `module<...>` | **Gate M0:** `docs --check` green, matrix locked |
| **Stage M1** | `M1.1–M1.3` | Uniform `file1`/`file2`/`file3` module propagation + parallel block-local `import`s | Every module binding form behaves identically in exprs, types, lowering, and LSP; Jai-style bottom imports work in any block | **Gate M1:** Propagation/scoping/rejection/LSP suite green across `C11`/`.wasm`/`LiteVM` + `--full` + `corpus-parity` |
| **Stage M2** | `M2.1–M2.4` | Inline & nested `module { ... }` blocks | Real zero-cost in-file namespaces with `pub`/private encapsulation & parent → child comptime visibility | **Gate M2:** Zero-overhead dump check + inline/nested/LSP suite green across all 3 backends + `--full` + `bootstrap verify` |
| **Stage M3** | `M3.1–M3.4` | Parameterized `module<...> { ... }` & memoized instantiation | Applicative zero-cost module templates with `<W: Int, T: Type<Bound>>`, two-level generics, and LSP substituted hover/completion | **Gate M3:** Parameterized/applicative/rejection/LSP suite green across all 3 backends + `--full` + `bootstrap verify` |
| **Stage M4** | `M4.1–M4.2` | Formatter, docgen, VS Code/site highlighters & official verifications | Full ecosystem & documentation parity; zero outdated caveats | **Gate M4:** `--full`, `verify --coverage`, `verify --all`, `docs --check`, `site/build.test.ts` green |
| **Stage M5** | `M5.1–M5.2` | 3-gen bootstrap seed promotion & optional adoption audit | Promoted `C11` + `.wasm` seeds supporting full V1 module model | **Gate M5:** 3-gen `bootstrap verify`, `--full`, `corpus-parity`, `site/build.test.ts` 100% green |

---

## 7. Explicitly Deferred V2+ Horizon

The following capabilities are intentionally **out of scope for V1 (`Stages M0–M5`)** and designed so V1 leaves a clean, non-breaking upgrade path for them:

1. **`Module` and `Module<Contract>` as `<...>` comptime arguments:**
   - Passing modules into `fn<S: Module<SolverContract>>(...)` or `module<Alloc: Module<Allocator>> { ... }` (ML-style functors / zero-cost comptime dependency injection).
   - Strictly restricted to `<...>` comptime parameter lists—matching `Type` / `Type<Bound>`—never runtime `(...)` parameters.
2. **Module contracts / structural & nominal module interfaces:**
   - Expressing required `pub` types, associated bounds, constants, and function signatures on a `Module<Contract>` (e.g., extending `interface` or adding a dedicated `module interface` / `impl` form).
3. **General comptime module selection:**
   - Returning or selecting a `Module` from `comptime if` / comptime expressions (e.g., `backend := comptime if TARGET_IS_WASM { wasmBackend } else { nativeBackend };`).
4. **Generative / isolated `distinct` module instances:**
   - Because V1 requires `alias` for transparent same-identity module bindings (`solver4f := alias solverT<4, Float>`), V2+ cleanly reserves `isolated := distinct solverT<4, Float>;` (or `distinct file1.solver`) if generative module instances with distinct nominal types and separate static `var`/`mut` storage are ever desired.
