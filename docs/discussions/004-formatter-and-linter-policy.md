# Topic 004 — Standing Formatter & Linter Policy (`lite.lt` / `doctor` / CI)

Status: **Locked & Reported to Coordinator (2026-12-06; amended post-`71c243e1` with default-`.Deny` `noSpreadImport` rule)**.

## Origin & Motivation

After formatting the repo with `fileDoc = .Header` and `imports = .Bottom` in root `lite.lt`, this topic establishes standing formatting enforcement in `./bin/lite doctor` & CI, formatter opt-out directives for intentional examples, and workspace linter policy.

## Repo Ground Truth & Gaps Found

1. **Current `ws.format` (`lite.lt:7-14`):** `indentWidth = 4`, `lineWidth = 0`, `sortImports = true`, `imports = .Bottom`, `fileDoc = .Header`, `exclude = ["dist", "node_modules", "bootstrap", "language"]`.
2. **Not yet wired into `doctor` / CI:** `tools/src/check.lts` (`./bin/lite doctor`) did not run `./bin/lite fmt --check`. Because `.github/workflows/test.yml` (`check` job) invokes `node tools/ci.ts check` → `./bin/lite doctor`, wiring `fmt --check` into `doctor` automatically gates both local checks and CI.
3. **First-party frontend sources in `site/`:** Alongside `samples/` (~30 `.lts` showcase files), `site/` also contains 9 first-party Lite files (`site/lite.lt`, `site/src/*.lt`).
4. **Missing formatter opt-out support (`lib/lite/compiler/format.lt`, `tools/src/fmt.lts`):** `format.lt` had no inline suppression directives for intentional non-standard formatting in samples/codeblocks, and `exclude` only matched bare directory names (not individual file paths).
5. **Unconfigured `ws.lint`:** Neither `lite.lt`, `lib/lite.lt`, nor `tools/lite.lt` configured `ws.lint`, inheriting schema defaults from `lib/lite/manifest.lt:92-107` (`denyWarnings = false`, `maxFnLines = 60`, `maxLineChars = 100`, `maxFileLines = 600`, etc.) with only a global `denyWarnings: Bool` switch (no per-rule severity).

## Options & Opinions Considered

- **Wrapping default:** Owner confirmed keeping `lineWidth = 0` (wrapping off by default).
- **Samples & frontend views:** Owner wants `samples` and `site` included so showcase & frontend code looks clean, **provided** there is an explicit way to opt out individual samples or codeblocks where intentional non-standard layout is required.
- **Linter enforcement stance:** Owner chose **advisory by default (`denyWarnings = false`) with selective per-subject / per-rule gating (Option B)** rather than either pure advisory-only or a single global hard-deny flag.

## Locked Specification

1. **`doctor` & CI Gate (`fmt --check`)**
   - Wire `./bin/lite fmt --check lite.lt $preload.lt lib tools samples site` into `./bin/lite doctor` (`tools/src/check.lts`), skipped when `--docs` is passed so release doc-only checks stay isolated.
   - Automatically gates GitHub Actions `.github/workflows/test.yml` (`check` job).

2. **`ws.format` Settings & Opt-Out Mechanisms**
   - Keep `indentWidth = 4`, `lineWidth = 0` (wrapping off by default), `sortImports = true`, `imports = .Bottom`, `fileDoc = .Header` in root `lite.lt`.
   - **File/path excludes:** Extend `ws.format.exclude` to support individual file/relative path excludes (not just bare directory names).
   - **Inline suppression directives** in `lib/lite/compiler/format.lt` (supporting both `//` and `/* ... */` comment forms):
     - `lite-fmt: off` / `lite-fmt: on` — preserve formatting verbatim across a block/region.
     - `lite-fmt: ignore` — preserve formatting for the next item/line.
     - `lite-fmt: ignore-file` — skip formatting the entire file (at top of file).

3. **Selective `ws.lint` Enforcement Model**
   - Global `denyWarnings = false` by default (non-blocking advisory warnings).
   - Extend `LintConfig` (`lib/lite/manifest.lt`, `lib/lite/compiler/lint.lt`) with selective per-rule / per-subject severity (`.Off` / `.Warn` / `.Deny`) so individual rules or member projects (`lib`, `tools`, `site`, `samples`) can hard-gate chosen checks independently.
   - **Root `lite.lt` defaults:**
     - `enabled = true`, `denyWarnings = false`
     - `sortedImports`: selectively `.Deny` (aligned with `fmt --check`)
     - `noSpreadImport`: **`.Deny` by default in `LintConfig`** — blocks wildcard file-import spreads (`...import "..."`, `pub ...import "..."`, `...named := import "..."`, `pub ...named := import "..."`) unless a project explicitly accepts the local-scope coupling cost and overrides it to `.Warn` or `.Off` in `lite.lt`. Export-only `pub import "...";` barrels and in-file module spreads (`...module { ... };`, `...Storage;`, `...subMod;`) remain allowed by default (see [Topic 002](./002-module-spreads.md)).
     - `warnUndocumented = false` at root (advisory `true` in `lib/lite.lt`)
     - `maxLineChars = 120` (advisory — friendlier with `lineWidth = 0`)
     - Remaining schema defaults kept as advisory refactoring signals (`maxFnLines = 60`, `maxFnSymbols = 350`, `maxFnDepth = 4`, `maxFnComplexity = 15`, `maxFnParams = 6`, `maxLineSymbols = 20`, `maxFileLines = 600`, `maxFileDecls = 40`).

## Examples

```lite
// Inline formatter opt-out for intentional layout in a sample or matrix table
/* lite-fmt: off */
mat := [
    1, 0, 0,
    0, 1, 0,
    0, 0, 1,
];
/* lite-fmt: on */

// File-level opt-out (first line of a specialized sample)
// lite-fmt: ignore-file
```
