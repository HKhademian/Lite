# Lite Zero-Magic Stdlib, Transitive Interfaces & Declarative `#extern` Cleanup Plan

Status: **Planned (`Plan 8`, `Stages Z0–Z7`, `Steps Z0.1–Z7.3`, `Gates Z0–Z7`)**. This document defines the incremental, step-by-step plan to eliminate every remaining hardcoded type, alias, interface-chain, collection fast-path, and host-call magic table from the v2 compiler—ensuring that every language feature rests strictly on **pure-Lite declarations in `lib/type/` & `lib/core/`**, **nominal interfaces**, a **minimal `#intrinsic` core**, and **declarative `#extern("lite_host", "...")` bindings**.

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 5. **Completed:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — `Stages V0–V5`.
> 6. **Completed:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — `Stages M0–M5`.
> 7. **Completed (`C0–C5`; `C6–C7` deferred):** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — `Stages C0–C5`.
> 8. **Planned Next — Zero-Magic Stdlib & Interfaces Track (this plan):** [`zero-magic-stdlib-and-interfaces-plan.md`](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md) — **`Stages Z0–Z7`**, **`Steps Z0.1–Z7.3`**, **`Gates Z0–Z7`** (`Z` = *Zero-Magic*).

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and [atomic commits](lite://repo/.agents/rules/atomic-commits.md). Execute **one small stage at a time**, verifying all 3 v2 backends (**C11** `-std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), docs checks, and bootstrap convergence at each gate—**never in a single sweep**.

---

## Core Architectural Invariants

1. **Zero Bypass of `$preload.lt`:** An empty `$preload.lt` removes *every* bare stdlib type (`Int`, `List`, `Option`, `Coro`, `Gen`, `Task`, `Flow`, `Step`, `TaskWait`, `HostIn`, `Resumable`, `Awaitable`, `Yieldable`) until explicitly imported. No compiler fast-path may resolve a stdlib name that is not in scope.
2. **Real Pure-Lite Aliases & Types:** `Gen`, `Task`, `Flow`, `FlowStep`, `Step`, `TaskWait`, `HostIn`, `Int32`, `Option`, etc. expand through their real AST declarations in [`lib/type/`](lite://repo/lib/type)—never parallel synthetic compiler types (`TY_TASK_WAIT`, `ensureTaskWaitType`, `ensureCoroStepType`).
3. **Transitive Nominal Interfaces:** Sub-interface relationships (`SignedInt64 -> SignedInteger -> Integer -> Number -> Scalar`) and behavioral contracts (`Drop`, `Copy`, `Iterable`/`Iterator`, `Resumable`/`Awaitable`/`Yieldable`, `Index`/`Plus`) resolve by walking declared `impl` graphs rather than hardcoded compiler name lists.
4. **Declared Reflection & Meta Properties:** Compiler-provided type/enum metadata (`Type.bitSize`, `Type.byteSize`, `Type.byteAlign`, `Enum.name`, `Enum.value`) has explicit `#intrinsic` declarations in `lib/type/` rather than ad-hoc identifier checks.
5. **Pure-Lite Generic Stdlib Bodies Over Inline Magic:** Operations like `Array.filled`, `List.zeroed`, `List.filled`, and `List.map` compile directly from their pure-Lite bodies in [`lib/type/array.lt`](lite://repo/lib/type/array.lt) and [`lib/type/list.lt`](lite://repo/lib/type/list.lt) (using `#inline` where beneficial) rather than bespoke lowering branches in `lower-call.lt`.
6. **Declarative `#extern` for OS/Host Bridges:** Host/OS functions in `lib/core/{io,file,process,time,crypto,math,random,sys}.lt` declare their host ABI explicitly via `#extern("lite_host", "...")`, eliminating hardcoded per-function name matching in `lower-call.lt`.

---

## Staged Execution Plan (`Stages Z0–Z7`)

### Stage Z0 — Audit, Baseline & Explicit Resumable Imports (`Steps Z0.1–Z0.2`, `Gate Z0`)
- **`Z0.1` — Baseline & Empty-`$preload` Guard Harness:** Add a focused test verifying that under an empty `$preload.lt`, unqualified `Gen`/`Task`/`Flow`/`Step`/`TaskWait`/`HostIn`/`Coro` fail unless imported from `type/resumable`.
- **`Z0.2` — Explicit Imports in Checkout-Internal Tests & Contracts:** Add explicit `{ Coro, Gen, Task, Flow, Step, TaskWait, HostIn, Resumable, Awaitable, Yieldable } := import "type/resumable";` (as needed) to checkout-internal empty-`$preload` files under `language/verifications/features/control/resumables/` and `lib/tests/`.
- **`Gate Z0`:** All existing Plan 5–7 suites + contracts + docs pass with zero behavioral change.

### Stage Z1 — Zero-Magic Resumables (`Steps Z1.1–Z1.3`, `Gate Z1`)
- **`Z1.1` — Real Alias Expansion & Default Type Args in `check.lt`:**
  - Support default type parameters on generic `alias` declarations (`pub Gen := alias<Y: Type, R: Type = Unit> Coro<Y, Unit, R>;`, `pub Flow := alias<T: Type, R: Type = Unit> Coro<FlowStep<T>, HostIn, R>;`) in [`lib/type/resumable.lt`](lite://repo/lib/type/resumable.lt) and [`check.lt`](lite://repo/lib/lite/compiler/check.lt).
  - Delete `TY_TASK_WAIT`, `TY_HOST_IN`, and hardcoded `baseName == "Gen" | "Task" | "Flow" | "Step"` / `nm == "TaskWait" | "HostIn"` branches from `check.lt`; resolve `task { ... }` default yield/input from `type/resumable`'s declared `TaskWait` & `HostIn`.
- **`Z1.2` — Delete Synthetic `ensureTaskWaitType` & `ensureCoroStepType` in `lower-coro.lt`:**
  - Resolve resumable return types in [`lower-coro.lt`](lite://repo/lib/lite/compiler/lower-coro.lt) by expanding aliases to the single `#intrinsic` `Coro<Y, In, R>` declaration.
  - Lower `Step<Y, R>` and `TaskWait` directly from `lib/type/resumable.lt`'s real record/enum declarations instead of synthesizing parallel `CoroStep$*` / `TaskWait` LMIR structs.
- **`Z1.3` — Delete Hardcoded `Coro.resume` Dispatch:**
  - Remove hardcoded `rTd.kind == .Coro and e.text == "resume"` typing in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) and the special-case `calleeNode.text == "resume"` branch in [`lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt); dispatch `.resume` uniformly through `Coro<Y, In, R>.resume` / `Resumable<Y, In, R>.resume` (keeping 0-arg `.resume()` sugar only when `In == Unit` via normal default/unit-arg resolution).
- **`Gate Z1`:** All 8 Plan 7 suites + 3 resumable verification contracts pass across C11 (`-O3 -Werror`), Direct `.wasm`, and LiteVM; `check.lt` & `lower-coro.lt` contain zero `TY_TASK_WAIT` / `ensureTaskWaitType` / `ensureCoroStepType` magic.

### Stage Z2 — Transitive Interface Graph & User `Iterable`/`Iterator` Loops (`Steps Z2.1–Z2.3`, `Gate Z2`)
- **`Z2.1` — Transitive `impl` Graph Resolution in `check.lt`:**
  - Replace the hardcoded super-interface chains in `typeImplementsInterface` ([`check.lt`](lite://repo/lib/lite/compiler/check.lt)) with a bounded transitive graph walk over declared `impl A as B` edges (`sess.implEdges`), reading the real `impl` declarations in `lib/type/{int,uint,float,bool,string,unit,ops,resumable}.lt`.
- **`Z2.2` — Interface-Dispatched `loop expr as x` for `Iterable<T, I>` & `Iterator<T>`:**
  - In `check.lt`, `lower-expr.lt`, and `lower-coro.lt`, dispatch `loop expr as x` for any user type implementing `Iterable<T, I>` (calling `T$Iterable.iter(seq)` -> polling `I$Iterator.next(mut it)` until `.None`) or `Iterator<T>` directly (polling `T$Iterator.next(mut it)` until `.None`), with deterministic `Drop` cleanup on `break`/exit.
- **`Z2.3` — 3-Backend Verification Suite:**
  - Add `lib/tests/compiler/codegen/transitive-interfaces-and-iterables.test.lts` testing multi-hop transitive interface constraints and custom `Iterable`/`Iterator` records (including inside coroutines and with `Drop` on early `break`) across C11, Direct `.wasm`, and LiteVM.
- **`Gate Z2`:** New suite + all existing interface/loop/resumable suites pass across all 3 backends.

### Stage Z3 — Declared `Type` & `Enum` Reflection Metadata (`Steps Z3.1–Z3.2`, `Gate Z3`)
- **`Z3.1` — Pure-Lite Metadata Declarations (`lib/type/meta.lt`):**
  - Add `lib/type/meta.lt` (exported by `lib/$preload.lt`) declaring `Type.bitSize`, `Type.byteSize`, `Type.byteAlign` (`#intrinsic` comptime properties) and `Enum.name` / `Enum.value` (`#intrinsic` properties).
- **`Z3.2` — Layout-Driven Property Evaluation in `check.lt`:**
  - Replace the hardcoded scalar-name size table in `check.lt` (`Int8`/`Int16`/`Int32`/...) and ad-hoc `e.text == "name"` checks with resolution against the `lib/type/meta.lt` declarations and actual computed `TyDesc` / `IntegerBits<BITS>` / `FloatBits<BITS>` / record layouts.
- **`Gate Z3`:** All layout/comptime/enum/SIMD tests pass across C11, Direct `.wasm`, and LiteVM.

### Stage Z4 — Pure-Lite Collection Generics & Contextual Variant Resolution (`Steps Z4.1–Z4.3`, `Gate Z4`)
- **`Z4.1` — Retire `Array.filled`, `List.zeroed`, `List.filled`, `List.map` Lowering Fast Paths:**
  - Remove the special-case inline branches in `lower-call.lt` so calls compile directly through the pure-Lite generic bodies already in [`lib/type/array.lt`](lite://repo/lib/type/array.lt) and [`lib/type/list.lt`](lite://repo/lib/type/list.lt) (using `#inline` where helpful for zero-overhead codegen).
- **`Z4.2` — Remove Special-Cased `.Some`/`.None` Constructors:**
  - Resolve `.Some(x)` and `.None` via ordinary contextual enum variant lookup against `Option<T>` declared in [`lib/type/option.lt`](lite://repo/lib/type/option.lt).
- **`Z4.3` — Declare Fallible `.ok`/`.err` Contract in `lib/type/error.lt`:**
  - Ground `.ok(v)` / `.err(e)` contextual fallible constructors on an explicit declaration in `lib/type/error.lt` instead of raw `calleeNode.text == "ok" | "err"` checks.
- **`Gate Z4`:** All collection, option, fallible, and site showcase tests pass across C11, Direct `.wasm`, and LiteVM.

### Stage Z5 — Declaration-Driven `#intrinsic` Layout Resolution (`Steps Z5.1–Z5.2`, `Gate Z5`)
- **`Z5.1` — Tag `#intrinsic("...")` Identity on Core Primitives & Containers:**
  - Replace bare string-name matching (`baseNm == "List" | "Map" | "Set" | "Option" | "Slice" | "Rc" | "Simd" | "SoA"` and scalar names) in `check.lt` and `lower-types.lt` with resolved declaration identity (module + `#intrinsic` marker).
- **`Z5.2` — Strict Empty-`$preload` Isolation Audit:**
  - Verify that removing or overriding any type in a package `$preload.lt` (including `Int`, `List`, `Option`, `Coro`, `Gen`, `Task`, `Flow`) takes full effect with zero ghost compiler resolution.
- **`Gate Z5`:** Empty-`$preload` isolation suite + all compiler/stdlib suites pass across all 3 backends.

### Stage Z6 — Declarative `#extern("lite_host", "...")` for `core/*` Host Bridges (`Steps Z6.1–Z6.3`, `Gate Z6`)
- **`Z6.1` — Unified `#extern("lite_host", "...")` Lowering Across All 3 Backends:**
  - Ensure `lower.lt` / `lower-call.lt` lower any `fn ... #extern("lite_host", "sym")` declaration directly to its typed host call (`HostCall` / `ExternCall`) using the declared Lite parameter & return types, with consistent ABI across `emit-c.lt`, `emit-wasm.lt`, and `lvm.lt`.
- **`Z6.2` — Migrate `lib/core/{io,file,process,time,crypto,math,random,sys}.lt`:**
  - Declare low-level host operations with `#extern("lite_host", "...")` (keeping ergonomic pure-Lite wrappers in each module) and delete the ~200 lines of hardcoded `if calleeNode.text == "cwd" | "envGet" | "run" | ...` dispatch in `lower-call.lt`.
- **`Z6.3` — 3-Backend + `compiler.wasm` Verification:**
  - Verify all `core/*` modules across C11, Direct `.wasm`, LiteVM, and `compiler-wasm.test.lts`.
- **`Gate Z6`:** Zero hardcoded `core/*` function-name tables remain in `lower-call.lt`; all host & WASM tests pass.

### Stage Z7 — Cleanliness Guard, Docs & 3-Gen Bootstrap Seed Promotion (`Steps Z7.1–Z7.3`, `Gate Z7`)
- **`Z7.1` — Regression Cleanliness Audit Test:** Add a lightweight test checking `check.lt`, `lower-coro.lt`, and `lower-call.lt` so retired magic shortcuts cannot creep back in.
- **`Z7.2` — Documentation Updates:** Update [`docs/packages-and-preload.md`](lite://doc/packages-and-preload), [`docs/implementation-status.md`](lite://doc/implementation-status), and [`docs/compiler/README.md`](lite://doc/compiler/README) (strictly `lite://` links).
- **`Z7.3` — Dedicated Atomic 3-Gen Bootstrap Promotion:** Run `./bin/lite bootstrap promote`, commit seeds in their own commit, and verify `host.test.ts`, `contracts.test.ts`, `site/build.test.ts`, `grammar.test.ts`, and all Plan 5–8 suites.
- **`Gate Z7`:** Full 3-gen fixed point (C11, Direct `.wasm`, cross-bootstrap) and all verification suites green.

---

## Verification Matrix

| Stage | Primary Target Files | Verification Gate |
|---|---|---|
| `Z0` | `language/verifications/features/control/resumables/*`, `lib/tests/*` | Empty-`$preload` guard + existing Plan 7 suites |
| `Z1` | `lib/type/resumable.lt`, `check.lt`, `lower-coro.lt`, `lower-call.lt` | 8 Plan 7 suites + 3 resumable contracts (C11/WASM/LVM) |
| `Z2` | `check.lt`, `lower-expr.lt`, `lower-coro.lt`, `lib/type/iterable.lt` | Transitive interface + custom `Iterable`/`Iterator` 3-backend suite |
| `Z3` | `lib/type/meta.lt`, `lib/$preload.lt`, `check.lt` | Layout, comptime, enum, and SIMD suites (C11/WASM/LVM) |
| `Z4` | `lower-call.lt`, `check.lt`, `lib/type/{array,list,option,error}.lt` | Collection, option, fallible, and showcase suites (C11/WASM/LVM) |
| `Z5` | `check.lt`, `lower-types.lt`, `lib/type/*.lt` | Empty-`$preload` isolation audit across all core types |
| `Z6` | `lower.lt`, `lower-call.lt`, `lib/core/{io,file,process,time,crypto,math,random,sys}.lt` | All `core/*` suites + `compiler-wasm.test.lts` + `host.test.ts` |
| `Z7` | Cleanliness audit test, docs, `bootstrap/*` | `./bin/lite bootstrap promote` + full cross-plan verification |
