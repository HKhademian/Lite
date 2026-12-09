# Topic 035 — Phase 5 Distributed Computing, Network RPC & Cluster Actors

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned after completing [Topic 029](./029-parallelism-threads-multiprocessing-sync-and-async-channels.md) (Phases 0–3) and queuing [Topic 033](./033-worker-modules-and-location-transparent-services.md) (`#worker module`) and [Topic 034](./034-gpu-compute-kernels-and-dispatch.md) (Phase 4 GPU Compute), completing Lite's progressive **Phase 0 → Phase 5** concurrency & parallelism ladder.
- Built 100% in pure Lite over Phase 2.5 `WorkerTransport`, [Topic 033](./033-worker-modules-and-location-transparent-services.md) `#worker module`, `Codec`, [Topic 018](./018-standard-abstract-io.md) async I/O, and `CancelScope` / `Task.deadline` (zero compiler special magic):
  - **Typed Network RPC & Streaming Channels:** Multiplexed TCP / QUIC / HTTP/2 / WebSocket `WorkerTransport` implementations sharing the exact `SendChannel<T>` / `RecvChannel<T>` / `sync w.call(...)!` / `sync w.method(...)!` surface with explicit network fault errors, backpressure, deadlines, and cancellation propagation across hops.
  - **Distributed Actors & Cluster Supervision (Erlang/Elixir OTP / Swift Distributed Actors / Orleans inspired):** Location-transparent addressable actor/service handles, node discovery / membership, supervision trees (`RestartPolicy`), and graceful drain/rebalancing across machines.
  - **Distributed `Parallel` / `WorkerPool` Fan-Out:** Running `sync clusterPool.map(jobs)!` across remote worker nodes / edge / GPU servers with the exact same pure-Lite API as local `WorkerPool`.
- Awaiting owner pick to open and design.
