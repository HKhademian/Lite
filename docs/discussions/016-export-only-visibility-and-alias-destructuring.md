# Topic 016 — Export-Only Visibility

Status: **Canceled / Closed (2026-12-07 — owner elected to keep Lite's existing 4-form module separation; general `alias` destructuring split out to Topic 020)**.

## Decision & Rationale

- Adding a dedicated `export` keyword or qualified `pub(...)` export-only modifier for a single re-export use case is rejected as unnecessary syntax weight.
- The owner explicitly confirmed keeping Lite's four module forms cleanly separated:
  1. **Module spread / deconstruction:** `[pub] ...module` / `[pub] ...sub`
  2. **Inline module binding:** `[pub] x := module { ... };`
  3. **Top-level file module declaration:** `module { ... }` / `module<...> { ... }`
  4. **Top-level export-only re-export barrel:** `pub import "path";`
- No compiler or language changes required (existing Topic 002 + `noSpreadImport` lint behavior stands).
- **Split-out topic:** General `alias` destructuring (`[pub] { A, B as C } := alias <target>;`) was separated into its own topic (`docs/discussions/020-general-alias-destructuring.md`).
