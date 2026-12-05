# Plan execution

Owner direction, 2026-12-05: default behavior when executing any approved multi-step plan.

- **Explicit step status between every step:** Between each step, explicitly report:
  1. All **finished** steps,
  2. The **current** step in progress, and
  3. All **remaining** steps.
- **Continuous execution without pausing:** Do not abort, stop, or pause between steps once a plan is approved. Keep executing step-by-step until the plan reaches its completion gate.
- **Pause only for supervised decisions:** Only stop to ask the user when a genuine design choice, ambiguity, breaking tradeoff, or irreversible action requires owner approval.
- **Atomic commits along the way:** Follow [Atomic commits](atomic-commits.md) — verify each coherent step, commit and push atomically, and proceed directly to the next step.
