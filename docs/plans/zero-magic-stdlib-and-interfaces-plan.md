# Lite Zero-Magic Stdlib, Unified Generics, Transitive Interfaces & Declarative `#extern` Plan

Status: **Planned (`Plan 8`, `Stages Z0–Z8`, `Steps Z0.1–Z8.3`, `Gates Z0–Z8`)**. This document specifies the incremental, dependency-ordered plan to eliminate every remaining hardcoded type, alias, interface-chain, collection fast-path, reflection table, and host-call magic table from the v2 compiler—ensuring that every language feature rests strictly on **pure-Lite declarations in `lib/type/` & `lib/core/`**, **one unified generic/0-param comptime model**, **transitive nominal interfaces**, a **minimal declaration-keyed `#intrinsic` core**, and **declarative `#extern("lite_host", "...")` host bindings**.

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 5. **Completed:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — `Stages V0–V5`.
> 6. **Completed:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — `Stages M0–M5`.
> 7. **Completed (`C0–C5`; `C6–C7` deferred):** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — `Stages C0–C5`.
> 8. **Planned Next — Zero-Magic Stdlib & Unified Interfaces Track (this plan):** [`zero-magic-stdlib-and-interfaces-plan.md`](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md) — **`Stages Z0–Z8`**, **`Steps Z0.1–Z8.3`**, **`Gates Z0–Z8`** (`Z` = *Zero-Magic*).
> 9. **Planned Companion — Zero-Exception `lib/internal/`-Only `#intrinsic` Track:** [`internal-only-intrinsics-plan.md`](lite://repo/docs/plans/internal-only-intrinsics-plan.md) — **`Stages I0–I7`**, **`Steps I0.1–I7.3`**, **`Gates I0–I7`** (`I` = *Intrinsics*).
>
> **Canonical Interleaved Execution Order (`Waves 1–7`):** Execute Plans 8 and 9 together via the master interleaved schedule in [`zero-magic-and-internal-intrinsics-roadmap.md`](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md) (`Z0 -> I0 -> Z1 -> Z2 -> I1 -> I2.1+Z3 -> I2.2–I2.3 -> Z4+I6.1 -> Z5.1 -> I3+Z5.2–Z5.4 -> I4 -> Z6+I6.2 -> Z7 -> I5 -> Z8+I7`) so zero files are double-touched and zero temporary shims are needed.
> 9. **Planned Companion — Zero-Exception `lib/internal/`-Only `#intrinsic` Track:** [`internal-only-intrinsics-plan.md`](lite://repo/docs/plans/internal-only-intrinsics-plan.md) — **`Stages I0–I7`**, **`Steps I0.1–I7.3`**, **`Gates I0–I7`** (`I` = *Intrinsics*; confines every `#intrinsic` / `#intrinsic #protected` declaration strictly to `lib/internal/*` with public re-exports / `distinct` wrappers in `lib/type/*`).

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and [atomic commits](lite://repo/.agents/rules/atomic-commits.md). Execute **one small stage at a time**, verifying all 3 v2 backends (**C11** `-std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), docs checks, and clean atomic commits at each gate—**never in a single sweep**.

---

## Dependency Order & Core Architectural Invariants

```mermaid
flowchart LR
    Z0["Z0: Preload Hygiene & Guard"] --> Z1["Z1: Unified 0..N Comptime Params + Default Type Args Everywhere"]
    Z1 --> Z2["Z2: Unified impl Monomorph + Transitive Graph + Comparable Fix + Iterable Loop"]
    Z2 --> Z3["Z3: Zero-Magic Resumables"]
    Z1 --> Z4["Z4: Declared Type/Enum Reflection (type/meta)"]
    Z2 --> Z5["Z5: Post-Inline Function DCE + Pure-Lite Collections + Option/Fallible"]
    Z3 --> Z6["Z6: Declaration-Keyed #intrinsic Layout & Strict Empty-$preload"]
    Z4 --> Z6
    Z5 --> Z6
    Z6 --> Z7["Z7: Declarative #extern('lite_host', ...) for core/*"]
    Z7 --> Z8["Z8: Cleanliness Guard, Docs & 3-Gen Seed Promotion"]
```

1. **A Non-Generic Symbol Is Just a Generic Symbol With 0 Comptime Parameters:** `record`, `enum`, `interface`, `alias`, `distinct`, `impl`, `fn`, and `module` all flow through one unified parameterized-declaration model (`comptimeParams = []` for non-generic declarations), with uniform **default type/comptime arguments** everywhere (`<Y: Type, R: Type = Unit>`, `<T: Type, Cap: Int = 64>`).
2. **Zero Bypass of `$preload.lt`:** An empty `$preload.lt` removes *every* bare stdlib type (`Int`, `List`, `Option`, `Coro`, `Gen`, `Task`, `Flow`, `Step`, `TaskWait`, `HostIn`, `Resumable`, `Awaitable`, `Yieldable`) until explicitly imported.
3. **Real Pure-Lite Aliases & Types (Single Source of Truth):** `Gen`, `Task`, `Flow`, `FlowStep`, `Step`, `TaskWait`, `HostIn`, `Int32`, `Option`, etc. expand through their real AST declarations in [`lib/type/`](lite://repo/lib/type)—never parallel synthetic compiler types (`TY_TASK_WAIT`, `ensureTaskWaitType`, `ensureCoroStepType`).
4. **Transitive Nominal Interfaces & Memoized Compiler Speed:** Sub-interface relationships (`SignedInt64 -> SignedInteger -> Integer -> Number -> Scalar`) resolve by walking declared `impl` edges transitively, memoized in `CheckSession` (`O(1)` after first query).
5. **Declared Reflection Metadata:** Compiler-evaluated type and enum metadata (`Type.bitSize`, `Type.byteSize`, `Type.byteAlign`, `Enum.name`, `Enum.value`) has explicit `#intrinsic` declarations in `lib/internal/meta.lt` (re-exported by `lib/type/meta.lt`, aligning with [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md)) and computes from resolved layouts.
6. **Pure-Lite Generic Stdlib Bodies + Post-Inlining Function DCE:** Operations like `Array.filled`, `List.zeroed`, `List.filled`, and `List.map` compile directly from their pure-Lite `#inline` bodies in [`lib/type/array.lt`](lite://repo/lib/type/array.lt) and [`lib/type/list.lt`](lite://repo/lib/type/list.lt), while unreachable LMIR function DCE in [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt) strips fully-inlined helpers for zero binary bloat.
7. **Declarative `#extern("lite_host", "...")` for OS/Host Bridges:** Host/OS functions in `lib/core/{io,file,process,time,crypto,math,random,sys}.lt` declare their host ABI explicitly via `#extern`, eliminating hardcoded per-function name switches in `lower-call.lt`.

---

## Staged Execution Plan (`Stages Z0–Z8`)

### Stage Z0 — Baseline, Empty-`$preload` Guard & Explicit Resumable Imports (`Steps Z0.1–Z0.2`, `Gate Z0`)
- **`Z0.1` — Empty-`$preload` Guard Harness:** Add a focused test (`lib/tests/compiler/modules/preload-resumables-guard.test.lts`) checking that under an empty `$preload.lt`, unqualified stdlib names do not leak via compiler shortcuts.
- **`Z0.2` — Explicit Imports in Checkout-Internal Tests & Contracts:** Add explicit `{ Coro, Gen, Task, Flow, Step, TaskWait, HostIn, Resumable, Awaitable, Yieldable } := import "type/resumable";` (as needed) to checkout-internal empty-`$preload` files under `language/verifications/features/control/resumables/` and `lib/tests/`.
- **`Gate Z0`:** All existing Plan 5–7 suites + 72 verification contracts + docs pass with zero behavioral change.

### Stage Z1 — Unified 0..N Comptime Parameters & Default Type/Comptime Args Everywhere (`Steps Z1.1–Z1.3`, `Gate Z1`)
- **`Z1.1` — Default Type & Comptime Arguments Everywhere (`parser.lt`, `check.lt`, `lower-types.lt`):**
  - Support default type and comptime value parameters (`<T: Type, R: Type = Unit>`, `<T: Type, N: Int = 64>`) across **all** generic declarations: `record`, `enum`, `interface`, `alias`, `distinct`, `fn`, and `module<...>`.
  - Validate trailing-default ordering, arity (`minRequired <= given <= total`), and default evaluation in the declaration's defining module scope (allowing later defaults to reference earlier params, e.g. `<T: Type, U: Type = T>`).
- **`Z1.2` — Unified Parameterized-Symbol Model (`paramCount >= 0`) & Alias Expansion Cache:**
  - Treat non-generic symbols (`record`, `enum`, `alias`, `distinct`, `impl`) as the `paramCount == 0` case of parameterized symbols in `check.lt` and `lower-types.lt`.
  - Add memoized `aliasInstCache: Map<String, Int>` in `CheckSession` (keyed by canonical `declKey + concreteArgIds`) so repeated generic alias resolutions (`Gen<Int>`, `Task<Int>`, `Flow<Int>`, `Int32`) stay `O(1)`.
- **`Z1.3` — 3-Backend Verification & LSP Support:**
  - Add `lib/tests/compiler/codegen/default-type-params.test.lts` covering default type & comptime parameters across `record`, `enum`, `interface`, `alias`, `distinct`, `fn`, and `module<...>` across C11 (`-O3 -Werror`), Direct `.wasm`, LiteVM, and LSP hover/completions.
- **`Gate Z1`:** New suite + all Plan 5–7 suites pass across all 3 backends.

### Stage Z2 — Unified `impl` Monomorphization, Transitive Interface Graph, `Comparable` Fix & `Iterable`/`Iterator` Loops (`Steps Z2.1–Z2.4`, `Gate Z2`)
- **`Z2.1` — Transitive `impl` Graph Traversal + Reachability Cache (`check.lt`):**
  - Record directed `impl` edges (`source -> target`) in `CheckSession` (`implEdgesBySource: Map<String, List<String>>`) and replace the hardcoded super-interface chains in `typeImplementsInterface` ([`check.lt:1362-1405`](lite://repo/lib/lite/compiler/check.lt#L1362-L1405)) with bounded BFS/DFS traversal.
  - Memoize results in `sess.implReachCache: Map<String, Bool>` so repeat checks remain `O(1)`.
- **`Z2.2` — Unified `impl` Monomorphizer (`paramCount >= 0`) in `lower.lt` / `lower-types.lt`:**
  - Replace the concrete-only `targetTy < 0` early return in `lowerImplDecl` ([`lower.lt:749-757`](lite://repo/lib/lite/compiler/lower.lt#L749-L757)) with a unified on-demand instantiator handling both `0`-param concrete `impl`s and `N`-param generic `impl<T...> Target<T...> as Iface<...>` declarations.
  - Activates real execution for `ListIter<T> as Iterator<T>`, `MapIter<K, V> as Iterator<MapEntry<K, V>>`, `Option<T> as Cloneable/Defaultable`, `ColdFlow<T> as Resumable/Yieldable/Iterator`, and any user `impl<T> Box<T> as Drop/Plus/Equatable/Comparable/Awaitable`.
- **`Z2.3` — Fix `Comparable.cmp` (`Ordering.Equal == 1`) & Audit Unary `Neg.neg`:**
  - Fix [`lower-expr.lt:2694-2703`](lite://repo/lib/lite/compiler/lower-expr.lt#L2694-L2703) so `<`/`<=`/`>`/`>=` compare `Comparable.cmp(a, b)` against `1` (`Ordering.Equal`, matching `Ordering := enum { Less; Equal; Greater; }` in [`ops.lt:54`](lite://repo/lib/type/ops.lt#L54)) rather than `0`.
  - Verify unary `-x` dispatches `Neg.neg` for user types consistently with binary operators.
- **`Z2.4` — Interface-Dispatched `loop expr as x` for `Iterable<T, I>` & `Iterator<T>`:**
  - Wire `check.lt`, `lower-expr.lt`, and `lower-coro.lt` so any user type implementing `Iterable<T, I>` (calling `T$Iterable.iter(seq)` -> polling `I$Iterator.next(mut it)` until `.None`) or `Iterator<T>` directly works natively in `loop expr as x`, running `Drop` on early `break`/exit while preserving zero-allocation indexed loops for `Range`/`List`/`Slice`/`Array`.
- **`Gate Z2`:** Add `lib/tests/compiler/codegen/transitive-interfaces-and-iterables.test.lts` verifying multi-hop transitive bounds, generic `impl<T>`, user `Comparable`/`Neg`, and custom `Iterable`/`Iterator` loops (including inside coroutines and with `Drop` on `break`) across C11, Direct `.wasm`, and LiteVM.

### Stage Z3 — Zero-Magic Resumables (`Steps Z3.1–Z3.3`, `Gate Z3`)
- **`Z3.1` — Real Default-Arg Aliases & Removal of `TY_TASK_WAIT` / `TY_HOST_IN` in `check.lt`:**
  - Upgrade [`lib/type/resumable.lt`](lite://repo/lib/type/resumable.lt) to real default type args (`pub Gen := alias<Y: Type, R: Type = Unit> Coro<Y, Unit, R>;`, `pub Flow := alias<T: Type, R: Type = Unit> Coro<FlowStep<T>, HostIn, R>;`).
  - Delete `TY_TASK_WAIT`, `TY_HOST_IN`, and hardcoded `"Gen"`/`"Task"`/`"Flow"`/`"Step"`/`"TaskWait"`/`"HostIn"` shortcuts in `check.lt`; resolve `task { ... }` default yield/input from `type/resumable`'s real `TaskWait` & `HostIn` declarations.
- **`Z3.2` — Delete Synthetic `ensureTaskWaitType` & `ensureCoroStepType` in `lower-coro.lt`:**
  - Expand resumable return types in [`lower-coro.lt`](lite://repo/lib/lite/compiler/lower-coro.lt) through real alias targets down to the single `#intrinsic` `Coro<Y, In, R>` declaration.
  - Lower `Step<Y, R>` and `TaskWait` directly from `lib/type/resumable.lt`'s real record/enum declarations—eliminating parallel `CoroStep$*` / synthetic `TaskWait` structs.
- **`Z3.3` — Delete Hardcoded `Coro.resume` Dispatch:**
  - Remove hardcoded `rTd.kind == .Coro and e.text == "resume"` typing in [`check.lt:5109`](lite://repo/lib/lite/compiler/check.lt#L5109) and the special-case branch in [`lower-call.lt:554`](lite://repo/lib/lite/compiler/lower-call.lt#L554); resolve `.resume` uniformly via `Coro<Y, In, R>.resume` / `Resumable<Y, In, R>.resume` (retaining 0-arg `.resume()` when `In == Unit` via normal unit-arg handling).
- **`Gate Z3`:** All 8 Plan 7 suites + 3 resumable verification contracts pass across C11 (`-O3 -Werror`), Direct `.wasm`, and LiteVM; zero `TY_TASK_WAIT` / `ensureTaskWaitType` / `ensureCoroStepType` symbols remain.

### Stage Z4 — Declared `Type` & `Enum` Reflection Metadata (`Steps Z4.1–Z4.2`, `Gate Z4`)
- **`Z4.1` — Pure-Lite Metadata Declarations (`lib/internal/meta.lt` → `lib/type/meta.lt`):**
  - Add `lib/internal/meta.lt` declaring `Type.bitSize: Int`, `Type.byteSize: Int`, `Type.byteAlign: Int` (`#intrinsic` comptime properties) and `Enum.name: String` / `Enum.value` (`#intrinsic` properties), re-exported via `lib/type/meta.lt` and `lib/$preload.lt` (preserving Plan 9's zero-exception `lib/internal/`-only `#intrinsic` boundary).
- **`Z4.2` — Layout-Driven Evaluation in `check.lt`:**
  - Replace the hardcoded scalar-name size ladder (`check.lt:2298-2321`) and ad-hoc `e.text == "name"` checks (`check.lt:4630, 5200`) with resolution against `lib/type/meta.lt` and computed layouts over `TyDesc` (`IntegerBits<BITS>`, `FloatBits<BITS>`, `RawPtr`, records, enums, `#packed`, `#align(N)`).
- **`Gate Z4`:** Add layout reflection tests covering custom `distinct`, `#packed`, `#align(N)`, scalars, and enums across C11, Direct `.wasm`, and LiteVM.

### Stage Z5 — Post-Inlining LMIR Function DCE, Pure-Lite Collection Generics & Contextual Constructors (`Steps Z5.1–Z5.4`, `Gate Z5`)
- **`Z5.1` — Post-Inlining Unreachable LMIR Function DCE (`opt.lt`):**
  - Add a reachable-call-graph pruning pass in `optimizeLmir` (after `inlineSmallWrappers`), seeding from `$main`, `#export`s, function-value/vtable references, and `Drop` hooks so fully-inlined pure-Lite helpers are stripped before `emit-c` / `emit-wasm` / `lvm` (shrinking binary size and speeding up `cc -O3`).
- **`Z5.2` — Retire `Array.filled`, `List.zeroed`/`List.filled`, `List.map` Fast Paths:**
  - Mark hot pure-Lite implementations `#inline` / `#inline(always)` in [`lib/type/array.lt`](lite://repo/lib/type/array.lt) and [`lib/type/list.lt`](lite://repo/lib/type/list.lt), delete the bespoke inline lowering branches in [`lower-call.lt:479-481, 573`](lite://repo/lib/lite/compiler/lower-call.lt#L479-L481), and verify zero runtime regression across all 3 backends.
- **`Z5.3` — Standard Contextual Enum Lookup for `.Some`/`.None`:**
  - Remove special-cased `.Some`/`.None` branches in `check.lt:4999` and `lower-call.lt:311` so `Option<T>` variants resolve via ordinary contextual enum variant lookup against [`lib/type/option.lt`](lite://repo/lib/type/option.lt).
- **`Z5.4` — Declared Fallible `.ok`/`.err` Contract in `lib/type/error.lt`:**
  - Ground `.ok(v)` and `.err(e)` on an explicit declaration in [`lib/type/error.lt`](lite://repo/lib/type/error.lt) instead of raw `calleeNode.text == "ok" | "err"` checks.
- **`Gate Z5`:** All collection, option, fallible, and site showcase suites pass across C11, Direct `.wasm`, and LiteVM; confirm post-inline DCE reduces emitted LMIR/C/WASM function counts cleanly.

### Stage Z6 — Declaration-Keyed `#intrinsic` Layout Identity & Strict Empty-`$preload` Enforcement (`Steps Z6.1–Z6.2`, `Gate Z6`)
- **`Z6.1` — Canonical Declaration Identity for `#intrinsic` Primitives & Containers:**
  - Replace remaining bare string-name matching (`Option`/`SoA`/`Simd`/`Slice`/`Rc`/`List`/`Map`/`Set` and scalar names in `check.lt:3258-3344` and `lower-types.lt:1135-1195`) with resolved declaration identity (owner module + `#intrinsic` marker).
- **`Z6.2` — Strict Empty-`$preload` Isolation Suite:**
  - Expand `lib/tests/compiler/modules/preload.test.lts` (or dedicated v2 suite) proving that an empty or customized `$preload.lt` cleanly removes or overrides *every* stdlib type (`Int`, `Float`, `String`, `List`, `Map`, `Set`, `Option`, `Slice`, `Coro`, `Gen`, `Task`, `Flow`, `Step`) with zero ghost compiler resolution.
- **`Gate Z6`:** Empty-`$preload` isolation suite + all compiler/stdlib suites pass across C11, Direct `.wasm`, and LiteVM.

### Stage Z7 — Declarative `#extern("lite_host", "...")` for `core/*` Host Bridges (`Steps Z7.1–Z7.3`, `Gate Z7`)
- **`Z7.1` — Unified `#extern("lite_host", "sym")` Lowering Across All 3 Backends:**
  - Ensure `lower.lt` / `lower-call.lt` lower any `fn ... #extern("lite_host", "sym")` directly to a typed host call (`HostCall` / `ExternCall`) using its declared Lite parameter & return types (including multi-field return tuples, `String`, and `List<Int>`), with consistent ABI across `emit-c.lt`, `emit-wasm.lt`, and `lvm.lt`.
- **`Z7.2` — Migrate `lib/core/{io,file,process,time,crypto,math,random,sys}.lt`:**
  - Declare low-level host imports via `#extern("lite_host", "...")` alongside thin pure-Lite wrappers in each module, and delete the ~200 lines of hardcoded `if calleeNode.text == "cwd" | "envGet" | "run" | ...` dispatch in [`lower-call.lt:1186-1350`](lite://repo/lib/lite/compiler/lower-call.lt#L1186-L1350).
- **`Z7.3` — Full Host, WASM & Embedder Verification:**
  - Verify all `core/*` suites, `compiler-wasm.test.lts`, `site/build.test.ts`, and `host.test.ts` across C11, Direct `.wasm`, and LiteVM.
- **`Gate Z7`:** Zero hardcoded `core/*` function-name tables remain in `lower-call.lt`; all host & WASM tests pass.

### Stage Z8 — Cleanliness Audit Guard, Living Docs & 3-Gen Bootstrap Seed Promotion (`Steps Z8.1–Z8.3`, `Gate Z8`)
- **`Z8.1` — Regression Cleanliness Audit Test:** Add `lib/tests/compiler/codegen/zero-magic-audit.test.lts` verifying that retired magic symbols (`TY_TASK_WAIT`, `ensureTaskWaitType`, `ensureCoroStepType`, hardcoded super-interface chains, hardcoded `core/*` host-name tables, etc.) cannot regress back into `lib/lite/compiler/`.
- **`Z8.2` — Documentation Updates:** Update [`docs/packages-and-preload.md`](lite://doc/packages-and-preload), [`docs/implementation-status.md`](lite://doc/implementation-status), [`docs/compiler/README.md`](lite://doc/compiler/README), and this plan (strictly `lite://` links).
- **`Z8.3` — Dedicated Atomic 3-Gen Bootstrap Promotion:** Run `./bin/lite bootstrap promote`, commit seeds in their own commit, and run full cross-plan verification (`host.test.ts`, `contracts.test.ts`, `grammar.test.ts`, `site/build.test.ts`, all Plan 5–8 suites).
- **`Gate Z8`:** Full 3-gen fixed point (C11, Direct `.wasm`, cross-bootstrap) and all verification suites green.

---

## Verification Matrix

| Stage | Primary Target Files | Verification Gate |
|---|---|---|
| `Z0` | `language/verifications/features/control/resumables/*`, `lib/tests/*` | Empty-`$preload` guard + existing Plan 7 suites |
| `Z1` | `parser.lt`, `check.lt`, `lower-types.lt` | Default type/comptime args across all decl kinds + alias cache (C11/WASM/LVM/LSP) |
| `Z2` | `check.lt`, `lower.lt`, `lower-expr.lt`, `lower-coro.lt`, `lib/type/iterable.lt` | Transitive `impl` graph, generic `impl<T>`, `Comparable`/`Neg`, custom `Iterable`/`Iterator` loops |
| `Z3` | `lib/type/resumable.lt`, `check.lt`, `lower-coro.lt`, `lower-call.lt` | 8 Plan 7 suites + 3 resumable contracts (C11/WASM/LVM); zero synthetic `TaskWait`/`CoroStep` |
| `Z4` | `lib/type/meta.lt`, `lib/$preload.lt`, `check.lt` | Layout reflection (`bitSize`/`byteSize`/`byteAlign`, `Enum.name`/`.value`) across C11/WASM/LVM |
| `Z5` | `opt.lt`, `lower-call.lt`, `check.lt`, `lib/type/{array,list,option,error}.lt` | Post-inline function DCE + pure-Lite collections + `Option`/fallible contracts |
| `Z6` | `check.lt`, `lower-types.lt`, `lib/type/*.lt` | Declaration-keyed `#intrinsic` + strict empty-`$preload` isolation across all core types |
| `Z7` | `lower.lt`, `lower-call.lt`, `emit-{c,wasm}.lt`, `lvm.lt`, `lib/core/*.lt` | Declarative `#extern("lite_host", ...)` across C11, Direct `.wasm`, LiteVM, `compiler-wasm` |
| `Z8` | Cleanliness audit test, docs, `bootstrap/*` | `./bin/lite bootstrap promote` + full cross-plan verification |
