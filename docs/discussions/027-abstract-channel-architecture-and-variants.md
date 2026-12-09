# Topic 027 — Abstract `Channel` Architecture & Variants (`Sender`/`Receiver`, `Bounded`, `Unbounded`, `Rendezvous`, `Broadcast`)

Status: **Unified into [Topic 029](./029-parallelism-threads-multiprocessing-sync-and-async-channels.md) (Phases 1.5, 2 & 3 — Locked 2026-12-09)**.

## Initial Queue Scope
- Spawned during [Topic 005](./005-declarative-machine-sugar.md) after auditing `lib/core/channel.lt` (pure Lite `ds/ring.Ring<T>` + `ds/deque.Deque<Waker>`, single concrete bounded `Channel<T>` record + `Broadcast<T>`, module-global `chanMetas` table).
- Design abstract channel contracts (`Sender<T>` / `Receiver<T>` / `AsyncIterator<T>` / `Closer`), concrete variants (`BoundedChannel<T>`, `UnboundedChannel<T>`, `RendezvousChannel<T>`, `Broadcast<T>`), ownership/waiter-table cleanup (removing global table leaks), and composition with `machine.driveAsync` / `Flow<T>`.
- Awaiting owner pick to open and design.
