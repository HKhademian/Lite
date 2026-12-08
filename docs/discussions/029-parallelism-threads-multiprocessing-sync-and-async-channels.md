# Topic 029 — Parallelism, Threads, Multiprocessing, Sync Primitives (`Mutex`/`RwLock`/`Semaphore`/`Atomic`) & Async/Channel Integration

Status: **In Discussion — Pillar 1 (`245f445b`), Phase 1.25 (`b8e598c4`), Phase 1.5 (`9230921b`) & Phase 1.75 Locked (2026-12-09); Phases 2–3 Working Draft & Notes (NOT locked — DO NOT PLAN OR DISPATCH YET)**.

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

## Working Exploration Notes: Progressive UX Ladder (`Phase 0 → Phase 3` + Phase 4 GPU Horizon — **DRAFT, NOT LOCKED**)

### Cross-Language Benchmark & Lite Cost Targets
- Synthesized best practices from **Kotlin** (structured `coroutineScope` + `CoroutineContext` dispatchers), **Swift** (CoW + `Sendable` + `TaskGroup` + `Actor` — beaten on single-thread cost by Lite's Biased RC), **Rust** (zero-runtime stackless frames, `Send`/`Sync`, `rayon` scoped `splitAt`, futex locks), **Go / V** (`Channel` + `select`, scoped locking), **Odin / C3 / Zig** (zero hidden runtime, thread-local `context`, explicit `Io`/executor separation), avoiding JVM/Go GC+stack-copy overhead and V's heavy OS-thread-only `spawn`.
- **Lite cost ladder:** Phase 0 (`0 B`, `0%` tax) → Phase 1/1.5 (`32–256 B` stackless `Coro` frame, `~2–5 ns` switch, 0 KB executor unless imported, 100% native Direct `.wasm` with 0 Asyncify) → Phase 1.75 (`0 B`/item lock-free slice splits) → Phase 2 (`4 B` futex locks, `4–8 B` `Atomic<T>`, `N_cores` OS worker threads, 0 atomics on thread-local CoW) → Phase 2.5/3 (separate workers/processes).

### Phase 0 — Sync Programming *(95%)*
- Plain `fn`, `var`/`mut`, CoW, `T ! E`, `Drop`, thread-local `context`.
- **`Module<Contract>` + `distinct module`:** Opt-in for library authors needing zero-byte layout policies (`Cache<NoLock>` = `0B` vs `Cache<OsLock>` = `4B`) or isolated per-subsystem module state — never forced on core containers.
- **Ambient `context(...)`:** Dynamic swapping of execution/runtime policies (`alloc`, `exec`, `io`, `clock`, `cancel`) across call trees without viral generics.

### Phase 1 — Single-Thread Cooperative Concurrency *(4.9% — `Coro`: `Gen`, `Task`, `Flow`)*
- `Gen`, `Task`, `Flow`, `sync`/`async`, `.await`, `.yieldAll`, `Drop` cancellation.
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
   - **Deadline & cooperative helpers:** `Task.timeout(duration, task): Task<T ! TimeoutError>` (auto-cancels `task` on expiry), `Task.interval(period)` (drift-free repeating `Flow<Unit>` with explicit `.Skip | .Delay | .Burst` missed-tick policy), `Task.sleep(duration)`, `Task.yieldNow()`, `Task.nextFrame()` — all real `async fn`s driven via ambient `context` (clock / I/O driver).
3. **Uniform `context(waker)` Plumbing & Hard Ban on Leaking Global Runtime Tables:**
   - Retire all raw `PollOut` / `TaskStepFn` callback adapters in `lib/core/task.lt` & `lib/core/executor.lt`. Drivers (`Task.*`, `TaskGroup`, `SingleThreadExecutor`, and later Phase 2 `ThreadPoolExecutor`) bind the active `Waker` in ambient `context` before `task.resume(...)` so every combinator and executor operates directly on real `Task<R>`.
   - **Opaque & non-`pub` runtime plumbing:** Keep `Waker`, `.wake()`, `WakeQueue`, `TaskId`, `ReqId`, and internal refcounted cell backing **non-`pub` / opaque** (never exposed in everyday public APIs), allowing Phase 2 to upgrade internal cells to thread-safe atomic/Biased-RC storage with zero public API breakage.
   - **Hard ban on append-only global slot tables:** Delete `wakeHubs` (`core/coro.lt`), `execSlots` (`core/executor.lt`), `cancelNodes` (`core/cancel.lt`), and `hostDrivers` (`core/host-io.lt`), replacing each with self-contained refcounted handles freed deterministically on `Drop` (with weak/generational `Waker` safety and parent-child detach on `CancelScope` `Drop`).
4. **Structured `TaskGroup`:**
   - Dynamic fan-out defaults to structured concurrency (`TaskGroup`) — all spawned child tasks are guaranteed awaited or dropped/cancelled on scope exit. Detached background tasks require an explicit `Scope` / `Executor` handle rather than an unowned global `spawn(...)`.

---

## Phase 1.5 — Single-Thread Coordination Across `sync` / `.await` (**LOCKED — Owner Accepted 2026-12-08**)

All Phase 1.5 coordination primitives share one uniform architecture: **opaque refcounted shared heap cells freed deterministically on `Drop`** (fixing today's broken inline value-copy semantics on `Channel`/`Broadcast`/`State`/`Mutex` and deleting the remaining leaking global tables `semSlots`, `mutexSlots`, `atomicIntSlots`, `chanMetas`, `bcastMetas`, `stateMetas`), **non-`pub` internal `Waker` plumbing**, **mandatory cancellation-safety on `Drop`** (so `Task.race` / `Task.raceAll` act as a zero-lost-message `select`), **0 bytes binary footprint when unused**, and **zero-rewrite upgrade to Phase 2 multi-core** via `context(exec)`:

1. **`CancelScope` & `CancelToken` (`core/cancel`):**
   - Opaque shared node (no `ScopeId` / `cancelNodes` / public `onCancel(waker)`).
   - Child `CancelScope.drop()` cascades cancellation AND detaches O(1) from its parent (zero long-lived server leaks).
   - `token.isCancelled`, **`sync token.cancelled(): Task<Unit>`**, and ambient **`context(cancel)`** integration across `Task.sleep`, `Task.timeout`, `TaskGroup`, and I/O.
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
   - **`AsyncMutex<T>`** (owns `T` inside shared cell; both scoped `withLock`/`withLockAsync` AND RAII `guard := sync m.lock()`), **`AsyncRwLock<T>`** (writer-fair multi-reader / single-writer across `sync`), **`AsyncSemaphore`** (`acquire`/`tryAcquire`/`withPermit` + `Drop` `Permit`). *(Plain `Mutex<T>` / `RwLock<T>` / `Semaphore` remain reserved for Phase 2's non-suspending 4-byte futex locks.)*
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
   - **Collection & kernel ops:** `map`, `forEach`, `forEachChunk`, `reduce`, and GPU-shaped indexed `dispatch(count, params, mut out, kernelFn)` (with automatic `minChunk` cutoff & `>= 64B` cache-line chunk alignment).
   - **Fallible short-circuiting (`T ! E` + `context(cancel)`):** `tryMap`, `tryForEach`, `tryForEachChunk`, `tryReduce`, `tryScope` — flips an internal atomic stop flag on first `Err` (or cancel) so unstarted chunks bail out immediately.
   - **Async-to-CPU offload bridge (`joinAsync`, `mapAsync`, `runAsync`):** Submits CPU closures to `ParallelPool` and returns a `Task<...>` so `async fn` callers suspend cooperatively without stalling the event loop.
3. **Airtight Soundness Without Rust Lifetimes (`#noescape` + `withSplit`):**
   - **General `#noescape` parameter attribute** (zero new keywords, declared in `lib/lite/intrinsic/attrs.lt`, generalizing `Plan 12 Stage S4.2`'s non-escaping `[mut x]` capture check for any callback API: `List.forEach`, `Mutex.withLock`, `Slice.withSplit`, `Parallel.join`, `Parallel.scope`).
   - **Sync `join`/`scope`** take `#noescape` closures (guaranteed join-before-return even on panic/error → `[mut left]` stack borrows are 100% sound; `mut data.withSplit(mid, fn(mut left, mut right) { ... })` guarantees disjoint mutable halves without Rust `'a` lifetimes; `Slice<T>` stays non-`Sendable` globally).
   - **Async `joinAsync`/`mapAsync`** omit `#noescape` on their closure parameters → Lite's existing closure checker automatically rejects `[mut local]` stack borrows and requires owned `Sendable` snapshot captures (`[cfg, chunk]` — O(1) zero-copy via Biased Sign-Bit RC, safe on `return`/`Task.timeout`/`Drop` with non-blocking cancellation).

### Phase 2 — Multi-Threading *(0.1% — Shared-Memory Multi-Core & Sync↔Async)*
- **Minimal Layer 0 intrinsics:** Inline `Atomic<T>` (`Ordering`: `Relaxed`/`Acquire`/`Release`/`AcqRel`/`SeqCst`, C11 `<stdatomic.h>` & WASM atomics) + `atomicWait`/`atomicNotifyOne`/`atomicNotifyAll` (`futex` / `os_sync_wait_on_address` / `WaitOnAddress` / WASM `memory.atomic.wait32`/`notify`).
- **Locks & `Coro` integration (candidates under review):**
  - **L1:** Separate fast 4-byte futex sync locks (`Mutex<T>`, `RwLock<T>`, `Semaphore`, statically rejected across `.await`) + FIFO `Waker`-suspending `AsyncMutex`/`AsyncRwLock`/`AsyncSemaphore` (with optional `lockBlocking()`).
  - **P3:** Non-poisoning `lock()` default (0 `!` boilerplate) + 1-bit `isPoisoned` inside the 32-bit futex state word (0 extra bytes) + `lockChecked(): MutexGuard<T> ! PoisonError`.
  - Pure-Lite extras (0 new intrinsics): `SpinLock`, `OnceLock<T>`, `CondVar`, `Barrier`, `Latch`.
- **Threads, Executors & Unified MPMC `Channel<T>`:** `ThreadPoolExecutor` (`context(exec)`), `spawnBlocking`, `Thread.spawn`/`JoinHandle<R>`, and **one unified MPMC `Channel<T>`** (`Sender`/`Receiver` with explicit `sendSync`/`recvSync` + `sendAsync`/`recvAsync` + `select`) bridging Thread↔Thread, Task↔Task, and Thread↔Task.

### Phase 2.5 — Isolated Shared-Nothing Workers
- `Worker<Req, Res>` typed message-passing isolates — uniform API across Browser Web Workers (`postMessage`, no `SharedArrayBuffer`/COOP-COEP needed), native OS threads, and child processes.

### Phase 3 — Multi-Processing & IPC
- Live `ChildProcess` (`Process.spawn` via `posix_spawn`/`CreateProcess` — **no** POSIX `fork()`!): streaming Topic 018 `stdin`/`stdout`/`stderr` pipes (retiring temp-file `runStreams`), `waitSync`/`waitAsync`, `kill`/`signal`, `killOnDrop` via `Drop`.
- Typed IPC `ProcessChannel<T>` (OS pipes / Unix sockets + `Codec`, sharing `Sender`/`Receiver` shape with Topic 027).
- Opt-in `core/shm` (`SharedMem` + `Atomic` ring for zero-copy huge buffers).

### Future Phase 4 Horizon — GPU Compute *(Candidate Topic 030)*
- Pure `#kernel` functions (flat POD / `Simd` / `SoA` / `Slice` / `Atomic<UInt4>`, no heap growth/recursion/host I/O) lowered from LiteMIR → WGSL (WebGPU) / SPIR-V (Vulkan) / MSL (Metal), dispatched via `context (compute = gpuDevice)` returning a standard Submit/Park `Task` (`join(cpuTask, gpuComputeTask).await`).

---

## Open Items Still Under Exploration (Before Final Lock)

1. Deep-check Phase 2 Biased Sign-Bit RC mechanics (`markShared` graph traversal, C FFI boundary, `--threads=auto|on|off`).
2. Confirm Pillar 2 lock policy (`L1` separate sync vs `Async*`, `P3` non-poisoning + 1-bit `isPoisoned`/`lockChecked()`, guard/`withLock` API).
3. Align [Topic 027 — Abstract `Channel`](./027-abstract-channel-architecture-and-variants.md) with Phase 1.5 / Phase 2 unified MPMC `Channel<T>` & `ProcessChannel<T>`.
4. Finalize JS/WASM `#export async fn` / `#export flow fn` trampoline & Phase 2.5 Web Worker transport contract.
5. Decide whether to split Future Phase 4 GPU Compute into queued **Topic 030**.
