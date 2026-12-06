# Topic 016 — Export-Only Visibility & `alias` Destructuring

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during the post-`71c243e1` review of [Topic 002 (Module Spreads)](./002-module-spreads.md):
  - Today in Lite, `pub X := ...` always means "visible locally + exported", while `pub import "path";` is a dedicated file-level export-only re-barrel (zero local scope injection).
  - Explore clean, general syntax for **export-only re-export** (without polluting local scope) and general **`alias` destructuring** across modules/symbols (eliminating `pub import` as a special form if a cleaner general construct emerges).
- Awaiting owner pick to open and design.
