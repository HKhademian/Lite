# Topic 029 — Parallelism, Threads, Multiprocessing, Sync Primitives (`Mutex`/`RwLock`/`Semaphore`/`Atomic`) & Async/Channel Integration

Status: **In Discussion — Pillar 1 Locked & Reported (2026-12-08); Pillars 2–5 Open / In Discussion (NOT locked)**.

## Repo Ground Truth Baseline (2026-12-08)

- Today's `lib/core/sync.lt`, `lib/core/channel.lt`, `lib/core/cancel.lt`, and `lib/core/state.lt` are strictly single-threaded and store state in **unsynchronized module-global `List<Slot>` tables** (`semSlots`, `chanMetas`, `cancelNodes`) that also never reclaim freed slots — an immediate data race + leak under OS threads.
- CoW containers (`String`, `List<T>`, `Map<K, V>`, `Set<T>`) use non-atomic `rc` refcounts (`lib/type/list.lt:39-40`).
- `lib/core/process.lt` only supports blocking one-shot `run` / `runBytes` / `runStreams` (no live `ChildProcess`, streaming pipes, `waitAsync`, or typed IPC).
- No hardware atomic intrinsics (`<stdatomic.h>` / WASM atomics) or `Sendable` / `Shareable` / `Arc<T>` contracts exist yet.

---

## Pillar 1 — Thread-Crossing Memory Safety, Biased Sign-Bit RC & Thread-Local Internals (**LOCKED — Owner Accepted 2026-12-08**)

### Core Guiding Principle
> **Normal internals stay single-threaded in mind.** Single-threaded code (even inside a multi-threaded process!) pays **zero atomic instruction cost** on thread-local values; crossing a thread boundary automatically transitions shared values to thread-safe atomic ownership, and single-threaded builds (`--threads=off` / default WASM) compile away multi-thread branches completely (`0%` overhead).

### 1.1 Lean 4 Biased Sign-Bit Reference Counting (`rc: Int`) for CoW Containers (`String`, `List<T>`, `Map<K, V>`, `Set<T>`)
Every CoW header already carries a signed 64-bit `rc: Int`:
- **`rc > 0` (`+1, +2, ...`) — Thread-Local (Non-Atomic Fast Path):**
  - `retain`: plain non-atomic `rc += 1`.
  - `release`: plain non-atomic `rc -= 1`; frees buffer if `0`.
  - **0 atomic instructions** for all thread-local allocations, even inside a 64-core multi-threaded program!
- **`rc < 0` (`-1, -2, ...`) — Multi-Threaded Atomic-Shared:**
  - `retain`: `__atomic_fetch_sub(rc, 1, __ATOMIC_RELAXED)`.
  - `release`: `__atomic_fetch_add(rc, 1, __ATOMIC_ACQ_REL) == -1` → frees buffer.
  - Once flipped negative, `rc` never returns positive; CoW mutation (`ensureUnique`) sees `rc != 1`, allocates a **brand-new thread-local buffer (`rc = +1`)**, and atomically releases the old shared buffer!
- **`rc == 0` — Static Immortal (`.rodata` string literals):** Skipped on both retain and release.
- **Boundary Transition (`markShared`):**
  - When a value crosses a thread boundary (`Thread.spawn`, `Channel.send`, `Arc.create`):
    - **Unique move (`rc == 1`):** O(1) zero-copy ownership transfer — stays `rc = +1` (non-atomic on the receiving thread!).
    - **Shared (`rc > 1` or entering `Arc<T>`):** Sender thread (still the sole thread able to see positive `rc`s!) recursively flips `rc = -rc` once (skipping subtrees already `< 0` in O(1)) before the Release fence publishes the value — enabling **zero-copy, race-free reads** of `String`/`List`/`Map`/`Set` fields out of `Arc<Config>` across arbitrary worker threads!
- **Single-Threaded Build Elision (`--threads=off` / default WASM):** The `if (rc < 0)` branch compiles away completely (**`0%` runtime & size overhead**).

### 1.2 Compile-Time `Sendable` + `Shareable` Contracts & `Rc<T>` vs. `Arc<T>`
- **`Sendable`:** Safe to transfer ownership across thread boundaries.
- **`Shareable`:** Safe for multiple threads to hold concurrent read-only access (prevents smuggling unsynchronized interior-mutable handles into `Arc<T>` or scoped parallel read-borrows!).
- **Structurally auto-derived by the compiler** (matching `Copy`/`Move` — ordinary user records require zero boilerplate `impl`s; only low-level `#extern` / `RawPtr` / `Rc` / `Arc` / `Mutex` stdlib wrappers declare explicit conformance):
  - Scalars, pure value records of `Sendable`/`Shareable` fields, `String`, `List<T>`, `Map<K, V>`, `Set<T>` (when elements satisfy the bound), `Arc<T>` (requires `T: Sendable + Shareable`), `Mutex<T>`/`RwLock<T>` (requires `T: Sendable`), `Atomic<T>`, and thread-safe `Channel` endpoints satisfy `Sendable` + `Shareable`.
  - Single-threaded `Rc<T>` and raw non-owning views/pointers are **neither `Sendable` nor `Shareable`** (compile error if moved into `Thread.spawn` or `Channel.send`).
- **Exclusive `mut` across threads:** Extends Lite's existing single-active-`mut`-grant rule across parallel scopes — two threads can never hold `mut` to the same location (except disjoint `mut slice.splitAt(mid)` in scoped data parallelism).

### 1.3 Thread-Local Ambient `context` & Eliminating Global Slot Tables
- **Thread-local `context` stack:** Each OS thread owns its own ambient `context` stack (`defaultAlloc`, `defaultOut`, `defaultExec`, etc.) — **zero locking** to read ambient `context` inside normal functions.
- **Self-contained handle ownership:** Replace today's leaking, unsynchronized global `List<Slot>` tables (`semSlots`, `mutexSlots`, `atomicSlots`, `chanMetas`, `cancelNodes`) with self-contained refcounted/`Arc`-backed heap handles freed deterministically on `Drop` (works identically in single-threaded and multi-threaded worlds with zero global table contention or slot leaks!).

---

## Remaining Pillars (In Discussion — NOT Locked Yet)

- **Pillar 2 (Active Exploration):** Hardware `Atomic<T>` (`Ordering`: `Relaxed`/`Acquire`/`Release`/`AcqRel`/`SeqCst`) + `atomicWait`/`atomicNotifyOne`/`atomicNotifyAll` (futex/WASM wait), pure-Lite locks (`Mutex`/`RwLock`/`Semaphore`/`CondVar`/`Barrier`/`Latch`/`OnceLock`/`SpinLock`), sync vs. `Async*` lock separation + `Coro` `Waker` integration, and panic poisoning policy (`P3` non-poisoning default + 1-bit `isPoisoned`/`lockChecked()`).
- **Pillar 3 (Queued):** OS `Thread.spawn`, structured `ThreadScope` / `parallelScope` + lock-free `mut slice.splitAt(mid)` data parallelism, multi-core work-stealing `ThreadPoolExecutor` (`context(exec)`), `spawnBlocking`, and Web Workers / WASM threads.
- **Pillar 4 (Queued — unites with [Topic 027](./027-abstract-channel-architecture-and-variants.md)):** Cross-thread & sync↔async MPMC `Channel<T>` (`Sender`/`Receiver`, `Bounded`/`Unbounded`/`Rendezvous`/`Broadcast`), `select`/`race`, and cross-thread `Waker`.
- **Pillar 5 (Queued):** Multiprocessing (`ChildProcess`, streaming sync/async `stdin`/`stdout`/`stderr` pipes via [Topic 018](./018-standard-abstract-io.md), `waitSync`/`waitAsync`, typed IPC `ProcessChannel<T>`, and optional `SharedMem`).
