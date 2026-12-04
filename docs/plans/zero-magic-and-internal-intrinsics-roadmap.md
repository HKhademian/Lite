# Combined Delivery Roadmap: Zero-Magic Stdlib & `lib/internal/`-Only `#intrinsic` Architecture (`Plans 8 & 9`)

Status: **Planned Master Sequence (`Waves 1–7`, interleaving Plan 8 `Stages Z0–Z8` and Plan 9 `Stages I0–I7`)**. This roadmap defines the canonical, dependency-optimal interleaved execution sequence uniting:

- **Plan 8 (`Stages Z0–Z8`):** [`zero-magic-stdlib-and-interfaces-plan.md`](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md) — unified `0..N` comptime parameters, default type/comptime arguments everywhere, transitive `impl` graphs, generic `impl` monomorphization, user `Iterable`/`Iterator` loops, zero-magic resumables, declared `Type`/`Enum` reflection, post-inline LMIR function DCE, pure-Lite collections, declaration-keyed `#intrinsic` identity, and declarative `#extern("lite_host", "...")` host bridges.
- **Plan 9 (`Stages I0–I7`):** [`internal-only-intrinsics-plan.md`](lite://repo/docs/plans/internal-only-intrinsics-plan.md) — zero-exception `lib/internal/`-only `#intrinsic` boundary (reducing `#intrinsic` outside `lib/internal/` from `156 -> 0`), acyclic `lib/internal/` DAG (`primitives.lt` with 0 imports), `distinct`-wrapped containers, explicit `#intrinsic` registry validation, and 3-way `PureLite` / `IntrinsicProtected` / `Extern` docgen & LSP clarity.

> [!NOTE]
> **Why Interleave `Z*` and `I*` Instead of Running Them Sequentially?**
> 1. **Zero throwaway scaffolding:** Landing `Z1–Z2` (unified `0..N` generics + generic `impl<T>` monomorphization) *before* `I2–I3` lets `lib/type/ops.lt` and `lib/type/{string,array,slice,list,map,set,rc,soa}.lt` move straight to pure-Lite `#inline(always)` `impl`s without temporary compiler shims.
> 2. **Zero double-touching of files:** `lib/type/resumable.lt` (`I2.1` + `Z3`) and `lib/type/meta.lt` (`Z4` + `I6.1`) are each authored once in their final `lib/internal/`-backed form.
> 3. **Zero wrapper bloat:** Landing post-inlining unreachable LMIR function DCE (`Z5.1`) immediately before `I3` and `Z5.2` guarantees `#inline(always)` container/string/collection wrappers leave zero dead functions in C11 or Direct `.wasm`.
> 4. **Clean boundary lock:** Locking `check.lt` to `lib/internal/*`-only `#intrinsic` (`I4`) immediately precedes declaration-keyed identity (`Z6`), so `check.lt` and `lower-types.lt` key strictly on canonical `lib/internal/*` declarations.
> 5. **Accurate docs & single final seed promotion:** Updating `docgen.lt` & LSP (`I5`) right after migrating `core/*` to `#extern` (`Z7`) yields accurate `Extern` badges immediately, followed by one unified cleanliness audit and one dedicated 3-generation bootstrap promotion (`Z8` + `I7`).

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and [atomic commits](lite://repo/.agents/rules/atomic-commits.md). Every wave ends with a concrete **3-backend verification gate** (**C11** `-std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), and `./bin/lite bootstrap promote` always lands in its own dedicated commit.

---

## Master Dependency Graph (`Waves 1–7`)

```mermaid
flowchart TB
    W1["Wave 1 — Hygiene & Acyclic Foundations<br/>Z0 (Preload Guard & Resumable Imports) · I0 (ds/arena #extern, 0-import primitives, target.lt, internal/lifecycle)"]
    W2["Wave 2 — Unified Generics & Interface Engine<br/>Z1 (Unified 0..N Comptime Params + Default Type Args Everywhere + Alias Cache)<br/>Z2 (Transitive impl Graph + Unified impl Monomorph + Comparable/Neg Fix + Iterable/Iterator Loops)"]
    W3["Wave 3 — Pure Scalars/SIMD, Zero-Magic Resumables & Pure Ops<br/>I1 (internal/format + Pure-Lite simd.lt)<br/>I2.1 + Z3 (internal/coro + Default-Arg Gen/Flow + Delete TY_TASK_WAIT/CoroStep/Coro.resume Magic)<br/>I2.2–I2.3 (Pure-Lite type/ops.lt over primitives)"]
    W4["Wave 4 — Reflection Metadata, Post-Inline DCE & Pure-Lite Containers<br/>Z4 + I6.1 (internal/meta -> type/meta + Layout-Driven bitSize/byteSize/byteAlign/Enum.name)<br/>Z5.1 (Post-Inline Unreachable LMIR Function DCE in opt.lt)<br/>I3 + Z5.2–Z5.4 (internal/containers + distinct Wrappers + Pure Array/List Generics + Option/Fallible)"]
    W5["Wave 5 — Zero-Exception Boundary Lock & Declaration Identity<br/>I4 (Delete isTrustedIntrinsicDeclPath, Lock lib/internal/* Only + Explicit #intrinsic Registry)<br/>Z6 + I6.2 (Declaration-Keyed #intrinsic Layout Identity + Strict Empty-$preload Isolation)"]
    W6["Wave 6 — Declarative #extern Host Bridges & Tooling Clarity<br/>Z7 (Unified #extern('lite_host', ...) + Migrate lib/core/* + Delete lower-call.lt Name Tables)<br/>I5 (docgen DeclOriginKind Badges + LSP internal/* Hygiene)"]
    W7["Wave 7 — Permanent Audit Guards, Living Docs & 3-Gen Seed Promotion<br/>Z8.1 + I7.1 (zero-magic-audit + intrinsic-audit Tests)<br/>Z8.2 + I7.2 (Unified Living Docs Sync)<br/>Z8.3 + I7.3 (Dedicated Atomic ./bin/lite bootstrap promote + Full Gate)"]

    W1 --> W2
    W2 --> W3
    W3 --> W4
    W4 --> W5
    W5 --> W6
    W6 --> W7
```

---

## Interleaved Wave-by-Wave Schedule

### Wave 1 — Hygiene & Acyclic Foundations (`Z0` → `I0`)
*100% compatible with today's shipped bootstrap seed; prepares a clean acyclic module graph and explicit empty-`$preload` imports.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 1 | `Z0.1` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z0--baseline-empty-preload-guard--explicit-resumable-imports-steps-z01z02-gate-z0) | Empty-`$preload` guard harness for bare stdlib resolution. |
| 2 | `Z0.2` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z0--baseline-empty-preload-guard--explicit-resumable-imports-steps-z01z02-gate-z0) | Explicit `type/resumable` imports across checkout-internal empty-`$preload` verification contracts & tests. |
| 3 | `I0.1` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i01--migrate-vmarena-in-libdsarenalt-from-intrinsic-to-extern) | Convert `lib/ds/arena.lt` `vmArena*` from `#intrinsic` to `#extern`; remove `ds/arena.lt` carve-out in `check.lt`. |
| 4 | `I0.2` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i02--break-libinternal--libtype-circular-imports-never--targetlt) | Move `Never` into `lib/internal/primitives.lt` (**0 imports**); extract `TARGET_OS`/`TARGET_ARCH` into `lib/internal/target.lt` so `mem.lt` drops `type/string`. |
| 5 | `I0.3` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i03--move-init-move-copy-drop-to-libinternallifecyclelt-with-public-re-exports) | Move `Init`, `Move`, `Copy`, `Drop` (`#intrinsic #protected`) into `lib/internal/lifecycle.lt`; re-export via `type/lifecycle.lt` and `type/ops.lt`. |

**Gate W1 (`Gate Z0` + `Gate I0`):** `ds-arena`, `lifecycle-defer`, `core-drop-audit`, `litemir`, and all 8 Plan 7 suites pass across C11, Direct `.wasm`, and LiteVM; `primitives.lt` has 0 imports.

---

### Wave 2 — Unified `0..N` Generics & Transitive Interface Engine (`Z1` → `Z2`)
*Establishes the single unified comptime-parameter & interface engine that powers Waves 3–5 with zero throwaway shims.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 6 | `Z1.1` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z1--unified-0n-comptime-parameters--default-typecomptime-args-everywhere-steps-z11z13-gate-z1) | Default type & comptime arguments (`<T: Type, R: Type = Unit>`, `<T: Type, N: Int = 64>`) across **all** generic declarations (`record`, `enum`, `interface`, `alias`, `distinct`, `fn`, `module<...>`). |
| 7 | `Z1.2` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z1--unified-0n-comptime-parameters--default-typecomptime-args-everywhere-steps-z11z13-gate-z1) | Unified `0..N` comptime-parameter symbol model (non-generic = `paramCount == 0`) + memoized `aliasInstCache` in `CheckSession`. |
| 8 | `Z1.3` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z1--unified-0n-comptime-parameters--default-typecomptime-args-everywhere-steps-z11z13-gate-z1) | 3-backend + LSP test suite `default-type-params.test.lts`. |
| 9 | `Z2.1` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z2--unified-impl-monomorphization-transitive-interface-graph-comparable-fix--iterableiterator-loops-steps-z21z24-gate-z2) | Replace hardcoded super-interface chains in `check.lt` with bounded transitive `impl` graph traversal + memoized `implReachCache`. |
| 10 | `Z2.2` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z2--unified-impl-monomorphization-transitive-interface-graph-comparable-fix--iterableiterator-loops-steps-z21z24-gate-z2) | Unified on-demand `0..N`-param `impl` monomorphizer in `lower.lt` / `lower-types.lt` (activates generic `impl<T>` across stdlib and user code). |
| 11 | `Z2.3` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z2--unified-impl-monomorphization-transitive-interface-graph-comparable-fix--iterableiterator-loops-steps-z21z24-gate-z2) | Fix `Comparable.cmp` comparison against `Ordering.Equal` (`1`) in `lower-expr.lt` + audit unary `Neg.neg`. |
| 12 | `Z2.4` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z2--unified-impl-monomorphization-transitive-interface-graph-comparable-fix--iterableiterator-loops-steps-z21z24-gate-z2) | Interface-dispatched `loop expr as x` for arbitrary user `Iterable<T, I>` & `Iterator<T>` types (including inside coroutines & with `Drop` on `break`). |

**Gate W2 (`Gate Z1` + `Gate Z2`):** `default-type-params.test.lts` + `transitive-interfaces-and-iterables.test.lts` + all Plan 5–7 suites pass across C11, Direct `.wasm`, and LiteVM.

---

### Wave 3 — Pure Scalars/SIMD, Zero-Magic Resumables & Pure Ops (`I1` → `I2.1 + Z3` → `I2.2–I2.3`)
*Eliminates `#intrinsic` from `float.lt`, `simd.lt`, `resumable.lt`, and `ops.lt`, AND deletes every resumable compiler magic shortcut in one cohesive pass.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 13 | `I1.1` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i11--move-float-formatting-hooks-to-libinternalformatlt) | Move `float64ToText` / `float32ToText` to `lib/internal/format.lt`; `#inline(always)` wrappers in `lib/type/float.lt` (`0` `#intrinsic`). |
| 14 | `I1.2–I1.3` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i12--implement-libtypesimdlt-over-libinternalprimitiveslt) | Implement all 32 `Simd` methods + `Index` `impl` as `#inline(always)` pure Lite over `lib/internal/primitives.lt` (`0` `#intrinsic`); verify WASM SIMD128 & `--dump-lmir`. |
| 15 | `I2.1` + `Z3.1` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i21--move-coro-primitive-to-libinternalcorolt) + [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z3--zero-magic-resumables-steps-z31z33-gate-z3) | Create `lib/internal/coro.lt` (`Coro #intrinsic`, `Coro.resume #intrinsic`, `impl Coro as Drop #intrinsic`) + `lib/type/step.lt`; upgrade `lib/type/resumable.lt` to pure-Lite `impl`s + real default-arg aliases (`Gen<Y, R = Unit>`, `Flow<T, R = Unit>`); delete `TY_TASK_WAIT` / `TY_HOST_IN` and hardcoded resumable shortcuts in `check.lt`. |
| 16 | `Z3.2–Z3.3` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z3--zero-magic-resumables-steps-z31z33-gate-z3) | Delete `ensureTaskWaitType`, `ensureCoroStepType`, and hardcoded `Coro.resume` synthesis/dispatch in `lower-coro.lt`, `check.lt`, and `lower-call.lt`. |
| 17 | `I2.2–I2.3` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i22--eliminate-intrinsic-from-libtypeopslt-via-libinternalopslt) | Eliminate all 16 `#intrinsic` scalar `impl`s from `lib/type/ops.lt` (pure-Lite `#inline(always)` over `primitives.lt` via `Z2.2`, with `lib/internal/ops.lt` only for any compiler-primitive op still needing direct LMIR lowering). |

**Gate W3 (`Gate I1` + `Gate I2` + `Gate Z3`):** `0` `#intrinsic` in `lib/type/{int,uint,bool,unit,float,simd,resumable,ops}.lt`; `0` `TY_TASK_WAIT`/`ensureTaskWaitType`/`ensureCoroStepType`; all 8 Plan 7 suites + 3 resumable contracts + SIMD/float/operator suites pass across C11, Direct `.wasm`, and LiteVM.

---

### Wave 4 — Declared Reflection Metadata, Post-Inline Function DCE & Pure-Lite Containers (`Z4 + I6.1` → `Z5.1` → `I3 + Z5.2–Z5.4`)
*Brings `#intrinsic` outside `lib/internal/` all the way to **`0`**, adds real layout reflection, eliminates collection fast paths, and strips inlined helpers cleanly in `opt.lt`.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 18 | `Z4.1–Z4.2` + `I6.1` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z4--declared-type--enum-reflection-metadata-steps-z41z42-gate-z4) + [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i61--coordinate-reflection-metadata-libinternalmetalt--libtypemetalt) | Declare `Type.bitSize`/`byteSize`/`byteAlign` & `Enum.name`/`value` (`#intrinsic`) strictly in `lib/internal/meta.lt`, re-export via `lib/type/meta.lt` + `lib/$preload.lt`, and compute layouts from resolved `TyDesc` in `check.lt`. |
| 19 | `Z5.1` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z5--post-inlining-lmir-function-dce-pure-lite-collection-generics--contextual-constructors-steps-z51z54-gate-z5) | Add post-inlining unreachable LMIR function DCE in `opt.lt` (`optimizeLmir`) before backend emission. |
| 20 | `I3.1–I3.4` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#stage-i3--libinternalcontainerslt--pure-distinct-wrapper-public-containers-steps-i31i34-gate-i3) | Create acyclic `lib/internal/containers.lt` (imports ONLY `./primitives`); migrate `lib/type/{string,array,slice,list,map,set,rc,soa}.lt` to `distinct` wrappers + `#inline(always)` methods & pure-Lite `impl`s -> **`0` `#intrinsic` outside `lib/internal/`!** |
| 21 | `Z5.2–Z5.4` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z5--post-inlining-lmir-function-dce-pure-lite-collection-generics--contextual-constructors-steps-z51z54-gate-z5) | Retire `lower-call.lt` fast paths for `Array.filled`, `List.zeroed`/`filled`/`map`; replace special-cased `.Some`/`.None` with normal enum lookup on `Option<T>`; declare fallible `.ok`/`.err` cleanly in `lib/type/error.lt`. |

**Gate W4 (`Gate Z4` + `Gate I3` + `Gate Z5`):** `git grep "#intrinsic" -- lib/ ':!lib/internal/**' ':!lib/tests/**' ':!lib/lite/compiler/**'` returns **`0`** matches; all layout, collection, string, slice, SoA, Rc, option, fallible, and showcase suites pass across C11, Direct `.wasm`, and LiteVM with DCE verified.

---

### Wave 5 — Zero-Exception Boundary Lock & Declaration-Keyed `#intrinsic` Identity (`I4` → `Z6 + I6.2`)
*Permanently locks the `lib/internal/*`-only `#intrinsic` boundary and replaces bare string-name layout matching with canonical declaration identity.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 22 | `I4.1` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i41--delete-istrustedintrinsicdeclpath--enforce-strict-libinternal-boundary-in-checklt) | Delete `isTrustedIntrinsicDeclPath` in `check.lt`; enforce strict zero-exception `isInternalModulePath` boundary on all `#intrinsic` & `#intrinsic #protected` declarations. |
| 23 | `I4.2–I4.3` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i42--explicit-intrinsic-symbol-registry-validation-checklt--validatelt) | Add explicit `isKnownIntrinsicDecl` registry validation; update `lifecycle-defer.test.lts` & add `intrinsic-boundary.test.lts`. |
| 24 | `Z6.1–Z6.2` + `I6.2` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z6--declaration-keyed-intrinsic-layout-identity--strict-empty-preload-enforcement-steps-z61z62-gate-z6) + [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i62--coordinate-declaration-keyed-intrinsic-identity-z61--pure-lite-container-upgrade-path) | Key intrinsic primitive/container layout resolution in `check.lt` and `lower-types.lt` strictly by canonical `lib/internal/*` declaration identity; run strict empty-`$preload` isolation suite across every stdlib type. |

**Gate W5 (`Gate I4` + `Gate Z6` + `Gate I6`):** `intrinsic-boundary.test.lts`, `lifecycle-defer.test.lts`, and strict empty-`$preload` isolation suite pass across all 3 backends; compiler self-checks cleanly with zero carve-outs.

---

### Wave 6 — Declarative `#extern("lite_host", "...")` Host Bridges & Tooling Clarity (`Z7` → `I5`)
*Unifies OS/host FFI under `#extern("lite_host", ...)` across all 3 backends and surfaces the clean 3-way origin model in `docgen`, Site, and `lite-lsp`.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 25 | `Z7.1–Z7.3` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z7--declarative-externlite_host--for-core-host-bridges-steps-z71z73-gate-z7) | Unify `#extern("lite_host", "sym")` lowering across C11, Direct `.wasm`, and LiteVM; migrate `lib/core/{io,file,process,time,crypto,math,random,sys}.lt` to declarative `#extern` + thin pure-Lite wrappers; delete ~200 lines of hardcoded name dispatch in `lower-call.lt:1186-1350`. |
| 26 | `I5.1–I5.3` | [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#stage-i5--docgen-site--lsp-clarity-intrinsic-vs-intrinsic-protected-vs-extern-steps-i51i53-gate-i5) | Replace collapsed `isHost` in `lib/lite/docgen.lt` with `DeclOriginKind` (`PureLite` / `Intrinsic` / `IntrinsicProtected` / `Extern`) + site badges; hide `internal/*` & `Raw*` from user LSP completions and enrich `#intrinsic #protected` hover docs. |

**Gate W6 (`Gate Z7` + `Gate I5`):** All `core/*` suites, `compiler-wasm.test.lts`, `lsp*.test.lts`, `site/build.test.ts`, and `./bin/lite docs --check` pass; zero hardcoded `core/*` host-name tables remain in `lower-call.lt`.

---

### Wave 7 — Permanent Audit Guards, Living Docs & 3-Gen Bootstrap Seed Promotion (`Z8 + I7`)
*Locks both plans' invariants permanently in tests, updates all living documentation, and promotes verified 3-generation self-hosting seeds in one dedicated commit.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 27 | `Z8.1` + `I7.1` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z8--cleanliness-audit-guard-living-docs--3-gen-bootstrap-seed-promotion-steps-z81z83-gate-z8) + [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i71--permanent-repo-wide-intrinsic-audit-test) | Add permanent repo-wide audit guards (`zero-magic-audit.test.lts` + `intrinsic-audit.test.lts`) preventing any regression of `#intrinsic` leaks, circular `lib/internal/` imports, synthetic resumable types, or hardcoded host/interface tables. |
| 28 | `Z8.2` + `I7.2` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z8--cleanliness-audit-guard-living-docs--3-gen-bootstrap-seed-promotion-steps-z81z83-gate-z8) + [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i72--living-documentation-sync) | Sync all living docs (`lite-check.md`, `packages-and-preload.md`, `composition-and-interfaces.md`, `decisions-and-open-questions.md`, `implementation-status.md`, `memory-and-performance.md`, `lib/README.md`, `docs/compiler/README.md`) with strictly `lite://` links. |
| 29 | `Z8.3` + `I7.3` | [Plan 8](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md#stage-z8--cleanliness-audit-guard-living-docs--3-gen-bootstrap-seed-promotion-steps-z81z83-gate-z8) + [Plan 9](lite://repo/docs/plans/internal-only-intrinsics-plan.md#step-i73--dedicated-atomic-3-gen-bootstrap-seed-promotion) | Dedicated atomic `./bin/lite bootstrap promote` (3-gen C11, Direct `.wasm`, cross-bootstrap convergence) + full verification (`host.test.ts`, `contracts.test.ts`, `grammar.test.ts`, `site/build.test.ts`, all Plan 5–9 suites). |

**Final Gate W7 (`Gate Z8` + `Gate I7`):** 3-generation fixed point converged, all audit guards & cross-plan suites 100% green, zero raw relative doc links, clean working tree.

---

## Cross-Linked Plan Index

- **Master Interleaved Schedule (this file):** [`zero-magic-and-internal-intrinsics-roadmap.md`](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md) (`Waves 1–7`)
- **Plan 8 — Detailed `Z0–Z8` Specification:** [`zero-magic-stdlib-and-interfaces-plan.md`](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md)
- **Plan 9 — Detailed `I0–I7` Specification & 234-Decl Audit:** [`internal-only-intrinsics-plan.md`](lite://repo/docs/plans/internal-only-intrinsics-plan.md)
- **Compiler Plans Registry:** [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md)
