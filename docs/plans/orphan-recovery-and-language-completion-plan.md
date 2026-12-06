# Lite Orphan Recovery, Encapsulation, `record #overlap`, Pure-Lite Containers & Language Completion Plan (`Plan 10`)

Status: **Completed (`Stages O0–O7` shipped through `bd4a22bf`; `Stage O8` closed 2026-12-05 in [Implementation status](lite://doc/implementation-status#permanent-deferred-horizons-registry-plan-10-stage-o83) and [Decisions](lite://doc/decisions-and-open-questions); remaining `O5` pure-Lite cutover & `O3.5` Tier B properties tracked in [`Plan 11 Stage D4`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md))**.

This document was produced from a line-by-line forensic code audit of **Plans 1–9** (including the five plans retired in commit `2576d540`: `wasm-mir-plan`, `lmir-hardening-and-quality-plan`, `freestanding-runtime-plan`, `workspace-and-tooling-plan`, and `type-owned-declarations-plan`, plus `docs/plans/*` Plans 5–9) against `HEAD`. Its purpose is to recover **every silently dropped, regressed, stubbed, or orphaned deliverable** in dependency order—with **zero silent deferrals** and explicit owner decision gates wherever language policy is involved.

> [!NOTE]
> **Plan Chain & Governance Rule (No Silent Orphans):**
> - **Plans 1–4 + `type-owned-declarations`:** Retired at `2576d540`; all uncompleted items, regressions, and Section 10 follow-ups are captured below in **`Stages O0–O8`**.
> - **Plans 5–9 (`V0–V5`, `M0–M5`, `C0–C5`, `Z0–Z8`, `I0–I7`):** Shipped; every audit gap, silent stub, and dead test bypass found in those plans is captured below in **`Stages O0, O3, O6, O7`**.
> - **Owner-Confirmed Safe Deferrals (explicitly kept separate in `Stage O8.3`):**
>   - `Plan 6 V2+` horizon (`Module<Contract>` functors, module contracts, `comptime if` returning modules, generative `distinct` modules).
>   - `Plan 7 Stages C6–C7` (declarative `machine { ... }` sugar + diagram/codegen; multi-core `ThreadPoolExecutor` / `Sendable` / `Arc` / `RwLock` / scoped `splitAt` parallelism).
> - **Non-Negotiable Rule:** No plan document may be retired until every unfinished item or future horizon is either completed and verified across all 3 backends (**C11** `-std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**) or explicitly approved by the owner and moved into an active tracked plan/registry.

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and [atomic commits](lite://repo/.agents/rules/atomic-commits.md). Every stage ends with a **3-backend verification gate**, and `./bin/lite bootstrap promote` always lands in its own dedicated commit.

---

## Execution Defaults & Deferred Owner Decisions

For the sequential `Stages O0–O7` execution run, non-breaking/recommended defaults are locked in while owner-gated horizons remain deferred to `Stage O8`:

1. **Stdlib collection `.length` / `.size` / `.isEmpty` (`Stage O3.5` → Updated 2026-12-05):** `Stage O3.5` shipped Tier A (geometric/state/wrapper accessors); on **2026-12-05**, the owner approved **Option B (Tier A + Tier B unification)** for `String`/`Array`/`Slice`/`List`/`Map`/`Set`/`SoA` (queued in [`Plan 11 Stage D4.1`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md)).
2. **Backed-property sugar syntax (`Stage O3.3`):** **Pure computed properties first (Locked for `O3.3`):** Ship complete `Type.prop := property: T { get := ...; set := ...; }` + explicit private fields without adding unapproved backed-property syntax sugar. Updated **2026-12-05**: receivers are explicit everywhere (no implicit `self`/`value` in `get`/`set`).
3. **Private-by-default record construction & same-module rule (`Stage O2.1` → Updated 2026-12-05):** Record fields and `impl`s are private by default; nested inline child `module { ... }` sees its enclosing parent module's private items (siblings stay isolated); external `R { pubField = 1 }` / `R {}` is permitted as long as no private field is named/overridden (omitted private fields use their declared default or zero). See [`decisions-and-open-questions.md`](lite://repo/docs/decisions-and-open-questions.md).
4. **`#comptime` shorthand (`Stage O8.1`):** Deferred / owner-gated.
5. **Downstream IR backends & `wasm64` (`Stage O8.2`):** Deferred / owner-gated.

---

## Master Dependency Graph (`Stages O0–O8`)

```mermaid
flowchart TB
    O0["Stage O0 — Hygiene, Zero-Skip Tests, SIMD Stubs & Plans 8/9 Leftovers<br/>(Retire dead 'ts', migrate 92 tests & 421 imports, fix 14 SIMD stubs, finish #extern & docgen)"]
    O1["Stage O1 — Type-Owned Decls, Associated Types & Union Semantics<br/>(Owner&lt;T&gt;.Sub&lt;U&gt;, T.Item, non-type alias, borrowed slices, narrowed-union match)"]
    O2["Stage O2 — Private-by-Default Record Fields & Repo Migration<br/>(Flip fPub=false, enforce read/write/init/match privacy, migrate 315 records, promote seed)"]
    O3["Stage O3 — Complete Computed Properties, Zero-Overhead Inliner & Stdlib Migration<br/>(Generic/inline/interface/first-class props, opt.lt mut-setter inliner, benchmarks, docs)"]
    O4["Stage O4 — record #overlap & LiteVM Linear Memory Foundation<br/>(record #overlap + inline sub-records on C11/WASM/LVM; real RawPtr/Mem* in LiteVM)"]
    O5["Stage O5 — Dual-Mode Hosted/Freestanding Runtime, Pure-Lite SSO String & Core Containers<br/>(Default native libc/libm + --freestanding/-DLITE_FREESTANDING; retire Raw* #intrinsics & baked codegen)"]
    O6["Stage O6 — Interactive REPL, Runtime eval(...) & CLI/Playground Debugger<br/>(lite repl, sandboxed eval, stepping/breakpoints in CLI + Playground + stage timings)"]
    O7["Stage O7 — Public WASM ABI, True WASI, Incremental Cache, Precompiled Libs & Plan 7 Gaps<br/>(wasm-bindgen + cabi_realloc, wasi_snapshot_preview1, disk cache + LSP, union coro frames, C11 poll)"]
    O8["Stage O8 — Owner-Gated Horizons & Permanent Deferral Registry<br/>(#comptime, .ll/.ssa/.clif/wasm64, tracked registry for Plan 6 V2+ & Plan 7 C6-C7)"]

    O0 --> O1
    O1 --> O2
    O2 --> O3
    O0 --> O4
    O2 --> O5
    O3 --> O5
    O4 --> O5
    O4 --> O7
    O3 --> O6
    O5 --> O7
    O6 --> O8
    O7 --> O8
```

---

## Stage O0 — Hygiene, Zero-Silent-Skip Tests, SIMD Stubs & Plans 8/9 Leftovers

Fix every silent test bypass, stale `"ts"` remnant, silent SIMD zero-stub, and residual Plan 5/8/9 gap so all subsequent stages verify cleanly across C11, Direct `.wasm`, and LiteVM.

### Step O0.1 — Purge Dead `"ts"` Target Remnants, Stale Flags & Outdated Docs
- Strip residual `"ts"` target branches across 11 files:
  - [`lib/lite/internal/tool-host.lt`](lite://repo/lib/lite/internal/tool-host.lt), [`lib/lite/runner.lt`](lite://repo/lib/lite/runner.lt) (replace `RunTarget.Ts` with `C`/`Wasm`/`Wasi`/`Lvm`).
  - [`tools/src/run.lts`](lite://repo/tools/src/run.lts), [`tools/src/ignite.lts`](lite://repo/tools/src/ignite.lts), [`tools/src/checker.lts`](lite://repo/tools/src/checker.lts), [`tools/src/compile.lts`](lite://repo/tools/src/compile.lts), [`tools/src/bench.lts`](lite://repo/tools/src/bench.lts).
  - [`tools/src/internal/verify.lt`](lite://repo/tools/src/internal/verify.lt), [`tools/src/internal/compiler-build.lt`](lite://repo/tools/src/internal/compiler-build.lt), [`tools/src/internal/compiler-release.lt`](lite://repo/tools/src/internal/compiler-release.lt), [`tools/src/internal/corpus.lt`](lite://repo/tools/src/internal/corpus.lt), [`tools/src/internal/benchmark.lt`](lite://repo/tools/src/internal/benchmark.lt), [`tools/src/internal/compiler-test.lt`](lite://repo/tools/src/internal/compiler-test.lt), [`tools/src/internal/cases.lt`](lite://repo/tools/src/internal/cases.lt).
- Remove dead `--builtin-mode`, `--builtin-replace`, `--default-int`, `--default-float` flag parsers from `tools/src/{run,checker,build,compile-c}.lts` and remove stale `-lm` from `tools/cli.test.lts:430`.
- Remove the 8 dead `_fmt := import "type/formattable";` imports in `site/src/*.lt` and 6 test fixtures.
- Update or purge stale documentation headers and references:
  - [`bootstrap/README.md`](lite://repo/bootstrap/README.md) (remove deleted `compiler/src/c-root.lts`, `igniter.ts` TS seed, `-lm`).
  - [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md) (remove `./bin/lite-compile-ts` & dual `ts`/`c` claims).
  - [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md) and [`docs/compiler/gaps.md`](lite://repo/docs/compiler/gaps.md) (fix or purge stale "dual-target TS + C11" claims and remove already-shipped pending notes such as target-first `impl Target as Interface`).
  - Mark `Status: Completed` in [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) and [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md).

### Step O0.2 — Migrate 92 `"ts"` Tests & Eliminate All 421 `../../tools/` Imports (`Plan 5 V0.5` Recovery)
- Fix `checkTestImportHygiene` in [`tools/src/check.lts`](lite://repo/tools/src/check.lts) so it scans **all** of `lib/tests/` (not only `lib/tests/compiler/`) and **deletes the `"ts"` skip-list** at line 64.
- Migrate all **92** `.test.lts` files still invoking retired `selectCompilerPath(..., "ts")` / `compileCheckRunTs` / `bin/lite-compile-ts` onto the v2 3-backend test harness (`lib/lite/test-host.lt` / `lib/lite/compiler.lt`) running C11, Direct `.wasm`, and LiteVM.
- Replace all **421** relative `import "../.."` climbs across **146** test files under `lib/tests/` with clean package imports (`lite/*`, `lite/compiler/*`, `lite/test-host`).

### Step O0.3 — Finish Remaining `Plan 8 & 9` Cleanups & `docgen.lt` Re-export Bug
- Retire the remaining `List.map` inline lowering fast-path (`lib/lite/compiler/lower-call.lt:631-675`) (`Plan 8 Z5.2`).
- Remove hardcoded `.Some`/`.None`/`.ok`/`.err` string checks (`check.lt:5705-5731, 7081`, `lower-call.lt:311-339`) in favor of general enum variant resolution (`Plan 8 Z5.3–Z5.4`).
- Replace bare container-name checks in `lower-types.lt:1415-1528` and `lower.lt:2708` with canonical module-path / `#intrinsic` identity (`Plan 8 Z6.1`).
- Migrate the remaining **31** bare `#extern;` declarations in [`lib/core/io.lt`](lite://repo/lib/core/io.lt) (27), [`lib/core/file.lt`](lite://repo/lib/core/file.lt) (3), and [`lib/core/crypto.lt`](lite://repo/lib/core/crypto.lt) (1) to declarative `#extern("lite_host", "...")`, and delete the leftover hardcoded `$host_*` dispatch branches in `lower-call.lt` (`925-931`, `1115-1116`, `1794-1883`, `2790-2813`) (`Plan 8 Z7.2`).
- Add `#intrinsic` registry validation to [`lib/lite/compiler/validate.lt`](lite://repo/lib/lite/compiler/validate.lt) (`Plan 9 I4.2`).
- Fix `collectRelativePubReexports` in [`lib/lite/docgen.lt`](lite://repo/lib/lite/docgen.lt) (lines 359–361) to follow package-rooted `"internal/..."` public re-exports (`Init`, `Move`, `Copy`, `Drop`, `Never`, `Coro`, `internal/meta`) so generated docs display accurate origin badges (`Plan 9 I5.1`).

### Step O0.4 — Implement All Stubbed SIMD `#intrinsic` Ops & Finish `Plan 2` Hardening Leftovers
- Implement all **18** `SimdBus<BITS>` intrinsics completely across all 3 backends (retiring all silent zero/unit stubs):
  - **C11 (`emit-c.lt:1241-1243`):** implement all 14 stubbed ops (`SimdBitAnd`, `SimdBitOr`, `SimdBitXor`, `SimdBitNot`, `SimdBitSelect`, `SimdReplaceLane`, `SimdShuffle`, `SimdLaneSub`, `SimdLaneMul`, `SimdLaneDiv`, `SimdLaneMin`, `SimdLaneMax`, `SimdLaneCmp`, `SimdLaneSqrt`) using strict portable C11 vector/lane helpers (auto-vectorizable under `-O3`).
  - **Direct `.wasm` (`emit-wasm.lt:2048-2051`):** emit real WASM `simd128` (`0xFD` prefix) instructions for all 10 stubbed ops (`v128.bitselect`, `*.replace_lane`, `i8x16.shuffle`, `*.sub`/`mul`/`div`/`min`/`max`/`eq`/`lt`/`sqrt`).
  - **LiteVM (`lvm-rt.lt:1370-1423`):** implement all 18 SIMD ops on `LvmVal` vectors with zero `valUnit()` fallthroughs.
- Convert remaining raw integer opcodes in `emit-wasm-rt.lt` & `emit-wasm-rt-coll.lt` (`OP_*`, `VT_*`, `0xFC`/`0xFD` sub-opcodes) to typed `WasmOpcode`/`WasmValType` enums (`Plan 2 0.5.2`) and convert compiler arena IDs (`TokenId`, `Ast*Id`, `CheckTypeId`, `Lmir*Id`, `Wasm*Id`, `Lvm*Id`) from `alias Int` to `distinct Int` with `.NONE` / `.isNone()` and typed `lmir.lt` child accessors (`Plan 2 0.4`, also cleaning `DECL_TAG_*`/`GLB_*`/`WASM_*` into value-enums per `Plan 5 V0.3`).

### Gate O0
- `./bin/lite doctor` passes with `0` relative `../../tools/` imports across all of `lib/tests/` and `0` `"ts"` test skips.
- Dedicated 3-backend SIMD differential test suite exercises all 18 `SimdBus` intrinsics across `Int32x4`, `Float32x4`, `Float64x2`, and `Byte16` on C11, Direct `.wasm`, and LiteVM with identical outputs.
- `./bin/lite test --full`, `./bin/lite docs --check`, `zero-magic-audit`, and `intrinsic-audit` pass 100%.

---

## Stage O1 — Type-Owned Declarations, Associated Types & Union Semantics Recovery

Restore the type-owned declaration, associated-type, general-alias, and union semantics that regressed or remained incomplete after v1 retirement (`type-owned-declarations-plan` Phases 4, 6, 7, 8 + `Plan 1 §10`).

### Step O1.1 — Preserve Owner Generic Params & Multi-Segment Owner Headers in Parser/AST
- Store parsed owner `<T, ...>` parameters directly on `DeclNode` in [`lib/lite/compiler/parser.lt`](lite://repo/lib/lite/compiler/parser.lt) (line 2848) instead of discarding `_tp`, retiring the 48-token `appendOwnerTypeParamsFromTokens` workaround in [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt) (lines 4164–4189).
- Extend `looksLikeTypeMemberDecl` (`parser.lt:2580-2599, 2844-2856`) to parse arbitrary multi-segment owner paths (`Owner<T>.Sub<U>.op := ...`, `Owner<T>.Sub<U>.prop := property: ...`).

### Step O1.2 — Resolve Type-Owned Types (`Owner.Member`, `Self.Entry`) & Associated-Type Projections (`T.Item`)
- Fix `.Qualified` type resolution in `check.lt:3630-3670` to look up:
  1. Module-qualified symbols (`mod.Type`).
  2. Type-owned nominal types and aliases (`Owner.Member`, `Owner<T>.Member<U>`, `Self.Entry`, narrowed aliases like `IntPriorityQueue.Entry`).
  3. Interface associated-type projections (`T.Item`, `Self.Item`) resolved through the active generic bound / `impl` conformance table.
- Update [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) so go-to-definition, hover, and dot-completion work identically on `PriorityQueue<Int>.Entry` and narrowed aliases (`type-owned-declarations-plan` Stage 8.2).
- Finalize the associated-type audit ([`associated-type-usage.md`](lite://repo/docs/reports/compiler/associated-type-usage.md)) and re-enable all 5 migrated `type-owned-*.test.lts` suites + `phase18-hardening.test.lts` across all 3 backends.

### Step O1.3 — General Non-Type Symbol `alias` & Borrowed-Slice Authority Enforcement
- Extend `parser.lt:2421-2442`, `check.lt`, and `lower.lt` so `:= alias` uniformly handles non-type targets (functions, values/constants, and type-owned members) alongside types and modules (`type-owned-declarations-plan` Stage 6.5).
- Enforce borrowed-slice escape & return-authority checks in `check.lt` (rejecting returning a `Slice<T>` borrowing a local stack buffer/list) and verify the migrated `borrowed-slice-contract.test.lts` across all 3 backends (`type-owned-declarations-plan` Stage 6.2).

### Step O1.4 — Remaining `union` (`A | B`) Semantics & C11 Narrowed-Union `match` Fix (`Plan 1 §10`)
- Fix the flow-narrowed residual sub-union `match` C11 typedef bug ([`gaps.md`](lite://repo/docs/compiler/gaps.md), line 9) by emitting canonical normalized union typedefs for every narrowed residual union type in `lower.lt` / `emit-c.lt`.
- Formalize and test:
  - Plain-union zero-initialization diagnostics/rules.
  - All-alternative union field reads and writes (`docs/union-field-reads.md`, `docs/union-field-writes.md`).
  - Canonical C/WASM/WIT ABI layout for nested unions.

### Gate O1
- All 5 `type-owned-*.test.lts` suites, `borrowed-slice-contract.test.lts`, `phase18-hardening.test.lts`, and new narrowed-union `match` + union field read/write tests pass across C11, Direct `.wasm`, and LiteVM.

---

## Stage O2 — Record Field Privacy (Private-by-Default) & Codebase Migration

Implement the owner-selected visibility model ([`docs/visibility.md`](lite://repo/docs/visibility.md), line 11): **record fields are private to their declaring module by default; only `pub` fields are externally visible**, and records containing any private field can only be constructed via same-module functions/factories (e.g., `MyRecord.createFrom := fn(...) { MyRecord { ... } }`).

### Step O2.1 — Compiler Visibility Enforcement (Bootstrap-Safe Order)
1. **Store visibility metadata first (without breaking current seed):**
   - Add `tyFieldIsPub: List<Bool>` parallel to `tyFieldNames`/`tyFieldTypes` on `CheckSession` in [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt).
   - Flip [`lib/lite/compiler/parser.lt`](lite://repo/lib/lite/compiler/parser.lt) (line 891) from `var fPub := true;` to `var fPub := false;` (setting `fPub = true` only when `pub` precedes the field or inline property).
2. **Enforce declaring-module privacy in `check.lt` across all 4 access paths:**
   - **Field reads (`x.f`):** if `not isPub` and `currentModPath =!= recordDefModPath`, emit compile error (`cannot read private field 'f' of record 'R' outside its defining module`).
   - **Field writes (`mut x.f = v`, `mut x.f += v`):** reject cross-module writes to private fields.
   - **Record literal construction (`R { ... }`):** if `R` has **any** private field (even one with a default value!) and `currentModPath =!= recordDefModPath`, reject external literal construction with a clear diagnostic pointing to factory constructors (`cannot construct record 'R' with private fields outside its defining module; use a public factory method`).
   - **Pattern matching / destructuring (`match x { { f = v } ... }`):** reject matching private fields outside the defining module.
   - **Inline record properties (`pub prop: property: T { ... }`):** follow the exact same `pub` vs. default-private visibility rule.
3. **Tooling awareness:**
   - Filter out private fields in cross-module `lsp.lt` dot completions and record-literal completions; show visibility (`pub` vs. private) in hover.
   - Update [`lib/lite/docgen.lt`](lite://repo/lib/lite/docgen.lt) to document only `pub` record fields (noting when a record has private fields / is opaque to literal construction).

### Step O2.2 — Audited Migration of All 315 Existing Records (1,669 Fields) & Test Fixtures
Migrate the repository cleanly in two categories rather than blindly stamping `pub` everywhere:
- **Category 1 — Genuine public data / DTO / AST / IR / config / math value records:** mark public data fields `pub` (e.g., `Point`, `Color`, `Token`, `ExprNode`, `LmirModule`, `ProjectConfig`, `BuildOptions`, `CompileResult`, `CompileOptions`, etc.).
- **Category 2 — Encapsulated stateful/invariant-bearing types:** keep internal backing fields **private** and expose clean same-module factories (`Type.create`, `Type.from*`) + methods/properties (`Channel`, `State`, `Mutex`, `Semaphore`, `CancelScope`, `MachineRunner`, `HostDriver`, `SingleThreadExecutor`, `Arena`/`VmArena`/`TypedArena`, `Deque`, `Ring`, `Heap`, `Lru`, `Pool`/`SlotPool`, `SparseSet`, `SpatialGrid2D`, `Interner`, `Bitset`, `TextBuilder`, `Camera3D`, `Surface`, `Cooldown`, `Stopwatch`, etc.).
- Update inline `record { ... }` snippets inside `lib/tests/` and `language/` only where cross-module access is intentional (same-file records in single-file tests already see their own private fields with zero changes needed!).

### Step O2.3 — Dedicated 3-Generation Bootstrap Seed Promotion
- Promote 3-gen seeds via `./bin/lite bootstrap promote` (dedicated commit) once the compiler accepts `pub` fields and enforces private-by-default rules cleanly across the entire repository.

### Step O2.4 — Spec, Handbook & Verification Contracts
- Update [`docs/visibility.md`](lite://repo/docs/visibility.md), [`docs/records.md`](lite://repo/docs/records.md), [`docs/record-initialization.md`](lite://repo/docs/record-initialization.md), and [`docs/type-categories.md`](lite://repo/docs/type-categories.md) (removing the contradictory line `All private fields are publicly matchable`).
- Add focused positive & negative cross-module privacy tests covering reads, writes, literal construction, default-valued private fields, `match` destructuring, same-module factory methods (`MyRecord.createFrom`), and nested inline `module { ... }` boundaries.

### Gate O2
- `./bin/lite test --full`, `./bin/lite bootstrap verify`, `./bin/lite corpus-parity`, and `./bin/lite docs --check` pass 100% with default-private record fields active everywhere.

---

## Stage O3 — Complete Computed `property`, Zero-Overhead Inliner & Stdlib Migration

Finish every edge of the `9cdefb64` computed-property specification, fix `opt.lt` so property getters AND setters compile to near-zero overhead, migrate suitable stdlib/internal getters & setters, and publish full user-facing documentation.

### Step O3.1 — Close All 5 Computed-Property Compiler Gaps (`9cdefb64` Full Parity)
1. **Generic type-attached properties:** Support `Box<T>.val := property: T { ... }` and `Vec<T, 2>.x := property: T { ... }` in `check.lt:4596-4618` and monomorphize `Type<Args>.prop.get`/`.set` in `lower.lt` / `lower-expr.lt` / `lower-stmt.lt` (leveraging `Stage O1.1` owner generic params).
2. **Inline record properties:** Lower every `fld.isProperty` inside `DeclKind.Record` through `lowerPropertyDecl` in `lower.lt:2705` (currently `lower.lt:151` registers `localProps` without ever lowering the `.get`/`.set` functions!).
3. **First-class `Type.prop.get` & `Type.prop.set` runtime lowering:** Lower `Type.prop.get` and `Type.prop.set` in `lower-expr.lt` as first-class function values (`FnRef` / callable thunk) across C11, Direct `.wasm`, and LiteVM—matching `check.lt:5886-5907`.
4. **Interface property contracts & default accessors:** Validate property presence, type, and `get`/`set` capability requirements inside `impl` checking (`check.lt:4785-4836`), synthesize default interface `get { ... }` / `set { ... }` bodies when omitted by an `impl`, and support property reads/writes through `T: Type<Iface>` generic bounds and `dyn Iface`.
5. **Fix compound assignment typing & single evaluation (`lower-stmt.lt:984-993`):** Look up the property's resolved `LmirTypeId` instead of hardcoded `6` (`Any`), hoist non-trivial receiver expressions once (`tmp := &mut recv`) so `getSideEffect().prop += v` evaluates the receiver exactly once, and support all compound ops (`+=`, `-=`, `*=`, `/=`, `%=`, etc.) via normal operator/intrinsic lowering.

### Step O3.2 — Zero-Overhead `opt.lt` Inliner Upgrade (`Plan 5 V0.4` Bugfix + Setter Inlining)
Fix the `opt.lt` bugs discovered in the audit so property sugar incurs **zero call overhead** across all 3 backends:
1. **Fix `maxNodes` bug:** Pass `maxNodes` into `analyzeInlineExpr` (`opt.lt:91,96,101,103,112,124`) and the call-site guard (`opt.lt:379`) so `.Default` (`12`), `.Hint` (`48`), and `.Always` (`256`) actually work!
2. **Default policy for properties:** Give synthesized `Type.prop.get` and `Type.prop.set` `inlinePolicy = .Hint` by default (unless explicitly annotated `#inline(always)` or `#inline(never)`), and emit `LT_INLINE` / `LT_ALWAYS_INLINE` in `emit-c.lt`.
3. **Statement-level & `mut`-receiver inlining in `opt.lt`:**
   - Lift the `if loc.isMut { hasMutParam = true; break; }` block (`opt.lt:310`) for safe direct-call statement inlining (`Type.prop.set(mut x, v)` -> inline `FieldSet`/`IndexSet`/block body with `self` bound directly to the caller's lvalue `x` and non-leaf `v` hoisted into one temp local).
   - Allow multi-use `self` getters on non-leaf receivers (`rect.bounds.area`) to inline by hoisting `self` into a single local temp before substituting the getter body.
   - Allow small multi-statement getters (e.g., local binding or `if`/`match`) to inline into an expression block.
4. **Upgrade `Copy+Drop -> Move` (`Plan 2 2.3.1`):** Extend `opt.lt:1765-1798` past flat single-block sequences to handle `If`/`Block` scopes safely.

### Step O3.3 — Optional Backed-Property Sugar *(Owner Decision #2)*
- If approved by the owner, layer record-inline backed-property sugar on top of `Stage O2` private fields (synthesizing a private storage slot + `get`/`set` property accessors with zero LMIR changes).

### Step O3.4 — Near-Zero-Overhead Benchmark Verification Gate
- Add `benchmark/property-overhead.lts` (plus a compiler IR assertion test) comparing:
  1. Direct field read/write/compound-assign (`p.x`, `p.x = v`, `p.x += v`)
  2. Computed `property` read/write/compound-assign (`t.celsius`, `t.celsius = v`, `t.celsius += v`)
  3. Generic `property` (`Vec<Float, 3>.x`, `Vec<Float, 3>.lengthSq`)
- Assert in unit tests that after `opt.lt`, direct calls to small `.get`/`.set` accessors are **0** (100% inlined) in `--dump-lmir`, and verify runtime timing parity (`<= 1%` delta) across C11 `-O3`, Direct `.wasm`, and LiteVM.

### Step O3.5 — Stdlib & Internal Getter/Setter Migration *(Owner Decision #1)*
- **Tier A (clear ergonomic + encapsulation wins — paired with `Stage O2` private backing fields):**
  - `lib/math/vector.lt`: `Vec<T, 2/3/4>.{x, y, z, w}` (full `get` + `set` properties replacing `x()`/`setX()`!), `.{r, g, b, a}`, `.dim`, `.lengthSq`, `.length`.
  - `lib/math/{transform,geom,matrix}.lt`: `Quat.{x,y,z,w,lengthSq,length}`, `Transform3D.{forward,right,up}`, `Box.{size,center}`, `Rect.{right,bottom,area,center}`, `Circle.area`, `Segment.length`, `Mat.{rowsCount,colsCount,det}`.
  - `lib/gfx/{surface,camera}.lt` & `lib/ui/im.lt`: `Surface.{width,height,size,position,bounds,vitals,isFullscreen,isPointerPressed,isPointerReleased,wheelDelta}`, `Camera3D.{viewMatrix,projectionMatrix,viewProjectionMatrix,forward,right}`, `OrbitCamera.eye`, `UiState.wantsPointer`.
  - `lib/core/{cancel,channel,machine,reader,state,sync,timer,text-builder,io,host-io,executor}.lt`: `CancelScope.isCancelled`, `Channel.{length,capacity,isClosed}`, `State.{value (get/set), version, subscriberCount}`, `Atomic.value (get/set)`, `Mutex.isLocked`, `Semaphore.{available,capacity,waiterCount}`, `Cooldown.{isReady,progress}`, `Stopwatch.elapsedMs`, `TextBuilder.count`, `HostDriver.{nowMs,inFlightCount,...}`, `SingleThreadExecutor.{liveCount,readyCount,...}`.
  - `lib/ds/{arena,deque,ring,heap,lru,pool,sparse,spatial,intern,bitset}.lt`: `isValid`, `usedBytes`, `capacityBytes`, `remainingBytes`, `peakBytes`, `count`, `capacity`, `isEmpty`, `isFull`, `freeCount`.
  - `lib/type/{option,step,ops,rc,simd}.lt`: `Option.{isSome,isNone}`, `Step.isYielded`, `Ordering.{isLess,isEqual,isGreater}`, `Rc.{isEmpty,strongCount,isUnique}`, `Simd.lanes`.
- **Tier B *(gated on Owner Decision #1)*:** `String.{length,isEmpty,bytes,utf16Length}`, `Array.{length,isEmpty}`, `Slice.{length,isEmpty}`, `List.{length,isEmpty}`, `Map.{size,isEmpty,keys,values}`, `Set.{size,isEmpty,values}`, `SoA.{length,isEmpty}`.

### Step O3.6 — Complete Documentation, Editor Highlighting & Verification Contracts
- Author `docs/properties.md` covering `Type.prop := property: T { get := ...; set := ...; }`, inline record properties, generic properties, interface contracts & defaults, first-class `.get`/`.set`, compound updates, forbidden `mut`/`var` location grants & `match` rules, and zero-overhead inlining guarantees.
- Register `docs/properties.md` in `docs/README.md`, `site/src/docs.lt`, handbook, and tour; update [`docs/type-operations.md`](lite://repo/docs/type-operations.md), [`docs/decisions-and-open-questions.md`](lite://repo/docs/decisions-and-open-questions.md), [`docs/slot-parameters.md`](lite://repo/docs/slot-parameters.md), and [`docs/union-field-reads.md`](lite://repo/docs/union-field-reads.md) to remove stale "deferred/open" language.
- Surface `property` declarations and `#inline` policy metadata cleanly in `docgen.lt`, `lsp.lt`, `site/highlight.ts`, and `editors/vscode/syntaxes/lite.tmLanguage.json`.
- Add official verification contracts under `language/verifications/features/types/properties/` and promote 3-gen bootstrap seeds.

### Gate O3
- All 5 property gaps + zero-overhead inliner + benchmark parity (`0` residual `.get`/`.set` calls in `--dump-lmir`) pass across C11 `-O3`, Direct `.wasm`, and LiteVM; `./bin/lite docs --check` and `./bin/lite bootstrap verify` pass 100%.

---

## Stage O4 — `record #overlap` & LiteVM Linear Memory Foundation

Deliver `record #overlap` (the prerequisite for pure-Lite 16-byte SSO `String`, union-overlapped coroutine frames, and systems/ABI structs) and upgrade LiteVM from no-op pointer stubs to real linear memory so pure-Lite low-level code runs identically across all 3 backends.

### Step O4.1 — `record #overlap` Grammar, Inline Sub-Records & Safety Rules
- Extend `parser.lt` & `ast.lt`:
  - Accept `record #overlap { ... }` (composable with `#packed` / `#align(N)`).
  - Support named anonymous inline sub-records inside record bodies, e.g.:
    ```lite
    RawStringLayout := record #overlap {
        sso: record { buf: [Byte; 15]; tag: Byte; };
        ext: record { data: RawPtr<Byte>; byteLen: UInt32; meta: UInt32; };
        raw: record { w0: UInt64; w1: UInt64; };
    };
    ```
- Enforce `check.lt` rules:
  - Every top-level field/arm of a `record #overlap` starts at `byteOffset = 0`; `byteSize = alignUp(max(arm.byteSize), max(arm.byteAlign))`; `byteAlign = max(arm.byteAlign)`.
  - Initial V1 POD safety rule (`#packed`-equivalent): allow scalars, fixed arrays `[T; N]`, nested POD `record`/`record #overlap`, and `RawPtr<T>` (already restricted to `lib/internal/*`); reject `Drop`/heap-owning fields inside `#overlap` with a clear compile-time diagnostic.
  - Record-literal initialization of a `record #overlap` initializes **exactly one** named arm (or zero-initializes all bytes), matching C11 designated union initialization cleanly.

### Step O4.2 — LiteMIR, C11 & Direct `.wasm` Lowering for `record #overlap`
- Add `isOverlap: Bool` to `LmirType` in [`lib/lite/compiler/lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) and `validate.lt` checks (all field offsets `== 0`, size/align invariants).
- **C11 (`emit-c.lt`):** Emit `typedef union { struct { ... } sso; ... } lt_t_N;` with `_Static_assert(sizeof(lt_t_N) == expected, ...)` and designated arm initializers `((lt_t_N){ .sso = { ... } })`.
- **Direct `.wasm` (`emit-wasm.lt`):** Lay out all arms at offset `0` in shadow-stack/linear memory; support zero-cost 2×`i64` multi-value register passing for 16-byte `#overlap` structs (preserving `Stage R3` SSO string speed!).

### Step O4.3 — Real Linear Memory & `RawPtr<T>` Opcodes in LiteVM (`lvm.lt` + `lvm-rt.lt`)
- Replace the silent no-op stubs in [`lib/lite/compiler/lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) (lines 237–283) with real LiteVM bytecode opcodes (`MemLoad8/16/32/64`, `MemStore8/16/32/64`, `MemCopy`, `MemMove`, `MemZero`, `MemCmp`, `MemGrow`, `AddrOfLocal`, `OverlapArmRead/Write`).
- Add a deterministic linear byte-memory region (`mem: List<Byte>`, page-growable with bounds checking and gas accounting) to `LvmState` in [`lib/lite/vm/lvm-rt.lt`](lite://repo/lib/lite/vm/lvm-rt.lt), plus update `lvm-codec.lt` (`LTBC` bytecode serialization) and `embed.lt`/`liblitevm.h`.
- Verify `record #overlap` bit-punning (`raw.w0` reading bytes written via `sso.buf`) produces bit-for-bit identical little-endian results across C11, Direct `.wasm`, and LiteVM.

### Step O4.4 — Tests, Docs & Seed Promotion
- Add comprehensive 3-backend `record #overlap` + `RawPtr<T>`/`mem*` test suite (valid layouts, bit-punning, `bitSize`/`byteSize`/`byteAlign` comptime checks, negative rejections for `Drop` fields & multi-arm initializers).
- Document `record #overlap` in [`docs/records.md`](lite://repo/docs/records.md) and [`docs/memory-and-performance.md`](lite://repo/docs/memory-and-performance.md).
- Promote 3-gen bootstrap seeds (`./bin/lite bootstrap promote`).

### Gate O4
- `record #overlap` + `RawPtr<T>` + `memCopy`/`memMove`/`memZero`/`memCmp` pass bit-for-bit identically across C11, Direct `.wasm`, and LiteVM; bootstrap fixed point verified.

---

## Stage O5 — Dual-Mode Hosted/Freestanding Runtime, Pure-Lite SSO `String` & Core Containers

Adopt the proven dual-mode runtime architecture from sibling **MiniLang** (`../MiniLang/libs/compiler/emit-c/freestanding.mini`) while eliminating emitter-baked container magic from [`lib/internal/containers.lt`](lite://repo/lib/lite/intrinsic/containers.lt), `emit-c.lt`, `emit-wasm-rt.lt`, and `emit-wasm-rt-coll.lt`. Native builds **default to hosted native libraries** (max compatibility, ASan/Valgrind/C-FFI allocator compatibility, and SIMD/NEON-tuned OS `libc`/`libm` performance), while **`--freestanding` (`-ffreestanding -DLITE_FREESTANDING`, automatic on `wasm32`)** compiles with zero `libc`/`libm` headers against only the minimal host edge hooks.

### Step O5.1 — Dual-Mode Hosted (Default) vs. `--freestanding` Runtime Switch & Pure-Lite Allocator (`lib/internal/alloc.lt`)
- **CLI, Project Config & Comptime Switch:**
  - Add `--freestanding` flag to `lite build`, `lite run`, `lite compile`, `lite compile-c` (plus optional `runtime = "hosted" | "freestanding"` in `lite.lt`/`lite.json` and `-DLITE_FREESTANDING` / `-DLITE_MULTI_INSTANCE` C11 defines).
  - Expose `pub TARGET_FREESTANDING: Bool #intrinsic;` in `lib/internal/target.lt` (`false` by default on native macOS/Linux/Windows hosted builds; `true` under `--freestanding` and on `wasm32-unknown-unknown`).
- **Default Hosted Mode (`!LITE_FREESTANDING`, max compatibility & performance):**
  - Delegate `memCopy`/`memMove`/`memZero`/`memCmp`/`strlen`/`memchr` to platform `<string.h>` for hardware-tuned AVX2/NEON/ERMS throughput.
  - Delegate `alloc`/`calloc`/`realloc`/`free` in `lib/internal/alloc.lt` directly to system `malloc`/`calloc`/`realloc`/`free` (eliminating mixed-heap `lt_str_from_malloc` mismatches with native C FFI and OS edge helpers `fs_*`/`proc_*`/`lt_pool_*`, and enabling native ASan/Valgrind/jemalloc/mimalloc).
  - Allow platform `<math.h>` / hardware FP intrinsics for math operations and keep Layer 3 OS modules (`core/file`, `core/process`, `core/host-io`) enabled.
- **Explicit Freestanding Mode (`--freestanding` / `-ffreestanding -DLITE_FREESTANDING` / `wasm32`):**
  - Include **zero `libc` / `libm` headers** (only compiler-provided `<stddef.h>`, `<stdint.h>`, `<stdbool.h>`, `<stdalign.h>`, `<limits.h>`, `<float.h>`) and require only the minimal Layer-1 host hooks (`lt_host_write`, `lt_host_read`, `lt_host_exit`, `lt_host_panic`, `lt_host_clock_ns`, `lt_host_mem_grow`).
  - Run pure-Lite 64-bit word-fast memory primitives, the deterministic pure-Lite segregated free-list / per-instance resettable arena allocator (`lite_arena_reset()` + `-DLITE_MULTI_INSTANCE` zero-global mode for embedded/game-companion hosts), and deterministic freestanding math.
  - Guard hosted Layer-3 OS bindings (`core/file`, `core/process`) cleanly under `#if !defined(LITE_FREESTANDING)` / `comptime { if not TARGET_FREESTANDING { ... } }`.

### Step O5.2 — Pure-Lite 16-Byte SSO `String` (`lib/type/string.lt`)
- Implement `String` as a pure-Lite private-field wrapper over a 16-byte `record #overlap` (`sso` 14-byte inline + tag, `ext` pointer + 32-bit `byteLen` + 31-bit `cpLen` meta + jumbo header, `raw` `w0`/`w1` words for 64-bit SWAR ASCII detection).
- Port the 64-bit SWAR UTF-8 scanner, 256-entry 4-way size-protected cursor cache, and UTF-8/UTF-16 codecs (`str_from_utf8_lossy`, `str_from_utf8_ok`, `str_from_utf16_ok`) into pure Lite—retiring the remaining JS string-codec shims in `site/wasm-runtime.ts:581-603`, `RawString` + `str*` `#intrinsic`s in `lib/internal/containers.lt`, and ~800 lines of baked C11/WASM string emitters.

### Step O5.3 — Pure-Lite `Slice<T>`, `List<T>`, `Rc<T>` & `SoA<R>`
- Implement `Slice<T>` (`ptr`, `len`), `List<T>` (`data`, `len`, `cap` with refcounted CoW header `Copy`/`Drop`), `Rc<T>` (heap-allocated control block with `Copy`/`Drop`), and `SoA<R>` (columnar buffers) in pure Lite over `RawPtr<T>` + `lib/internal/alloc.lt`.
- Retire `RawSlice`, `RawList`, `RawRc`, `RawSoA` and their 30+ `#intrinsic`s from `lib/internal/containers.lt` and delete corresponding baked C11/WASM codegen templates.

### Step O5.4 — Pure-Lite `Map<K, V>` & `Set<T>`
- Implement `Map<K, V>` and `Set<T>` in pure Lite over `RawPtr<T>` + `lib/internal/alloc.lt` + CoW `Copy`/`Drop` + standard `Equatable`/`Hashable` interfaces.
- Retire `RawMap` and `RawSet` from `lib/internal/containers.lt` (reducing `lib/internal/` strictly to hardware `primitives.lt`, `mem.lt`, `alloc.lt`, `lifecycle.lt`, `meta.lt`, `coro.lt`, `format.lt`, and fixed-size `RawArray` primitive storage if still compiler-typed).

### Step O5.5 — 4-Way Parity (Hosted C11 / Freestanding C11 / Direct `.wasm` / LiteVM), Benchmark Gate & Seed Promotion
- Add a strict `-ffreestanding -DLITE_FREESTANDING -Wall -Wextra -Werror` C11 compilation & link test (matching MiniLang's `test/freestanding.test.ts`, including `-DLITE_MULTI_INSTANCE` zero-mutable-global library check and `lite_arena_reset()` zero-growth loop test).
- Verify every container & string suite (`c-backend-strings`, `core-drop-audit`, `litemir`, `wasm`, `litevm-parity`, `corpus-parity`) passes identically across **Hosted C11 (`-O3`)**, **Freestanding C11 (`-ffreestanding -DLITE_FREESTANDING`)**, **Direct `.wasm`**, and **LiteVM**.
- Run [`benchmark/`](lite://repo/docs/benchmarks.md) comparing both hosted native-lib mode and freestanding mode against the `2026-12-03-freestanding-runtime-report.md` baseline (verifying hosted mode meets or beats baseline via native `libc`/`malloc` SIMD/NEON paths, freestanding mode shows zero regression, and Direct `.wasm` upgrades from 64-slot to 256-slot cursor cache automatically via the shared pure-Lite code).
- Promote 3-gen bootstrap seeds (`./bin/lite bootstrap promote`).

### Gate O5
- Default hosted native-lib mode and explicit `--freestanding` (`-ffreestanding -DLITE_FREESTANDING`) mode both pass 4-way differential parity alongside Direct `.wasm` and LiteVM; pure-Lite `String`, `Slice`, `List`, `Map`, `Set`, `Rc`, `SoA` run with zero baked C11/WASM container templates and verified benchmark parity.

---

## Stage O6 — Interactive REPL, Runtime `eval(...)` & CLI/Playground Debugger

Deliver the remaining `Plan 1 §8` and `Plan 5 V3.2` interactive execution & debugging experience on top of the existing LiteVM stepping/breakpoint engine.

### Step O6.1 — Interactive REPL (`bin/lite-repl` / `lite repl`)
- Add `tools/src/repl.lts` + `bin/lite-repl` wired into `lite` CLI router (`lite repl`).
- Maintain persistent incremental module state across lines (accumulating `record`/`enum`/`fn`/binding declarations, retaining VM globals across evaluations, supporting multi-line `{ ... }` continuation, and meta-commands `:type`, `:ast`, `:lmir`, `:lvm`, `:reset`, `:help`).

### Step O6.2 — Sandboxed Runtime `eval(...)` & `Record`-Typed `comptime` Fix
- Expose deterministic, gas- and memory-bounded runtime `eval(source: String, gas: Int = ...): EvalResult` in [`lib/lite/eval.lt`](lite://repo/lib/lite/eval.lt) backed by LiteVM across C11, Direct `.wasm`, and LiteVM.
- Close the `Record`-typed `comptime { ... }` fallback in [`lib/lite/compiler/lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt) (line 3863) so compile-time blocks returning records fold into static constants identically to scalars/strings.

### Step O6.3 — Interactive CLI Debugger (`lite debug` / `litevm --debug`)
- Expose `stepLvm`, `breakpoints: Set<Int>`, source-location PC mapping (`pc -> file:line:col`), call-stack backtraces, and local-slot inspection in `tools/src/litevm.lts` (`--debug` mode with `break`, `step`, `next`, `continue`, `locals`, `bt`, `quit`).

### Step O6.4 — Browser Playground Debugger & Per-Stage Timing Breakdown (`Plan 5 V3.2`)
- Wire LiteVM step/breakpoint/locals inspection into `site/playground-worker.ts` and `site/playground-client.ts` (clickable line-gutter breakpoints, Step/Continue/Reset toolbar, live Locals & Call Stack drawer while keeping Direct `.wasm` as the fast default runner).
- Instrument `compiler.wasm` / `driver.lt` to report exact per-stage timings (`Lex`, `Parse`, `Check`, `Lower`, `Opt`, `Emit`) and render them in the Playground Pipeline Inspector.

### Gate O6
- Automated tests verify REPL multi-turn state persistence, gas-bounded runtime `eval(...)`, CLI debugger breakpoint/stepping/locals, and Playground headless debugger + stage-timing tests.

---

## Stage O7 — Public WASM ABI, True WASI Target, Disk Cache, Precompiled Libs & `Plan 7` Gaps

Close all remaining runtime, ABI, caching, library-distribution, and coroutine/tooling drops from Plans 1, 3, 4, 5, and 7.

### Step O7.1 — Revive Public WASM ABI, `wasm-bindgen.lt` & `cabi_realloc` (`Plan 1 §4.2`)
- Standardize Direct `.wasm` ABI allocator exports to `lt_wasm_alloc(size, align)` / `lt_wasm_free(ptr, size, align)` plus Component Model `cabi_realloc(oldPtr, oldSize, align, newSize)` in `emit-wasm.lt`.
- Fix `pkg.lt:76-103, 173-233` WIT generation to emit real `list<T>`, `option<T>`, `result<T, E>`, `variant`, and `#extern` WIT `import` interfaces (eliminating `s64` fallbacks).
- Connect [`lib/lite/wasm-bindgen.lt`](lite://repo/lib/lite/wasm-bindgen.lt) to Direct `.wasm` metadata in [`lib/lite/builder.lt`](lite://repo/lib/lite/builder.lt) (lines 523–548) so `--platform wasm` emits `.wasm` + tiny `.js` + `.d.ts` + `.wit` (with `LitePanicError` & leak-free boundary frees), and restore/pass `c-wasm-abi.test.lts` & `c-wasm-target.test.lts`.

### Step O7.2 — True `wasm32-wasi` Target (`wasi_snapshot_preview1`) (`Plan 1 §4.1` & `Plan 3 R3.2`)
- Add a real WASI import profile to `emit-wasm.lt` (`wasi_snapshot_preview1`: `fd_write`, `fd_read`, `proc_exit`, `clock_time_get`, `args_sizes_get`, `args_get`, `path_open`) selected by `--platform wasi`.
- Verify Direct `.wasm` WASI binaries execute standalone in `node --experimental-wasi` (and `wasmtime` when present) with zero `lite_host` JS adapter.

### Step O7.3 — On-Disk 3-Layer Cache, LSP Cache Sync & Complete Precompiled Libraries (`Plan 1 §2.1 & §6.3`, `Plan 5 V4.1`)
- Persist `cache.lt` Layers 1–3 (`AST + DeclIndex`, early-cutoff interface hash, per-module `.lmir`/`.o`/`.wasm`) under `.lite-cache/` with deterministic invalidation.
- Wire [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) (lines 481–485) into `cache.lt` so `didChange`/`didSave` uses early-cutoff incremental re-checking instead of full `checkProject` on every keystroke.
- Extend Mode 1 `.lmir` packages (`pkg.lt`) to retain uninstantiated generic templates (`fn<T>` / `record<T>`) + add `.lmir` package import support in `check.lt`; add Mode 2 native binary library builds (`.a` / `.so` / `.dylib` / `.dll` + `.h` + `.lti`) in `pkg.lt`.

### Step O7.4 — Close `Plan 7` (`Stages C3–C5`) Coroutine, Combinator & Native I/O Gaps
- **Union-overlapped child frames (`lower-coro.lt:820-844, 2216-2231`):** Now that `Stage O4` delivers `record #overlap`, pack sequential `.await`/`.yieldAll` child frames into an `#overlap` union (`max(sizeof(Child_i))` instead of `sum`) and shrink `$state` from 8-byte `Int` to 4-byte `UInt32`.
- **`[no-suspend]` elision & validator (`opt.lt`, `validate.lt`):** Strip state-machine scaffolding on proven `[no-suspend]` specialized functions, and enforce `RecoverBlock`-never-crosses-yield & zero-residual-`yield` invariants in `validate.lt`.
- **Combinators & Flow ergonomics (`lib/core/task.lt`, `lib/core/flow.lt`):** Add overloaded `join` (2/3/4/list), union-returning `race(a: Task<A>, b: Task<B>): Task<A | B>`, `timeout(task, duration)`, `sleep(duration)`, `yieldNow()`, `BoxedTask<R>`, and `ColdFlow<T>` chainable `.map`/`.filter`/`.flatMap`/`.buffer(n)`/`.zip`/`.merge` + `Flow.of(...)`.
- **Native C11 async driver & DX:** Add C11 non-blocking `poll`/`kqueue`/`epoll` host driver + `runSync(task)`, display `[no-suspend]` and frame byte size in `lsp.lt` hover, and add runnable FSM/coroutine/concurrency examples under `language/examples/`.

### Step O7.5 — Close `Plan 4` CLI & Config Polish
- Remove `project.findRepoRoot()` fallback from `tools/src/compile-c.lts:98-109` (matching pure `lite-compile-wasm`/`lite-compile-lvm`).
- Add project-aware `lite-docgen` (using `liteProject.discoverContext`), implement `ser.Serializable`/`ser.Deserializable` directly on `WorkspaceConfig`/`ProjectConfig` in `lib/lite/manifest.lt`, and add optional remote release-fetch to `lite toolchain install` / `lite self update`.

### Gate O7
- WASI binaries run standalone in `node --experimental-wasi`; `c-wasm-abi.test.lts` passes `.wasm`+`.js`+`.d.ts`+`.wit` round-trips; incremental disk cache + LSP latency benchmarks verify early cutoff; Mode 1 generic `.lmir` & Mode 2 native `.a`/`.dylib` library tests pass; Plan 7 union-frame size reduction & native `runSync`/`poll` tests pass.

---

## Stage O8 — Owner-Gated Horizons & Permanent Deferral Registry

Ensure no design idea or future backend is ever silently dropped again.

### Step O8.1 — `#comptime` Shorthand Decision *(Owner Decision #4)*
- Either design & implement `#comptime` shorthand (with focused tests & docs) or record an explicit decision in `docs/decisions-and-open-questions.md` keeping `comptime { ... }` as the single form.

### Step O8.2 — Downstream Native IR Backends & `wasm64` *(Owner Decision #5)*
- Based on owner priority, scope dedicated follow-up plans (or record deliberate non-goals) for `--target wasm64` (`memory64`), LLVM IR (`.ll`), QBE (`.ssa`), and Cranelift (`.clif`) pluggable LMIR backends, plus fast Dragonbox/Ryu `lt_f64_to_str` optimization if float-formatting benchmarks warrant it.

### Step O8.3 — Permanent Deferred-Horizons Registry
- Publish a living section in [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md) and [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md) tracking **every** explicitly owner-approved deferred item so retiring any plan doc in the future can never silently lose scope:
  - **Approved Deferred Track 1 (`Plan 6 V2+`):** `Module` / `Module<Contract>` as `<...>` comptime parameters, module contracts, `comptime if` returning modules, generative `distinct` module instances.
  - **Approved Deferred Track 2 (`Plan 7 C6–C7`):** Declarative `machine { ... }` sugar + diagram/codegen (`C6`); multi-core `ThreadPoolExecutor` / `Sendable` / `Arc` / `RwLock` / scoped `splitAt` parallelism (`C7`); `gen fn` / `task fn` sugar.
  - **Approved Deferred Track 3 (Interfaces, Extensions & Type-System Horizons):** Bare interface parameters/locals (`f(x: Stage)`), interface-level operations, and adaptive dispatch (concrete specialization / tagged closed-union / borrowed `dyn`); closed-union owner member extensions (`Either.op`, `(A | B).op`); per-`impl` compile-time facts & conformance guarantees; explicit imported extensions (`using`).
  - **Approved Deferred Track 4 (Compiler Optimizer & Tooling Horizons):** Optional post-LiteMIR in-house SSA optimizer (cost-based inlining, `-Os` code factoring/outlining, aggressive LICM/bounds-check hoisting, GVN — currently delegated to `cc -O3`/`-Os` and `wasm-opt`); remaining pass-owned receiver refactoring (`LmirBuilder` in `lower*.lt` and free-function state threading in `emit-c.lt`/`emit-wasm.lt`, `Plan 2 Step 0.6.2`); supplementary-character diagnostic column alignment (code-point vs. UTF-16 offset edge case in compiler/LSP diagnostics).
  - **Approved Deferred Track 5 (Language & Pure-Lite Stdlib Horizons):** Flat panic capture `({ ... })?` (`LP-0009`), transitive `context(...)` overrides across third-party wrappers, general record field-by-field/spread partial initialization ([`docs/record-initialization.md`](lite://repo/docs/record-initialization.md)), `UNKNOWN` zero-state across value-enums/type-enums/unions ([`docs/union-zero.md`](lite://repo/docs/union-zero.md)), future `lib/lite/` internal DTO encapsulation refactor, and fixed-point decimal numerics (target hardware support is niche, so scope later only as a portable pure-Lite fixed-point arithmetic library if needed).
  - **Approved Deferred Track 6 (DX, Tooling & Sandboxing — Added 2026-12-05):** VS Code Run & Debug (`lite debug --dap` over `lib/lite/vm/debugger.lt` + `editors/vscode` stepping/breakpoints/locals/call-stack/memory view), `docgen --include-private` + public docs website **Show/Hide Private API** toggle button, generic reusable abstract cache module extracted from `lib/lite/compiler/cache.lt` (shared across compiler, LSP, docgen, formatter, site builder), and sandboxed `eval(...)` capability allowlist + explicit bindings API.

---

## Milestone Summary

| Stage | Steps | Primary Deliverable | Verification Gate |
|---|---|---|---|
| **Stage O0** | `O0.1–O0.4` | Retire `"ts"` remnants, fix 92 dead tests & 421 imports, fix 14 SIMD stubs, finish Plans 8/9 & `docgen.lt` | **Gate O0:** 0 skipped tests, 0 relative imports, 18/18 SIMD parity on C11/WASM/LVM |
| **Stage O1** | `O1.1–O1.4` | Generic/multi-segment type-owned decls, `T.Item` projections, general `alias`, borrowed slices, narrowed-union `match` | **Gate O1:** All 5 `type-owned-*`, `borrowed-slice`, `phase18`, and union suites green on 3 backends |
| **Stage O2** | `O2.1–O2.4` | Default-private record fields (`pub` opt-in), same-module factory rule, 315-record migration, seed promotion | **Gate O2:** Full cross-module privacy rejection & positive suite + 3-gen bootstrap fixed point |
| **Stage O3** | `O3.1–O3.6` | Generic/inline/interface/first-class `property`, zero-overhead `opt.lt` getter+setter inliner, stdlib migration, `docs/properties.md` | **Gate O3:** `0` residual `.get`/`.set` calls in `--dump-lmir`, `<= 1%` perf delta, docs & verifications green |
| **Stage O4** | `O4.1–O4.4` | `record #overlap` + inline sub-records on C11/WASM/LVM + real linear-memory `RawPtr`/`Mem*` in LiteVM | **Gate O4:** Bit-for-bit `#overlap` & `RawPtr` parity across C11, Direct `.wasm`, and LiteVM + seed promotion |
| **Stage O5** | `O5.1–O5.5` | Dual-mode runtime (default hosted native `libc`/`libm` + `--freestanding` / `-DLITE_FREESTANDING`), pure-Lite allocator, 16B SSO `String`, `Slice`/`List`/`Map`/`Set`/`Rc`/`SoA` | **Gate O5:** 4-way parity (Hosted C11 / `-ffreestanding` C11 / WASM / LVM), zero baked containers, benchmark parity + seed promotion |
| **Stage O6** | `O6.1–O6.4` | Interactive `lite repl`, sandboxed runtime `eval(...)`, `Record` `comptime`, CLI & Playground debugger + stage timings | **Gate O6:** Automated REPL, `eval`, CLI debugger, and headless Playground debugger tests green |
| **Stage O7** | `O7.1–O7.5` | Revived WASM ABI + `wasm-bindgen` + `cabi_realloc`, true `wasi_snapshot_preview1`, disk cache + LSP sync, precompiled libs, `Plan 7` union frames & C11 `poll` | **Gate O7:** Standalone WASI execution, ABI round-trips, incremental LSP, Mode 1/2 libs, union coro frames green |
| **Stage O8** | `O8.1–O8.3` | Owner-gated decisions (`#comptime`, `.ll`/`.ssa`/`.clif`/`wasm64`) & permanent deferred-horizons registry | **Gate O8:** Zero untracked or silently orphaned items anywhere in repo history |
