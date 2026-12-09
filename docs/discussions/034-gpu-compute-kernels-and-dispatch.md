# Topic 034 — Phase 4 GPU Compute (`#kernel` → WGSL / SPIR-V / MSL & `ComputeDevice`)

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Split cleanly from [Topic 029](./029-parallelism-threads-multiprocessing-sync-and-async-channels.md) after locking Phases 0 → 3 so GPU compute receives its own dedicated architecture & backend design.
- Core direction:
  - Pure `#kernel` functions restricted to GPU-safe flat types (POD scalars, `Simd`, `SoA`, `Slice`, `FixedList`, `Atomic<UInt4>` — no heap growth, recursion, or host I/O).
  - Direct LiteMIR lowering to **WGSL (WebGPU)**, **SPIR-V (Vulkan)**, and **MSL (Metal)** (with automatic CPU `Parallel.dispatch` fallback when no GPU device is present!).
  - Exact same indexed kernel shape as Phase 1.75 `Parallel.dispatch(count, params, mut out, kernelFn)`, dispatched via explicit `gpuDevice.dispatch(...)` or ambient `context (compute = gpuDevice)` returning a standard Submit/Park `Task` (`sync (cpuTask, gpuComputeTask)`!).
- Awaiting owner pick to open and design.
