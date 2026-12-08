# Topic 023 — `async` / `sync` / `gen` / `flow` Prefix Sugar & Concurrency Worlds Analysis

Status: **Locked & Amended (2026-12-08 — Amendment #2: Unified `sync <expr>` ≡ `<expr>.await`, Hidden `runSync`, Container `Syncable`)**.

## Origin & Motivation

Deferred from Plan 7 (`docs/plans/state-machines-and-resumables-plan.md:80`) and opened ahead of Wave 16 ([Topic 018 — Standard Abstract IO](./018-standard-abstract-io.md)) so `lib/core/` async stream signatures (`AsyncReader`, `AsyncWriter`, `copyAsync`, etc.) lock once without churn.

During design, we evaluated both:
1. Immediate uniform prefix sugar for Plan 7's shipped stackless resumables (`Task<R>`, `Gen<Y, R>`, `Flow<Y, R>`, `Coro<Y, In, R>`), and
2. Three deeper concurrency execution models (**Worlds 1, 2, and 3**) — including browser WASM, WASI, C11, LiteVM, function coloring, `.await`, and dual-specialization.

**Owner decision:** **Lock a well-sugared World 1 today** (preserving Plan 7's zero-hidden-waits explicit `.await`, single callable type, 1-slot vtables, and clean Browser WASM / `#export` boundary), while **documenting all three worlds in full detail below** for any future language horizon decision.

---

## Locked Specification (Well-Sugared World 1)

### 1. Handle Type Noun vs. Execution-Mode Prefix Keywords

- **Keep `Task<R>` as the handle noun** (`Task<R>`, `TaskSugar<R>`, `TaskWait`, `BoxedTask<R>`, `lib/core/task.lt` remain intact — zero unnecessary noun churn).
- **Retire `task { ... }` in favor of `async { ... }`**, paired symmetrically with **`sync { ... }`** (aligning with `AsyncReader`/`SyncReader` and `readAsync`/`readSync` in [Topic 018](./018-standard-abstract-io.md)).
- **No `sync fn` keyword:** Plain `fn` is always implicitly synchronous (zero redundant noise across stdlib and user code).

### 2. Uniform Prefix-Expression Grammar (Exact Mirror of `comptime` and `try`)

All four resumable prefixes (**`async`**, **`sync`**, **`gen`**, **`flow`**) obey one uniform prefix grammar across blocks (`{ ... }`), structured control flow (`loop`, `if`, `match`), arbitrary expressions (`<expr>`), and — for `async`/`gen`/`flow` — functions (`fn(...)`), all resolved through `$preload.lt`'s `default ... as *Sugar` contracts (zero hardcoded type names!):

| Prefix | Function Form (`<p> fn(...)`) | Expression / Block Form (`<p> { ... }`, `<p> loop`, `<p> if`, `<p> match`, `<p> expr`) | `$preload.lt` Sugar Contract |
|---|---|---|---|
| **`async`** | `async fn(x: X): R { body }` ≡ `fn(x: X): TaskSugar<R> { async { body } }` *(omitted `: R` defaults to `Unit`; callable types & interface methods desugar identically to `fn(x: X): TaskSugar<R>`)* | Lazy `TaskSugar<R>` (`async { <expr> }`; retires `task { ... }`) | `pub default Task<R> as TaskSugar<R>;` *(already shipped)* |
| **`sync`** | *(none — plain `fn` is implicitly sync)* | `sync <expr>` / `sync { ... }` ≡ `<expr>.await` — resolves any `Syncable`/`Awaitable` (`Task<R>`, `(Task<A>, Task<B>)`, `[Task<T>; N]`, `List<Task<T>>`, `Gen`, `Flow`, `Coro`) to `R`: **cooperatively suspends** inside `async`/`flow`/`gen`, and **drives locally** via hidden `#intrinsic` runner in plain sync `fn` (zero public `runSync`!) | `Syncable`/`Awaitable` + hidden `#intrinsic` sync-runner hook |
| **`gen`** | `gen fn(x: X): Y { body }` ≡ `fn(x: X): GenSugar<Y> { gen { body } }` *(omitted `: Y` defaults to `Unit`; `R = Unit`; returning non-`Unit` is a normal type-mismatch error pointing to `fn(x: X): Gen<Y, R>`)* | Lazy `GenSugar<Y>` (`gen { <expr> }`, e.g. `gen loop i < n { yield i; i += 1; }`, `gen if ...`, `gen match ...`) | `pub default<Y, R = Unit> Gen<Y, R> as GenSugar<Y, R>;` *(already shipped)* |
| **`flow`** | `flow fn(x: X): Y { body }` ≡ `fn(x: X): FlowSugar<Y> { flow { body } }` *(omitted `: Y` defaults to `Unit`; `R = Unit`; returning non-`Unit` is a normal type-mismatch error pointing to `fn(x: X): Flow<Y, R>`)* | Lazy `FlowSugar<Y>` (`flow { <expr> }`, e.g. `flow loop ... { yield fetch().await; }`, `flow if ...`, `flow match ...`) | `pub default<Y, R = Unit> Flow<Y, R> as FlowSugar<Y, R>;` *(new in `$preload.lt` + `lib/type/sugar.lt`)* |

### 3. Exact Typing & Semantics Laws (Zero Hidden Waits, Zero Special Cases)

1. **Identical Underlying Types (Zero Extra Callable Color):**
   - `async fn(x: X): R` and `fn(x: X): Task<R>` denote the **exact same type** (`fn(x: X): TaskSugar<R>`).
   - Plain `fn(x: X): Task<R>` wrappers (returning an existing `Task<R>` directly) remain 100% valid, and an interface declaring `pub writeAsync: async fn(self: mut Self, data: Slice<Byte>): Int ! Error;` is cleanly satisfied by an `impl` writing either `async fn(...): Int ! Error` or `fn(...): Task<Int ! Error>`.
   - Same for `gen fn(x: X): Y` ≡ `fn(x: X): GenSugar<Y>` and `flow fn(x: X): Y` ≡ `fn(x: X): FlowSugar<Y>`, while `Gen<Y, R>`, `Flow<Y, R>`, and `Coro<Y, In, R>` with non-`Unit` `R` or custom `In` remain explicit on the return type.
   - Composes transparently with `T!` / `T!E` (`ResultSugar`): `async fn(...): T!` ≡ `fn(...): TaskSugar<T!>`, `async fn(...): T!E` ≡ `fn(...): TaskSugar<T!E>`.

2. **Unified `sync <expr>` ≡ `<expr>.await` (One Semantic Operation Everywhere, Zero Public `runSync` — Owner-Locked Amendment #2, 2026-12-08):**
   - **`sync <expr>` and `<expr>.await` are 100% identical** (exact same AST/lowering node; `<expr>.await` is postfix chaining sugar for `sync (<expr>)`, zero duplicated semantics):
     - **Inside `async` / `flow` / `gen` / `Coro`:** suspends cooperatively (inline stackless `Coro` state-machine delegation — zero thread blocking, zero deadlock).
     - **Inside plain sync `fn`:** drives the `Task<R>` (or container `Syncable`) to completion on a local event loop via an internal `#intrinsic` runner hook — **no public `runSync(...)` function** exposed in the user API.
   - **Zero hidden waits:** calling `fetch(url)` still returns a lazy `Task<Response>` (never runs until `sync fetch(url)` / `fetch(url).await` or passed into a combinator).
   - **Precedence:** `sync` binds **below** `.` / `()` / `[]` and **above** `!` / `?` and binary ops:
     - `u := sync obj.fetchUser(id)!;` parses cleanly as `(sync (obj.fetchUser(id)))!` (zero parens needed for the 99.9% `Task<T ! E>` case).
     - `x := sync a + sync b;` parses cleanly as `(sync a) + (sync b)`.
     - Rare `makeTask(): Task<User> ! Error` writes `sync (makeTask()!)`.
     - Postfix chaining works identically in both sync and async code: `posts := fetchUser(id).await!.loadPosts().await!;`.
     - Bare `sync op() else { ... }` still requires explicit grouping under Law 0 (`(sync op()) else { ... }`).
   - **Container `Syncable` (Concurrent Fan-Out with Zero Compiler Magic):** Because `sync` / `.await` resolves through the pure-Lite `Syncable`/`Awaitable` contract, tuples `(Task<A>, Task<B>, ...)`, named tuples `(u: Task<User>, p: Task<Posts>)`, fixed arrays `[Task<T>; N]`, `List<Task<T>>`, and user records implementing `Syncable<Resolved>` resolve concurrently (`(a, b) := sync (ta, tb);` — stack-unboxed 0 heap allocs on fixed tuples/arrays; `(sync ta, sync tb)` remains sequential left-to-right).
   - **No silent item-discarding in plain sync `fn`:** Inside a plain sync `fn`, `sync` / `.await` requires the `Syncable`'s yield type to match `TaskSugar`'s wait type (`TaskWait`, resolved from `KEY_SUGAR_TASK_TYPE` — zero hardcoded type name); `sync myGen` / `sync myFlow` in plain sync `fn` is rejected with a clear compile error directing users to `loop` (while `sync subGen` / `subGen.await` inside a matching `gen`/`flow` continues to forward yields cleanly).
   - **Platform note for sync-context driving:** On C11 / LiteVM / WASI, `sync` in a plain sync `fn` drives any async op (files, sockets, timers, `join`, `race`, channels) to completion on a local event loop. On Browser WASM (single-threaded JS main thread without JSPI/Worker), non-blocking / in-memory / `[no-suspend]` tasks complete immediately, while hitting a real browser-pending JS Promise reports a clear runtime error (browser entrypoints use `async fn main()`).

3. **Algebraic 2×2 Nesting Law (Exact Inverse Pair `async` ↔ `sync`, Zero Deadlock):**
   - **`async <E : R>`** always produces **`Task<R>`** (adds one lazy layer, never flattens).
   - **`sync <T : Task<R>>`** (≡ `<T>.await`) always resolves **`Task<R>` → `R`** (normal type error if `<T>` is not `Syncable`/`Awaitable`, e.g., `sync 42` or `sync (sync fetch(url))`).
   ```lite
   // Plain sync fn:
   u := sync fetchUser(id)!;                     // drives locally -> User
   (a, b) := sync (ta, tb);                      // runs ta & tb concurrently -> (A, B)
   dash := sync async { u := sync f().await; ... }; // sync + async composes cleanly

   // Inside async fn:
   u := sync fetchUser(id)!;                     // suspends cooperatively -> User
   posts := fetchUser(id).await!.loadPosts().await!; // postfix chaining (identical semantics)
   t := async { sync fetchUser(id)! };           // t : Task<User ! Error> (lazy child task, no flattening)
   ```

4. **Wave 15.5 Edge-Case Confirmations, Law 0 Grouping & Formatter Policy:**
   - **Uniform `sync` block = expression (`sync { ... }`):** Because `{ ... }` is an ordinary block expression evaluating to a `Syncable` (e.g. `sync { if cached { fetchCache() } else { fetchNet() } }`), `sync` has zero special block-only rules or bare-`return` divergence.
   - **Uniform omitted-type `Unit` default:** Omitting `: Y` on `gen fn()` / `flow fn()` defaults to `Unit` (`GenSugar<Unit>` / `FlowSugar<Unit>`, e.g., `gen fn() { yield; }`), matching `async fn()` defaulting `: R` to `Unit`.
   - **Targeted `task { ... }` migration diagnostic:** When `task { ... }` appears in expression position (not a record literal `task { a = 1 }` or `if task { ... }`), emit `"task { ... } was retired in favor of async { ... }"`.
   - **Law 0 (`else` grouping):** Exact same rule as `try` and `comptime` — bare `sync op() else { ... }` / `async op() else { ... }` / `gen op() else { ... }` / `flow op() else { ... }` are parse errors requiring explicit grouping (`(sync op()) else { ... }` vs `sync (op() else { ... })`).
   - **Formatter:** Preserves whichever spelling the author wrote (`sync expr` vs `expr.await`, `async fn` vs `fn(): Task<R>`, `gen loop` vs `gen { loop ... }`, matching `T!` vs `Result<T, Error>` and `T?` vs `Option<T>`).

---

## Detailed Reference Archive: The 3 Concurrency Worlds (For Future Architecture Decisions)

Recorded here in full so Lite's long-term concurrency alternatives never need to be re-derived from scratch:

### World 1 — Explicit `sync` / `.await` + Lazy `Task<R>` + Uniform `async`/`sync`/`gen`/`flow` Sugar *(Locked Today)*
- **Model:** `async fn(X): R` is pure sugar for `fn(X): TaskSugar<R>` (`{ async { body } }`). Calling an `async fn` creates a lazy stack-stored `Task<R>` without starting it; unified `sync <expr>` (≡ `<expr>.await`) cooperatively suspends inside `async`/`flow`/`gen` and locally drives a `Task`/`Syncable` to plain `R` via a hidden `#intrinsic` hook in plain sync `fn` (zero public `runSync`).
- **Strengths:**
  - Every suspension, interleaving, and cancellation point is visible at `sync` / `.await` (consistent with Lite's explicit `!` and `mut`).
  - Zero extra callable color (`async fn(X): R` ≡ `fn(X): Task<R>`), 1-slot vtables, clean C-ABI function pointers, 1× code size.
  - Concurrent fan-out needs zero wrappers (`sync (f(), g())` / `(f(), g()).await` via pure-Lite container `Syncable`).
  - 100% explicit Browser WASM / `#export` boundary (`Task<R>` → JS `Promise<R>`, plain `R` → synchronous JS call).
  - `[no-suspend]` elision + `#inline(.Always)` color-polymorphic HOFs + unified `sync` eliminate most coloring friction while preserving zero rework on Plan 7 (`Stages C0–C5`) and [Topic 018](./018-standard-abstract-io.md).
- **Tradeoffs:**
  - Sequential async code carries `.await` at each wait point.
  - Stream contracts distinguish `SyncReader`/`AsyncReader` (`readSync`/`readAsync`) explicitly (also preventing silent blocking OS syscalls inside async executors).

### World 2 — Kotlin-Style Colored `async fn` (No `.await`) *(Not Selected)*
- **Model:** `async fn(X): R` is a distinct colored callable type (`async fn(X): R` ≠ `fn(X): Task<R>`, like Kotlin `suspend fun`). Inside `async` or `sync { ... }`, calling an `async fn` suspends sequentially without `.await`; creating a concurrent `Task<R>` handle requires explicit `async { f() }`.
- **Strengths:**
  - Zero `.await` noise on sequential code (`a := f()!; b := g(a)!;`).
  - Browser WASM / `#export` boundary stays explicit via the `async fn` signature.
- **Tradeoffs:**
  - Introduces a second callable type color (`async fn` ≠ `fn(): Task<R>`) and still requires sync vs. async interface methods.
  - Suspension and cancellation points are invisible in plain source text (requiring IDE gutter icons to spot interleaving hazards).
  - Concurrent fan-out requires wrapping every branch (`join(async { f() }, async { g() })`).

### World 3 — Colorless Execution-Model Scopes (`sync` = Serial / Join, `async` = Non-Blocking `Task<R>`, Dual-Specialized Stackless Compiler) *(Archived Future Horizon)*
- **Core Concept:** Strip away function coloring completely and define `sync` and `async` purely as **execution-model scopes** controlled by the caller (mirroring Lite's `Panic` / `try` model):
  - **`sync` (default):** Execute each operation serially, one after completion of the other → produces plain `R`. On a `Task<R>` (or tuple of tasks), `sync t` / `sync (t1, t2)` waits and returns plain values.
  - **`async`:** Execute **without blocking the parent scope** → produces a structured `Task<R>` handle whose `Drop` automatically cancels the in-flight operation if the parent exits early (`return`, `!`, `break`)!
  - **Example:**
    ```lite
    fetchUser := fn(id: Int): User ! Error {
        raw := http.get("/users/" + id.toText())!;
        User.fromJson(raw)!
    };
    u1 := fetchUser(1)!;                  // serial (sync)
    t1 := async fetchUser(1);             // non-blocking Task (eager 1st-step OS Submit!)
    t2 := async fetchUser(2);             // runs concurrently with t1!
    doLocalWork();                        // runs immediately while t1 & t2 are in flight
    (a, b) := sync (t1, t2);              // local poll/kqueue join (0 background executor!)
    ```
- **Compilation Engine (Zero Global Executor, 100% Stackless):**
  - Compiler lazily dual-specializes colorless functions on demand:
    - `f$sync(args): R` (used by normal serial calls: direct OS I/O, 0 coroutine frame, 0 heap alloc).
    - `f$async(args): Task<R>` (synthesized only when reached from `async`: lowers via Plan 7's stackless `Coro` pass with inline child frames and `[no-suspend]` elision for pure callees).
  - Eager first-step Submit on `t := async f()` kicks off non-blocking I/O immediately and returns the stack-stored `Task<R>` without blocking the parent — genuine concurrency on 1 thread with **zero background daemon thread** and **zero heap allocation** (optional multi-core `ThreadPool` only for CPU-bound parallelism).
- **Hard Engineering Tradeoffs Recorded for Future Evaluation:**
  1. **Browser WASM entrypoints & `#export`:** `main()` can auto-compile as `main$async` on Browser WASM (driven by `site/wasm-runtime.ts`'s `Promise.race`), **but** synchronous JS-called `#export` functions and C-ABI callbacks cannot block the JS main thread and require an explicit sync-only check or async-export annotation.
  2. **Vtables, function pointers & code size:** Open bare interfaces invoked inside `async` need 2-slot vtables `(op$sync, op$async)`; C-ABI `fn` pointers remain sync-only; dual-called functions can incur up to 2× code size.
  3. **Implicit suspension & blocking-OS guard:** Suspension/cancellation points are unmarked at call sites (relying on value semantics, no escaping `mut` borrows, `Mutex`/`State.transact`, and `Drop` auto-cancel), and user blocking OS code inside `Reader` still needs protection against stalling sibling tasks in `$async` paths.
  4. **Stdlib simplification upside:** Unifies `SyncReader`/`AsyncReader` into a single `Reader`/`Writer` (`read`/`write`) if ever adopted.

---

## Verification Gate (Locked World 1 Spec)

- Parser, checker, lowering, formatter, `docgen`, `lsp`, VS Code grammar, and `site/highlight.ts` support:
  - `async fn(...)[: R]`, `gen fn(...): Y`, `flow fn(...): Y` across function declarations, lambdas, callable types, and interface method signatures — all desugaring strictly through `$preload.lt`'s `TaskSugar`, `GenSugar`, and `FlowSugar` with zero hardcoded type names.
  - Uniform prefix expressions `async`, `sync`, `gen`, `flow` before `{ ... }`, `loop`, `if`, `match`, and `<expr>` (with Law 0 grouping errors on bare trailing `else`).
  - `task { ... }` retired and migrated to `async { ... }` across `lib/` and tests; `Task<R>` handle noun preserved intact.
  - Algebraic 2×2 tests (`x11: R`, `x12: Task<R>`, `x21: Task<R>`, `x22: Task<Task<R>>`), `sync { ... }` local containment on C11/LiteVM/WASI + cooperative transparency inside `async`/`flow`, explicit `.await` preserved (`sync fetch()` does NOT auto-await), non-`Unit` return rejection on `gen fn` / `flow fn`, and formatter preservation verified across C11, Direct `.wasm`, and LiteVM.
