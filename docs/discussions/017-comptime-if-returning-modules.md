# Topic 017 — `comptime if` Returning Modules (`Plan 6 V2+`)

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Moved from Deferred Track 1 (`Plan 6 V2+`) once all other Track 1 items shipped (`Module<Contract>` in Wave 5, `module → module` spreads in Topic 002 / Wave 7, file-level parameterized modules in Topic 010 / Wave 7, and generative `distinct` modules in Topic 012 / Wave 9 @ `07d34fc2`).
- Design compile-time conditional module selection (`comptime if` / `comptime match` returning modules — e.g., selecting between concrete modules implementing a shared `Module<Contract>` or choosing platform/feature module implementations at compile time) and how it composes with `alias` transparency, `distinct`, module spreads, and `Module<Contract>`.
- Awaiting owner pick to open and design.
