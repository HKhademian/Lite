# Topic 019 — GitHub Pages Failures, Link Policy & Frequent Publishing

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Investigate and fix the recurring GitHub Pages workflow failures and high publish frequency observed on `main`:
  1. **Pages CI failure (`site/build.test.ts:2391`):** `unified Markdown docs ... use zero raw relative file links` fails on raw `./*.md` links inside `docs/discussions/` (not caught by `./bin/lite doctor --docs`); decide whether `docs/discussions/` should use `lite://` links or be separated from public site docs, and close the `doctor --docs` parity gap.
  2. **Frequent publishing to GitHub Pages:** `.github/workflows/pages.yml` triggers on every `push` to `main` with no `paths:` filter, combined with per-stage pushes to `github/main` (10 pushes in ~3 hours). Design the target Pages trigger/cadence and push policy.
- Awaiting owner pick to open and design.
