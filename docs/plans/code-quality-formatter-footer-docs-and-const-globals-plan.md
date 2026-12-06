# Code Quality Linter, Configurable Formatter, Footer Module Docs & Constant-Global Optimization Plan (`Plan 14`)

Status: **Completed, 2026-12-06 (`Plan 14`, `Stages Q1–Q6`, `Steps Q1.1–Q6.3`, `Gates Q1–Q6` — Shipped on `main` in Wave 1B + Wave 2).**

> [!NOTE]
> **Plan Chain & Coordination (`Q` = *Quality, Formatter, Footer Docs & Const-Globals*, zero ID collision with `R`, `W`, `V`, `M`, `C`, `Z`, `I`, `O`, `D`, `S`, `K`):**
> - **Completed:** Plans 1–9 (`V0–V5`, `M0–M5`, `C0–C5`, `Z0–Z8` + `I0–I7`) and [`Plan 10`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) `Stages O0–O7`.
> - **Coordination with `Plan 11` (`Stages D0–D6`) & `Plan 13` (`Stages K0–K7`):** Stages `Q1–Q4` (configurable formatter, footer module docs, code-quality linter, `core/test.lt` helpers) are largely orthogonal to `Plan 11` (`compiler-demagic-correctness-and-modularization-plan.md`) and `Plan 13` (`canonical-intrinsic-architecture-plan.md`) and can land either alongside or right after `Plan 11` `D5` modularization. Stage `Q6` (repo-wide formatting to `imports = .Bottom`, `fileDoc = .Footer`) should run on a clean tree after active compiler refactors settle to avoid merge churn.

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md), [atomic commit rules](lite://repo/.agents/rules/atomic-commits.md), [plan execution rules](lite://repo/.agents/rules/plan-execution.md), and [documentation rules](lite://repo/.agents/rules/documentation.md). Every compiler stage ends with a **3-backend verification gate** (**C11** `-std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), and `./bin/lite bootstrap promote` always lands in its own dedicated atomic commit.

## 1. Motivation & Architecture Fit

Lite already has strong compiler internals — static `record` / `enum` / `alias` types, `#inline` / `#inline(always)`, LMIR devirtualization and statement/wrapper inlining, `LmirFn.isExport`, demand-driven cyclic module checking (`lib/lite/compiler/check.lt`), and typed `lite.lt` project/workspace manifests (`lib/lite/manifest.lt`).

This plan brings the high-leverage developer-experience, code-quality, formatting, documentation, and optimization improvements into Lite **without** duplicating anything Lite already solves better:

| Area | Current State in Lite | Action in This Plan |
| --- | --- | --- |
| Typed records / AST / IR accessors | Already first-class static `record` / `enum` types everywhere | **No change needed** |
| `#inline` & wrapper/stmt inlining + `isExport` DCE | Already implemented in `lib/lite/compiler/opt.lt` | **No change needed** |
| Immutable constant-global propagation & dead-global compaction | Not yet in `opt.lt` — immutable literal globals stay `GlobalGet` + runtime init | **Add (`Stage Q5`)** |
| Configurable formatter (`FormatConfig`, import sorting, import/file-doc layout, line/indent width, excludes, LSP) | `FormatConfig` in `manifest.lt` has only `indentWidth` & `lineWidth` and neither is wired into `format.lt` or `lsp.lt` | **Add (`Stage Q1`)** |
| Bottom-of-file imports & footer module docs | Demand-driven `check.lt` supports order-independent top-level imports, but `docgen.lt` & `lsp.lt` only read `m.comments[0]` at top of file | **Verify & Add (`Stage Q2`)** |
| Code quality & style linter (`LintConfig`, `lite check`, LSP warnings) | No code-quality/style metrics exist in `check.lt` / `checker.lts` / `manifest.lt` | **Add (`Stage Q3`)** |
| `core/test.lt` assertion ergonomics | Has `check`, `checkEq<T>`, `checkInt`, `checkText`, `checkBool`, `done` — missing negative/substring helpers | **Extend (`Stage Q4`)** |
| Hardcoded prefix-slice lengths & Playground end-to-end proof | Minor hardcoded `.slice(N, ...)` prefix lengths in CLI parsers (`tools/src/checker.lts` etc.); verify all Playground interactive/canvas samples execute post-opt | **Audit & Harden (`Stage Q5`)** |
| Repo-wide canonical formatting (`imports = .Bottom`, `fileDoc = .Footer`) | `lib/`, `tools/`, `samples/` currently mix import orders and top-of-file headers | **Roll out (`Stage Q6`)** |

---

## 2. Design Invariants

1. **Zero dark magic or hardcoded special cases.** Every lint metric, formatting rule, and optimization pass must be structural, general, and configurable.
2. **Typed `lite.lt` manifest configuration first.** All project/workspace defaults live in typed `FormatConfig` and `LintConfig` records in `lib/lite/manifest.lt`, shared seamlessly by `lite fmt`, `lite check`, `lite lsp`, and `lite doctor`, with CLI flags overriding manifest settings (`CLI > ProjectConfig > WorkspaceConfig > Defaults`).
3. **Strict single-pass idempotency.** Formatting any valid `.lt` / `.lts` file once must produce byte-for-byte identical output on a second run across every combination of `imports`, `fileDoc`, `sortImports`, `lineWidth`, and `indentWidth`.
4. **Zero-compiler-dependency `format.lt` and `manifest.lt`.** Keep `lib/lite/compiler/format.lt` free of filesystem/project dependencies (so `driver.lt` and `compiler.wasm` can expose formatting directly) and keep `lib/lite/manifest.lt` fast for sandboxed LiteVM manifest evaluation.
5. **100% backward compatibility on defaults.** Default `imports = .Preserve`, `fileDoc = .Preserve`, and `sortImports = true` (opt-out via `--no-sort-imports` / `sortImports = false`). Existing projects without `format` or `lint` overrides continue working cleanly.
6. **3-backend & 3-generation bootstrap parity.** Every compiler/optimizer stage must preserve C11, Direct WASM, and LiteVM parity and pass 3-gen self-hosting.

---

## 3. Staged Implementation Plan

### Stage Q1 — Configurable Project Formatter & Canonical Import Sorting

**Goal:** Wire real `FormatOptions` through `format.lt`, `formatter.lt`, `tools/src/fmt.lts`, `driver.lt`, `manifest.lt`, `project.lt`, and `lsp.lt`.

- **Step Q1.1 — Extend `FormatConfig` in `lib/lite/manifest.lt` and `lib/lite/project.lt`:**
  - Add typed enums:
    - `pub ImportPlacement := enum { Preserve; Top; Bottom; };`
    - `pub FileDocPlacement := enum { Preserve; Header; Footer; };`
  - Extend `pub FormatConfig`:
    - `pub indentWidth: Int = 4;`
    - `pub lineWidth: Int = 100;`
    - `pub sortImports: Bool = true;`
    - `pub imports: ImportPlacement = .Preserve;`
    - `pub fileDoc: FileDocPlacement = .Preserve;`
    - `pub exclude: List<String>;`
  - Add `pub format: FormatConfig;` to `WorkspaceConfig` as well (with workspace → project inheritance in `lib/lite/project.lt`), and update `project.lt` manifest serialization/deserialization and `defaultFormatConfig()`.

- **Step Q1.2 — Upgrade `lib/lite/compiler/format.lt` (`formatLiteOpts(source, opts)`):**
  - Keep `pub formatLite(source: String): String` delegating to `formatLiteOpts(source, defaultFormatOptions())`.
  - Honor `opts.indentWidth` (replace hardcoded 4-space unit) and `opts.lineWidth` (wrap long call argument lists / binary chains cleanly with single-pass nested-call idempotency).
  - **Canonical import sorting (`sortImports`):**
    - Classify every top-level import statement (`alias := import "...";`, `[pub] { A, B } := import "...";`, `pub import "...";`, including multiline destructuring imports preserved as atomic blocks) into 3 path groups:
      - Group `0`: stdlib / library packages (non-absolute, non-relative: `core/*`, `data/*`, `ds/*`, `gfx/*`, `lite/*`, `math/*`, `type/*`, etc.)
      - Group `1`: absolute paths (`/...`)
      - Group `2`: relative paths (`./...`, `../...`)
    - Sort alphabetically by import specifier path within each group, tie-broken deterministically by binding/line text (preserving `pub import` barrels and destructuring lists cleanly).
  - **Configurable import & file-doc placement (`imports`, `fileDoc`):**
    - `imports = .Preserve`: sort contiguous top-level import runs in place.
    - `imports = .Top`: gather top-level imports at top (after leading file doc block if present).
    - `imports = .Bottom`: gather top-level imports at bottom (before any trailing footer file doc block).
    - `fileDoc = .Preserve`: keep file-level doc comments where written.
    - `fileDoc = .Header`: place file-level module doc (`/* ... */` or `/** ... */` not attached to a declaration) at top of file.
    - `fileDoc = .Footer`: place file-level module doc at the very end of the file (after bottom imports when `imports = .Bottom`), never detaching declaration-attached `/** ... */` docs from their following `pub`/declaration line.
    - Respect leading shebang lines (`#!...`) at line 1 always.

- **Step Q1.3 — Wire CLI flags, project discovery, and LSP formatting:**
  - Update `lib/lite/formatter.lt` (`formatLiteOpts`, `formatFileOpts`, `formatProjectOpts`) to apply `ctx.project.format` (including `exclude` merged with `path.defaultIgnoredDirs()`).
  - Update `tools/src/fmt.lts` to parse:
    - `--imports preserve|top|bottom` (`--imports=...`)
    - `--file-doc preserve|header|footer` (`--file-doc=...`)
    - `--sort-imports` / `--no-sort-imports`
    - `--line-width N` / `--indent-width N`
    - `--exclude DIR` (repeatable)
    - Automatically discover `lite.lt` `FormatConfig` even when explicit files/directories are passed (avoiding cwd leakage for unrelated absolute paths outside the workspace).
  - Update `lib/lite/compiler/lsp.lt` (`formatSource` / `textDocument/formatting`) to load the workspace/project `FormatConfig` so editor format-on-save matches `lite fmt` identically.

- **Step Q1.4 — Formatter regression tests (`tools/fmt.test.lts` & `lib/tests/lite-tooling.test.lts`):**
  - Cover canonical 3-group import sorting (module aliases, destructured `{ A, B }`, `pub import`, multiline imports).
  - Cover `--imports bottom --file-doc footer`, `--imports top --file-doc header`, `--no-sort-imports`, `--indent-width`, `--line-width`, `--exclude`, `lite.lt` `FormatConfig`, and double-pass idempotency on every mode.

---

### Stage Q2 — Bottom-of-File Imports & Footer Module Documentation Across Compiler, Docgen & LSP

**Goal:** Ensure imports at the bottom of a file and `/* ... */` / `/** ... */` file doc comments placed after them work first-class across every Lite tool.

- **Step Q2.1 — Verify order-independent top-level imports across parser, checker, and lowering:**
  - Audit `lib/lite/compiler/parser.lt`, `lib/lite/compiler/check.lt`, and `lib/lite/compiler/lower.lt` for any position-dependent assumptions on:
    - `alias := import "...";` at bottom of `.lt` and `.lts` files
    - `{ TypeA, fnB } := import "...";` at bottom (especially types referenced in function signatures, `record` fields, `impl` blocks, and `alias` declarations above!)
    - `pub import "...";` barrel re-exports at bottom
    - Cyclic bottom-of-file imports and top-level initializer order
  - Fix any ordering gap found and add dedicated 3-backend regression tests (`C11`, `Direct WASM`, `LiteVM`).

- **Step Q2.2 — Support footer module documentation in `docgen.lt`, `lsp.lt`, and `site/`:**
  - Update `lib/lite/docgen.lt` (lines 380–392) so module summary extraction checks:
    1. Leading top-of-file module comment (existing behavior: `m.comments[0]` before first token when not attached to `pub`/decl), OR
    2. Trailing footer comment after the last non-EOF token (`c.offset > lastCodeToken.endOffset`, e.g., after bottom-of-file imports) when no leading module summary is present.
  - Update `lib/lite/compiler/lsp.lt` module-alias hover (`hover` on `alias` in `alias := import "..."` and on `alias` references) to use the same shared header-or-footer module summary extraction.
  - Add unit tests in `tools/docs.test.lts` and LSP hover tests verifying footer module docs render identically to header module docs in `lite docgen`, `lite docs`, LSP hover, and `site/modules-pages.ts`.

---

### Stage Q3 — Configurable Code Quality & Style Linter (`lite/compiler/lint.lt`)

**Goal:** Add configurable, non-magic code quality and style warnings integrated into `lite check`, `lite.lt` manifests, and `lite lsp`.

- **Step Q3.1 — Add `LintConfig` to `lib/lite/manifest.lt` & `lib/lite/project.lt`:**
  - Add `pub LintConfig` record (on both `ProjectConfig` and `WorkspaceConfig`):
    - `pub enabled: Bool = true;`
    - `pub denyWarnings: Bool = false;`
    - `pub warnUndocumented: Bool = false;` (public declarations missing `/** ... */` doc comments)
    - `pub warnAllModules: Bool = false;`
    - `pub sortedImports: Bool = true;`
    - `pub maxFnLines: Int = 60;` (0 disables any numeric limit)
    - `pub maxFnSymbols: Int = 350;`
    - `pub maxFnDepth: Int = 4;` (optimal ≤ 3, ok 4, warns ≥ 5; `else if` keeps same depth)
    - `pub maxFnComplexity: Int = 15;` (cyclomatic: `1 + if/else-if + loop + match arms + and/or`)
    - `pub maxFnParams: Int = 6;`
    - `pub maxLineChars: Int = 100;` (exempts comments and string payloads)
    - `pub maxLineSymbols: Int = 20;` (excludes structural delimiters `( ) { } [ ] , ; .`)
    - `pub maxFileLines: Int = 600;`
    - `pub maxFileDecls: Int = 40;`

- **Step Q3.2 — Implement `lib/lite/compiler/lint.lt`:**
  - Pure AST + token-stream warning pass (`lintModule(mod, limits): List<diag.Diagnostic>`) with severity `.Warning` (never mutating AST or blocking compilation unless `denyWarnings` is set).
  - Structural checks:
    1. Function body lines (`maxFnLines`), token/symbol budget (`maxFnSymbols`), max control-flow nesting depth (`maxFnDepth`, keeping `else if` flat), cyclomatic complexity (`maxFnComplexity`), parameter count (`maxFnParams`).
    2. Line character width (`maxLineChars`, exempting comments and string literals) and semantic token density (`maxLineSymbols`, excluding structural delimiters).
    3. File size (`maxFileLines`) and top-level declaration count (`maxFileDecls`).
    4. Canonical import ordering (`sortedImports`, sharing the exact sort-key function with `format.lt` so linter and formatter can never disagree!).
    5. Optional undocumented public declarations (`warnUndocumented`).

- **Step Q3.3 — Wire into `check.lt`, `tools/src/checker.lts`, and `lsp.lt`:**
  - Run `lintModule` during `checkProject` when warnings are enabled (default on entry module or workspace source modules; configurable via `--warn-all`).
  - Add CLI flags to `tools/src/checker.lts` (`--no-warn`, `--deny-warnings`, `--warn-undocumented`, `--warn-all`, `--sort-imports`, `--no-sort-imports`, `--max-fn-lines`, `--max-fn-symbols`, `--max-fn-depth`, `--max-fn-complexity`, `--max-fn-params`, `--max-line-chars`, `--max-line-symbols`, `--max-file-lines`, `--max-file-decls`), parsing `--<flag>=<val>` using `flagEq.length()` (no hardcoded slice offsets).
  - Surface lint warnings in `lib/lite/compiler/lsp.lt` with LSP severity `2` (Warning) alongside type/parse errors.
  - Add focused tests covering every threshold, `0`-disables behavior, `lite.lt` manifest overrides, CLI override precedence, and LSP warning publication.

---

### Stage Q4 — `core/test.lt` Assertion Ergonomics

**Goal:** Fill the small assertion gaps in `lib/core/test.lt` while preserving Lite's superior generic `Equatable + Debug` design.

- Add to `lib/core/test.lt`:
  - `pub fail := fn(message: String): Unit`
  - `pub checkNotEq := fn<T: Type<Equatable, Debug>>(name: String, unexpected: T, actual: T): Unit`
  - `pub checkContains := fn(name: String, haystack: String, needle: String): Unit`
  - `pub checkStartsWith := fn(name: String, text: String, prefix: String): Unit`
  - `pub checkEndsWith := fn(name: String, text: String, suffix: String): Unit`
- Add focused unit tests in `lib/tests/` and consider adopting them in `tools/src/new.lts` starter test templates.

---

### Stage Q5 — Constant-Global Optimization, Hygiene & Playground Verification

**Goal:** Bring the compiler-level performance win and reliability hardening that aren't yet in Lite.

- **Step Q5.1 — Immutable Constant-Global Propagation & Dead-Global Compaction (`lib/lite/compiler/opt.lt`):**
  - Scan `m.globals` + all blocks/expressions in `m`:
    - Identify immutable globals (`not g.isMut`, never targeted by `GlobalSet` or `AddrOf` outside initialization, not externally exported/linked) whose `initExprId` is a pure scalar/string constant (`IntConst`, `FloatConst`, `BoolConst`, `StringConst`, `UnitConst`).
    - Replace every `GlobalGet` of those globals with the constant expression directly (enabling downstream `foldConstants` and `foldConstBranchesAndDeadTemps` to fire even more aggressively!).
    - Drop unreferenced non-exported globals (and any dead init statements) cleanly across C11, Direct WASM, and LiteVM.
  - Add 3-backend parity + LMIR IR-inspection tests proving constant globals fold away while `mut` / `AddrOf` / side-effecting globals stay intact.

- **Step Q5.2 — Audit hardcoded prefix-slice lengths & emitter import-order independence:**
  - Replace hardcoded `.slice(N, ...)` flag/prefix lengths in `tools/src/checker.lts` (e.g., `--lvm-fn=`, `--lvm-gas=`, etc.) and `lib/lite/` with `prefix.length()`.
  - Verify `emit-c.lt`, `emit-wasm.lt`, and `lvm.lt` have zero accidental dependency on module import order when imports are sorted canonically.

- **Step Q5.3 — End-to-end Playground interactive/canvas execution proof (`site/features.test.ts`):**
  - Audit `site/play-samples.ts` and `site/features.test.ts` to ensure every interactive / canvas sample compiles through full `optimizeLmir` + Direct WASM / LiteVM and executes its init/frame/input callbacks without missing or pruned exports.

---

### Stage Q6 — Codebase-Wide Canonical Formatting & Bootstrap Rollout

**Goal:** Apply the new formatter & layout cleanly across the Lite repository itself and lock it into repo verification.

- **Step Q6.1 — Configure `FormatConfig` in root `lite.lt`:**
  - Set workspace formatting defaults in `/Users/ho/Projects/LiteScript/lite.lt`:
    `FormatConfig { indentWidth = 4, lineWidth = 0, sortImports = true, imports = .Bottom, fileDoc = .Footer, exclude = [...] }`
    (`lineWidth = 0` preserves existing multi-arg call wrapping so all compiler modules remain `<= 250` lines/fn under `compiler-hygiene-audit.test.lts`, while `FormatConfig.lineWidth = 100` remains the library default for new projects and `--line-width=N`).
- **Step Q6.2 — Reformat `lib/`, `tools/`, and `samples/` in clean atomic commits:**
  - Run `./bin/lite fmt --imports=bottom --file-doc=footer lib tools samples` (keeping `language/examples/` and small syntax fixtures clean/verified).
  - Verify single-pass idempotency: `./bin/lite fmt --check --imports=bottom --file-doc=footer lib tools samples`.
  - Update `.agents/rules/documentation.md` to document header & footer module doc conventions.
- **Step Q6.3 — Full 3-generation bootstrap & verification:**
  - Run `./bin/lite bootstrap` (3-gen C11 + Direct WASM fixed point), `./bin/lite doctor`, `./bin/lite test`, `site` build + `features.test.ts`, and `bench` to verify zero regressions and measure constant-global / bundle-size wins.

---

## 4. Recommended Execution Order & Commit Boundaries

1. **Commit 1 (Stage Q1):** Configurable `FormatConfig` + `format.lt` (`indentWidth`, `lineWidth`, canonical 3-group import sorting, `imports`, `fileDoc`, `exclude`, LSP & CLI wiring + tests).
2. **Commit 2 (Stage Q2):** Bottom-of-file import verification tests + footer module doc support in `docgen.lt` & `lsp.lt`.
3. **Commit 3 (Stage Q3):** `LintConfig` + `lib/lite/compiler/lint.lt` + `lite check` / `lite lsp` warnings + tests.
4. **Commit 4 (Stage Q4):** `core/test.lt` assertion helpers (`fail`, `checkNotEq`, `checkContains`, `checkStartsWith`, `checkEndsWith`).
5. **Commit 5 (Stage Q5):** Immutable constant-global propagation & dead-global compaction in `opt.lt` + prefix-length hygiene + Playground interactive sample proof.
6. **Commit 6 (Stage Q6):** Configure `lite.lt` `FormatConfig`, format `lib/`, `tools/`, `samples/` to bottom imports + footer docs, update docs/rules, and run full 3-gen bootstrap & verification.
