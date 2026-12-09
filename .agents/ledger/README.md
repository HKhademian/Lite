# Lite Coordination Ledger (`.agents/ledger/`)

Single source of truth for LiteScript coordination state, maintained exclusively by **Lite Coordination Ledger** to eliminate routine team broadcast storms.

## Operating Protocol

1. **Pull by Default:** Teammates read `.agents/ledger/` on demand before starting work, reviewing, planning, or auditing instead of requesting status recaps over chat.
2. **Single-Writer Ownership:** Only **Lite Coordination Ledger** writes to `.agents/ledger/`. All other threads send routine updates (wave closeouts, telemetry snapshots, newly queued topics, lock transitions, plan approvals, audit findings) only to Ledger—never broadcasting FYIs across the team.
3. **Push Only for Action:** Ledger updates files silently without routine acknowledgment replies. Outbound messages are sent only when a blocking contradiction/conflict needs resolution, when releasing a write lock, or when explicitly asked for a pull-summary.
4. **Git Write-Lock Discipline:**
   - **Git-tracked files** (`.agents/ledger/{README.md,telemetry.jsonl,decisions.md,surface-ledger.md}`) are permanent project memory and are modified/committed **only** when `main`'s write lock is free or bundled cleanly at wave closeout.
   - **Gitignored live files** (`.agents/ledger/live/*`) are runtime state and may be updated anytime by Ledger with zero git contention once `.agents/ledger/live/` is ignored.
   - Ledger **never** edits `docs/discussions/*`.

## Owner-Approved Auto + On-Demand Trigger Matrix

- **Ledger ([Lite Coordination Ledger](t3-thread://v2/3301f214-bbcf-4335-92fc-49b96b9be34f/mcp:launch:c852a9b6a4c1c2cc986067c5dfd1cb147ab3daabd1febd009030e6be7036bd4e)):** Auto-triggered on every routine state change (wave closeout, lock change, topic queued/locked, plan approved, telemetry/audit log) + on-demand catch-up briefs.
- **Telemetry ([Lite Coordination Telemetry](t3-thread://v2/3301f214-bbcf-4335-92fc-49b96b9be34f/mcp:launch:90c227c45a5d590941cc943378f2b57ed35489261a4df3965ff7be64ba6878c7)):** Auto-triggered by Manager at every wave closeout (reports verified entries to Ledger → `telemetry.jsonl`; blocking gate on Waves `16.75` & `17B`) + on-demand by Planner/Owner.
- **DX Curator ([Lite Coordination DX Curator](t3-thread://v2/3301f214-bbcf-4335-92fc-49b96b9be34f/mcp:launch:3283f30a91c6f1c325d2b0eab2c69dc1f8fbc888b5f499722a4adf99a2b4c8ee)):** Auto-triggered by Manager for a read-only DX/docs/Pillar-6/Playground check after user-facing feature waves (logging non-blocking polish items to Ledger for Wave 18), full lead for Wave 18 (`Plan 17 + Topic 025 P1–4`), + on-demand by Planner/Owner.
- **QA Auditor ([Lite Coordination QA Auditor](t3-thread://v2/3301f214-bbcf-4335-92fc-49b96b9be34f/mcp:launch:074e86eaac1ea4f41c7a13065a4fb2befee9bf2d19c9d4bf8ddc0934ea767155)):** Auto-triggered by Manager on high-risk waves (Wave 16.5 Hard Purge, Wave 16.6 Soundness, Wave 16.75 Track 2 Erasure, Wave 17A `Topic 036`) for read-only 3-backend parity / ASan-UBSan / fuzz sweeps + on-demand by Verifications/Owner.
- **Intake Desk (Hotline, Class F — [Lite Coordination Intake Desk](t3-thread://v2/3301f214-bbcf-4335-92fc-49b96b9be34f/mcp:launch:6864a87e9055c7d3051aee3ed8b829847d2ebdfd85186a5e329c918c35db5992)):** Always-available read-only human support & bug/inquiry intake front (charter: `/Users/ho/Projects/Coordination/templates/roles/intake-desk.md`); dedupes against `.agents/ledger/`, opens/routes structured `INC-YYYYMMDD-NN` / `INQ-YYYYMMDD-NN` entries to Ledger (`live/audits.md` & `live/events.jsonl`), and escalates blocking P0/P1 issues directly to Manager/Discussion.

## File Layout & Schema

### Git-Tracked (Permanent Project Memory)

| File | Purpose | Format / Schema |
|---|---|---|
| `.agents/ledger/README.md` | Pull-based ledger contract, ownership rules, and schema reference | Markdown |
| `.agents/ledger/telemetry.jsonl` | Append-only per-wave perf & binary size history | JSONL (`wave`, `title`, `commit`, `compiler_loc`, `compiler_c_bytes`, `compiler_wasm_bytes`, `wasm_b_per_loc`, `c11_3gen_s`, `wasm_3gen_s`, `verifications`, `notes`) |
| `.agents/ledger/decisions.md` | Durable cross-wave governance rulings, Topic 031/032 alignment, Deviation Ticket outcomes, and active watchpoints | Markdown |
| `.agents/ledger/surface-ledger.md` | Ratified public-surface changes per wave plus baseline `Any`/`Unknown`/`Never`/ghost built-in amnesty tracker (pairs with Topic 031 & Verifications) | Markdown |

### Gitignored Live State (`.agents/ledger/live/`)

| File | Purpose | Format / Schema |
|---|---|---|
| `.agents/ledger/live/roster.md` | Live T3 Code thread links/IDs, roles, worker pool status, and current write-lock owner | Markdown |
| `.agents/ledger/live/queue.md` | Live wave queue (`completed`, `active`, `cleared`, `held`, `paused`), current `main` HEAD SHA, and write-lock status | Markdown |
| `.agents/ledger/live/plans.md` | Canonical local artifact paths and approval status for each wave's technical blueprint | Markdown |
| `.agents/ledger/live/audits.md` | Open Deviation Tickets, pending Verifications audits/drift items, and QA findings | Markdown |
| `.agents/ledger/live/events.jsonl` | Append-only live coordination event log | JSONL (`ts`, `event`, `actor`, `wave`, `commit`, `detail`; event types: `wave_closed`, `topic_queued`, `spec_locked`, `plan_approved`, `lock_changed`, `ledger_bootstrapped`, `audit_requested`, `audit_completed`, `intake_opened`, `intake_triaged`, `intake_resolved`) |
