# Topic 033 — `#worker module`: Isolated Module Services & Location-Transparent Boundaries Across All Phases

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during [Topic 029](./029-parallelism-threads-multiprocessing-sync-and-async-channels.md) Phase 2.5 when exploring putting `#worker("name")` directly on a Lite `module` (file-level `#worker("image.resize") module;` or inline `#worker module { ... }`).
- Cross-cutting layer spanning **all concurrency phases** (built cleanly on [Topic 029](./029-parallelism-threads-multiprocessing-sync-and-async-channels.md) Phase 2.5 `Worker<Req, Res>` / `WorkerTransport`, [Topic 010](./010-file-level-parameterized-modules.md) file-level `module;`, [Topic 012](./012-distinct-generative-modules.md) `distinct module`, [Topic 022](./022-comptime-module-blocks.md) `comptime module` reflection, and [Topic 030](./030-cross-platform-host-bridges-and-unified-async-abstraction.md) host bridges):
  - **One source module, every deployment topology:** Run the exact same Lite module `.Inline` (Phase 0/1/1.5 local actor/test), on an OS thread isolate (Phase 2, O(1) Biased RC transfer), as a tree-shaken Browser Web Worker `.wasm` bundle (Phase 2.5), as a crash-isolated separate OS process or standalone daemon (Phase 3), or as a known internal system living on a remote machine / edge / GPU node (`Worker.connect(transport, MyModule)`).
  - **Typed client proxy & dispatch without manual RPC boilerplate:** Auto-generate typed `sync w.method(...)!` calls (returning `Task<R ! WorkerError>` so network/process boundaries, latency, timeouts, and crashes are always explicit — avoiding 1990s CORBA/RMI traps) and compile-time `Sendable` / `Codec` validation of all `pub fn` boundaries.
- Awaiting owner pick to open and design.
