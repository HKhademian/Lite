# Topic 029 — Parallelism, Threads, Multiprocessing, Sync Primitives (`Mutex`/`RwLock`/`Semaphore`/`Atomic`) & Async/Channel Integration

Status: **Locked (2026-12-09 — Pillar 1 + Phases 0–3 + Phase Z 23-Gem Cross-Language Audit Complete; Parked — Awaiting Owner Signal Before Planner Dispatch)**.

## Standing North Star & Repo Ground Truth (2026-12-08)

- **North Star (Owner Mandate):** Never degrade Lite's **95% (Phase 0 sync) + 4.9% (Phase 1/1.5 coro)** user experience for the **0.1%** (multi-threading / atomics / locks / IPC). Forcing `NoLock` policy boilerplate onto core types (`List`/`Map`/`String`) is **strictly forbidden**; normal internals stay single-threaded in mind with `0%` cost on single-threaded programs.
- **Repo Baseline:**
  - Today's `lib/core/{coro,executor,cancel,host-io,sync,channel,state}.lt` are strictly single-threaded and store state in unsynchronized, append-only leaking module-global `List<Slot>` tables (`wakeHubs`, `execSlots`, `cancelNodes`, `hostDrivers`, `semSlots`, `chanMetas`) — **hard-banned by owner** ("absolutely not acceptable"); must be replaced by self-contained refcounted handles freed deterministically on `Drop`.
  - Pure-Lite `String` (`lib/type/string.lt`, shipped in Wave 14 `076994fa`) carries a global 16-entry `var mut utf8Cache: [Utf8CacheEntry; 16]` for O(N) lexing — **must move to thread-local storage or byte-slice lexing before Phase 2 multi-threading lands**.
  - CoW containers (`String`, `List<T>`, `Map<K, V>`, `Set<T>`) use non-atomic `rc` refcounts (`lib/type/list.lt:39-40`).
  - `lib/core/sync.lt` ships fake single-thread global-table `Atomic<T>` / `AtomicInt` (redundant in Phase 1).
  - `lib/core/host-io.lt` already implements the Submit/Park + `Drop` cancellation protocol (ready for browser JS `Promise` / `AbortController` glue without Asyncify).
  - `lib/core/process.lt` only supports blocking one-shot `run` / `runBytes` / `runStreams` (writing temp files to disk).

---

## Pillar 1 — Thread-Crossing Memory Safety, Biased Sign-Bit RC & Thread-Local Internals (**LOCKED — Owner Accepted 2026-12-08**)

### 1.1 Lean 4 Biased Sign-Bit Reference Counting (`rc: Int`) for CoW Containers
Every CoW header (`String`, `List<T>`, `Map<K, V>`, `Set<T>`) carries a signed 64-bit `rc: Int`:
- **`rc > 0` (`+1, +2, ...`) — Thread-Local (Non-Atomic Fast Path):** Plain `rc += 1` / `rc -= 1` — **0 atomic instructions** for all thread-local allocations, even inside a 64-core multi-threaded program.
- **`rc < 0` (`-1, -2, ...`) — Multi-Threaded Atomic-Shared:** `__atomic_fetch_sub(rc, 1, __ATOMIC_RELAXED)` on retain, `__atomic_fetch_add(rc, 1, __ATOMIC_ACQ_REL) == -1` on release. CoW mutation (`ensureUnique`) sees `rc != 1`, allocates a fresh `+1` thread-local buffer, and atomically releases the old shared buffer.
- **`rc == 0` — Static Immortal (`.rodata` literals):** Skipped on both retain and release.
- **Boundary Transition (`markShared`):** Unique move (`rc == 1`) stays `+1` (O(1) zero-copy transfer). Shared (`rc > 1` or entering `Arc<T>`) flips `rc = -rc` once on the sender before Release fence, enabling zero-copy, race-free `Arc<Config>` field reads across worker threads.
- **Automatic Whole-Program Elision (Zero Flag Friction — Under Phase 2 Detail Check):** When no multi-thread spawn primitive is reachable in the program (or `--threads=off`), the `rc < 0` branch compiles away completely (`0%` overhead).

### 1.2 Structurally Auto-Derived `Sendable` + `Shareable` & `Rc<T>` vs. `Arc<T>`
- **`Sendable`:** Safe to transfer ownership across threads; **`Shareable`:** safe for concurrent read-only access across threads.
- Structurally auto-derived (zero boilerplate on ordinary user records); `Rc<T>` and raw non-owning views/pointers are neither `Sendable` nor `Shareable`; `Arc<T>` requires `T: Sendable + Shareable`; `Mutex<T>`/`RwLock<T>` require `T: Sendable`; exclusive `mut` extends across parallel scopes (except disjoint `mut slice.splitAt(mid)`).

### 1.3 Thread-Local Ambient `context` & Self-Contained Handles
- Each OS thread owns its own lock-free ambient `context` stack (`defaultAlloc`, `defaultOut`, `defaultExec`, etc.).
- Replace all leaking global `List<Slot>` tables (`wakeHubs`, `execSlots`, `cancelNodes`, `hostDrivers`, `semSlots`, `mutexSlots`, `atomicSlots`, `chanMetas`) with self-contained refcounted/`Arc`-backed heap handles freed deterministically on `Drop` (**owner hard ban on append-only global tables**), and move `lib/type/string.lt`'s `var mut utf8Cache: [Utf8CacheEntry; 16]` to TLS or byte-slice lexing before Phase 2.

---

## Progressive UX Ladder (`Phase 0 → Phase 3` — **LOCKED**)

### Cross-Language Benchmark & Lite Cost Targets
- Synthesized best practices from **Kotlin** (structured `coroutineScope` + `CoroutineContext` dispatchers), **Swift** (CoW + `Sendable` + `TaskGroup` + `Actor` — beaten on single-thread cost by Lite's Biased RC), **Rust** (zero-runtime stackless frames, `Send`/`Sync`, `rayon` scoped `splitAt`, futex locks), **Go / V** (`Channel` + `select`, scoped locking), **Odin / C3 / Zig** (zero hidden runtime, thread-local `context`, explicit `Io`/executor separation), avoiding JVM/Go GC+stack-copy overhead and V's heavy OS-thread-only `spawn`.
- **Lite cost ladder:** Phase 0 (`0 B`, `0%` tax) → Phase 1/1.5 (`32–256 B` stackless `Coro` frame, `~2–5 ns` switch, 0 KB executor unless imported, 100% native Direct `.wasm` with 0 Asyncify) → Phase 1.75 (`0 B`/item lock-free slice splits) → Phase 2 (`4 B` futex locks, `4–8 B` `Atomic<T>`, `N_cores` OS worker threads, 0 atomics on thread-local CoW) → Phase 2.5/3 (separate workers/processes).

### Phase 0 — Sync Programming *(95%)*
- Plain `fn`, `var`/`mut`, CoW, `T ! E`, `Drop`, thread-local `context`.
- **Idiomatic `do`-header RAII style across all phases:** `do f := File.open(...)! { ... }`, `do arena := Arena.create() { ... }` (powered purely by `Drop`, zero closure nesting).
- **General Phase 0 building blocks brought back from Phases 1.75–2 (0% ST overhead):**
  - **`#noescape` parameter attribute** (`lib/lite/intrinsic/attrs.lt`, zero new keywords) so everyday callbacks (`List.forEach`, `Map.forEach`, `File.withOpen`, `State.transact`) accept live `[mut acc]` captures cleanly without `#inline(.Always)`.
  - **`Slice.withSplit(mid, fn(mut left, mut right))`:** Disjoint mutable slice splitting usable in plain sync divide-and-conquer / buffer framing as well as Phase 1.75 `Parallel.join`.
  - **`FixedList<T, N>` & `SmallList<T, N>` (`lib/ds/`):** `FixedList<T, N>` (inline `{ len: Int, data: [T; N] }`, `FixedString<N>` = `FixedList<Byte, N>`, 0 heap allocs & 0 pointers — automatically `ShmSafe` in Phase 3 `core/shm`!) and `SmallList<T, N>` (inline up to `N`, spills transparently to heap `List<T>` only if `> N`).
  - **Scratch `Arena` + `context(alloc)` & Lock-Free `ObjectPool<T>`:** Idiomatic `do arena := Arena.create() { context (alloc = arena) { ... } }` per-frame/per-request scratch pattern (Odin/Zig/C3) plus per-thread lock-free `ObjectPool<T>` (Go `sync.Pool`, built on `#local`) for recycling temporary buffers across requests.
  - **`OnceLock<T>` & `LazyLock<T>`:** Safe lazy-initialized module constants (compiles to a plain `inited: Bool` check under ST `--threads=auto`, upgrades automatically to thread-safe in Phase 2).
  - **`#local` / `#shared` scoped locality attributes** recognized early (0-cost no-op in ST builds, letting stdlib modules like `lib/type/string.lt` mark `#local var mut utf8Cache` cleanly from day one).
- **`Module<Contract>` + `distinct module`:** Opt-in for library authors needing zero-byte layout policies (`Cache<NoLock>` = `0B` vs `Cache<OsLock>` = `4B`) or isolated per-subsystem module state — never forced on core containers.
- **Ambient `context(...)`:** Dynamic swapping of execution/runtime policies (`alloc`, `exec`, `io`, `clock`, `cancel`) across call trees without viral generics.

### Phase 1 — Single-Thread Cooperative Concurrency *(4.9% — `Coro`: `Gen`, `Task`, `Flow`)*
- `Gen`, `Task`, `Flow`, `sync`/`async`, `.await`, `.yieldAll`, `Drop` cancellation.
- **General `#noSuspend` type attribute** (brought back from Phase 2 — zero hardcoded guard names in the compiler): prevents holding *any* non-suspendable RAII guard (transaction guard, C-FFI pin, raw slice view, sync lock guard) across a `sync`/`.await` suspension point even on 1 thread.
- Pure-Lite `Executor` (`lib/core/executor.lt`, ~200 LOC, 0 KB if unused); browsers/games can also drive `task.resume(...)` directly from `requestAnimationFrame`.
- **JS `Promise` Integration:** Submit/Park (`lib/core/host-io.lt`) + ~25-line JS trampoline maps Lite `async fn -> Promise<R>`, `flow fn -> AsyncIterable<T>`, and `Drop` cancellation → `AbortController.abort()` (0 Asyncify, 0 JSPI required; tracked in [Topic 030](./030-cross-platform-host-bridges-and-unified-async-abstraction.md)).

---

## Phase 1.25 — Everyday Single-Thread Concurrent `Task` Ergonomics (**LOCKED — Owner Accepted 2026-12-08**)

1. **Unified `sync <expr>` ≡ `<expr>.await` & Container `Syncable` (Amended in [Topic 023](./023-task-fn-and-gen-fn-prefix-sugar.md) ahead of Wave 15.5):**
   - One semantic operation everywhere (`Syncable`/`Awaitable`): cooperatively suspends inside `async`/`flow`/`gen`, drives locally via a hidden `#intrinsic` runner hook in plain sync `fn` (**no public `runSync`**).
   - Precedence: `sync` binds below `.`/`()`/`[]` and above `!`/`?` and binary ops (`u := sync obj.fetchUser(id)!;`). Postfix `<expr>.await` is 1-line sugar for `sync (<expr>)` for smooth chaining (`fetchUser(id).await!.loadPosts().await!`).
   - Pure-Lite `Syncable` conformance on task containers: tuples `(Task<A>, Task<B>, ...)`, named tuples `(u: Task<User>, p: Task<Posts>)`, fixed arrays `[Task<T>; N]`, `List<Task<T>>`, and user records implementing `Syncable<Resolved>` resolve concurrently (`sync (ta, tb)` / `(ta, tb).await` → stack-unboxed, 0 heap allocs on fixed tuples/arrays; `(sync ta, sync tb)` remains sequential).
2. **`Task.*` Combinators & Everyday Cooperative Helpers (`lib/core/task.lt`):**
   - **Wait-all / settled:** `sync (a, b)` / `sync tasks` / `Task.allSettled(...)` — waits for all branches, never short-circuits.
   - **Fail-fast:** `Task.tryAll(a, b)` / `Task.tryAll(tasks)` — takes `Task<T ! E>`s, immediately **drops & cancels** remaining siblings on first `Err`, returns `(A, B) ! E` / `List<T> ! E` (0 heap allocs on fixed arities).
   - **First `Ok` wins:** `Task.anyOk(tasks)` (and fixed-arity) — first `Ok(v)` wins & immediately drops/cancels the rest; returns `Err(List<E>)` only if every branch fails.
   - **First completion wins:** One general **`Task.race(...)`** primitive covering every arity & shape — heterogeneous N-tuples `Task.race(a, b, ...)` returning `Task<(index: Int, value: A | B | ...)>` (where `A | A` normalizes to `A`, stack-unboxed / 0 heap allocs) plus `[Task<T>; N]` / `List<Task<T>>` returning `Task<(index: Int, value: T)>`, immediately dropping/cancelling losers. **`Task.raceEither(a, b): Task<Either<A, B>>`** (`.Left(a) | .Right(b)`) and **`Task.raceAll(...tasks: Task<T>): Task<(index: Int, value: T)>`** are thin convenience forms built directly on `Task.race`.
   - **Deadline, virtual clock & cooperative helpers:** `Task.timeout(duration, task): Task<T ! TimeoutError>`, absolute **`Task.deadline(instant, task)`** & **`Task.sleepUntil(instant)`** (sharing one overall deadline across retries/RPCs), `Task.interval(period)` (drift-free repeating `Flow<Unit>` with `.Skip | .Delay | .Burst`), `Task.sleep(duration)`, `Task.yieldNow()`, `Task.nextFrame()`, **`Task.uncancellable(async fn() { ... })`** (Kotlin `NonCancellable` shield for async cleanup I/O), and **`VirtualClock`** in `context(clock)` (`clock.advance(1.hour)` for sub-millisecond deterministic timer tests).
3. **Uniform `context(waker)` Plumbing & Hard Ban on Leaking Global Runtime Tables:**
   - Retire all raw `PollOut` / `TaskStepFn` callback adapters in `lib/core/task.lt` & `lib/core/executor.lt`. Drivers (`Task.*`, `TaskGroup`, `SingleThreadExecutor`, and later Phase 2 `ThreadPoolExecutor`) bind the active `Waker` in ambient `context` before `task.resume(...)` so every combinator and executor operates directly on real `Task<R>`.
   - **Opaque & non-`pub` runtime plumbing:** Keep `Waker`, `.wake()`, `WakeQueue`, `TaskId`, `ReqId`, and internal refcounted cell backing **non-`pub` / opaque** (never exposed in everyday public APIs), allowing Phase 2 to upgrade internal cells to thread-safe atomic/Biased-RC storage with zero public API breakage.
   - **Hard ban on append-only global slot tables:** Delete `wakeHubs` (`core/coro.lt`), `execSlots` (`core/executor.lt`), `cancelNodes` (`core/cancel.lt`), and `hostDrivers` (`core/host-io.lt`), replacing each with self-contained refcounted handles freed deterministically on `Drop` (with weak/generational `Waker` safety and parent-child detach on `CancelScope` `Drop`).
4. **Structured `TaskGroup` & Per-Task Captured Ambient `context`:**
   - Dynamic fan-out defaults to structured concurrency (`TaskGroup`) — all spawned child tasks are guaranteed awaited or dropped/cancelled on scope exit, with optional **`maxConcurrency = N`** (built-in throttling), failure policy **`onError = .CancelSiblings | .IsolateSiblings`** (Kotlin `supervisorScope`), and optional **`TaskPriority`** (`.High | .Normal | .Low | .Background`, Swift/GCD). Detached background tasks require an explicit `Scope` / `Executor` handle rather than an unowned global `spawn(...)`.
   - **Per-task captured ambient `context`** (brought back from Phase 2): `SingleThreadExecutor`, `TaskGroup`, and later Phase 2 `ThreadPoolExecutor` capture the spawning scope's ambient `context` (`cancel`, `logger`, `alloc`, `clock`) and restore it around each `task.resume(...)` so sibling tasks never bleed `context` changes across `sync` points even on 1 thread.

---

## Phase 1.5 — Single-Thread Coordination Across `sync` / `.await` (**LOCKED — Owner Accepted 2026-12-08**)

All Phase 1.5 coordination primitives share one uniform architecture: **opaque refcounted shared heap cells freed deterministically on `Drop`** (fixing today's broken inline value-copy semantics on `Channel`/`Broadcast`/`State`/`Mutex` and deleting the remaining leaking global tables `semSlots`, `mutexSlots`, `atomicIntSlots`, `chanMetas`, `bcastMetas`, `stateMetas`), **non-`pub` internal `Waker` plumbing**, **mandatory cancellation-safety on `Drop`** (so `Task.race` / `Task.raceAll` act as a zero-lost-message `select`), **0 bytes binary footprint when unused**, and **zero-rewrite upgrade to Phase 2 multi-core** via `context(exec)`:

1. **`CancelScope` & `CancelToken` (`core/cancel`):**
   - Opaque shared node (no `ScopeId` / `cancelNodes` / public `onCancel(waker)`).
   - Child `CancelScope.drop()` cascades cancellation AND detaches O(1) from its parent (zero long-lived server leaks).
   - **`CancelScope.withTimeout(duration)`** / **`CancelScope.withDeadline(instant)`**, typed **`CancelReason`** (`scope.cancel(reason = ...)` / `token.reason: Option<CancelReason>`), composite **`CancelToken.any(...tokens)`** (C# linked tokens), `token.isCancelled`, **`sync token.cancelled(): Task<Unit>`**, ambient **`context(cancel)`** integration, and consistent cancellation checkpoints on async coordination ops (Python Trio rule).
2. **`Channel<T>` — Unified with [Topic 027](./027-abstract-channel-architecture-and-variants.md) (`core/channel`):**
   - Split `(tx, rx)` handles (`Sender<T>` / `Receiver<T>`) backed by one opaque shared cell with live `senderCount`/`receiverCount` — auto-closing on `Drop` when the last sender or last receiver drops (returning unreceived `v` in `Err(SendError.Closed(v))`).
   - Constructors: `Channel<T>.bounded(cap)`, `.unbounded()`, `.rendezvous()`, `.ring(cap, policy)`.
   - Abstract `SendChannel<T>` / `RecvChannel<T>` interfaces (decoupling callers from bounded/unbounded/rendezvous/Phase 2 MPMC/Phase 3 `ProcessChannel<T>`).
   - One unified `tx.send(v)` / `rx.recv()` API (usable in both async & sync code via `sync`, avoiding `sendSync`/`sendAsync` API splitting), alongside non-blocking `trySend`/`tryRecv` and `rx.stream(): Flow<T>`.
3. **`Oneshot<T>`, `Broadcast<T>` & `State<T>`:**
   - **`Oneshot<T>`:** Single-use reply/completion channel `(tx, rx) := Oneshot<T>.create();` where `rx` implements `Syncable<T ! ClosedError>` directly (`val := sync rx!`). Actors compose naturally from `Channel<Cmd>` + `Oneshot<Reply>` + loop task (no `actor` keyword).
   - **`Broadcast<T>`:** 1-to-many hot event stream `(bus, rx) := Broadcast<T>.create(cap)` + `bus.subscribe()`; `sync rx.recv()` returns dedicated enum **`.Item(v) | .Lagged(count) | .Closed`**, unsubscribing on `Drop`.
   - **`State<T>`:** Reactive latest-value watch cell (`get`, `set`, `Equatable`-based `setIfChanged`, `update`, non-yielding `transact`, `sub := state.subscribe()` + `sync sub.changed()`), auto-pruning dropped subscribers.
4. **Cooperative Async Locks, Gates & Single-Flight (`core/sync`):**
   - **`AsyncMutex<T>`** (owns `T` inside shared cell; `do mut g := sync m.lock() { ... }`, `withLock`/`withLockAsync`, plus deadlock-free **`AsyncMutex.lockAll(a, b)`**), **`AsyncRwLock<T>`** (writer-fair multi-reader / single-writer across `sync`), **`AsyncSemaphore`** (`acquire`/`tryAcquire`/`withPermit` + `Drop` `Permit`). *(Plain `Mutex<T>` / `RwLock<T>` / `Semaphore` remain reserved for Phase 2's non-suspending 4-byte futex locks.)*
   - **`AsyncEvent` & `Notify`** (~30 LOC lightweight payload-free readiness gate & 1/all wake signal), **`AsyncOnce<T>`** (lightweight single-flight async lazy init — runs in Caller #1's task frame with 0 extra spawn, retries on `Err`/cancellation), and **`AsyncBarrier`** (0-footprint when unused).
5. **`Flow<T>` Async Stream Combinators (`core/flow`):**
   - Pure-Lite `merge`, `buffer`, `debounce`, `throttle`, and `takeUntil` composing seamlessly with `Channel.stream()`, `Broadcast`, and `Task.interval`.
6. **Low-Level Intrinsics — 0 New Magic + Minimal `lib/lite/intrinsic/atomic.lt`:**
   - Every primitive above (`CancelScope`, `TaskGroup`, `Channel`, `Oneshot`, `Broadcast`, `State`, `AsyncMutex`/`AsyncRwLock`/`AsyncSemaphore`/`AsyncEvent`/`Notify`/`AsyncOnce`/`AsyncBarrier`, `Flow` combinators) is **100% pure Lite** with **0 new compiler intrinsics** and **0 new syntax sugar**.
   - Replace today's broken global-table `AtomicInt` and value-copy `Atomic<T>` in `lib/core/sync.lt` with **real inline, move-only `Atomic<T>`** (for 1/2/4/8-byte scalars, pointers, and fieldless enums — zero hidden lock fallback) built on a minimal Layer 0 **`lib/lite/intrinsic/atomic.lt`** (`#intrinsic(.Op.AtomicLoad|Store|Swap|Cas|FetchAdd|FetchAnd|FetchOr|Fence)`, matching `lib/lite/intrinsic/mem.lt`). Lowers to plain non-atomic memory ops (`0%` tax) on single-threaded builds and real C11 `<stdatomic.h>` / WASM `memory.atomic.*` in Phase 2.

---

## Phase 1.75 — Scoped Lock-Free Data Parallelism (**LOCKED — Owner Accepted 2026-12-09**)

1. **Zero-Magic Public Architecture (`ParallelPool` + Ambient `Parallel.*`):**
   - **`ParallelPool`** is the real provider (no leaking global singleton; independent pools like `ParallelPool.create(threads = 4, name = "assets")` and `ParallelPool.sequential()` coexist cleanly and join/free workers on `Drop`).
   - One lazy default pool lives in ambient `context.pool` (all hardware cores on native MT; sequential inline execution on 1-thread WASM / `-Odev` / `--threads=off`). **`Parallel.*`** are thin 1-line wrappers forwarding to `context.pool.*` — so users get zero-config defaults (`Parallel.map`), explicit pool handles (`pool.map`), per-call knobs (`minChunk`, `chunkSize`), AND scoped ambient overrides (`context (pool = ...)`) with zero duplication.
   - Passes the First Rule of Thermo-Lite-Dynamics: any 3rd-party library can implement an equivalent `MyParallel` using only public Lite primitives (`Thread.spawn`, `Atomic<T>`, `mut slice.withSplit`, `#noescape`, `Sendable`/`Shareable`, `context`) — **zero** compiler special cases for `Parallel`.
2. **Everyday Lock-Free Data-Parallel Surface (100% Pure Lite over `join` + `withSplit`):**
   - **Core primitives:** `join(a, b)` (stack-allocated Chase-Lev work-stealing job, 0 heap allocs per `join`), `scope(fn(s: mut ParallelScope))`.
   - **Collection & kernel ops:** `map`, `forEach`, `forEachChunk`, deterministic index-tree **`reduce`** (bit-identical `Float` reductions across 1, 4, or 16 cores), **`sort(mut slice)`**, **`scan`** (parallel prefix sum), and GPU-shaped indexed `dispatch(count, params, mut out, kernelFn)` (with automatic `minChunk` cutoff & `>= 64B` cache-line chunk alignment).
   - **Fallible short-circuiting (`T ! E` + `context(cancel)`):** `tryMap`, `tryForEach`, `tryForEachChunk`, `tryReduce`, `tryScope` — flips an internal atomic stop flag on first `Err` (or cancel) so unstarted chunks bail out immediately.
   - **Async-to-CPU offload bridge (`joinAsync`, `mapAsync`, `runAsync`):** Submits CPU closures to `ParallelPool` and returns a `Task<...>` so `async fn` callers suspend cooperatively without stalling the event loop.
3. **Airtight Soundness Without Rust Lifetimes (`#noescape` + `withSplit`):**
   - **General `#noescape` parameter attribute** (zero new keywords, declared in `lib/lite/intrinsic/attrs.lt`, generalizing `Plan 12 Stage S4.2`'s non-escaping `[mut x]` capture check for any callback API: `List.forEach`, `Mutex.withLock`, `Slice.withSplit`, `Parallel.join`, `Parallel.scope`).
   - **Sync `join`/`scope`** take `#noescape` closures (guaranteed join-before-return even on panic/error → `[mut left]` stack borrows are 100% sound; `mut data.withSplit(mid, fn(mut left, mut right) { ... })` guarantees disjoint mutable halves without Rust `'a` lifetimes; `Slice<T>` stays non-`Sendable` globally).
   - **Async `joinAsync`/`mapAsync`** omit `#noescape` on their closure parameters → Lite's existing closure checker automatically rejects `[mut local]` stack borrows and requires owned `Sendable` snapshot captures (`[cfg, chunk]` — O(1) zero-copy via Biased Sign-Bit RC, safe on `return`/`Task.timeout`/`Drop` with non-blocking cancellation).

---

## Phase 2 — Multi-Threading & Shared-Memory Multi-Core (**LOCKED — Owner Accepted 2026-12-09**)

1. **Minimal Layer 0 Intrinsics (Zero Magic — All Higher Primitives 100% Pure Lite):**
   - Builds on Phase 1.5's `lib/lite/intrinsic/atomic.lt` (8 raw atomic ops) with only ~7 tiny Layer 0 additions:
     - `atomicWait`, `atomicNotifyOne`, `atomicNotifyAll` (`futex` / `os_sync_wait_on_address` / `WaitOnAddress` / WASM `memory.atomic.wait32`/`notify`) + `spinHint` (`#intrinsic(.Op.SpinHint)` → `x86 pause` / `ARM64 yield`).
     - `lib/lite/intrinsic/thread.lt`: `threadSpawn`, `threadJoin`, `threadCurrentId`, `hardwareConcurrency` (`pthread` / Win32 threads / WASM SharedArrayBuffer workers).
   - Every higher primitive (`Mutex`, `RwLock`, `Semaphore`, `CondVar`, `Barrier`, `Latch`, `OnceLock`, `LazyLock`, `SpinLock`, `Arc`, `Channel`, `ThreadPoolExecutor`, `ParallelPool`) is **100% pure Lite**.
2. **Pillar 2 — Fast Inline Sync Locks, `#noSuspend`, `do`-Header Blocks & 3-Mode Poisoning:**
   - **Inline, move-only 4-byte futex locks (`Mutex<T>`, `RwLock<T>`, `Semaphore`):** Non-reentrant (preserving exclusive `mut` soundness); embed directly inside structs with zero extra indirection (`Server { stats: Mutex<Stats>, cache: RwLock<Cache> }` under one `Arc<Server>`), paired with pure-Lite standalone convenience aliases (`ArcMutex<T>`, `ArcRwLock<T>`, `ArcAtomic<T>`), deadlock-free pointer-ordered **`Mutex.lockAll(a, b)`** (Vlang `lock a, b`), and timed **`tryLockFor(duration)`** / **`tryAcquireFor(duration)`** (C3/C++/Java, over existing `atomicWait(..., timeoutNs)`).
   - **General `#noSuspend` guard attribute** (brought back to Phase 1, zero hardcoded `"MutexGuard"` name in the compiler): holding any `#noSuspend` guard (`MutexGuard`, `RwLockGuard`) across a `sync`/`.await` suspension point is a **compile error on BOTH single-thread and multi-thread executors** (beating Rust's single-thread deadlock gap!).
   - **`do`-header blocks as primary idiomatic style** across all phases (`do mut g := stats.lock() { ... }`, `do _p := sync limit.acquire() { ... }`, `do mut g := sync conn.lock() { ... }` — powered purely by `Drop`, alongside optional `withLock`).
   - **3-mode 0-extra-byte poisoning policy** (1 bit packed inside the 32-bit futex state word):
     - `m.lock(): MutexGuard<T>` — clean default (0 `!` noise), panics on poison (`PoisonPanic`, catchable via `try`) to prevent silently reading half-updated corrupted state.
     - `m.lockChecked(): MutexGuard<T> ! PoisonError` — explicit fallible recovery (+ `m.clearPoison()`).
     - `m.lockUnchecked(): MutexGuard<T>` — explicitly ignores poison for simple counters/caches.
   - **Pure-Lite extras:** `SpinLock`, `OnceLock<T>`, `LazyLock<T>`, `CondVar` (`wait(mut guard)` + `waitTimeout(mut guard, duration)`), `Barrier`, `Latch`, **`Weak<T>` / `RcWeak<T>`** (`arc.downgrade()` → `weak.upgrade(): Option<Arc<T>>`, breaking cycles cleanly) + **`Arc.makeMut(mut arc)`** (CoW on `Arc`), **`CachePadded<T>`** (`#align(CACHE_LINE_BYTES)` — 64B x86 / 128B Apple Silicon against false sharing), and **`StripedCounter`** (Java `LongAdder` over per-core `CachePadded<Atomic<Int>>`).
3. **Scoped `#local` / `#shared` Storage Policy (Safe Across Project, Module & Subscope):**
   - Two explicit locality attributes: **`#local`** (thread-local storage; collapses to 0-overhead static global in single-threaded builds) and **`#shared`** (process-wide shared across all threads; **always enforces `Shareable`** in MT builds — `Atomic`/`Mutex`/`RwLock`/`OnceLock`/`LazyLock` pass with zero noise, while unsynchronized mutable `var` is a hard compile error).
   - **Scoped policy switching (zero new syntax — reuses Topic 006 attributes + Topic 010 file-level `module;`):** Default is checked `#shared` (bare `var` works freely in 1-thread programs and errors cleanly in MT programs telling you to choose `#local` or `Atomic`/`Mutex`). Any project (`lite.lt`), file module (`#local @myOptionalModuleTag module;`), inline module (`#shared module { ... }`), or subscope can switch its default and override inner declarations/subscopes without ever weakening race safety.
4. **Threads, `ThreadPoolExecutor`, Task-Propagating `context` & Unified MPMC `Channel<T>`:**
   - **Raw OS threads:** `Thread.spawn` (optional `name`, `stackSize`) → `JoinHandle<R>`, `Thread.scope` (using `#noescape` for safe stack borrowing), plus `Thread.availableParallelism()`, `Thread.current()`, `Thread.yieldNow()`, `Thread.sleep(d)`, and pure-Lite **`Thread.park()` / `Thread.unpark(handle)`**.
   - **`ThreadPoolExecutor`** implements the exact same abstract `Executor` contract as `SingleThreadExecutor` (`context(exec = pool)` upgrades Phase 1.5 async code to multi-core), plus `Task.spawnBlocking` (non-`#noescape`, owned `Sendable` captures).
   - **Task-propagating ambient `context`:** `ThreadPoolExecutor` / `TaskGroup` capture the spawning scope's ambient `context` (`cancel`, `alloc`, `logger`, etc.) and restore it around each `task.resume(...)` even as a task hops across worker threads (matching Kotlin `CoroutineContext` / C# `AsyncLocal`).
   - **Unified MPMC `Channel<T>`:** Same Phase 1.5 public API (`(tx, rx)`, `sync tx.send`, `sync rx.recv`, `SendChannel`/`RecvChannel`); internal opaque cell guards its ring with a 4B inline lock and wakes either `Waker` (async task) or futex (OS thread) — bridging Thread↔Thread, Task↔Task, and Thread↔Task (and eliding all locking on ST `--threads=auto` builds!).
5. **Biased Sign-Bit RC Mechanics (`--threads=auto|on|off`):**
   - `auto` (default): elides `rc < 0` completely when `threadSpawn` is unreachable (`0%` ST cost, 0 flags). `off`: compile error if `threadSpawn` is reachable. `on`: always emit Biased RC (for MT-exported shared libraries).
   - `markShared` flips `rc = -rc` recursively on shared crossings (`rc > 1` or entering `Arc`), stopping at `<= 0` (cycle-free DAG); unique moves (`rc == 1`) stay `+1` (O(1) zero-copy). `lib/type/string.lt`'s `utf8Cache` becomes `#local` before Phase 2 ships.

---

## Phase 2.5 — Isolated Shared-Nothing Workers (**LOCKED — Owner Accepted 2026-12-09**)

1. **Why Phase 2.5 Exists (Shared-Nothing Isolation Across Browser, Native & Remote):**
   - Strictly shared-nothing message passing (`Worker<Req, Res>`): runs multi-core on **every browser** via standard Web Workers (`postMessage`, **zero `SharedArrayBuffer` / COOP-COEP headers required**), identically on native OS threads, crash-isolated child processes (`.Process`), deterministic 1-thread tests (`.Inline`), and remote/GPU RPC services (`.Remote`) — with zero locks, zero `Arc`, and zero data races possible by construction.
2. **Everyday Ergonomic Surface (100% Pure Lite over `WorkerTransport`):**
   - **Stateless request/reply (`Worker.handler<Req, Res>`):** 90% case (`do w := Worker.spawn(resizer)! { out := sync w.call(req)!; }`).
   - **Stateful / streaming (`Worker.define<Req, Res>`):** Private mutable state inside the worker (zero locks!), exposing the exact same `SendChannel` / `RecvChannel` contracts as Phase 1.5 (`sync w.send(msg)!`, `sync w.recv()`).
   - **Batch fan-out (`WorkerPool<Req, Res>`):** Same high-level `sync pool.map(items)!` / `sync pool.tryMap(items)!` ergonomics as `ParallelPool` (async over messages, with optional `restartOnCrash = true`).
   - **Stable worker identity (`#worker("name")`):** Ordinary Topic 006 attribute registering a stable entrypoint ID (zero new keywords) so `Worker.spawn(...)` and `Worker.connect(transport, "name")` share one compile-time contract across thread, Web Worker, process, and remote transports.
3. **Zero-Copy Transfer, Shared `Codec` & Fault Isolation:**
   - **Native thread backend:** O(1) ownership move via Biased Sign-Bit RC (**0 serialization, 0 bytes copied**).
   - **Browser Web Worker backend:** `Bytes` / typed buffers move via JS **Transferables** (`postMessage(msg, [buf])`, 0-copy transfer!), while structured records use a lightweight binary `Codec` (coordinated with [Topic 030](./030-cross-platform-host-bridges-and-unified-async-abstraction.md)).
   - **`.Process` / `.Remote` backends:** Share the exact same `Codec` interface (`BinaryCodec` / `JsonCodec`) as Phase 3's `ProcessChannel<T>`.
   - **Fault isolation, drain & supervision:** Worker panic, crash, OOM, or disconnect surfaces cleanly as `Err(WorkerError.Crashed | .Disconnected | .CodecError)` — never crashing the caller. `Drop` / `sync w.drain()` shuts down gracefully after the current item; `w.terminate()` forcefully kills a stuck worker; **`sync w.exited(): Task<ExitReason>`** monitors worker exit non-destructively (Erlang `monitor`); `WorkerPool` supports **`RestartPolicy`** (`.Never | .Bounded(maxRestarts, window)`) to prevent crash-restart storms.
   - **GPU split:** Coarse remote/local GPU service & ML batch inference fit `Worker<Req, Res>`; bulk 1M-thread compute shaders fit Phase 1.75 `Parallel.dispatch` → Phase 4 `#kernel`.
4. **Cross-Phase Module-as-Worker Vision → Queued [Topic 033](./033-worker-modules-and-location-transparent-services.md):**
   - Putting `#worker` directly on a Lite `module` (`#worker("image.resize") module;`) to auto-generate typed `sync w.method(...)!` proxies, tree-shaken Web Worker `.wasm` bundles, separate-process services, and location-transparent remote modules spanning all phases is tracked as its own dedicated queued topic ([Topic 033](./033-worker-modules-and-location-transparent-services.md)) built cleanly over Phase 2.5 Layer 1 + [Topic 022](./022-comptime-module-blocks.md).

---

## Phase 3 — Multiprocessing & IPC (**LOCKED — Owner Accepted 2026-12-09**)

1. **Thread-Safe `Process.run` & Live Streaming `ChildProcess` (`core/process`):**
   - **Retire legacy global staging & temp files** (`procReset`/`procPushArg`/`procLastStdout` and temp-file `runBytes` in `lib/core/process.lt`) in favor of thin handle-based Layer 0 host ops (`procSpawn` via `posix_spawn` / `CreateProcess` — **never** unsafe POSIX `fork()`!, `procWait`/`procTryWait`, `procSignal`/`procKill`, `pipeCreate`, `shmOpen`/`shmMap`/`shmUnmap`).
   - **One-shot `sync Process.run(...)!`:** Thread-safe, zero temp files, works in both sync `fn` and `async fn` via `sync`, composes directly with `Task.timeout` and `CancelScope`.
   - **Live `ChildProcess` (`Process.spawn`):**
     - `Stdio` modes: `.Inherit | .Pipe | .Null | .File(f)` (streaming Topic 018 `stdin`/`stdout`/`stderr` pipes, zero temp files).
     - **`killOnDrop = true` by default** (structured cleanup on early return, `!`, or `Task.timeout` — zero orphan/zombie children!), with explicit **`child.detach()`** for daemons that should outlive the parent, optional **`killTree = true`** (POSIX process group / Windows Job Object), and **`envClear = true`** (scrubbing inherited parent secrets for untrusted subprocesses).
     - `child.pid`, `child.kill()`, `child.signal(.Term | .Int | .Kill)`, `child.tryWait()`, `sync child.wait()!`, shell-free `Process.pipe(cmd1, cmd2)`, **`Signal.shutdownScope()`** (`SIGINT`/`SIGTERM` → `CancelScope` graceful shutdown), and cross-process **`FileLock`** (`do _lk := FileLock.exclusive(path)! { ... }` via `flock`/`LockFileEx`).
2. **Typed Cross-Process IPC (`ProcessChannel<T>`):**
   - Shares the exact same `SendChannel<T>` / `RecvChannel<T>` contracts from Phase 1.5 over inherited OS pipes, Unix domain sockets, or Windows named pipes + `Codec` (`BinaryCodec` / `JsonCodec`) — directly backing Phase 2.5's `Worker.spawn(..., backend = .Process)`.
3. **Opt-In Zero-Copy Shared Memory (`core/shm` — 0 B Footprint Unless Imported):**
   - **Tier 1 (Flat / pointer-free records — 0 copies):** `FixedList<T, N>` (Phase 0 `lib/ds/`) and runtime-sized `BoundedList<T>` / `SharedRing<T>` directly over `SharedMem` buffers (`{ len, cap, data[..] }`, zero pointers).
   - **Tier 2 (Variable-length strings & nested lists in shared RAM):** Pure-Lite **`OffsetPtr<T>`** (base-relative byte offset, ASLR-safe across OS virtual address spaces), **`ShmArena`**, **`ShmString`**, and **`ShmList<T>`**, guarded by auto-derived compile-time **`ShmSafe`** (rejecting ordinary `RawPtr`/`String`/`List` at compile time so Process-A addresses can never leak into shared RAM!).
   - **Tier 3 (Arbitrary ordinary Lite `List<Record>`):** `ProcessChannel<T>` over a shared-memory ring transport (`BinaryCodec`, ~10–30 GB/s).
4. **Future Phase 4 — GPU Compute → Queued [Topic 034](./034-gpu-compute-kernels-and-dispatch.md):**
   - Pure `#kernel` functions lowered from LiteMIR → WGSL (WebGPU) / SPIR-V (Vulkan) / MSL (Metal) and dispatched via `Parallel.dispatch` / `ComputeDevice` returning a standard Submit/Park `Task` are split cleanly into dedicated queued [Topic 034](./034-gpu-compute-kernels-and-dispatch.md).

---

## Phase Z — Cross-Language Gem Audit Summary (**COMPLETE — 2026-12-09**)

All **23 zero-magic pure-Lite gems** audited across **Rust, Swift 6, Kotlin, Go, Zig, Odin, C3, V (Vlang), C++20/23, Java 21+ (Loom), C# (.NET), Erlang/Elixir, Python (Trio), and Dart** have been folded into Phases 0–3 above (0 bytes binary footprint when unused, zero extra compiler special cases):
- **Phase 0:** `SmallList<T, N>`, scratch `Arena` + `context(alloc)` idiom, lock-free per-thread `ObjectPool<T>` (Go `sync.Pool`).
- **Phase 1 / 1.25:** `Task.deadline` / `Task.sleepUntil`, `VirtualClock` in `context(clock)`, `Task.uncancellable`, `TaskGroup` `onError = .IsolateSiblings` (Kotlin `supervisorScope`) & `TaskPriority` (Swift/GCD).
- **Phase 1.5:** `CancelScope.withTimeout` / `withDeadline`, `CancelReason`, `CancelToken.any(...tokens)`, `TaskGroup(maxConcurrency = N)`, `AsyncMutex.lockAll(a, b)`, consistent cancellation checkpoints (Trio).
- **Phase 1.75:** `Parallel.sort(mut slice)`, `Parallel.scan`, guaranteed deterministic index-tree `Parallel.reduce`.
- **Phase 2:** `Weak<T>` / `RcWeak<T>` + `Arc.makeMut`, `CachePadded<T>`, `StripedCounter` (Java `LongAdder`), `Thread.park` / `unpark`, deadlock-free `Mutex.lockAll(a, b)` (Vlang), timed `tryLockFor` / `tryAcquireFor` (C3/C++/Java).
- **Phase 2.5:** `sync w.drain()` vs `w.terminate()`, `RestartPolicy.Bounded`, non-destructive `sync w.exited()` monitor (Erlang).
- **Phase 3:** `Signal.shutdownScope()`, `envClear = true`, cross-process `FileLock`.

*Status: Fully locked and parked — awaiting explicit Owner signal before dispatching to Planner.*
