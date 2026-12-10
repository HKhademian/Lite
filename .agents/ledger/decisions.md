# Cross-Wave Decisions & Governance Ledger

Durable coordination rulings, Topic 031/032/036/040 governance alignment, Deviation Ticket outcomes, and active cross-wave watchpoints.

## Locked Governance Rules

1. **Single Linear `main` Write Lock & Atomic Commits (Topic 019 / `.agents/rules/atomic-commits.md`):**
   - Exactly one writer holds the exclusive `main` write lock at a time.
   - Commits stay atomic locally per verified step; publish linearly to `github/main` once per completed wave after final gates and `./bin/lite bootstrap promote` succeed (no intermediate mid-wave pushes; no pre-promote pushes when compiler/stdlib depend on new features).
   - Never amend others' commits, force-push, or rewrite published history.
2. **Pull-Based Coordination Operating Model (Topic 032 — Implemented & Aligned, 2026-12-09):**
   - Owner-approved team upgrade adds **Ledger**, **DX Curator**, **QA Auditor**, and **Telemetry** alongside Discussion, Planner, Verifications, Manager, and Workers 001–003.
   - `.agents/ledger/` is the single-writer pull cache (tracked permanent memory + gitignored `.agents/ledger/live/` runtime state).
   - Routine updates go solely to Ledger; zero routine broadcast storms; push messages only when action, lock handoff, or conflict resolution is required.
3. **Owner-Authorized Two-Tier Gate Policy (2026-12-09):**
   - **Tier A (Autonomous Team Clearance — `Planner + Verifications [+ QA/Telemetry/DX] → Manager`):** Pure engineering, bugfixes, memory-safety/ASan/UBSan fixes, perf regressions, internal hygiene, non-breaking DX polish, and blueprints strictly implementing an already Owner-locked spec with **`+0` unplanned public surface** auto-release to Manager upon Verifications clearance.
   - **Tier B (Sacred Owner Gate):** All language design, public types, `$preload.lt` exports, keywords, syntax, pragmas/attributes, `IntrinsicId` additions, semantic forks (e.g., `Topic 036`), and any Deviation Ticket touching public surface or philosophy ALWAYS require explicit Owner ruling.
   - Every new or amended execution blueprint carries a mandatory Public Surface Diff ledger.
4. **Planner Operating Mandate (Direct Owner Directive, 2026-12-09):**
   - **Proactive Cooperative Planning:** Planner actively pulls findings, bugs, regressions, and open design questions from teammates (QA Auditor, Telemetry, DX Curator, Verifications) and Manager during operations, cooperatively triaging and drafting plans/amendments rather than waiting passively for handoffs.
   - **Independent Topic Initiation:** Planner may independently propose and register new Discussion topics whenever audits or execution uncover unresolved language/architecture/semantics questions.
5. **Standing Naming Principle — No Asymmetric Umbrella Naming (2026-12-09):**
   - Never give a bare category name to one sibling among multiple kinds (e.g., `SliceView`/`SliceMut`, `SyncBufReader`/`AsyncBufReader`, `SyncMutex`/`AsyncMutex`, `RefView`/`RefMut`, `DerefView`/`DerefMut`). Enforced in Verifications' standing Section 0 anti-drift checklist.
6. **Docs Discussions Ownership:**
   - `docs/discussions/*` is owned by Discussion / Owner spec workflow; Ledger never edits `docs/discussions/*`.

## Locked Cross-Wave Spec Rulings

### Topic 031 — Public Surface Anti-Drift Guardrails & Baseline Type Amnesty (Locked `de23f050` + `f8302799`, Landed in Wave 16.6 @ `c2930c0a`)
1. **Baseline Amnesty Dispositions (Owner Ruled 2026-12-09 — Landed `c2930c0a`):** `Any` **HARD PURGE**; `Unknown`/undefined type names **HARD FIX** (`unknown type '<name>'` + `TY_ERROR`); `pub Never` **FORMALLY RATIFIED** (4-rule contract in `docs/never-and-unreachable-flow.md` via `KEY_TYPE_NEVER` / `#intrinsic(.Type.Never)` + `$preload.lt`); ghost hardcoded names (`CompilerInt`/`CompilerBool`/`UInt*`/`RawString`/hardcoded `"Never"` & `"Type"`) **HARD PURGE** (Layer-0 `Raw*` strictly gated to explicit `import "lite/intrinsic/..."`). See `.agents/ledger/surface-ledger.md`.
2. **Executable CI Public Surface Snapshot (Section 17a–d in `zero-magic-audit.test.lts`, Landed `c2930c0a`):** Deterministic snapshot of `$preload.lt` (`21` `pub default` / `185` transitive), `parser.lt` (`22` reserved + `31` contextual keywords), and `attrs.lt` (`29`), plus exact `IntrinsicId` ratchet (`251` leaf / `260` 100%-documented `pub IntrinsicId.*` entries) and ghost-name guard.
3. **Mid-Wave 5-Line Scope-Deviation Ticket Rule:** Permanently locked across all waves (Planner + Verifications; Owner for surface/philosophy).
4. **QA Auditor Soundness Scans Resolved in Wave 16.6 (`c2930c0a`) & Queued for Wave 17A:** Wave 16.6 resolved all **12 Tier-1 immediate live P0s** (`P0-A01`, `P0-A03`–`P0-A07`, `P0-B01`, `P0-B02`, `P0-B06`, `P0-B08`, `P0-C01`, `P0-C02`), all **7 Wave 16.5 QA findings** (`P0-W165-1..6`, `P1-W165-1`), DX Curator's 4-file `/gym/` stale `=` hint fix, and `INC-20261210-01` (`bbebf8a9` pre-promote & `29e7b6ea` site-build CI fix). Remaining 46/46 Topic 031 scan items (`21` P0 + `18` P1 + `7` P2) remain slotted into cleared **Wave 17A**.

### Topic 036 — Soundness Semantics, Casts, Aliasing, FFI & Variance (All 8 Rulings Locked 2026-12-09, Cleared as Wave 17A)
- `#1` (`P0-C03`): `cast<Int/UInt>(f)` traps by default across all 3 backends + `saturatingTruncate` / `checkedTruncate` / `uncheckedTruncate` + WASM `UInt64.MAX -> Float` fix.
- `#2` (`P0-C04`): Compile-time exclusivity error on `f(s, mut s)`.
- `#3` (`P0-A02`): Strict default-deny `Capability.ExternFfi` on deps.
- `#4` (`P0-A08`): Universal structural variance + universal `mut`/`var` slot invariance + strict concrete numeric widths/signs + `Result<T, E>` checks both `T` and `E`.
- `#5` (`P0-A13`): Model `Y.E2` — zero hidden `$Env_box_`, implicit `var`/`mut` captures auto-`#NoEscape`, `fn` params default `#NoEscape`, `#Escaping` opt-in, general `#NoEscape` on closures & view records/aliases, 16B `#NoEscape` / 32B `#Escaping` SBO + refcounted `Drop` spill > 16B.
- `#6` (`P0-A11`): All `match` exhaustive (incl. `Unit` stmt + LSP quick-fix); flow-sensitive sub-region invalidation for local `var` (0 hidden copies); warning + `Never` on concrete disjoint `is`; uniform binding-free `is Type`.
- `#7` (`P0-A08`): General `#AutoWrap` attribute (whole-enum or per-variant, Law 0 ambiguity error, single-step non-transitive) replacing hardcoded `Result`/`Option` lifting.
- `#8` (`P0-A12`): Delete `isRootWritable` slice bypass; retire bare `Slice<T>` → symmetric `#NoEscape` `SliceView<T>` (`[T]`) vs. `SliceMut<T>` (`[mut T]` defaulting to `alias mut SliceMut<T>`, plus `SliceMut<T>.asView`), universal mutability law, contract-only access-qualified transparent `alias mut`.
- **Owner Tier-B Wave 17A Ratification:** Strict `Topic 015` PascalCase `#NoEscape`, `#Escaping`, `#AutoWrap` (`0` lowercase aliases), net `+4` `IntrinsicId`s (`+5` `Attr.{NoEscape,Escaping,AutoWrap}`, `Sugar.{SliceViewType,SliceMutType}`; `-1` `Sugar.SliceType`), `SliceMut<T>.asView(self: Self): SliceView<T>`, `+0` new target marker interfaces.

### Topic 040 — Symmetric Family Naming Audit (Groups A–D 100% Locked 2026-12-09)
- **Group B (Landed in Wave 16 @ `e30bdd73` / `874c496b`):** `BufReader`/`BufWriter` → `SyncBufReader`/`SyncBufWriter`, `core/stream` `writeValue`/`writeValues`/`writeLine` → `writeValueSync`/`writeValuesSync`/`writeLineSync`, retired bare `core/reader.readAllBytes`, `core/writer.writeAll`, `core/writer.writeText`.
- **Group A (`Topic 029`, Waves `19A–19C`):** `ArcWeak`/`RcWeak`, `SyncOnce`/`AsyncOnce`/`SyncLazy`, `AsyncEvent`/`AsyncNotify`, `SyncMutex`..`SyncBarrier` + `withLockSync`/`withLockAsync`, `ArcSyncMutex<T>`/`ArcSyncRwLock<T>` (Owner approved), `ParallelPool` `*Sync`/`*Async`, PascalCase `#NoSuspend`/`#Local`/`#Shared`, `WorkerEntry` attr for `#worker("name")` (Owner approved).
- **Groups C & D (Cleared as Wave 17C):** `RangeExclusive`/`RangeInclusive`/`RangeFrom`/`RangeToExclusive`/`RangeToInclusive`/`RangeFull` + Owner-approved `C1` companion literals (`RangeExclusiveLiteral`/`RangeInclusiveLiteral`/`RangeToExclusiveLiteral` + `FromRange*Literal`), `rawDataPtrView`/`Mut`, `arrayDataPtrView`/`Mut`, `IndexGetView`/`IndexGetMut`, `SignedInt8x16`..`SignedInt64x2`, `trapping*`/`checkedFma`/`uncheckedFma`, `ByteArena`/`ByteSpan`/`TypedSpan`, `HandlePool<T>`, retire `ColdFlow<T>` (in `19A`), `Lru*`, bare `String.replace`, `RawComparable`/`RawIterator` re-exports; `Div`/`Rem` aliased to canonical `TruncDiv`/`TruncRem`.

### Additional Locked Specs (2026-12-09)
- **Topic 038 (First Rule of Thermo-Lite-Dynamics Magic Purge — 100% Locked):** All 16 Tier-1 items (`M-01..M-16`) + 26 Tier-2 mechanical cleanups approved; blueprints `Wave 17D` (`+12` `IntrinsicId`s) & `Wave 17E` (`+3` `IntrinsicId`s) final pre-ratchet cleared.
- **Topic 039 (`#inline(...)` Mechanism Review — 100% Locked, Cleared as Wave 17G):** `+0` `IntrinsicId`s, `0` LMIR wire bumps; hard wall between optimizer hints (`.Hint`/`.Always`/`.Never`) and guaranteed semantic `#inline(.Required)` across `#NoEscape` HOF callbacks + `.lmir` body retention; `#Once` deferred to Topic 047.
- **Topic 013 (Active Attributes — 100% Locked):** `AttributeValidate<Target>` (`Wave 17F`, `+2`), `AttributeAlter<Function>` (`Wave 20A`, `+2`, `apply: comptime fn<F: Type<Function>>(self: Self, g: F): F`), `AttributeExpand<Target>` (`Wave 20B`, `+4`, `3A-Additive`); `S1` strict attachment; `4A` zero hidden runtime module-load side effects.
- **Topics 021 & 022 (`comptime fn` Functors & Comptime Decl Generation — 100% Locked):** Unified 4-piece `comptime` taxonomy (`21A–21E`), 2-rule scope-mode stack (`22A`), `pub (expr) := ...` & `r.(expr)` (`22B`), strict compile-time-only `Module` invariant (local `module { ... }` decls inside `fn` allowed with zero runtime-local access), Owner-locked **`Option B`** reflection (`FieldOf`/`FieldType` + `VariantOf`/`VariantType`, `Wave 20B` ratchet `+4`); all blueprints `20A`/`20B` final pre-ratchet cleared.
- **Topic 037 (Explicit Write-Only `out` Parameters — Locked `Option 3: No out Keyword`, 2026-12-10):** `+0` `IntrinsicId`s, `0` LMIR bumps, `+0` keywords. Retain the 3 existing parameter modes (default read-only, `mut T` field/data edit, `var T` ref-like whole-value write/replacement); large/multi-output/fallible construction uses `fn(): T` / `(A, B)` / `T ! Err` with guaranteed in-place return (`sret`/NRVO); uninitialized buffers/partial fills/arenas use pure-Lite `#NoEscape` stdlib `Uninit<T>`/`SliceUninit<T>`; C FFI uses `PtrMut<T>`; preserves `= ?` definite-init and `var T`.

## Deviation Ticket Outcomes

*(None closed yet — future ratified Deviation Tickets will be logged chronologically here.)*

## Active Watchpoints

- **Direct `.wasm` 3-Gen Bootstrap Latency & Tier-A Blanket-Impl OOM Recovery:**
  - Wave 16 (`874c496b`) spiked to `252.05s` Direct `.wasm` 3-gen (`111.35s` C11) and hit 32-bit WASM OOM on `--timings-only`; Telemetry empirically traced it to 3 unmemoized blanket-impl BFS loops (`check.lt:2424`, `check.lt:18496`, `lower.lt:2762`, `lower-types.lt:1372,3812`) rather than `core/file` I/O.
  - **Tier-A Blanket-Impl OOM Fix Landed in Wave 16.5 (`4cb4b4ec`):** Slashed Direct `.wasm` 3-gen **`-46.2%`** (`252.05s → 135.99s` promote / `135.52s` verify, `-116.53s` / `0` WASM32 OOM!) and C11 3-gen `111.35s → 101.80s` promote / `92.43s` verify.
  - **Remaining `--timings-only` Direct `.wasm` OOM (`65.04s` @ `4cb4b4ec`):** `driver.lt:517` (`runTimingsOnly`) runs `checkProject` before `check.setTargetProfile(prof)`, causing `lowerProject` (`lower.lt:7971`) to re-run `checkProject` a second full time (1-line fix: `check.setTargetProfile` before `driver.lt:517` + Wave 16.75 `26B.2` single-encode `runBodyIcf`).
  - **Remaining Hard Recovery Gate (`Wave 16.75`, `Topic 026 Track 2` amended with Telemetry ICF Latency Recovery):** Fixes `WasmEmitter.runBodyIcf` (`lib/lite/compiler/emit-wasm.lt:5870-5995`) via single-encode + 13-site `WasmFnReloc` minimal-LEB128 splice + `OptConfig.icf` gating + `opt.lt` cleanup; blocking ceilings `-Odev` `.wasm <= 48.0s`, `-Oz` `.wasm <= 58.0s`, `-Oz` C11 `<= 75.0s`.
- **`lsp.test.lts` Warm Incremental Diagnostics Watchpoint (Post-Wave-16.5):** Measured `29–30ms` vs `<20ms` target (non-blocking; tracked for future LSP/perf tuning).
- **`bootstrap/compiler.c` & `compiler.wasm` Size Headroom:** Wave 16.6 (`c2930c0a`) establishes the canonical pre-Track-2 baseline at `95,771` LOC, `compiler.c = 12,995,796 B` (`268,456` lines), and `compiler.wasm = 2,913,170 B` (`30.42 B/LOC`, `2,771` fns, `92.69s` C11 / `151.39s` WASM 3-gen) ahead of Wave 16.75 Track 2 (blocking ceilings: `compiler.c <= 8.50 MB`, `compiler.wasm <= 2.30 MB` & `<= 24.5 B/LOC`; Wave 17B tightens to `<= 7.50 MB` C / `<= 2.10 MB` WASM).
- **CI Test Speed & Build Incidents (`INC-20261209-02`, `INC-20261210-01`):** `site/build.test.ts` (`~410s` in CI) triaged & split into Wave 16.75 `Stage 26B.1` (`-Odev` smoke-loop + showcase dedup) and Wave 18 `Stage 18.3`/`18.6` (bounded `worker_threads` pool + `<= 90s` CI gate). `INC-20261209-01` (`docs/never-and-unreachable-flow.md:3` link) resolved in Wave 16.5; `INC-20261210-01` (`bbebf8a9` pre-promote & `29e7b6ea` `/site/build.ts` CI failure) fixed & pushed in Wave 16.6 (`c2930c0a`).
- **Cleared Linear Runway:** `16.75 (026 Track 2 + ICF + INC-02 P1, Worker 002 next) → 17A (036 + 46/46 QA) → 17B (024 Smell/Shrinkage + 025 P5) → 17C (040 Groups C+D + C1) → [17G (039 #inline, Tier-A Cleared, pull-forward-eligible)] → 18 (Plan 17 + 025 P1–4 + INC-02 P2)`. All remaining locked specs (`17D/17E/17F` `+17`, `19A–19C` `+24`, `20A/20B` `+6`) are final pre-ratchet cleared awaiting Owner's 1-line `IntrinsicId` ratchet nod.
- **Queued Stubs (Unscheduled):** Topics `005`, `033`, `034`, `035`, `041`, `042`, `043`, `044`, `045`, `046`, `047`.
