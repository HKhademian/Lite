# Lite Canonical `lib/lite/intrinsic/` Architecture, First-Class `IntrinsicId`, Capability Grants & Zero-Magic Sugar Protocols Plan (`Plan 13`)

Status: **Owner-approved architectural specification & staged execution plan, 2026-12-05 (`Plan 13`, `Stages K0–K7`, `Steps K0.1–K7.3`, `Gates K0–K7` — Syntax & Design Locked; Queued in Wave 3 after `Plan 11` & `Plan 14` per [`plans-10-to-14-execution-roadmap.md`](lite://repo/docs/plans/plans-10-to-14-execution-roadmap.md))**.

This plan captures the complete, dependency-ordered architecture to establish **true zero-magic compiler separation** in LiteScript:

1. **One and only one compiler-known namespace:** `lib/lite/intrinsic/` (retiring [`lib/internal/`](lite://repo/lib/lite/intrinsic) completely).
2. **First-class `IntrinsicId` + `#intrinsic(IntrinsicId.<Variant>)`:** Eliminates hardcoded filename/symbol tables in the compiler and establishes clean `v0 → vx` bootstrap stage separation and future compiler-plugin extensibility.
3. **Zero bare-name interface checks anywhere in the compiler:** Every lifecycle hook (`Init`, `Move`, `Copy`, `Drop`), meta category (`Type`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, `Interface`), and syntax-sugar hook (`Plus`, `Minus`, `IndexGet`, `IndexSet`, `IndexModify`, `Equatable`, `Comparable`, `Iterable`, `Iterator`, `Resumable`, `Awaitable`, `Yieldable`, `Formattable`, `ToError`, `*Literal`) is resolved strictly by canonical `IntrinsicId` — so user types like a water-droplet `Drop` can never collide with compiler behavior.
4. **Symmetric project-configurable path restrictions & capability grants in `lite.lt`:** Replaces hardcoded `lib/core/` and `lib/type/` allowlists with a general manifest mechanism usable identically by stdlib (`lib/lite.lt`), the Lite compiler itself, and any user project (empty list `[]` = zero allowance), naturally extensible to `#extern` FFI and future compiler plugins.
5. **Retire `#protected` in favor of non-`pub` interface members + `#sealed` interfaces, plus value-level `fn(comptime x: T)`, opaque raw literal payloads, double-staged `From*Literal`, `Distinct<Base>` blanket propagation, and parameterized `default` sugar bindings in `$preload.lt`:** Eliminates every remaining hardcoded compiler knowledge of `lib/type/*` across type-position sugars (`[T; N]`, `[T]`, `T?`, `T!`, `gen`, `task`), control/operator sugars, and value literals (`"abc"`, `42`, `3.14`, `true`, `[1, 2]`, `["k": v]`, `0..10`) — while unlocking zero-cost compile-time validation & parsing for both stdlib (`Byte`, `Int*`) and user domain types (`Email`, `Color`, `Url`, `Ipv4`).

> [!NOTE]
> **Plan Chain & Coordination (`K` = *Canonical Intrinsic Kernel & Capabilities*, zero ID collision with `R`, `W`, `V`, `M`, `C`, `Z`, `I`, `O`, `D`, `S`):**
> - **Completed:** Plans 1–9 (`V0–V5`, `M0–M5`, `C0–C5`, `Z0–Z8` + `I0–I7`) and [`Plan 10`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) `Stages O0–O7`.
> - **Prerequisite In Flight (`Plan 11`, `Stages D0–D6`):** [`compiler-demagic-correctness-and-modularization-plan.md`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) retires baked container runtimes (`RawString`/`RawList`/`RawMap`/`RawSet`/`RawSlice`/`RawRc`/`RawSoA` in `D3–D4`) and decomposes all 34 compiler mega-functions > 250 lines (`D5`). Executing **`Plan 13` (`Stages K0–K7`)** immediately after `Plan 11` avoids double-migrating dead container intrinsics and lands cleanly on modular `≤ 250`-line compiler passes.
> - **Synergy with `Plan 12` (`Stages S0–S5`):** [`type-spreads-and-composition-plan.md`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) (`...` spreads, embedded composition, expanded metatypes) builds directly on `Stage K3`'s canonical `lib/lite/intrinsic/meta.lt` (`Type`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`) and `Stage K2`'s `IntrinsicId`-keyed interface engine.

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md), [atomic commit rules](lite://repo/.agents/rules/atomic-commits.md), [plan execution rules](lite://repo/.agents/rules/plan-execution.md), and [explicit-consent rule](lite://repo/research/investigations/README.md#explicit-consent-for-language-changes). Every stage ends with a **3-backend verification gate** (**C11** `-std=c11 -O3 -Wall -Wextra -Werror`, **Direct `.wasm`**, **LiteVM**), and `./bin/lite bootstrap promote` always lands in its own dedicated atomic commit.

---

## 1. Seven Non-Negotiable Architectural Laws

### Law 1 — Single Compiler-Known Namespace (`lib/lite/intrinsic/`) & Complete Retirement of `lib/internal/`
- The compiler has direct knowledge **only** of declarations in `lib/lite/intrinsic/` carrying `#intrinsic(IntrinsicId.<Variant>)`.
- `lib/internal/` is **completely deleted**. Pure-Lite internal helpers (`alloc.lt`, `sso-string.lt`, `pure-containers.lt`) move to ordinary restricted subtrees (`lib/core/internal/`, `lib/type/internal/`) governed by `lib/lite.lt`'s `restrictPaths`.
- `lib/lite/intrinsic/` contains **zero external imports** (imports only sibling files inside `lib/lite/intrinsic/`), guaranteeing a permanent 100% cycle-free DAG.

### Law 2 — Open `distinct IntrinsicId` & Clean `v0 → vx` Bootstrap Stage Separation
- `lib/lite/intrinsic/id.lt` defines `pub IntrinsicId := distinct RawStringBytes #intrinsic;` (an open `distinct` token type backed by a namespaced string literal key like `"lite.op.plus"` / `"gpu.thread_idx_x"`, rather than a closed `enum`), exposing canonical intrinsic IDs as static constants (`pub IntrinsicId.LifecycleDrop := ...;`, `pub IntrinsicId.OpPlus := ...;`, etc.).
- This gives **both** clean dot access (qualified `IntrinsicId.OpPlus` and contextual `.OpPlus` via Lite's normal static-constant lookup, with compile-time typo checking) **and** open extensibility for customized compilers and future compiler plugins (`pub GpuIntrinsic := alias IntrinsicId; pub GpuIntrinsic.ThreadIdxX := ...;`, zero integer-ordinal collisions!).
- Every compiler-known declaration — across **any** declaration kind (`distinct`, `enum`, `record`, `tuple`, `array`, value/const, `fn`, operation, `interface`, `impl`, or syntax-sugar) — binds explicitly via `#intrinsic(IntrinsicId.<Name>)` (or `#intrinsic(PluginIntrinsic.<Name>)`) with explicit mapping and referencing. Each `IntrinsicId` may be bound **at most once** in a target compilation; unbound-but-used or unknown IDs fail fast with precise diagnostics.
- **Strict `v0 → vx` stage separation:** The running compiler binary (`v0`) maintains its own internal intrinsic handlers. When `v0` compiles `v1`'s compiler source code, any new `IntrinsicId` constants `v1` defines for `v2` are ordinary user constants to `v0`; `v0` only checks syntax/AST kinds and `#intrinsic(...)` bindings that `v0` itself is asked to lower for its target compilation.

### Law 3 — Zero Bare-Name Checks (The "Water-Droplet `Drop`" Invariant)
- Every compiler check for lifecycle hooks, syntax sugars, operators, indexing, loops, coroutines, formatting, fallibles, meta categories, and literals dispatches strictly on resolved `IntrinsicId` (stored on `TyDesc`, `DeclSym`, and `ImplEntry`, and preserved transparently across `pub { ... } := import ...` re-exports and `:= alias` bindings).
- Zero bare string comparisons (`iNm == "Drop"`, `ifaceName == "IndexGet"`, `opsMethod == "Equatable.eq"`, `"Iterable"`, `"Resumable"`, etc.) remain anywhere in `lib/lite/compiler/`.
- Any user-defined `Drop`, `Plus`, `Iterable`, `Enum`, `StringLiteral`, etc. receives `IntrinsicId.None` and is 100% invisible to compiler hooks.

### Law 4 — Retire `#protected`: Uniform Non-`pub` Interface Members + `#sealed` Interfaces
- **`#protected` is retired completely** (it previously overloaded two opposite meanings: *"cannot `impl`"* on interfaces vs. *"CAN `impl`, cannot call"* on methods). Two clean, orthogonal language mechanisms replace it across both `lib/lite/intrinsic/` and ordinary user code:
  1. **Interface member visibility (`pub` vs. non-`pub`, 100% uniform with `record` fields):**
     - `pub` interface member (`pub add: fn(self: Self, rhs: Rhs): Out;`): anyone who sees the interface can `impl` it AND call it.
     - non-`pub` interface member (`fromString: fn(comptime raw: String): Self;`, `drop: fn(self: mut Self): U #intrinsic(.LifecycleDropFn);`): anyone who sees the interface can `impl` it; **only the interface's defining module** (and the compiler when also marked `#intrinsic(...)`) can invoke it!
     - Opaque payload types (`RawStringBytes`, `RawIntLiteral`, etc.) simply keep their fields non-`pub`, making them unforgeable outside `lib/lite/intrinsic/literal.lt`.
  2. **`#sealed` interfaces (`interface #sealed` — works for stdlib intrinsics AND user libraries!):**
     - Anyone who sees a `#sealed` interface can use it as a type or generic bound (`fn<E: Type<Enum>>(e: E)`, `fn take(v: JsonScalar)`), while **only the interface's defining module** (or the compiler when also marked `#intrinsic(...)`) can `impl` it!
- **3-tier `#intrinsic` interface taxonomy inside `lib/lite/intrinsic/`:**
  1. **Compiler-owned sealed markers (`interface #sealed #intrinsic(id)`):** compiler-satisfied only; users cannot `impl` them (`Init`, `Move`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, `Interface`).
  2. **Compiler-invoked hooks (`interface #intrinsic(id)` with non-`pub` `#intrinsic(fnId)` method):** user/stdlib-implementable, compiler-invoked only, never callable outside `lib/lite/intrinsic/` (`Drop.drop`, `Copy.copy`, `FromRawStringLiteral.fromRawString`, `FromRawIntegerLiteral.fromRawInt`, `FromRawFloatingLiteral.fromRawFloat`, `FromRawBoolLiteral.fromRawBool`, `FromRawArrayLiteral`, `FromRawListLiteral`, `FromRawMapLiteral`, `FromRawRangeLiteral`).
  3. **Syntax-sugar interfaces (`interface #intrinsic(id)` with `pub` methods):** user-implementable AND directly callable, backing language operators/control flow (`Plus`, `Minus`, `Mul`, `Div`, `FloorDiv`, `Rem`, `FloorRem`, `Pow`, `Neg`, `Equatable`, `Comparable`, `IndexGet`, `IndexSet`, `IndexModify`, `Iterable`, `Iterator`, `Resumable`, `Awaitable`, `Yieldable`, `Formattable`, `ToError`).

### Law 5 — Zero-External-Import Cycle Breaking via Parameterized Sugar Interfaces + Transparent `alias`
- Inside `lib/lite/intrinsic/`, sugar interfaces whose signatures mention stdlib carrier types (`Unit`, `Bool`, `Ordering`, `Option<T>`, `Step<Y, R>`, `String`, `Error`) parameterize those carrier types (`Drop<U>`, `Equatable<B>`, `Comparable<Ord>`, `IndexSet<K, V, U>`, `Iterator<T, Opt>`, `Resumable<Y, In, R, S>`, `Formattable<Str>`, `ToError<Err>`).
- `lib/type/*` binds concrete stdlib types cleanly via transparent `alias` (`pub Drop := alias intr.Drop<Unit>;`, `pub Equatable := alias intr.Equatable<Bool>;`, `pub Iterator := alias<T: Type> intr.Iterator<T, Option<T>>;`), preserving the exact `IntrinsicId` and keeping user-facing `impl` syntax 100% unchanged while allowing custom `no_std` stdlibs to bind their own carrier types.

### Law 6 — Symmetric Manifest Path Restrictions & Capability Grants (`lite.lt`)
- **Path Restrictions (`restrictPaths`):** Any project (stdlib AND user projects) declares internal path visibility rules in `lite.lt`:
  - `m.restrictPath(targetGlob, allowedCallerGlobs)` — an **empty list `[]` means zero allowance** (nobody outside the path may import it).
  - Enforced by `LiteCheck`, hidden from unauthorized `lite-lsp` completions, and excluded from public `docgen`. External dependents can never bypass a dependency's `restrictPaths`.
- **Capability Grants (`grants`):** Uniformly required for **every** project — including Lite's own `lib/lite.lt` and compiler source! Default is **`[]` (zero allowance)**:
  - `Capability.IntrinsicImport` — permission to `import "lite/intrinsic/..."` (`lib/lite.lt` explicitly grants `["core/**", "type/**", "lite/intrinsic/**"]`).
  - `Capability.IntrinsicDecl` — permission to declare `#intrinsic(...)` (`lib/lite.lt` explicitly grants `["lite/intrinsic/**"]`).
  - `Capability.ExternFfi` — extensible permission for `#extern(...)` FFI declarations per path.
  - Future `Capability.PluginIntrinsic(providerName)` — extensible hook for pluggable compiler intrinsics.
- **Workspace/root dependency security:** A root project can grant itself capabilities directly; any third-party dependency requesting privileged capabilities requires explicit opt-in/audit approval in the root `lite.lt`.

### Law 7 — Value-Level `fn(comptime x: T)`, Double-Staged `*Literal`, `Distinct<Base>`, & Parameterized `default` Bindings
- **`fn(comptime x: T)` (runtime param list, NOT `<...>` generics):** Runs `comptime { ... }` guards/parsers per call site (`Unit`-returning `comptime` blocks evaporate completely from runtime LMIR/C11/WASM), folds pure-comptime results straight into constants, and shares **one** runtime function for any residual runtime work (zero per-literal monomorphization bloat).
- **Opaque, non-forgeable raw literal payloads:** Compiler literal tokens (`"hi"`, `42`, `3.14`, `true`, …) produce `comptime` values of opaque `#intrinsic(...)` payload types with non-`pub` fields (`RawStringBytes`, `RawIntLiteral`, `RawFloatLiteral`, `RawBoolLiteral`). **One single conversion rule** converts any `comptime Raw*Payload` (whether `"hi"` or a `comptime raw: RawStringBytes` parameter) to any target type `T` implementing `FromRaw*Literal`.
- **Double-staged user literal abstraction:** `lib/type/literal.lt` exposes safe `FromStringLiteral` (with non-`pub` `fromString: fn(comptime raw: String): Self;`) bridged privately via `impl FromStringLiteral as FromRawStringLiteral { fromRawString := fn(comptime raw: RawStringBytes): Self { str: String := raw; Self.fromString(str) }; };` — zero `RawPtr` exposure, zero circularity on `String`, and single-parser comptime validation & pre-parsing (`Email`, `Color`, `Url`, `Ipv4`) + runtime `Email.parse(...)`.
- **`Distinct<Base>` blanket propagation:** `Distinct<Base>` in `meta.lt` lets pure-Lite blanket `impl`s propagate literal constructors (`String -> Id -> StudentId`, `String -> CityId`) automatically without blindly inheriting arithmetic/domain methods (`UserId * UserId` stays rejected).
- **Polymorphic literal inference + ambiguity errors:** Unannotated `name := "Paris";` infers to `CityId` when passed to `travelToCity(name)`, to `String` when passed to `setGirlsName(name)`, and reports a compile-time ambiguity error when used as both without an explicit annotation.
- **Parameterized `default ... as ...` sugar bindings in `$preload.lt` & uniform optional `<...>`:** Unconstrained literal fallbacks and type-position sugars (`[T; N]`, `[T]`, `T?`, `T!`, `gen`, `task`) are declared cleanly in `$preload.lt` using `pub default Concrete as Interface;` (with optional `<...>` header only when supplying parameter defaults or extra bounds — uniform across both `default` AND `impl`, with zero `:=` / `=` / `alias` misuse and **zero `#intrinsic` leakage**), supporting parameter reordering and comptime-arg currying (e.g., `pub default MySpecialArray<N, T, ArenaAllocator> as ArraySugar<T, N>;`, `pub default<T, E = AppError> Result<T, E> as ResultSugar<T, E>;`), while inferring parameters straight from the target interface and rejecting any stray unbound parameter.

---

## 2. Target Module DAG & Dependency Overview

```mermaid
flowchart TB
    subgraph L0["lib/lite/intrinsic/ — 0 External Imports, #intrinsic(IntrinsicId.X) Only"]
        ID["id.lt<br/>IntrinsicId"]
        PRIM["primitives.lt · mem.lt · target.lt · control.lt<br/>IntegerBits · FloatBits · SimdBus · RawPtr · Never<br/>atomic CPU/Float/SIMD/mem ops · trap · compileError · TARGET_*"]
        LIFE["lifecycle.lt<br/>Init · Move (#sealed)<br/>Copy · Drop&lt;U&gt; (non-pub hooks)"]
        META["meta.lt<br/>Type · Enum · Record · Tuple · Union<br/>Distinct&lt;Base&gt; · Array · Function · Interface"]
        SUG["ops.lt · index.lt · iter.lt · coro.lt · format.lt · error.lt · literal.lt · sugar.lt<br/>Plus..Neg · Equatable · Comparable · Index* · Iterable/Iterator<br/>Coro · Resumable/Awaitable/Yieldable · Formattable · ToError<br/>Raw*Payload · FromRaw*Literal · *Sugar"]
    end

    subgraph RESTRICT["Restricted Pure-Lite Internals (lite.lt restrictPaths — 0 #intrinsic)"]
        CINT["lib/core/internal/alloc.lt"]
        TINT["lib/type/internal/{sso-string,pure-containers}.lt"]
    end

    subgraph STD["Public Stdlib — 0 #intrinsic, Pure Lite Wrappers & Re-Exports"]
        TYPE["lib/type/*<br/>SignedInt* · UnsignedInt* · Bool · Unit · Float* · Simd<br/>String · Array · Slice · List · Map · Set · Rc · SoA<br/>Option · Result · Error · Step · Resumable · Literal · Meta"]
        CORE["lib/core/*<br/>#extern('lite_host', ...) + Pure Lite"]
        PRE["lib/$preload.lt<br/>Public Re-Exports + Parameterized default Sugar Bindings (0 #intrinsic)"]
    end

    ID --> PRIM
    ID --> LIFE
    ID --> META
    ID --> SUG
    PRIM --> LIFE
    PRIM --> META
    PRIM --> SUG
    PRIM --> CINT
    PRIM --> TINT
    CINT --> TINT
    TINT --> TYPE
    LIFE --> TYPE
    META --> TYPE
    SUG --> TYPE
    TYPE --> CORE
    TYPE --> PRE
```

---

## 3. Master Stage Dependency Graph (`Stages K0–K7`)

```mermaid
flowchart TB
    K0["Stage K0 — Project-Configurable Path Restrictions &amp; Capability Grants<br/>(manifest.lt restrictPaths + grants, empty [] = deny all, symmetric lib/lite.lt, LSP + docgen)"]
    K1["Stage K1 — Canonical lib/lite/intrinsic/ Namespace, IntrinsicId &amp; Retire lib/internal/<br/>(id.lt, #intrinsic(IntrinsicId.X), move #intrinsic files, relocate alloc/sso-string/pure-containers, delete lib/internal/)"]
    K2["Stage K2 — Zero Bare-Name Interface Checks, Non-pub Interface Members &amp; #sealed<br/>(retire #protected, non-pub hooks + #sealed interfaces, move all sugar interfaces to lib/lite/intrinsic/, replace ~172 string checks with IntrinsicId)"]
    K3["Stage K3 — Expanded Meta Reflection (meta.lt Batches 1–2)<br/>(Type, Enum, Record, Tuple, Union, Distinct&lt;Base&gt;, Array, Function, Interface + layout/count introspection)"]
    K4["Stage K4 — Value-Level fn(comptime x: T) Params &amp; Zero-Overhead Comptime Guards<br/>(non-generic comptime params, Unit comptime block evaporation, compileError intrinsic, pure-Lite bitCast/Simd/bounds guards)"]
    K5["Stage K5 — Opaque Raw Literal Payloads, Double-Staged From*Literal &amp; Polymorphic Inference<br/>(RawStringBytes..RawBoolLiteral, unified conversion rule, non-pub From*Literal bridge, Distinct&lt;Base&gt; blanket impls, CityId/Email/Byte suites)"]
    K6["Stage K6 — Parameterized default Sugar Bindings in $preload.lt<br/>(owner syntax lock, default literal fallbacks + [T;N]/[T]/T?/T!/gen/task type sugars, delete all residual hardcoded lib/type/* lookups)"]
    K7["Stage K7 — Permanent Audit Guards, Plugin/FFI Readiness, Living Docs &amp; 3-Gen Seed Promotion<br/>(audit suites, docs --check, dedicated atomic ./bin/lite bootstrap promote)"]

    K0 --> K1
    K1 --> K2
    K2 --> K3
    K2 --> K4
    K3 --> K5
    K4 --> K5
    K5 --> K6
    K6 --> K7
```

---

## 4. Detailed Staged Execution Plan (`Stages K0–K7`)

### Stage K0 — Project-Configurable Path Restrictions & Capability Grants (`Steps K0.1–K0.4`, `Gate K0`)

Replace hardcoded compiler path allowlists (`isInternalModulePath`, `isTrustedStdlibCaller`) with a symmetric, project-configurable access & capability model in `lite.lt` that works identically for stdlib, the Lite compiler itself, and every user project.

#### Step K0.1 — Manifest Schema (`lib/lite/manifest.lt` & `lib/lite/project.lt`)
- Add typed access-control and capability records to [`lib/lite/manifest.lt`](lite://repo/lib/lite/manifest.lt):
  ```lite
  /** Package-internal path encapsulation rule (`allowedFrom = []` denies all external/outside callers). */
  pub PathRestriction := record {
      pub path: String;              // glob relative to package srcDir, e.g. "type/internal/**"
      pub allowedFrom: List<String>; // caller globs within package; empty [] => zero allowance
  };

  /** Privileged compiler/toolchain capability kinds (default [] = zero allowance everywhere). */
  pub Capability := enum {
      IntrinsicImport;               // `import "lite/intrinsic/..."`
      IntrinsicDecl;                 // `#intrinsic(...)` declarations
      ExternFfi;                     // `#extern(...)` host/C/WASM FFI declarations
      PluginIntrinsic(String);       // future: compiler plugin intrinsic provider by name
  };

  /** Explicit path-scoped capability grant declared in `lite.lt`. */
  pub CapabilityGrant := record {
      pub capability: Capability;
      pub allowedPaths: List<String>; // empty [] => zero allowance
  };

  /** Root-workspace trust entry allowing a named dependency to exercise specific capabilities. */
  pub DependencyCapabilityAllow := record {
      pub dependency: String;
      pub capabilities: List<Capability>;
  };
  ```
- Extend `ProjectConfig` and `WorkspaceConfig` with `restrictPaths: List<PathRestriction>`, `grants: List<CapabilityGrant>`, and `allowDependencyCapabilities: List<DependencyCapabilityAllow>`, plus ergonomic builders (`m.restrictPath(...)`, `m.grant(...)`, `m.allowDepCapabilities(...)`) and DataDoc JSON serialization/deserialization.
- Implement deterministic glob matching (`*`, `**`, exact file paths) normalized across POSIX/Windows separators in [`lib/lite/project.lt`](lite://repo/lib/lite/project.lt).

#### Step K0.2 — Symmetric Enforcement in `LiteCheck` & `lib/lite.lt`
- Thread resolved `restrictPaths`, `grants`, and `allowDependencyCapabilities` per owning package into `CheckSession` via [`lib/lite/compiler/driver.lt`](lite://repo/lib/lite/compiler/driver.lt) and [`lib/lite/compiler/pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt).
- Replace hardcoded `isTrustedStdlibCaller` (`lib/type/`, `lib/core/`) in `LiteCheck` with uniform manifest evaluation:
  1. **Import check:** When module `M` (in package `P`) imports target `T` (in package `Q`):
     - If `T` matches any `PathRestriction` in `Q`, reject unless `P == Q` AND `M` matches `allowedFrom` (note: `allowedFrom == []` denies every importer outside the matched target or everywhere as specified by rule semantics — exact self-import within the restricted subtree vs strict empty-list deny verified by focused tests).
     - If `T` lies in `lite/intrinsic/**`, ALSO require `M` to match a `Capability.IntrinsicImport` grant in `P` (and if `P` is a non-root dependency other than stdlib, verify root workspace `allowDependencyCapabilities`).
  2. **Declaration check:**
     - `#intrinsic(...)` requires `M` to match a `Capability.IntrinsicDecl` grant in `P`.
     - `#extern(...)` enforcement mode: check `Capability.ExternFfi` when `grants` configures it (initially opt-in / enforced on `lib/lite.lt` and projects declaring FFI policy, with clear migration path to strict default-deny FFI!).
- Declare stdlib's own rules explicitly in [`lib/lite.lt`](lite://repo/lib/lite.lt) — zero compiler special-casing for stdlib:
  ```lite
  cfg.restrictPaths = [
      m.restrictPath("core/internal/**", ["core/**"]),
      m.restrictPath("type/internal/**", ["type/**"]),
  ];
  cfg.grants = [
      m.grant(.IntrinsicDecl,   ["lite/intrinsic/**"]),
      m.grant(.IntrinsicImport, ["core/**", "type/**", "lite/intrinsic/**"]),
      m.grant(.ExternFfi,       ["core/**", "gfx/**", "ds/arena.lt", "external/**"]),
  ];
  ```
- Ensure standalone `.lts` scripts without a `lite.lt` manifest receive the default empty grants `[]` (zero allowance).

#### Step K0.3 — LSP & Docgen Integration
- Update [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) so import/symbol completion hides any target module that the active file is disallowed from importing under `restrictPaths` or `grants`.
- Update [`lib/lite/docgen.lt`](lite://repo/lib/lite/docgen.lt) so restricted modules are excluded from default public API output (and optionally shown in `--include-private` internal sections).

#### Step K0.4 — Manifest Access & Grants Test Suite
- Add `lib/tests/compiler/codegen/manifest-access-and-grants.test.lts` covering:
  - Stdlib `core/**` and `type/**` importing `lite/intrinsic/**` via `lib/lite.lt` grants;
  - Non-granted stdlib modules (`ds/**`, `math/**`) and default user projects rejected from importing `lite/intrinsic/**`;
  - User project `restrictPaths` allowing `src/api/**` → `src/internal/**`, rejecting `src/app/**` → `src/internal/**`, rejecting all callers when `allowedFrom = []`, and blocking external packages from importing a dependency's restricted paths;
  - User project explicitly granting `Capability.IntrinsicImport` to `src/custom_alloc/**` (succeeding cleanly) while rejecting `src/other/**`;
  - Third-party dependency requesting `IntrinsicImport` rejected unless explicitly approved in root `allowDependencyCapabilities`;
  - `Capability.ExternFfi` path gating verified on allowed vs disallowed user modules;
  - LSP completion filtering test confirming restricted paths do not leak to unauthorized files.

#### `Gate K0`
- Zero hardcoded `"lib/core/"` / `"lib/type/"` caller allowlists remain in `LiteCheck`.
- `manifest-access-and-grants.test.lts`, LSP suites, `docgen` tests, and existing `intrinsic-boundary.test.lts` pass across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

### Stage K1 — Canonical `lib/lite/intrinsic/` Namespace, `IntrinsicId` & Complete Retirement of `lib/internal/` (`Steps K1.1–K1.4`, `Gate K1`)

Establish `lib/lite/intrinsic/` as the sole compiler-known namespace with typed `IntrinsicId` bindings, relocate pure-Lite internal helpers out of the intrinsic layer, and delete `lib/internal/` completely.

#### Step K1.1 — Open `distinct IntrinsicId` & `#intrinsic(IntrinsicId.X)` Frontend Support
- Create `lib/lite/intrinsic/id.lt` declaring `pub IntrinsicId` as an open **`distinct` token type** backed by a namespaced string literal key (`RawStringBytes`, e.g. `"lite.op.plus"` / `"gpu.thread_idx_x"`), with static constants covering all four intrinsic categories:
  1. **Intrinsic Types (`distinct`):** `Never`, `IntegerBits<BITS>`, `FloatBits<BITS>`, `SimdBus<BITS>`, `RawPtr<T>`, `RawArray<T, N>`, `Coro<Y, In, R>`, `Type`, plus opaque literal payloads (`RawBoolLiteral`, `RawIntLiteral`, `RawFloatLiteral`, `RawStringBytes`),
  2. **Intrinsic Constants:** `TARGET_WORD_BITS`, `TARGET_SIMD_BITS`, `TARGET_OS`, `TARGET_ARCH`, `TARGET_FREESTANDING`,
  3. **Intrinsic Operations (`fn`):** integer ALU, float & conversion, SIMD, memory & raw lifecycle, control (`trap`, `compileError`), coroutine (`Coro.resume`, `impl Coro as Drop`), meta reflection ops, and raw float formatting,
  4. **Intrinsic Interfaces / Structures (`interface`):** lifecycle (`Init`, `Move`, `Copy`, `Drop`), meta categories (`Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, `Interface`), syntax sugars (`Plus`..`ToError`), raw literal contracts (`FromRawBoolLiteral`..`FromRawRangeLiteral`), and type-sugar contracts (`ArraySugar`..`TaskSugar`).
- Extend [`lib/lite/compiler/parser.lt`](lite://repo/lib/lite/compiler/parser.lt) and [`lib/lite/compiler/ast.lt`](lite://repo/lib/lite/compiler/ast.lt) so `#intrinsic(expr)` parses a typed `IntrinsicId` constant expression (`IntrinsicId.OpPlus`, contextual `.OpPlus`, or future plugin `GpuIntrinsic.ThreadIdxX`), rejecting unparameterized `#intrinsic` once migrated (except on the root `IntrinsicId` declaration itself).
- In `LiteCheck` + [`lib/lite/compiler/validate.lt`](lite://repo/lib/lite/compiler/validate.lt):
  - Recognize `IntrinsicId` declared in the target project's `lib/lite/intrinsic/id.lt` (maintaining strict `v0 → vx` stage separation — `v0` maps each bound `IntrinsicId` key to `v0`'s internal `CompilerIntrinsicKind` enum without coupling `v0`'s runtime enum to `v1`'s compiler source).
  - Enforce **uniqueness** (each `IntrinsicId` may be bound at most once per compilation) and **known-ID validation** (if target code binds an ID `v0` does not implement, emit `"compiler does not support intrinsic <id>"`).
  - Delete the hardcoded filename/symbol `isKnownIntrinsicDecl` string table in `LiteCheck` completely.

#### Step K1.2 — Migrate All `#intrinsic` Modules into Zero-External-Import `lib/lite/intrinsic/`
- Create focused, strictly acyclic modules under `lib/lite/intrinsic/` (importing **only** sibling files inside `lib/lite/intrinsic/`):
  - `lib/lite/intrinsic/id.lt` — open `distinct IntrinsicId` + static ID constants (0 imports)
  - `lib/lite/intrinsic/primitives.lt` — `Never`, `CompilerInt`, `RawUnit`, `RawBool`, `RawByte`, `RawInt`, `IntegerBits<BITS>`, `FloatBits<BITS>`, `SimdBus<BITS>`, `RawPtr<T>`, `RawArray<T, N>`, `TARGET_PTR_BITS`/`WORD_BITS`/`SIMD_BITS`, atomic CPU/float/SIMD ops
  - `lib/lite/intrinsic/mem.lt` — `ptrNull`, `ptrAdd`, `ptrDiff`, `ptrCast`, `ptrEq`, `addrOf`, `ptrLoad`, `ptrStore`, `memCopy`, `memMove`, `memZero`, `memCmp`, `dropInPlace`, `copyValue`
  - `lib/lite/intrinsic/target.lt` — `TARGET_OS`, `TARGET_ARCH`, `TARGET_FREESTANDING` (returning raw byte payload / `RawBool` — zero import of `type/string`!)
  - `lib/lite/intrinsic/control.lt` — `trap`, `compileError`
  - `lib/lite/intrinsic/lifecycle.lt` — `Init`, `Move`, `Copy`, `Drop<U>`
  - `lib/lite/intrinsic/meta.lt` — `Type`, `Enum` (expanded in `Stage K3`)
  - `lib/lite/intrinsic/coro.lt` — `Coro<Y, In, R>`, `Coro.resume`, `impl Coro as Drop`
  - `lib/lite/intrinsic/format.lt` — minimal raw `float32ToBytes` / `float64ToBytes` (or `float32ToText` decomposed to raw byte buffer with zero `type/string` import!)
- Update VFS bundling in [`tools/src/bootstrap.lts`](lite://repo/tools/src/bootstrap.lts) from `addTree('lib/internal')` to `addTree('lib/lite/intrinsic')` (plus `lib/core/internal` and `lib/type/internal`).

#### Step K1.3 — Relocate Non-Intrinsic Helpers & Delete `lib/internal/` Completely
- Move `lib/internal/alloc.lt` → `lib/core/internal/alloc.lt` (protected by `m.restrictPath("core/internal/**", ["core/**", "type/**"])` in `lib/lite.lt`).
- Move `lib/internal/sso-string.lt` & `lib/internal/pure-containers.lt` → `lib/type/internal/` (protected by `m.restrictPath("type/internal/**", ["type/**"])` in `lib/lite.lt`).
- Update all imports across `lib/type/*`, `lib/core/*`, and `lib/tests/*` from `"internal/..."` to `"lite/intrinsic/..."`, `"core/internal/..."`, or `"type/internal/..."`.
- **Delete `lib/internal/` completely** (`0` files remaining).

#### Step K1.4 — Residual Intrinsic Decomposition Audit
- Audit every remaining function in `lib/lite/intrinsic/*.lt` to ensure no high-level composite container/string/formatting operation remains baked into the compiler; break down any composite operation into atomic hardware/memory primitives composable in pure Lite (just like `SignedInt32` composes `IntegerBits<32>` + `intAddWrap` + `signedIntAddOverflow`).

#### `Gate K1`
- `lib/internal/` does not exist.
- `lib/lite/intrinsic/` has **0** imports from outside `lib/lite/intrinsic/`.
- `isKnownIntrinsicDecl` hardcoded string table is deleted; duplicate or unknown `#intrinsic(IntrinsicId.X)` bindings fail cleanly.
- Full 3-backend test sweep passes across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

### Stage K2 — Zero Bare-Name Interface Checks (`IntrinsicId` Identity), Non-`pub` Interface Members & `#sealed` Interfaces (`Steps K2.1–K2.4`, `Gate K2`)

Move every compiler-recognized syntax-sugar interface into `lib/lite/intrinsic/` with `#intrinsic(IntrinsicId.X)`, retire `#protected` in favor of uniform `pub`/non-`pub` interface members + `#sealed` interfaces, ensure uniform optional `<...>` inference on `impl`, and purge all ~172 bare string-name interface checks from the compiler.

#### Step K2.1 — Retire `#protected`: Uniform `pub`/Non-`pub` Interface Members & `#sealed` Interfaces
- **Uniform `pub` vs. non-`pub` on interface members (matching `record` fields):**
  - `pub` member (`pub add: fn(self: Self, rhs: Rhs): Out;`): implementable AND publicly callable.
  - non-`pub` member (`fromString: fn(comptime raw: String): Self;`, `drop: fn(self: mut Self): U #intrinsic(.LifecycleDropFn);`): implementable by any module that can see the interface; callable **only** inside the interface's defining module (and by the compiler when also marked `#intrinsic(...)`).
  - Migrate existing public interface methods across `lib/` to explicit `pub` so `record` and `interface` follow the exact same private-by-default rule.
- **Add `#sealed` attribute for interfaces (usable by BOTH `lib/lite/intrinsic/` and ordinary user libraries!):**
  - `pub Enum := interface #sealed #intrinsic(.MetaEnum) {};`
  - `pub Move := interface #sealed #intrinsic(.LifecycleMove) {};`
  - `pub JsonScalar := interface #sealed {};` *(user library example: only `json.lt` can `impl` it, everyone can use it as a type/bound!)*
  - Reject any `impl` of a `#sealed` interface outside its defining module (and reject all non-compiler `impl`s when also marked `#intrinsic(...)`).
- **Retire `#protected` completely** from parser, `ast.lt` (`ATTR_PROTECTED`), `check*.lt`, `docgen.lt`, and `lsp.lt`.
- **Uniform optional `<...>` on `impl`:** Verify (and complete if missing) that `pub impl List<T> as Iterable<T, ListIter<T>> { ... };` infers `<T>` cleanly from the target/interface just like `default`, reserving explicit `impl<...>` for defaults or extra bounds.

#### Step K2.2 — Move ALL Syntax-Sugar Interfaces into `lib/lite/intrinsic/` (Zero External Imports)
- Declare all compiler-dispatched syntax-sugar interfaces inside `lib/lite/intrinsic/` using parameterized carrier types (Law 5 — zero external imports!):
  - `lib/lite/intrinsic/ops.lt`:
    - `Plus<Rhs, Out>` (`IntrinsicId.SugarPlus`), `Minus<Rhs, Out>`, `Mul<Rhs, Out>`, `Div<Rhs, Out>`, `FloorDiv<Rhs, Out>`, `Rem<Rhs, Out>`, `FloorRem<Rhs, Out>`, `Pow<Rhs, Out>`, `Neg<Out>`
    - `Equatable<B>` (`IntrinsicId.SugarEquatable`), `Comparable<Ord>` (`IntrinsicId.SugarComparable`)
  - `lib/lite/intrinsic/index.lt`:
    - `IndexGet<K, V>` (`IntrinsicId.SugarIndexGet`), `IndexSet<K, V, U>` (`IntrinsicId.SugarIndexSet`), `IndexModify<K, V>` (`IntrinsicId.SugarIndexModify`)
  - `lib/lite/intrinsic/iter.lt`:
    - `Iterator<T, Opt>` (`IntrinsicId.SugarIterator`), `Iterable<T, I, Opt>` (`IntrinsicId.SugarIterable`)
  - `lib/lite/intrinsic/coro.lt`:
    - `Resumable<Y, In, R, S>` (`IntrinsicId.SugarResumable`), `Awaitable<Y, In, R, C, S>` (`IntrinsicId.SugarAwaitable`), `Yieldable<Y, In, R, C, S>` (`IntrinsicId.SugarYieldable`)
  - `lib/lite/intrinsic/format.lt` & `lib/lite/intrinsic/error.lt`:
    - `Formattable<Str>` (`IntrinsicId.SugarFormattable`), `ToError<Err>` (`IntrinsicId.SugarToError`)
- Re-export concrete stdlib shapes in `lib/type/*` via transparent `alias` (zero breaking changes to any user code!):
  - `lib/type/lifecycle.lt`: `pub { Init, Move, Copy } := import "lite/intrinsic/lifecycle"; pub Drop := alias intr.Drop<Unit>;`
  - `lib/type/ops.lt`: `pub { Plus, Minus, Mul, Div, FloorDiv, Rem, FloorRem, Pow, Neg } := import "lite/intrinsic/ops"; pub Equatable := alias intr.Equatable<Bool>; pub Comparable := alias intr.Comparable<Ordering>; pub IndexSet := alias<K: Type, V: Type> intr_idx.IndexSet<K, V, Unit>;`
  - `lib/type/iterable.lt`: `pub Iterator := alias<T: Type> intr_iter.Iterator<T, Option<T>>; pub Iterable := alias<T: Type, I: Type<Iterator<T>>> intr_iter.Iterable<T, I, Option<T>>;`
  - `lib/type/resumable.lt`: `pub Resumable := alias<Y: Type, In: Type, R: Type> intr_coro.Resumable<Y, In, R, Step<Y, R>>;` (and `Awaitable`, `Yieldable`)
  - `lib/type/formattable.lt`: `pub Formattable := alias intr_fmt.Formattable<String>;`
  - `lib/type/error.lt`: `pub ToError := alias intr_err.ToError<Error>;`

#### Step K2.3 — Purge All Bare Interface-Name String Checks Across the Compiler
- Attach `intrinsicId: CompilerIntrinsicKind` to `TyDesc`, `DeclSym`, and `ImplEntry` in `LiteCheck` and `LowerCtx`, propagating it across `pub { ... } := import ...` re-exports and transparent `alias` resolution.
- Replace every bare string-name check across `check*.lt`, `lower*.lt`, and `validate.lt` with `intrinsicId` comparisons:
  - Lifecycle: `Drop`, `Copy`, `Init`, `Move` (drop tracking, move-only analysis, `coroInDropOrFinally`, cleanup emission, copy synthesis)
  - Operators: `Plus`, `Minus`, `Mul`, `Div`, `FloorDiv`, `Rem`, `FloorRem`, `Pow`, `Neg`, `Equatable`, `Comparable`
  - Indexing: `IndexGet`, `IndexSet`, `IndexModify`
  - Iteration & coroutines: `Iterable`, `Iterator`, `Resumable`, `Awaitable`, `Yieldable`
  - Formatting & fallibles: `Formattable`, `ToError`
- **Canonical `Ordering` / `Option` / `Result` / `Step` protocol bridges (Locked — Approach B, 2026-12-05):** Eliminate bare `"Ordering"` / `"Some"` / `"None"` / `"Step"` variant-name matching via **double-staged `#intrinsic(IntrinsicId.*)` hook bridges** (exact mirror of `FromRawStringLiteral` ↔ `FromStringLiteral`): `lib/lite/intrinsic/` defines `RawComparable` (`-> RawInt` `-1/0/1`), `RawIterator<T>` (`-> (hasMore: RawBool, value: T)`), and `RawResumable<Y, In, R>` (`-> (isDone: RawBool, yielded: Y, returned: R)`), while `Ordering`, `Option<T>`, `Result<T, E>`, and `Step<Y, R>` remain 100% pure-Lite enums in `lib/type/` bridged privately via `#inline(always)` `impl Comparable as RawComparable`, `impl<T> Iterator<T> as RawIterator<T>`, and `impl<Y, In, R> Resumable<Y, In, R> as RawResumable<Y, In, R>` — allowing custom `no_std` libraries to define and bridge their own `Option`/`Result`/`Step`/`Ordering` types cleanly.

#### Step K2.4 — "Water-Droplet `Drop`", Non-`pub` Hook & `#sealed` Interface Regression Suite
- Add `lib/tests/compiler/codegen/intrinsic-identity-isolation.test.lts` defining local user interfaces named `Drop` (water droplet), `Copy`, `Plus`, `IndexGet`, `IndexSet`, `IndexModify`, `Equatable`, `Comparable`, `Iterable`, `Iterator`, `Resumable`, `Formattable`, and `Enum`:
  - Assert implementing user `Drop` does **not** trigger scope-exit destruction or move-only restrictions;
  - Assert implementing user `Plus` / `IndexGet` / `Iterable` does **not** trigger `+` / `[]` / `loop as` desugaring;
  - Assert simultaneously importing real stdlib `Drop` / `Plus` under an alias works side-by-side with user `Drop` / `Plus` in the same module;
  - Assert a non-`pub` method on a user framework interface allows external `impl`, allows calls inside the defining module, and rejects direct calls from outside the defining module;
  - Assert a `#sealed` user interface (`pub JsonScalar := interface #sealed {};`) allows external use as a type/bound, allows `impl` inside its defining module, and rejects external `impl`.

#### `Gate K2`
- `0` bare interface-name string checks for special interfaces remain anywhere in `lib/lite/compiler/`.
- `intrinsic-identity-isolation.test.lts` + all operator, indexing, iterable, resumable, and lifecycle suites pass across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

### Stage K3 — Expanded Meta Reflection (`lib/lite/intrinsic/meta.lt`, Batches 1–2) (`Steps K3.1–K3.3`, `Gate K3`)

Establish the complete canonical meta-type and structural category interface hierarchy in `lib/lite/intrinsic/meta.lt`, unlocking `T: Type<Record>` / `T: Type<Enum>` / `T: Type<Tuple>` / `T: Type<Union>` / `T: Type<Distinct<Base>>` bounds and zero-overhead layout/structural introspection.

#### Step K3.1 — Batch 1: Core Metatype & Structural Category `#sealed #intrinsic` Interfaces
- Expand `lib/lite/intrinsic/meta.lt` (0 external imports!):
  - `pub Type := distinct #intrinsic(IntrinsicId.MetaType);`
  - Category marker interfaces (`#sealed #intrinsic(...)`, compiler-satisfied automatically for every matching type kind, non-implementable by users):
    - `pub Enum := interface #sealed #intrinsic(IntrinsicId.MetaEnum) {};`
    - `pub Record := interface #sealed #intrinsic(IntrinsicId.MetaRecord) {};`
    - `pub Tuple := interface #sealed #intrinsic(IntrinsicId.MetaTuple) {};`
    - `pub Union := interface #sealed #intrinsic(IntrinsicId.MetaUnion) {};`
    - `pub Distinct := interface<Base: Type> #sealed #intrinsic(IntrinsicId.MetaDistinct) {};`
    - `pub Array := interface #sealed #intrinsic(IntrinsicId.MetaArray) {};`
    - `pub Function := interface #sealed #intrinsic(IntrinsicId.MetaFunction) {};`
    - `pub Interface := interface #sealed #intrinsic(IntrinsicId.MetaInterface) {};`
  - Zero-external-import raw reflection intrinsics:
    - `typeBitSize<T>() -> RawInt`, `typeByteSize<T>() -> RawInt`, `typeByteAlign<T>() -> RawInt`, `typeNameRaw<T>() -> RawStringBytes`
    - `enumNameRaw<E: Type<Enum>>(e: E) -> RawStringBytes`, `enumValueRaw<E: Type<Enum>>(e: E) -> RawInt`
- Update [`lib/type/meta.lt`](lite://repo/lib/type/meta.lt) to re-export all meta types/interfaces and expose user-facing `Int` / `String` computed properties (`Type.bitSize`, `Type.byteSize`, `Type.byteAlign`, `Type.name`, `Enum.name`, `Enum.value`) in pure Lite.

#### Step K3.2 — Batch 2: Structural Introspection Counts & `Distinct<Base>` Support
- Add compile-time structural introspection intrinsics in `lib/lite/intrinsic/meta.lt` + pure-Lite properties in `lib/type/meta.lt`:
  - `Enum.variantCount: Int`
  - `Record.fieldCount: Int`
  - `Tuple.length: Int`
  - `Union.variantCount: Int`
  - `Array.length: Int`
- Wire `Distinct<Base>` satisfaction in `LiteCheck` & `LowerCtx`:
  - For any `D := distinct B;`, `D` satisfies `Distinct<B>` automatically (matching generic bounds like `impl<Base: Type<I>, D: Type<Distinct<Base>>> D as I`), and `cast<Base>(d)` / `cast<D>(b)` resolves cleanly inside generic functions bounded by `D: Type<Distinct<Base>>` with zero runtime overhead.
- *(Batch 3 — comptime field/variant iteration & generic structural derives — coordinates directly with [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md) `Stage S4`.)*

#### Step K3.3 — Meta Categories & `Distinct<Base>` Test Suite
- Add `lib/tests/compiler/codegen/meta-categories-and-distinct.test.lts` verifying:
  - Generic bounds `T: Type<Enum>`, `T: Type<Record>`, `T: Type<Tuple>`, `T: Type<Union>`, `T: Type<Distinct<Base>>`, `T: Type<Array>`, `T: Type<Function>`, `T: Type<Interface>` accept matching types and reject non-matching types;
  - Attempting `impl MyRec as Record {}` or `impl MyRec as Distinct<Int> {}` is rejected (`#sealed`);
  - `Type.name`, `Type.bitSize`, `Type.byteSize`, `Type.byteAlign`, `Enum.name`, `Enum.value`, `Enum.variantCount`, `Record.fieldCount`, `Tuple.length`, `Union.variantCount`, `Array.length` evaluate cleanly at both comptime and runtime across C11, Direct `.wasm`, and LiteVM;
  - Chained `distinct` (`Id := distinct String; StudentId := distinct Id;`) satisfies `Distinct<String>` / `Distinct<Id>` transitively for blanket `impl`s.

#### `Gate K3`
- All meta category bounds, layout/name/count properties, and `Distinct<Base>` generic `cast` tests pass across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

### Stage K4 — Value-Level `fn(comptime x: T)` Parameters & Zero-Overhead Comptime Guards (`Steps K4.1–K4.3`, `Gate K4`)

Support compile-time-known parameters inside regular runtime parameter lists (`fn(comptime x: T): R`) — distinct from `<...>` type/layout generics — so compile-time guards and constant parsing run per call site while residual runtime work shares **one** function without per-literal monomorphization bloat.

#### Step K4.1 — `comptime` Parameter Qualifier in Functions & Interface Methods
- Extend [`lib/lite/compiler/parser.lt`](lite://repo/lib/lite/compiler/parser.lt) and [`lib/lite/compiler/ast.lt`](lite://repo/lib/lite/compiler/ast.lt) to accept `comptime` on individual parameters in `fn(comptime x: T, y: U): R` and interface method signatures.
- In `LiteCheck` & `LiteMIR` lowering:
  - **Call-site check:** Every argument bound to a `comptime` parameter MUST be compile-time evaluable (literal, `comptime` binding, `const`, or another `comptime` param); passing a dynamic runtime value produces a clear compile error.
  - **Comptime block execution & evaporation:** Every `comptime { ... }` statement/expression inside the callee runs at compile time with the call site's `comptime` argument values:
    - Any `Unit`-returning `comptime { ... }` block executes at compile time (triggering `compileError(...)` on failure) and **emits 0 LMIR instructions** into runtime code.
    - Any value-returning `comptime { ... }` expression folds directly into a compile-time constant at the call site.
    - If the entire function body is pure `comptime` (e.g., `Email` literal constructor), the call folds straight into a constant value (0 runtime function calls!).
    - If the function has residual runtime statements using `x` as an ordinary value (e.g., `Path { raw = x }`), lower **one** single shared runtime function taking `x: T` (or inline it via `#inline(always)`) — **zero per-literal monomorphization explosion!**

#### Step K4.2 — `compileError` Intrinsic & Migration of Hardcoded Compiler Checks to Pure Lite
- Wire `pub compileError := fn(msg: RawStringBytes): Never #intrinsic(IntrinsicId.CompileError);` in `lib/lite/intrinsic/control.lt`, with a safe public wrapper `pub compileError := fn(comptime msg: String): Never` in `lib/type/` (or `$preload.lt`).
- Migrate hardcoded compile-time checks out of `LiteCheck` into pure Lite `comptime { ... }` blocks:
  - `bitCast<From, To>` equal-`bitSize` check (`if From.bitSize =!= To.bitSize { compileError(...); }`),
  - `Simd<T, N>` valid lane-count / register-width checks,
  - Integer width/range guards (preparing `Stage K5` pure-Lite literal bounds!).

#### Step K4.3 — `fn(comptime ...)` & Comptime-Guard Test Suite
- Add `lib/tests/compiler/codegen/comptime-value-params.test.lts` verifying:
  - Passing a runtime variable to `fn(comptime x: Int)` fails at compile time;
  - `Unit`-returning `comptime { if x < 0 { compileError("negative"); } }` rejects `-1` at compile time and emits **0** runtime checks in `--dump-lmir` for valid calls;
  - Pure-comptime body folds to a constant record in C11 / `.wasm` / LiteVM;
  - Calling a function with residual runtime body on 20 distinct comptime literals emits **at most 1** runtime function symbol in LMIR (zero monomorphization bloat!).

#### `Gate K4`
- `comptime-value-params.test.lts` passes across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM, with `--dump-lmir` asserting both `Unit` `comptime` evaporation and single-function sharing.

---

### Stage K5 — Opaque Raw Literal Payloads, Double-Staged `From*Literal` & Polymorphic Inference (`Steps K5.1–K5.4`, `Gate K5`)

Move every literal syntax (`"abc"`, `42`, `3.14`, `true`, `[1, 2, 3]`, `[0; N]`, `["k": v]`, `0..10`) onto canonical `#intrinsic` contracts in `lib/lite/intrinsic/literal.lt`, bridged cleanly to safe non-`pub`-hook `From*Literal` interfaces in `lib/type/literal.lt` with `Distinct<Base>` blanket propagation and polymorphic inference.

#### Step K5.1 — Opaque Non-Forgeable Raw Literal Payloads & Non-`pub` `#intrinsic` Hooks
- Create `lib/lite/intrinsic/literal.lt` (0 external imports!):
  - Opaque compiler-constructed `comptime` payload types (`#intrinsic(...)` with non-`pub` fields — **cannot** be constructed outside `lib/lite/intrinsic/literal.lt`; created solely from source literal tokens, guaranteeing valid `.rodata` UTF-8 pointers, exact counts, and static lifetimes):
    - `RawBoolLiteral` (`IntrinsicId.PayloadRawBoolLiteral`)
    - `RawIntLiteral` (`IntrinsicId.PayloadRawIntLiteral` — arbitrary-sign/64-bit value, extensible for 128-bit/BigInt raw digit accessors)
    - `RawFloatLiteral` (`IntrinsicId.PayloadRawFloatLiteral`)
    - `RawStringBytes` (`IntrinsicId.PayloadRawStringBytes` — read-only `.ptr: RawPtr<RawByte>` & `.len: RawInt` accessors inside `lib/lite/intrinsic/`)
  - Compiler-invoked `#intrinsic` raw literal interfaces with non-`pub` `#intrinsic(...)` static hooks (uncallable directly, just like `Drop.drop`):
    - `FromRawBoolLiteral` (`fromRawBool: fn(comptime raw: RawBoolLiteral): Self #intrinsic(...)`)
    - `FromRawIntegerLiteral` (`fromRawInt: fn(comptime raw: RawIntLiteral): Self #intrinsic(...)`)
    - `FromRawFloatingLiteral` (`fromRawFloat: fn(comptime raw: RawFloatLiteral): Self #intrinsic(...)`)
    - `FromRawStringLiteral` (`fromRawString: fn(comptime raw: RawStringBytes): Self #intrinsic(...)`)
    - `FromRawArrayLiteral<T, N>` (fixed-size `[0; N]` and fixed `[a, b, c]`)
    - `FromRawListLiteral<T>` (variable-length `[a, b, c]` — implemented by `List<T>`, **`Set<T>`**, `Slice<T>`, etc.!)
    - `FromRawMapLiteral<K, V>` (`["k": v]` / `["k" = v]`)
    - `FromRawRangeLiteral<T>` (`a..b`, `a..=b`)
  - **`RecordLiteral` (`{ a = 1, b = "hi" }`) — Explicit Two-Phase Model:** Unlike homogeneous literals (`"abc"`, `[1, 2, 3]`), record literals carry heterogeneous named fields with per-field types:
    - **Phase 1 (`Stage K5`):** Structural `record` literals (`Point { x = 1, y = 2 }` and contextual `{ x = 1, y = 2 }`) are governed directly by the canonical `MetaRecord` intrinsic contract in `lib/lite/intrinsic/meta.lt` (zero magic outside `lib/lite/intrinsic/`).
    - **Phase 2 (Post-`Plan 12` / Meta Batch 3):** Extensible `FromRecordLiteral` for custom non-record targets (`JsonValue`, `DataDoc`, config builders) once comptime heterogeneous field-tuple reflection lands.

#### Step K5.2 — Single Unified Raw-Literal Conversion Rule & Polymorphic Inference
- Implement ONE uniform rule in `LiteCheck` & `LiteMIR`:
  - Any `comptime` value of a `Raw*Payload` type — whether produced directly by a literal token (`"hi"`, `42`) OR held by an explicitly typed `comptime raw: RawStringBytes` parameter — converts cleanly to any target type `T` implementing the matching `FromRaw*Literal` contract by invoking `T`'s non-`pub` `#intrinsic(...)` hook!
  - **Polymorphic literal bindings & ambiguity detection:**
    - An unannotated binding `name := "Paris";` tracks a polymorphic literal constraint (`FromRawStringLiteral`).
    - If all uses constrain `name` to a single concrete type (`travelToCity(name)` → `CityId`, or `setGirlsName(name)` → `String`), `name` infers to that type with zero casts!
    - If uses demand conflicting concrete types (`travelToCity(name); setGirlsName(name);`), report a precise compile-time ambiguity diagnostic (`cannot infer unique type for string literal 'name': used as both CityId and String`).
- Implement **private** `impl ... as FromRaw*Literal` on stdlib types inside `lib/type/` (so raw payload types never leak into public stdlib APIs):
  - `Bool` (`FromRawBoolLiteral`),
  - `SignedInteger` / `UnsignedInteger` (`FromRawIntegerLiteral` with pure-Lite `comptime { if v < Self.MIN or v > Self.MAX { compileError(...); } }` bounds checking!),
  - `Floating` (`FromRawFloatingLiteral` + `FromRawIntegerLiteral`),
  - `String` (`FromRawStringLiteral` — zero-copy static `.rodata` construction!),
  - `Array<T, N>` (`FromRawArrayLiteral<T, N>`),
  - `List<T>`, `Set<T>`, `Slice<T>` (`FromRawListLiteral<T>`),
  - `Map<K, V>` (`FromRawMapLiteral<K, V>`),
  - `Range` (`FromRawRangeLiteral<Int>`).

#### Step K5.3 — Double-Staged Safe `From*Literal` Interfaces & `Distinct<Base>` Blanket Propagation
- Create `lib/type/literal.lt` exposing safe, user-implementable interfaces using non-`pub` hook methods (zero `RawPtr`, zero `#intrinsic` needed by users!):
  ```lite
  pub FromStringLiteral := interface {
      fromString: fn(comptime raw: String): Self; // non-pub: anyone can impl, only literal.lt can call!
  };

  // Private interface-to-interface bridge inside lib/type/literal.lt:
  impl FromStringLiteral as FromRawStringLiteral {
      fromRawString := fn(comptime raw: RawStringBytes): Self #inline(always) {
          str: String := raw;   // Uses the exact same unified RawStringBytes -> String rule! Stays comptime!
          Self.fromString(str)
      };
  };
  ```
  *(With matching safe double-staged interfaces for `FromIntegerLiteral`, `FromFloatingLiteral`, `FromBoolLiteral`, `FromListLiteral<T>`, `FromArrayLiteral<T, N>`, `FromMapLiteral<K, V>`, `FromRangeLiteral<T>`.)*
- Add pure-Lite blanket `impl`s over `Distinct<Base>` (from `Stage K3`) so `distinct` chains propagate literal constructors automatically without blindly inheriting arbitrary methods or operators:
  - `Id := distinct String; StudentId := distinct Id;` → automatically gets string-literal construction!
  - `CityId := distinct String;` → automatically gets string-literal construction!
  - `UserId := distinct Int;` → automatically gets integer-literal construction (`comptime` bounds-checked!) while `UserId * UserId` stays rejected!
  - Explicit user `impl MyDistinct as FromStringLiteral` overrides the blanket when custom validation (e.g., `NonEmptyName`) is desired.

#### Step K5.4 — Literal Protocols, Ambiguity & Comptime Domain Parsing Suite
- Add `lib/tests/compiler/codegen/literal-protocols-and-comptime-parse.test.lts` verifying:
  - `b: Byte := 255;` passes; `bad: Byte := 300;` fails at compile time via pure-Lite `comptime` bounds check;
  - `CityId := distinct String;` with `name := "Paris";`:
    - `travelToCity(name)` compiles as `CityId`;
    - `setGirlsName(name)` compiles as `String`;
    - `travelToCity(name); setGirlsName(name);` fails with ambiguity diagnostic;
  - Chained `StudentId := distinct Id;` constructs cleanly from `"S-1042"`;
  - `Set<Int> := [1, 2, 3]`, `Array<Int, 3> := [1, 2, 3]`, `Slice<Int> := [1, 2, 3]`, `List<Int> := [1, 2, 3]` all work from `[1, 2, 3]`;
  - `Email` (`record { local, domain, tld }`) sharing ONE `Email.parse(text: String): Email!` between runtime `Email.parse(dynStr)` and compile-time `FromStringLiteral`:
    - `e: Email := "alice@lite.dev";` compiles to a pre-parsed constant record with zero runtime parsing;
    - `bad: Email := "alice@localhost";` fails at compile time with `Email.parse`'s error message;
  - Direct calls to `Email.fromString(...)` or `String.fromRawString(...)` from outside their defining modules are rejected (non-`pub` interface hook);
  - Interpolated runtime strings (`"hi {dyn}"`) do NOT satisfy `comptime` `FromStringLiteral` on `Email`.

#### `Gate K5`
- All literal protocols, `Byte`/`Int*` pure-Lite bounds checks, `CityId`/`StudentId` inference & ambiguity checks, `Set` inline literals, and `Email`/`Color` comptime parsing tests pass across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

### Stage K6 — Parameterized `default ... as ...` Sugar Bindings in `$preload.lt` (`Steps K6.1–K6.4`, `Gate K6`)

Eliminate the final piece of compiler knowledge about `lib/type/*`: unconstrained literal fallbacks and type-position sugars (`[T; N]`, `[T]`, `T?`, `T!`, `gen`, `task`) resolve purely through parameterized `default` declarations in `$preload.lt` (or module scope), using Lite's locked **`pub default Concrete as Interface;`** grammar (with optional `<...>` header when declaring defaults/bounds — mirroring `pub impl Concrete as Interface;`, with zero `:=` / `=` / `alias` misuse and **zero `#intrinsic` syntax in `$preload.lt`**).

> [!NOTE]
> **Locked `Stage K6` Choices (2026-12-05):**
> 1. **Grammar:** `pub default Concrete as Interface;` with optional `<...>` header, parameter inference from `Interface`, and unconstrained-parameter rejection.
> 2. **Scope:** `$preload.lt` + module top-level only.
> 3. **`[T]` type sugar:** `SliceSugar<T>` (`IntrinsicId.SugarSliceType`) implemented by both `Slice<T>` and `List<T>`; standard `lib/$preload.lt` defaults `[T]` to `Slice<T>` (overridable to `List<T>` or any custom slice-like type), while unconstrained `[1, 2, 3]` value literals default to `List<T>` via `ListLiteral<T>`.

#### Step K6.1 — Canonical Type-Sugar Interfaces in `lib/lite/intrinsic/sugar.lt` & Public Re-Exports in `lib/type/sugar.lt`
- Declare `#intrinsic(IntrinsicId.Sugar*Type)` interfaces in `lib/lite/intrinsic/sugar.lt` (0 external imports!):
  ```lite
  pub ArraySugar  := interface<T: Type, N: RawInt> #intrinsic(IntrinsicId.SugarArrayType)  {}; // backs [T; N]
  pub SliceSugar  := interface<T: Type>            #intrinsic(IntrinsicId.SugarSliceType)  {}; // backs [T] (impl'd by Slice<T> & List<T>)
  pub OptionSugar := interface<T: Type>            #intrinsic(IntrinsicId.SugarOptionType) {}; // backs T?
  pub ResultSugar := interface<T: Type, E: Type>   #intrinsic(IntrinsicId.SugarResultType) {}; // backs T! / T ! E
  pub GenSugar    := interface<Y: Type, R: Type>   #intrinsic(IntrinsicId.SugarGenType)    {}; // backs gen
  pub TaskSugar   := interface<R: Type>            #intrinsic(IntrinsicId.SugarTaskType)   {}; // backs task
  ```
- Re-export them publicly in `lib/type/sugar.lt` (which has `Capability.IntrinsicImport` via `lib/lite.lt`) so `$preload.lt` and user projects never import `lib/lite/intrinsic/` directly, and add pure-Lite `pub impl ... as *Sugar` conformances on `Array`, `List`/`Slice`, `Option`, `Result`, `Gen`, `Task`.

#### Step K6.2 — Parameterized `default ... as ...` Declarations in Parser, `LiteCheck`, & `lib/$preload.lt`
- Parse and type-check `pub default Concrete as Interface;` (with optional explicit `pub default<...> Concrete as Interface;` header when providing parameter defaults or extra bounds):
  - Resolve `Interface` lexically (`$preload.lt` → `type/sugar.lt` / `type/literal.lt` → `lite/intrinsic/*`) and read its canonical `IntrinsicId` (never bare string names!).
  - **Parameter inference & bound-parameter soundness:** When `<...>` is omitted, infer unbound type/const parameter names (`T`, `N`, `K`, `V`, `R`, …) straight from `Interface`'s own declared parameter list (`pub default MySpecialArray<N, T, ArenaAllocator> as ArraySugar<T, N>;`). When an explicit `<...>` header is provided (e.g., `pub default<T, E = AppError> Result<T, E> as ResultSugar<T, E>;`), enforce that every parameter in `<...>` appears in `Interface<...>` (rejecting stray unbound parameters).
  - Verify static conformance at the `default` declaration site (`Concrete` MUST implement `Interface`, rejecting e.g. `default Int as StringLiteral;`).
- Populate [`lib/$preload.lt`](lite://repo/lib/$preload.lt) with standard defaults (zero `#intrinsic`, zero `lite/intrinsic/` imports; `lib/type/literal.lt` publicly re-exports `BoolLiteral`..`RangeLiteral` backed by `FromRaw*Literal` so `String`/`Int`/`Bool` satisfy them directly with zero circularity while user types implement the safe double-staged `From*Literal` interfaces):
  ```lite
  pub default Bool as BoolLiteral;
  pub default Int as IntegerLiteral;
  pub default Float as FloatingLiteral;
  pub default String as StringLiteral;
  pub default Array<T, N> as ArrayLiteral<T, N>;
  pub default List<T> as ListLiteral<T>;
  pub default Map<K, V> as MapLiteral<K, V>;
  pub default Range as RangeLiteral<Int>;

  pub default Array<T, N> as ArraySugar<T, N>;
  pub default Slice<T> as SliceSugar<T>; // overridable to List<T> or custom slice-like types
  pub default Option<T> as OptionSugar<T>;
  pub default<T, E = Error> Result<T, E> as ResultSugar<T, E>;
  pub default<Y, R = Unit> Gen<Y, R> as GenSugar<Y, R>;
  pub default Task<R> as TaskSugar<R>;
  ```

#### Step K6.3 — Delete All Residual Hardcoded `lib/type/*` Lookups in the Compiler
- Route every unconstrained literal fallback (`x := "hello"`, `xs := [1, 2, 3]`, `n := 42`, `r := 0..10`) and every type-position sugar (`[T; N]`, `[T]`, `T?`, `T!`, `gen`, `task`) strictly through active `default` bindings.
- Under `--no-preload` (no active `default` bindings):
  - Annotated / constrained literals (`x: MyStr := "hello"`) still work cleanly;
  - Unconstrained literals (`x := "hello"`) emit a clear diagnostic asking for an explicit type annotation or `default` binding — zero secret stdlib fallback!
- Delete every remaining hardcoded `"type/int.lt"`, `"type/string.lt"`, `"type/list.lt"`, `"type/option.lt"`, `"type/error.lt"`, `"type/resumable.lt"` fallback lookup in `lib/lite/compiler/`.

#### Step K6.4 — Custom `$preload.lt` & Parameterized `default` Test Suite
- Add `lib/tests/compiler/codegen/default-sugar-bindings.test.lts` verifying:
  - Standard `$preload.lt` defaults across all literal kinds and type sugars;
  - Custom `$preload.lt` binding `ArraySugar<T, N>` to `MySpecialArray<N, T, ArenaAllocator>` (parameter reordering + allocator currying!) and `ResultSugar<T, E = AppError>` (`T!` using `AppError`);
  - Module-local `default` override inside one module without affecting sibling modules;
  - `--no-preload` clean diagnostics on unconstrained literals while annotated custom literal types pass;
  - Compile-time rejection of invalid `default` bindings (binding a type that does not satisfy the target sugar contract).

#### `Gate K6`
- Zero hardcoded `lib/type/*` fallback lookups remain in `lib/lite/compiler/`.
- `default-sugar-bindings.test.lts` + full empty-preload isolation suite pass across C11 `-O3 -Werror`, Direct `.wasm`, and LiteVM.

---

### Stage K7 — Permanent Cleanliness Audits, Plugin/FFI Readiness, Living Docs & 3-Gen Seed Promotion (`Steps K7.1–K7.3`, `Gate K7`)

Lock every invariant permanently in CI audit suites, sync all living documentation, and promote verified 3-generation bootstrap seeds in a dedicated atomic commit.

#### Step K7.1 — Permanent Repo-Wide Cleanliness & Boundary Audits
- Upgrade [`lib/tests/compiler/codegen/intrinsic-audit.test.lts`](lite://repo/lib/tests/compiler/codegen/intrinsic-audit.test.lts), [`lib/tests/compiler/codegen/zero-magic-audit.test.lts`](lite://repo/lib/tests/compiler/codegen/zero-magic-audit.test.lts), and `compiler-hygiene-audit.test.lts` to permanently enforce:
  1. `lib/internal/` does not exist (`0` files).
  2. `0` `#intrinsic` tokens anywhere outside `lib/lite/intrinsic/` (excluding compiler & tests).
  3. `lib/lite/intrinsic/` has **`0`** imports from outside `lib/lite/intrinsic/`.
  4. `0` hardcoded bare interface-name checks (`"Drop"`, `"Copy"`, `"Init"`, `"Move"`, `"Plus"`, `"Minus"`, `"IndexGet"`, `"IndexSet"`, `"IndexModify"`, `"Equatable"`, `"Comparable"`, `"Iterable"`, `"Iterator"`, `"Resumable"`, `"Awaitable"`, `"Yieldable"`, `"Formattable"`, `"ToError"`) in `lib/lite/compiler/`.
  5. `0` hardcoded `lib/type/` / `lib/core/` caller allowlists or fallback lookups in `lib/lite/compiler/`.
  6. `lib/lite.lt` explicitly declares its own `restrictPaths` and `grants`.
  7. Every function in `lib/lite/compiler/*.lt` remains `≤ 250 lines` (preserving Plan 11 `Stage D5`'s budget).

#### Step K7.2 — Living Documentation Sync
- Update all affected living docs (strictly `lite://` links):
  - [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md) (register `Plan 13`, update `#intrinsic` boundary section to `lib/lite/intrinsic/` + `IntrinsicId` + `lite.lt` grants),
  - [`docs/compiler/internals/lite-check.md`](lite://repo/docs/compiler/internals/lite-check.md),
  - [`docs/composition-and-interfaces.md`](lite://repo/docs/composition-and-interfaces.md) (uniform `pub`/non-`pub` interface members, `#sealed` interfaces, retirement of `#protected`, `Distinct<Base>`, `*Literal` contracts),
  - [`docs/type-aliases.md`](lite://repo/docs/type-aliases.md) (`Distinct<Base>` & `distinct` blanket `impl` model),
  - [`docs/packages-and-preload.md`](lite://repo/docs/packages-and-preload.md) (`restrictPaths`, `grants`, parameterized `default` bindings in `$preload.lt`),
  - [`docs/decisions-and-open-questions.md`](lite://repo/docs/decisions-and-open-questions.md), [`docs/implementation-status.md`](lite://repo/docs/implementation-status.md), and [`lib/README.md`](lite://repo/lib/README.md).
- Run `./bin/lite docs --check` and confirm 100% link validity.

#### Step K7.3 — Dedicated Atomic 3-Gen Bootstrap Seed Promotion & Full Gate
- Run `./bin/lite bootstrap promote` and commit updated `bootstrap/compiler.c` and `bootstrap/compiler.wasm` in their own **dedicated atomic commit** (never mixed with compiler/stdlib edits).
- Run full cross-target verification:
  - `./bin/lite bootstrap verify` (byte-exact 3-generation convergence on C11 `-std=c11 -O3 -Wall -Wextra -Werror`, Direct `.wasm`, and cross-bootstrap),
  - `./bin/lite test --full`,
  - `node --test site/features.test.ts site/build.test.ts`, LSP tests, grammar tests, and `./bin/lite docs --check`.

#### `Gate K7` (Final)
- 3-generation fixed point verified across C11, Direct `.wasm`, and cross-bootstrap.
- Every audit guard (`intrinsic-audit`, `zero-magic-audit`, `compiler-hygiene-audit`), all `K0–K6` suites, existing Plan 5–11 suites, site builds, and `./bin/lite docs --check` are 100% green.

---

## 5. Verification & Touch Matrix

| Stage | Primary Target Files | Dedicated Test Suite(s) | Verification Gate |
|---|---|---|---|
| `K0` | `lib/lite/manifest.lt`, `lib/lite/project.lt`, `lib/lite.lt`, `lib/lite/compiler/{driver,pkg,check*,lsp}.lt`, `lib/lite/docgen.lt` | `manifest-access-and-grants.test.lts` | `0` hardcoded `lib/core/` / `lib/type/` allowlists; C11/WASM/LVM + LSP + docgen |
| `K1` | `lib/lite/intrinsic/{id,primitives,mem,target,control,lifecycle,meta,coro,format}.lt`, `lib/core/internal/alloc.lt`, `lib/type/internal/{sso-string,pure-containers}.lt`, `tools/src/bootstrap.lts`, `parser.lt`, `ast.lt`, `check*.lt`, `validate.lt` | `intrinsic-boundary.test.lts`, `litemir.test.lts` | `lib/internal/` deleted; `0` external imports in `lib/lite/intrinsic/`; `isKnownIntrinsicDecl` deleted |
| `K2` | `lib/lite/intrinsic/{ops,index,iter,coro,format,error}.lt`, `lib/type/{lifecycle,ops,iterable,resumable,formattable,error}.lt`, `lib/lite/compiler/{check*,lower*,validate}.lt` | `intrinsic-identity-isolation.test.lts` | `0` bare interface-name checks; water-droplet `Drop` isolated; `#protected` retired for non-`pub` + `#sealed` |
| `K3` | `lib/lite/intrinsic/meta.lt`, `lib/type/meta.lt`, `lib/lite/compiler/{check*,lower*}.lt` | `meta-categories-and-distinct.test.lts` | All meta category bounds, layout/name/count properties, and `Distinct<Base>` work across C11/WASM/LVM |
| `K4` | `lib/lite/compiler/{parser,ast,check*,lower*,opt}.lt`, `lib/lite/intrinsic/control.lt`, `lib/type/{simd,int,uint}.lt` | `comptime-value-params.test.lts` | `Unit` `comptime` blocks evaporate in `--dump-lmir`; single shared runtime fn (zero bloat) |
| `K5` | `lib/lite/intrinsic/literal.lt`, `lib/type/{literal,bool,int,uint,float,string,array,list,map,set,slice,indexable}.lt`, `lib/lite/compiler/{check*,lower*}.lt` | `literal-protocols-and-comptime-parse.test.lts` | `Byte` bounds, `CityId`/`String` ambiguity, `StudentId` distinct chain, `Set` literal, `Email`/`Color` comptime parse |
| `K6` | `lib/lite/intrinsic/sugar.lt`, `lib/$preload.lt`, `lib/type/*`, `lib/lite/compiler/{parser,ast,check*,lower*}.lt` | `default-sugar-bindings.test.lts`, `empty-preload-identity.test.lts` | `0` hardcoded `lib/type/*` fallbacks; custom `$preload` + curried `MySpecialArray`/`AppError` pass |
| `K7` | `lib/tests/compiler/codegen/{intrinsic-audit,zero-magic-audit,compiler-hygiene-audit}.test.lts`, `docs/**`, `bootstrap/compiler.{c,wasm}` | Full `./bin/lite test --full` + `./bin/lite bootstrap verify` | 3-gen fixed point converged, all audit suites & `./bin/lite docs --check` 100% green |

---

## 6. Future Extensions Naturally Unlocked (Post-`Plan 13`)

1. **Pluggable Compiler Intrinsics:** Because `#intrinsic(ProviderId.Variant)` takes a qualified typed ID and `Capability.PluginIntrinsic(name)` is already modeled in `lite.lt`, external compiler plugins (GPU shaders, autodiff, custom DSPs) plug in with zero syntax changes and full capability auditing.
2. **Strict Default-Deny FFI (`Capability.ExternFfi`):** Flipping `ExternFfi` from opt-in to strict default-deny across user projects & dependencies lets teams audit every C/WASM FFI surface in one place (`lite.lt`).
3. **Arbitrary-Precision Numeric Literals (`Int128` / `BigInt` / `Decimal`):** Extending `RawIntLiteral` / `RawFloatLiteral` accessors with digit-span inspection lets user `BigInt` and `Decimal` types parse arbitrarily large literals at `comptime` with zero compiler changes.
4. **Comptime Field/Variant Reflection (`Meta` Batch 3 + `Plan 12`):** Building field/variant comptime iteration on top of `meta.lt`'s `Record`, `Enum`, `Tuple`, `Union` unlocks pure-Lite generic `Serializable`, `Debug`, `Equatable`, and `Hashable` derives with zero macros.
