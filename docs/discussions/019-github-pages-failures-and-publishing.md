# Topic 019 — GitHub Pages Failures, Link Policy & Frequent Publishing

Status: **Implemented (2026-12-07 — Wave 11.5, `fc7c93cc`)**.

## Origin & Motivation

Opened after repeated GitHub Pages CI failures and excessive GitHub Pages deployments on `main` (10 pushes to `github/main` in ~3 hours). Auditing the failing run logs, `.github/workflows/pages.yml`, `site/build.test.ts`, `site/compile.ts`, and `site/build.ts` identified four distinct root causes:

1. **`docs/discussions/` link failure (`site/build.test.ts:2391-2562`):** `unified Markdown docs under brand, docs, compiler, language, and repo guides use zero raw relative file links` walked all of `docs/**` (including internal `docs/discussions/*.md` files with GitHub-clickable `./0xx-*.md` links), while `./bin/lite doctor --docs` did not run the `lite://`-only check.
2. **Unconditional Pages trigger & per-stage pushing:** `.github/workflows/pages.yml:3-6` triggered on every `push` to `main` with zero `paths:` filter, combined with intermediate per-stage pushes to `github/main`.
3. **Seed vs. live-stdlib skew (`22c87c55` failure):** `site/compile.ts:121-183` (`resolveCompilerWasmPath`) always loaded tracked `bootstrap/compiler.wasm` while `getStdlibVfsFiles()` fed live `HEAD` `lib/**` into it, breaking Pages whenever pre-promote commits pushed new syntax or stdlib updates (`lib/type/soa.lt:32:24`).
4. **Build hygiene:** `computeSampleCacheSalt()` (`site/build.ts:90-99`) hardcoded 18 hand-picked stdlib files (missing `lib/type/**`, `lib/core/io.lt`, `lib/data/**`, etc.), and `.github/workflows/pages.yml:32` used `actions/cache@v4` on deprecated Node.js 20.

## Locked Specification

1. **`docs/discussions/` Link Policy & `doctor --docs` Parity (`L1`):**
   - Exempt `docs/discussions/` from public-site discovery and from the public-site `lite://`-only check (`site/build.test.ts:2391-2562`) so internal owner design logs remain GitHub-clickable with `./0xx-*.md` links and are not published to the public site.
   - Add the `lite://`-only link check for all public documentation directories (`brand/`, public `docs/`, `bootstrap/`, `language/`, `igniter/`, repo guides) directly into `./bin/lite doctor --docs` so local doc verification matches Pages CI 1:1.

2. **Pages Publish Cadence & Triggers (`P1`):**
   - Gate `on: push: branches: [main]` in `.github/workflows/pages.yml` with a strict `paths:` filter covering site/public-docs/samples/stdlib/bootstrap inputs (explicitly excluding `docs/discussions/**` and `lib/tests/**`), while keeping manual `workflow_dispatch`.
   - Enforce a standing **per-completed-wave push policy** on `github/main` — stop pushing intermediate per-stage commits mid-wave.

3. **Seed vs. Live-Stdlib Compatibility — Belt & Suspenders (`S1 + S2`):**
   - **`S1` (Primary fast path + prevention):** Keep the fast `bootstrap/compiler.wasm` path, enforce a standing **no-pre-promote-push** rule on `github/main` (only push after bootstrap seed promotion), and add a `doctor` / pre-push compatibility check verifying that tracked `bootstrap/compiler.wasm` compiles live `HEAD` `lib/**` cleanly.
   - **`S2` (CI defense-in-depth):** In Pages CI / `site/build.ts`, detect when `lib/lite/compiler/**` has diverged from tracked `bootstrap/compiler.wasm` and automatically rebuild a fresh `HEAD` `compiler.wasm` so Pages cannot fail from seed-vs-stdlib skew even if a pre-promote commit ever reaches `main`.

4. **Pages Build Hygiene (Exact VFS-Stdlib Salt + Node 24 Actions):**
   - Replace the hardcoded 18-file list in `computeSampleCacheSalt()` (`site/build.ts:90-99`) by hashing the **exact stdlib VFS file set (`getStdlibVfsFiles()`)** already loaded by `site/compile.ts` (covers all real stdlib `.lt` files while automatically excluding `lib/tests/**` and `lib/lite/compiler/**`, since compiler changes are already hashed via `getCompilerWasmSha256()`).
   - Upgrade `actions/cache@v4` in `.github/workflows/pages.yml:32` (and narrow its cache key away from `lib/tests/**`) off deprecated Node.js 20.

## Verification Gate

- `./bin/lite doctor --docs` enforces zero raw relative links on all public docs while allowing GitHub-clickable `./0xx-*.md` links inside `docs/discussions/`.
- `node --test site/features.test.ts site/build.test.ts` passes cleanly (0 failures) with `docs/discussions/` excluded from public site output and `lite://` scans.
- `computeSampleCacheSalt()` invalidates on any edit under `getStdlibVfsFiles()` and does NOT invalidate on `lib/tests/**` edits.
- `.github/workflows/pages.yml` uses `paths:` filtering, upgraded `actions/cache`, and `S2` automatic `compiler.wasm` rebuild when `lib/lite/compiler/**` diverges from the seed; `doctor` / pre-push verifies `S1` seed-vs-live-stdlib compatibility.
