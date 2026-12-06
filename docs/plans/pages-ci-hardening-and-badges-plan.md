# Lite Pages CI Hardening, WASM Runtime Diagnostics & README CI Badges Plan (`Plan 16`)

Status: **Approved staged execution plan, 2026-12-06 (`Plan 16`, `Stages P1–P3`, `Steps P1.1–P3.2`, `Gates P1–P3` — Owner-Approved; Ready for Coordinator Placement & Isolated Parallel Worktree Execution).**

> [!NOTE]
> **Plan Chain & Coordination (`P` = *Pages, CI Hardening & Status Badges*, zero ID collision with `R`, `W`, `V`, `M`, `C`, `Z`, `I`, `O`, `D`, `S`, `K`, `Q`):**
> - **Completed:** Plans 1–10 (`V0–V5`, `M0–M5`, `C0–C5`, `Z0–Z8`, `I0–I7`, `O0–O8`).
> - **Active / Queued Compiler Roadmap:** `Plan 11` (`D4–D6`, active on `main`), `Plan 14` (`Q-A` parked on `t3/formatter-lint-docs`; `Q-B`/`Q-C` Wave 2), `Plan 15` (`W0–W7`, `docs/plan-15-wasm-shadow-stack`, Wave 3), `Plan 13` (`K0–K7`, Wave 4), `Plan 12` (`S0–S5`, Wave 5).
> - **Zero-Conflict Footprint:** `Plan 16` modifies only `site/compile.ts`, `site/build.test.ts`, `tools/src/bootstrap.lts`, `.github/workflows/pages.yml`, and `README.md` — **zero file overlap** with `Plans 11–15`.
> - **Locked Owner Decisions (2026-12-06):**
>   1. **README CI Badges (`Stage P3`):** Include **all 3 workflows** (`Test`, `Pages`, `Release`).
>   2. **Bootstrap Runtime Parity (`Step P1.3`):** Include the matching file-URL runtime loader fix in `tools/src/bootstrap.lts` (removing the last `>64 KiB` `data:`-URL runtime import in the repository).
>   3. **Execution Placement (`Option A`):** Fast-track parallel execution in an isolated worktree (`t3/pages-ci-and-badges`, zero conflict with active `Plan 11` on `main`), merged at the Wave 1 → Wave 2 sync point (or right after `Plan 11`'s next commit to unblock GitHub Pages immediately).

Follow Lite's [atomic commit rules](lite://repo/.agents/rules/atomic-commits.md), [plan execution rules](lite://repo/.agents/rules/plan-execution.md), and [documentation rules](lite://repo/.agents/rules/documentation.md).

---

## 1. Problem Statement & Verified Root Cause

GitHub Actions `Pages` (`./site/build.ts --verbose`) fails during phase `[2/12] samples` with an opaque 65,536-byte truncated `data:text/javascript;base64,...` line and exit code `1`.

Two interacting bugs cause this failure:

1. **Stale cached `dist/bootstrap/compiler.wasm` shadows the checked-in seed:**
   - [`.github/workflows/pages.yml`](lite://repo/.github/workflows/pages.yml) caches `dist/bootstrap` with a fallback `restore-keys: lite-pages-${{ runner.os }}-` and invokes `./site/build.ts --verbose` without first running [`bootstrap/igniter.ts`](lite://repo/bootstrap/igniter.ts) (which syncs `dist/bootstrap/compiler.wasm` against [`bootstrap/seed.ts`](lite://repo/bootstrap/seed.ts)).
   - [`site/compile.ts`](lite://repo/site/compile.ts) (`resolveCompilerWasmPath()`) checks `dist/bootstrap/compiler.wasm` **before** the tracked [`bootstrap/compiler.wasm`](lite://repo/bootstrap/compiler.wasm) without validating its SHA-256.
   - When `actions/cache@v4` falls back to an older cache (e.g., pre-`51e574ea` or pre-`Plan 11` Migration Seeds #1/#2), `site/build.ts` loads an ABI-incompatible `compiler.wasm`. Instantiating it against the current [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts) throws:
     ```text
     LinkError: WebAssembly.instantiate(): Import #0 "lite_host" "str_eq": function import requires a callable
     ```
   - Because `Plan 11` continues evolving `site/wasm-runtime.ts` (flat host extern ABI, retired UTF-8/UTF-16 shims, `crypto_random_bytes`) and promoting new seeds (`3330f479`, `64e11ada`), every push to `main` remains exposed to stale-cache `LinkError`s until fixed.

2. **Node.js 64 KiB exception-line truncation hides all `wasm-runtime` errors:**
   - `getRuntime()` in [`site/compile.ts`](lite://repo/site/compile.ts) loads `wasmRuntimeJs` (~53 KB source → ~71 KB base64) via `import('data:text/javascript;base64,...')`.
   - When an uncaught exception originates inside a `data:` module, Node prints the entire `data:` URL as the source line header, overflowing Node's 65,536-byte stderr exception buffer and cutting off the error class, message, and stack trace completely.
   - [`tools/src/bootstrap.lts`](lite://repo/tools/src/bootstrap.lts) (`line 208`) uses the same `data:text/javascript;base64,...` pattern for WASM self-host steps.

3. **Missing CI workflow visibility in `README.md`:**
   - [`README.md`](lite://repo/README.md) currently displays no GitHub Actions status badges for the repository's workflows (`test.yml`, `pages.yml`, `release.yml`), unlike `HKhademian/Mini`.

---

## 2. Design Invariants

1. **Tracked seed is authoritative for site builds:** `resolveCompilerWasmPath()` must never allow an unverified cached `dist/bootstrap/compiler.wasm` to shadow the repository's checked-in `bootstrap/compiler.wasm`.
2. **Readable Node/CI diagnostics always:** Neither `site/compile.ts` nor `tools/src/bootstrap.lts` may swallow WASM instantiation or runtime exceptions behind a `>64 KiB` `data:` module URL.
3. **Browser bundle compatibility preserved:** `site/wasm-runtime.ts` continues exporting `wasmRuntimeJs` unchanged for `dist/site/runtime/wasm-runtime.js` and `dist/site/playground/wasm-runtime.js`.
4. **Zero collision with active compiler waves:** No edits under `lib/` or `bootstrap/` seeds; safe to execute in an isolated parallel worktree alongside `Plan 11` and merge cleanly at sync.

---

## 3. Staged Execution Plan

### Stage P1 — Site `compiler.wasm` Resolution & File-Backed Runtime Loader

**Goal:** Guarantee `site/compile.ts` resolves the current checked-in `bootstrap/compiler.wasm` and surfaces complete, readable errors from `wasm-runtime` across both the site builder and WASM bootstrap runner.

- **Step P1.1 — Prefer checked-in `bootstrap/compiler.wasm` in `site/compile.ts`:**
  - Reorder `resolveCompilerWasmPath()` in [`site/compile.ts`](lite://repo/site/compile.ts) to check:
    1. `bootstrap/compiler.wasm` (tracked, promoted seed in the checkout),
    2. `dist/bootstrap/compiler.wasm` (only when the tracked seed is absent),
    3. `dist/tools/checker` fallback (existing behavior).
  - Update the header doc comment and missing-file error message in `site/compile.ts` accordingly.

- **Step P1.2 — Materialize `wasmRuntimeJs` to a content-addressed `.mjs` file in `site/compile.ts`:**
  - Replace `import('data:text/javascript;base64,' + ...)` in `getRuntime()` with writing `wasmRuntimeJs` once to `dist/cache/site-runtime/wasm-runtime-<sha256-16>.mjs` (falling back to `os.tmpdir()` if `dist/` is not writable) and loading via `import(pathToFileURL(filePath).href)`.
  - Preserves exact module caching per runtime content hash while giving Node real file paths, line numbers, full `LinkError` messages, and clean stack traces.

- **Step P1.3 — Remove `data:` URL import in `tools/src/bootstrap.lts` (locked owner decision):**
  - In [`tools/src/bootstrap.lts`](lite://repo/tools/src/bootstrap.lts) (`line 208`), write `wasmRuntimeJs` to `path.join(workDir, "wasm-runtime.mjs")` (inside the already-created `workDir`) and import it via `pathToFileURL(...)` so WASM self-host bootstrap diagnostics are equally readable.

- **Step P1.4 — Regression tests in `site/build.test.ts`:**
  - Assert `resolveCompilerWasmPath()` resolves to `bootstrap/compiler.wasm` and matches `bootstrap/seed.ts`'s `wasmArtifactSha256` even when `dist/bootstrap/compiler.wasm` exists.
  - Assert loading/instantiating a WASM module with a missing import through the materialized runtime surfaces a readable `WebAssembly.LinkError` naming the missing import (and never produces a `data:text/javascript;base64,` stack frame).

**Gate P1:**
- `./site/build.ts --verbose` succeeds cleanly.
- `LITE_SITE_PREBUILT=1 node --test --test-concurrency=1 --test-reporter=spec site/features.test.ts site/build.test.ts` passes 100%.
- Strict TypeScript check on `site/` (`./bin/lite doctor`) and bootstrap tool compile/check pass with 0 errors.

---

### Stage P2 — GitHub Pages Workflow Cache Hardening

**Goal:** Eliminate stale `compiler.wasm` cache pollution in GitHub Actions while keeping fast incremental builds for `litec`, `dist/tools`, `dist/compiler-cache`, and `dist/cache`.

- **Step P2.1 — Bump cache key version and cover all build inputs in `.github/workflows/pages.yml`:**
  - Bump key prefix from `lite-pages-${{ runner.os }}-` to `lite-pages-v2-${{ runner.os }}-` (and matching `restore-keys`) to cleanly drop stale pre-`51e574ea` / pre-`Plan 11` cache entries.
  - Include `bootstrap/compiler.wasm`, `bootstrap/compiler.c`, and `site/wasm-runtime.ts` in `hashFiles(...)`:
    ```yaml
    key: lite-pages-v2-${{ runner.os }}-${{ hashFiles('bootstrap/seed.ts', 'bootstrap/compiler.wasm', 'bootstrap/compiler.c', 'site/wasm-runtime.ts', 'lib/**', 'tools/src/**', 'site/src/**') }}
    ```

- **Step P2.2 — Exclude `dist/bootstrap/compiler.wasm` from cached paths:**
  - Add `!dist/bootstrap/compiler.wasm` under `actions/cache@v4` `path:` so only `dist/bootstrap/litec` + provenance (which `igniter.ts` validates by SHA-256), `dist/compiler-cache`, `dist/tools`, and `dist/cache` are cached.

**Gate P2:**
- Workflow YAML validates cleanly.
- Post-merge `Pages` workflow on `github/main` completes green and deploys the site.

---

### Stage P3 — Repository `README.md` CI Status Badges

**Goal:** Display live GitHub Actions workflow status badges for all three repository workflows at the top of [`README.md`](lite://repo/README.md) in the same concise format as `HKhademian/Mini`.

- **Step P3.1 — Add all 3 workflow badges right under `# Lite` in `README.md` (locked owner decision):**
  ```md
  [![Test](https://github.com/HKhademian/Lite/actions/workflows/test.yml/badge.svg)](https://github.com/HKhademian/Lite/actions/workflows/test.yml)
  [![Pages](https://github.com/HKhademian/Lite/actions/workflows/pages.yml/badge.svg)](https://github.com/HKhademian/Lite/actions/workflows/pages.yml)
  [![Release](https://github.com/HKhademian/Lite/actions/workflows/release.yml/badge.svg)](https://github.com/HKhademian/Lite/actions/workflows/release.yml)
  ```

- **Step P3.2 — Verify documentation and links:**
  - Run `./bin/lite docs --check` and confirm 0 errors.

**Gate P3:** `./bin/lite docs --check` passes; all badge workflow filenames match `.github/workflows/{test,pages,release}.yml` verbatim.

---

## 4. Atomic Commit Plan

| Commit | Stages | Files | Verification |
|---:|---|---|---|
| 1 | `P1` + `P2` | `site/compile.ts`, `site/build.test.ts`, `tools/src/bootstrap.lts`, `.github/workflows/pages.yml` | `./site/build.ts --verbose`, `site/features.test.ts`, `site/build.test.ts`, `./bin/lite doctor`, bootstrap tool build |
| 2 | `P3` | `README.md` | `./bin/lite docs --check` |

---

## 5. Coordination & Placement (`Option A` — Owner-Approved Parallel Fast-Track)

### Zero-Overlap Verification Against Active & Queued Plans

| Active / Queued Plan | Touched Area | Overlap with `Plan 16` |
|---|---|---|
| `Plan 11` (`main`, Wave 1A) | `lib/lite/compiler/**`, `lib/type/**`, `lib/lite/vm/**`, `bootstrap/compiler.{c,wasm}` | **None** |
| `Plan 14` (`t3/formatter-lint-docs`, Wave 1B & Wave 2) | `lib/lite/{format,lint,docgen,lsp,manifest,project}.lt`, `tools/src/{fmt,checker}.lts` | **None** |
| `Plan 15` (`docs/plan-15-wasm-shadow-stack`, Wave 3) | `lib/lite/compiler/emit-wasm*.lt`, `lib/lite/compiler/driver.lt` | **None** |
| `Plan 13` (Wave 4) | `lib/lite/intrinsic/**`, `lib/lite/manifest.lt`, `lib/lite/compiler/**` | **None** |
| `Plan 12` (Wave 5) | `lib/lite/compiler/**`, `lib/lite/intrinsic/meta.lt` | **None** |

### Locked Placement Recommendation

- **Parallel Execution (`Option A`):** Execute `Plan 16` in an isolated worktree (`t3/pages-ci-and-badges`) in parallel with active `Plan 11` (zero file overlap), verify `Gates P1–P3` green locally, and merge into `main` at the Wave 1 → Wave 2 sync point (or right after `Plan 11`'s next commit to unblock GitHub Pages immediately).
