# Topic 019 — GitHub Pages Failures, Link Policy & Frequent Publishing

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Investigate and fix the recurring GitHub Pages workflow failures and high publish frequency observed on `main`:
  1. **Pages CI failure (`site/build.test.ts:2391`):** `unified Markdown docs ... use zero raw relative file links` fails on raw `./*.md` links inside `docs/discussions/` (not caught by `./bin/lite doctor --docs`); decide whether `docs/discussions/` should use `lite://` links or be separated from public site docs, and close the `doctor --docs` parity gap.
  2. **Frequent publishing to GitHub Pages:** `.github/workflows/pages.yml` triggers on every `push` to `main` with no `paths:` filter, combined with per-stage pushes to `github/main` (10 pushes in ~3 hours). Design the target Pages trigger/cadence and push policy.
  3. **Compiler-seed vs. live-stdlib skew & pre-promote pushes (`22c87c55` failure):** `site/compile.ts` (`resolveCompilerWasmPath`) always loads tracked `bootstrap/compiler.wasm` while `getStdlibVfsFiles()` feeds live `HEAD` `lib/**` into it, causing mid-wave pushes before bootstrap promote (e.g. `Topic 009 Stage S2` pushing `lib/type/soa.lt` before `Stage S4`) to fail Pages (`lib/type/soa.lt:32:24: expected {`). Decide whether Pages/`site/build.ts` should build a fresh `HEAD` `compiler.wasm` (or enforce seed/stdlib compatibility in `doctor`/pre-push) and lock a no-pre-promote-push rule on `github/main`.
  4. **Pages build hygiene:** Replace the hardcoded 18-file hash list in `computeSampleCacheSalt()` (`site/build.ts:90-99`) with full `lib/**` hashing so stdlib edits invalidate cached samples reliably, and upgrade `actions/cache@v4` in `.github/workflows/pages.yml:32` off deprecated Node.js 20.
- Awaiting owner pick to open and design.
