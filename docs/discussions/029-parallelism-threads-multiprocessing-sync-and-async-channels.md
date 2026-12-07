# Topic 029 — Parallelism, Threads, Multiprocessing, Sync Primitives (`Mutex`/`RwLock`/`Semaphore`/`Atomic`) & Async/Channel Integration

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Unifies the multi-core / parallelism horizon (`Plan 7 Stage C7`, `docs/plans/state-machines-and-resumables-plan.md`) with Lite's shipped single-threaded Layer 0 primitives (`lib/core/sync.lt`, `lib/core/channel.lt`, `lib/core/executor.lt`, `lib/core/process.lt`, `lib/core/task.lt`) and [Topic 027 — Abstract `Channel` Architecture & Variants](./027-abstract-channel-architecture-and-variants.md).
- Scope to design when opened:
  - **Execution models & target story:** OS threads & work-stealing `ThreadPool` (C11 / native), Web Workers / WASM threads (`SharedArrayBuffer` / atomics) vs. single-threaded fallback, and OS **multiprocessing** / IPC (`core/process` + message passing).
  - **Memory safety & ownership across threads:** `Sendable` / `Shareable` marker contracts (or value/CoW transfer rules), atomic `Arc<T>` vs. CoW `List`/`Map` refcount safety, and data-race prevention.
  - **Synchronization primitives & memory ordering:** `Atomic<T>` (`Relaxed`/`Acquire`/`Release`/`AcqRel`/`SeqCst`, C11 `<stdatomic.h>` & WASM atomics), `Mutex<T>`, `RwLock<T>`, `Semaphore`, `CondVar`/`Barrier`, scoped RAII lock guards (`Drop`), and deadlock/poisoning policy.
  - **Seamless sync ↔ async integration:** Non-blocking async-aware `Mutex`/`RwLock`/`Semaphore`/`Channel` (never blocking an async executor thread, matching [Topic 018](./018-standard-abstract-io.md)'s sync/async separation), cross-thread `Waker` wakeup, `blocking` offload pool, parallel `splitAt` / structured fork-join (`TaskGroup` / `CancelScope` across threads), and cross-thread/cross-process `Channel` (`Sender`/`Receiver`).
- Awaiting owner pick to open and design.
