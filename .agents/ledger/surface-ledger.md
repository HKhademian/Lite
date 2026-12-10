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

---

## `Sugar.*` Density Health Gauge (Standing Governance Metric)

Tracked alongside the Section 17 `IntrinsicId` ratchet (`251` leaf / `260` entries as of Wave 16.6–16.75):
- Tracks sugar interfaces/defaults against concrete stdlib helpers and monitors pre-Wave-18 vs. Wave `17A`–`20C` planned `IntrinsicId` budget (`+14` pre-Wave-18 [`17D +10`, `17E +3`, `17F +1`] / `+26` post-Wave-18 [`19A +11`, `19B +8`, `19C +2`, `20A +1`, `20B +3`, `20C +1`] = `+40` total after `-8` Owner-ratified trims).
- Enforced alongside the **3-Set `IntrinsicId` Triage Gate** and **1-Method Intrinsic Interface Rule** in [decisions.md](file:///Users/ho/Projects/LiteScript/.agents/ledger/decisions.md).
