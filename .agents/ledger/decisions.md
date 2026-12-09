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

### Topic 031 — Public Surface Anti-Drift Guardrails & Baseline Type Amnesty (Locked `de23f050` + `f8302799`, Cleared as Wave 16.6)
1. **Baseline Amnesty Dispositions (Owner Ruled 2026-12-09):** `Any` **HARD PURGE**; `Unknown`/undefined type names **HARD FIX** (`unknown type '<name>'` + `TY_ERROR`); `pub Never` **FORMALLY RATIFIED** (4-rule contract in `docs/never-and-unreachable-flow.md` via `#intrinsic(.Type.Never)` + `$preload.lt`); ghost hardcoded names (`CompilerInt`/`CompilerBool`/`UInt*`/`RawString`) **HARD PURGE** (Layer-0 `Raw*` strictly gated to explicit `import "lite/intrinsic/..."`). See `.agents/ledger/surface-ledger.md`.
2. **Executable CI Public Surface Snapshot:** Deterministic snapshot of `$preload.lt`, `parser.lt` keywords, and `attrs.lt`, plus exact `IntrinsicId` ratchet counter and ghost-name guard.
3. **Mid-Wave 5-Line Scope-Deviation Ticket Rule:** Permanently locked across all waves (Planner + Verifications; Owner for surface/philosophy).
4. **QA Auditor Full Compiler Soundness Scan (`de23f050`):** 31 P0 (22 live-verified), 18 P1, 7 P2; 12 immediate live P0s folded into Wave 16.6, remaining 46/46 items slotted into Wave 17A.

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
- **Group A (`Topic 029`, Waves `19A–19C`):** `ArcWeak`/`RcWeak`, `SyncOnce`/`AsyncOnce`/`SyncLazy`, `AsyncEvent`/`AsyncNotify`, `SyncMutex`..`SyncBarrier` + `withLockSync`/`withLockAsync`, `ParallelPool` `*Sync`/`*Async`, PascalCase `#NoSuspend`/`#Local`/`#Shared`.
- **Groups C & D (Cleared as Wave 17C):** `RangeExclusive`/`RangeInclusive`/`RangeFrom`/`RangeToExclusive`/`RangeToInclusive`/`RangeFull`, `rawDataPtrView`/`Mut`, `arrayDataPtrView`/`Mut`, `IndexGetView`/`IndexGetMut`, `SignedInt8x16`..`SignedInt64x2`, `trapping*`/`checkedFma`/`uncheckedFma`, `ByteArena`/`ByteSpan`/`TypedSpan`, `HandlePool<T>`, retire `ColdFlow<T>` (in `19A`), `Lru*`, bare `String.replace`, `RawComparable`/`RawIterator` re-exports; `Div`/`Rem` aliased to canonical `TruncDiv`/`TruncRem`.

## Deviation Ticket Outcomes

*(None closed yet — future ratified Deviation Tickets will be logged chronologically here.)*

## Active Watchpoints

- **Direct `.wasm` 3-Gen Bootstrap Latency Regression (`36.90s → 66.30s → 72.51s → 84.68s → 252.05s` @ Wave 16 `874c496b`):**
  - Wave 16 jumped `+167.37s` (`2.98×`) on Direct `.wasm` 3-gen (`84.68s → 252.05s`) and `+26.89s` on C11 3-gen (`84.46s → 111.35s`) as LOC grew `+1,841` (`90,279 → 92,120`).
  - **Root cause (`lib/lite/compiler/emit-wasm.lt:5870-5995`, `WasmEmitter.runBodyIcf`):** Layer-2 WASM-body ICF iterates up to 5 rounds and re-encodes every function body from scratch (`ctx.encodeFnBody`) per round.
  - **Hard Recovery Gate (`Wave 16.75`, `Topic 026 Track 2` amended with Telemetry ICF Latency Recovery):** Single-encode + 13-site `WasmFnReloc` minimal-LEB128 splice + `OptConfig.icf` gating + `opt.lt` cleanup; blocking ceilings `-Odev` `.wasm <= 48.0s`, `-Oz` `.wasm <= 58.0s`, `-Oz` C11 `<= 75.0s`.
- **`bootstrap/compiler.c` & `compiler.wasm` Size Headroom:** Wave 16 crossed `12.00 MB` decimal on `compiler.c` (`12,483,134 B`) and `2.80 MB` decimal on `compiler.wasm` (`2,800,767 B`, `30.40 B/LOC`) as projected prior to Wave 16.5 Hard Purge and Wave 16.75 Track 2 (blocking ceilings: `compiler.c <= 8.50 MB`, `compiler.wasm <= 2.30 MB` & `<= 24.5 B/LOC`; Wave 17B tightens to `<= 7.50 MB` C / `<= 2.10 MB` WASM).
- **Wave 16 Post-Wave Audits:** Manager final diff audit PASS @ `874c496b`, Verifications **VERIFIED & APPROVED (Zero Drift / Zero Hold)**, DX Curator **PASS (0 blocking)**; Telemetry audit in-flight. Non-blocking watchpoints: `lib/core/io.lt:7` `ioUngotByte` + `MemoryFileSystem` (`core/internal/file-mem.lt`) tracked for Wave 19A, plus 1 pre-existing CI doc-link fix at `docs/never-and-unreachable-flow.md:3` (relative `./discussions/...` → `lite://repo/docs/discussions/...`).
- **Cleared Linear Runway:** `16.5 (020+002) → 16.6 (031 + 12 P0s) → 16.75 (026 Track 2 + ICF) → 17A (036 + 46/46 QA) → 17B (024 Smell/Shrinkage + 025 P5) → 17C (040 Groups C+D) → 18 (Plan 17 + 025 P1–4)`. Post-18 `Waves 19A/19B/19C` (`Topic 029+027+040A`) are peer-checked pending 1-shot Owner Tier-B ratchet confirmation.
- **Queued Stubs (Unscheduled):** Topics `005`, `033`, `034`, `035`, `037`, `038`, `039`, `041`, `042`, `043`.
