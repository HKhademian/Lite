# Lite Workspace, Project Config, Toolchain Manager, and Lib-First Tooling Plan

Status: **Completed, 2026-12-04 (`Stages W1–W5`, `Steps W1.1–W5.2`, `Gates W1–W5` all complete and verified)**. This document records the staged execution plan that ran after the [LiteMIR Hardening, Code Quality, and Internals Documentation Plan](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) (`Stages 0–4`, `Steps 0.1–4.2`) and [Freestanding Runtime Plan](lite://repo/docs/plans/freestanding-runtime-plan.md) (`Stages R0–R4`).

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 1. **Completed:** [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md) — `Steps 0–5` (v2 self-hosting + v1 retirement complete).
> 2. **Completed:** [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) — `Stages 0–4`, `Steps 0.1–4.2`, `Gates 0–4`.
> 3. **Completed:** [`freestanding-runtime-plan.md`](lite://repo/docs/plans/freestanding-runtime-plan.md) — `Stages R0–R4`, `Steps R0.1–R4.2`, `Gates R0–R4` (`R` prefix = *Runtime*).
> 4. **Completed (this plan):** [`workspace-and-tooling-plan.md`](lite://repo/docs/plans/workspace-and-tooling-plan.md) — **`Stages W1–W5`**, **`Steps W1.1–W5.2`**, **`Gates W1–W5`** (`W` prefix = *Workspace & Tooling*).
> 5. **Active Next — Legacy Cleanup, Portable VM, Inspector & DX Track:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — `Stages V0–V5`, `Steps V0.1–V5.2`, `Gates V0–V5` (`V` prefix = *VM, Visual Inspector & DX*).
> 6. **Queued Next — Language Module Feature Track:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — `Stages M0–M5`, `Steps M0.1–M5.2`, `Gates M0–M5` (`M` prefix = *Modules*).
> 7. **Queued Next — Control, Resumables & Concurrency Track:** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — `Stages C0–C7`, `Steps C0.1–C7.3`, `Gates C0–C7` (`C` prefix = *Control State Machines, Coroutines & Concurrency*; `Stage C1` is independent).

Its goal is to turn Lite from a repo-bound self-contained tree into a **standalone, user-facing developer toolchain** with first-class **Workspaces**, **Projects**, **format-agnostic Config**, **Library-First SDKs**, and a **single user-facing `lite` orchestrator/router** backed by focused single-purpose leaf tools.

---

## Guiding Principles & Non-Negotiables

1. **One Clean User-Facing Entrypoint (`lite`), Modular Leaf Binaries Underneath:**
   - Users interact primarily with one clean tool (`lite`), which handles toolchain management, workspace/project discovery, environment wiring, and routing.
   - Underneath, `lite` routes to single-purpose leaf binaries (`lite <cmd>` -> `lite-<cmd>`, `lite help` -> `lite-help`, `litec` -> `lite-compile` -> `lite-compile-{c,wasm,clif,...}`).
   - When a command domain grows, group it cleanly under nested subcommand routers (e.g., `lite toolchain ...`, `lite pkg ...`, `lite workspace ...`) rather than cramping top-level help.
2. **Pure, Explicit Leaf Tools (Zero Hidden Magic):**
   - Single-purpose leaf tools (`lite-compile-c`, `lite-compile-wasm`, `lite-compile-clif`, `lite-fmt`, `lite-check`, `lite-lsp`, ...) never guess repo roots or hardcode `config/versions.json` markers.
   - When invoked via `lite`, `lite` supplies all resolved paths/env (`LITE_HOME`, `LITE_STDLIB_DIR`, `LITE_BIN_DIR`, `LITE_WORKSPACE_ROOT`, `LITE_PROJECT_ROOT`). When invoked directly, the caller explicitly passes paths/flags (like `rustc`/`clang`).
3. **Library-First Tooling (`lib/lite/*` is the Real API):**
   - Every tool's logic lives in a public, reusable library in `lib/lite/*` (just like importing the TypeScript compiler API for custom pipelines/automation).
   - Every CLI binary is a thin argument-parsing and terminal-I/O frontend over `lib/lite/*`, with zero core logic trapped inside `tools/src/internal/*`.
4. **Zero-Manifest Single-File Mode Always Works:**
   - `lite run hello.lts` and `lite build hello.lts` continue to work anywhere on disk with zero manifest, backed by an ephemeral default `Project` and the active toolchain's `lib/` + `lib/$preload.lt`.
5. **Lite Itself Is a Lite Workspace (Dogfooding, Zero Special Cases):**
   - LiteScript's own repository uses the exact same Workspace + Project manifest model as any user project—setting its root explicit-only `$preload.lt`, overriding `stdlib = "./lib"`, declaring `lib`, `compiler`, individual tool binaries, and `site` as workspace members (each independently splittable into its own project later), and declaring repo maintainer workflows (`bootstrap`, `verify`, `release`, `docs`, `site`) as workspace tools/tasks.
6. **Self-Hosted, Format-Agnostic Configuration (`lite.lt` + `lib/data/*`):**
   - One canonical typed schema (`WorkspaceConfig`, `ProjectConfig`) in `lib/lite/project.lt`.
   - Native **`lite.lt`** (typed Lite config evaluated deterministically via LiteVM `comptime`) works with zero external parsers and full LSP/formatter support.
   - Declarative data formats (`lite.json`, and later `lite.toml`, `lite.yaml`, `lite.xml`) deserialize into the **exact same typed records** through self-hosted `lib/data/*` `Encoder`/`Decoder` codecs (`lib/data/serializable.lt`).

---

## Execution Reporting & Plan-Deviation Protocol

The executor **must** provide frequent, structured status updates throughout `Stages W1–W5`:

1. **Per-Step Progress & Remaining Work:** After every completed step or atomic commit (and at every Stage/Gate boundary), report:
   - **Active / Completed ID & Name:** exact `Stage W# / Step W#.# — <Name>` + commit hash(es).
   - **Remaining Steps:** ordered remaining steps in the current stage and the next step to execute.
   - **Verification Status:** exact commands/gates run and pass/fail results.
2. **Immediate Reporting of Plan Changes, Findings & Blocker Resolutions:** Whenever an unplanned blocker, missing runtime/compiler primitive, or hidden coupling requires an intermediate fix or deviation not listed in the step, report it immediately:
   - **Finding / Blocker:** root cause with exact file/symbol references.
   - **Immediate Resolution:** concrete workaround or prerequisite fix implemented to unblock the step.
   - **Plan Impact:** whether the plan was amended, any follow-up cleanup queued for a later stage, or any design decision needing user sign-off.

---

## Target Architecture

```mermaid
flowchart TB
    USER["User / CI / IDE"] --> LITE["lite (Single User-Facing Orchestrator, Toolchain Manager & Router)"]
    LITE -->|"manages"| TC["~/.lite/toolchains/<ver>/ (Runtimes, Updates, Pinned Versions)"]
    LITE -->|"resolves & exports env"| ROUTERS["Sub-Routers & Single-Purpose Leaf Tools"]

    subgraph CLI["Modular CLI Binaries (Thin Frontends)"]
        ROUTERS --> LC["litec / lite-compile"]
        LC --> LCC["lite-compile-c"]
        LC --> LCW["lite-compile-wasm"]
        LC --> LCF["lite-compile-clif / ..."]
        ROUTERS --> LBLD["lite-build / lite-run / lite-test"]
        ROUTERS --> LDEV["lite-check / lite-lsp / lite-fmt / lite-help"]
        ROUTERS --> LTM["lite-toolchain / lite-pkg / workspace tasks"]
    end

    CLI -->|"imports"| SDK
    CUSTOM["User Automation / Custom Scripts"] -->|"imports"| SDK

    subgraph SDK["Public Library-First SDK (lib/lite/*)"]
        TMOD["lite/toolchain"]
        PMOD["lite/project (Workspace + Project + Config Loaders)"]
        CMOD["lite/compiler (v2 Lexer, AST, Check, LiteMIR, Backends, LiteVM)"]
        BMOD["lite/builder | lite/runner | lite/tester | lite/formatter | lite/docgen | lite/lsp"]
    end

    PMOD --> DATA["lib/data/* (serializable, json, future toml/yaml/xml) + LiteVM comptime (lite.lt)"]
```

---

## Stage W1 — Toolchain, Project Model & Compiler Multi-Root Isolation

Decouple toolchain installation from user workspaces/projects in atomic commit order (`W1.1 -> W1.2 -> W1.3`) and eliminate every hardcoded `findRepoRoot()` / `config/versions.json` assumption from the compiler and core libraries. Builds on the hardened v2 compiler and LiteVM from [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) (`Stages 0–2`).

### Step W1.1 — Toolchain Discovery & Env Contract (`lib/lite/toolchain.lt`)
- **W1.1.1 Toolchain layout descriptor:** Model an installed Lite toolchain (`ToolchainInfo`: `homeDir`, `binDir`, `stdlibDir`, `defaultPreloadPath`, `compilerCPath`, `compilerWasmPath`, `version`, `channel`).
- **W1.1.2 Explicit env contract:** Standardize environment variables exported by `lite` to leaf tools and external plugins (`LITE_HOME`, `LITE_BIN_DIR`, `LITE_STDLIB_DIR`, `LITE_WORKSPACE_ROOT`, `LITE_PROJECT_ROOT`).

### Step W1.2 — Workspace & Project Schema and Config Loaders (`lib/lite/project.lt`)
- **W1.2.1 Canonical typed schema:** Define `WorkspaceConfig`, `ProjectConfig`, `ProjectKind` (`App`, `Library`, `Tool`), `TargetConfig`, `BuildProfile`, `PreloadConfig` (`Default`, `None`, `Path(String)`), `StdlibConfig` (`Default`, `Path(String)`), `DependencySpec`, `TestConfig`, `FormatConfig`, and `TaskConfig`.
- **W1.2.2 Native `lite.lt` loader:** Evaluate declarative/comptime `lite.lt` manifests deterministically through LiteVM with strict gas/effect sandboxing, returning typed `WorkspaceConfig` / `ProjectConfig`.
- **W1.2.3 Declarative `lite.json` loader via `lib/data/serializable.lt`:** Extend `Decoder` in [`lib/data/serializable.lt`](lite://repo/lib/data/serializable.lt) to support nested objects, arrays, and maps, and implement `Serializable`/`Deserializable` for `WorkspaceConfig`/`ProjectConfig` so `lite.json` loads into the exact same schema. Reject directories containing multiple conflicting manifest files with a clear diagnostic.
- **W1.2.4 Discovery & single-file fallback:** Walk upward from `cwd` or target file to resolve enclosing `Project` and optional parent `Workspace`; when no manifest exists, synthesize an ephemeral single-file `Project` using the active toolchain's defaults.

### Step W1.3 — Compiler Multi-Root `CheckSession` & Explicit Leaf Driver
- **W1.3.1 Explicit roots in [`check.lt`](lite://repo/lib/lite/compiler/check.lt):** Replace the single `rootDir: String` on `CheckSession` with explicit `{ projectRoot, stdlibRoot, packageRoots: Map<String, String>, preloadPath }`.
- **W1.3.2 Exact package & stdlib ownership:** Determine `isStdlib` and active-vs-demand checking strictly from `stdlibRoot` / `packageRoots` ownership (removing substring checks like `abs.contains("/lib/")`), and isolate each package's `$preload.lt` cleanly without `skipCanonPath` workarounds.
- **W1.3.3 Explicit leaf flags on [`driver.lt`](lite://repo/lib/lite/compiler/driver.lt):** Remove repo-marker auto-detection (`hasRepoMarkers`); accept explicit `--stdlib`, `--project`, `--pkg name=dir`, `--preload` flags (or `LITE_*` env vars supplied by `lite`), preserving `--dump-*` inspection flags from [Step 3.2](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md#step-32--wire-standalone-cli---dump--flags-publish-to-online-site--cross-link).

### Gate W1 — Stage W1 Verification Gate
- Standalone compilation test creates a temporary project completely outside the LiteScript repository (e.g., `/tmp/ext-app/` with `lite.lt` and `lite.json` variants + a zero-manifest `.lts` script) and verifies `check`, Direct `.wasm`, `C11`, and `LiteVM` all resolve `core/*` and `type/*` cleanly.
- A user project containing its own `lib/` subdirectory is checked in `ActiveAll` mode (never misclassified as stdlib).

---

## Stage W2 — Library-First Tooling SDK (`lib/lite/*`)

Upgrade every public `lib/lite/*` module into a complete, project-aware reusable SDK in atomic commit order (`W2.1 -> W2.2 -> W2.3`) so both CLI binaries and custom user automation scripts consume the exact same library API.

### Step W2.1 — Project-Aware Compiler & Frontend SDK Facades
- **W2.1.1 Multi-root compiler facades:** Upgrade the v2 facades in [`lib/lite/compiler.lt`](lite://repo/lib/lite/compiler.lt), [`lib/lite/checker.lt`](lite://repo/lib/lite/checker.lt), [`lib/lite/lexer.lt`](lite://repo/lib/lite/lexer.lt), [`lib/lite/parser.lt`](lite://repo/lib/lite/parser.lt), and [`lib/lite/eval.lt`](lite://repo/lib/lite/eval.lt) to accept `ProjectConfig` / explicit multi-root `ToolchainInfo` contexts across `LiteToken`, `LiteAST`, `LiteCheck`, `LiteMIR`, `Direct .wasm`, `C11`, `LiteVM`, and `pkg`.
- **W2.1.2 Programmatic pipeline hooks:** Expose structured diagnostics, dependency graph queries, and in-memory virtual files so user scripts can drive custom builds, codegen, and static analysis directly in Lite.

### Step W2.2 — Reusable Project Tester & Workspace-Aware LSP Libraries
- **W2.2.1 Extract `lib/lite/tester.lt`:** Move reusable project test discovery and execution out of [`tools/src/internal/unit-tests.lt`](lite://repo/tools/src/internal/unit-tests.lt) into `lib/lite/tester.lt` so any user project can run `*.test.lts` suites programmatically or via CLI.
- **W2.2.2 Expose `lib/lite/lsp.lt`:** Wrap [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) with workspace-aware project resolution (honoring LSP `rootUri` / `workspaceFolders` and per-project `lite.lt` / `lite.json` manifests).

### Step W2.3 — Project-Aware Builder, Runner, Formatter & Docgen Libraries
- **W2.3.1 Project-context integration:** Update [`builder.lt`](lite://repo/lib/lite/builder.lt), [`runner.lt`](lite://repo/lib/lite/runner.lt), [`formatter.lt`](lite://repo/lib/lite/formatter.lt), and [`docgen.lt`](lite://repo/lib/lite/docgen.lt) to consume `lite/project` + `lite/toolchain` (reading default platform, profiles, formatting rules, and source roots from the project manifest).
- **W2.3.2 Retire internal root duplication:** Remove duplicated `findRepoRoot()` logic from [`lib/lite/internal/tool-host.lt`](lite://repo/lib/lite/internal/tool-host.lt).

### Gate W2 — Stage W2 Verification Gate
- An external user script importing `lite/project`, `lite/compiler`, `lite/builder`, `lite/formatter`, and `lite/tester` compiles and automates a custom project workflow with zero dependency on `tools/src/internal/*`.

---

## Stage W3 — Unified `lite` Router, Single-Purpose Leaf Binaries & Toolchain Manager

Make `lite` the single clean user-facing CLI orchestrator and toolchain manager in atomic commit order (`W3.1 -> W3.2 -> W3.3`), backed by pure single-purpose leaf executables.

### Step W3.1 — Pure `lite` Router & Dynamic Subcommand Dispatch
- **W3.1.1 Pure router architecture:** Refactor [`tools/src/cli.lts`](lite://repo/tools/src/cli.lts) so `lite` holds zero hardcoded domain logic: it resolves toolchain + workspace/project, exports `LITE_*` env vars, and routes `lite <cmd>` -> `lite-<cmd>` across (1) active workspace tools/tasks, (2) active toolchain `LITE_BIN_DIR`, and (3) `PATH` `lite-*` plugins.
- **W3.1.2 Nested subcommand routers:** Keep top-level `lite help` focused by grouping growing namespaces under dedicated sub-routers (`lite compile ...` -> `lite-compile`, `lite toolchain ...` -> `lite-toolchain`, `lite self ...` -> `lite-self`).

### Step W3.2 — Single-Purpose Leaf Binaries & Zero-Arg Project Commands
- **W3.2.1 Dedicated leaf binaries:** Split bundled subcommand flags into focused leaf executables: `lite-help` (dynamic help from installed + workspace tools), `lite-lsp`, `lite-play`, `lite-init` / `lite-new`, and `lite-compile` (target router) -> `lite-compile-c` / `lite-compile-wasm` / `lite-compile-lvm` (plus future `lite-compile-clif`), with `litec` aliasing `lite-compile`. Retire legacy `lite-compile-ts` references.
- **W3.2.2 Zero-arg project workflows:** Make `lite run`, `lite build`, `lite check`, `lite test`, `lite fmt`, and `lite docgen` operate on the active `Project`/`Workspace` when invoked without explicit file arguments, while keeping explicit single-file arguments working identically.

### Step W3.3 — Toolchain, Runtime & Update Management (`lite toolchain` / `lite self`)
- **W3.3.1 Multi-version toolchain store:** Manage installed Lite toolchains/runtimes under `~/.lite/toolchains/<version-or-channel>/` with a default active toolchain and per-project version pinning in the project/workspace manifest (like `rustup` / `nvm` / `gradlew`).
- **W3.3.2 Toolchain & self-update commands:** Implement `lite toolchain list|install|use|remove|env` and `lite self update|status` (via `lite-toolchain` / `lite-self` over `lib/lite/toolchain.lt`).
- **W3.3.3 Optional project wrapper (`litew`):** Support generating a lightweight project wrapper/pin for reproducible zero-setup CI and contributor builds.

### Gate W3 — Stage W3 Verification Gate
- `lite new demo && cd demo && lite check && lite test && lite build && lite run` passes end-to-end in an isolated directory outside the LiteScript repo.
- Calling `lite-compile-wasm --stdlib <dir> ...` directly succeeds with explicit paths and fails with a clear diagnostic (zero silent repo-walking) when required paths are omitted.
- `lite lsp` resolves imports, hover, and completions cleanly inside both external user projects and the LiteScript workspace.

---

## Stage W4 — Dogfood LiteScript Itself as a Lite Workspace

Convert the LiteScript repository itself into a standard Lite Workspace in atomic commit order (`W4.1 -> W4.2`) and retire all repo-specific root-discovery hacks.

### Step W4.1 — Root Workspace Manifest & Member Projects
- **W4.1.1 Root workspace `lite.lt`:** Define the LiteScript root workspace with `preload = "./$preload.lt"`, `stdlib = "./lib"`, shared build/cache settings, and workspace members (`lib`, `compiler`, individual tool projects under `tools/`, `site`).
- **W4.1.2 Independent member manifests:** Give each major workspace member (`lib`, `compiler`, tools, `site`) clean project metadata so any component can be built, tested, versioned, or split into an independent repository without code changes.

### Step W4.2 — Workspace-Scoped Maintainer Tools & Repo-Hack Retirement
- **W4.2.1 Workspace-scoped maintainer commands:** Register Lite-repo-only commands (`bootstrap`, `verify`, `doctor`, `release`, `bench`, `wipe`, `site-*`, `challenge-*`) as workspace tools/tasks so they remain available via `lite <cmd>` inside the LiteScript repo without leaking into external user installations.
- **W4.2.2 Retire [`tools/src/internal/project.lt`](lite://repo/tools/src/internal/project.lt) repo hacks:** Replace all `findRepoRoot()` calls with `lite/project` + `lite/toolchain`, shrinking repo-specific release/seed metadata (`config/versions.json`, bootstrap seed provenance) into a minimal internal helper used only by `lite-release` and `lite-bootstrap`.

### Gate W4 — Stage W4 Verification Gate
- `./bin/lite test --full`, `./bin/lite bootstrap verify`, and `./bin/lite docs --check` pass cleanly through the Lite Workspace manifest with zero `findRepoRoot` repo-marker walks in `lib/lite/*`.

---

## Stage W5 — Self-Hosted `lib/data/*` Multi-Format Config Codecs

Expand self-hosted serialization codecs in `lib/data/*` in atomic commit order (`W5.1 -> W5.2`) so declarative project/workspace configs work in every major format with zero external dependencies.

### Step W5.1 — Pure-Lite TOML, YAML & XML Codecs (`lib/data/*`)
- **W5.1.1 Codec implementations:** Implement `Encoder` and `Decoder` (from [`lib/data/serializable.lt`](lite://repo/lib/data/serializable.lt)) for `lib/data/toml.lt`, `lib/data/yaml.lt` (core/safe subset), and `lib/data/xml.lt` in pure self-hosted Lite.
- **W5.1.2 Codec conformance tests:** Add unit/round-trip test suites covering scalars, nested records, arrays, maps, comments, escaping, and malformed-input diagnostics across all codecs.

### Step W5.2 — Multi-Format Manifest Loaders & Config Export Command
- **W5.2.1 Register declarative loaders:** Wire `lite.toml`, `lite.yaml` / `lite.yml`, and `lite.xml` loaders into `lib/lite/project.lt` against the exact same `WorkspaceConfig` / `ProjectConfig` schema.
- **W5.2.2 Config conversion helper:** Add `lite config --export <lt|json|toml|yaml|xml>` (and schema validation) so users and CI can convert or inspect resolved manifests cleanly.

### Gate W5 — Stage W5 Verification Gate
- Round-trip differential tests verify identical `ProjectConfig` / `WorkspaceConfig` records loaded from `lite.lt`, `lite.json`, `lite.toml`, `lite.yaml`, and `lite.xml`.
- Conflicting manifests in the same directory produce a clear compile/load diagnostic.

---

## Milestone Summary

| Stage | Steps | Primary Deliverable | Key Outcome | Exit Gate |
|---|---|---|---|---|
| **Stage W1** | `W1.1–W1.3` | `lite/toolchain` + `lite/project` + multi-root `CheckSession` | Clean separation of installed toolchain, stdlib, workspace, and user project (`lite.lt` + `lite.json`) | **Gate W1:** External `/tmp/ext-app` compiles & runs cleanly across `C11`/`.wasm`/`LiteVM` |
| **Stage W2** | `W2.1–W2.3` | Library-first `lib/lite/*` SDK | Every tool (`compiler`, `checker`, `builder`, `runner`, `tester`, `formatter`, `docgen`, `lsp`) usable as a project-aware Lite library | **Gate W2:** External custom automation script runs using `lib/lite/*` only |
| **Stage W3** | `W3.1–W3.3` | Pure `lite` router + leaf binaries + `lite toolchain` manager | Single user-facing `lite` CLI managing toolchains/updates and routing to pure single-purpose leaf tools | **Gate W3:** `lite new` -> `check`/`test`/`build`/`run`/`lsp` green outside repo; explicit leaf tools verified |
| **Stage W4** | `W4.1–W4.2` | LiteScript itself as a Lite Workspace | Dogfoods `stdlib = "./lib"`, root `$preload.lt`, workspace member projects, and workspace-scoped maintainer tasks | **Gate W4:** Full test suite + 3-gen bootstrap green with zero repo-marker hacks in `lib/lite/*` |
| **Stage W5** | `W5.1–W5.2` | Self-hosted `lib/data/{toml,yaml,xml}.lt` codecs | Format-agnostic manifests (`lite.lt`, `lite.json`, `lite.toml`, `lite.yaml`, `lite.xml`) sharing one typed schema | **Gate W5:** Round-trip parity across all 5 manifest formats |
