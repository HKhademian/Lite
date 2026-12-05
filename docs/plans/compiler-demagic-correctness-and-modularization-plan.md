# Lite Compiler Correctness, Zero-Dark-Magic Lowering, Typed LMIR Effects & Mega-Function Modularization Plan (`Plan 11`)

Status: **Re-evaluated against `main` (`bd4a22bf`, post-Plan 10 `Stages O0–O7`) — Ready for Owner Confirmation (`Plan 11`, `Stages D0–D6`, `Steps D0.1–D6.4`, `Gates D0–D6`)**.

This plan was produced from an empirical performance, correctness, and compiler-hygiene audit after [Plans 8 & 9](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md) and **re-evaluated empirically against `main` (`bd4a22bf`)** after [Plan 10](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) (`Stages O0–O7`) completed.

### Empirical State on `HEAD` (`bd4a22bf`)
- **Already resolved by Plan 10 (`O0–O7`) — removed from Plan 11:**
  - `.lts` `main := fn()` vs `$main` C11 collision (`ok-main` now passes),
  - `Array.filled<Int, 8>(7)` invalid syntax (now rejected by `LiteCheck`),
  - `lib/tests/util-docgen.lts` line 55 & `docgen.lt` `"internal/..."` re-export badges (`7664d4a5`),
  - Dead `vmArena*` and `core/time.epochNs` branches in `lower-call.lt` (`7664d4a5`),
  - `validate.lt` `IntrinsicCall` arity validation (`7664d4a5`),
  - Base statement inliner & `resolveKnownAddrOf` in `opt.lt` (`cf648660`).
- **Still live & verified on `HEAD` (`bd4a22bf`) — targeted by Plan 11:**
  1. **Live correctness bugs** (resumable `gen`/`task` yield inference & `fn(): Gen<T>` return/preload discovery, `Array<Int, 8>.filled(7)`, and fixed-array compound assignment `arr[0] *= 3;`; note `mut xs[1] = 99;` LHS rejection already landed in `9eded66c`),
  2. **All remaining hardcoded "dark magic" bridges & bypasses** across `check.lt`, `lower.lt`, `lower-call.lt`, `lower-expr.lt`, `lower-coro.lt`, `lower-types.lt`, and `emit-wasm.lt` (including **58** container `mkHostCall` bypasses, **16** `list_t_*`/`map_st_*`/`set_i64_*` string-prefix dispatches, **64** bare `#extern;` decls across `core/*`/`gfx/*`/`external/*`, `#Vec`/`#Mat` hacks, `.Coro`/`.Some`/`.ok`/`TaskWait` shortcuts, and `isPureReadOnlyHostFn` `_len`/`_get` suffix guessing), and
  3. **34 functions exceeding 250 lines** (grew from 29 under Plan 10!) — topped by `lowerCallExpr` (**3,331** lines), `checkExpr` (**2,436** lines incl. nested `restoreBlockComptime`), `lowerExpr` (**2,168** lines), `emitExpr` in `emit-wasm.lt` (**1,490** lines), `lowerProject` (**1,329** lines), `lowerCoroExpr` (**1,034** lines), `ensureDeclResolved` (**997** lines), `C11Emitter.emit` (**902** lines), and `lowerStmt` (**826** lines).

> [!NOTE]
> **Plan Chain Alignment (`main` = `bd4a22bf`):**
> - **Completed:** Plans 1–9 (`V0–V5`, `M0–M5`, `C0–C5`, `Z0–Z8` + `I0–I7`) and [`Plan 10`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) `Stages O0–O7` (with `Stage O8` owner-gated).
> - **This Plan (`Plan 11`, `Stages D0–D6`):** Executes **BEFORE** [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) (`Stages S0–S5`, unified `...` spreads & composition) so `Plan 12` builds on bug-free, zero-magic, modular compiler passes (`0` functions > 250 lines) instead of piling onto a 3,331-line `lowerCallExpr` and 2,436-line `checkExpr`.
> - **Coordination with `Plan 10 Stage O5` (`056158f9`):** `Stage O5` added [`lib/internal/alloc.lt`](lite://repo/lib/internal/alloc.lt), [`lib/internal/sso-string.lt`](lite://repo/lib/internal/sso-string.lt), and [`lib/internal/pure-containers.lt`](lite://repo/lib/internal/pure-containers.lt), but public `lib/type/*.lt` wrappers are still bypassed by `lower-call.lt` (58 `mkHostCall` hits) and `emit-wasm.lt` (16 `list_t_*`/`map_st_*` prefix hits). `Plan 11 Stages D3–D4` finish retiring those bypasses so `lib/type/*.lt` is the true single source of truth.

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and [atomic commits](lite://repo/.agents/rules/atomic-commits.md). Every stage ends with a **3-backend verification gate** (`C11 -std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), and `./bin/lite bootstrap promote` always lands in its own dedicated atomic commit.

---

## Non-Negotiable Architecture Rules (`Plan 11`)

1. **Zero dark-magic bug fixes:** Every bug in `Stage D0` MUST be fixed through general language/compiler rules (bidirectional inference, alias expansion, unified generic `distinct` static resolution, rejecting leading `mut`/`var` on assignment LHS while supporting uniform `[idx]` mutation traversal) — **never** by adding a new `== "Gen"`, `== "Array"`, or `endsWith(...)` special case.
2. **Single source of truth for stdlib lowering:** Public stdlib methods in `lib/type/*`, `lib/core/*`, `lib/math/*`, `lib/gfx/*`, `lib/ds/*`, and `lib/external/*` MUST execute through their declared Lite bodies or declarative `#extern("lite_host", "sym")` bindings — never silently intercepted by name/path branches in `lower-call.lt` or `lower-expr.lt`.
3. **Zero string-encoded IR semantics:** Backends (`emit-c.lt`, `emit-wasm.lt`, `lvm.lt`) and optimizers (`opt.lt`, `lower-types.lt`) MUST dispatch on typed `LmirExprKind` / `LmirIntrinsicOp` / `LmirFn.effect` — never on `rawFldNm.startsWith("list_t_")` or `fnName.endsWith("_len")`.
4. **Hard function-size budget:** After `Stage D5`, **0** functions in `lib/lite/compiler/*.lt` may exceed **250 lines** (enforced by a permanent CI audit test).
5. **Zero performance regression:** Pure-Lite container protocols + `mut self` `#inline(always)` inlining + post-inline DCE MUST land *before* deleting the container fast-paths so C11 `-O3` and Direct `.wasm` never regress in speed or binary size.

---

## Master Dependency Graph (`Stages D0–D6`)

```mermaid
flowchart TB
    D0["Stage D0 — Correctness Bugs &amp; Owner Language Surface Cleanups<br/>(gen yield/alias return, Array&lt;T,N&gt;.filled, reject assignment mut + [idx] traversal, .fn(), impl/record/module privacy, transparent alias)"]
    D1["Stage D1 — Delete Residual Nominal Shortcuts & Hardcoded Option/Result Cases<br/>(check.lt:1564/1655/7263, lower-coro.lt:41 TaskWait, lower-call.lt:451, validate.lt #intrinsic decl check)"]
    D2["Stage D2 — Purge All Remaining Stdlib Magic Bridges & Bare #extern; Decls<br/>(gfx/surface, core/io + variadics, core/crypto, core/file, external/*, math/scalar, type/string, type/rc, #Vec/#Mat)"]
    D3["Stage D3 — Typed LMIR Effects &amp; Nested AddrOf Inliner<br/>(Prerequisite BEFORE D4: LmirEffect/#pure, opt.lt nested AddrOf inlining, pure-Lite container protocol readiness)"]
    D4["Stage D4 — True Pure-Lite Container &amp; String Cutover (End Baked Runtimes)<br/>(Swap lib/type/*.lt onto pure-Lite records in lib/internal/{sso-string,pure-containers}.lt; delete lower-call 58-hit switch + 61 baked C/WASM/LVM container shims + Tier B props)"]
    D5["Stage D5 — Mega-Function Decomposition (All 34 Functions &gt; 250 Lines)<br/>(Split cleaned lowerCallExpr 3331, checkExpr 2436, lowerExpr 2168, emitExpr 1490, lowerProject 1329, etc.)"]
    D6["Stage D6 — Codegen Polish, Permanent Audit Guards, Docs &amp; 3-Gen Seed Promotion<br/>(Coro frame liveness, demand-emitted C preamble, dead-global DCE, audit suites, bootstrap promote)"]

    D0 --> D1
    D1 --> D2
    D2 --> D3
    D3 --> D4
    D4 --> D5
    D5 --> D6
```

---

## Stage D0 — Fix Live Correctness Bugs & Land Owner Language Surface Alignments Without Dark Magic

All live bugs below were empirically reproduced on `HEAD`.

### Step D0.1 — Bidirectional & Yield-Driven Type Inference for `gen { ... }` / `task { ... }` Blocks
- **Repro (`bd4a22bf`):** Both `g := gen { yield k * 2 + 1; };` and `g: Gen<Int> := gen { yield k * 2 + 1; };` fail C11 compilation with `incompatible integer to pointer conversion initializing 'void *' with an expression of type 'int64_t'`.
- **General fix (zero magic):**
  - Thread expected `ResumableSig` (resolved via general generic-alias expansion in [`lib/lite/compiler/lower-coro.lt`](lite://repo/lib/lite/compiler/lower-coro.lt), never name-matching `"Gen"`/`"Task"`) from `LocalDecl` / `Return` / call-arg annotations into `lowerCoroBlock`.
  - When unannotated, infer `yTy` directly from lowered `yield` operand types (unifying identical types or constructing a normalized union), `rTy` from `return`/tail expression type (default `Unit`), and `inTy` from context (default `Unit`).
  - Record the concrete `Step` struct type in `ctx.coroFrameMetaList` so `loop g as v` binds `v` as `int64_t`, never `void *`.

### Step D0.2 — Unified Generic-Alias Expansion for Resumable Return Annotations (`fn(): Gen<Int>` & `gen { ... }` Wrappers)
- **Repro (`bd4a22bf`):**
  1. `countUp := fn(limit: Int): Gen<Int> { yield k * 2 + 1; };` fails `LiteCheck` with `yield can only be used inside a resumable function (Coro/Gen/Task/Flow) or gen/task block`.
  2. `countUp := fn(limit: Int): Gen<Int> { gen { yield k * 2 + 1; } };` fails C11 with `returning 'lt_t_84' from a function with incompatible result type 'void *'`.
- **General fix (zero magic):**
  - Always normalize a function's return type AST through `resolveAstTypeIn` + alias expansion in both [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt) and [`lib/lite/compiler/lower-coro.lt`](lite://repo/lib/lite/compiler/lower-coro.lt) before deciding whether the body is a direct suspending coroutine vs. a regular function returning a coroutine value, and ensure [`lib/lite/compiler/driver.lt`](lite://repo/lib/lite/compiler/driver.lt) auto-discovers `<targetDir>/$preload.lt` → `<project>/$preload.lt` → `<stdlib>/$preload.lt` when `--preload`/`--no-preload` is not specified.
  - When a non-suspending function returns a `gen { ... }` / `task { ... }` block expression, unify the function's lowered LMIR return type with the returned `CoroBlock` concrete frame struct (or box into `dyn Resumable<...>` only when the annotation explicitly specifies `dyn`), never emitting `Any` (`void *`).

### Step D0.3 — Unified Generic `distinct` Static Member Calls (`Array<Int, 8>.filled(7)`)
- **Repro (`bd4a22bf`):** `arr := Array<Int, 8>.filled(7);` emits undeclared `lt_fn__(INT64_C(7))` and `void * lt_v_arr` in C11.
- **General fix (zero magic):**
  - Register **all** parameterized `record`, `alias`, and `distinct` declarations uniformly in `ctx.genRecModByKey`/`ctx.genRecDeclByKey` in [`lib/lite/compiler/lower.lt`](lite://repo/lib/lite/compiler/lower.lt) (removing `isBuiltinContainerWrapper` at line 154; keeping uninstantiated generic `TypeMember` skipping driven strictly by owner `paramCount > 0`, never a hardcoded type-name list!).
  - Replace the `cBase.text == "Array" or cBase.text == "List"` branch in [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) (line 695) with general `Owner<Args...>.staticMember(...)` lowering that works identically for `Array`, `List`, `Rc`, and any user generic `record`/`distinct`/`alias`.
  - Fail fast with a hard compiler diagnostic if a lowered static call resolves to `calleeName == ""` (making `lt_fn__` impossible).

### Step D0.4 — Reject Leading `mut`/`var` on Assignment LHS, Fix Fixed-Array Compound Index Assign & Add Uniform `get`/`set`/`modify` Traversal
- **Done (`9eded66c`):** Reject leading `mut`/`var` prefixes on assignment targets in `checkAssignTarget` (`check.lt:6774`) with 3-backend regression test `reject-assign-lhs-qualifier.test.lts`.
- **Remaining fixes (2 parts):**
  1. **Fixed-array compound index assignment (`lower-stmt.lt:970`):** Apply the compound binary operator (`+=`, `*=`, etc.) on `[T; N]` element writes instead of overwriting with bare `rhsE` (`arr[0] *= 3;` currently writes `3` instead of `12`!).
  2. **Uniform `[idx]` & `property` `get` / `set` / `modify` traversal:** Split indexing into `IndexGet<K, V>` (`get`), `IndexSet<K, V>` (`set`), and `IndexModify<K, V>` (`modify`) mirroring `property`'s `get` / `set` / `modify` (direct zero-copy `{ mut slot }` projection + zero-copy borrowed direct-slot `get` reads + the 7-case `g`/`s`/`m` property capability matrix; general scoped `yield` in non-`gen` functions tracked separately as a holistic language feature), so `a[i].field = v`, `mut a[i].bump()`, `edit(mut a[i])`, `r.prop.field = v`, and `mut r.prop.bump()` work uniformly with zero copies across built-in containers (`Array`, `List`, `Slice`, `Map`), user containers, and properties.

### Step D0.5 — Owner-Confirmed Language Surface & Privacy Alignments (2026-12-05)
Apply the confirmed 2026-12-05 rules recorded in [`docs/decisions-and-open-questions.md`](lite://repo/docs/decisions-and-open-questions.md):
1. **`.fn(...)` leading-dot current-function recursion & non-keyword `self`:** Support `.fn(...)` for anonymous/shadow-proof/reassignment-proof recursion alongside plain own-name recursion; remove implicit `self`/`value` injection from functions and `property` `get`/`set` bodies so receivers are explicit everywhere (mandatory `TypeX`/`Self` receiver parameter, strictly uniform `:=` binding syntax: `get := fn(t: Self): T { ... }` or compact `get := (t) { ... }`, `set := (t, v) { ... }`, plus typed `set` overloads by value parameter type `V`), migrating existing bare `self(...)` and implicit-`self` properties cleanly.
2. **Private-by-default `impl` enforcement:** Enforce `pub impl` vs private `impl` in `check.lt` so private `impl T as I` is never advertised to external `I` receivers (`dyn I` or `Type<I>` bounds), while preserving global coherence and automatic `Drop`/`Copy` lifecycle execution.
3. **External `R { ... }` literal construction with private fields:** Allow external `R { pubField = 1 }` / `R {}` whenever no private field is named/overridden (omitted private fields receive their declared default or zero), rejecting only explicit reads/writes/overrides/matches of private fields.
4. **Lexical nested module privacy:** Update `isSameDefiningModule` in `check.lt` so inline child `module { ... }` sees its enclosing parent module's private items while sibling inline modules stay isolated.
5. **Pure transparent `alias` normalization:** Ensure aliases resolve once at symbol/type lookup so bounds, borrows, privacy, and drop rules apply identically to the target with zero alias-specific compiler branches.

### Gate D0
- New 3-backend regression suite `lib/tests/compiler/codegen/demagic-d0-regressions.test.lts` verifying:
  - unannotated `g := gen { yield ... }`, annotated `g: Gen<Int> := gen { yield ... }`, `fn(): Gen<Int> { yield ... }`, and `fn(): Gen<Int> { gen { yield ... } }`;
  - `Array<Int, 8>.filled(7)`, `Array<Int, 8>.zeroed()`, `List<Int>.filled(4, 9)`, and a user generic `distinct<T> Box<T>.filled(7)`;
  - compile-time rejection of invalid `Array.filled<Int, 8>(7)` and `mut xs[1] = 99` / `mut x.f = v`;
  - `.lts` script defining `main := fn() { ... }; main();`;
  - uniform `[idx]` mutation traversal (`xs[1] = 99`, `xs[1] += 1`, `rec.items[0].x = 42`, `mut rec.items[0].bump()`, `edit(mut rec.items[0])`, `map["k"] = 7`);
  - `.fn(...)` recursion, explicit-receiver properties, private `impl` non-exposure, external `R { pubField = 1 }` default-preserving private fields, child-sees-parent / sibling-isolated inline module privacy, and transparent `alias` substitution;
  - all passing identically across C11 `-O3 -Wall -Wextra -Werror`, Direct `.wasm`, and LiteVM.

---

## Stage D1 — Delete Residual Nominal Shortcuts & Hardcoded Option/Result Case Checks

*(Note: Dead `vmArena*` and `core/time.epochNs` in `lower-call.lt` were already deleted in `7664d4a5`.)*

### Step D1.1 — Delete `.Coro` Interface Short-Circuit in `check.lt`
- Delete [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt) lines 1564–1565 (`ifaceName == "Resumable" / "Awaitable" / "Yieldable" / "Drop"` and `ifaceName == "Iterator"`).
- Ensure conditional `impl<Y> Coro<Y, Unit, Unit> as Iterator` and all `Coro` impls in [`lib/internal/coro.lt`](lite://repo/lib/internal/coro.lt) / [`lib/type/resumable.lt`](lite://repo/lib/type/resumable.lt) resolve strictly through `implGraphReaches` + generic constraint matching.

### Step D1.2 — Delete Name-Only Compatibility Shortcuts in `check.lt` & `TaskWait` Suffix Scan in `lower-coro.lt`
- Delete [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt) lines 1655–1668 (`eTd.name == "List"/"Set"/"Map"/"Option"/"Slice"/"Step"` and `Enum("TaskWait")` name-only bypasses):
  - Normalize `List`/`Set`/`Map`/`Option`/`Slice` type descriptors cleanly through their canonical `lib/type/*.lt` `modulePath` and `TypeKind`, and compare `Step`/`TaskWait` via standard `eTd.modulePath == aTd.modulePath and eTd.name == aTd.name`.
- Replace [`lib/lite/compiler/lower-coro.lt`](lite://repo/lib/lite/compiler/lower-coro.lt) line 41 (`resolveTaskWaitType` suffix scan `.endsWith(".TaskWait")` / `.endsWith("$TaskWait")`) with canonical stdlib module-key lookup (`<stdlibRoot>/type/resumable.lt#TaskWait` or resolved type ID from `Flow`'s alias expansion).

### Step D1.3 — Replace Hardcoded `.Some`/`.None`/`.ok`/`.err` Case Checks & Harden `validate.lt` `#intrinsic` Decl Check
- Replace hardcoded `.Some`/`.None`/`.ok`/`.err` string checks in [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt) (lines 7263–7287) and [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) (lines 451–473) with general enum-variant resolution against resolved `Option<T>` / `Result<T, E>` declarations in `lib/type/option.lt` and `lib/type/error.lt` (preserving `T ! E` fallible coercion via general `ToError` lookup).
- Extend [`lib/lite/compiler/validate.lt`](lite://repo/lib/lite/compiler/validate.lt) (which gained `IntrinsicCall` arity checks in `7664d4a5`) to also validate that every `LmirFn` with `isIntrinsic == true` belongs to the known `lib/internal/` intrinsic registry.

### Gate D1
- Extend `lib/tests/compiler/codegen/empty-preload-identity.test.lts` with user-defined `record Step`, `enum TaskWait`, `record List`, `record Map` to prove zero nominal collision across all 3 backends.
- `resumables.test.lts`, `core-concurrency.test.lts`, `lifecycle-defer.test.lts`, `intrinsic-boundary.test.lts`, and `empty-preload-identity.test.lts` pass across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

## Stage D2 — Purge ALL Remaining Hardcoded Stdlib Magic Bridges & Bare `#extern;` Declarations

### Step D2.1 — Migrate `lib/gfx/surface.lt` (`Surface` & `Texture`, 32 Bare `#extern;`) to Declarative `#extern("lite_host", "...")`
- Convert all 32 bare `#extern;` methods in [`lib/gfx/surface.lt`](lite://repo/lib/gfx/surface.lt) to private `#extern("lite_host", "surf_*")` / `#extern("lite_host", "tex_*")` bindings + `#inline(always)` pure-Lite wrappers packing/unpacking `Rect`/`Color`/`Point`/`FrameInput`/`Vitals`/`Bounds` in pure Lite.
- **For `Surface.run(surface: Self, onFrame: FrameCallback)`:** Generalize `#extern("lite_host", ...)` lowering for function-typed parameters (`LmirTypeKind.Fn`) so passing any Lite callback to a host extern generates the C11/Wasm callback trampoline based purely on the parameter's `Fn` signature (zero `Surface` name check!).
- Delete [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) lines 2262–2410 and [`lib/lite/compiler/lower.lt`](lite://repo/lib/lite/compiler/lower.lt) lines 2421–2466 (`gfx/surface.lt` hardcoded branches).

### Step D2.2 — Migrate `lib/core/io.lt` (`Reader`, `Writer`, `io.*`, 24 Bare `#extern;`) & General Variadic-Pack Lowering
- Convert all 24 bare `#extern;` declarations in [`lib/core/io.lt`](lite://repo/lib/core/io.lt) to declarative `#extern("lite_host", "io_*")` / `write_*` / `read_*` bindings + pure-Lite wrappers over real `Reader`/`Writer` layouts (retiring `$IoReader`/`$IoWriter` phantom types).
- **For variadic `io.output(...values)` / `io.outputLine(...values)`:** Implement general compile-time variadic call lowering for `fn(...values)` (formatting/packing rest args into `List<String>` / `Slice<String>` via `Formattable`/general value formatting and calling `core/io.lt`'s pure-Lite loop over `#extern("lite_host", "write_str")` + `write_line_str`), plus explicit `#inline(always)` single-arg overloads (`Int`, `Float`, `Bool`, `String`) in `lib/core/io.lt` via standard static overloading.
- Delete:
  - [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) lines 1187–1385 (`core/io.lt` + `Reader`/`Writer` hardcoded branches),
  - [`lib/lite/compiler/lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt) lines 412–445 (`ioAliases` special tracking),
  - [`lib/lite/compiler/lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt) lines 2163–2205 (`$IoWriter` / `$IoReader` special types).

### Step D2.3 — Migrate `core/crypto`, `core/file`, `external/{bench,http,ts}`, `math/scalar`, `type/string` Statics & `type/rc`
- **`lib/core/crypto.lt` (1 bare `#extern;`):** Convert `randomBytes` to `#extern("lite_host", "crypto_random_bytes")`; delete `isCryptoAllowedDecl` from [`lib/lite/compiler/lower.lt`](lite://repo/lib/lite/compiler/lower.lt) (lines 102, 3218–3320) and hardcoded `sha256*` branches from [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) (lines 1389–1425, 1526).
- **`lib/core/file.lt` (3 bare `#extern;`) & `lib/external/{bench,http,ts}.lt` (4 bare `#extern;`):** Convert all 7 remaining bare `#extern;` declarations to explicit `#extern("lite_host", "...")` (leaving **0** bare unannotated `#extern;` across all of `lib/`!).
- **`lib/math/scalar.lt`:** Delete [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) lines 1430–1550; route any hardware FP primitives cleanly through `lib/internal/primitives.lt` or `math/scalar.lt`'s own pure-Lite bodies.
- **`lib/type/string.lt` statics & `lib/type/rc.lt`:**
  - Delete hardcoded `String` static branches (`str_skip_spaces`, `str_from_utf8*`, `str_from_codepoints*`) in [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) (lines 1427, 1853, 1917, 2551).
  - Delete hardcoded `Rc.create` branches in [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) (lines 1804–1805) and [`lib/lite/compiler/lower.lt`](lite://repo/lib/lite/compiler/lower.lt) — `Rc<T>.create` lowers through `Step D0.3`'s unified generic `distinct` static call machinery.

### Step D2.4 — Eradicate the Undocumented `#Vec` & `#Mat` Math Hacks
- Delete all 4 hardcoded `#Vec` / `#Mat` hacks:
  - [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) lines 3251–3268 (`#Mat` `from` and `#Vec`),
  - [`lib/lite/compiler/lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt) lines 3639 & 4259 (`endsWith("#Vec")` `.data` unwrapping).
- Replace them with two **100% general** compiler mechanisms:
  1. **Recursive structural type-arg inference for generic static calls (`GenericType.staticFn(args...)`):** Match parameter AST types recursively against lowered argument types to bind type & const-`Int` parameters (`T`, `R`, `C`, `N`) for **any** generic record.
  2. **General `IndexGet` / `IndexSet` / `IndexModify` lowering for `expr[idx]` in `lower-expr.lt`:** Dispatch `expr[idx]` on any `Record`/`distinct` implementing `IndexGet`/`IndexSet`/`IndexModify` through its resolved `$IndexGet.get` / `$IndexSet.set` / `$IndexModify.modify` impl method (inlined via `#inline(always)`).

### Gate D2
- `grep -rn 'gfx/surface\|core/io\|core/crypto\|math/scalar\|#Vec\|#Mat\|isCryptoAllowedDecl\|ioAliases\|\$IoWriter\|\$IoReader' lib/lite/compiler/` returns **0 matches**.
- `0` unannotated bare `#extern;` declarations left across all of `lib/`.
- All `math/*`, `gfx/surface` (`site/build.test.ts` Play tests), `core/io`, `core/crypto`, `core/file`, `external/*`, `type/string`, and `type/rc` suites pass across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

## Stage D3 — Typed LMIR Effects, Nested `AddrOf` Inliner & Pure-Lite Container Protocols *(Prerequisite Before Stage D4)*

Build the typed IR, explicit purity metadata, and `AddrOf`-aware `#inline(always)` inliner **before** deleting `lower-call.lt`'s 58-hit container switch in `Stage D4`.

### Step D3.1 — Explicit `#pure` / `LmirEffect` Metadata on `LmirFn` (Delete `_len`/`_get` Suffix Guessing!)
- Add `effect: LmirEffect` (`enum { Pure; ReadOnly; Mutating; HostIo; }`) to `LmirFn` in [`lib/lite/compiler/lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) and bump `LMIR_VERSION`.
- Support `#pure` on `#intrinsic` and `#extern` declarations in `lib/internal/*.lt`; compute bottom-up fixed-point `effect` for user functions in [`lib/lite/compiler/opt.lt`](lite://repo/lib/lite/compiler/opt.lt).
- **Delete `isPureReadOnlyHostFn` in [`lib/lite/compiler/lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt) (lines 5220–5242)** completely; query `mod.fns[calleeId].effect == .Pure or == .ReadOnly`.

### Step D3.2 — Extend `opt.lt` Inliner (`checkInlineBodyExpr` L433) to Inline Nested `AddrOf` (`mut self`) Forwarding Wrappers
- `Plan 10 Stage O3` (`cf648660`) already added statement inlining + `resolveKnownAddrOf` in [`lib/lite/compiler/opt.lt`](lite://repo/lib/lite/compiler/opt.lt), **but `checkInlineBodyExpr` (line 433) still rejects `.AddrOf` inside callee bodies**, preventing `#inline(always)` `mut self` container wrappers (`List.pushBack` calling `RawList.push(mut raw, v)`) from inlining cleanly.
- Extend `checkInlineBodyExpr` and `cloneExprWithSub` to accept `.AddrOf` targeting a `mut` parameter (rewriting `AddrOf(param)` directly to the caller's `AddrOf(place)` argument!) so 100% of `lib/type/*.lt` mutating wrappers inline to 0 residual calls.

### Step D3.3 — Pure-Lite Container Protocol Readiness (`FromListLiteral` / `Equatable` / `Hashable` / `Copy` / `Drop`)
- Verify generic `record<T>` monomorphization, `Copy`/`Drop` synthesis on generic records containing `RawPtr<T>`, and `IndexGet`/`IndexSet`/`IndexModify`/`Iterable` dispatch work identically on user-defined and stdlib containers across C11, Direct `.wasm`, and LiteVM.
- Ensure `[a, b, c]` and `["k" = v]` literal lowering routes cleanly through general container construction rather than hardcoded `list_*_new` / `map_*_new` host shims, so user-defined containers enjoy the exact same compiler capabilities as `lib/type/*`.

### Gate D3
- `isPureReadOnlyHostFn` deleted (`0` occurrences).
- Test confirms a `mut self` forwarding wrapper (`f(mut x)` calling `g(mut x)`) inlines to `0` residual calls in `--dump-lmir`.
- `litemir.test.lts`, C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM parity pass 100%.

---

## Stage D4 — True Pure-Lite Container & String Cutover (End Baked Runtimes & `lower-call.lt` Bypasses)

Make `lib/type/*.lt` the **true single source of truth** compiled through the exact same generic Lite pipeline as any user `record` — finishing the swap that `Plan 10 Stage O5` started in [`lib/internal/alloc.lt`](lite://repo/lib/internal/alloc.lt), [`lib/internal/sso-string.lt`](lite://repo/lib/internal/sso-string.lt), and [`lib/internal/pure-containers.lt`](lite://repo/lib/internal/pure-containers.lt)!

### Step D4.1 — Swap `lib/type/{string,slice,list,map,set,rc,soa}.lt` onto Pure-Lite `record` Implementations
- Replace `distinct c.RawString` / `RawSlice` / `RawList` / `RawMap` / `RawSet` / `RawRc` / `RawSoA` wrappers with real pure-Lite `record` implementations over `RawPtr<T>`, `internal/mem`, `internal/alloc`, `record #overlap` (16-byte SSO `String`), and standard `Copy`/`Drop`/`Equatable`/`Hashable`/`IndexGet`/`IndexSet`/`IndexModify`/`Iterable` protocols.
- Retire `RawString`, `RawSlice`, `RawList`, `RawMap`, `RawSet`, `RawRc`, and `RawSoA` from [`lib/internal/containers.lt`](lite://repo/lib/internal/containers.lt) (leaving only irreducible hardware/machine primitives in `lib/internal/{primitives,mem,alloc,target,lifecycle,meta,coro,format}.lt` plus fixed-size `[T; N]`).
- Apply **Owner-Confirmed Tier B Property Unification** (`String`/`Array`/`Slice`/`List`/`Map`/`Set`/`SoA` `.length`, `.size`, `.isEmpty` as zero-overhead computed properties) consistently across `lib/type/*` and repo callers.

### Step D4.2 — Delete All Bypass Switches & All 61 Backend-Baked Container/String Runtimes
- Delete `isGenericContainerTm` / `isGenericContainerTm2` and `isErrorCoreFn` special cases in [`lib/lite/compiler/lower.lt`](lite://repo/lib/lite/compiler/lower.lt) (lines 154–155, 3320–3337).
- Move `List<T>.map` to pure Lite (`#inline(always)`) inside [`lib/type/list.lt`](lite://repo/lib/type/list.lt) and delete [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) lines 875–920.
- Delete all **58** container `mkHostCall` bypasses and the scalar `.abs` bypass (line 2413) in [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt).
- Delete all **16** string-prefix `lite_host` container dispatches in [`lib/lite/compiler/emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt) (lines 873–970: `list_t_*`, `list_pb1_*`, `map_st_*`, `map_it_*`, `set_i64_*`, `_set_inplace`), and delete the **61** obsolete backend-baked `list_*`/`map_*`/`set_*`/`str_*` runtime templates from `emit-c.lt`, `emit-wasm-rt.lt`, `emit-wasm-rt-coll.lt`, and `lvm-rt.lt`.
- Reserve `externMod == "lite_host"` strictly for **true external host FFI/OS/graphics/clock calls**.

### Step D4.3 — Single-Source-of-Truth Proof & Benchmark Parity Check
- Virtual-file compiler test mutates a method body in a copy of `lib/type/list.lt` and asserts the compiled output changes — **proving** `lib/type/*.lt` is genuinely compiled rather than bypassed, plus a user-defined `record Map<K, V>` test proving zero collision and feature parity with stdlib `Map`.
- Verify on `perf_bench.lts` (200k `List.pushBack` + 200k iterate + 200k `Coro` yields): `0` leaked wrapper functions; C11 `-O3` ≤ 3.0 ms / ≤ 36 KB; Direct `.wasm` ≤ 3.2 ms / ≤ 14 KB.

### Gate D4
- `grep -rn 'startsWith("list_\|startsWith("map_\|startsWith("set_\|isGenericContainerTm\|isBuiltinContainerWrapper' lib/lite/compiler/` returns **0 matches**.
- Full 3-backend container, string, freestanding (`stage-o5-freestanding-and-containers.test.lts`), scalar, SoA, Rc, slice, and benchmark suites pass 100%.

---

## Stage D5 — Mega-Function Decomposition & Compiler Modularization (All 34 Functions > 250 Lines)

With ~1,500+ lines of obsolete bypasses already deleted in `Stages D1–D4`, decompose **every remaining function > 250 lines** across `lib/lite/compiler/*.lt` into focused, single-responsibility modules and helpers (**hard cap: ≤ 250 lines per function**).

Measured inventory on `HEAD` (`bd4a22bf`): **34 functions > 250 lines**:

### Step D5.1 — Decompose `lower-call.lt` (`lowerCallExpr` 3,331 lines) & `lower.lt` (`lowerProject` 1,329 lines)
- Split cleaned `lower-call.lt` into `lower-call-intrinsic.lt`, `lower-call-generic.lt`, `lower-call-dispatch.lt`, and a ≤ 120-line coordinator `lowerCallExpr`.
- Deduplicate `lower.lt` Pass 1.5 & Pass 2a into one shared `lowerModuleDeclPass` and extract pass stages (each ≤ 200 lines).

### Step D5.2 — Decompose `lower-expr.lt` (`lowerExpr` 2,168, `lowerLoopExpr` 732, `lowerBlockExpr` 628, `lowerMatchExpr`), `lower-stmt.lt` (`lowerStmt` 826), `lower-coro.lt` (`lowerCoroExpr` 1,034) & `lower-types.lt`
- Split by AST expression/statement/type family and coroutine lowering phase (every function ≤ 250 lines).

### Step D5.3 — Decompose `check.lt` (`checkExpr` 2,436 incl. `restoreBlockComptime`, `ensureDeclResolved` 997, `resolveAstTypeIn`, etc.)
- Extract `check-expr.lt`, `check-decl.lt`, and `check-type.lt` (every function ≤ 250 lines).

### Step D5.4 — Decompose `emit-wasm.lt` (`emitExpr` 1,490, `WasmEmitter.prepare` 672), `emit-c.lt` (`C11Emitter.emit` 902, `emitExprWithCtx` 678, `emitBlockStmtsRec`), `parser.lt` & `driver.lt` (`run` 583)
- Split into clean per-section/per-kind emitters and driver/parser helpers (every remaining function among all 34 brought ≤ 250 lines).

### Gate D5
- Automated function-length check reports **0 functions > 250 lines** across all of `lib/lite/compiler/*.lt` (down from **34**!).
- Full 3-backend test suite + `./bin/lite bootstrap verify` (byte-exact 3-gen C11 & Direct `.wasm` convergence) pass with zero regressions.

---

## Stage D6 — Codegen Polish, Permanent Audit Guards, Living Docs & 3-Gen Seed Promotion

### Step D6.1 — Codegen Micro-Optimizations
- **Coro state-case frame liveness (`lower-coro.lt` / `opt.lt`):** Only emit `lt_v_x = lt_v_self->x` in states that read `x`, and `lt_v_self->x = lt_v_x` in states that mutate `x`.
- **Demand-emitted C11 runtime preamble (`emit-c.lt`):** Gate `floor_div`, `floor_rem`, `int_pow`, `io_*`, `lt_str_*`, `lt_list_*` helper sections on actual use in `LmirModule` (shrinks hello-world `.c` by >60% and speeds up `clang` build time).
- **Unused read-only global DCE (`opt.lt`):** Extend `eliminateDeadLmirFns` to prune unreferenced read-only module globals (removing `lt_g_m8_d_TARGET_PTR_BITS = 64;` when unused).

### Step D6.2 — Expand Permanent Cleanliness Audit Suites
- Expand [`lib/tests/compiler/codegen/zero-magic-audit.test.lts`](lite://repo/lib/tests/compiler/codegen/zero-magic-audit.test.lts) to permanently ban `#Vec`, `#Mat`, `isCryptoAllowedDecl`, `ioAliases`, `$IoWriter`, `$IoReader`, `isPureReadOnlyHostFn`, `list_t_` / `map_st_` / `set_i64_` string-prefix dispatch, `isGenericContainerTm`, `isBuiltinContainerWrapper`, and `.Coro` interface short-circuits.
- Add `lib/tests/compiler/codegen/compiler-hygiene-audit.test.lts` permanently enforcing:
  - **Max function length ≤ 250 lines** across all `lib/lite/compiler/*.lt`,
  - **0** unannotated bare `#extern;` declarations across `lib/`.

### Step D6.3 — Living Documentation Sync
- Update [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md), [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md), and [`docs/plans/type-spreads-and-composition-plan.md`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) cross-links; verify with `./bin/lite docs --check`.

### Step D6.4 — Dedicated Atomic 3-Gen Bootstrap Seed Promotion
- Run `./bin/lite bootstrap promote` and commit `bootstrap/compiler.c`, `bootstrap/compiler.wasm`, and `bootstrap/seed.ts` in their own **dedicated atomic commit**.

### Gate D6 (Final)
- `./bin/lite bootstrap verify` passes (C11 `-std=c11 -Wall -Wextra -Werror`, Direct `.wasm`, cross-bootstrap, seed provenance).
- `./bin/lite verify --coverage`, `./bin/lite docs --check`, `node --test site/features.test.ts site/build.test.ts`, `intrinsic-audit`, `zero-magic-audit`, `compiler-hygiene-audit`, and `demagic-d0-regressions` all pass 100%.
- Benchmark check confirms C11 `-O3` (`≤ 34 KB`, `≤ 2.8 ms`), Direct `.wasm` (`≤ 13 KB`, `≤ 3.0 ms`), and hello-world `.c` reduced by `> 60%`.

---

## Explicitly Tracked Elsewhere & Follow-Up Tracks (Zero Dropped Items)
- **Persistent disk `.lite-cache` / `$preload` speedup:** Shipped in `Plan 10 Stage O7` (`4d0a7790`).
- **String-keyed compiler symbol maps → `distinct Int` arena IDs:** Tracked as post-modularization follow-up once `Plan 11 Stage D5` splits `check.lt` and `lower*.lt`.
- **Owner-confirmed DX & Runtime Follow-Up Tracks (2026-12-05, tracked alongside `Plan 10 Stage O8` & `Plan 12`):**
  1. **VS Code Run & Debug (`lite debug --dap` + `editors/vscode`):** Thin Debug Adapter Protocol server over `lib/lite/vm/debugger.lt` giving native VS Code Run, Debug, stepping, breakpoints, call stack, locals, and memory views.
  2. **Public Docs Website Private-API Toggle + `docgen --include-private`:** Keep public API clean by default, emit private/internal items in a separate section with `--include-private`, and add a Show/Hide Private API toggle button on the public docs site.
  3. **Generic Abstract Cache Module:** Extract the content-addressed early-cutoff cache engine from `lib/lite/compiler/cache.lt` into a reusable general-purpose Lite cache module shared by compiler, LSP, docgen, formatter, and site builder.
  4. **Sandboxed `eval(...)` Capability Allowlist & Explicit Bindings API:** Restrict `lib/lite/eval.lt` default imports to pure stdlib + captured I/O (blocking `core/file`/`core/process` unless explicitly granted) with an optional explicit bindings / read-only memory API.
  5. **`UNKNOWN` Zero-State End-to-End:** Complete Kind-0 `UNKNOWN` zero-state support across value-enums, type-enums, and unions ([`docs/union-zero.md`](lite://repo/docs/union-zero.md)).
  6. **Future `lib/lite/` Internal DTO Encapsulation Refactor:** Tighten internal compiler record fields to private where beneficial with zero performance overhead.
- **Owner-gated `Plan 10 Stage O8` & `Plan 12` (`Stages S0–S5`):** Queued cleanly after `Plan 11`.
