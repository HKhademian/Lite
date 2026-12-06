# Combined Execution Roadmap: `Plans 10 (O8)` & `11–15` (`Waves 0–5`)

Status: **Active Orchestration Roadmap, 2026-12-06 (`Waves 0–4` completed: `Plan 10 O8`, `Plan 11 D0–D6`, `Plan 16 P1–P3`, `Plan 14 Q1–Q6`, `Plan 15 W0–W7`, `Plan 13 K0–K7`; `Wave 5` ready: `Plan 12 S0–S5`)**.

This roadmap defines the dependency-optimal execution order, safe worktree parallelism, split/no-split boundaries, and owner decision gates uniting all active LiteScript plans:

- **`Plan 10` (`Stage O8` only; `O0–O7` completed at `bd4a22bf`):** [`orphan-recovery-and-language-completion-plan.md`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) — owner-gated policy closeout (`#comptime`, future IR backends) and permanent Deferred-Horizons Registry (`O5` pure-Lite cutover and `O3.5` Tier B properties are already being finished inside `Plan 11 Stage D4`).
- **`Plan 11` (`Stages D0–D6`; `D0–D3`, `D4.0`, `Rc`, `Set` committed; `Map` in flight):** [`compiler-demagic-correctness-and-modularization-plan.md`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) — finish pure-Lite containers (`Map`, `List`, `Slice`, `String`, `SoA`), delete remaining `lower-call.lt` bypasses & 61 baked C/WASM/LVM shims, decompose all 34 compiler functions > 250 lines (`D5`), codegen polish, audit guards, and 3-gen seed promotion (`D6`).
- **`Plan 14` (`Stages Q1–Q6` — split into 3 slices `Q-A`, `Q-B`, `Q-C`):** [`code-quality-formatter-footer-docs-and-const-globals-plan.md`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) — configurable formatter (`Q1`), bottom-of-file imports & footer module docs (`Q2`), code-quality linter `lint.lt` (`Q3`), `core/test.lt` helpers (`Q4`), immutable constant-global propagation & Playground verification (`Q5`), and repo-wide canonical formatting rollout (`Q6`).
- **`Plan 15` (`Stages W0–W7` — Serial `Wave 3`):** [`wasm-shadow-stack-and-sret-plan.md`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) — Direct `.wasm` linear-memory Shadow Stack (`$__stack_pointer`, `1 MiB` default, 3-layer configurable via `WasmEmitOptions`, `TargetConfig.wasmStackSize`, `--wasm-stack-size`), `sret` calling convention, C11-identical inline nested composite layout, deleting ~700+ LOC of `autoFreeLocals` escape-analysis bandages, small-struct `v128` copies, and 3-gen seed promotion.
- **`Plan 13` (`Stages K0–K7`):** [`canonical-intrinsic-architecture-plan.md`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) — symmetric `restrictPaths` & capability `grants` in `lite.lt` (`K0`), canonical `lib/lite/intrinsic/` + open `distinct IntrinsicId` retiring `lib/internal/` (`K1`), retiring `#protected` for non-`pub` interface members + `#sealed` and purging ~172 bare-name interface checks (`K2`), expanded `meta.lt` + `Distinct<Base>` (`K3`), value-level `fn(comptime x: T)` (`K4`), opaque raw literal payloads + double-staged `From*Literal` (`K5`), parameterized `default ... as ...` in `$preload.lt` (`K6`), and audits + 3-gen seed promotion (`K7`).
- **`Plan 12` (`Stages S0–S5`):** [`type-spreads-and-composition-plan.md`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) — value record/call spreads (`S1`), flat compile-time type spreads (`S2`), named embedded spreads + explicit `impl ... via` delegation (`S3`), `defer`/`do`/captures/`try { ... }` + `Module` metatype & `Module<Contract>` on `Plan 13`'s `lib/lite/intrinsic/meta.lt` (`S4`), and ecosystem tooling + 3-gen seed promotion (`S5`).

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md), [atomic commits](lite://repo/.agents/rules/atomic-commits.md), [plan execution rules](lite://repo/.agents/rules/plan-execution.md), and [documentation rules](lite://repo/.agents/rules/documentation.md). Every compiler wave ends with a **3-backend verification gate** (**C11** `-std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), and `./bin/lite bootstrap promote` always lands in its own dedicated atomic commit.

---

## 1. Master Dependency & Parallelism Graph (`Waves 0–5`)

```mermaid
flowchart TB
    W0["Wave 0 — Housekeeping & Plan 10 O8 Closeout<br/>(Register Plans 11/13 + Roadmap, commit Plan 12 S4.4 alignment,<br/>close Plan 10 O8.1–O8.3 & mark Plan 10 Completed)"]

    subgraph W1["Wave 1 — Parallel Foundation (Root main + 1 Isolated Worktree)"]
        W1A["Track 1A (Root main — Running Now)<br/>Plan 11: D4.1 (Map, List, Slice, String, SoA) →<br/>D4.2–D4.3 → D5 (34 mega-fn splits) → D6 + 3-Gen Seed"]
        W1B["Track 1B (Isolated LiteScript Worktree — Completed & Parked)<br/>Plan 14 Slice Q-A: Q1 (FormatConfig/format.lt) ·<br/>Q2.2 (Footer docs) · Q3 (LintConfig/lint.lt) · Q4 (core/test.lt)"]
    end

    W2["Wave 2 — Finish Plan 14 on Modular Compiler (Root main)<br/>Merge Track 1B → Slice Q-B (Q2.1 bottom imports, Q5 const-global opt + Playground) →<br/>Slice Q-C (Q6 repo-wide --imports=bottom --file-doc=footer + 3-Gen Verify)"]

    W3P15["Wave 3 (Serial) — Plan 15: Direct .wasm Shadow Stack &amp; sret ABI<br/>W0 (Repr &amp; Baseline) → W1 (Layout A, 1 MiB configurable stack, .bss globals) → W2 (WasmFramePlan) →<br/>W3 (sret + inline composites) → W4 (#export/#extern thunks) → W5 (delete autoFreeLocals) → W6 (opts) → W7 + 3-Gen Seed"]

    subgraph W4P13["Wave 4 — Plan 13: Canonical lib/lite/intrinsic/ & Zero-Magic Sugars"]
        W3A["Phase 13A (Serial Foundation)<br/>K0 (manifest restrictPaths/grants) → K1 (IntrinsicId, delete lib/internal/) →<br/>K2 (retire #protected for non-pub + #sealed, 0 bare-name interface checks)"]
        W3B["Phase 13B (Metatypes, Comptime & Literals)<br/>K3 (meta.lt + Distinct&lt;Base&gt;) &amp; K4 (fn(comptime x: T)) →<br/>K5 (From*Literal + polymorphic inference) → K6 (default ... as ...) → K7 + 3-Gen Seed"]
    end

    W5P12["Wave 5 — Plan 12: Unified ... Spreads, Embedded Composition & Polish<br/>S0 (Spec lock) → S1 (Value spreads) → S2 (Flat type spreads) →<br/>S3 (Named embeds + via) → S4 (defer/do/captures/try + Module&lt;Contract&gt;) → S5 + 3-Gen Seed"]

    W0 --> W1B
    W1A --> W2
    W1B --> W2
    W2 --> W3P15
    W3P15 --> W3A
    W3A --> W3B
    W3B --> W5P12
```

*(If you prefer to run `Plan 14 Stage Q6` at the very end instead of Wave 2, detach `Slice Q-C (Q6)` into a clean-tree **Wave 5** after `Wave 4`; see Owner Decision #2 below.)*

---

## 2. Step-by-Step Wave Schedule

### Wave 0 — Repo Hygiene & `Plan 10 Stage O8` Closeout *(Completed, 2026-12-05)*

*Goal: Close out `Plan 10`, align `Plan 12 Step S4.4` with `Plan 13 Stage K3`, and make the plan registry in [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md) complete.*

| Order | Step | Source Plan | Checkout | Deliverable |
|---:|---|---|---|---|
| 1 | `H0.1` | [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | Clean doc commit (after `Plan 11` commit or small worktree) | Commit pending `Plan 12` doc edits and update `Step S4.4` to extend `Plan 13 K3`'s `lib/lite/intrinsic/meta.lt` (removing duplicate `Record`/`Tuple`/`Union`/`Interface` creation in `lib/internal/meta.lt`). |
| 2 | `O8.1–O8.3` | [`Plan 10`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) | Same doc commit | Record owner calls on `#comptime` (`O8.1`) and future IR backends (`O8.2`); publish the permanent Deferred-Horizons Registry (`O8.3`) in [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md) and [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md). |
| 3 | `H0.2` | Registry | Same doc commit | Mark `Plan 10` **Completed** in [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md) and register `Plan 11`, `Plan 13`, and this combined roadmap. |

**Exit Gate W0:** `./bin/lite docs --check` passes; `git status` has zero untracked/dangling plan doc edits.

---

### Wave 1 — Parallel Foundation (`Track 1A` ∥ `Track 1B` ∥ `Track 1C`) *(Completed, 2026-12-06)*

*Goal: Let `Plan 11` finish its destructive/structural compiler work uninterrupted on `main`, while advancing the orthogonal tooling/DX slice of `Plan 14` in parallel inside an isolated git worktree.*

#### Track 1A — Finish `Plan 11` (`Stages D4–D6`) *(Root `main`, currently running)*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 4 | `D4.1` (finish) | [`Plan 11`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) | Finish pure-Lite `Map<K, V>` (in flight), then convert `List<T>`, `Slice<T>`, `String`, and `SoA<R>` onto pure-Lite records; apply Tier B `.length`/`.size`/`.isEmpty` properties; retire `Raw*` container intrinsics from `lib/internal/containers.lt`. |
| 5 | `D4.2–D4.3` | [`Plan 11`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) | Delete all 58 `lower-call.lt` container bypasses, 16 `emit-wasm.lt` prefix dispatches, and 61 baked C/WASM/LVM runtime shims; pass SSOT proof & benchmark gate (**Gate D4**). |
| 6 | `D5.1–D5.4` | [`Plan 11`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) | Decompose all **34 compiler functions > 250 lines** across `lower-call*.lt`, `lower*.lt`, `check*.lt`, `emit-{c,wasm}.lt`, `parser.lt`, and `driver.lt` (**Gate D5**: `0` functions > 250 lines). |
| 7 | `D6.1–D6.4` | [`Plan 11`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) | Coro frame liveness, demand-emitted C preamble, unused read-only global DCE (`opt.lt`), permanent audit suites (`zero-magic-audit`, `compiler-hygiene-audit`), living docs sync, and **dedicated atomic 3-gen `./bin/lite bootstrap promote`** (**Gate D6**). |

#### Track 1B (Parallel) — `Plan 14` Slice `Q-A` (`Q1`, `Q2.2`, `Q3`, `Q4`) *(New Isolated `LiteScript` Worktree)*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 4p | `Q1.1–Q1.4` | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Extend `FormatConfig` (`manifest.lt`/`project.lt`); upgrade `format.lt` (`indentWidth`, `lineWidth`, 3-group canonical import sorting, `imports`/`fileDoc` placement); wire `formatter.lt`, `tools/src/fmt.lts`, `lsp.lt` + idempotency tests. |
| 5p | `Q2.2` | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Support header-or-footer module doc comments in `docgen.lt`, `lsp.lt` module-alias hover, and `site/modules-pages.ts` + tests. |
| 6p | `Q3.1–Q3.3` | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Add `LintConfig` (`manifest.lt`/`project.lt`), implement `lib/lite/compiler/lint.lt`, wire warnings into `check.lt`, `tools/src/checker.lts` (using `prefix.length()`), and `lsp.lt` + full threshold tests. |
| 7p | `Q4` | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Add `fail`, `checkNotEq`, `checkContains`, `checkStartsWith`, `checkEndsWith` to `lib/core/test.lt` + unit tests. |

**Exit Gate W1 (Sync Point):**
- Track 1A passes **Gate D6** (`./bin/lite bootstrap verify`, `./bin/lite verify --coverage`, `0` compiler functions > 250 lines).
- Track 1B rebases cleanly onto post-`D6` `main` (small hook merge in `check*.lt`/`lsp.lt`), verifies `tools/fmt.test.lts`, `tools/docs.test.lts`, lint suites, and merges into `main`.

---

### Wave 2 — Finish `Plan 14` (`Slice Q-B: Q2.1 + Q5`, then `Slice Q-C: Q6`) *(Completed, 2026-12-06)*

*Goal: Land the compiler-touching parts of `Plan 14` cleanly on `Plan 11`'s modular compiler, and optionally execute the repo-wide formatting pass before `Plan 13` begins.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 8 | `Q2.1` | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Audit order-independent top-level bottom-of-file imports across modular `parser.lt`, `check*.lt`, `lower*.lt`; fix any position-dependent edge case; add 3-backend regression tests. |
| 9 | `Q5.1` | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Immutable constant-global propagation & dead-global compaction in `opt.lt` (layered cleanly atop `Plan 11 D6.1`'s read-only global DCE) + 3-backend IR/parity tests. |
| 10 | `Q5.2–Q5.3` | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Audit remaining hardcoded `.slice(N, ...)` prefix lengths across `tools/` & `lib/lite/`; verify all Playground interactive/canvas samples execute post-opt (`site/features.test.ts`). |
| 11 | `Q6.1–Q6.3` *(Recommended here; or move to Wave 5)* | [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | Configure `FormatConfig` in root `lite.lt`; reformat `lib/`, `tools/`, `samples/` (`--imports=bottom --file-doc=footer`) in clean atomic commits; update `.agents/rules/documentation.md`; run full 3-gen bootstrap & verification. |

**Exit Gate W2:** `./bin/lite fmt --check`, `./bin/lite doctor`, `./bin/lite test --full`, `site/features.test.ts`, and `./bin/lite bootstrap verify` all pass 100%. **`Plan 14` is Completed.**

---

### Wave 3 (Serial) — `Plan 15`: Direct `.wasm` Linear-Memory Shadow Stack, `sret` ABI & True Inline Layout (`W0–W7`) *(Completed, 2026-12-06)*

*Goal: Eliminate Wasm32's heap-boxed composite memory pressure (2.35 GB / 4 GB ceiling) and ~700+ LOC of `autoFreeLocals` bandages on a clean, modular, `Q6`-formatted tree — before `Plan 13` and `Plan 12` execute.*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 12 | `W0.1–W0.3` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | Lock `WasmTypeRepr` single-source classifier, record pre-migration self-host memory/alloc baseline, add `wasm-shadow-stack.test.lts` skeleton (**Gate W0**). |
| 13 | `W1.1–W1.4` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | Implement Layout A linear memory map (`1 MiB` default Shadow Stack configurable via `WasmEmitOptions`, `TargetConfig.wasmStackSize`, and `--wasm-stack-size`), `.bss` static composite globals, static non-capturing `Fn` cells, and harden `__lite_free` against `ptr < RT_HEAP_BASE` (**Gate W1**). |
| 14 | `W2.1–W2.4` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | Implement `emit-wasm-frame.lt` (`addrTaken`, `paramIsWritten`, liveness-pooled local frame slots, statement-scoped expression temp watermark, unsigned stack-overflow guard prologue, shared multi-value epilogue) (**Gate W2**). |
| 15 | `W3.1–W3.5` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | Switch internal & `call_indirect` signatures to `$__sret` param 0 + uniform `i32` composite params; implement destination-driven `emitExprInto`/`emitExprAddr` with true inline nested composite layout; fix `.IndirectCall` double-eval (**Gate W3**). |
| 16 | `W4.1–W4.3` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | Generalize `#export`/`#extern` (`kindTag = 11/12`) thunks for `.ValueMem` returns; verify nested record/`Option`/`Result`/WASI `wasm-bindgen` round-trips (**Gate W4**). |
| 17 | `W5.1–W5.3` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | Delete all ~700+ LOC of obsolete `autoFreeLocals`/`safeDropFreeLocals`/`fnReturnsFreshPtr`/`inlineBytesTypes`/`needRecValCopy` bandages; audit `__lite_alloc` sites; enforce `0` functions > 250 lines (**Gate W5**). |
| 18 | `W6.1–W6.4` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | Direct `sret`/RVO forwarding, inline scalar/`v128` copies for `<= 24B` structs, zero-copy `PtrLoad(p).field` projection, leaf frame elision (**Gate W6**). |
| 19 | `W7.1–W7.4` | [`Plan 15`](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | 10M-iteration 0-heap proof, aliasing/closure/coro/recover/stack-overflow torture suite, bit-exact 3-gen `.wasm` self-host benchmark, `wasm-shadow-stack-audit`, docs sync, and **dedicated atomic 3-gen `./bin/lite bootstrap promote`** (**Gate W7**). |

**Exit Gate W3 (Passed, `4af89f9a`):** `wasm-shadow-stack.test.lts` (20M-iteration `0`-heap proof, 10,000 `recover` unwinds, 64 KiB stack-overflow guard, `wasm-shadow-stack-audit`), `site/features.test.ts` + `site/build.test.ts` (35/35), 3-gen bit-exact `.wasm` self-hosting (`880.63 MiB` peak memory vs `2,167.63 MiB` baseline, `-59.4%`; `2.45s–2.65s` vs `6.78s` baseline, `2.56×–2.77×` faster), and `./bin/lite bootstrap verify` all pass 100%. **`Plan 15` is Completed.**

---

### Wave 4 — `Plan 13`: Canonical `lib/lite/intrinsic/`, `IntrinsicId`, Capabilities & Zero-Magic Sugars (`K0–K7`) *(Completed, 2026-12-06)*

*Goal: Establish true zero-magic compiler separation on top of `Plan 11`'s modular compiler and `Plan 14`'s linter/formatter — creating the exact `IntrinsicId` + `meta.lt` foundation that `Plan 12` builds upon.*

#### Phase 13A — Access Control, Namespace & Interface Identity Foundation *(Strictly serial)*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 12 | `K0.1–K0.4` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Add `restrictPaths`, `grants`, `allowDependencyCapabilities` to `manifest.lt`/`project.lt` (extending `Q1`/`Q3`'s manifest); declare stdlib's own grants in `lib/lite.lt`; enforce in `LiteCheck`, `lsp.lt`, `docgen.lt`; delete hardcoded `lib/core/` & `lib/type/` allowlists (**Gate K0**). |
| 13 | `K1.1–K1.4` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Add open `distinct IntrinsicId` (`lib/lite/intrinsic/id.lt`) + `#intrinsic(IntrinsicId.X)`; migrate all `#intrinsic` files into zero-external-import `lib/lite/intrinsic/`; relocate `alloc.lt`/`sso-string.lt`/`pure-containers.lt` into `lib/{core,type}/internal/`; **delete `lib/internal/`**; delete `isKnownIntrinsicDecl` (**Gate K1**). |
| 14 | `K2.1–K2.4` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Retire `#protected` → uniform `pub`/non-`pub` interface members + `#sealed` interfaces; move all syntax-sugar interfaces into `lib/lite/intrinsic/`; replace ~172 bare interface-name string checks with `IntrinsicId`; pass `intrinsic-identity-isolation.test.lts` (**Gate K2**). *(Optional mid-plan seed promote if compiler source adopts `#sealed`/non-`pub` syntax.)* |

#### Phase 13B — Meta Reflection, Comptime Params, Literals & `$preload` Defaults

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 15 | `K3.1–K3.3` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Expand `lib/lite/intrinsic/meta.lt` (`Type`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, `Interface` + layout/count properties) and `Distinct<Base>` generic `cast` support (**Gate K3**). |
| 16 | `K4.1–K4.3` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Add value-level `fn(comptime x: T)`, `Unit` comptime-block evaporation, single shared runtime function lowering, `compileError` intrinsic, and migrate `bitCast`/`Simd`/bounds checks to pure Lite (**Gate K4**). *(Optional: `K3` and `K4` can run in parallel worktrees after `Gate K2` since both only depend on `K2`.)* |
| 17 | `K5.1–K5.4` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Opaque `Raw*Payload` types, single raw-literal conversion rule, double-staged safe `From*Literal` in `lib/type/literal.lt`, `Distinct<Base>` blanket propagation, polymorphic literal inference + ambiguity errors (`Byte`, `CityId`, `Email`) (**Gate K5**). |
| 18 | `K6.1–K6.4` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Parameterized `pub default Concrete as Interface;` in `$preload.lt` for all literal defaults and type sugars (`[T; N]`, `[T]`, `T?`, `T!`, `gen`, `task`); delete all remaining hardcoded `lib/type/*` fallbacks (**Gate K6**). |
| 19 | `K7.1–K7.3` | [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | Upgrade permanent cleanliness audits (`intrinsic-audit`, `zero-magic-audit`, `compiler-hygiene-audit`), sync living docs, and run **dedicated atomic 3-gen `./bin/lite bootstrap promote`** (**Gate K7**). |

**Exit Gate W4 (Passed, 2026-12-06):** Full **Gate K7** green across C11 `-O3 -Werror`, Direct `.wasm`, LiteVM, all permanent audit suites (`intrinsic-audit`, `zero-magic-audit`, `compiler-hygiene-audit`, `wasm-shadow-stack`), `site/features.test.ts` + `site/build.test.ts`, `./bin/lite docs --check`, and 3-generation bootstrap fixed point (`./bin/lite bootstrap verify`). **`Plan 13` is Completed.**

---

### Wave 5 — `Plan 12`: Unified `...` Spreads, Embedded Composition & Language Polish (`S0–S5`)

*Goal: Deliver all user-facing composition, spread, cleanup, panic-capture, and `Module<Contract>` ergonomics on top of a bug-free, zero-magic, modular, `IntrinsicId`-keyed compiler (**0 emitter changes in `S1–S4`**).*

| Order | Step ID | Source Plan | Deliverable |
|---:|---|---|---|
| 20 | `S0.1–S0.2` | [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | Finalize spec lock (Option 1 shape-only embeds, 5-rule `try { ... }`, `S4.4` aligned to `lib/lite/intrinsic/meta.lt`) & verification matrix (**Gate S0**). |
| 21 | `S1.1–S1.3` | [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | Value record functional update spread (`Dashboard { ...d, btcPrice = price }`) + `record → tuple` & call spread (`(...pt)`, `draw(...pt)`) + 3-backend suite (**Gate S1**). |
| 22 | `S2.1–S2.3` | [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | Flat compile-time type spreads (`record`, `tuple`, `fn` params, `enum`, `interface` + bodyless `impl ReadWriter as Reader;`) + cycle/privacy rejection suite (**Gate S2**). |
| 23 | `S3.1–S3.3` | [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | Named embedded spreads (`...base: Base;`, `...xy: Point`, `...io: IoErr;`) + explicit `impl Entity as Iface via base;` delegation (**Gate S3**). |
| 24 | `S4.1–S4.4` | [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | `defer` suspension guard, anonymous & multi-header `do` blocks, unified closure captures, `try { ... }` panic capture (`S4.1–S4.3`), plus `Module` metatype in `lib/lite/intrinsic/meta.lt` & zero-vtable `Module<Contract>` (`S4.4`) (**Gate S4**). *(Optional internal split: `S4.1–S4.3` is independent of `S1–S3` if parallelizing inside Wave 4.)* |
| 25 | `S5.1–S5.3` | [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | Formatter, docgen, LSP, `.lite-cache`/Mode 1–2 packages, VS Code/site highlighters, official verifications & docs, and **dedicated atomic 3-gen `./bin/lite bootstrap promote`** (**Gate S5**). |

**Exit Gate W5:** `./bin/lite bootstrap verify`, `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, and `site/build.test.ts` all pass 100%. **`Plan 12` is Completed.**

---

## 3. Why Split vs. Why NOT Split Each Plan

Splitting a plan into separate execution waves/worktrees only pays off when slices have **disjoint file touch sets** and **different dependency blockers**. Splitting tightly coupled compiler passes across parallel branches creates rebase churn and duplicate debugging that costs more time than it saves.

| Plan | Split Decision | Engineering Rationale |
|---|---|---|
| **`Plan 14` (`Q1–Q6`)** | **SPLIT into 3 slices:**<br>• `Q-A` (`Q1`, `Q2.2`, `Q3`, `Q4`) → **Wave 1B (parallel now)**<br>• `Q-B` (`Q2.1`, `Q5`) → **Wave 2 (post-`Plan 11`)**<br>• `Q-C` (`Q6`) → **Clean-tree boundary (Wave 2 or Wave 5)** | `Plan 14` combines three completely different coupling profiles in one document:<br>1. **`Q-A` is standalone tooling:** touches `manifest.lt`, `project.lt`, `format.lt`, `formatter.lt`, `docgen.lt`, new `lint.lt`, `tools/src/{fmt,checker}.lts`, and `lib/core/test.lt` — virtually zero overlap with `Plan 11`'s `D4–D5` lowering/emitter work. Landing `Q-A` early gives every subsequent wave `lint.lt` quality checks, `core/test.lt` assertion helpers, and settled `manifest.lt` edits *before* `Plan 13 K0` extends `manifest.lt`.<br>2. **`Q-B` touches compiler & optimizer internals:** `Q2.1` audits `parser.lt`/`check*.lt`/`lower*.lt` and `Q5.1` extends `opt.lt` global optimization directly on top of `Plan 11 D6.1` — running it before `D5`/`D6` would collide with mega-function splits and duplicate dead-global DCE.<br>3. **`Q-C` (`Q6`) touches nearly every file in `lib/`, `tools/`, `samples/`:** it MUST run on a clean tree with zero open branches so it produces zero merge conflicts. |
| **`Plan 11` (`D4–D6`)** | **DO NOT SPLIT across parallel agents** | `D4` (retiring `Raw*` intrinsics and deleting 58 bypasses + 61 baked C/WASM/LVM runtime shims) → `D5` (decomposing all 34 compiler functions > 250 lines across those exact same files) → `D6` (audit guards + 3-gen seed) is a strict destructive-then-structural chain. Parallelizing `D4` and `D5` guarantees heavy merge conflicts across `lower-call.lt`, `check.lt`, `emit-c.lt`, `emit-wasm.lt`, and `lower-types.lt`, and Thread #1 already has warm context halfway through `D4`. |
| **`Plan 15` (`W0–W7`)** | **KEEP SERIAL in Wave 3** *(after Wave 2 `Plan 14 Q-B/Q6`, before Wave 4 `Plan 13`)* | Low-level linear-memory Shadow Stack, `sret` ABI, and inline composite layout changes are safest on a clean, serial checkout ("dealing with metal"): `Plan 11 D5/D6` has already modularized `emit-wasm*.lt`, `Plan 14` has already landed `lint.lt` and `Q6` formatting, `TargetConfig.wasmStackSize` lands in `manifest.lt` cleanly before `Plan 13 K0`, and `Plan 13`/`Plan 12` avoid hovering near Wasm32's 4 GB heap cliff. |
| **`Plan 13` (`K0–K7`)** | **KEEP SERIAL in Wave 4** *(with logical checkpoint `13A` / `13B`, and optional `K3 ∥ K4` fork)* | `K0 → K1 → K2` is a hard linear cascade (manifest grants → delete `lib/internal/` & introduce `IntrinsicId` → retire `#protected` & rewrite ~172 interface checks). Likewise `K5 → K6 → K7` is a hard linear cascade (`From*Literal` → `$preload` `default` → audits & seed). Only `K3` (`meta.lt`) and `K4` (`fn(comptime ...)`) are independent siblings; parallelizing them is optional because both edit `check*.lt`/`lower*.lt` and only save ~1 stage of wall time. |
| **`Plan 12` (`S0–S5`)** | **DO NOT SPLIT `S1–S3`; run AFTER `Plan 13` (Wave 5); trim `S4.4` overlap** *(optional `S4.1–S4.3` parallel fork)* | Running `Plan 12` **after `Plan 13`** eliminates two major rework traps: (1) `S4.4` otherwise builds `Record`/`Tuple`/`Union`/`Interface` in `lib/internal/meta.lt` right before `Plan 13 K1+K3` deletes `lib/internal/` and builds them in `lib/lite/intrinsic/meta.lt`; (2) `S2–S3` (`interface` spreads + `impl ... via`) land cleanly on `K2`'s `IntrinsicId` interface engine instead of legacy bare-name checks. Inside `Plan 12`, `S1 → S2 → S3` share the same spread expansion engine so they belong together; only `S4.1–S4.3` (`defer`/`do`/`captures`/`try`) is loosely coupled enough to fork optionally if desired. |
| **`Plan 10` (`O8`)** | **DO NOT run as a standalone wave — fold into Wave 0** | `O0–O7` are already shipped (`bd4a22bf`), and its remaining `O5`/`O3.5` items are already executing in `Plan 11 D4`. `O8` is purely 2 owner policy decisions + 1 doc commit. |

---

## 4. Workspace & Thread Coordination Rules

1. **One active writer per checkout (never share `/Users/ho/Projects/LiteScript` root across concurrent agents):**
   - `Track 1A` (`Plan 11`) owns the root checkout (`/Users/ho/Projects/LiteScript`, `main`) until `Gate D6` finishes.
   - `Track 1B` (`Plan 14 Slice Q-A`) MUST run in its own dedicated git worktree branched from `main` (and must run in the `LiteScript` project, **not** in the `MiniLang` thread that authored the `Plan 14` draft).
2. **No duplicate execution of `Plan 11`:**
   - Do not start `Plan 11` in its original authoring thread while the active execution thread is already finishing `D4–D6`.
3. **Dedicated atomic bootstrap seed commits:**
   - Every `./bin/lite bootstrap promote` (`D6.4`, optional `K2` checkpoint, `K7.3`, `S5.3`) lands in its own atomic commit with zero mixed compiler/stdlib edits.

---

## 5. Owner Decision Checkpoints

Confirm these before triggering the corresponding wave (nothing executes until you approve):

| # | Gate | Decision Needed | Recommended Default |
|---:|---|---|---|
| 1 | **Wave 1B Start** | Launch `Plan 14 Slice Q-A` (`Q1`, `Q2.2`, `Q3`, `Q4`) in a fresh `LiteScript` worktree now while `Plan 11` finishes? | **Approved & Running** (Wave 1B active in isolated worktree `t3/formatter-lint-docs`). |
| 2 | **Wave 2 vs. Wave 5 (`Q6`)** | Run `Plan 14 Stage Q6` (repo-wide `--imports=bottom --file-doc=footer`) in **Wave 2** or **Wave 5**? | **Locked (Wave 2):** Runs after `Q1`/`Q2`/`Q3`/`Q5` formatter, linter, and checker are all ready, before `Plan 13` / `Plan 12`. |
| 3 | **Wave 0 (`Plan 10 O8`)** | `O8.1` (`#comptime` shorthand) & `O8.2` (`wasm64`/`.ll`/`.ssa`/`.clif` backends). | **Closed (2026-12-05):** `#comptime` deferred (keep `comptime { ... }` + `fn(comptime x: T)`); `wasm64`/IR backends recorded in [Implementation status](lite://doc/implementation-status#permanent-deferred-horizons-registry-plan-10-stage-o83). |
| 4 | **Wave 3 (`Plan 13 K2.3`)** | Canonical `Ordering`/`Option`/`Result`/`Step` protocol handling & universal `IntrinsicId` rule. | **Locked (Approach B + Universal `IntrinsicId`):** Any declaration kind (enum, value, record, tuple, array, fn, op, interface, `impl`, syntax-sugar) may carry `#intrinsic(IntrinsicId.X)` with explicit mapping/referencing; `Ordering`/`Option`/`Result`/`Step` stay pure-Lite enums in `lib/type/` bridged via double-staged `RawComparable`/`RawIterator`/`RawResumable` hooks so custom `no_std` can define & bridge its own. |
| 5 | **Wave 3 (`Plan 13 K6`)** | `$preload.lt` `[T]` default (`Slice<T>` vs `List<T>`) & `default` scope. | **Locked (`SliceSugar<T>`):** Both `Slice<T>` and `List<T>` implement `SliceSugar<T>`; standard `$preload.lt` binds `pub default Slice<T> as SliceSugar<T>;` (overridable to `List<T>` or custom slice-like types); `$preload.lt` + module top-level scope. |
| 6 | **Wave 4 & 5 Syntax Consent** | Explicit owner consent for parser syntax additions in `Plan 13` and `Plan 12`. | **`Plan 13` Approved** (`#sealed`, non-`pub` interface members, `fn(comptime x: T)`, `pub default ... as ...`). **`Plan 12` (`...`, `via`, `try { ... }`, `do`, `Module<Contract>`)** still confirmed before Wave 5. |
| 7 | **Wave 3 (`Plan 15` Shadow Stack)** | Default Wasm32 Shadow Stack size, configurability, and serial placement. | **Locked (2026-12-06):** **`1 MiB`** default (16 pages, matching Rust & Zig), 3-layer configurable (`WasmEmitOptions.stackSizeBytes`, `TargetConfig.wasmStackSize`, `--wasm-stack-size=<bytes|K|M>`), scheduled as **Serial `Wave 3`** after Wave 2 (`Plan 14 Q-B/Q6`) and before Wave 4 (`Plan 13`) / Wave 5 (`Plan 12`). |
