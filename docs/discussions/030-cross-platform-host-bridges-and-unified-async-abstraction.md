# Topic 030 — Cross-Platform Host Bridges (Browser JS/WASM, Native, WASI) & Unified Platform Abstraction

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during [Topic 029](./029-parallelism-threads-multiprocessing-sync-and-async-channels.md) when reviewing Lite's Submit/Park host contract (`lib/core/host-io.lt`) and Browser JS/WASM async + Web Worker integration.
- Dual goal: **first-class per-platform host bindings** paired with **clean cross-platform abstract unification** (wired via `context(...)` and [Topic 018](./018-standard-abstract-io.md) interfaces):
  - **Browser JS/WASM host glue:** Minimal ~25-line JS Submit/Park trampoline (`fetch`, `AbortController` via `Drop`, `setTimeout`, `requestAnimationFrame`, `#export async fn -> Promise<R>`, `#export flow fn -> AsyncIterable<T>` — 0 Asyncify, 0 JSPI required) + Web Workers (`postMessage` → typed Lite `Channel<T>` working even without `SharedArrayBuffer` / COOP-COEP headers).
  - **Native / WASI / LiteVM hosts:** Native OS async I/O (`kqueue`/`epoll`/IOCP), WASI (`wasi_snapshot_preview1` / preview2), and deterministic virtual-clock LiteVM driver.
  - **Unified cross-platform contracts + opt-in per-platform access:** Shared abstract interfaces (`HttpClient`, `Timer`/`Clock`, `FrameScheduler`, `Worker`, `AsyncReader`/`AsyncWriter`) so user apps run unmodified across Native, Browser WASM, WASI, and LiteVM — alongside explicit per-platform escape hatches (`platform/web`, `platform/posix`, `platform/win32`, `platform/wasi`) when platform-specific APIs are needed.
- Awaiting owner pick to open and design.
