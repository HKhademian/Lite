# Cross-Wave Decisions & Governance Ledger

Durable coordination rulings, Topic 031/032 alignment, Deviation Ticket outcomes, and active cross-wave watchpoints.

## Locked Governance Rules

1. **Single Linear `main` Write Lock & Atomic Commits (Topic 019 / `.agents/rules/atomic-commits.md`):**
   - Exactly one writer holds the exclusive `main` write lock at a time.
   - Commits stay atomic locally per verified step; publish linearly to `github/main` once per completed wave after final gates and `./bin/lite bootstrap promote` succeed (no intermediate mid-wave pushes; no pre-promote pushes when compiler/stdlib depend on new features).
   - Never amend others' commits, force-push, or rewrite published history.
2. **Pull-Based Coordination Operating Model (Topic 032 — Implemented & Aligned, 2026-12-09):**
   - Owner-approved team upgrade adds **Ledger**, **DX Curator**, **QA Auditor**, and **Telemetry** alongside Discussion, Planner, Verifications, Manager, and Workers 001–003.
   - `.agents/ledger/` is the single-writer pull cache (tracked permanent memory + gitignored `.agents/ledger/live/` runtime state).
   - Routine updates go solely to Ledger; zero routine broadcast storms; push messages only when action, lock handoff, or conflict resolution is required.
3. **Docs Discussions Ownership:**
   - `docs/discussions/*` is owned by Discussion / Owner spec workflow; Ledger never edits `docs/discussions/*`.

## Topic 031 — Public Surface Anti-Drift Guardrails (Queued, Awaiting Owner Pick)

Tracked scope (`docs/discussions/031-public-surface-anti-drift-and-type-amnesty.md`):
1. **Baseline Type & Ghost Built-in Amnesty Disposition:** Owner Keep / Ratify / Rename / Purge ruling on the 4 inaugural audit findings (`Any`, `Unknown`, premature `pub Never`, and ghost hardcoded names bypassing `$preload.lt`) — see `.agents/ledger/surface-ledger.md`. Target slot TBD (**Wave 16.5 Hard Purge** vs. **Wave 17 `Topic 024`** vs. standalone).
2. **Executable "Public Surface Snapshot" CI Gate:** Deterministic snapshot audit within `zero-magic-audit` / `compiler-hygiene-audit` covering preloaded/built-in public types, keywords, pragmas/attributes, and `#intrinsic` keys.
3. **Mid-Wave "Scope-Deviation Ticket" Rule:** When an unforeseen requirement emerges mid-wave (new intrinsic, ABI tweak, or extra public type), pause that item and route a 5-line Deviation Ticket to Planner + Verifications before implementing.

## Deviation Ticket Outcomes

*(None closed yet — future ratified Deviation Tickets will be logged chronologically here.)*

## Active Watchpoints

- **Direct `.wasm` 3-Gen Bootstrap Time Trend:** Rose monotonically across recent waves (`36.90s` @ Wave 14 → `66.30s` @ Wave 14.5 → `72.51s` @ Wave 15 → `84.68s` @ Wave 15.5) while `wasm_b_per_loc` improved (`63.64` → `29.60 B/LOC`) and C11 3-gen stabilized (`80.37s`–`84.46s`). Monitor in Wave 16 (`Topic 018`) and Wave 16.75 (`Topic 026 Track 2`) via Telemetry.
- **Wave 15.5 Verifications Sign-Off:** Manager approved Wave 15.5 @ `33247af5` (all gates green); Verifications post-wave audit has been requested and is tracked in `.agents/ledger/live/audits.md`.
- **Held Waves Requiring Full Gate Alignment:** `Wave 17 (Topic 024 + 025 P5)` and `Wave 18 (Plan 17 + 025 P1–4)` remain held pending Planner + Verifications + Owner gate.
- **Paused / Discussion Topics:** Topics `005`, `029`, `031`, `033` remain in discussion/queued state (not scheduled for execution).
