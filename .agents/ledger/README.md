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
| `.agents/ledger/live/events.jsonl` | Append-only live coordination event log | JSONL (`ts`, `event`, `actor`, `wave`, `commit`, `detail`; event types: `wave_closed`, `topic_queued`, `spec_locked`, `plan_approved`, `lock_changed`, `ledger_bootstrapped`, `audit_requested`, `audit_completed`) |
