# Public Surface Ledger

Tracks ratified public-surface changes per completed wave alongside baseline amnesty items from Verifications' inaugural built-in/preloaded type surface audit (pairs with `docs/discussions/031-public-surface-anti-drift-and-type-amnesty.md`).

## Baseline Audit Findings — Owner Amnesty Dispositions (Topic 031 @ `de23f050`, Landed in Wave 16.6 @ `c2930c0a`)

| # | Surface Item | Finding | Code References | Owner Disposition (2026-12-09) |
|---|---|---|---|---|
| 1 | `Any` | Unauthorized compiler-hardcoded escape hatch | `check.lt:11166,2514`, `lower-types.lt:839` | **HARD PURGE** (zero unsound escape hatch; neither `Any` nor `Unknown` in `$preload.lt`) |
| 2 | `Unknown` | Silent unresolved-type fallback leak | `check.lt:11246,2513`, `lsp.lt:1596` | **HARD FIX** (`resolveAstNamedType` emits `unknown type '<name>'` + `TY_ERROR`) |
| 3 | `pub Never` | Premature export via `lib/$preload.lt` vs. `docs/never-and-unreachable-flow.md` | `lib/$preload.lt` | **FORMALLY RATIFIED** (minimal 4-rule contract via `#intrinsic(.Type.Never)` + `$preload.lt`; remove hardcoded `"Never"` branch) |
| 4 | Ghost hardcoded names | Bypass `$preload.lt`: `CompilerInt`/`CompilerBool`, `RawString`, `UInt`/`UInt8..64`, `Type` → `TY_ANY` | `check.lt:11166` | **HARD PURGE** (purge `CompilerInt`/`CompilerBool`/`UInt*`; gate Layer-0 `Raw*` strictly to `import "lite/intrinsic/..."`; bare `Type` fixed in Wave 15) |

---

## Ratified Per-Wave Public Surface Diffs

### Wave 14.5 — Topic 026 Track 1 (`172434de`, Verifications APPROVED)
- **Added:**
  - `InlineMode.Required`
  - `Inline.Required`
- **Retired / Purged:** None.

### Wave 15 — Unified 11D + 014 + 015 + bodyless `impl T as I;` (`0f5ff79e`, Verifications APPROVED)
- **Added:**
  - `Type<T>` 0-byte singleton & 10 `Type<T>.*` static reflection members
  - `EnumValue<E>` and `Type<E>.from` in Layer-1 `lib/type/meta.lt`
  - `PanicSugar` default
  - `#Packed`, `#Overlap`, `#Sealed`, `#NoNiche`, `#Pure` via `impl Type<Attr> as Attribute<...>`
  - `Coro.rawResume`, `Coro.resume`
  - `Option.unwrap`
  - `ToError` impls
  - `.MIN` / `.MAX` numeric bounds
- **Retired / Purged:**
  - Instance `Tuple.length`
  - `TyKind.{Option,Fallible}` and `LmirTypeKind.{Option,Fallible}`
  - `isStdTypeOrInternalPath`, `isBareTypeAttrExpr`, `hasAttrSpanName`
  - 34 `Meta` switches

### Wave 15.5 — Topic 023 Amendment #2 (`33247af5`, Manager & Verifications APPROVED — Zero Drift / Zero Hold)
- **Added:**
  - `FlowSugar<Y, R>` default
  - `AwaitOutput<T>`, `AwaitCarrier<T>`
  - `Syncable<R>` alias
  - `lib/type/syncable.lt` (`Tuple`, `[Task<T>; N]`, `List<Task<T>>`)
  - Contextual `async` / `sync` / `gen` / `flow`
- **Retired / Purged / Encapsulated:**
  - Retired `pub runSync` and `task { ... }`
  - `syncParkWait` strictly private

### Wave 16 — Topic 018 Standard Abstract IO + Topic 040 Group B (`874c496b`, Manager & Verifications APPROVED — Zero Drift / Zero Hold)
- **Added:**
  - `lib/core/stream.lt`: `IoErrorKind`, `ioErrorCode`/`ioErrorKindFromCode`/`ioErrorKindMessage`/`ioError`/`ioErrorKindOf`, `SeekFrom`, `Seeker`, `SyncReader`/`SyncWriter`/`SyncFlusher`/`SyncBufferedReader`/`SyncReadWriter`, `AsyncReader`/`AsyncWriter`/`AsyncFlusher`/`AsyncBufferedReader`/`AsyncReadWriter`, `BlockingReader`/`BlockingWriter`, `writeAllSync`/`writeAllAsync`, `writeTextSync`/`writeTextAsync`, `readAllSync`/`readAllAsync`, `readAllTextSync`/`readAllTextAsync`, `copySync`/`copyAsync`, `writeValueSync`/`writeValuesSync`/`writeLineSync`, `readTokenSync`, `readParsedSync`
  - `lib/core/buf.lt`: `SyncBufReader<R>`, `AsyncBufReader<R>`, `SyncBufWriter<W>`, `AsyncBufWriter<W>` (Topic 040 Group B symmetric naming)
  - `lib/core/stdio.lt`: `Stdin`, `Stdout`, `Stderr`, `stdin()`/`stdout()`/`stderr()` implementing sync & async stream interfaces
  - `lib/core/file.lt`: `FileSystem` interface, `HostFileSystem`/`hostFs()`, `MemoryFileSystem`, lexical `context(defaultFs: mut FileSystem)` top-level file ops (`kind`, `kindOf`, `stat`, `openRead`/`openWrite`/`openAppend`, `readBytes`/`readText`, `writeBytes`/`writeText`/`appendText`, `listDir`, `makeDir`, `remove`, `copy`, `symlink`, `realPath`, `makeTempDir`)
  - `lib/core/net.lt`: `Net` interface, `HostNet`/`hostNet()`, `LoopbackNet`, `TcpStream`, `TcpListener` (`localPort`, `acceptSync`, `acceptAsync`), `UdpSocket`
  - `lib/core/internal/host-io/*`: 5-target comptime `Module<HostIoBackend>` (`posix`, `win32`, `wasi`, `browser`, `freestanding`) over stateless reentrant `sys_*` host primitives; pure-Lite `core/io` (0 Host-backed)
  - Compiler & runtime: blanket interface-to-interface impls, pointer-backed `mut` interface borrows, `[no-suspend]` inline await/sync, adaptive `DynCoro`, async `mut` borrows, variadic interface boxing, self-hosted lexical `context` wiring & `$context.lt` discovery, canonical `name = mut expr` context overrides
- **Renamed / Retired / Purged (Topic 018 + Topic 040 Group B @ `e30bdd73`):**
  - Retired legacy stateful `lite_host` `fs_*`/`io_*` shims & tightened `ExternFfi`
  - `BufReader<R>` → `SyncBufReader<R>`, `BufWriter<W>` → `SyncBufWriter<W>` (retired bare `BufReader`/`BufWriter`)
  - `core/stream`: `writeValue`/`writeValues`/`writeLine` → `writeValueSync`/`writeValuesSync`/`writeLineSync`
  - Retired redundant bare wrappers `core/reader.readAllBytes`, `core/writer.writeAll`, `core/writer.writeText`

### Wave 16.5 — Topic 020 + Topic 002 Hard Purge (`4cb4b4ec`, Manager & Verifications APPROVED — Zero Drift / Zero Watchpoints)
- **Built-In / Preloaded / Stdlib Surface Delta:** **`+0`** built-in types, keywords, pragmas/attributes, `$preload.lt` exports, or stdlib APIs.
- **Language / Syntax Surface Ratified & Landed (Topic 020 + Topic 002):**
  - Unified `alias` / `as` destructuring & place aliasing (Q1–Q5)
  - Headless + nominal `RecordPat` destructuring across bindings, `match`, and `if` patterns
  - Unified `DestrEntryNode` and `RecordPat` across compiler, formatter, linter, docgen, LSP, and VS Code grammar
- **Retired / Purged (Hard Purge):**
  - Hard-purged `DeclKind.ModuleSpread` (`...` module spread) and legacy `=` destructuring syntax
  - Removed legacy `namePool` splitting across tooling (`format`/`lint`/`docgen`/`lsp`/`vscode`)

### Wave 16.6 — Topic 031 + Tier-1 P0 Soundness Hardening (`c2930c0a`, Manager & Verifications APPROVED — Zero Drift / Zero Watchpoints)
- **Unplanned Public Surface Delta:** **`+0`** unplanned additions (strictly executes Owner-locked `Topic 031` dispositions + 4-file `/gym/` hint cleanup).
- **Ratified:**
  - `pub Never` (`KEY_TYPE_NEVER` / `IntrinsicId.Type_Never`, `lib/$preload.lt`, minimal 4-rule contract in `docs/never-and-unreachable-flow.md`)
- **Retired / Hard-Purged Ghost Hardcoded Types:**
  - Hard-purged all compiler-hardcoded ghost type fallbacks: `"Any"`, `"Unknown"`, `"CompilerInt"`, `"CompilerBool"`, `"RawString"`, `"UInt*"`, hardcoded `"Never"` branch, and hardcoded `"Type"` branch in `resolveAstNamedType` (`Layer-0` `Raw*` types strictly gated to explicit `import "lite/intrinsic/..."`).
- **Installed Executable Public Surface CI Gate & `IntrinsicId` Ratchet (`Section 17a–d` in `zero-magic-audit.test.lts`):**
  - `lib/$preload.lt`: `21` `pub default` / `185` transitive exported symbols
  - `parser.lt`: `22` reserved + `31` contextual keywords
  - `lib/type/attrs.lt`: `29` attributes
  - `lib/lite/intrinsic/`: `251` leaf / `260` 100%-documented `pub IntrinsicId.*` entries (`IntrinsicId` increase-alarm ratchet active)

### Wave 16.75 — Topic 026 Track 2 + ICF Latency Recovery + `INC-20261209-02` Part 1 (`592c095e`, Manager, Verifications, Telemetry & DX Curator APPROVED)
- **Unplanned Public Surface Delta:** **`+0`** (`lib/$preload.lt`, `parser.lt` keywords, `lib/type/attrs.lt`, and `IntrinsicId` ratchet `251` / `260` untouched).
- **Approved Public OptConfig Surface (`lib/lite/manifest.lt` + `lib/lite/project.lt`):**
  - `InlineLevel`, `GenericStrategy`, `CFormatMode`, `OptConfig`, presets (`Odev`, `O0`..`O3`, `Os`, `Oz`, `Oc`), resolvers, and matching CLI flags (backed internally by `lib/lite/internal/opt-config.lt`).
- **Internal Compiler & Perf Optimizations (`+0` Public Surface):**
  - `lib/type/{iterable,literal,string}.lt` internal optimizations only; `WasmFnReloc` single-encode ICF relocation patching (`emit-wasm.lt:1856-1860`); `driver.lt:517` `--timings-only` fix; `OptConfig.icf` gating & runtime polymorphic erasure (`-Oz` `8.23 MB` C / `2.22 MB` WASM).

### DX Worker 001 Linear Batch — Track A Truth & Onboarding + Track C Micro-Examples + Batch 3 Handbook (`592c095e..4b2e9f0c`, DX Curator & Verifications APPROVED)
- **Public Surface Delta:** **`+0`** (`0` edits to `lib/`, `tools/`, `bootstrap/`).
- **Landed Content (`4b2e9f0c`):** 24 onboarding/truth doc updates (`README.md:30` fix included), 4 polished + 9 new 3-backend verified Track C micro-examples (`58/58` examples passing `verify --coverage` incl. `opt-presets-and-generics.lts`), and 3 churn-free Handbook chapters (`inline-parameterized-and-comptime-modules.md`, `resumables-async-and-flows.md`, `standard-abstract-io-and-contexts.md`).

### Maintenance, Hotfixes & `[POST-17A]` Elastic DX Pool (`83a86ed6..c4b8c316`, `+0` Public Surface)
- **`INC-20261210-03` (`9351a5b8`, `ef1f12b2`, `86bbaeda`):** GCC-16 `LT_MAY_ALIAS` + `-fno-strict-aliasing` & cold `ensureTool` `ETIMEDOUT` fix; Pages CI `48646120321` GREEN (`+0` surface).
- **DX Pool (`640d6a1e..0b6a0bfe`, `d8748c99..025a2767`, `f534f567`, `61aad3e5`):** `DX Worker 001` polish + `DX Worker 002` `worker_threads` Pages CI speedup (`3m 54s` warm `48651642260`, resolving `INC-20261209-02` & `INC-20261210-02`), Playground `OptConfig` UI, syntax highlighters, `INC-20261210-04` (`play-stage.ts`), and `INC-20261210-06` (`ui/im` glyph snap) (`+0` surface).
- **`INC-20261210-05` (`af52a6cc..26b83170`):** 3D `Mat.mul fn<C: Int>` + `Self<...>` + `materializeComptimeLvmVal` + `-Oz` promoted seeds (`+0` surface; Pages `48665322107` GREEN).
- **`[POST-17A]` DX Tracks B + A (`f6227624`) & `INC-20261211-01` (`c4b8c316`):** 18 Handbook chapters wired in `site/src/docs.lt` + `24` docs/Gym/Learn updates (`f6227624`) + `orb-catcher-game/main.lts` `#export("__lite_play_onCanvas*")` & repo-wide `onCanvas*` guard (`c4b8c316`, Pages `48730406938` GREEN) (`+0` surface).

### Wave 073 — Topic 073 WASM Host Purge & Shared ABI-Opaque Core (`c4b8c316..0d4f0dad`, Verifications `VERIFIED & APPROVED`, Telemetry `PASS`)
- **Unplanned Public Surface Delta:** **`+0`** (`+0` `IntrinsicId`s, `+0` keywords, `0` LMIR wire bumps, `0` `lib/$preload.lt` changes, `0` breaking Lite API changes).
- **Capability & Host Hardening:**
  - `lib/lite.lt` tightened verbatim: removed `"ds/arena.lt"` from `.ExternFfi`, narrowed `"gfx/**"` → `"gfx/internal/host/**"`, added `restrictPath("gfx/internal/**", ["gfx/**", "media/**"])`, `0` `IntrinsicImport` expansion.
  - JS host purge & shared core (`-52.0%` net JS host lines, `2,263 → 1,087`): `site/wasm-runtime.ts` (`1,497` / `1,304` → `288`), `bootstrap/compiler-wasm-host.ts` (`1,536` / `959` → `306`), shared `bootstrap/lite-wasm-host-core.ts` (`493`), `0` algorithmic JS shims, `0` `__lite_alloc`, `0` `float_to_text` imports in `emit-wasm.lt`, `24/24` 100% ABI-opaque `lite_host.*` WASM imports, and permanent **Section 18** CI guards (`zero-magic-audit.test.lts:772-810`).

### Wave 17A + Wave 17A.10 — Topic 036 Soundness + Topic 008 + Topic 043 + QA Closure (`d42d019d..58fe7c0a` + `0d4f0dad..b39e3dec`, Verifications `HOLD LIFTED → VERIFIED & APPROVED`, Telemetry `PASS`, DX Curator `PASS`)
- **Unplanned Public Surface Delta:** **`+0`** (`+0` unplanned changes beyond Owner-ratified `Topic 036`/`008`/`043`; linear commits, `0` merges, `0` protected-path edits).
- **Ratified Section 17 Public Surface Snapshot (`b39e3dec`, 100% exact):**
  - `lib/$preload.lt` & slice families: `-Slice` / `-SliceSugar` → `+SliceView` (`[T]`) / `+SliceMut` (`[mut T]`, `SliceMut<T>.asView`) / `+SliceViewSugar` / `+SliceMutSugar`. *(Non-blocking `Wave 17D` watchpoint retained: `lib/$preload.lt:19` `SliceMutSugar` vs `alias mut SliceMut<T>`.)*
  - Attributes: strict `Topic 015` PascalCase `#NoEscape`, `#Escaping`, `#AutoWrap` (`0` lowercase aliases, `+0` target marker interfaces).
  - Numerics & Keywords: `saturatingTruncate` / `checkedTruncate` (plus trapping `cast<Int/UInt>(f)` across all 3 backends & `uncheckedTruncate`), contextual `+is` (`32` contextual keywords).
  - `IntrinsicId` Ratchet: exact **`255` leaf / `264` total** = net **`+4`** (`+5` `Attr.{NoEscape,Escaping,AutoWrap}`, `Sugar.{SliceViewType,SliceMutType}`; `-1` `Sugar.SliceType`), `100%` documented.
- **Soundness, Lazy `$context.lt` & `P0-W17A-0..10` Closure:**
  - Landed `Topic 036 (#1–#8)`, `Topic 008` (`08A–08E` Maranget `match`), `Topic 043` (`43C-2B` universal LHS `var`/`mut` & destructuring), lazy `$context.lt` loading (`0.0ms` overhead on non-IO scripts), and `Wave 17A.10` closure of all **11/11 live P0s (`P0-W17A-0..10`)** covered by `wave17a10-qa-soundness-closure.test.lts` (plus `option-simd-soa.lts:35` `column` → `columnMut`).

### `INC-20261211-02` (`7e07f122`) + `Wave 17B` (`Topic 024` + `Topic 025 P5`, `7e07f122..1d4a1d76`) — `VERIFIED & APPROVED`
- **Public Surface / Section 17:** **`+0` unplanned public surface, `+0` `IntrinsicId`s (`255` leaf / `264` total unchanged), `0` LMIR wire bumps (`WAVE17_LMIR_WIRE_REV` unchanged), `0` breaking Lite API changes.**
- **`INC-20261211-02` (`7e07f122`):** `lib/gfx/surface.lt` in-place `alias` mutation & scratch-buffer reuse (`+0` public API changes; verified live on origin Run `48740674117`).
- **`Wave 17B` (`1d4a1d76`):** `Topic 024` (`024` shared lowering/codegen helpers, pass decomposition, `<= 250`-line module/function shrinkage, `> 120`-char wrap, `checkUs` memoization `-62.3%`) + `Topic 025 P5` dogfooding + `P0-W073-1` (`lower-expr.lt:5516`/`5754`) + `P0-W17A10-1..3` closures. Retired `Enum↔Tag` switch tables = **`0`**; Section 17 (`verify-intrinsic-ids`) & Section 18 CI guards (`verify-wasm-host-abi`, `verify-host-js-surface`) **100% intact**.

### `P2` `doctor`/Topic 031 Maintenance (`4f2bd069..2e43b97d`) + `Wave 17C` (`Topic 040` Groups C & D + `P0-W17B-1..6` + `P0-MUT-ARG-MOVE`, `2e43b97d..d6722f8e`) — `VERIFIED & APPROVED`
- **`P2` Maintenance (`4f2bd069..2e43b97d`):** `doctor`/Topic 031 fixture cleanup (`+0` public surface).
- **`Wave 17C` Public Surface / Section 17 (`d6722f8e`):** **`Topic 040` Groups C & D exact match, `+0` unplanned public surface, `+0` `IntrinsicId` delta (`255` leaf / `264` total unchanged), `0` LMIR wire bumps, `-1` net preloaded symbol via `pub RawIterator` (`lib/type/iterable.lt`) + `pub RawComparable` (`lib/type/ops.lt`) leak purges.**
  - All `4` `$preload.lt` files (`$preload.lt`, `lib/$preload.lt`, `language/$preload.lt`, `samples/$preload.lt`) aligned to full 6-range symmetric default parity (`RangeExclusive`/`RangeInclusive`/`RangeToExclusive` + `*Literal`/`From*Literal`).
  - Layer-0 `arrayDataPtrView` (`lib/lite/intrinsic/containers.lt`) & `IndexGetView` (`lib/lite/intrinsic/index.lt`); `0` retired public names (`Arena`/`ArenaSlice`/`Span`/`Pool`/`Lru*`/`String.replace`/`IndexGet`) remaining in `lib/type/` or `lib/ds/`, `0` leftover transient legacy strings in `lib/lite/compiler/`.
  - `P0-W17B-1..6` (`a4d0a692`) & `P0-MUT-ARG-MOVE` (`106a7a82` + `a9349625`) closed; **Sections 17 (`17a–d`, incl. `RawIterator` absence guard) & 18 CI guards 100% intact.**

### `[POST-17C]` Track A (`69f2e845..d55c24c1`, `+0` Surface) + `Wave 17D` (`Topic 038` Part 1 Compiler Demagic, `d55c24c1..bfbc7a44`) — `VERIFIED & APPROVED`
- **`[POST-17C]` Track A (`69f2e845..d55c24c1`):** `DX Worker 001` content landing (`38` files, `Topic 040` C/D truth sync, `custom-protocols.lts` split into 3 micro-examples, handbook/docs cleanup, `44/44` site tests PASS, **`+0` public surface**).
- **`Wave 17D` Public Surface / Section 17 (`d55c24c1..bfbc7a44`):** **Exact Owner-ratified `+10` `IntrinsicId`s → `265` leaf / `274` total** (`Op.Cast`, `Meta.{GetAttr,ListAttrOf,Attrs}`, `Attr.NoPanic`, `Sugar.{IndexGetMut,AsView,AsMutView,CollectBuilder,HasLength}`), `LMIR_VERSION` `v4 → v5`, `parser.lt` contextual keywords `32 → 28`, `$preload.lt` + `lib/$preload.lt` updated (`mut SliceMutSugar` watchpoint closed + `CollectBuilder`).
- **CI Gates & Approved Stdlib Soundness Fixes:** Sections `17a–d + 18 + 19a–c` live-verified PASS (`zero-magic-audit.test.lts`); approved `1fa7293d` (`lib/gfx/framebuffer.lt` `SurfaceBackend.{getWidth,getHeight}` Law-0 fix) & `bfbc7a44` (`lib/gfx/canvas.lt` `canvas.start` `#Escaping` + `canvasLastDraw` rAF fix). Non-blocking `Wave 17E` follow-up: sync `samples/$preload.lt` & `language/$preload.lt` parity.

### `Wave 17E` — Topic 038 Part 2 `M-13` Runtime Decoupling + `Stage 17E.0a` (`113e5a81..85f420a2`, `VERIFIED & APPROVED`, `HARD-GATE ALL PASS`)
- **Public Surface / Section 17 (`85f420a2`, 10 linear commits `3d772af0..85f420a2`, 2 promotes `bf99b440`/`7445b0fb`):** **Exact Owner-ratified `+3` `IntrinsicId`s → `268` leaf / `277` total** (`Op.{WasmMemoryGrow,WasmMemorySize,WasmHeapBase}`), **`+0` `$preload.lt` delta** (all `4` `$preload.lt` files aligned including `samples/$preload.lt` & `language/$preload.lt` `mut SliceMutSugar`/`CollectBuilder` parity), **`+0` keywords/attrs**, **`0` LMIR wire bumps** (`LMIR_VERSION == 5`), **`0` `"lite_host"` special cases** across `opt`/`emit-c`/`emit-wasm`/`emit-wasm-rt`, **`0` `LITE_LINK_FRAMEWORKS`** in `builder.lt`.
- **General C-FFI & Capability Discipline:** Zero-dependency `lib/lite/manifest.lt` C-FFI fields (`cSources`, `includeDirs`, `nativeLibs`, `linkFlags`) confined by `validateConfinedRelPath` + `Capability.ExternFfi` default-deny; `lib/lite.lt` lists `8` standalone `.c` shims with `0` grant widening; pure-Lite WASM alloc/WASI + `--emit=c` amalgamation; `85f420a2` site VFS + `--target native64` fix clean.
- **CI Gates:** `Sections 17–20` live-verified `PASS` (`./bin/lite test lib/tests/compiler/codegen/zero-magic-audit.test.lts`, `33.6s`), including permanent **Section 20** runtime-decoupling & zero-`"lite_host"` CI guard.

### `Wave 17F` — Topic 013 Layer 1 `AttributeValidate<Target>` + `S1` Strict Placement + `4A` + `Stage 17F.0a` (`40012964..f2d66837`, `VERIFIED & APPROVED`, `HARD-GATE ALL PASS`)
- **Public Surface / Section 17 (`f2d66837`, 8 linear commits `8b79b0bc..f2d66837`, 2 promotes `6e4132be`/`f2d66837`):** **Exact Owner-ratified `+1` `IntrinsicId` (`Attr.Validate`, zero `*Fn` ID) → `269` leaf / `278` total**, **Layer-0/Layer-1 `AttributeValidate<Target>` via explicit 33-symbol `lib/type/attrs.lt` → preloads (`+1` exact preload symbol `"AttributeValidate"` across `lib/`/`samples/`/`language/`)**, **`+0` keywords**, **`0` LMIR wire bumps (`LMIR_VERSION == 5`)**.
- **Enforcement & Guardrails:** Strict `S1` placement (`ast`/`parser`/`check`/`format`/`lint`) + `lvm-rt.lt:1621-1630` `comptimeStrict` sandbox (`4A`), `0 B` validator survival (`--emit=c` `85,027 B` / `--emit=wasm` `29,244 B` `-Oz` delta `0 B`, `sentinelLeak=false`), and live **Sections `17–20`** `PASS` (`zero-magic-audit.test.lts`, `34.1s`).

---

## `Sugar.*` Density Health Gauge (Standing Governance Metric)

Track alongside the Section 17 `IntrinsicId` ratchet (**`269` leaf / `278` entries** as of `Wave 17F` @ `f2d66837`):
- Tracks sugar interfaces/defaults against concrete stdlib helpers and monitors pre-Wave-18 vs. post-Wave-18 remaining planned `IntrinsicId` budget after `Wave 17F` (`+1` landed): **`+4` pre-Wave-18** (`17G +0`, `17H +1` `Attr.TailRec`, `17I +2` `Sugar.{CallableView,CallableMut}`, `17J +1` `Sugar.CallableMove`, `17K +0`, `17L +0`) / **`+28` post-Wave-18** (`19A +11`, `19B +8`, `19C +2`, `19D +0`, `20A +1`, `20B +3`, `20C +1`, `20D +2` `Meta.{MemberOf,MemberType}`) = **`+32` remaining planned** (`0` pending Owner ratifications).
- Enforced alongside the **3-Set `IntrinsicId` Triage Gate** and **1-Method Intrinsic Interface Rule** in [decisions.md](file:///Users/ho/Projects/LiteScript/.agents/ledger/decisions.md).
