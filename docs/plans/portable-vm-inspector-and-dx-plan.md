# Lite Portable Binary VM, Live Pipeline Inspector, LSP & DX Plan

Status: **Agreed staged execution plan, 2026-12-04 (Active Next)**. This document specifies the concrete step-by-step execution plan (**`Stages V0–V5`**, **`Steps V0.1–V5.2`**, **`Gates V0–V5`**) covering pre-VM legacy retirement (`#host`, `builtin/`, `$getIndex`/`$setIndex`/`$drop` hooks, dead v1 `"ts"`/emitter remnants), idiomatic Lite cleanup (named constants, value-enums, `distinct`/`alias` scalar types), explicit 3-mode `#inline` / `#inline(always)` / `#inline(never)` function inlining control, eliminating relative `../../tools/` test imports, retiring the odd legacy top-level `compiler/` folder (relocating seeds to `bootstrap/`, tests to `lib/tests/compiler/`, internals/plans/reports to `docs/`), and the proven architectural wins from the sibling **Mini** compiler/runtime/playground track (`https://github.com/HKhademian/Mini`, local sibling `../MiniLang`)—specifically: portable binary `.ltbc` / `.lmir` distribution, 3-tier tree-shaken standalone VM & Lua-like C11 companion embedding, a live multi-stage Playground Output Inspector with compressed `#code=` sharing and in-browser formatting, persistent JSON-RPC stdio LSP upgrades (`documentSymbol`, `formatting`, `cache.lt` sync, `lite://` → `file://` hover rewriting) + VS Code LSP integration, `-O3` native build & test-pool ergonomics, and living-doc hygiene.

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 1. **Completed:** [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md) — `Steps 0–5` (v2 self-hosting + v1 retirement complete).
> 2. **Completed:** [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) — `Stages 0–4`, `Steps 0.1–4.2`, `Gates 0–4` (completed at `45662a11`, including standalone `--dump-tokens`/`--dump-ast`/`--dump-lmir` and the online Compiler Internals section).
> 3. **Completed:** [`freestanding-runtime-plan.md`](lite://repo/docs/plans/freestanding-runtime-plan.md) — `Stages R0–R4`, `Steps R0.1–R4.2`, `Gates R0–R4` (`R` prefix = *Runtime*, plus `lt_math_*` freestanding math naming).
> 4. **Completed:** [`workspace-and-tooling-plan.md`](lite://repo/docs/plans/workspace-and-tooling-plan.md) — `Stages W1–W5`, `Steps W1.1–W5.2`, `Gates W1–W5` (`W` prefix = *Workspace & Tooling*, completed at `ffeed5ac`).
> 5. **Active Next — Legacy Cleanup, Portable VM, Inspector & DX Track (this plan):** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — **`Stages V0–V5`**, **`Steps V0.1–V5.2`**, **`Gates V0–V5`** (`V` prefix = *VM, Visual Inspector & DX*, preventing ID collisions across cross-links, commits, and progress reports).
> 6. **Queued Next — Language Module Feature Track:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — **`Stages M0–M5`**, **`Steps M0.1–M5.2`**, **`Gates M0–M5`** (`M` prefix = *Modules*).
> 7. **Queued Next — Control, Resumables & Concurrency Track:** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — **`Stages C0–C7`**, **`Steps C0.1–C7.3`** (`C1.0–C1.4`), **`Gates C0–C7`** (`C` prefix = *Control State Machines, Coroutines & Concurrency*; Submit/Park multiplexing, move-only frames, union yield lifting, flat `br_table` lowering; `Stage C1` is pure-Lite and independent).
>
> **Cross-Track Sequencing (`V0–V5` -> `M0–M5` -> `C0–C5`):** Starting with **`Stage V0`** removes all remaining v1 legacy bindings (`builtin/`, `lib/lite/host.lt`, `#host`, `$getIndex`/`$setIndex`/`$drop`, dead v1 emitters/`"ts"` branches), standardizes idiomatic Lite style (`const`, value-enums, `distinct`/`alias` scalar types), and eliminates relative `../../tools/` test imports before any new compiler or VM subsystems are written. `V1–V5` then delivers binary `.ltbc`/`.lmir`, standalone `litevm`/`liblitevm`, the Playground Pipeline Inspector, upgraded persistent `lite-lsp` + VS Code client, `-O3`, and heavy-job test pooling before `M0–M5` (inline & parameterized modules) and `C0–C5` (state machines, resumables, streams & host bridges). Because both `M0–M5` and `C2–C3` lower completely inside `LiteCheck` + `LiteMIR` with zero backend/VM changes, both tracks immediately inherit `V0`'s clean codebase, `V2`'s `.ltbc`/`liblitevm` runner, `V3`'s Pipeline Inspector, and `V4`'s persistent LSP and test-runner pool. (`Stage C1` is pure-Lite and can start at any time.)

Follow the **Execution Reporting & Plan-Deviation Protocol** in [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md#execution-reporting--plan-deviation-protocol) and land each step in atomic commit order:
`V0.1 -> V0.2 -> V0.3 -> V0.4 -> V0.5 -> V0.6 -> [Gate V0 + 3-gen seed promote] -> V1.1 -> V1.2 -> V1.3 -> [Gate V1] -> V2.1 -> V2.2 -> V2.3 -> [Gate V2 + compiler.wasm rebuild] -> V3.1 -> V3.2 -> V3.3 -> [Gate V3] -> V4.1 -> V4.2 -> V4.3 -> [Gate V4 + 3-gen seed promote] -> V5.1 -> V5.2 -> [Gate V5]`.

---

## 1. Motivation & Proven Reference Map (Mini → Lite)

LiteScript already leads on rich static typing, Direct `.wasm`, 16-byte SSO `lt_str` + SWAR + 256-slot UTF-8 cursor caching, CoW value containers, `#intrinsic #protected` lifecycle (`Init`/`Move`/`Copy`/`Drop` + `defer`), and Stage 2 semantic LiteMIR optimizations ([`2026-12-03-freestanding-runtime-report.md`](lite://repo/docs/reports/compiler/2026-12-03-freestanding-runtime-report.md)).

Meanwhile, the sibling **Mini** project proved five concrete runtime, distribution, and developer-experience capabilities that LiteScript currently lacks or only exposes partially:

| Area | Current State in LiteScript | Proven Reference in Mini (`HKhademian/Mini` / `../MiniLang`) | Planned Lite Stage |
|---|---|---|---|
| **Binary Bytecode & IR Loading** | [`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) (`serializeLvm`) and [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) (`serializeLmir`) emit text-only dumps (`LTBC_V1` / `LMIR_FORMAT_V2`) with **no binary wire format and no deserializer**. | Compact `MICO` v1 binary wire format (LEB128/zigzag + string/float pools, round-trip `encode_module`/`decode_module`) + JSON `MiniIR` round-trip loader — see [Mini `mir-and-bytecode.md`](https://github.com/HKhademian/Mini/blob/main/docs/mir-and-bytecode.md) and [`bytecode.mini`](https://github.com/HKhademian/Mini/blob/main/libs/compiler/bytecode.mini). | **Stage V1** (`V1.1–V1.3`) |
| **3-Tier Standalone VM & Lua-Like Companion** | `lvm.lt` only runs inside the full compiler (`--run-lvm` / `comptime`); no standalone tree-shaken `litevm` binary or embeddable C11 `liblitevm.a/.h` scripting companion with host-hook registration and per-frame scratch reset. | 3 tree-shaken C11 tiers (`MiniEval`, `MiniIR Runner`, `MiniVM` — **46 KB** `-O3` binary, **1.4 ms** startup), `--library` `.c`/`.h`, freestanding `mini_arena_reset()` — see [Mini `portable-vm-and-embedding.md`](https://github.com/HKhademian/Mini/blob/main/docs/portable-vm-and-embedding.md), [`vm.mini`](https://github.com/HKhademian/Mini/blob/main/libs/compiler/vm.mini), [`tools/minivm.mini`](https://github.com/HKhademian/Mini/blob/main/tools/minivm.mini), [`test/tiers.test.ts`](https://github.com/HKhademian/Mini/blob/main/test/tiers.test.ts), [`test/freestanding.test.ts`](https://github.com/HKhademian/Mini/blob/main/test/freestanding.test.ts). | **Stage V2** (`V2.1–V2.3`) |
| **Live Pipeline Inspector, Format & Compressed Share URLs** | [`site/src/pages.lt`](lite://repo/site/src/pages.lt) only inspects **WAT** & **C**; [`site/editor-client.ts`](lite://repo/site/editor-client.ts) encodes uncompressed base64url `#code=`; Playground has no **Format** button and no live **LiteMIR / LiteVM** tab. | Full Output Inspector (`Tokens`, `AST`, `MiniIR`, `MiniCode`, `JS`, `C11`, `C Header`), in-browser **Format**, stateless `v1z.` (`deflate-raw`) / `v1r.` `#share=` codec — see [Mini `website-and-linkage.md`](https://github.com/HKhademian/Mini/blob/main/docs/website-and-linkage.md), [`site/playground.ts`](https://github.com/HKhademian/Mini/blob/main/site/playground.ts), [`site/share.ts`](https://github.com/HKhademian/Mini/blob/main/site/share.ts). | **Stage V3** (`V3.1–V3.3`) |
| **Persistent Stdio LSP, `-O3` Defaults & Test-Pool Capping** | [`tools/src/lsp.lts`](lite://repo/tools/src/lsp.lts) (`bin/lite-lsp`) + [`lib/lite/lsp.lt`](lite://repo/lib/lite/lsp.lt) shipped in Stage W2–W3, but lack `documentSymbol`, `formatting`, `cache.lt` incremental sync, and `lite://` → `file://` hover rewriting; [`editors/vscode/src/extension.ts`](lite://repo/editors/vscode/src/extension.ts) still spawns `lite check` per edit; [`tools/src/build.lts`](lite://repo/tools/src/build.lts) defaults to `-O2`. | Persistent stdio JSON-RPC LSP with automatic `mini://` → `file://` hover rewriting ([`tools/lsp.mini`](https://github.com/HKhademian/Mini/blob/main/tools/lsp.mini)), `-O3` native bootstrap & tiers ([Mini `benchmarks.md`](https://github.com/HKhademian/Mini/blob/main/docs/benchmarks.md), [`tools/c-bootstrap.ts`](https://github.com/HKhademian/Mini/blob/main/tools/c-bootstrap.ts)), and `maxHeavy` concurrency capping ([`tools/test-pool.ts`](https://github.com/HKhademian/Mini/blob/main/tools/test-pool.ts)). | **Stage V4** (`V4.1–V4.3`) |
| **Living Internals Docs & Plan Cleanup** | `docs/` holds 181 files (~6.8 MB) mixing active specs with historical proposals; completed plans remain in `compiler/`. | Lean living architecture docs (`mir-and-bytecode.md`, `portable-vm-and-embedding.md`, `website-and-linkage.md`, `benchmarks.md`) with completed plans retired and 100% link-verified — see [Mini `README.md`](https://github.com/HKhademian/Mini/blob/main/README.md) & [Mini `bootstrap.md`](https://github.com/HKhademian/Mini/blob/main/docs/bootstrap.md). | **Stage V5** (`V5.1–V5.2`) |

> [!TIP]
> **Local Sibling Checkout Reference:** When working in a workspace where `LiteScript` and `MiniLang` sit side by side (`../MiniLang`), the corresponding local documentation files are:
> - `../MiniLang/docs/mir-and-bytecode.md`
> - `../MiniLang/docs/portable-vm-and-embedding.md`
> - `../MiniLang/docs/website-and-linkage.md`
> - `../MiniLang/docs/benchmarks.md`
> - `../MiniLang/docs/bootstrap.md`
> - `../MiniLang/docs/compiler.md`
>
> *(Note: All completed historical plans in `../MiniLang/.agents/plans/` were consolidated into those living docs at Mini commit `98a2ae9`.)*

---

## 2. Guiding Principles & Non-Negotiables

1. **Zero regressions across all targets & fixed points:** Every atomic commit keeps `LiteMIR -> C11`, `LiteMIR -> .wasm`, `LiteMIR -> LiteVM`, 3-generation bootstrap fixed points, and `site/build.test.ts` 100% green.
2. **True tree-shaking separation (Runtime ≠ Compiler):** Tier 3 (`litevm` / `liblitevm`) must never transitively import `lexer.lt`, `parser.lt`, `check.lt`, `lower*.lt`, `opt.lt`, `emit-c.lt`, or `emit-wasm.lt`. Reachability/DCE must guarantee zero compiler bytes in standalone VM artifacts.
3. **Deterministic, versioned, bounds-checked binary formats:** Both `.ltbc` (`LTBC` v1) and `.lmir` (`LMIR` v2 binary/canonical) must reject truncated buffers, unknown magic/version headers, out-of-range pool indices, and invalid opcodes with explicit structured errors (never UB or unhandled traps).
4. **Lua-like companion safety out of the box:** Embeddable `liblitevm` runs over Lite's freestanding C11 runtime with explicit host-function registration, deterministic instruction `gas` budgeting, and `lite_vm_reset_frame()` scratch reclamation so game loops and plugin hosts run indefinitely with bounded RSS.
5. **Backward-compatible web & editor contracts:** Compressed `#code=v1z.` / `#code=v1r.` URLs must continue decoding legacy uncompressed `#code=<base64url>` links seamlessly; the VS Code extension must degrade cleanly if `lite-lsp` is unavailable.
6. **Zero legacy bindings & idiomatic Lite everywhere:** Retire all v1 remnants (`builtin/`, `lib/lite/host.lt`, `#host`, `$getIndex`/`$setIndex`/`$drop`/`$copy` hooks, dead v1 emitters/`"ts"` branches) and relative `../../tools/` test imports up front in `Stage V0`. All compiler, VM, stdlib, and tooling code written in `V0–V5` (and subsequent `M0–M5` / `C0–C7`) uses named constants over repeated raw strings, value-enums over magic int/string tags, and self-documenting `distinct`/`alias` scalar types.

---

## 3. Target Architecture Overview

```mermaid
flowchart TB
    SRC["Lite Source (.lt / .lts)"] --> PIPE["LiteToken -> LiteAST -> LiteDecl -> LiteCheck -> LiteMIR -> Opt"]

    PIPE -->|"Tier 1: lite-eval"| T1["Full Source Runner (Compiler + LiteVM)"]
    PIPE -->|"encodeLmir"| LMIR["Portable .lmir Package (Typed Structured IR)"]
    LMIR -->|"Tier 2: liteir-run"| T2["IR Runner (decodeLmir + opt + LiteVM)"]
    PIPE -->|"compileLmirToLvm + encodeLvmBinary"| LTBC["Portable .ltbc Binary (LTBC v1 Bytecode)"]
    LTBC -->|"Tier 3: litevm / liblitevm.a/.h"| T3["Tiny Freestanding VM + C11 Host-Hook Companion"]

    PIPE -->|"Playground WASM Worker"| INSP["Live Inspector: Tokens | AST | LiteMIR (Pre/Post-Opt) | LiteVM | WAT | C11 | .h"]
    PIPE -->|"Persistent Stdio JSON-RPC"| LSP["lite-lsp -> VS Code (Diagnostics, Hover w/ file://, Def, Symbols, Format)"]
```

### Pipeline & Tooling Touch Map

| Stage | Primary Owning Files | Key Deliverables |
|---|---|---|
| **Stage V0** | `builtin/` *(deleted)*, `lib/lite/host.lt` *(deleted)*, `compiler/` *(retired -> `bootstrap/`, `lib/tests/compiler/`, `docs/{compiler,plans,reports}/`)*, `lib/{type,core,ds,gfx,external}/*`, `lib/lite/compiler/*`, `tools/src/*`, `lite.lt` | Retire `#host`/`builtin/`/`$getIndex`/`$setIndex`/`$drop`/v1 `"ts"` remnants; convert magic strings/ints to `const` + value-enums + `distinct`/`alias` scalar types; add 3-mode `#inline` / `#inline(always)` / `#inline(never)`; eliminate 167 relative test imports; retire legacy `compiler/` folder |
| **Stage V1** | [`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt), [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt), [`pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt), [`driver.lt`](lite://repo/lib/lite/compiler/driver.lt) | `LTBC` v1 binary encode/decode, `LMIR` v2 binary encode/decode, `--emit ltbc\|lmir-bin`, `--dump-lvm`, `--dump-lmir-pre`, `--run-ltbc`, `--run-lmir`, `--format` |
| **Stage V2** | `lib/lite/vm/{lvm-types,lvm-codec,lvm-rt,embed}.lt`, [`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt), `tools/src/{litevm,liteir-run,lite-eval}.lts`, `samples/embedding/game-companion/` | Compiler/VM runtime split, 3-tier standalone binaries, freestanding `liblitevm.c/.h`, 10k-frame host companion sample, `compiler.wasm` rebuild |
| **Stage V3** | [`site/compile.ts`](lite://repo/site/compile.ts), [`site/playground-worker.ts`](lite://repo/site/playground-worker.ts), [`site/src/pages.lt`](lite://repo/site/src/pages.lt), [`site/playground-client.ts`](lite://repo/site/playground-client.ts), [`site/editor-client.ts`](lite://repo/site/editor-client.ts) | Multi-stage Pipeline Inspector (`Tokens`..`LiteVM`..`.h`), Run on LiteVM toggle, in-browser Format, dual-mode `v1z.`/`v1r.` `#code=` codec |
| **Stage V4** | [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt), [`lib/lite/lsp.lt`](lite://repo/lib/lite/lsp.lt), [`tools/src/lsp.lts`](lite://repo/tools/src/lsp.lts), [`editors/vscode/src/extension.ts`](lite://repo/editors/vscode/src/extension.ts), [`tools/src/build.lts`](lite://repo/tools/src/build.lts), [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt), [`tools/src/test-runner.lts`](lite://repo/tools/src/test-runner.lts) | Incremental `cache.lt` LSP sync, `documentSymbol`, `formatting`, `lite://` → `file://` hover rewrite, persistent VS Code LSP client, `-O3` & non-SSO pool audit, heavy-job cap, 3-gen seed promote |
| **Stage V5** | `docs/{litemir-and-litecode,portable-vm-and-embedding,site-and-playground,benchmarks}.md`, [`compiler/README.md`](lite://repo/docs/compiler/README.md), [`docs/README.md`](lite://repo/docs/README.md), [`config/documentation.json`](lite://repo/config/documentation.json) | 4 permanent site-indexed architecture/benchmark guides + retirement of superseded completed plans |

### Agent Execution Guardrails

- **Atomic commits:** Land one atomic commit per step following [`.agents/rules/atomic-commits.md`](lite://repo/.agents/rules/atomic-commits.md). Never combine feature commits with bootstrap seed promotions.
- **Lite-only compiler & VM logic:** All codec, VM, driver, and LSP logic belongs in `lib/lite/` and `tools/src/`. Never hand-edit generated `compiler/bootstrap/{seed.ts,compiler.c,compiler.wasm}`.
- **Gate discipline:** Never advance to the next stage until the active `Gate V#` passes 100% with recorded verification output. Promote verified 3-generation seeds at `Gate V0` (after legacy removal & idiomatic cleanup), rebuild `dist/bootstrap/compiler.wasm` at `Gate V2` before starting `Stage V3` so browser WASM worker tests exercise `V1`/`V2` flags directly, and run a dedicated `./bin/lite bootstrap promote` commit at `Gate V4`.

---

## 3.5. Stage V0 — Legacy Binding Retirement, Idiomatic Language Cleanup & Test-Import Hygiene

Clean out all remaining v1 legacy bindings, enforce idiomatic Lite language usage across the compiler/stdlib/tooling codebase, add explicit 3-mode `#inline` control for performance-critical & transparent-HOF paths, eliminate relative tooling imports in tests, and retire the leftover legacy top-level `compiler/` directory before adding new VM/inspector/module/coroutine subsystems (`V0.1 -> V0.2 -> V0.3 -> V0.4 -> V0.5 -> V0.6`).

### Step V0.1 — Retire Legacy `builtin/`, `lib/lite/host.lt`, `#host`, and Dead v1 Emitter / `"ts"` Remnants
- Migrate all `#host` declarations across `lib/type/*`, `lib/core/*`, `lib/ds/arena.lt`, `lib/gfx/surface.lt`, and `lib/external/*` onto the canonical `#intrinsic` (compiler/LMIR-owned CPU/memory/layout primitives) vs `#extern` (external OS/WASM/host bindings) split, and remove legacy `#host` parsing/lowering/docgen branches in [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt), [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt), [`check.lt`](lite://repo/lib/lite/compiler/check.lt), [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt), and [`docgen.lt`](lite://repo/lib/lite/docgen.lt).
- Delete the retired v1 `builtin/` provider directory, `lib/lite/host.lt`, `compiler/tests/codegen/builtin-providers.test.lts`, and the `builtin/lib` / `lib/lite/host.lt` VFS entries in [`tools/src/bootstrap.lts`](lite://repo/tools/src/bootstrap.lts).
- Delete leftover dead v1 emitter/TS-runner files (`compiler/c-emitter.lts`, `compiler/ts-emitter.lts`, `tools/src/compile-ts.lts`, `tools/src/run-ts-artifact.lts`) and strip stale `target == "ts"` / `["ts", "c"]` branches from `lib/lite/internal/tool-host.lt`, `tools/src/internal/{verify,compiler-build,compiler-release,corpus,benchmark}.lt`, and `tools/src/{run,ignite,checker,compile,bench}.lts` so tooling targets Lite's real v2 backends (`c`, `wasm`, `lvm`).

### Step V0.2 — Retire Legacy `$getIndex` / `$setIndex` / `$drop` / `$copy` Hooks in Favor of Standard Interfaces
- Replace the remaining `$getIndex` and `$setIndex` declarations in `lib/type/{array,map,soa,simd,list,slice}.lt` with standard `impl ... as Index<K, V>` and `impl ... as IndexMut<K, V>` conformances from [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt).
- Remove legacy `$getIndex`/`$setIndex` hook dispatch, diagnostics, and `$drop`/`$copy` fallback paths/comments across [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt), [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt), [`lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt), [`lower-stmt.lt`](lite://repo/lib/lite/compiler/lower-stmt.lt), [`lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt), and [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) so indexing resolves strictly via `Index`/`IndexMut` and lifecycle resolves strictly via `#intrinsic #protected` `Init`/`Move`/`Copy`/`Drop` (directly preparing the clean baseline for `Step C1.0`'s 3-backend `Drop` audit and `Step C2.3`'s move-only resumable frames in [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md)).
- Update `compiler/tests/codegen/{index-consolidation,alias-and-distinct,type-operations,types-collections,core-type-operations}.test.lts` (and retire provisional `index-operator-hooks.test.lts`) to verify `Index`/`IndexMut` exclusively and reject legacy `$getIndex`/`$setIndex` hooks cleanly.

### Step V0.3 — Idiomatic Lite Pass: Named Constants, Value-Enums & `distinct` / `alias` Scalar Types
- **Value-enums over magic ints and strings:** Convert integer discriminator constants (`FAM_*`, `MFAM_*`, `GLB_*`, `WASM_*` opcodes/sections, `TY_*`, `DECL_TAG_*`, `kindTag`) and closed-set string tags (`op == "new"|"len"|"push"|...` in [`emit-wasm-rt-coll.lt`](lite://repo/lib/lite/compiler/emit-wasm-rt-coll.lt), `kind == "option"|"result"|"record"` in [`wasm-bindgen.lt`](lite://repo/lib/lite/wasm-bindgen.lt), `emit`/`target` mode strings in [`driver.lt`](lite://repo/lib/lite/compiler/driver.lt)/[`compile.lts`](lite://repo/tools/src/compile.lts)/[`build.lts`](lite://repo/tools/src/build.lts), and internal AST/lowering `op` tags like `"with_finally"`/`"generic"`/`"context"` in [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt)/[`lower.lt`](lite://repo/lib/lite/compiler/lower.lt)) into typed **value-enums** (leveraging Stage 4's built-in `.name` where formatted).
- **Named constants over scattered string literals:** Hoist repeated attribute names (`ATTR_INTRINSIC`, `ATTR_EXTERN`, `ATTR_EXPORT`, `ATTR_PACKED`, `ATTR_PROTECTED`), internal entry/mangling prefixes, CLI flag keys, and diagnostic category strings into named module constants across `lib/lite/compiler/` and `tools/src/`.
- **Self-documenting `distinct` and `alias` scalar types:** Audit raw `Int`/`String` IDs and domain scalars across `lib/lite/` and `lib/lite/compiler/`—using `distinct` scalar types where mixing IDs or units is a type error (e.g. arena IDs, VM PCs/slots/function IDs, WASM type/fn/local IDs where zero-cost casts at array-index boundaries keep code crisp) and `alias` scalar types (`ByteOffset`, `LineNumber`, `ColumnNumber`, `BitSize`, `ByteSize`, `ByteAlign`, `GasBudget`, `ExitCode`, `ModulePath`, `ContentHash`) for self-documenting public and internal signatures.

### Step V0.4 — Explicit 3-Mode `#inline` Function Attribute (`#inline`, `#inline(always)`, `#inline(never)`)
Add first-class compile-time inlining control via Lite's existing `#attr` function attribute syntax (`fn(...): Ret #inline { ... }`, `#inline(always)`, `#inline(never)`):
- **Typed `InlinePolicy` value-enum (`lmir.lt`):** Add `pub InlinePolicy := enum { Default; Hint; Always; Never; };` on `LmirFn` (printed in `--dump-lmir` as `#inline`, `#inline(always)`, `#inline(never)` and serialized in `.lmir` in `Step V1.2`).
- **Validation & cycle checking (`check.lt`):**
  - `#inline` (or `#inline(hint)`): strong suggestion to LiteMIR's inliner (raises cost threshold across module boundaries + emits `static inline` in C11; falls back cleanly on recursion or indirect calls).
  - `#inline(always)`: **guaranteed** compile-time expansion at every direct call site in LiteMIR + `LT_ALWAYS_INLINE` in C11. Reject invalid arguments (`#inline(foo)`), bodyless `#extern` functions with `#inline(always)`, and direct/mutual `#inline(always)` recursion cycles with clear compile-time diagnostics. (If a `#inline(always)` function is explicitly passed as a runtime function value or `dyn` method, retain an out-of-line thunk while still guaranteeing expansion at all direct call sites.) Also serves as the exact compiler primitive reused by `Stage C2.4`/`C3.1`'s transparent color-polymorphic HOFs in [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md).
  - `#inline(never)`: **guaranteed no-inline** for cold error/panic paths, stack-frame isolation, and benchmarks (skipped by `opt.lt` + `LT_NOINLINE` in C11).
- **Optimizer & Backend wiring (`lower.lt`, `opt.lt`, `emit-c.lt`, `formatter.lt`, `docgen.lt`):**
  - Propagate `inlinePolicy` from AST attributes into `LmirFn` in `lower.lt`.
  - Upgrade `opt.lt`'s `inlineSmallWrappers` / inliner pass to: always skip `.Never`, raise the inline node budget for `.Hint`, and guarantee direct-call expansion for `.Always` (respecting `defer`/`finally`, `mut` params, and `Drop` hygiene).
  - Emit `LT_ALWAYS_INLINE` (`__attribute__((always_inline)) inline` / `__forceinline`) and `LT_NOINLINE` (`__attribute__((noinline))` / `__declspec(noinline)`) in `emit-c.lt` under `-std=c11 -Wall -Wextra -Werror`.
  - Preserve `#inline` / `#inline(always)` / `#inline(never)` in [`lib/lite/formatter.lt`](lite://repo/lib/lite/formatter.lt) and [`lib/lite/docgen.lt`](lite://repo/lib/lite/docgen.lt), and add focused positive + rejection + `--dump-lmir`/C11 emission tests across C11, Direct `.wasm`, and LiteVM.

### Step V0.5 — Eliminate Relative Tooling Imports (`import "../../tools/..."`) in Tests
- Promote shared compiler/test-harness helpers currently reached via relative `../../tools/src/internal/*` climbs (`compiler-build`, `compiler-test`, `project`, `cases`, `corpus`, `streams`, etc.) into clean package modules (under `lib/lite/` or declared workspace package roots in `lite.lt` / `compiler/lite.lt` / `lib/lite.lt`).
- Migrate all **141** test files under `compiler/tests/` and **26** test files under `lib/tests/` off `import "../../tools/..."`, `import "../../../tools/..."`, and `import "../../site/..."` onto clean package imports.
- Add an automated hygiene check in [`tools/src/check.lts`](lite://repo/tools/src/check.lts) (`./bin/lite doctor`) and test coverage in [`compiler/tests/tooling.test.lts`](lite://repo/lib/tests/compiler/tooling.test.lts) rejecting any `import "../.."` climb from `compiler/tests/` or `lib/tests/` into `tools/` or `site/`.

### Step V0.6 — Retire Legacy Top-Level `compiler/` Directory & Consolidate Workspace Layout
Since the self-hosted compiler already lives in `lib/lite/compiler/` and compiler CLI tooling already lives in `tools/src/` + `bin/`, retire the odd legacy v1 `compiler/` folder by relocating its remaining living assets to their natural workspace homes (running right after `V0.5` so moving tests has zero relative-import churn):
- **Bootstrap seeds & host -> `bootstrap/`:** Move `compiler/bootstrap/{compiler.c,compiler.wasm,seed.ts,igniter.ts,igniter,README.md,tsconfig.json}` and `compiler/scripts/{compiler-wasm-host.ts,build-native-cli.sh,self-host-c.sh}` into top-level `bootstrap/`; update `bin/*` symlinks, `tools/src/{bootstrap,ignite,self-host,compiler-build,compiler-release}.lts`, `site/{compile,build,serve}.ts`, `igniter/artifacts.ts`, and `.github/` workflows; delete redundant `compiler/scripts/*.ts` symlinks, empty `compiler/src/`, `compiler/manifests/`, and `compiler/package.json`.
- **Compiler tests -> `lib/tests/compiler/`:** Move `compiler/tests/` (and `compiler/scripts/release-streams.test.lts`) into `lib/tests/compiler/` right alongside `lib/lite/compiler/` and `lib/tests/`, updating test discovery in `tools/src/test-runner.lts` and `igniter/test-suites.ts`.
- **Internals, plans & reports -> `docs/`:** Move `compiler/internals/` -> `docs/compiler/`, `compiler/*-plan.md` + `compiler/README.md` -> `docs/plans/` (or `docs/compiler/README.md`), and `compiler/reports/` -> `docs/reports/compiler/`; preserve canonical `lite://doc/compiler/overview` and `lite://doc/compiler/internals/*` slugs in [`site/lite-uri.ts`](lite://repo/site/lite-uri.ts) and [`tools/src/internal/docs.lt`](lite://repo/tools/src/internal/docs.lt) and update all `lite://repo/compiler/...` links.
- **Workspace manifest cleanup:** Simplify root [`lite.lt`](lite://repo/lite.lt) workspace members from `["lib", "compiler", "tools", "site"]` to `["lib", "tools", "site"]` and remove `compiler/lite.lt` and the empty `compiler/` directory.

### Gate V0
- Grep & tree verification confirms **0** `#host` markers, **0** `builtin/` provider files, **0** `lib/lite/host.lt`, **0** `$getIndex`/`$setIndex` declarations or hook fallbacks, **0** dead v1 `"ts"` target branches in `lib/lite/` and `tools/src/`, **0** `import "../.."` tooling climbs in `lib/tests/`, and **0** leftover top-level `compiler/` directory.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, `./bin/lite doctor --docs`, `node --test site/features.test.ts`, `node --test site/build.test.ts`, and `./bin/lite bootstrap verify` pass 100%.
- Promote verified 3-generation seeds (`./bin/lite bootstrap promote`, updating `bootstrap/{seed.ts,compiler.c,compiler.wasm}`) as its own atomic commit so `V1–V5`, `M0–M5`, and `C0–C7` all bootstrap cleanly from the consolidated layout.

---

## 4. Stage V1 — Portable Binary `.ltbc` Bytecode & `.lmir` Round-Trip Loader

Upgrade [`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) and [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) from write-only text dumps to real, portable, versioned binary artifacts with full round-trip deserialization (`V1.1 -> V1.2 -> V1.3`).

### Step V1.1 — Binary `LTBC` v1 Wire Format (`encodeLvmBinary` / `decodeLvmBinary`)
- Replace the text-only stub `serializeLvm` (`"LTBC_V1\n" + dumpLvm(prog)`) in [`lib/lite/compiler/lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) with a compact, endian-independent binary wire format (modeled on Mini's `MICO` v1 in [`docs/mir-and-bytecode.md`](https://github.com/HKhademian/Mini/blob/main/docs/mir-and-bytecode.md)):
  - **Header:** 4-byte magic `"LTBC"` (`0x4C 0x54 0x42 0x43`), `u16` format version (`1`), `u16` feature/flags bitmask, `u32` payload checksum (FNV-1a / CRC32).
  - **Varint encoding:** Unsigned LEB128 for counts, pool indices, and unsigned operands; zigzag-encoded LEB128 for signed integer immediates and relative jump offsets; raw IEEE-754 little-endian `f64` for float pool entries.
  - **Constant & metadata pools:**
    1. Deduplicated UTF-8 **String Pool** (`u32` byte length + UTF-8 bytes).
    2. **Float64 Pool** (deduplicated 8-byte IEEE-754 values).
    3. **Global Init Table** (typed `LvmVal` constants).
    4. **Function Table** (`nameStrIdx`, `paramCount`, `localCount`, `entryPc`, `flags` / `isExport`).
    5. **Host Extern Table** (explicit list of required host-hook names so embedders can validate capability imports *before* execution!).
    6. **Instruction Stream** (`u8` `LvmOpKind` tag + compact operand payload per opcode).
- Implement `decodeLvmBinary(bytes: List<Byte>): LvmDecodeResult` with strict bounds checks on every cursor read, pool index, jump target, and function entry PC.
- Keep `dumpLvm(prog)` intact for human-readable disassembly (`--dump-lvm` and Playground Inspector).

### Step V1.2 — Round-Trip `.lmir` Binary/Canonical Serialization (`encodeLmir` / `decodeLmir`)
- Upgrade [`lib/lite/compiler/lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) so Mode 1 precompiled packages in [`lib/lite/compiler/pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt) are genuinely reloadable without original `.lt` source:
  - Implement `encodeLmirBinary(m: LmirModule): List<Byte>` (magic `"LMIR"`, version `2`, deduplicated string/type pools, flat arena arrays for `types`, `exprs`, `stmts`, `blocks`, `locals`, `globals`, `fns`, `childIds`) and `decodeLmirBinary(bytes: List<Byte>): LmirDecodeResult`.
  - Keep deterministic text `dumpLmir(m)` for `--dump-lmir` diffs, Stage 2 pass assertions, and Playground inspection.
  - Verify decoded `LmirModule`s pass [`validate.lt`](lite://repo/lib/lite/compiler/validate.lt), [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt), and all 3 backends (`emit-c.lt`, `emit-wasm.lt`, `lvm.lt`).

### Step V1.3 — Driver CLI Integration & Round-Trip / Fuzz-Rejection Suite
- Wire flags in [`lib/lite/compiler/driver.lt`](lite://repo/lib/lite/compiler/driver.lt):
  - `--emit ltbc` (or `--emit lvm --binary`) writes `.ltbc` binary; `--dump-lvm` prints human-readable disassembly.
  - `--dump-lmir-pre` prints pre-optimization LiteMIR alongside `--dump-lmir` (post-opt + optimization counters) and `--format` formats a source file via [`lib/lite/formatter.lt`](lite://repo/lib/lite/formatter.lt) so `compiler.wasm` directly powers Stage V3's Playground Inspector and in-browser Format.
  - `--emit lmir-bin` (and Mode 1 `pkg.buildLmirPackage`) writes binary `.lmir`.
  - `--run-ltbc FILE.ltbc [--entry FN] [--gas N]` loads and executes a precompiled `.ltbc` file directly in `LiteVM` with **zero parsing/checking**.
  - `--run-lmir FILE.lmir [--target c|wasm|lvm]` reloads a precompiled `.lmir` module and runs or compiles it.
- Add `compiler/tests/codegen/ltbc-roundtrip.test.lts` (new companion suite alongside [`litevm.test.lts`](lite://repo/lib/tests/compiler/codegen/litevm.test.lts) and [`litevm-parity.test.lts`](lite://repo/lib/tests/compiler/codegen/litevm-parity.test.lts)) verifying:
  - Byte-for-byte determinism (`encode -> decode -> re-encode == bytes`) on scalar, string/UTF-8, container, closure, union, fallible, `Drop`/`defer`, and game-loop programs.
  - Exact stdout/return-value parity between direct source execution, `.lmir` reload execution, and `.ltbc` binary execution.
  - Graceful rejection of truncated, mutated-checksum, bad-magic, bad-version, out-of-range-PC, and unknown-opcode `.ltbc`/`.lmir` inputs.

### Gate V1
- `ltbc-roundtrip` and existing `litevm` / `litevm-parity` suites pass 100% across C11, `.wasm`, and `LiteVM`.
- Decoded `.lmir` passes `validate.lt` and lowers identically to C11, Direct `.wasm`, and `.ltbc`.
- `./bin/lite test --full` and `./bin/lite bootstrap verify` pass with zero regressions.

---

## 5. Stage V2 — 3-Tier Tree-Shaken Runners & Lua-Like Embeddable `liblitevm` Companion

Split the LiteVM runtime cleanly from the compiler so Lite ships tiny, freestanding, Lua-like embeddable VM companions (`V2.1 -> V2.2 -> V2.3`), modeled on Mini's verified 3-tier ladder ([`docs/portable-vm-and-embedding.md`](https://github.com/HKhademian/Mini/blob/main/docs/portable-vm-and-embedding.md)).

### Step V2.1 — Decouple `lvm-rt.lt` (Runtime) from `lvm-compile.lt` (Bytecode Compiler)
- Split [`lib/lite/compiler/lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) (~2,600 lines) into:
  - `lib/lite/vm/lvm-types.lt` — `LvmVal`, `LvmOpKind`, `LvmOp`, `LvmProgram`, `LvmState`, `LvmRunResult`, `LvmHostTable`.
  - `lib/lite/vm/lvm-codec.lt` — `encodeLvmBinary` / `decodeLvmBinary` + `dumpLvm`.
  - `lib/lite/vm/lvm-rt.lt` — `initLvmState`, `stepLvm`, `runLvm`, host-hook dispatch table, and `formatLvmVal` (**zero imports** from `lmir.lt`, `check.lt`, `parser.lt`, or `lexer.lt`).
  - `lib/lite/compiler/lvm.lt` — thin compiler adapter (`compileLmirToLvm`, `evalLmir`) re-exporting `lvm-rt` for backward compatibility.
- Verify that a program importing only `lite/vm/lvm-rt` + `lite/vm/lvm-codec` has **zero** reachable symbols from `lexer`, `parser`, `check`, `lower*`, `opt`, `emit-c`, or `emit-wasm`.

### Step V2.2 — 3 Deployment Tier Binaries & Embeddable C11 `liblitevm` API (`--library`)
- Create three thin CLI/library entrypoints:
  1. **Tier 3 — `tools/src/litevm.lts` (Bytecode-Only Runner & `liblitevm`):** Imports only `lvm-rt` + `lvm-codec`. Runs precompiled `.ltbc` files at native C11 `-O3` speed with sub-2 ms cold start and minimal binary size.
  2. **Tier 2 — `tools/src/liteir-run.lts` (Portable IR Runner):** Imports `lmir-codec` + `lvm-compile` + `lvm-rt`. Loads `.lmir`, optionally runs `opt.lt`, and executes in `LiteVM`.
  3. **Tier 1 — `tools/src/lite-eval.lts` (Full Source Runner):** Imports full frontend + `lvm` for zero-toolchain source scripting / REPL / `comptime`.
- Expose a clean `#export` C11 embedding API in `lib/lite/vm/embed.lt` compiled via `emit-c.lt` `libraryMode = true` (`liblitevm.c` + `liblitevm.h`):
  - `lite_vm_load_ltbc(const uint8_t *buf, size_t len)` → returns VM handle or structured error.
  - `lite_vm_register_host(vm, const char *name, lite_host_fn cb, void *userdata)` → registers native C/C++/Rust/Zig game-engine and async Submit/Park callbacks (entity queries, physics, audio, ECS state, plus `Stage C4.3`'s non-blocking `hostStartFetch`/`hostStartTimer`/`hostCancel` and virtual-clock hooks in [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md)).
  - `lite_vm_call(vm, const char *fn_name, const lite_val *args, int argc, int64_t gas_limit, lite_val *out)` → deterministic bounded execution (never hangs the host frame loop!).
  - `lite_vm_reset_frame(vm)` → resets per-frame scratch arena (`vm_arena_reset` / freestanding scratch generation) while preserving persistent global script state across ticks.
  - `lite_vm_step(vm)` / `lite_vm_set_breakpoint(vm, pc)` → live hot-reload & step-debugging hooks for game editors.

### Step V2.3 — Freestanding `-ffreestanding` Companion Gate & Game-Loop Companion Sample
- Add a standalone C11 host companion example under `samples/embedding/game-companion/` demonstrating:
  - Compiling a Lite game-AI script (`ai.lts` → `ai.ltbc`) ahead of time.
  - Linking `host.c` + `liblitevm.c` (`liblitevm.h`) with strict `cc -std=c11 -O3 -Wall -Wextra -Werror` (and freestanding syntax verification with `-ffreestanding -D_LITE_FREESTANDING -Werror`).
  - Calling `on_tick(dt)` across **10,000 simulated game frames** with host callbacks (`get_player_pos`, `spawn_particle`) and `lite_vm_reset_frame()`, asserting deterministic output and flat RSS.
- Add automated tier-size & startup-latency regression test (`compiler/tests/codegen/vm-tiers.test.lts`, modeled on Mini's [`test/tiers.test.ts`](https://github.com/HKhademian/Mini/blob/main/test/tiers.test.ts) and [`test/freestanding.test.ts`](https://github.com/HKhademian/Mini/blob/main/test/freestanding.test.ts)).

### Gate V2
- Tier 3 `litevm` native `-O3` binary contains zero compiler frontend/emitter symbols and runs `.ltbc` standalone.
- `liblitevm.c` + `liblitevm.h` compiles cleanly under `-std=c11 -Wall -Wextra -Werror` and passes the `-ffreestanding` compilation check.
- 10,000-frame C host companion test passes with bounded RSS and exact gas-limit preemption test.
- Rebuild `dist/bootstrap/compiler.wasm` (and verify `--emit ltbc`, `--dump-lvm`, `--dump-lmir-pre`, `--run-lvm`, and `--format`) so `Stage V3` Playground worker tests run against V1/V2 capabilities.

---

## 6. Stage V3 — Live Playground Compiler Pipeline Inspector, In-Browser LiteVM & Compressed Sharing

Bring Mini's full live Output Inspector, in-browser Formatter, and compressed `#share=` links into LiteScript's web Playground (`V3.1 -> V3.2 -> V3.3`), building directly on the standalone `--dump-tokens`/`--dump-ast`/`--dump-lmir` CLI dumps and online Compiler Internals section shipped in Stage 3 of [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md#stage-3--complete-compiler-internals--pipeline-documentation-repo--online-site).

### Step V3.1 — Expose Full Pipeline Inspection & LiteVM Execution in Browser WASM Worker
- Extend [`site/compile.ts`](lite://repo/site/compile.ts) and [`site/playground-worker.ts`](lite://repo/site/playground-worker.ts) (via `compiler.wasm`) to return on demand:
  - **Tokens** (`--dump-tokens`)
  - **Arena AST** (`--dump-ast`)
  - **LiteMIR (Pre-Opt & Post-Opt)** (`--dump-lmir` with opt stats: wrappers inlined, zero-inits elided, moves elided, `no-panic` fns, `dyn` devirts!)
  - **LiteVM Bytecode** (`--dump-lvm` disassembly + `.ltbc` binary byte count + optional binary download button for sharing/running locally with `litevm`!)
  - **WAT** (existing) · **C11** (existing) · **C Header (`.h`)** (`emitCHeader`)
- Add a **Run on LiteVM** execution toggle (alongside Direct `.wasm`) inside the browser worker so users can run code on the portable bytecode VM live, inspect step/gas counts, and compare WASM vs. LiteVM behavior side by side.
- Expose an in-browser `format(source)` worker RPC backed by Lite's formatter (`lib/lite/formatter`).

### Step V3.2 — Multi-Stage Inspector UI & Toolbar Format Button (`site/src/pages.lt` & `site/playground-client.ts`)
- Upgrade the `Generated` panel in [`site/src/pages.lt`](lite://repo/site/src/pages.lt) and [`site/playground-client.ts`](lite://repo/site/playground-client.ts) into a clean segmented **Pipeline Inspector**:
  - Views: `Tokens` | `AST` | `LiteMIR` *(with Pre-Opt / Post-Opt toggle)* | `LiteVM` *(disassembly + `.ltbc` size + Download `.ltbc`)* | `WAT` | `C11` | `C Header`.
  - Syntax highlighting + line numbers + byte/line count badge for each view (lazy-computed when a tab is opened so default Compile/Run stays instantaneous).
- Add a **Format** button (`Shift+Alt+F` / toolbar action) in [`site/src/pages.lt`](lite://repo/site/src/pages.lt) that formats the active editor buffer in-place while preserving cursor/scroll position.
- Show compiler stage timing breakdown (`Lex`, `Parse`, `Check`, `Lower`, `Opt`, `Emit`) in the existing `Output` metadata cards.

### Step V3.3 — Dual-Mode Compressed `#code=` Share Codec (`v1z.` / `v1r.`) & Inspector State Links
- Upgrade `encodeSharePayload` / `decodeSharePayload` in [`site/editor-client.ts`](lite://repo/site/editor-client.ts) (modeled on Mini's [`site/share.ts`](https://github.com/HKhademian/Mini/blob/main/site/share.ts) documented in [`docs/website-and-linkage.md`](https://github.com/HKhademian/Mini/blob/main/docs/website-and-linkage.md)):
  - Compute both raw base64url (`v1r.<b64u>`) and `deflate-raw` compressed base64url (`v1z.<b64u>`) using native Web `CompressionStream("deflate-raw")` (with Node `zlib.deflateRawSync` in tests/SSR), automatically selecting whichever is shorter (~40–65% shorter URLs for game/canvas sketches).
  - Preserve 100% backward compatibility with existing unprefixed `#code=<base64url>` share links.
  - Support optional `view` / `engine` metadata in share payloads (e.g., sharing a direct link that opens straight into the **LiteMIR** or **LiteVM** inspector view!).

### Gate V3
- `node --test site/features.test.ts site/build.test.ts` passes 100% with new unit tests covering `v1r.`, `v1z.`, and legacy `#code=` round-trips.
- Playground worker cleanly emits Tokens, AST, Pre/Post-Opt LiteMIR, LiteVM disassembly + `.ltbc` bytes, WAT, C11, and C Header, plus in-browser Format.
- Zero regressions in warm `site/build.ts` time (`≤ 2.5 s`) or `site-validate`.

---

## 7. Stage V4 — Persistent JSON-RPC Stdio LSP, `lite://` Hover Links & `-O3` / Test-Pool DX

Turn LiteScript's existing [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) into a live persistent IDE server and apply Mini's `-O3` & test-pool throughput wins (`V4.1 -> V4.2 -> V4.3`).

### Step V4.1 — Upgrade Persistent Stdio JSON-RPC `lite-lsp` (`lib/lite/compiler/lsp.lt`, `lib/lite/lsp.lt`, `tools/src/lsp.lts`)
- Upgrade the existing workspace-aware JSON-RPC 2.0 `Content-Length` stdio server ([`tools/src/lsp.lts`](lite://repo/tools/src/lsp.lts) / `bin/lite-lsp` -> [`lib/lite/lsp.lt`](lite://repo/lib/lite/lsp.lt) -> [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt), shipped in `Stage W2–W3` of [`workspace-and-tooling-plan.md`](lite://repo/docs/plans/workspace-and-tooling-plan.md)) with:
  - **Persistent incremental caching via [`lib/lite/compiler/cache.lt`](lite://repo/lib/lite/compiler/cache.lt):** Keep open document buffers in-memory and perform Layer-1/Layer-2 incremental invalidation on `textDocument/didChange` and `textDocument/didSave` instead of re-parsing unchanged imports.
  - **Missing LSP capabilities:** Add `textDocument/documentSymbol` (`documentSymbolProvider: true`) and `textDocument/formatting` (`documentFormattingProvider: true`, backed by [`lib/lite/formatter.lt`](lite://repo/lib/lite/formatter.lt)) alongside the existing `initialize`, `shutdown`, `exit`, `didOpen`, `didChange`, `didClose`, `hover`, `definition`, `completion`, and `rename` handlers.
  - **Automatic `lite://` hover URI rewriting** (modeled on Mini's [`tools/lsp.mini`](https://github.com/HKhademian/Mini/blob/main/tools/lsp.mini)): rewrite canonical `lite://doc/...`, `lite://module/...`, and `lite://repo/...` links inside Markdown hover responses to real workspace `file://...` URIs so Cmd+Click opens documentation and stdlib source directly in the editor!

### Step V4.2 — Connect VS Code Extension to Persistent `lite lsp`
- Upgrade [`editors/vscode/src/extension.ts`](lite://repo/editors/vscode/src/extension.ts) to launch and maintain a persistent `lite lsp` child process over stdio instead of spawning `execFile("lite", ["check", ...])` on every edit/save (retaining the subprocess fallback behind a setting if needed).
- Add automated LSP session tests in `editors/vscode/test/` verifying live diagnostics on unsaved edits, hover with rewritten `file://` links, go-to-definition, completions, and formatting.

### Step V4.3 — `-O3` Native Build Evaluation, Static Literal Pooling Audit & Heavy-Job Test Pool Capping
- **C11 `-O3` benchmark & default promotion:** Benchmark `-O2` vs. `-O3` across `igniter` tool builds, 3-generation C11 self-hosting, and the 4 CPU/memory micro-benchmarks (`fib`, `sieve`, `strings`, `map`) in [`tools/src/build.lts`](lite://repo/tools/src/build.lts) and `compiler/scripts/`; promote `-O3` where it improves throughput with zero regressions or warnings under `-std=c11 -Wall -Wextra -Werror`.
- **Static non-SSO literal pool audit in [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt):** Verify repeated non-SSO (`> 14 B`) string literals deduplicate to a single static read-only `lt_str` pool entry with zero runtime allocation or duplication across functions.
- **Heavy-job concurrency capping in [`tools/src/test-runner.lts`](lite://repo/tools/src/test-runner.lts):** Cap concurrent heavy compilation/bootstrap/site test workers (modeled on Mini's `maxHeavy` cap in [`tools/test-pool.ts`](https://github.com/HKhademian/Mini/blob/main/tools/test-pool.ts)) so parallel full-suite runs avoid memory spikes and C-compiler CPU stampedes.

### Gate V4
- Persistent `lite lsp` session test passes with incremental diagnostic updates `< 20 ms`, `documentSymbol`, `formatting`, and verified `file://` hover URI rewriting.
- VS Code extension tests (`editors/vscode/test/`) pass cleanly.
- Benchmark report records `-O3` vs. `-O2` deltas and 3-gen fixed points pass cleanly.
- Promote verified 3-generation seeds (`./bin/lite bootstrap promote`) as its own atomic commit so `compiler/bootstrap/{seed.ts,compiler.c,compiler.wasm}` include all `V1–V4` improvements before `Stage V5` and [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) (`Stages M0–M5`).

---

## 8. Stage V5 — Living Internals Documentation & Repository Doc Hygiene

Coordinate with **Stage 3** of [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md#stage-3--complete-compiler-internals--pipeline-documentation-repo--online-site) to replace sprawling completed plans and superseded proposals with crisp, link-verified living documentation (`V5.1 -> V5.2`).

### Step V5.1 — Publish Consolidated Living Architecture & Benchmark Docs
Author/consolidate four permanent, site-indexed technical guides (mirroring Mini's clean living doc set):
1. `docs/litemir-and-litecode.md` — Structured LiteMIR, Selective ANF, Stage 2 semantic opts, `LTBC` v1 binary wire format, `.lmir` packages, and `--dump-*` CLI walkthrough.
2. `docs/portable-vm-and-embedding.md` — Freestanding C11 & WASM runtime, 3-tier VM (`lite-eval` / `liteir-run` / `litevm`), `liblitevm` C embedding API, gas budgeting, `lite_vm_reset_frame()`, and Lua-like game-companion architecture.
3. `docs/site-and-playground.md` — Canonical `lite://` URI namespaces, offline link/fragment verification, Playground WASM worker, Pipeline Inspector, and dual-mode `#code=` (`v1z.`/`v1r.`) sharing.
4. `docs/benchmarks.md` — Single consolidated benchmark reference tracking v1 → Gate R4 freestanding → Stage 2 semantic opts → `-O3` C11, Direct `.wasm`, and 3-tier `LiteVM` footprints/timings.

### Step V5.2 — Archive/Retire Completed Plans & Prune Obsolete Doc Clutter
- Retire completed execution plans once their facts live permanently in the guides above (`wasm-mir-plan.md`, `freestanding-runtime-plan.md`, `lmir-hardening-and-quality-plan.md`, `workspace-and-tooling-plan.md`, `architecture-roadmap.md`, `type-owned-declarations-plan.md`) and prune superseded comparison/scratch drafts among the files in `docs/` without losing any active language-spec decisions, handbook content, or the active queued plans [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) (`Stages M0–M5`) and [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) (`Stages C0–C7`).
- Update cross-links across [`README.md`](lite://repo/README.md), [`compiler/README.md`](lite://repo/docs/compiler/README.md), [`compiler/internals/README.md`](lite://repo/docs/compiler/internals/README.md), [`docs/README.md`](lite://repo/docs/README.md), [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md), [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md), and [`config/documentation.json`](lite://repo/config/documentation.json).

### Gate V5
- `./bin/lite docs --check && ./bin/lite doctor --docs` passes with **0 broken `lite://` or relative links, fragments, or fences**.
- `./site/build.ts` and `node --test site/build.test.ts` pass cleanly with all new living docs indexed and searchable.

---

## 9. Milestone Summary

| Stage | Steps | Primary Deliverable | Key Outcome | Exit Gate |
|---|---|---|---|---|
| **Stage V0** | `V0.1–V0.6` | Retire `#host`/`builtin/`/`$getIndex`/`$drop`/v1 `"ts"`, idiomatic `const` + value-enums + `distinct`/`alias` scalars, 3-mode `#inline`, zero relative test imports, retire legacy `compiler/` folder | Legacy-free, idiomatic codebase with `#inline`/`#inline(always)`/`#inline(never)` and clean top-level layout (`bootstrap/`, `lib/`, `tools/`, `docs/`, `site/`) before new subsystems land | **Gate V0:** Zero legacy/relative-import hits, `#inline` 3-backend + cycle-rejection tests & `compiler/` retirement green; `--full`, `corpus-parity`, `site/build.test.ts`, 3-gen seed promote green |
| **Stage V1** | `V1.1–V1.3` | Binary `LTBC` v1 & `.lmir` encode/decode + CLI `--run-ltbc`/`--run-lmir` | Precompiled bytecode & IR become truly portable, distributable, reloadable artifacts | **Gate V1:** Round-trip & corruption-rejection tests green; 3-way parity (`C11`/`.wasm`/`LiteVM`) |
| **Stage V2** | `V2.1–V2.3` | `lvm-rt` split, 3-tier binaries, `liblitevm.c/.h` + game-companion sample | Tiny freestanding Lua-like VM companion with host hooks, gas limits, and frame reset | **Gate V2:** Zero compiler symbols in Tier 3, `-ffreestanding -Werror` green, 10k-frame flat RSS |
| **Stage V3** | `V3.1–V3.3` | Playground Pipeline Inspector (`Tokens`..`LiteVM`..`.h`), Format, `v1z.` `#code=` | Live browser inspection of every compiler stage + in-browser LiteVM + 40–65% shorter share URLs | **Gate V3:** `site/features.test.ts` & `site/build.test.ts` green; share codec tests green |
| **Stage V4** | `V4.1–V4.3` | Persistent stdio `lite-lsp` (`lite://` → `file://`), VS Code client, `-O3`, test cap | Sub-20 ms IDE diagnostics/hover/format + faster native builds + smooth parallel tests | **Gate V4:** LSP session & VS Code tests green; `-O3` 3-gen bootstrap & benchmark report green |
| **Stage V5** | `V5.1–V5.2` | Consolidated living architecture docs & completed-plan cleanup | Lean, permanent, non-contradictory docs indexed on the online site | **Gate V5:** `docs --check`, `doctor --docs`, and `site/build.test.ts` 100% green |
