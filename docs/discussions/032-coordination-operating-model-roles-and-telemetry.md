# Topic 032 — Coordination Operating Model, Optional Team Roles & Automated Telemetry

Status: **Implemented / Aligned (2026-12-09 — Owner-Approved Team Upgrade: Ledger, DX Curator, QA Auditor, Telemetry + Pull-Based `.agents/ledger/`)**.

## Initial Queue Scope
- Spawned per Owner review of Manager's Section 3 coordination recommendations following integration of Verifications.
- Three coordination/process decisions (initial stub only — NOT scheduled for execution):
  1. **Docs, Playground & DX Curator Role (Post-16.75 / Wave 18):** Whether to add a dedicated curator for `site/`, handbook tutorials, Pillar 6 micro-examples (`10–30` LOC), Playground UX, and LSP/formatter ergonomics once core language waves (`14.5 → 16.75`) complete.
  2. **Adversarial QA / Soundness & Fuzz Auditing Model:** Whether to keep deep soundness / 3-backend parity / memory-safety sweeps as ephemeral read-only subagent runs (like Wave 17's forensic auditors) to avoid coordination overhead, or spin up a dedicated QA role.
  3. **Automated Per-Wave Perf & Binary Size Telemetry (`telemetry.json`):** Keeping a tracked per-wave telemetry artifact/check inside Manager's closeout gate (`compiler.c` MB, `compiler.wasm` MB, `B/LOC`, 3-gen bootstrap times, compiler LOC, key micro-benchmarks) vs. assigning a separate telemetry steward.
- Awaiting owner pick to open and design.
