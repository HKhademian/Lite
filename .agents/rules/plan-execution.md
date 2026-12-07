# Plan execution

Owner direction, 2026-12-05: default behavior when executing any approved multi-step plan.

- **Explicit step status between every step:** Between each step, explicitly report:
  1. All **finished** steps,
  2. The **current** step in progress, and
  3. All **remaining** steps.
- **Continuous execution without pausing:** Do not abort, stop, or pause between steps once a plan is approved. Keep executing step-by-step until the plan reaches its completion gate.
- **Pause only for supervised decisions:** Only stop to ask the user when a genuine design choice, ambiguity, breaking tradeoff, or irreversible action requires owner approval.
- **Atomic commits locally, per-completed-wave push:** Follow [Atomic commits](atomic-commits.md) — verify and commit each coherent step atomically locally on `main`, and proceed directly to the next step. **Hold `git push` until the completed wave's final verification gate passes** (including 3-generation `./bin/lite bootstrap promote` whenever compiler or stdlib changes affect tracked seeds), then push linearly once to `github/main`. Never push intermediate per-stage or pre-seed-promotion commits mid-wave.
