# Lite State Machines, Stackless Resumables, Streams & Cooperative Concurrency Plan

Status: **Completed (`Stages C0–C5` shipped & verified across C11, Direct `.wasm`, and LiteVM; `Stages C6–C7` explicitly deferred future horizons)**. This document specifies the complete staged plan (**`Stages C0–C7`**, **`Steps C0.1–C7.3`**, **`Gates C0–C7`**) for delivering explicit finite state machines (FSMs), stackless resumable coroutines (unifying generators, two-way coroutines, cold `Flow`s, and cooperative `Task`s), bidirectional Host ↔ Lite suspension, structured `Drop`-based cancellation, and a future-proof path to multi-core parallelism—with **zero backend emitter complexity** and **zero JS-style function-coloring cancer**.

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 1. **Completed & Retired:** `wasm-mir-plan` — `Steps 0–5` (living docs in [`litemir-and-litecode.md`](lite://doc/litemir-and-litecode)).
> 2. **Completed & Retired:** `lmir-hardening-and-quality-plan` — `Stages 0–4`, `Steps 0.1–4.2`, `Gates 0–4`.
> 3. **Completed & Retired:** `freestanding-runtime-plan` — `Stages R0–R4`, `Steps R0.1–R4.2`, `Gates R0–R4` (living docs in [`portable-vm-and-embedding.md`](lite://doc/portable-vm-and-embedding)).
> 4. **Completed & Retired:** `workspace-and-tooling-plan` — `Stages W1–W5`, `Steps W1.1–W5.2`, `Gates W1–W5`.
> 5. **Completed:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — `Stages V0–V5`, `Steps V0.1–V5.2`, `Gates V0–V5` (`V` = *Legacy Cleanup, VM, Visual Inspector & DX*).
> 6. **Completed:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — `Stages M0–M5`, `Steps M0.1–M5.2`, `Gates M0–M5` (`M` = *Modules*).
> 7. **Completed (`Stages C0–C5`; `Stages C6–C7` deferred) — Control, Resumables & Concurrency Track (this plan):** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — **`Stages C0–C5`** shipped & verified (**`Stages C6–C7`** deferred future horizons).
>
> **Independent Fast-Start (`Stage C1`) & Cross-Track Synergy (`V0–V5` -> `M0–M5` -> `C0–C5`):**
> - `Stage C1` (Layer 0 pure-Lite FSM, `Step<Y, R>`, `CancelScope`/`CancelToken`, `State<T>`, `Channel<T>`, `Semaphore`, `Mutex<T>`, `Atomic<T>`) requires **zero compiler syntax or IR changes** and can be developed and verified immediately on today's shipped compiler.
> - Running [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) (`V0–V5`) first retires all v1 legacy bindings (`#host`, `builtin/`, `$getIndex`/`$drop`, dead `"ts"` branches — directly giving `C1.0`'s 3-backend `Drop` audit and `C2.3`'s move-only frames a clean `#intrinsic #protected` lifecycle baseline), adds 3-mode `#inline` / `#inline(always)` (`Step V0.4`, powering `C2.4`/`C3.1`'s transparent HOFs), eliminates relative `../../tools/` test imports (`Step V0.5`), retires the legacy `compiler/` folder (`Step V0.6`), and equips `C1–C5` with `liblitevm` Submit/Park host-callback embedding (`Stage V2`), live `LiteMIR` / `LiteVM` browser inspection (`Stage V3`, inspecting synthesized coroutine frames, flat `br_table` loops, and `[no-suspend]` elision), and upgraded persistent `lite-lsp` + `maxHeavy` test pooling (`Stage V4`).
> - Running [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) (`M0–M5`) before `C2–C5` ensures inline/parameterized modules erase to flat LiteMIR cleanly ahead of `lower-coro.lt` (`Stage C3.2`).
> - `Stages C2–C5` lower resumables purely in `LiteCheck` + `LiteMIR` with **zero changes to `emit-c.lt`, `emit-wasm.lt`, or `lvm.lt`**. `Stages C6` (declarative `machine` syntax sugar) and `C7` (multi-core parallelism & memory ordering) are explicitly deferred future horizons designed to plug in without breaking V1 contracts.

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and the [explicit-consent rule](lite://repo/research/investigations/README.md#explicit-consent-for-language-changes). Every syntax addition in `Stages C2+` requires explicit owner approval before compiler implementation.

---

## 1. Architectural Vision & Core Invariants

Lite needs lightweight, composable abstractions for **event-driven systems**, **lazy generators/streams**, **host-driven loops (games/UI/WASM)**, and **concurrent I/O (e.g., 10+ overlapping `fetch` calls on 1 thread)** without adopting a tracing GC, heap-allocated eager `Promise`s, Asyncify bloat, or a 6-keyword concurrency split (`async` / `await` / `function*` / `async*` / `yield` / `for await`).

### The Unified Stack

```mermaid
flowchart TB
    T1["Tier 1 — Explicit State Machines (Stage C1, pure Lite today)<br/>Named States + Extended Ctx + Events + Pure Effects + Entry/Exit + Driver"]
    T2["Tier 2 — Implicit State Machines / Resumables (Stages C2–C3, LiteMIR pass)<br/>One primitive Coro&lt;Y, In, R&gt; → Gen&lt;Y, R&gt; + Task&lt;R&gt; + Cold Flow&lt;T&gt;<br/>Stack-stored Record frame + structured resume + Drop unrolling + [no-suspend]"]
    T3["Tier 3 — Reactive Streams, Sync Primitives & Host Bridges (Stages C1 & C4)<br/>Hot Channel&lt;T&gt; / State&lt;T&gt; · CancelScope · Semaphore/Mutex/Atomic · join/race<br/>Bidirectional JS/WASM/C11/LiteVM Host ↔ Lite Step Trampoline"]
    F1["Future A (Stage C6): Declarative machine { ... } Sugar + Diagram/Codegen"]
    F2["Future B (Stage C7): Multi-Core ThreadPool Executor + Sendable + Arc/RwLock + splitAt Parallelism"]

    T1 --> T2
    T2 --> T3
    T1 -.-> F1
    T3 -.-> F2
```

### Nine Non-Negotiable Design Rules

1. **One Core Resumable Protocol (`Step<Y, R>` & `Coro<Y, In, R>`):**
   - `Step<Y, R> := enum { Yielded(Y); Done(R); };` stays minimal.
   - **Failure is NOT baked into `Step`:** compose orthogonally with Lite's existing `T ! E` (`Step<Wait, T> ! E` for fallible tasks, `Step<T ! E, Unit>` for streams with per-item errors, `Step<T, Unit>` for infallible generators with zero dead branches).
   - **Restart / Retry is NOT baked into `Step`:** keep the reusable **recipe/factory** separate from the **live running instance** (mirroring [`Iterable` vs `Iterator`](lite://repo/lib/type/iterable.lt)). Retrying drops the failed frame (running `Drop` cleanup) and re-instantiates the factory; explicit in-place retry/reset belongs in Tier 1 FSM transitions.
   - **Generators support arbitrary final return values `R`:** `Gen<Y, R = Unit>` is `Coro<Y, Unit, R>`. When `R == Unit`, `Step<Y, Unit>` is isomorphic to `Option<Y>` and auto-conforms to `Iterator<Y>`. When `R != Unit` (e.g., `Gen<Token, Stats ! ParseErr>`), `R` is returned via `.Done(r)` or `loop ... then { .result }`.
2. **Yielding Ordinary Domain Enum Tags + Submit/Park Multiplexing (Outsourced Scheduling):**
   - The compiler **never** hardcodes `Wait`, `Promise`, `Timer`, or `IoWait`. It only lowers `yield expr` into `Step<Y, R>.Yielded(expr)`.
   - Domain libraries define `Y` as plain Lite enums (`GameWait`, `IoWait`, `StreamStep<T>`, `ParseNeed`). Schedulers and host loops are ordinary `match` loops over `Y`—passed explicitly via `context(...)` or a runner (0 bytes of hidden global runtime when unused).
   - **Submit vs. Park multiplexing:** To allow concurrent fan-out (`join(10 fetches)` and `race(fetch, sleep)`) on 1 thread, host I/O cleanly separates **non-blocking Submit commands** (e.g., `hostStartFetch(reqId, url)`, `hostStartTimer(reqId, ms)`—registering ops without suspending Lite) from **Park suspension** (`yield .Pending`—handing control back to JS `Promise.race` or C11 `poll`/`kqueue` until *any* pending `reqId` completes).
   - **Union-based yield composition:** Leveraging Lite's normalized unions (`A | B`), `Task<R>` = `Coro<Wait, HostIn, R>` and `Flow<T, R>` = `Coro<Item<T> | Wait, HostIn, R>`, so delegating `fetch().await` inside a `Flow<T>` widens `Wait` into `Item<T> | Wait` automatically with no special lifting syntax.
3. **Lifecycle Strictly via the `Drop` Interface (Zero `$drop` Magic):**
   - Every lowered coroutine or state-machine frame conforms strictly to [`Drop`](lite://repo/lib/type/ops.lt) (`impl Frame as Drop { drop := fn(self: mut Self): Unit { ... }; }`).
   - Dropping a suspended frame (from `break`, early `return`, `!` propagation, `race` cancellation, or `CancelScope.cancel()`) sets `$state = 0`, drops any active nested child frame **first** (inner-to-outer stack unrolling), and executes active `finally` cleanups and initialized local `Drop`s using LiteMIR's existing 1-byte `$alive_*` guards.
4. **Move-Only Stack-Stored Value Frames, Unboxed vs. Erased Tasks & Zero `Pin`:**
   - Frames are plain, fixed-size value `Record`s stored on the caller's stack, in `[T; N]`, or in a `SlotPool` by default (zero heap allocation).
   - **Move-only (non-`Copy`) ownership:** Live `Coro`/`Gen`/`Task`/`Flow` frames are strictly **move-only** so a suspended frame owning a `FetchOp`, `Permit`, or `File` can never be accidentally copied and double-dropped/double-cancelled. Only the *factory* (`fn(): Gen<T>`) is copyable/reusable.
   - **Concrete unboxed vs. explicit erased handles:** Fixed-arity `join(a, b, c)`, `race(a, b)`, and homogeneous `List<Frame$fetch>` stay 100% unboxed; heterogeneous queues (`List<dyn Task<R>>`, `SingleThreadExecutor` queues, recursive coroutines) opt into explicit heap/pool erasure (`BoxedTask<R>` / `dyn Resumable`).
   - Non-recursive nested delegations (`.await` / `.yieldAll`) embed child frames **inline** inside the parent frame, union-overlapping sequential sub-calls so `sizeof(Parent) ≈ live_locals + max(sizeof(Child_i))`.
   - **Safe `task { ... }` / `gen { ... }` captures without raw stack refs:** Shared coordination primitives (`State`, `Channel`, `Broadcast`, `Semaphore`, `Mutex`, `CancelScope`) are lightweight **handle values** (internally backed by `Rc`/pool storage), so capturing them **by value** into `task { ... }` is safe without needing deferred mutable-reference closure captures.
   - **No `Pin`:** `LiteCheck` statically rejects non-escaping `Slice<T>` or local `mut`/`var` views remaining live across a `yield`/delegation point. Because Lite containers are value-semantic handles, every frame is unconditionally movable by value.
5. **Universal Zero-Initialization Invariant:**
   - Reserve `$state = 0` for **Exhausted / Done**; freshly constructed frames initialize `$state = 1` (Ready). All-zero storage is always valid, safe to `.resume()` (returns zero/done) and safe to `Drop` (no-op).
6. **Zero Backend Emitter Complexity:**
   - Monomorphization, borrow-across-yield checking, transparent HOF expansion, and state-machine lowering complete **before** backend emission.
   - The LiteMIR pass emits only existing structured LiteMIR (`Record`, `Enum`, `Loop`, `If`, `Return`, `Drop` conformance)—**`emit-c.lt`, `emit-wasm.lt`, and `lvm.lt` require 0 lines of coroutine/state-machine support.**
7. **Anti-Coloring Architecture (No JS-Style Coloring Cancer):**
   - **Pure/sync functions stay 100% plain `fn`**, zero frame overhead.
   - **Fixed-point `[no-suspend]` pass** in [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt) (exact mirror of `propagateNoPanicFixedPoint`): any specialized/monomorphic call path with no reachable `yield` strips the state machine completely (0% overhead).
   - **Color-polymorphic transparent/inline HOFs** (`forEach`, `map`, `withResource`, `retry`) expand *before* state-machine lowering, eliminating sync-vs-async stdlib duplication.
   - **Local containment mirrors `T ! E` and `mut`:** consuming a sync `Gen<T>` via `loop`, driving an FSM, or running a `Task`/`Flow` locally via `runSync` (on C11/LiteVM) **discharges suspension right there**—parent callers stay ordinary sync `fn` with zero upward cascade.
   - **Explicit outward propagation only when physically required:** if a function genuinely must pause and unwind back to an outer non-blocking host loop (e.g., JS `requestAnimationFrame` or browser `fetch`), its signature exposes `Task<R>` / `Coro<...>` explicitly—informative like `!` and `mut`, never silently breaking `dyn Interface` / function-pointer ABIs (avoiding Zig 0.10's implicit-coloring trap).
8. **Minimal, Uniquely Lite Surface Sugar:**
   - **Return type is the single source of truth** (matching `T ! E`): `fn(...): Gen<Y, R>`, `fn(...): Task<R>`, `fn(...): Flow<T, R>`, `fn(...): Coro<Y, In, R>`.
   - **Block sugar aligns with `do { ... }`:** `gen { ... }` and `task { ... }` (note: **`task`**, not `async`—more concrete and immediately understandable; optional future `gen fn` / `task fn` prefixes desugar straight to the same return types).
   - **Lazy creation + postfix delegation ("await now vs. later"):** calling `t := fetch(url)` is pure and creates a lazy `Task` value without starting it; `.await` and `.yieldAll` trigger delegation and chain cleanly left-to-right with `.` and `!` (`fetch(url).await!.json().await!`). Prefix `await` or a unified sigil (`~`) remains an explicitly open future decision.
   - **Unified `loop` consumption:** `loop gen as x { ... } then { .result }` and `loop flow as x { ... }` (zero `for await` keyword).
   - **Overloaded pure combinators:** `join(a, b, c)` (fixed-arity tuple, stack-allocated) + `join(tasks)` (dynamic `List`, runs N tasks concurrently on 1 thread), `race(a, b)` (auto-`Drop` cancels loser), `sleep(...)`.
   - **Scoped `do` guard header candidate:** `do _ := sem.acquire().await { ... }` (tracked alongside [`docs/deferred-cleanup-and-resources.md`](lite://repo/docs/deferred-cleanup-and-resources.md)).
9. **Single-Thread First (All 3 Backends), Multi-Core Ready (Stage 2):**
   - Stage 1 runs cooperatively on 1 thread across **C11, Direct `.wasm`, and LiteVM**—zero hardware data races, zero atomic tax.
   - `Semaphore`, `Mutex<T>`, `Atomic<T>`, and `State<T>.transact` are **genuinely useful today** on a single-threaded event loop (rate-limiting N fetches, guarding critical sections across `.await`, atomic state batches) and keep the exact API needed to upgrade seamlessly to OS threads + `<stdatomic.h>` in `Stage C7`.

### Locked V1 Verification Matrix (`Gate C0`)

| Area | Stage | Concrete Verification Suites | Required Backends |
|---|---|---|---|
| **3-Backend `Drop` Audit** | `C1.0` | `lib/tests/core-drop-audit.test.lts` (scope exit, early `return`, `break`/`continue`, `!`, nested fields & enum payloads) | `C11`, Direct `.wasm`, `LiteVM` |
| **Layer 0 FSM & Waker** | `C1.1–C1.2` | `lib/tests/core-machine.test.lts` (`Next`/`Stay`, `onExit`/`onEnter`, guard `!`, FIFO re-entrancy, `Drop` exit, traces) | `C11`, Direct `.wasm`, `LiteVM` |
| **Layer 0 Streams, Cancel & Sync** | `C1.3–C1.4` | `lib/tests/core-streams-sync.test.lts` (`CancelScope` cascade + `Drop`, `State<T>`, `Channel<T>` policies, `Semaphore`, `Mutex`, `Atomic`, `SingleThreadExecutor`) | `C11`, Direct `.wasm`, `LiteVM` |
| **Frontend Syntax & Safety** | `C2.1–C2.4` | `lib/tests/compiler/codegen/resumable-frontend.test.lts` (`yield`, `.await`, `.yieldAll`, `gen`/`task` blocks, `do` guard, borrow-across-yield & `Drop`/`finally` rejections, `#inline(always)` HOFs) | `LiteCheck` + `LiteParser` |
| **LiteMIR Coro Lowering & `[no-suspend]`** | `C3.1–C3.5` | `lib/tests/compiler/codegen/resumables.test.lts` (0/1/loop/branch yields, `R == Unit` & `R != Unit`, two-way `In`, zero-init, inline nested frames, ANF order + cancel `Drop`, `RecoverBlock`, `[no-suspend]` elision, 0 emitter edits) | `C11`, Direct `.wasm`, `LiteVM` |
| **Combinators, `Flow` & Host Bridges** | `C4.1–C4.4` | `lib/tests/core-concurrency.test.lts` (10 overlapping fetches via `join`, `race` union + loser `Drop`, `Semaphore(4)` throttling, `Flow.take(n)` cancellation, virtual-clock LiteVM + C11 + JS/WASM bridges) | `C11`, Direct `.wasm`, `LiteVM` |
| **Tooling, Contracts & 3-Gen Seeds** | `C5.1–C5.3` | Formatter idempotency, `docgen`, `lsp`, VS Code grammar, `site/highlight.ts`, `language/verifications/features/control/resumables/`, `./bin/lite bootstrap promote` | All + 3-gen fixed point |

---

## 2. Architecture & Stage Sequencing Overview

```mermaid
flowchart LR
    C0["Stage C0 (C0.1–C0.2)<br/>Contracts & Test Matrix"] --> C1["Stage C1 (C1.0–C1.4)<br/>Layer 0 Pure-Lite Stdlib<br/>Drop Audit, Waker, FSM, State, Channel, Sync"]
    C1 --> C2["Stage C2 (C2.1–C2.4)<br/>Frontend Syntax, Typing,<br/>No-Borrow-Across-Yield & Inline HOFs"]
    C2 --> C3["Stage C3 (C3.1–C3.5)<br/>LiteMIR Frame Synthesis, Drop Unrolling,<br/>[no-suspend] Opt (0 Emitter Changes)"]
    C3 --> C4["Stage C4 (C4.1–C4.4)<br/>join/race, Cold Flow,<br/>Bidirectional JS/WASM/C11 Host Bridges"]
    C4 --> C5["Stage C5 (C5.1–C5.3)<br/>LSP, Formatter, Verifications,<br/>Docs & 3-Gen Bootstrap Promotion"]
    C5 -.-> C6["Stage C6 (Future A)<br/>machine { ... } Sugar &<br/>AST Diagram / Codegen"]
    C5 -.-> C7["Stage C7 (Future B)<br/>Multi-Core ThreadPool, Sendable,<br/>Arc/RwLock & splitAt Parallelism"]
```

Atomic commit ordering across the V1 track:
`C0.1 -> C0.2 -> [Gate C0] -> C1.0 -> C1.1 -> C1.2 -> C1.3 -> C1.4 -> [Gate C1] -> C2.1 -> C2.2 -> C2.3 -> C2.4 -> [Gate C2] -> C3.1 -> C3.2 -> C3.3 -> C3.4 -> C3.5 -> [Gate C3] -> C4.1 -> C4.2 -> C4.3 -> C4.4 -> [Gate C4] -> C5.1 -> C5.2 -> C5.3 -> [Gate C5]`

### Compiler & Stdlib Touch Map

| Stage | Primary Owning Files | Key Deliverables |
|---|---|---|
| **Stage C0** | [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md), [`research/investigations/TOPICS.md`](lite://repo/research/investigations/TOPICS.md) | Locked V1 contracts, anti-coloring rules, syntax consent boundary, test matrix |
| **Stage C1** | `lib/core/{coro,cancel,machine,executor,state,channel,sync}.lt`, `lib/tests/core-{machine,streams-sync}.test.lts` | `C1.0` 3-backend `Drop` audit, `Step<Y, R>` + Submit/Park `Waker`, pure Sans-I/O FSM, `SingleThreadExecutor`, handle-based `CancelScope`/`State<T>`/`Channel<T>`/`Semaphore`/`Mutex`/`Atomic` |
| **Stage C2** | [`lexer.lt`](lite://repo/lib/lite/compiler/lexer.lt), [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt), [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt), [`check.lt`](lite://repo/lib/lite/compiler/check.lt) | `yield`, `.await`, `.yieldAll`, `gen { ... }`, `task { ... }`, borrow-across-yield rejection (no `Pin`), transparent inline HOFs |
| **Stage C3** | [`lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt), [`lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt), `lib/lite/compiler/lower-coro.lt`, [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt), [`validate.lt`](lite://repo/lib/lite/compiler/validate.lt) | HOF expansion, Selective ANF suspension barriers, frame `Record` synthesis, flat `br_table` `resume` + scoped `RecoverBlock`, `impl Frame as Drop`, `[no-suspend]` fixed-point pass (**0 emitter edits**) |
| **Stage C4** | `lib/core/{task,flow,host-io}.lt`, [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts), `lib/lite/vm/embed.lt` (`Stage V2`) | Overloaded `join`/`race`, cold `Flow<T>`, bidirectional JS/WASM, C11, and LiteVM host bridges |
| **Stage C5** | [`formatter.lt`](lite://repo/lib/lite/formatter.lt), [`docgen.lt`](lite://repo/lib/lite/docgen.lt), [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt), [`site/highlight.ts`](lite://repo/site/highlight.ts), `editors/vscode/`, `language/verifications/` | Formatter/docgen/LSP/highlighter parity, official verifications, docs, 3-gen seed promotion |

---

## 3. Detailed Stages, Named Steps & Exit Gates

---

### Stage C0 — Normative Design Lock, Anti-Coloring Contract & Verification Matrix

Establish the exact specification, anti-coloring guarantees, and test-aspect matrix before writing stdlib or compiler code (`C0.1 -> C0.2`).

#### Step C0.1 — Contract Specification & Investigation Ledger Registration
- Record the V1 contract covering:
  - `Step<Y, R>` (`Yielded(Y) | Done(R)`), `Coro<Y, In, R>`, and stdlib aliases (`Gen<Y, R = Unit>`, `Task<R>` = `Coro<Wait, HostIn, R>`, `Flow<T, R = Unit>` = `Coro<Item<T> | Wait, HostIn, R>`).
  - Move-only (non-`Copy`) frame ownership vs. reusable factories; concrete unboxed frames vs. explicit `dyn Resumable` / `BoxedTask<R>`.
  - Zero-initialization (`$state = 0` = exhausted/done; freshly created = `$state = 1`).
  - Standard [`Drop`](lite://repo/lib/type/ops.lt) unrolling order (inner child frame first, then LIFO `finally` + `$alive_*`-guarded local drops) and `!` early-exit cleanup (`$state = 0`, `Step.Done(.Err(e))`).
  - Borrow-escape invariant (forbidding non-escaping `Slice<T>` and local `mut`/`var` views from crossing suspension points) and value-capture handle semantics for `task { ... }` / `gen { ... }`.
  - Submit vs. Park host multiplexing contract so `join(10 fetches)` and `race(fetch, sleep)` overlap cleanly on 1 thread.
  - Anti-coloring boundary rules (sync consumption vs. explicit outward propagation, transparent inline HOFs, `[no-suspend]` elision, explicit `dyn Interface` suspension contract).
  - Explicit syntax-consent checklist distinguishing zero-syntax `Stage C1` (approved for immediate pure-Lite library work) from syntax-bearing `Stages C2+` (requiring explicit user sign-off on exact spellings before parser edits).
- Register tracking links in [`research/investigations/TOPICS.md`](lite://repo/research/investigations/TOPICS.md) under `INV-068` (Concurrency & parallelism) and `INV-069` (Memory ordering) without mutating accepted normative language specs prematurely.

#### Step C0.2 — Focused & Combined-Feature Verification Matrix
- Enumerate every required verification aspect mapped to concrete test cases:
  - **Tier 1 FSM (`C1`):** state transitions with payloads, extended `Ctx`, internal `.Stay` vs external `.Next` (`onExit`/`onEnter` call counts), guard rejection via `T ! E`, FIFO re-entrant queued events, `Drop` running `onExit` on abandonment, observer/trace hooks.
  - **Core resumables (`C2–C3`):** 0-yield / 1-yield / loop-yield / conditional-yield generators; generators with `R == Unit` (`Iterator<T>` + `loop` + `.collected`) and `R != Unit` (`loop ... then { .result }`); two-way `In` resume values; zero-initialized frame safety; nested `.await`/`.yieldAll` inline frame overlapping; early `break` / `!` error / panic triggering full inner-to-outer `Drop` unrolling; ANF left-to-right `$anf_0` hoisting & drop-on-cancel (`foo(a(), fetch(u).await, b())`); scoped `RecoverBlock` arm isolation; rejection of `Slice<T>`, local `mut` view, or raw `mut` `context(...)` live across `yield`, plus rejection of `yield`/`.await`/`.yieldAll` inside `Drop.drop` and `finally`; transparent `#inline(always)` HOF (`forEach`, `map`, `withResource`) working identically for sync and suspending closures; `[no-suspend]` frame elision verified via `--dump-lmir`.
  - **Concurrency & host bridges (`C4`):** `join` fixed-arity tuple (0 heap alloc) vs `join(List<T>)` (10 concurrent fetches overlapping on 1 thread + O(1) `SlotPool` wakeup scaling); union-typed `race(a: Task<A>, b: Task<B>): Task<A | B>` matched directly & cancelling losing task via `Drop`; `Semaphore(4)` rate-limiting 100 tasks with `Drop` permits; `Mutex<T>` guarding critical sections across `.await`; `CancelScope` cascading cancellation through nested child tasks; cold `Flow` backpressure & early `take(n)` cancellation; hot `Channel` overflow policies (`DropOldest`, `DropNewest`, `Wait`); `State<T>` dedup + `transact`; Host → Lite game tick (`dt`) and Lite → Host `extern fetch` round-trip.

#### Gate C0
- Plan and tracking links pass `./bin/lite docs --check` cleanly.
- Every V1 contract invariant and verification aspect is enumerated with explicit owner sign-off boundaries between pure-Lite `C1` and syntax-bearing `C2+`.

---

### Stage C1 — Layer 0 Pure-Lite Stdlib Foundation (Zero Compiler Changes)

Deliver immediately usable, production-grade **Explicit FSMs**, **`Step<Y, R>`**, **Submit/Park Waker protocol**, **`CancelScope`/`CancelToken`**, **Hot `State<T>` & `Channel<T>`**, and **single-thread-real sync primitives** in pure Lite (`C1.0 -> C1.1 -> C1.2 -> C1.3 -> C1.4`). Validates real-world ergonomics across **C11, Direct `.wasm`, and LiteVM** before adding a single parser token.

#### Step C1.0 — Prerequisite 3-Backend `Drop` Audit
- Verify user-defined `impl MyRecord as Drop` behavior across **C11, Direct `.wasm`, and LiteVM**, specifically covering:
  - Normal scope exit, early `return`, `break`/`continue`, `!` error propagation, and panic unwinding,
  - `Drop` types nested inside `record` fields and payload `enum` variants.
- Fix or document any pre-existing `Drop` parity gap before building `Permit`, `MutexGuard`, `CancelScope`, and `MachineRunner` on top of `Drop`.

#### Step C1.1 — Core Protocol, Submit/Park Waker & Structured Cancellation (`lib/core/coro.lt`, `lib/core/cancel.lt`)
- Implement `lib/core/coro.lt`:
  - `pub Step := enum<Y: Type, R: Type> { Yielded(Y); Done(R); };`
  - `pub Resumable := interface<Y: Type, In: Type, R: Type> { resume: fn(self: mut Self, input: In): Step<Y, R>; };`
  - **Submit + Park/Wake protocol (`TaskId`, `Waker`, `WakeQueue`):** defines the shared single-threaded waiter registration and **O(1) wakeup routing** (`reqId -> TaskId` via [`SlotPool`](lite://repo/lib/ds/pool.lt), avoiding $O(N^2)$ polling on `join(1000 tasks)`) upfront so `Channel`, `State`, `Semaphore`, `Mutex`, `SingleThreadExecutor`, and Stage C4 host bridges all plug into one wake ABI without later rewrites.
  - Helper adapter bridging any `Resumable<T, Unit, Unit>` to Lite's existing [`Iterator<T>`](lite://repo/lib/type/iterable.lt).
- Implement `lib/core/cancel.lt`:
  - Handle-based `CancelToken` (O(1) `isCancelled(): Bool`) and `CancelScope` (parent-child tree backed by [`Rc`](lite://repo/lib/type/rc.lt)/slot storage so it captures safely by value, cascading `cancel()`, and `impl CancelScope as Drop` so exiting a scope cancels active children automatically).

#### Step C1.2 — Production Explicit Finite State Machine Module (`lib/core/machine.lt`)
- Implement `lib/core/machine.lt` following the pure **Sans-I/O** architecture (zero dependency on async or executors):
  - `pub Transition := enum<S: Type, Eff: Type> { Next(S, List<Eff>); Stay(List<Eff>); };` (plus convenience constructors `Transition.to(s)`, `Transition.toWith(s, effs)`, `Transition.stay()`, `Transition.stayWith(effs)`).
  - `pub Machine := interface<S: Type, Ctx: Type, Ev: Type, Eff: Type, Err: Type>`:
    - `step: fn(self: Self, state: S, ctx: mut Ctx, event: Ev): Transition<S, Eff> ! Err`
    - Optional lifecycle hooks with no-op defaults: `onEnter(state: S, ctx: mut Ctx): List<Eff>` and `onExit(state: S, ctx: mut Ctx): List<Eff>`.
  - `pub MachineRunner<M, S, Ctx, Ev, Eff, Err>`:
    - Owns current `state: S`, extended `ctx: Ctx`, and a FIFO re-entrant event queue backed by [`lib/ds/deque.lt`](lite://repo/lib/ds/deque.lt) so effects that emit follow-up events run run-to-completion without re-entrant corruption.
    - Distinguishes `.Next` (runs `onExit(prev)` → swaps state → runs `onEnter(next)`) from `.Stay` (updates `ctx`/emits effects without exit/enter churn).
    - Exposes observer/trace hooks (`prev`, `event`, `next`, `effects`) for logging, assertions, and replay.
    - Implements `Drop` to invoke `onExit` for the active state on destruction.

#### Step C1.3 — `SingleThreadExecutor`, Hot `State<T>` & `Channel<T>`/`Broadcast<T>` (`lib/core/executor.lt`, `lib/core/state.lt`, `lib/core/channel.lt`)
- Implement `lib/core/executor.lt`:
  - `SingleThreadExecutor` backed by [`lib/ds/deque.lt`](lite://repo/lib/ds/deque.lt) and [`lib/ds/pool.lt`](lite://repo/lib/ds/pool.lt) implementing the `C1.1` Submit/Park `Waker` loop.
- Implement handle-based `lib/core/state.lt`:
  - `State<T>` (hot observable state, like Kotlin `StateFlow`, internally `Rc`-backed handle for value capture): always holds a valid value `T` (zero-init friendly), deduplicates writes when `T: Equatable`, immediately replays latest value to new subscribers, provides atomic `update(fn(T): T)` / `transact` (non-yielding critical batch), wakes waiting subscribers via `C1.1` `Waker`, and integrates directly with `MachineRunner` so any FSM's current state is observable as a `State<S>`.
- Implement handle-based `lib/core/channel.lt`:
  - `OverflowPolicy := enum { DropOldest; DropNewest; Wait; };`
  - Bounded `Channel<T>` and 1-to-many `Broadcast<T>` backed by [`lib/ds/ring.lt`](lite://repo/lib/ds/ring.lt), waking waiting consumers/producers through `C1.1` `Waker`.

#### Step C1.4 — Single-Thread Sync Primitives & Layer 0 Verification Suite (`lib/core/sync.lt`)
- Implement handle-based `lib/core/sync.lt` wired directly into `C1.1` `Waker`:
  - `Semaphore` + `Permit` (`impl Permit as Drop` releases permit & wakes next FIFO waiter automatically).
  - `Mutex<T>` + `MutexGuard<T>` (`impl MutexGuard<T> as Drop` unlocks & wakes next waiter—prevents logical races across `yield`/`.await` on 1 thread today, upgrades to OS mutex in `Stage C7`).
  - `Atomic<T>` (`load`, `store`, `swap`, `compareExchange`, `fetchAdd`—zero-cost inline on 1 thread today, C11 `<stdatomic.h>` in `Stage C7`).
- Add comprehensive unit tests (`lib/tests/core-machine.test.lts`, `lib/tests/core-streams-sync.test.lts`) covering every C1 aspect from `Step C0.2` (FSM lifecycle, `Drop` cleanup, `Semaphore(4)` throttling, `CancelScope` cascading, `State`/`Channel` wakeups).

#### Gate C1
- All Layer 0 modules and tests pass identically across **C11** (`-std=c11 -Wall -Wextra -Werror`), **Direct `.wasm`**, and **LiteVM**.
- `./bin/lite test --full` passes 100% with zero compiler changes.

---

### Stage C2 — Frontend Syntax, Type Checking & Anti-Coloring Rules

Add minimal, return-type-driven resumable syntax and static safety checks in `LiteToken`, `LiteAST`, `LiteDecl`, and `LiteCheck` (`C2.1 -> C2.2 -> C2.3 -> C2.4`). *Requires explicit owner sign-off on the `C0.1` syntax checklist before starting.*

#### Step C2.1 — Lexer & Parser Support (`lexer.lt`, `ast.lt`, `parser.lt`)
- Add AST nodes and parser forms:
  - `yield expr` (and bare `yield;` when `Y == Unit`), usable as an expression returning the coroutine's `In` resume type.
  - Postfix delegation expressions: `expr.await` (for `Task` / `Coro`) and `expr.yieldAll` (for `Gen` / `Flow` / `Coro`).
  - Inline resumable block expressions matching `do { ... }`:
    - `gen { ... }` (constructs a lazy stack-stored `Gen<Y, R>` frame)
    - `task { ... }` (constructs a lazy stack-stored `Task<R>` frame)
  - Optional scoped `do` guard header: `do binding := expr { ... }` (binds a `Drop` guard strictly to the `do` block scope).
  - Reserve optional future `gen fn` / `task fn` sugar without breaking existing `fn` declarations.

#### Step C2.2 — Return-Type-Driven Resumable Typing & Boundary Diagnostics (`check.lt`)
- Recognize functions whose declared return type resolves to `Coro<Y, In, R>` (including transparent aliases `Gen<Y, R>`, `Task<R>`, `Flow<Y, R>`) or inline `gen { ... }` / `task { ... }` blocks as resumable bodies.
- Type-check `yield expr` against `Y` (enabling contextual `.Case` enum shorthand like `yield .NextFrame`) and type the `yield` expression result as `In`.
- Type-check `.await` and `.yieldAll`:
  - Require the child's `Y` to equal or widen into the enclosing resumable's `Y` via Lite's normalized unions (so `Task`'s `Wait` widens automatically into `Flow`'s `Item<T> | Wait`), and match `In`.
  - Evaluate the expression to the child's final return type `R` (so `.await!` composes directly with `T ! E`).
- Distinguish concrete unboxed frames (returned by named resumable `fn`s and `task { ... }` / `gen { ... }`) from explicit erased `dyn Resumable` / `BoxedTask<R>` when stored in heterogeneous `List`s or executor queues.
- Auto-satisfy `Iterator<Y>` whenever a generator has `In == Unit` and `R == Unit`; expose `.result: R` in `loop ... then { ... }` when iterating a generator with non-`Unit` `R`.
- Emit clear, actionable diagnostics when `yield`, `.await`, `.yieldAll`, or async `loop flow` appears inside a non-resumable sync function—pointing to local drivers (`runSync`) or `task { ... }` (mirroring `T ! E` diagnostics).

#### Step C2.3 — Move-Only Frames, Capture Rules & Borrow-Escape Safety Across Suspension Points (Zero `Pin`!)
- Add path-sensitive safety checks in [`check.lt`](lite://repo/lib/lite/compiler/check.lt):
  - Enforce **move-only (non-`Copy`)** semantics on live `Coro`/`Gen`/`Task`/`Flow` frame values (rejecting implicit value copies that would cause double-`Drop` / double-cancel; factories remain copyable).
  - Check `task { ... }` / `gen { ... }` captures: allow by-value captures of copyable values and shared handle types (`State`, `Channel`, `Broadcast`, `Semaphore`, `Mutex`, `CancelScope`), and reject escaping raw mutable references to outer stack locals.
  - Reject any non-escaping `Slice<T>` or local `mut`/`var` reference/grant that remains live across a `yield`, `.await`, `.yieldAll`, or suspending `loop` step.
  - **Synchronous `Drop` & `finally` rule:** reject `yield`, `.await`, and `.yieldAll` inside `Drop.drop` and `finally` blocks so synchronous `Drop` cancellation never collides with `AsyncDrop` (protocols needing async teardown use an explicit shutdown step before `Drop`).
  - **`context(...)` across suspension:** immutable/handle `context(...)` dependencies (e.g., `AppConfig`, `Executor`, `CancelScope`) are captured by value/handle at frame creation time; raw `mut` stack-borrowed `context(...)` cannot remain live across a suspension point.
  - Permit temporary borrows whose lifetime begins and ends strictly *between* two suspension points (e.g., borrowing a local slice to parse a line, finishing before the next `yield`).
  - Enforce explicit suspension contracts on `dyn Interface` / function-pointer signatures so indirect call sites always have statically known frame/ABI behavior.

#### Step C2.4 — Transparent / Color-Polymorphic Higher-Order Function Checking
- Build directly on `Step V0.4`'s `#inline(always)` attribute ([`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md#step-v04--explicit-3-mode-inline-function-attribute-inline-inlinealways-inlinenever)) to mark non-escaping higher-order utilities (`forEach`, `map`, `withResource`, `retry`) as transparent inlineable HOFs in `LiteCheck`:
  - Passing a non-suspending callback keeps the call site `[no-suspend]` (sync, zero overhead).
  - Passing a yielding/awaiting callback checks the callback's `Y`/`In` directly against the enclosing resumable without duplicating the HOF definition.
- Add focused lexer, parser, and checker positive/negative fixtures under `lib/tests/compiler/{lexer,parser,checker}/` (relocated from `compiler/tests/` in `Step V0.6`).

#### Gate C2
- All frontend positive, boundary, borrow-across-yield rejection, sync-boundary rejection, and transparent-HOF tests pass.
- No regressions in `./bin/lite test --fast` or existing compiler diagnostics.

---

### Stage C3 — LiteMIR State-Machine Lowering, `Drop` Unrolling & `[no-suspend]` Optimization

Lower every resumable function and block into ordinary, monomorphic, structured LiteMIR (`C3.1 -> C3.2 -> C3.3 -> C3.4 -> C3.5`). **Zero lines changed in `emit-c.lt`, `emit-wasm.lt`, or `lvm.lt`.**

#### Step C3.1 — Pre-Lowering Transparent HOF Expansion (`lower-call.lt`)
- Expand `#inline(always)` transparent/color-polymorphic HOF calls (`Step V0.4`) into their enclosing block *before* state-machine lowering runs, substituting callback bodies inline so `yield`/`.await` inside a callback becomes a direct suspension point of the enclosing resumable.

#### Step C3.2 — Suspension Liveness & Optimal Frame `Record` Synthesis (`lower-coro.lt`)
- Create a dedicated, self-contained pass `lib/lite/compiler/lower-coro.lt`:
  - Treat `yield`/`.await`/`.yieldAll` as **effectful Selective ANF barriers** in `lower-expr.lt` so sub-expressions (`foo(a(), fetch(u).await, b())`) preserve Lite's strict left-to-right evaluation order (hoisting `a()` into `$anf_0` before suspension and dropping `$anf_0` if cancelled before `foo`).
  - Compute exact liveness across every `yield`/`.await`/`.yieldAll` suspension point.
  - Keep short-lived temporaries used strictly between suspension points as ordinary CPU stack locals (never stored in the frame).
  - Synthesize a monomorphic `LmirType` (`Record`) containing:
    - `$state: UnsignedInt32` (or smallest fitting unsigned tag; `0 = Done/Exhausted`, `1 = Start`, `2..K = suspended states`),
    - Only locals live across at least one suspension point (preserving existing 1-byte `$alive_*` init/drop guard fields),
    - An active-child tagged/overlapped slot for sequential inline `.await`/`.yieldAll` child frames so `sizeof(Parent) ≈ live_locals + max(sizeof(Child_i))`.
  - Detect direct static cycles (recursive coroutines) and emit a clear diagnostic pointing to explicit heap/pool indirection (`Rc`/`SlotPool`).

#### Step C3.3 — Flat Structured State-Transition Loop Lowering, `!` Exits & `loop` Integration
- Lower the resumable body into a standard `LmirFn` (`resume(self: mut Frame, input: In): Step<Y, R>`) preserving LiteMIR's **strict structured control-flow invariant** (zero `goto`, zero irreducible loops):
  - Flatten nested `If`, `Loop`, `Match`, and `RecoverBlock` regions that contain suspension points into a **single structured state-transition loop** (`loop { match self.$state { ... } }`) where each basic region between suspension points (and loop headers/exits) transitions via `self.$state = next; continue;`. This compiles directly to one `br_table` in Direct `.wasm` and one jump-table `switch` in C11 with zero `goto` reconstruction.
  - **Scoped `RecoverBlock` invariant:** any `{ ... } else { ... }` `RecoverBlock` active inside a resumable enters and exits strictly within a single state arm's execution—never remaining active across a `return Step.Yielded(...)` boundary back into the host.
  - Lower `.await` / `.yieldAll` into inline child stepping: initialize the child slot on entry, forward `Child.Yielded(y)` outward (widening into parent union `Y` when applicable), pass subsequent `input` straight to the child, and on `Child.Done(r)` drop/clear the child slot and bind `r`.
  - Lower `!` fallible propagation and early `return` inside a resumable: run active inner-to-outer `Drop`/`finally` cleanups, set `self.$state = 0`, and return `Step.Done(.Err(e))` (or `Step.Done(val)`), ensuring any subsequent `.resume()` returns done/zero safely.
  - Lower `loop gen as x { ... } then { .result }` and `loop flow as x { ... }` onto the generated `resume` calls.
  - Emit the constructor function (original resumable function signature) that populates argument/capture fields, sets `$state = 1`, and returns the move-only frame by value on the stack.

#### Step C3.4 — Deterministic Inner-to-Outer Unrolling via `impl Frame as Drop`
- Synthesize a standard `impl Frame as Drop` (`drop(self: mut Frame): Unit`) for every generated frame type:
  - If `self.$state == 0`, return immediately (idempotent, safe for zero-initialized and completed frames).
  - Switch on `self.$state`:
    1. Drop any active inline child coroutine frame **first** (recursive inner-to-outer stack unrolling across arbitrarily deep `.await`/`.yieldAll` chains).
    2. Execute active `finally` cleanup blocks inner-to-outer.
    3. Drop every live local field whose `$alive_*` guard is set (or statically proven initialized).
  - Set `self.$state = 0`.

#### Step C3.5 — Fixed-Point `[no-suspend]` Optimization & 3-Backend Parity (`opt.lt`, `validate.lt`)
- Add `propagateNoSuspendFixedPoint` in [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt) (mirroring `propagateNoPanicFixedPoint`):
  - Mark functions/specializations with zero reachable suspension points as `[no-suspend]`.
  - Strip unnecessary state-machine scaffolding on proven non-suspending specialized paths and expose `[no-suspend]` in `--dump-lmir` (and the `Stage V3` Playground Pipeline Inspector from [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md)).
- Add structural invariant checks in [`validate.lt`](lite://repo/lib/lite/compiler/validate.lt) verifying frame `$state` consistency, valid `Drop` conformance, scoped `RecoverBlock` arm isolation (never spanning across `Step.Yielded` returns), and zero residual raw `yield` nodes after lowering.
- Run a comprehensive 3-backend differential test suite (**C11 `-std=c11 -Wall -Wextra -Werror`**, **Direct `.wasm`**, and **LiteVM**).

#### Gate C3
- **0 lines of coroutine/state-machine logic** added to `emit-c.lt`, `emit-wasm.lt`, or `lvm.lt`.
- All Stage C3 positive, nested-unrolling, zero-init, transparent-HOF, and `[no-suspend]` tests pass identically across **C11, Direct `.wasm`, and LiteVM**.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, and `./bin/lite bootstrap verify` pass.

---

### Stage C4 — Concurrent Combinators, Cold `Flow` & Bidirectional Host Bridges

Build the user-facing concurrency library, lazy `Flow<T>` pipeline, and bidirectional JS/WASM/C11/LiteVM host runners on top of `Stage C3` (`C4.1 -> C4.2 -> C4.3 -> C4.4`).

#### Step C4.1 — Pure Concurrent Combinators (`lib/core/task.lt`)
- Implement overloaded, lazy, pure task combinators:
  - `join(a, b)`, `join(a, b, c)`, `join(a, b, c, d)` — fixed-arity heterogeneous fan-out returning typed tuples, **100% stack-allocated (unboxed)**.
  - `join(tasks: List<T>)` (homogeneous concrete task `List<Frame$fetch>` with 0 boxing, plus `List<BoxedTask<T>>` / `List<dyn Task<T>>` for heterogeneous dynamic fan-out) — steps all children on first poll so every child **Submits** its I/O command immediately before yielding a single `.Pending`, and routes each `HostIn` completion to **only** its waiting child in **O(1)** via `reqId -> childIdx` (`SlotPool`, zero $O(N^2)$ polling).
  - `race(a: Task<A>, b: Task<B>): Task<A | B>` & `timeout(task, duration)` — steps both children on first poll (both Submit immediately!), returns a **normalized union `A | B`** (giving full Go/Rust-style `select` via ordinary `match` with zero extra syntax!), and **immediately drops the loser** so its `Drop` impl submits cancellation (`AbortController.abort()` / `close(fd)`).
  - `sleep(duration)` and `yieldNow()`.
  - `withScope(fn(scope: mut CancelScope): Task<R>)` — structured concurrency boundary guaranteeing all child tasks finish or unwind via `Drop` before the scope exits.

#### Step C4.2 — Cold `Flow<T>` Stream Operators (`lib/core/flow.lt`)
- Implement Kotlin-style lazy cold `Flow<T>` built directly on `Coro<StreamStep<T>, HostRes, Unit>`:
  - Constructors: `Flow.from(iterable)`, `Flow.of(...)`, `Flow.fromChannel(ch)`, `Flow.fromState(st)`.
  - Zero-magic operators: `.map`, `.filter`, `.take(n)` (cancels upstream immediately via `Drop` on the Nth item!), `.flatMap`, `.zip`, `.merge`, `.buffer(n)`, `.collect`, `.toList`.
  - Honors [`INV-060`](lite://repo/research/investigations/INV-060-sequence-execution-and-surface-models.md): explicit cold-vs-hot distinction, automatic pull backpressure, no silent draining or error swallowing.

#### Step C4.3 — Bidirectional Submit/Park Host ↔ Lite Suspension Bridges (JS/WASM, C11 & LiteVM)
- Define the two-part host contract (`lib/core/host-io.lt`) separating **non-blocking Submit commands** from **Park (`yield .Pending` / `yield .NextFrame`)**:
  - **Host → Lite (Game / UI Main Loop):** Export `create` / `resume(handle, HostIn.Frame(dt))` / `drop(handle)` so browser `requestAnimationFrame(dt)` or a C11 SDL/tick loop drives Lite coroutines frame-by-frame with zero main-thread blocking.
  - **Lite → Host (`extern fetch`, timers, sockets — multiplexed!):**
    - On first poll, `fetch(url)` / `sleep(ms)` calls a non-blocking host submit (`hostStartFetch(reqId, url)` / `hostStartTimer(reqId, ms)`), then parks with `yield .Pending(reqId)`.
    - **JS / Direct `.wasm` host (~25-line multiplexed trampoline):** Tracks all active pending Promises in a map (`reqId -> { promise, abortController }`), awaits **`Promise.race`** over all active pending ops (so `join(10 fetches)` and `race(fetch, sleep)` genuinely overlap in flight!), and calls `lite_resume(handle, HostIn.FetchOk/FetchErr/TimerDone)`. `Drop` on a cancelled op fires `hostCancel(reqId)` → `AbortController.abort()`. **Zero Asyncify. Zero main-thread blocking.**
    - **C11 native driver:** Registers all submitted FDs/timers with non-blocking `poll`/`kqueue`/`epoll` (sleeping at **0% CPU** until any op wakes) + `runSync(task)` local synchronous driver so C11 CLI/worker callers can consume a `Task`/`Flow` locally with zero upward coloring.
    - **LiteVM driver:** Deterministic virtual-clock + mock-host driver (building on `Stage V2`'s `liblitevm` host-hook registration and `--lvm-gas` from [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md)) for instant, flake-free testing of timeouts, races, and retries.

#### Step C4.4 — End-to-End Integration & Stress Suite
- Add end-to-end tests covering:
  - 10 concurrent `fetch`es via `join(tasks)` completing out-of-order on 1 thread.
  - 100 tasks rate-limited to 4 concurrent in-flight via `Semaphore(4)` + scoped `Drop` permits.
  - `race(fetch, sleep)` verifying losing request triggers `Drop` cancellation (`AbortController.abort()` / socket close).
  - Bidirectional game cutscene (`yield .NextFrame` / `yield .Seconds(1.5)`) stepped by a JS/C11 host loop.
  - Cold `Flow` `.take(3)` early cancellation + hot `Channel`/`State` fan-out.

#### Gate C4
- All Stage C4 integration and deterministic LiteVM tests pass across **C11, Direct `.wasm`, and LiteVM**.
- Zero memory/handle leaks verified under repeated cancellation and stress loops.

---

### Stage C5 — Ecosystem Consumers, Tooling, Docs & 3-Generation Bootstrap Promotion

Bring every repository consumer up to first-class parity and promote the verified bootstrap seeds (`C5.1 -> C5.2 -> C5.3`).

#### Step C5.1 — Formatter, Docgen, LSP & Syntax Highlighters
- Update [`lib/lite/formatter.lt`](lite://repo/lib/lite/formatter.lt) for `yield`, `.await`, `.yieldAll`, `gen { ... }`, `task { ... }`, and `do binding := expr { ... }` (verify format-twice idempotency).
- Update [`lib/lite/docgen.lt`](lite://repo/lib/lite/docgen.lt) and [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) (hover showing `Gen<Y, R>` / `Task<R>` / `Flow<T>` + `[no-suspend]` / frame size info; completion on `.await` / `.yieldAll`).
- Update VS Code TextMate grammar (`editors/vscode/`) and Playground/site highlighters ([`site/highlight.ts`](lite://repo/site/highlight.ts)).

#### Step C5.2 — Official Verifications, Examples & Documentation Finalization
- Add registered verification manifests under `language/verifications/` (in `features.json`) for FSMs, generators (with `Unit` and non-`Unit` `R`), `task`/`.await`, `Drop` cancellation, cold `Flow`, hot `State`/`Channel`, and concurrent `join`/`race`.
- Add runnable examples/showcases under `language/examples/` and update [`docs/tour.md`](lite://repo/docs/tour.md), [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md), [`docs/collections-and-iterators.md`](lite://repo/docs/collections-and-iterators.md), and [`compiler/README.md`](lite://repo/docs/compiler/README.md) with clear distinctions between shipped support and deferred `Stages C6–C7`.

#### Step C5.3 — 3-Generation Bootstrap Seed Promotion
- Run `./bin/lite bootstrap promote` in its own dedicated atomic commit and verify 3-generation byte-identical fixed points on both `C11` and Direct `.wasm`.

#### Gate C5
- `./bin/lite bootstrap verify`, `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, and `site/build.test.ts` all pass 100%.

---

### Stage C6 — Deferred Future Ideation A: Declarative `machine { ... }` Syntax Sugar & Visual Tooling

*Intentionally out of scope for V1 (`Stages C0–C5`). Documented here so V1's `lib/core/machine.lt` and LiteMIR lowering leave a clean, zero-breaking path.*

#### Step C6.1 — Declarative `machine { ... }` Syntax & Lowering to `enum` + `match` + `Drop`
- Evaluate a concise `machine { ... }` block (just as `match` is structured sugar over `if`/`else`):
  - Named payload `state` declarations + optional shared `ctx` fields,
  - Declarative `on State(p) + Event(e) [if guard] -> NextState(x) [emit Eff]` transition table,
  - State-scoped `enter State(p) { ... }` and `exit State(p) { ... }` blocks guaranteed to run on every transition and on `Drop`.
- Lower completely in the frontend/LiteMIR into the exact same zero-overhead payload `enum` + transition `match` + `impl Machine as Drop` as `Stage C1`—zero emitter changes.

#### Step C6.2 — Compile-Time Transition-Graph Verification
- Add static diagnostics over the AST transition table:
  - Unreachable state warnings,
  - Dead-end / unintended sink state warnings,
  - Exhaustiveness checking across `(State, Event)` pairs (or explicit unhandled-event policy: ignore vs. return `InvalidTransition` via `T ! E`).

#### Step C6.3 — AST-Driven State-Diagram Export & Playground Codegen
- Expose `--dump-fsm` (Mermaid / GraphViz DOT) from the AST and wire live interactive FSM visualization + standalone C11 / Direct `.wasm` / `.ltbc` inspection into the Lite Playground Pipeline Inspector (`Stage V3`) and LSP (`Stage V4`).

#### Gate C6
- Declarative `machine { ... }` lowers identically to hand-written `Stage C1` FSMs with zero runtime overhead and passes 3-backend parity + static graph diagnostics.

---

### Stage C7 — Deferred Future Horizon B: Multi-Core Parallelism & Memory Safety (`INV-068` / `INV-069`)

*Intentionally out of scope for V1 (`Stages C0–C5`). Stage 1 stays strictly single-threaded and safe across all 3 backends; Stage C7 plugs multi-core parallelism into the exact same `Task`/`Flow`/`Channel`/`Executor` model without breaking V1 user code.*

#### Step C7.1 — Thread-Crossing Safety Contract (`Sendable` / `Isolated` & Exclusive `mut`)
- Leverage Lite's existing memory-safety head start to eliminate data races, multiple-writer bugs, and writer-vs-parallel-reader hazards:
  - **Immutable by default + value semantics:** Plain records and immutable values cross thread boundaries safely with no locks.
  - **Exclusive `mut` / `var` grants:** Extend Lite's existing [single-active-write-grant rule](lite://repo/docs/caller-mutation-grants.md) across parallel tasks—two threads can never simultaneously hold `mut` to the same location.
  - **Explicit `Rc<T>` vs `Arc<T>`:** Keep [`Rc<T>`](lite://repo/lib/type/rc.lt) explicitly single-threaded (non-`Sendable`, zero atomic cost); introduce `Arc<T>` for explicit atomic cross-thread sharing.
  - **C11 CoW container safety (`String`, `List`, `Map`, `Set`):** Prevent concurrent races on non-atomic CoW refcounts by either transferring uniquely / detaching at thread-send boundaries (0% cost for single-threaded builds) or enabling atomic refcounts under an explicit multi-threaded build profile.

#### Step C7.2 — Multi-Threaded `Executor`, Scoped `splitAt` Data Parallelism & OS/Atomic Upgrades
- Plug a `ThreadPoolExecutor` / work-stealing dispatcher (C11 pthreads/Win32 threads; optional Web Workers on JS/WASM) behind the **same `context(exec: Executor)` contract** used in Stage 1.
- Add **scoped lock-free data parallelism** (`parallelScope` / `parallelMap`) built directly on Lite's existing disjoint `mut slice.splitAt(mid)`—guaranteeing child workers join before scope exit so they read shared slices or mutate disjoint slices with **zero locks, zero copies, and zero refcount atomics**.
- Upgrade `lib/core/sync.lt` primitives (`Mutex<T>`, `RwLock<T>`, `Semaphore`, `Atomic<T>`, `State<T>.transact`, `Channel<T>`) to C11 `<stdatomic.h>` + OS wait primitives under multi-threaded builds while keeping **100% source compatibility** with Stage 1 code.

#### Step C7.3 — Multi-Core Concurrency Verification & Sanitizer Gate
- Verify multi-threaded tests under ThreadSanitizer (`-fsanitize=thread`) and stress-test work-stealing, `Arc`, `Mutex`/`RwLock`, `Channel` MPMC throughput, and scoped `splitAt` parallel loops.

#### Gate C7
- Zero data races under ThreadSanitizer on C11; single-threaded builds retain 0% atomic overhead; Stage 1 code runs unmodified on both `SingleThreadExecutor` and `ThreadPoolExecutor`.

---

## 4. Milestone Summary

| Stage | Steps | Primary Deliverable | Key Outcome | Exit Gate |
|---|---|---|---|---|
| **Stage C0** | `C0.1–C0.2` | Normative contracts & verification matrix | Locked V1 contracts (`Step`, `Coro`, `Drop` unrolling, anti-coloring rules, consent checklist) | **Gate C0:** `docs --check` green, matrix locked |
| **Stage C1** | `C1.0–C1.4` | Layer 0 pure-Lite stdlib (0 compiler changes) | 3-backend `Drop` audit, `Step` + Submit/Park `Waker`, production FSM (`machine.lt`), `SingleThreadExecutor`, handle-based `State<T>`/`Channel<T>`/`Semaphore`/`Mutex`/`Atomic` | **Gate C1:** 3-backend parity + `--full` green |
| **Stage C2** | `C2.1–C2.4` | Frontend syntax, typing & borrow safety | `yield`, `.await`, `.yieldAll`, `gen`/`task` blocks, no-borrow-across-`yield` (no `Pin`), transparent inline HOFs | **Gate C2:** Frontend positive/negative suite + `--fast` green |
| **Stage C3** | `C3.1–C3.5` | LiteMIR lowering, `Drop` unrolling & `[no-suspend]` | Stack-stored frames, structured `resume`, `impl Frame as Drop`, `[no-suspend]` elision, **0 emitter edits** | **Gate C3:** 3-backend parity + `--full` + `corpus-parity` + `bootstrap verify` |
| **Stage C4** | `C4.1–C4.4` | Combinators, cold `Flow` & bidirectional host bridges | Overloaded `join`/`race`, 10+ concurrent fetches on 1 thread, `Flow<T>`, JS/WASM/C11/LiteVM bidirectional trampolines | **Gate C4:** End-to-end stress/cancellation suite green on all 3 backends |
| **Stage C5** | `C5.1–C5.3` | Tooling, verifications, docs & seed promotion | Formatter, LSP, docgen, highlighters, official verifications, promoted 3-gen seeds | **Gate C5:** 3-gen `bootstrap verify`, `--full`, `docs --check`, `site/build.test.ts` green |
| **Stage C6** | `C6.1–C6.3` | *Future A:* Declarative `machine { ... }` sugar | Concise transition syntax, static graph validation, Mermaid/DOT & Playground codegen | **Gate C6:** Zero-overhead lowering + static graph checks |
| **Stage C7** | `C7.1–C7.3` | *Future B:* Multi-core parallelism (`INV-068`/`069`) | `ThreadPoolExecutor`, `Sendable`, `Arc`/`RwLock`/atomics, scoped lock-free `splitAt` parallelism | **Gate C7:** TSan clean on C11; 0% single-thread atomic tax |
