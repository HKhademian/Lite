# Topic 023 — `task fn` & `gen fn` Function Prefix Sugar (Plan 7 Deferred)

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Deferred from Plan 7 (`docs/plans/state-machines-and-resumables-plan.md:80`) and queued by the owner during Topic 018.
- Evaluate and design optional `task fn(...)` / `gen fn(...)` prefix syntax sugar desugaring cleanly onto Lite's return-type resumable forms (`fn(...): Task<R>`, `fn(...): Gen<Y, R>`), including interface method signatures (e.g., `pub writeAsync: task fn(...): Int ! Error;`) and interaction with `task { ... }` / `gen { ... }` blocks and `comptime fn` (Topic 021).
- Awaiting owner pick to open and design.
