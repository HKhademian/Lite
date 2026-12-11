# Decisions and open questions

Dated decision ledger. Use the [normative map](lite://doc/normative-pages)
for current rules and the [verification cases](lite://repo/language/verifications/README.md)
for evidence of compiler behavior. Entries below retain the decisions and
expectations at their recorded checkpoints.

## `Wave 8` completion: Universal `#expr` attribute metadata, stdlib `Attribute<Target>` protocol, universal prefix `@tag`, and comptime Scope Meta reflection (`Topic 006`), 2026-12-06

Completed across `LiteCheck`, `LiteMIR`, `emit-c`, `emit-wasm`, `LiteVM`, `lsp`, `format`, `lint`, and 3-generation bootstrap verification (`Stages A0–A4`):

1. **Stdlib attribute protocol & built-in declarations (`Stage A0`):** Added canonical `Attribute<Target: Type>` (`#intrinsic(.AttrContract)`), `RepeatableAttribute` (`#intrinsic(.AttrRepeatable)`), target categories (`Field`, `Binding`, `Alias`, `Impl`, `Block`, `Control`, `AnyTarget`), and all 10 built-in compiler attributes (`#intrinsic`, `#inline`, `#packed`, `#overlap`, `#align`, `#extern`, `#export`, `#sealed`, `#no_niche`, `#pure`) as ordinary typed Lite records, comptime values, and constructor functions in [`lib/lite/intrinsic/attrs.lt`](lite://repo/lib/lite/intrinsic/attrs.lt), re-exported through [`lib/type/attrs.lt`](lite://repo/lib/type/attrs.lt) and [`lib/$preload.lt`](lite://repo/lib/$preload.lt).
2. **Universal P1 `#expr` attributes, multiplicity, target checking & `AttributePlacement` fmt/lint (`Stage A1`):** Every `#expr` is an ordinary comptime expression whose value type must implement `Attribute<Target>` for the attached declaration or construct; bare types (`#Route`), bare uncalled functions (`#inline`, `#makeRoute`), runtime locals/mutable `var`s, target mismatches, and duplicate non-repeatable attributes are rejected with `file:line` diagnostics. Deleted legacy `ast.ATTR_*` / `hasAttrName` / hardcoded `lsp.lt` attribute string tables (`Topic 011` Tier 4), and wired `FormatConfig.attributes` & `LintConfig.attributePlacement` (`.Preserve` / `.Leading` / `.Inline`).
3. **Universal prefix `@tag` & zero-footprint comptime Scope Meta reflection (`Stages A2–A3`):** Extended prefix `@tag` to any declaration (including file-level `@apiMod module<T> #...;`, functions, records, enums, interfaces, fields, variants, aliases, and blocks/control flow) and added pure-comptime Scope Meta queries (`.#AttrType`, `.#(mod.AttrType)`, `@tag.#AttrType`, `Entity.#AttrType`, `.getAttr<A>()`, `.tryGetAttr<A>()`, `.hasAttr<A>()`, `.listAttrOf<A>()`, `.attrs`) with zero runtime footprint when unqueried. Locked across C11 (`-Wall -Wextra -Werror`), Direct `.wasm`, and LiteVM in [`attribute-metadata-and-scope-meta.test.lts`](lite://repo/lib/tests/compiler/codegen/attribute-metadata-and-scope-meta.test.lts), [Declarations and assignment](lite://doc/declarations-and-assignment#attributes-and-declaration-metadata-expr), and [Tags and contexts](lite://doc/tags-and-contexts#universal-declaration-tags-and-scope-meta-attribute-reflection).

## `Wave 6` completion: Universal `alias` transparency (`Topic 007`) and generalized optional-scope `[Scope].symbol` + typed `#inline`/`#intrinsic` (`Topic 001`), 2026-12-06

Completed across `LiteCheck`, `LiteMIR`, `emit-c`, `emit-wasm`, `LiteVM`, `lsp`, `format`, and 3-generation bootstrap verification (`Stages U0–U3`):

1. **Universal `alias` transparency (`Topic 007`, `Stage U1`):** Eliminated wrapper-name `TyDesc` leaks across `Coro`/`Task`/`Flow`/`Gen`, `Module`, and `ModuleTemplate` aliases; collapsed split checker/lowerer alias tables into one unified canonical alias layer; unified inherent and external-module scoped extensions (`Alias.op` = `Target.op`) with selective-import canonical-type activation and `file:line` Zero Silent Ambiguity collision diagnostics; preserved private-target re-export and permission non-upgrade while rejecting computed expressions and place aliases (`alias p.x`). Locked in [`alias-transparency-audit.test.lts`](lite://repo/lib/tests/compiler/codegen/alias-transparency-audit.test.lts) and [Type aliases](lite://doc/type-aliases).
2. **Generalized optional-scope dot syntax `[Scope].symbol` (`Topic 001`, `Stage U2`):** Unified leading-dot resolution across expected-type scope sets (transparent `alias`, nominal `distinct` boundary, flattened unions, no-import-needed when expected type `E` sets scope, strict `pub` visibility on `.sym`) and active enclosing context-metadata scopes (`.fn`, `.value`, `.result`, `.count`, `.index`, `.item`, `.collected`), reporting `file:line` ambiguity diagnostics on every collision and eliminating silent untyped fallthrough.
3. **Typed `#inline(mode: InlineMode = .Hint)` and `#intrinsic(id: IntrinsicId)` (`Topic 001`, `Stage U2`):** Added `pub InlineMode := enum { Always; Hint; Never; }` in [`lib/lite/intrinsic/meta.lt`](lite://repo/lib/lite/intrinsic/meta.lt) (re-exported via [`lib/$preload.lt`](lite://repo/lib/$preload.lt)); routed both `#inline(...)` and `#intrinsic(...)` arguments through normal typed expression checking (`#inline(.Always/.Never/.Hint)`, `#intrinsic(.X)`), migrated all stdlib/tests/docs, and deleted all legacy `#inline(always|never|hint)` and raw-string `#intrinsic("...")` fallbacks. Locked in [`optional-scope-dot-syntax.test.lts`](lite://repo/lib/tests/compiler/codegen/optional-scope-dot-syntax.test.lts).

## `Plan 13` completion: Canonical `lib/lite/intrinsic/`, `IntrinsicId`, capability grants, `#sealed` + non-`pub` interface members, `fn(comptime x: T)`, `From*Literal`, and `$preload.lt` `default` bindings, 2026-12-06

Completed across `LiteCheck`, `LiteMIR`, `emit-c`, `emit-wasm`, `LiteVM`, `lsp`, `docgen`, and 3-generation bootstrap verification ([`canonical-intrinsic-architecture-plan.md`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md), `Stages K0–K7`, `Wave 4`):

1. **Symmetric manifest access policies & capability grants (`K0`):** `restrictPaths`, `grants` (`IntrinsicDecl`, `IntrinsicImport`, `ExternFfi`, `PluginIntrinsic`), and `allowDependencyCapabilities` in `lib/lite/manifest.lt` / `lib/lite/project.lt` / [`lib/lite.lt`](lite://repo/lib/lite.lt) govern stdlib and user packages identically, deleting hardcoded `lib/core/` and `lib/type/` allowlists.
2. **Single zero-external-import intrinsic namespace + open `distinct IntrinsicId` (`K1`):** Retired `lib/internal/` completely; moved all `#intrinsic(IntrinsicId.X)` declarations into [`lib/lite/intrinsic/`](lite://repo/lib/lite/intrinsic) backed by open string-keyed `IntrinsicId` (`lib/lite/intrinsic/id.lt`), relocating pure-Lite internal helpers to `lib/{core,type}/internal/`.
3. **Retire `#protected` for uniform `pub`/non-`pub` interface members + `#sealed` interfaces (`K2`):** Eliminated `#protected` across the compiler and stdlib; dispatched every lifecycle, operator, index, iteration, coroutine, format, and error hook strictly on canonical `IntrinsicId` so user types (e.g. a water-droplet `Drop`) never collide with compiler hooks.
4. **Expanded `#sealed` meta categories (`K3`):** Added `Type`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, `Interface` plus layout/name/count properties (`Type.name`, `Enum.variantCount`, `Record.fieldCount`, `Tuple.length`, `Union.variantCount`, `Array.length`).
5. **Value-level `fn(comptime x: T)` parameters & pure-Lite `compileError` (`K4`):** Call-site `comptime` evaluation with `Unit` comptime-block evaporation, single shared runtime function emission (zero literal bloat), and pure-Lite `compileError` + `bitCast` (`bitSize` guard).
6. **Opaque `Raw*Payload` types & double-staged `From*Literal` protocols (`K5`):** User domain types implement safe `From*Literal` with non-`pub` `comptime` hooks (compile-time domain parsing such as `Email`), `Distinct<Base>` propagates literal construction while isolating operators, and unannotated polymorphic literals detect conflicting target types (`CityId` vs `String`).
7. **Parameterized `pub default [<...>] Concrete as Interface;` bindings (`K6–K7`):** Routed all unconstrained literals and type sugars (`[T; N]`, `[T]`, `T?`, `T!`, `gen`, `task`) strictly through active `default` bindings in `$preload.lt` or module scope (supporting parameter reordering, allocator currying, and custom `ResultSugar` error defaults), emitted clean `--no-preload` diagnostics, deleted residual hardcoded `lib/type/*` fallbacks, and locked all 7 invariants permanently in `intrinsic-audit.test.lts`, `zero-magic-audit.test.lts`, and `compiler-hygiene-audit.test.lts`.

## `Plan 10 Stage O8` closeout: `#comptime` deferral, future IR backends, and permanent Deferred-Horizons Registry, 2026-12-05

Closing [`Plan 10 Stage O8`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) (`Stages O0–O7` shipped through `bd4a22bf`; remaining `O5`/`O3.5` pure-Lite cutovers executing in [`Plan 11 Stage D4`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md)) per [`plans-10-to-14-execution-roadmap.md`](lite://repo/docs/plans/plans-10-to-14-execution-roadmap.md):

1. **`#comptime` shorthand deferred (`O8.1`):** Keep explicit `comptime { ... }` blocks and value-level `fn(comptime x: T)` parameters (staged in [`Plan 13 Stage K4`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md)) as the canonical forms; do not add a `#comptime` attribute shorthand at this stage.
2. **Downstream native IR backends & `wasm64` deferred (`O8.2`):** Keep C11, Direct `.wasm` (`wasm32`), and Portable LiteVM as the three active backends through `Plans 11–14`. Record `--target wasm64` (`memory64`), pluggable LMIR backends (LLVM `.ll`, QBE `.ssa`, Cranelift `.clif`), and Dragonbox/Ryu `lt_f64_to_str` optimization as explicitly deferred future plans in the [Permanent Deferred-Horizons Registry](lite://doc/implementation-status#permanent-deferred-horizons-registry-plan-10-stage-o83).
3. **Permanent Deferred-Horizons Registry published (`O8.3`):** Every remaining deferred track from Plans 1–10 is now permanently indexed in [Implementation status](lite://doc/implementation-status#permanent-deferred-horizons-registry-plan-10-stage-o83) and cross-linked from [Compiler overview](lite://doc/compiler/overview), with `Module<Contract>`, record spread initialization, and `try { ... }` panic capture graduated into [`Plan 12`](lite://repo/docs/plans/type-spreads-and-composition-plan.md).

## Privacy, explicit receivers, `.fn(...)` recursion, assignment `mut`, and true de-magicification, 2026-12-05

Owner-confirmed language decisions and tracked follow-up scope (queued in [`Plan 11`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) and [`Plan 10 Stage O8`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md); compiler implementation pending unless noted):

1. **Assignments never take a leading `mut`; uniform `[idx]` mutation traversal:**
   - Direct assignments (`person.age = 2;`, `person.apples += 1;`, `p.m.decls[dId] = dn;`) never take a leading `mut` prefix; `mut` at expression sites is strictly a caller mutation grant for `mut T` / `mut Self` calls (`mut p.m.decls.setAt(dId, dn);`, `edit(mut person)`).
   - Leading `mut`/`var` on an assignment LHS must be rejected at compile time (superseding the permissive `Unary("mut")` unwrap in `checkAssignTarget` that caused `mut xs[i] = v` to be silently dropped in lowering).
   - Index traversal `[idx]` must propagate mutability uniformly like `.field` (`a[i].field = v`, `mut a[i].bump()`, `edit(mut a[i])`) on storage containers (`Array`, `List`, `Slice`, `Map`).
   - **Shared `get` / `set` / `modify` model across `property` and `IndexGet` / `IndexSet` / `IndexModify`:**
     - **Indexing splits into 3 granular interfaces** in `lib/type/ops.lt` mirroring `property` 1-to-1:
       - `IndexGet<K, V>` (`get: fn(self: Self, key: K): V`)
       - `IndexSet<K, V>` (`set: fn(self: mut Self, key: K, value: V): Unit`)
       - `IndexModify<K, V>` (`modify: fn(self: mut Self, key: K): mut V`)
     - **`modify` starts with direct zero-copy slot projection** (on both `property` and `IndexModify`, with optional `fn` keyword):
       - `modify := (r) { mut r._origin }` (non-escaping `mut` lease, zero copy, zero coroutine overhead).
       - **Open language-wide horizon — general scoped `yield` in non-`gen` functions:** Scoped borrow-with-cleanup (`yield mut c` / `yield v` handing control to the caller's statement/`do`-block and deterministically resuming cleanup/writeback on exit) is intentionally **not** special-cased inside `modify`; it is tracked as a general language-wide mechanism (mutex/file/arena scopes, transactions, *and* computed `modify` uniformly) to be designed holistically.
     - **7-case `property` `(Get, Set, Modify)` capability matrix** (exact counterpart to Lite's `var` vs `mut` variable permissions: `set` ↔ `var` whole-value replacement, `modify` ↔ `mut` in-place held-data mutation):
       - `g+s+m`: all three explicit (`var mut` with dedicated read path).
       - `g+s`: read + whole-write (`+=` via `get`+op+`set`); `modify` forbidden (`var` without `mut`).
       - `g+m`: read + in-place `modify`; whole-value `set` (`x.prop = v`) forbidden (`mut` without `var`).
       - `g`: read-only (`set` and `modify` forbidden; immutable).
       - `s+m`: explicit `set` + `modify`, with implicit `get` derived from `modify` (`var mut`).
       - `s`: write-only (`get` and `modify` forbidden).
       - `m`: explicit `modify` + implicit `get` derived from `modify`; whole-value `set` (`x.prop = v`) forbidden (pure `mut` without `var`).
       - *Soundness & zero-cost note on implicit `get` from `modify` (`s+m`, `m`):* when `modify` is a pure projection (`(r) { mut r._origin }`), implicit `get` works on both read-only and `mut` receivers at zero cost; if `modify` actually mutates `self` (e.g., CoW `ensureUnique()`), read-only receivers require an explicit `get` so reads never mutate read-only bindings or pay CoW copies.
     - Zero-copy borrowed reads for `get` (so `bigList[i].name` / `r.origin.x` avoid copying large structs and support move-only `Drop` elements) remain part of the same unified accessor model.
2. **`self` is not a keyword; explicit receivers everywhere; `.fn(...)` leading-dot function recursion:**
   - Lowercase `self` is an ordinary identifier with no keyword status and no implicit injection (superseding the 2026-11-23 `self(...)` recursion rule and the implicit-`self` / implicit-`value` property shorthands in [Computed properties](lite://doc/properties)).
   - Receivers remain explicit everywhere, including `property` `get` and `set` accessors, keeping strictly uniform `:=` binding syntax (no `get(t) { ... }` / `set(t, v) { ... }` header starters for now): full `get := fn(t: Self): T { ... }` / `set := fn(t: mut Self, v: T): Unit { ... }` or compact contextual `get := (t) { ... }` / `set := (t, v) { ... }`. Both `get` and `set` require an explicit receiver parameter of the owner type `TypeX` (with `Self` as shorthand for the LHS owner type).
   - **Typed `set` overloads on `property: T`:** A property has at most one `get` (unambiguous read type `T`), and may declare multiple `set` overloads distinguished by the value parameter type `V` (e.g., `set := (t, c) { ... };` inferring `c: T` alongside `set := (t, c: Int) { ... };` or `set := fn(t: mut Self, c: Int): Unit { ... };`). Duplicate `set` value types are rejected; `x.prop = rhs` and `Type.prop.set(mut x, rhs)` dispatch statically to the matching `V` overload.
   - Named functions recurse directly by their own name (`fact(n - 1)`). For anonymous recursive lambdas, shadowed names, or `var`-reassigned functions, current-function recursion uses leading-dot function metadata **`.fn(...)`** (mirroring loop metadata `.item`/`.index`/`.value`, costing zero new keywords, and guaranteed collision-free with `.Variant` and contextual static calls).
3. **Private-by-default `impl`, external record literals with private fields, and nested module privacy:**
   - **`impl` is private by default:** `impl T as I` is visible only within its declaring module; external code expecting `I` (`dyn I` or `Type<I>` bounds) cannot pass `T` unless the conformance is exported with `pub impl T as I`. Global coherence still applies (no conflicting `impl` for the same `(T, I)` pair across modules), and lifecycle protocols (`Drop`/`Copy`) execute automatically regardless of visibility.
   - **External `R { ... }` literal construction with private fields:** Because `x: R;` already permits external zero-initialization of `R`, external `R { pubField = 1 }` / `R {}` is **permitted** as long as it does not name or override any private field; omitted private fields receive their declared default values (enforcing non-zero invariants when declared) or zero. External code is rejected only when reading, writing, overriding, or pattern-matching a private field.
   - **Lexical nested module privacy:** Inline child `module { ... }` sees its enclosing parent module's private items (matching lexical scoping), while sibling inline modules remain isolated from each other's private items.
4. **Pure transparent `alias` substitution:**
   - `alias` is strictly transparent target substitution resolved once during symbol/type resolution, with zero alias-specific compiler semantics so bounds, borrows, privacy, and drop rules automatically apply identically to the aliased target.
5. **Tier A + Tier B computed-property unification:**
   - Confirmed both Tier A (geometric, numeric, wrapper, and state readouts — shipped in `Stage O3`) and **Tier B** (`String`, `Array`, `Slice`, `List`, `Map`, `Set`, `SoA` `.length`, `.size`, `.isEmpty`) are in scope as zero-overhead computed properties (superseding the Tier-A-only restriction recorded in 2026-11-23; migration queued in `Plan 11`).
6. **True zero-magic pure-Lite stdlib containers & strings:**
   - Retire all remaining hardcoded container/stdlib bypasses in `check.lt`, `lower*.lt`, `lib/internal/containers.lt`, and backend-baked `list_*`/`map_*`/`set_*`/`str_*` runtimes (`emit-c.lt`, `emit-wasm-rt*.lt`, `lvm-rt.lt`) by flipping `lib/type/{string,slice,list,map,set,rc,soa}.lt` onto the pure-Lite `record` implementations (`lib/internal/{alloc,sso-string,pure-containers}.lt`), so stdlib and user-defined containers compile through the exact same generic Lite pipeline.
7. **Tracked tooling, runtime, and language follow-ups (explicitly logged for future stages):**
   - **Docs & website private API view:** Keep `docgen` public-only by default, add `--include-private` for a separate internal section below public exports, and add a **Show/Hide Private API** toggle button on the public docs website.
   - **VS Code Run & Debug (`lite debug --dap`):** Add a Debug Adapter Protocol server over `lib/lite/vm/debugger.lt` wired into `editors/vscode` for stepping, breakpoints, call stack, locals, and memory views.
   - **Generic abstract cache module:** Extract the content-addressed early-cutoff cache engine from `lib/lite/compiler/cache.lt` into a reusable Lite module shared across compiler, LSP, docgen, formatter, and site builder.
   - **Sandboxed `eval(...)` capability allowlist:** Restrict `lib/lite/eval.lt` default imports to pure stdlib + captured I/O (blocking `core/file` and `core/process` by default) with an optional explicit bindings / read-only memory API.
   - **`UNKNOWN` zero-state across value-enums, type-enums, and unions:** Track end-to-end support per [union zero](lite://doc/union-zero).
   - **Future `lib/lite/` compiler DTO encapsulation:** Audit and tighten internal compiler record fields to private where beneficial with zero performance overhead.

## Zero-magic stdlib, unified `0..N` generics, declarative `#extern`, and `lib/internal/`-only `#intrinsic` boundary, 2026-12-04

Selected and completed across `LiteCheck`, `LiteMIR`, `opt.lt`, `docgen`, `site`, `lite-lsp`, C11, Direct `.wasm`, and `LiteVM` ([`zero-magic-and-internal-intrinsics-roadmap.md`](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md), `Waves 1–7`):

- Confined every `#intrinsic` and `#intrinsic #protected` declaration in the entire repository strictly to [`lib/internal/`](lite://repo/lib/lite/intrinsic) (`primitives`, `target`, `mem`, `lifecycle`, `format`, `coro`, `meta`, `containers` — `0` `#intrinsic` outside `lib/internal/`), deleting `isTrustedIntrinsicDeclPath` and validating every `#intrinsic` symbol against `LiteCheck`'s explicit `isKnownIntrinsicDecl` registry.
- Unified `0..N` comptime & default type parameters across all type declarations and parameterized modules, replaced hardcoded super-interface chains with a bounded transitive `impl` graph (`implGraphReaches`) and unified generic `impl` monomorphization, wired user `Iterable`/`Iterator` `loop expr as x` dispatch, and removed synthetic compiler resumable types (`TY_TASK_WAIT`, `TY_HOST_IN`, `ensureTaskWaitType`, `ensureCoroStepType`).
- Declared `Type.bitSize` / `byteSize` / `byteAlign` and `Enum.name` / `value` in [`lib/internal/meta.lt`](lite://repo/lib/lite/intrinsic/meta.lt) (re-exported by [`lib/type/meta.lt`](lite://repo/lib/type/meta.lt) and [`lib/$preload.lt`](lite://repo/lib/$preload.lt)) computed from resolved `TyDesc` layouts; keyed built-in layout identity on canonical `lib/internal/` & `lib/type/` declarations so user types under empty `$preload` never collide.
- Added post-inlining iterative worklist LMIR dead-function elimination in [`lib/lite/compiler/opt.lt`](lite://repo/lib/lite/compiler/opt.lt), migrated host bridges in `lib/core/{time,process,file}`, `lib/external/pool`, `lib/ds/arena`, and `lib/gfx/surface` to declarative `#extern("lite_host", "...")`, and surfaced the 3-way `DeclOriginKind` taxonomy (`PureLite` / `Intrinsic` / `IntrinsicProtected` / `Extern`) in `docgen`, Site badges, and `lite-lsp`.

## Inline modules, parameterized modules, and parallel block-local imports, 2026-12-04

Selected design (compiler implementation staged in `M1–M4` of [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md)):

- Unified compile-time `module` symbol kind across file `import`s, destructured/aliased module bindings, inline `module { ... }`, and parameterized `module<...> { ... }` templates (100% erased at LiteMIR lowering; zero runtime bytes/vtables).
- Explicit `alias` / `alias<...>` required for module re-binding and specialization (`solver := alias file1.solver`, `solver4f := alias solverT<4, Float>`, `solverFloat := alias<W: Int> solverT<W, Float>`); bare value-style bindings without `alias`, `var`/`mut` module bindings, and runtime module uses are rejected.
- Uniform parallel parent → child lexical scoping across file roots, inline `module { ... }` blocks (comptime parent capture only, never runtime locals), and block-local `import`s (including bottom-of-block / bottom-of-file style).
- Applicative memoized instantiation for `module<...>` keyed by canonical `(moduleDefId, comptimeArgs)` with per-instantiation comptime constants and Stage-1 comptime-known `var`/`mut` static storage. See [Modules and packages](lite://doc/modules-and-packages#inline-modules-parameterized-modules-and-block-local-imports) and [Aliases and distinct type declarations](lite://doc/type-aliases).

## Unified `#intrinsic #protected` lifecycle interfaces and `defer`, 2026-12-03

Selected and implemented across `LiteCheck`, `LiteMIR`, C11, Direct `.wasm`, and `LiteVM`:

- Replaced legacy `$drop` / `$copy` magic methods with four standard lifecycle interfaces in [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt): `Init` and `Move` (`interface #intrinsic #protected`), plus `Copy` and `Drop` (user-implementable interfaces whose `copy` / `drop` methods carry `#intrinsic #protected`).
- Generalized `#intrinsic #protected` enforcement in `LiteCheck` to all declarations (forbidding user `impl` of any `#intrinsic #protected` interface and direct user calls to any `#intrinsic #protected` method/function).
- Enforced move-only ownership for `Drop`-without-`Copy` types (and aggregates containing them) with flow-sensitive move tracking, synthesized structural `Copy` and reverse-field `Drop`, and resolved `Type<Init|Move|Copy|Drop>` bounds.
- Formalized first-class `defer { ... }` / `defer expr;` on the same zero-allocation LIFO cleanup stack as `Drop` and `finally` across all normal and abrupt exits. See [Composition and interfaces](lite://doc/composition-and-interfaces), [Memory and performance](lite://doc/memory-and-performance), and [Control-flow exits](lite://doc/control-flow).

## Documentation reconciliation, 2026-11-26

The current rules and pending design are linked here so the dated records
below remain readable in their original context:

- [Partial initialization](lite://doc/conditionals#no-final-else-guarded-update)
  supersedes the historical zero-default rule on a no-match initializer path.
- [Conditional pattern guards](lite://doc/conditionals#pattern-binding-followed-by-guards)
  are selected and still need compiler support.
- [Package preload](lite://doc/modules-and-packages#package-preload) and
  [re-exports](lite://doc/modules-and-packages#import-expansion-and-re-exports)
  supersede the script-only prelude direction recorded below.
- [Generic parameter declarations](lite://doc/generic-notation#explicit-generic-names-and-inferred-parameter-declarations)
  record explicit parameter names and pending annotation inference.
- [Field receiver grants](lite://doc/type-operations#mutation-grants-for-field-receivers)
  own the first-call boundary. [Caller grants](lite://doc/caller-mutation-grants#evaluation-and-scope)
  own the visibility of writes.

## Explicit module imports and implicit core preloading gap, 2026-11-24

Selected design direction and tracked compiler gap:

- **Enforced in compiler (2026-11-24):** library, non-entry compiler, and site
  modules use `.lt`; extensionless imports resolve strictly to `.lt` (explicit
  `.lt` suffixes are rejected); `.lts` imports require explicit `.lts` suffixes
  and are rejected inside `.lt` files; and `.lt` top level rejects runtime
  statements, blocks, and standalone assignments while permitting declarations,
  imports, and compile-time definitions.
- **Known compiler gap (tracked for future fix):** `.lt` files must have
  **no** implicit imports, whereas the current compiler still preloads six core
  type-owner modules (`lib/core/{int,text,list,array,map,set}.lt` via
  `coreOwnerRels` in `compiler/src/modules.lt`)
  and exposes their `PublicTypeOp` operations (via `appendTransitiveTypeOps`)
  plus built-in type names (`Int`, `String`, `Bool`, `List`, `Array`, `Map`,
  `Set`, etc.) ambiently across both `.lt` and `.lts`. Removing this implicit
  preloading for `.lt` modules awaits the `base/*` versus `core/*` split,
  scoped transitive type-op visibility, explicit core imports across repo
  `.lt` files, and staged TS/C11 seed promotion. See
  [modules and packages](lite://doc/modules-and-packages#implicit-core-preloading-gap)
  and [module import stages](lite://doc/compiler/module-import-stages#known-gap-in-explicit-module-imports).

## Type-attached operations, `self` versus `Self`, and owned-type visibility, 2026-11-23

Selected design direction (not yet implemented in the compiler):

1. **Static type-attached operations (`TypeName.op := fn[<...>](...)`):**
   Support `value.op(...)` dot-call ergonomics without classes or runtime
   inheritance via static type-qualified uniform bindings. Both `x.op(...)` and
   `TypeName.op(x, ...)` target the same compile-time function, and
   `TypeName.op` remains an ordinary unbound function value.
2. **`self` versus `Self`, and `Self`-only receiver rule:** retain lowercase
   `self` strictly as the function's reference to itself (`self(...)`
   recursion), and select `Self` as the type reference to the attached receiver
   type. Receivers use ordinary named first parameters and **may only have
   `Self` type for now** (`v: Self`, `v: mut Self`, or parameterized
   `Self<T>` / `mut Self<T>` / `Self<Int>` for generic type families).
3. **Generics supported from the beginning:** generic type families such as
   `List<T>` and `Map<K, V>` declare all type parameters in LiteLang's separate
   `fn<...>` list (`pub List.pushBack := fn<T>(items: mut Self<T>, value: T): Unit`,
   `pub List.map := fn<T, U>(items: Self<T>, f: fn(T): U): Self<U>`, concrete
   `pub List.sum := fn(items: Self<Int>): Int`), with no angle brackets on the
   left-hand side of `:=` and one unique binding per `TypeName.op`.
4. **Owned nominal types only (for now); `alias`/foreign attachments disallowed:**
   `record`, `enum`, `distinct` (fresh owned type identity), and built-in
   nominal type families own their inherent operations; `pub TypeName.op`
   travels with the type to importers while non-`pub` stays private to the
   defining file. Because `alias` is pure transparent symbol/target
   substitution with no separate identity or namespace of its own (as if the
   targeted symbol were written directly), attaching operations through an
   `alias` or to foreign targets is disallowed for now.
5. **Explicit call-site `mut` lease on mutating dot calls (`mut xs.op(...)`, selected 2026-11-24):** calling an
   operation with a `mut Self` / `mut Self<...>` receiver requires an explicit call-site `mut` lease
   directly before the receiver (`mut xs.pushBack(42)`, `x := mut xs.popBack()`, or optional
   `(mut xs).popBack()`), keeping the mutation indicator consistent with `List.pushBack(mut xs, 42)`.
   Enforced bidirectionally: omitting `mut` on a `mut Self` call or supplying `mut` on a read-only
   `Self` call are both compile-time errors, and the `mut` lease scopes strictly to that single call
   (`mut xs.popBack().length` reads `.length` read-only on the popped element).
6. **Zero-overhead computed `property` + Tier B property unification (updated Plan 11 Step D4.1e):**
   core Tier B types (`String`, `Array<T, N>`, `Slice<T>`, `List<T>`, `Map<K, V>`,
   `Set<T>`, `SoA<R>`) expose `.length` / `.size` / `.isEmpty` as `#inline(.Always)`
   computed `property` declarations (`xs.length`, `m.size`, `s.isEmpty`), alongside
   nominal/generic types and interfaces supporting pure computed `property` declarations
   (`get`/`set`/`modify`, zero-overhead inlining, private backing fields);
   see [Computed properties](lite://doc/properties).
7. **Provisional bracket-indexing hooks (`$getIndex`, `$setIndex`):** as a
   temporary bridge before final operator/interface syntax, owned nominal types
   may declare compiler-reserved `TypeName.$getIndex` and `TypeName.$setIndex`
   (one unified pair for both positional and keyed `[]` / `[]=`, closed
   compiler allowlist, invoked only via bracket syntax, single-evaluation
   compound updates `x[k] += v`, and `mut Self` required for writes).
8. **Recorded future direction — explicit imported extensions:** Kotlin/Swift-style
   extendability for foreign or aliased types is intentionally deferred for a
   future design stage and must require **explicit** import/opt-in (never
   implicit or ambient global patching).

Receiverless type-associated helpers, explicit call-site type arguments,
and future `using`/extension opt-in syntax remain open (computed properties are
now documented in [Computed properties](lite://doc/properties)). See
[type-attached operations](lite://doc/type-operations) and
[INV-030](lite://repo/research/investigations/INV-030-method-declaration-syntax.md).

## Compile-time agreement and runtime values, 2026-11-17

The user requires separately compiled compatible Lite components to exchange
runtime values consistently with their compile-time type/form agreement. A
future library interface and its native outputs are illustrative; formats, ABI,
linking, ownership, invalid external inputs and versioning remain open. The
user clarifies that independently built Lite libraries must be usable as Lite
components without requiring implementation-source imports, one compilation
unit, or a redesigned C FFI interface. See
[separately compiled libraries](lite://doc/modules-and-packages#separately-compiled-libraries-and-runtime-agreement).
The user further specifies that the relevant mappings and meanings must agree
across independent library and consumer compiler invocations, not just within
one source-import compilation; cross-target and version policy remain open.

## Shared union Kind mapping, 2026-11-17

The user requires values and consumers of the same normalized union type to
agree on their member-to-Kind mapping when they share a representation,
including across compatible applications or components. `A | B` and `B | A`
therefore use the same mapping; distinct instances may still hold different
active members. Numeric assignments, ABI/version policy, and zero/unknown
behavior remain open. See [the union mapping](lite://doc/union-zero#one-kind-mapping-for-the-same-union-type).

## Equal array and tuple layout does not imply identity, 2026-11-17

The user clarifies that `[Int64; 2]` and `(:Int64, :Int64)` are different
types despite their selected equal inline layout; equal stored values likewise
do not establish type identity. This bounded example selects no conversion,
general identity rule for other tuple/array shapes, runtime type tag or ABI.
See [fixed arrays](lite://doc/arrays#equal-layout-does-not-determine-type-identity).

## Intent first, 2026-11-17

The user directs the review to begin with intended meaning and distinctions;
memory layout, size and performance remain important and should serve that
intent. Do not infer equal type identity merely from equal layout or values.
This guides design discussion; it does not authorize guessing unstated intent or
select a representation. See [design goals](lite://doc/principles#design-goals).

## Invisible-brace file blocks, parallel symbol wiring, and postponed same-block redeclarations, 2026-11-15

1. **File blocks as invisible-brace root code blocks (`pub` only):** every
   LiteLang source file (`.lts` script or `.lt` module) is a code block with
   invisible outer braces and **no parent block**, whereas every inner block
   requires braces and has a parent block. Its sole difference from an inner
   braced block is `pub`, which exposes chosen top-level symbols (`fn`, `type`,
   `var`, `mut`, immutable values) because inner blocks cannot be imported.
   Item/semicolon rules match inner blocks; top-level `return`, `break`,
   `continue`, and `@tag` fail due to having no parent target; and the file's
   final expression value is unobserved (`Unit`) with no closing `}` for
   `finally`. See [source file body](lite://doc/blocks-and-results#source-file-body) and
   [visibility](lite://doc/visibility#initial-visibility-direction).
2. **Parallel symbol wiring and ordered execution trace across all blocks:**
   if symbols `A` and `B` are declared in block `X` (either the root file block
   or an inner braced block), symbol visibility is **parallel at compile time**
   (like fixed circuit wiring, independent of declaration order), while runtime
   values follow serial evaluation along the **execution trace** (like wire
   values). Surrounding read, write, type-reference, and call rules apply
   uniformly in root and inner blocks, rejecting only uninitialized reads (such
   as reserved `x: Int = ?;` or early pre-init reads). See
   [executable block items](lite://doc/evaluation-order#executable-block-items) and
   [deferred bodies](lite://doc/functions#deferred-body-lookup).
3. **`.lt` modules vs `.lts` scripts:** merging `.lt` and `.lts` into one source
   unit remains open for future discussion; for now, `.lt` is modeled identically
   to a `.lts` root block except with **no top-level runtime evaluation**
   (compile-time-known definitions such as `x := 1`, types, `fn` definitions,
   and compile-time-known `var`/`mut` initializers are allowed). See
   [source kinds](lite://doc/modules-and-packages#distinct-script-and-module-files).
4. **Same-block redeclaration shadowing postponed:** same-block shadowing
   through redeclarations is postponed completely; for now, two declarations of
   the same symbol in one block — even of different kinds — are disallowed in
   both root file blocks and inner `{ ... }` blocks (flow-sensitive type
   narrowing without redeclaration and nested inner-block shadowing remain
   separate; uniform future policy remains deferred). See
   [local shadowing and copies](lite://doc/local-shadowing-and-copies#new-bindings-rather-than-permission-upgrades).
5. **`import` as a compile-time token:** importing another file introduces no
   runtime value; it binds a **compile-time token** referring to `pub` symbols
   from sibling top-level file blocks. Top-level compile-time initializations
   (or potential script-import side effects, still open) are independent of
   where in the file the `import` token appears; block-local `import`s remain
   prevented by the compiler for now. See
   [source imports](lite://doc/modules-and-packages#source-imports).
6. **`pub var` / `pub mut` exports:** exposing `var`/`mut` symbols via `pub` is
   admissible in the language model alongside `fn`, `type`, and immutable values
   (getter/setter helper functions remain a clean alternative when encapsulated
   mutation is preferred; the current generated TS compiler exposes `pub`
   functions, types, and immutable scalar values). See
   [visibility](lite://doc/visibility#initial-visibility-direction).
7. **Side-effect-free dead-code elimination (DCE) in any block:** unused
   declarations and pure dead code in any block (root or braced) may be
   eliminated (for example reducing `x := { y := 1; z := fn { ... } 5 }` to
   `x := 5;`). See [dead-code elimination in blocks](lite://doc/blocks-and-results#dead-code-elimination-in-blocks).

## Nearer forward value symbols, 2026-11-15

An escaping function may retain a safely available surrounding value beyond
its creator's call, including the [returned reader and mutable counter examples](lite://doc/functions#surrounding-access-under-review).
Each counter-producing call has distinct persistent state. Preserve Lite's
low-level, low/no-runtime-overhead goals; retention mechanics, actual costs,
permissions, sharing, resources and general lifetime rules remain open.
Compiler support may follow later.

Copying the selected counter copies its current owned `count` state; subsequent
updates are independent. See [copying an independent counter](lite://doc/functions#copying-an-independent-counter).
This does not decide general copying of references or resources.
Likewise, separately copied functions from the same block do not implicitly
share owned mutable state when they escape together. Physical copies may be
optimized when their observable copy behavior is preserved; see [separate
function copies](lite://doc/functions#separate-copies-of-functions-from-one-block).

Mutation is explicit. A fixed function symbol can update an explicitly `var`
binding in its active surrounding block; the escaping counter example uses a
`mut` result for calls that update retained state. See [mutable surrounding
blocks](lite://doc/functions#mutable-surrounding-blocks-and-escaping-state). General
callable access grants and retained-environment rules remain open.

For calls that may reach an uninitialized value, the preferred long-term
direction requires compile-time proof of safe initialization and rejects
unproved calls, including indirect calls. A runtime-check fallback remains an
unselected alternative. Proof mechanisms and compiler staging remain open;
see [initial static enforcement](lite://doc/functions#initial-static-enforcement).

The file top level is also a code block for scope and symbol lookup. The user
identifies `pub` visibility as its special distinction; detailed export rules
and reconciliation with existing script/module item restrictions remain open.
See [executable block items](lite://doc/evaluation-order#executable-block-items).

Each code block introduces a scope, including function bodies and `if`, loop,
`match`, and ordinary blocks; lookup begins in the innermost scope and
proceeds through lexical parents one by one. An additional nested deferred
function layer retains the nearer surrounding value in the
[selected example](lite://doc/functions#a-nearer-value-through-nested-deferred-bodies):
`get` reads the later `x` in `test`, producing 2 rather than reading the outer
`x`. The execution trace still requires initialization before the read.
Further within-scope collision and shadowing rules remain open.

For an admitted deferred-body reference with no earlier same-name symbol in
its defining executable block, a later ordinary value symbol in that block
takes precedence over an already-visible symbol in an outer block. This keeps
the selected local symbol stable when the containing function is moved to a
context with an unrelated outer name. Its initializer is not hoisted; actual
execution remains serial and reads require initialization. Earlier same-block
bindings retain their identity across later same-block shadows. Other nested
lookup, control-flow details, self-name collisions, capture and lifetimes remain
open. See [nearer forward symbols](lite://doc/functions#nearer-forward-symbols-before-outer-symbols).
This selection supersedes the broader outer-binding priority in the 2026-10-29
historical entries below; it does not claim compiler support.

## Symbol discovery and serial execution, 2026-11-15

Symbols in an executable block can be discovered independently of textual
execution order, including from ordinary eager expressions. Execution of
reached items remains serial: resolving a later value does not initialize it,
and an eager read before initialization is rejected. Script and ordinary
function bodies share this direction. Ordinary shadow-initializer rules remain
in force; further collision and nested-scope details remain open. This revises
the earlier description of eager code as unable to *resolve* a later symbol,
without allowing an early read or hoisting a later initializer. See [block
order](lite://doc/evaluation-order#executable-block-items). No compiler support is
claimed.

## Compile-and-execute runner adapter, 2026-11-05

The owner restores `./bin/lite run` as a compile-and-execute adapter, not an
interpreter. It compiles one `.lts` script with the generated compiler into a
temporary directory, executes the TS artifact with `compiler/entry.ts`, forwards
program arguments after an optional `--`, inherited standard streams and the
program's exit status, and removes the temporary directory. Rejected source keeps
its compiler diagnostics and status without executing program effects. `./bin/lite
check` remains the check-only command and `--check` is not a run option. The
earlier interpreter launcher stays removed, no T00 fallback is added and the
runner shares the Lite CLI component without a separate release stream. See
[tool naming](lite://doc/versioning-and-naming#1-canonical-names).

## Development and documentation adoption, 2026-11-03

The owner adopts independent entity versions, annotated milestone tags published
to the configured remote by default, component-specific release gates, bin/tools/
config organization and direct Node TypeScript including CI. Declarative cases
invoke real commands through shared stream and workspace infrastructure. Contracts
and focused/combined cases precede implementation; pending proposals never count
as passes and accepted-language migration failures remain failures.

Support and seed acceptance precede compiler-source adoption. More supporting
tools may move to LiteLang as their generated-language workload becomes supported;
self-hosting remains a compiler requirement, not a requirement to port all tools
at once. Internal-kind centralization remains an
[investigation](lite://repo/research/investigations/INV-061-internal-kinds.md).

Documentation, samples, examples and independently versioned editor support are
part of each relevant increment. Documentation must be current, accessible,
easy to enter, explore and cross-link, with C3/V and other reference languages
providing presentation evidence. See [documentation maintenance](lite://doc/documentation),
[the workflow](lite://doc/development-workflow), [release gates](lite://doc/release-automation)
and [the tool-hosting direction](lite://doc/tool-hosting). No language syntax is selected
by these project-process decisions.

## Selective language inspiration, 2026-11-02

The owner expands the [project reference languages](lite://doc/references#project-reference-languages)
to C, C++, Rust, Zig, V (Vlang), Odin, C3, Jai, Kotlin, Python, Dart, Salam, C#,
and TypeScript while explicitly retaining all preexisting languages, including
Swift, Lua, and Scala 3. The set now contains 17 languages. Each provides
particular inspiration; this does not adopt all of its features or design
decisions. Evaluate ideas individually against LiteLang's goals and contracts.
Existing comparisons retain their dated coverage, and inclusion in the reference
set selects no new language feature or implementation strategy.

## Lite compiler development and coverage policy, 2026-11-02

The owner directs ongoing language implementation into Lite source, with a
generated TS igniter/bootstrap and C as the later native bootstrap target. Every
feature, syntax/specification change, bug fix and edge-case correction requires
multiple focused cases, relevant input/output variations, and multiple combined
feature cases. Specification changes include expected cases even before support
is executable. Generated-target execution must be verified explicitly; T00-only
tests or a successful self-build do not establish feature coverage.

Bounded syntax investigations may use opt-in, default-off feature support in the
Lite compiler, with enabled/disabled tests and explicit experimental status.
This selects no particular syntax, flag mechanism or new language contract.
Once the contract and generated-igniter support are accepted and fully checked
for the intended bootstrap target, compiler source may use the feature; this is
encouraged where useful, not mandatory. Support and seed acceptance precede
source adoption, with reproducible builds and the applicable fixed-point and
corpus gates. See the [development guidelines](lite://repo/.agents/rules/compiler-development.md) for the
workflow and the distinction between current TS self-hosting and pending native
C self-hosting. This updates the development process, not implementation status.

## Temporary I/O helper migration approved, 2026-11-02

The owner selects optional positional String prompts for inputAll, inputLine,
inputInt and inputFloat, and replaces report with outputLine plus output without
a final newline. Output accepts zero or more ordinary values, separated by one
space; a leading String is a value, and outputLine always adds a newline. Tuple
and array display are included. No report compatibility alias is wanted: bulk
migrate maintained Lite calls. These are temporary/fake helpers, not a permanent
stdlib or a general optional/variadic declaration grammar. The detailed current
[contract](lite://doc/tooling-and-learning#temporary-input-and-output-helpers-selected-2026-11-02)
supersedes earlier report signatures below. Implement on T00 and the Lite TS
compiler together; preserve existing failures and the wider parity backlog.

## T11 default compiler and staged T00 retirement, 2026-11-02

The owner approved starting the transition after the T11/T12 fixed point and
compiler benchmark: make T11 the default bootstrap compiler, migrate CLI/build/
verification callers, port existing T00 features into the Lite compiler, complete
native C self-hosting and cross-host parity, then remove the handwritten T00
implementation from the active tree while preserving its exact seed/source in
tagged Git history. This replaces the earlier assumption that active T00 source
must remain shipped forever; published tags remain immutable.

The first slice selects a checked-in, readable generated T11 seed with recorded
artifact/source hashes and builder revision. Default TS compilation and TS
verification use that seed/current Lite compiler; changed S rebuilds with T11
and is strictly checked before use. There is no implicit T00 fallback. C emission
now uses its own Lite emitter compiled by T11 into a TS-hosted compiler; run/check
and interpreter regression tests remain on T00 until their replacement
gates pass. Existing-feature ports are approved scope, not proof of parity already
achieved; no new syntax, builtin, observable semantics or compiler release/tag
stream is selected. See the [transition plan](lite://doc/compiler/overview) and
[seed provenance](lite://doc/compiler/bootstrap-readme).

## Power association and Float-default result, 2026-11-01

`**` is right-associative: `2 ** 3 ** 2` reads as `2 ** (3 ** 2) = 512`.
Admitted Int or Float operands produce a Float result by default; Int results
wait for a real NonNegInt exponent type. Selected 2026-11-14: zero exponents yield 1, including `0 ** 0`; negative
exponents yield reciprocal powers for nonzero bases. Zero to a negative exponent
raises `ArithmeticPanic`. Signed zero, exact overflow, and other fault rules
remain open. See [power and negation](lite://doc/power-and-negation). `**=` and redundant power prefixes are not selected.

## Feature and artifact verification registry, 2026-10-31

Feature verifications are selected as the canonical semantic contract, separate
from examples, samples and showcases, which are verified consumers. The new
`language/verifications/` tree holds a JSON schema, a 20-feature registry and canonical
cases; `igniter/verify.ts` and `./bin/lite verify` run them through the reference
igniter; the default verifies only git-affected cases, while `--all` runs
everything. `--update` regenerates expected streams/source hashes, `--coverage`
reports coverage and `--filter` selects manifests. `./bin/lite test` runs a short
tooling smoke suite; `--fast` runs generated regressions and `--full` adds full-source
phase sweeps. Passing results are cached
by runner/source/expectation hash; `--changed` selects affected cases for fast
feedback, and `--shard i/n` supports a growing CI matrix. `source` holds exactly
one of `file`, `text` or `bytes` plus an optional `hash`. `source.hash` and per-stream `stdin`/`stdout`/`stderr` hashes prevent source or
external-stream edits from silently keeping stale expectations; samples can use `append`
observation calls without changing their teaching bodies.

The registry now covers 36 feature cases, all 19 examples, all 20 samples and
75 scenarios (91 target executions). Eight feature cases run through the
reference igniter, emitted TS and native C. All pass; 175 interpreter groups and
9 editor groups pass. Coverage is blocking for features, examples and samples.
Broader compiler targets and showcase transcripts remain open; the GitHub Actions workflow now runs the test, verification and editor gates. See
[INV-073 evidence](lite://repo/research/investigations/INV-073-verification-registry.md) and the
[verification guide](lite://repo/language/verifications/README.md).

## Compiler sources extracted from examples with temporary flat imports, 2026-10-31

The Lite-written TS/C emitters moved out of `language/examples/017` and `language/examples/018`
into `compiler/` because they are compiler implementation, not runnable language
examples. `compiler/frontend.lts` now holds the shared parser, checked Int
evaluation, String/Int values, local lookup, report statement stream and source
prefix; `compiler/ts-emitter.lts` and `compiler/c-emitter.lts` contain only
target literal encoding and `emitProgram`. The duplicated parser is gone.
Every compiler type and function carries a `/** ... */` doc comment stating its
contract and failure behavior; a test enforces presence.

The backends include the front-end through `importFlatAll "frontend.lts";`,
a temporary source-loader workaround implemented in `igniter/loader.ts`, not a
language feature. It splices a relative declaration-only file once per load,
shares one flat namespace and rejects cycles; absolute paths are rejected and
flattening shifts diagnostics. It remains replaceable by the future module/import
design.

Access is `./bin/lite-compile --target ts|c file.lts`, `./bin/lite-compile --target ts|c file.lts`, or
`./bin/lite compile --target ts|c file.lts`. `lite` keeps `run` and adds `check`
(check-only), `docs` and `help`; `lite run --check` remains compatible. The
canonical matrix is recorded in `docs/versioning-and-naming.md`: `lite-compile`/`lite-compile-ts`/
`lite-compiler`/`lite compile` name one compiler component; `lite-runner`,
`lite-checker`, `lite-docs` and `lite-help` map to their CLI commands; linker,
formatter is reserved but unimplemented; the verifier and tester have first slices. The 53 program and 39 rejection verification cases keep their behavior; 175 interpreter groups and 9 editor groups pass. The examples index
now points to `compiler/` and leaves the 017/018 numbering gap intentional. See
[INV-061 evidence](lite://repo/research/investigations/INV-061-compiler-extraction.md) and the
[compiler guide](lite://doc/compiler/overview).

## Compiler control-flow slice, 2026-11-01

The restricted Lite-written compiler's accepted surface now includes Bool
values, the ten Int comparisons, String/Bool equality, `and`/`or`/`not`,
mutable `var` locals with whole-value assignment, `if`/`else`, and Boolean or
unconditional `loop`. Constant-only expressions keep compile-time folding and
the existing range/division diagnostics; dynamic Int `+ - *` and comparisons are
lowered to target control flow, with generated TS accumulating report output in
`main(): string` and C printing directly. Dynamic `/ % :/ :%` and dynamic String
concatenation were later admitted in the slices below. `break`/`continue`, typed
declarations, functions, tuples/lists/arrays, `match`, runtime input, and
checked dynamic C overflow remain outside this slice. Diagnostics are
source-positioned (`name:line:column: message`, 1-based source characters) and
unsupported reserved features name their documentation page. The compiler
corpus is now 53 program and 39 rejection cases.

## Dynamic Int division and remainder, 2026-11-01

The restricted TS/C compiler lowers dynamic Int `/`, `%`, `:/` and `:%` instead
of rejecting non-constant operands. Emitted TS and C artifacts call checked
helpers that preserve truncating versus floor semantics for negative operands,
throw or exit nonzero on a zero divisor, and reject `INT64_MIN / -1` and
`INT64_MIN % -1` while leaving `INT64_MIN :% -1` at its representable zero.
Division artifacts include only the helpers they use, so sources without dynamic
division keep their existing output and P0 hashes. The corpus moved the two
former rejection cases to program cases under
`001-009-runtime-division` and `001-009-runtime-remainder`, bringing it to 52
program and 40 rejection cases; the later concatenation slice made it 53/39.
The historical P0 `baseline-artifacts.json` remains a 50-case
hash record; newly added program cases are checked by live compilation and run.

## Dynamic String concatenation, 2026-11-01

The restricted TS/C compiler now lowers non-constant String `+` instead of
rejecting it. Constant-only concatenation still folds at compile time, so its
artifacts are unchanged. TS emits ordinary `+` and therefore evaluates operands
left to right. C emits a checked `lite_concat` helper that allocates and copies
UTF-8 bytes; the allocation failure path reports a terminal `MemoryFault`, and
each short-lived result is intentionally leaked by this bootstrap slice.
Non-concatenation C sources keep their existing bytes and P0 hashes. The former
rejection fixture became the program case `001-010-runtime-string-concat`, moving
the corpus to 53 program and 39 rejection cases.

## String values, multi-value reports and JSON verification fixtures, 2026-10-31

The restricted emitters now admit String literals/escapes, immutable String
locals, String `+` concatenation and multi-value `report` calls over Int and
String values. String expressions are closed constants in this slice, so
concatenation is folded at compile time; C needs no allocation runtime. Emitted
TS/C String literals escape quotes, backslashes, control whitespace and (for C)
trigraph-prone `?`; String locals are `const`/`const char *` with the existing
`lite_` runtime prefix. Mixed Int/String operations, malformed strings and other
unsupported text forms fail before artifact bytes.

Compiler verification data moved from inline test arrays to one JSON file per
case under `igniter/tests/compiler/`: 53 program cases and 39 rejection cases.
Each case pairs a sibling `.lts` entry source with a JSON model holding a
`source` object (`file`/`text`/`bytes` plus `hash`) and `cases[]`; each case has
optional `stdin`/`stdout`/`stderr` and required `exitCode`, and each stream uses
`text`/`bytes`/`file` plus `hash`.
Filenames follow `NNN-MMM-title-subtitle.json`, where category `001` is program
verification and `002` is compiler rejection. Program cases run through the igniter, emitted TS,
translated JS and native C; rejection cases run through both compilers with
exact diagnostics. All 175 interpreter groups plus 9 editor groups pass. See
[INV-061 evidence](lite://repo/research/investigations/INV-061-string-and-multi-value-reports.md)
and the [fixture schema](lite://doc/compiler/igniter-tests).

Text operations/indexing, adjacent string-literal joining, embedded-NUL
diagnosis and runtime input remain open. This is not a full parser or
self-rebuild.

## Arithmetic expressions and immutable locals in restricted emitters, 2026-10-31

Under automatic selected-scope progression from the alias checkpoint, examples
The TS and C emitters (formerly examples 017 and 018) now admit left-associative `+ - * / %` over decimal Int literals and
previously declared immutable locals, plus `x := <expression>;` declarations.
Expressions are checked in signed 64-bit at compile time and lowered to runtime
TypeScript BigInt or C `int64_t` code. Reports format through BigInt
`toString()` or C `printf` with `PRId64`; locals use `lite_` runtime names to
avoid generated/library/macro collisions, and every local is explicitly voided.
Literal/expression range faults, division by zero, duplicate/unknown
names and malformed declarations fail with status 2 before artifact bytes.

The 28-case arithmetic/local corpus had raw byte/status/signal parity across emitted
TS, translated JS, native C and the igniter. Strict checking and 153 interpreter
groups plus 9 editor groups pass. This is not a full parser, emitted runtime
panic parity or self-rebuild; see
[INV-061 evidence](lite://repo/research/investigations/INV-061-arithmetic-and-locals-emission.md).

## One lexical namespace selected for ordinary aliases and value bindings, 2026-10-31

The user approves Option 1 from INV-029 and rejects dual namespaces: "easier to
reason; a value identifier could contain a value and has a type, but a type could
not have any mem address." Implement one ordinary lexical binding namespace for
source-introduced names. A value binding shadows an earlier same-name type alias;
subsequent lookup in a type annotation finding that value fails with a static
type error stating the binding does not denote a type. It does not skip the
nearest binding to recover an older alias. Type aliases have transparent identity
and zero runtime memory or storage. See
[INV-029 recorded decision](lite://repo/research/investigations/INV-029-fvp-alias-name-resolution.md).

## Isolated early Wasm feasibility evidence, 2026-10-31

The existing emitted TS report core compiles unchanged with AssemblyScript
0.28.20 in a temporary environment. All 12 admitted report-literal cases execute
through generated Wasm/ESM bindings with stdout/stderr bytes, status and signal
matching the igniter. Incremental runtime and tool/dependency integrity are
recorded explicitly. Project dependency sets remain unchanged; this is not
adoption of a general AS backend, browser execution or a final Wasm memory policy.
See [INV-070 evidence](lite://repo/research/investigations/INV-070-assemblyscript-report-probe.md).

## Explicit compiler source context, 2026-10-31

Using approved inputArgs, both restricted emitter applications now accept an
optional logical source name after --. Preserve it exactly in compiler rejection
diagnostics without embedding it as TS/C source or changing valid artifacts.
Extra application arguments fail before source reads; no hidden host driver,
file read, new builtin or source global is added.

Strict checking and 147 interpreter groups plus 9 editor groups pass, including
exact diagnostic bytes for unusual names and unchanged generated reference files.
Preserve as alpha.22; generated-program runtime source positions/faults and
self-rebuild remain open. See
[INV-061 evidence](lite://repo/research/investigations/INV-061-compiler-source-context.md).

## Script arguments and source context input approved, 2026-10-31

The user replies "Approve inputArgs() and the -- argument suffix" after the
proposal in `7c7d383`. Implement zero-argument inputArgs(): List<String> and
./bin/lite run [--check] file.lts [-- argument ...], preserving ordered host argument
Strings after the separator without runner metadata, normalization, conversion,
stdin or output effects. Snapshot values at execution entry; ordinary copies
expose no write grant to host arguments. Check-only remains silent/nonexecuting.

Strict checking and 145 interpreter groups pass, covering copies, external host
snapshot mutation, signatures/shadowing and exact real CLI argument forwarding,
usage, caller-relative/spaced paths and check-only behavior. All 9 editor groups
pass. Preserve as alpha.21; this adds no file/process API, generated diagnostic
ABI or compiler self-rebuild. See
[INV-067 evidence](lite://repo/research/investigations/INV-067-fvp-script-arguments.md).

## Complete-source input for restricted emitters, 2026-10-31

The TS/C report compilers now use approved inputAll() without prompting. They
accept the existing single signed-integer report across LF/CRLF layouts and
validate all source before emission. Empty input is an unsupported compiler-source
case with status 2; additional statements/late invalid UTF-8 cannot be silently
ignored. Reference generated artifacts stay unchanged.

Strict checking and 139 interpreter groups pass; twelve admitted inputs have
byte/status parity across native C, TS/translated JS and the igniter. All 9 editor
groups pass. Preserve as alpha.20; full language parsing and self-rebuild remain
open. See [INV-061 evidence](lite://repo/research/investigations/INV-061-whole-source-emission.md).

## Whole compiler input with optional prompt approved, 2026-10-31

The user accepts inputAll with the refinement "1. inputAll(prompt?)" after the
whole-input proposal in `1dcee41`. Implement zero or one positional String prompt,
using inputInt's selected convention: evaluate once, write exact stdout text
without an added newline before reading; omission is silent. Read remaining
decoded stdin through EOF, preserving lookahead/whitespace/line endings and
returning empty text at immediate EOF. Other input helper EOF rules stay intact.

Strict checking and 138 interpreter groups pass, including prompt/read ordering,
read/write failures, invalid signatures, lookahead, Unicode/CRLF and real launcher
checks. All 9 editor groups pass. Preserve as igniter-v0.1.0-alpha.19; this adds
no file/process API or full multi-line compiler. See
[INV-004 evidence](lite://repo/research/investigations/INV-004-fvp-whole-input.md).

## First restricted native output and three-way parity, 2026-10-31

Under the selected maintained C target, the C emitter now emits a standalone C
program for the same signed-integer report source class as the TS emitter.
All nine admitted cases match native C, TS and igniter stdout/stderr bytes,
status and signal. The generated file builds with a system C11 compiler and
standard library without Lite/Node at build/run time after emission.

Strict checking and 132 interpreter groups pass; the native test ran locally
with Apple clang 21.0.0 and is an explicit skip if the compiler is absent on
another machine. All 9 editor groups pass. Preserve as alpha.18; general C library
export, runtime/fault-environment parity, multi-line source and compiler self-rebuild
remain open. See [INV-061 evidence](lite://repo/research/investigations/INV-061-c-emission-and-parity.md).

## TS bootstrap/web, C native/export and overlapping self-hosting, 2026-10-31

The user refines `87546c9`: start with toy-like readable TypeScript emission for
early self-hosting and keep TS as an important maintained web target. Possible
AssemblyScript compatibility could enable early Wasm; it remains to investigate.
C is selected as the first native target and an important maintained target for
shippable/shareable libraries/projects and migration away from Lite. No FFI or
public export syntax, ABI, web framework or native runtime is selected here.

The user clarifies safe as identical observable program output, byte for byte,
with readable TS so people can inspect the compiler for hidden behavior. Compare
raw stdout/stderr and exit/termination without normalization; later effects need
parity too. Preserve auditable TS bootstrap sources, provenance and reproducible
stage evidence; finite tests/readability do not constitute a universal proof.
Begin self-hosted development when basic facilities and reliable TS output permit,
keeping the igniter active for a transition period until confidence is sufficient.
Preserve the TS bootstrap permanently after active igniter development ends.

Example 017 now compiles a restricted signed-integer report line into readable
Node-independent TS with a visible adapter. Nine valid cases match the igniter's
stdout/stderr bytes and status, including Int boundaries; strict TS and translated
JS checks pass. All 130 interpreter groups and 9 editor groups pass. A quoted
closing-delimiter parser defect discovered by the example is fixed with regression
coverage. Preserve as igniter-v0.1.0-alpha.17; this is not a self-hosted compiler
or proof of browser/AS/Wasm execution. See
[target/safety direction](lite://repo/research/investigations/INV-061-first-compiler-output.md) and
[implementation evidence](lite://repo/research/investigations/INV-061-ts-emission-and-parity.md).

## Stage-0 parity burndown, 2026-11-01

Owner direction: the TS igniter and the generated compilers must converge into
the same compiler for the bootstrap surface. The route is a burndown: run stage
0 and the generated target compiler over the same Lite source, compare status,
stdout, stderr and emitted artifact bytes, record the first difference, close it,
and repeat. The endpoint is `T2 == T`, `C2 == C` and exact corpus parity, at
which point T/C are the igniter for the bootstrap surface.

The operational loop, difference log and explicit T11-T13 / C01-C23 / T21-T23
ladder are in bootstrap parity. This selects a work
method, not a new language feature: S stays inside L. Stage 0 is feature-frozen
during bootstrap: new capability is Lite-first, and igniter-only features are
debt rather than progress. Full replacement of the TS igniter for features
outside L remains a separate owner decision.

## Provisional L0 bootstrap libraries, 2026-11-01

P2 creates declaration-only helpers under `lib/core/` for checked Int64
arithmetic, text, source positions, diagnostics, formatting, list search and
Lite test assertions. They are provisional bootstrap support, not `lite-stdlib`:
no stable API, no example/sample imports and no design-specification status. The
TS/C manifests list the compiler-used files before the emitters, and the
compiler adopts them without changing the 50 program / 42 rejection baseline.
`lib/core/test.lts` and `lib/tests/` stay test-only. See
[the library README](lite://repo/lib/README.md) and
[P2](lite://doc/compiler/bootstrap-readme).

## Lite-written lexer checkpoint, 2026-11-01

P3 adds `compiler/src/lexer.lts` and the
token-dump helper `compiler/tests/lexer/lexer-dump.lts`.
It emits name, keyword, Int, String, Bool, symbol and EOF tokens with offset,
line and column; skips nested and raw comments; decodes the selected string
escapes; and rejects Int magnitudes above the signed-minimum magnitude. Focused
fixtures live under [`compiler/tests/lexer/`](lite://repo/lib/tests/compiler/lexer).

The full gate tokenizes the expanded TS S, the C emitter, the lexer sources and
all 92 compiler cases. Five rejection fixtures fail lexically for their expected
reasons; the other cases tokenize. The fast lane skips this full-S sweep
(`LITE_SKIP_HEAVY=1`). No parser or emitter behavior is claimed. See
[P3](lite://doc/compiler/bootstrap-readme).

## Manifest-order compiler source, 2026-11-01

P4 splits the compiler into ordered source files under `compiler/src/`: shared
`frontend.lts`, target `*-literals.lts`, `emit-*.lts` and `driver-*.lts`, plus
the Lite lexer and parser. The TS/C manifests list L0 libraries, literal
encoders, front-end, emitter and driver in dependency order. `lite-compile-ts` compiles the
manifest bundle through `igniter/bundle-cli.ts`; compiler source and `lib/core`
contain no `importFlatAll` directives. The old `compiler/ts-emitter.lts` and
`compiler/c-emitter.lts` paths are generated compatibility bundles matching the
manifest text. The temporary loader directive remains only in test helpers under
`compiler/tests/` and `lib/tests/`.

The parser now parses expanded S, L0, the lexer and all program cases, and
rejects unsupported declarations by name. Value-`if` branches are currently
single-expression blocks. Current artifacts and diagnostics are unchanged. See
[P4](lite://doc/compiler/bootstrap-readme).

## Lite checker foundation, 2026-11-01

P5 completes the Lite checker in `compiler/src/check.lts`.
It collects source-order symbols and signatures; validates type names, aliases and
cycles; and checks scopes, local/assignment/initializer types, Bool conditions,
arity, arguments, returns, tuple/list/field/index types, mutation grants and
break/return placement. Fixtures live under
[`compiler/tests/checker/`](lite://repo/lib/tests/compiler/checker). Expanded S checks, the
50 program and 42 rejection cases keep exact artifacts/diagnostics, and invalid
focused cases are rejected before emission. Current
artifacts and diagnostics are unchanged. See
[P5](lite://doc/compiler/bootstrap-readme).

## T00 to T11 to T12 priority, 2026-11-01

The immediate bootstrap priority is T00 → T11 → T12. T11 is stage 0 running S on
S and emitting TS; T12 is T11 running on S and emitting TS. Both must typecheck,
run and have recorded hashes before C work starts. Prefer byte-identical
T12 == T11 and record the first difference in the parity ledger otherwise. No
separate IR artifact is required; TS/C text is the deliverable.

## Direct TS/C emission, no separate IR, 2026-11-01

The deliverable for P6/P7 is runnable TS and C compiler artifacts, not an IR. The
compiler emits target text directly while parsing/checking, matching the existing
restricted compiler and bootstrap default B3. A flat internal item/instruction
stream may be used if it simplifies both backends, but it is not a separate
persisted artifact or a prerequisite.

## TS runtime groundwork, 2026-11-01

P6 started with standalone TS runtime helpers (since folded directly into inline helpers emitted by `compiler/src/emit-ts.lts`):
checked signed 64-bit arithmetic, code-point text length/index/slice, list value
copies, runtime faults and a `runMain` exit adapter. Direct tests cover overflow,
zero division, floor division/modulo, Int64 minimum text, Unicode positions,
copy isolation and fault status. The full TS emitter, Node I/O adapter, corpus
parity and T-from-S gate remain. See
[P6](lite://doc/compiler/bootstrap-readme).

## Lite-written arithmetic front-end exercise, 2026-10-31

Under automatic selected-scope progression, example 016 now parses and evaluates
integer arithmetic using existing Lite features, without a new host helper or
language change. It retains token tuples, uses self recursion and private
value/position pairs, and checks full input consumption. The unchanged preserved
alpha.15 interpreter runs/checks this source successfully.

Strict checking, 125 interpreter groups and 9 editor groups pass, including real
launcher syntax/arithmetic failures and silent check-only mode. Preserve the
application milestone as igniter-v0.1.0-alpha.16. This is not a full Lite parser,
AST/IR selection, code-generation backend or self-hosting result. First compiler
source/output/rebuild contracts remain open; see
[INV-061 evidence](lite://repo/research/investigations/INV-061-lite-arithmetic-front-end.md).

## Temporary text helpers approved and retained scanning delivered, 2026-10-31

The user explicitly replies "Approve these temporary text helpers" to the focused
INV-016 review in `d3122b9`. Accept textLength/textAt/textSlice as temporary
positional runner helpers with code-point positions, half-open intervals and
terminal BoundPanic on invalid bounds. Combining marks count separately; no
normalization, grapheme grouping, String indexing syntax or full Unicode profile
is selected. The earlier alpha.5 implementation did not supply consent.

The [015 scanner](lite://play/example/retained-tokens) now returns a list of named
token tuples before traversal/output, using the already approved list/function
features. Unsupported input reports an error and exits 2 before partial tokens
are printed. Strict checking, 122 interpreter groups and 9 editor groups pass,
including real launcher/check-only cases. Preserve this consent/application
milestone as igniter-v0.1.0-alpha.15. See
[INV-016 evidence](lite://repo/research/investigations/INV-016-igniter-text-operations.md).

## Approved FVP list delivery, 2026-10-31

The user replies "Approve this FVP list slice" to the concrete proposal committed
in `8f637d6`. The igniter implements builtin List<T> typed construction, including
typed empty literals, scalar/flat-tuple elements, ordinary sequence copies,
readable indexing/traversal and the four end operations through explicit mut
grants to named writable bindings. A fixed binding's mut permission does not
permit whole-binding replacement; var remains separate. Prior copies and loop
snapshots retain their evaluated sequence values under later mutation.

Bounds/empty pops use approved temporary terminal BoundPanic diagnostics, and
catchable host resource failures retain existing terminal CLI handling. The
implementation uses immutable host sequence updates; no native layout, capacity
strategy, optimizer or performance result is claimed. General generics, views,
capacity APIs, indexed writes, user-function mut parameters, complex/overlapping/
reentrant grants and recovery remain unimplemented.

Strict no-emit checking, all 120 interpreter groups and 9 editor groups pass,
including the real [013 example](lite://play/example/growable-lists), check-only
mode and located empty-pop diagnostics. Preserve as igniter-v0.1.0-alpha.14;
see [INV-055 evidence](lite://repo/research/investigations/INV-055-fvp-list-slice.md).

## List end-operation names selected, 2026-10-31

Following the copy-first clarification, INV-055 reviews the existing
push_front/push_back/pop_front/pop_back proposal in `65db67f`. The user accepts
that canonical family with "sure" and asks for uninterrupted progression until
another permission is required. Retain explicit mutation grants and the selected
direct-pop fault behavior. Generic punctuation, construction, public argument
labels, module placement and allocation failures are not selected. No executable
list increment is claimed. See [the decision](lite://repo/research/investigations/INV-055-fvp-list-operations.md).

## Copy-first FVP direction clarified, 2026-10-31

After automatic deliveries through alpha.13, INV-055 raised owner-copy eligibility
and the concrete collection surface. The user clarifies the current focus:
copies now, compiler/post-compilation optimization of physical copying, explicit
noncopying modes later. Current FVP list values with copyable elements preserve
their ordinary copied sequence independently of later source mutation; designing
noncopyable owners or clone/move/borrow syntax is not a prerequisite. Optimization
must preserve selected values, effects, failures and access contracts.

The later explicitly approved FVP slice above selects bounded List<T> construction,
end helpers and terminal diagnostics. Permanent capacity/allocation behavior and
noncopying syntax remain separate; no optimization implementation is added.
Broader resource eligibility remains separate. Growth is not asserted to be a
prerequisite for every possible self-hosting approach. See
[the investigation](lite://repo/research/investigations/INV-055-fvp-owner-boundary.md).

## Named user-function call delivery, 2026-10-31

INV-031 implements existing fixed-slot argument routing: unnamed entries fill
next-unfilled slots, names select slots and can replace positional contributions,
and explicit labels remain unique. Check all expressions and final slot types;
evaluate callee then every supplied expression in written order before invocation.
Strict checking and 108 interpreter groups pass, including example 012 through
the launcher. Defaults, spread, access grants and builtin public labels remain
unimplemented. Tag igniter-v0.1.0-alpha.13; see
[INV-031 evidence](lite://repo/research/investigations/INV-031-fvp-named-calls.md).

## Explicit tuple label conversion delivery, 2026-10-31

INV-022 implements the selected receiving-declaration bypass for stored flat
scalar tuples: preserve ordered shape/types and values, expose destination labels,
and keep source labels intact. Ordinary replacements/arguments/returns still
check labels. Fresh constructors needing contextual routing remain unsupported.
Strict checking and 102 interpreter groups pass, including example 011 and
check-only execution through the launcher. Tag igniter-v0.1.0-alpha.12; see
[bounded evidence](lite://repo/research/investigations/INV-022-fvp-label-conversion.md).

## Mixed tuple FVP delivery, 2026-10-31

Under the automatic selected-scope workflow, INV-022 now executes interleaved
named/unnamed flat scalar tuples and matching annotations. Written order,
label-sensitive transfers, copies and homogeneous array elements are preserved.
Strict checking and 97 interpreter groups pass, including example 010 through
the root launcher and check-only mode. This implements existing decisions;
contextual routing, nested tuples and broader patterns remain unimplemented.
Preserve the source as igniter-v0.1.0-alpha.11. See
[INV-022 evidence](lite://repo/research/investigations/INV-022-fvp-mixed-tuples.md).

## Automatic selected-scope progression, 2026-10-31

The user authorizes automatic investigation and delivery of already selected
syntax/features within bounded INV scope, without stopping for another prompt.
Continue through investigation, implementation, checks and atomic commits. Stop
at a concrete unresolved behavior, conflicting decision or required scope/new
design expansion; new syntax/features/APIs still require explicit consent.
See the [workflow rule](lite://repo/research/investigations/README.md#automatic-progression-within-selected-contracts).

## Approved readable fixed-array increment, 2026-10-31

The user accepts the INV-054 proposal with "sure". The igniter now executes
nonempty homogeneous fixed-array literals of existing scalars/flat tuples,
Int bracket reads, literal dot reads, explicit [T; N] function inputs/results
and action traversal with optional as item. Literal elements, receivers/indices
and traversal sources retain their selected evaluation rules and ordinary copies.
Items are fixed/scoped per entry; nearest-loop exits and function/program exits
retain their existing targets. Runtime bounds use the temporary BoundPanic
diagnostic; static dot positions fail before execution.

Strict checking and all 93 interpreter test groups pass, including the real
[009 example](lite://play/example/fixed-arrays) through ./bin/lite run. Empty array
construction/default element typing, union-element inference, nested arrays,
element mutation, growth, access grants, slices, metadata and native layout remain
unimplemented. No length/count helper or public panic API is invented. Preserve
prior tags and add igniter-v0.1.0-alpha.10. See
[INV-054 evidence](lite://repo/research/investigations/INV-054-fvp-fixed-arrays.md).

## Named-field tuple igniter increment, 2026-10-31

After the intervening I/O request and earlier-example prompt fixes, the user
asks to continue the deferred named-tuple scope. The igniter now executes the
existing selected explicit named entries, =name shorthand, literal field reads
and named tuple function inputs/results for flat scalar shapes. Ordinary stored
transfers check ordered labels/types; numeric access and positional patterns
keep stored order. No implicit labels are inferred from bare value expressions.

Valid fresh constructors needing contextual routing are diagnosed as unsupported,
not silently relabeled/reordered or treated as evidence of a new order rule.
Mixed/nested tuples, named patterns, spread/rest, declaration-site conversion and
field mutation remain unimplemented. Strict checking and all 79 interpreter test
groups pass, including the root-command [008 example](lite://play/example/named-tuples).
Preserve prior tags and add igniter-v0.1.0-alpha.9. Experimental text-helper
consent, full ownership/layout and self-hosting remain separate.
See [INV-022 evidence](lite://repo/research/investigations/INV-022-fvp-named-tuples.md).

## Optional inputInt prompt and multiple report values, 2026-10-31

The user requests this before named tuples and explicitly chooses: inputInt's
optional String prompt goes to stdout with no added newline before the read;
report joins ordinary values with spaces and adds a final newline. The first
String is ordinary printed data, with no template interpretation. ...values means
multiple supplied arguments only, not tuple call spread. Existing argument order,
pre-execution checking, unprompted input, single-value reporting and input faults
remain. reportError/other input signatures, empty report calls and aggregate
reporting are outside this change.

Strict checking and 69 interpreter test groups pass, including the root-command
[007 example](lite://play/example/prompts-and-report). Preserve alpha.1–alpha.7
and tag this source as igniter-v0.1.0-alpha.8. Named tuples remain pending approval;
experimental text-helper consent is unchanged. See
[INV-004 evidence](lite://repo/research/investigations/INV-004-fvp-prompt-and-report-values.md).

## User-requested root run command, 2026-10-31

The user selects ./bin/lite run with shebang forwarding to the current igniter.
The executable root launcher now runs language/examples/006-fixed-tuples.lts directly,
preserving arguments, caller-relative source paths, standard streams and statuses.
It uses node from PATH and forwards the existing --check option. Strict checking
and 63 interpreter test groups pass; preserve as igniter-v0.1.0-alpha.7. This is
CLI access to existing behavior, not a new language feature or compiler backend.
See [INV-004 evidence](lite://repo/research/investigations/INV-004-fvp-execution-path.md#root-shebang-launcher-2026-10-31).

## Approved fixed-tuple igniter increment, 2026-10-31

The user explicitly accepts the proposed construction, .0/.1 reads, positional
destructuring and tuple function inputs/results subset. It implements existing
selected syntax and value/shape rules, adding no builtin or new language spelling.
The first subset is flat unnamed tuples of existing scalar values, with exact
arity/types, singleton/grouping/Unit distinctions, source-once destructuring,
ordered receiver shadowing, value copies and compatible whole-value replacement.

Strict no-emit checking and all 62 interpreter test groups pass, including the
real [006 example](lite://play/example/fixed-tuples). Preserve alpha.1–alpha.5
and add igniter-v0.1.0-alpha.6. Named/mixed/nested/rest tuples, member mutation,
access grants, tuple reporting/equality, native layout and self-hosting remain
unimplemented at this increment. The text helpers later receive separate
explicit consent on 2026-10-31.
Coverage: [fixed tuples](lite://repo/igniter/README.md#flat-fixed-tuples).
Evidence and approval: [INV-022](lite://repo/research/investigations/INV-022-fvp-fixed-tuples.md).

## Explicit design consent required, 2026-10-30

The user requires explicit consent before new language syntax/features, including
temporary builtins and observable semantic choices. "Ok next" is not approval
for unspecified additions. Investigate new choices when needed and obtain consent
before implementation or selection; continue already approved work within scope.
At this 2026-10-30 correction, textLength/textAt/textSlice remained experiments
awaiting consent despite tests and alpha.5. The later explicit approval above
settles only their exact temporary FVP scope. See the [workflow rule](lite://repo/research/investigations/README.md#explicit-consent-for-language-changes)
and [INV-016 correction](lite://repo/research/investigations/INV-016-igniter-text-operations.md#scope-and-contracts).

## Igniter text-scanning increment, 2026-10-30

Computed String + String concatenation and temporary textLength/textAt/textSlice
helpers now support a small arithmetic tokenizer written in Lite. The helpers
use consistent zero-based code-point positions and half-open slices; empty
intervals are valid and invalid bounds fault without wrapping/clamping. Arguments
evaluate once before the bounds check. Their names, position unit and terminal
BoundPanic diagnostic remain provisional, not a permanent String or panic API.
Full text policy and the detailed earlier text-profile proposal remain open/deferred.

The host materializes code points per call; no cheap indexing, native layout,
view/lifetime or performance contract is claimed. Strict checking and all 52 test
groups pass, including Unicode, bounds and real CLI probes. Preserve earlier
tags and add igniter-v0.1.0-alpha.5. The example is not a full Lite lexer, parser,
native compiler, or self-hosted build chain.
Coverage: [temporary text operations](lite://repo/igniter/README.md#temporary-text-operations).
Evidence: [INV-016](lite://repo/research/investigations/INV-016-igniter-text-operations.md).

## Igniter typed-function increment, 2026-10-30

The interpreter now executes explicit scalar-annotated functions, positional
calls, tail/explicit returns, and own-name/self(...) recursion. Call activations
have separate locals; named helper reads preserve lexical identity and live
replacement. Each call selects its callee once before evaluating its arguments.
Returns cross loops to their function; break/continue cannot cross function bodies.

Surrounding function-valued dependencies are admitted for this bounded host
implementation. Scalar captures, surrounding writes, later helper references,
inference, callable inputs/results, and general routing remain unsupported.
This does not resolve language-wide capture eligibility, lifetime, or ABI design.
Strict checking and all 43 test groups pass, including real CLI factorial success,
negative-input exit, and an evaluator overflow case. Preserve alpha.1–alpha.3 and
add igniter-v0.1.0-alpha.4. No native or self-hosted compiler is claimed.
Coverage: [typed functions](lite://repo/igniter/README.md#typed-user-functions).
Evidence: [INV-030](lite://repo/research/investigations/INV-030-igniter-functions.md).

## Igniter action-loop increment, 2026-10-30

The next implementation adds Boolean-condition and unconditional loops used as
actions. Conditions are checked before each body entry; bare continue skips the
tail and returns to the header, while bare break stops the nearest loop without
another condition check. Body locals reinitialize on each entry and lexical
shadows do not redirect the header. Runtime faults and program exit propagate.

Value-producing loops, metadata, iterables/ranges, tags/payload exits, transfers
from headers to an enclosing loop, and then/finally are rejected as unsupported.
This is a bounded implementation, not a revision of the wider loop semantics.
Strict checking and all 30 test groups pass, including the real sentinel-input
example. Version 0.1.0-alpha.3 gets a new tag; prior milestones remain fixed.
Coverage: [action loops](lite://repo/igniter/README.md#action-loops).
Evidence: [INV-035](lite://repo/research/investigations/INV-035-igniter-action-loops.md).

## Igniter Boolean and conditional increment, 2026-10-30

The next experimental increment implements existing Bool-only conditions,
short-circuit logic, all ten adjacent-pair comparisons, lexical block scope,
and basic if/else-if/else expressions. Whole-program checking precedes effects.
Value branches require matching types for now; partial conditional values,
guarded initializers/assignments, result unions, pattern guards, and then/finally
are rejected as unsupported. The wider selected semantics are unchanged.

Strict typechecking and all 22 Node test groups pass, covering skipped effects,
chain evaluation counts, scope and Unit tails, and negative cases. Version
0.1.0-alpha.2 receives a new milestone tag; alpha.1 remains fixed.
Implementation: [conditions and block values](lite://repo/igniter/README.md#conditions-and-block-values).
Evidence: [INV-015](lite://repo/research/investigations/INV-015-igniter-boolean-conditionals.md).
No loops, user functions, native compiler or self-hosted chain is claimed.

## TypeScript/Node replaces Python; first igniter checkpoint, 2026-10-30

- The user replaces the Python igniter with tightly typed TypeScript executed
  directly by Node, using the latest stable toolchain. At implementation time,
  Node 26.13.0 and TypeScript 7.0.2 were verified; versions are pinned rather than
  leaving bootstrap builds dependent on a moving latest alias.
- Use erasable TS syntax and a separate strict no-emit typecheck: Node's direct
  runner strips types without checking them. No transpilation tool, runtime npm
  dependency, or long-term framework is introduced. The early LiteLang self-hosting
  and preserved stable-tag/source-chain direction remain unchanged.
- The experimental first checkpoint is now implemented in igniter/. Its real
  tests cover checking before effects, bindings, checked numeric behavior, I/O,
  exit, and focused outcomes for lessons 001/002/020. This is not implementation
  of the full language or a self-hosted compiler.
- Helper formatting, exit default/range, basic text handling, and mixed-numeric
  restrictions are documented as provisional implementation behavior, not
  permanent language selections. Broader semantics remain open where stated.

Implementation/commands/limits: [igniter guide](lite://repo/igniter/README.md).
Owner: [TypeScript igniter and early self-hosting](lite://doc/tooling-and-learning#typescript-igniter-and-early-self-hosting).
Investigation: [INV-061 follow-up](lite://repo/research/investigations/INV-061-fvp-implementation-language.md#typescriptnode-replacement-and-implementation-2026-10-30).
The earlier Python choice below is superseded; it produced no Python seed.

## Independent release streams, 2026-11-02

- Naming clarification: **igniter** is the entity; bootstrapping the project is
  its responsibility. Release workflow, archive and guide names use igniter.
  Bootstrap stages, rebuild chains and fixed-point checks describe the process.
- Owner selection: `lite-v*` identifies umbrella releases, `lang-v*`
  language-only changes and `script-v*` scripting-part changes. These have
  separate versions. lite-lang uses `lang-v*`, LiteScript uses `script-v*`,
  and lite-compiler uses `compiler-v*`.
- Compiler fixes and coverage (`compiler-v*`), igniter (`igniter-v*`), CLI
  (`cli-v*`), formatter (`formatter-v*`), runtime (`runtime-v*`) and libraries
  (`std-v*`) can progress independently. Shipping a full igniter snapshot
  for a component release does not bump every component.
- Every release manifest names the tagged component, the complete version
  combination and exact source/builder identities. `versions.json` records
  explicit versions except the igniter's existing package version; unassigned
  entries remain `null`. Tags must match the committed version.
- This selects release identities, not new language/script semantics or a
  completed formatter, stable stdlib or native compiler. No tag or version bump
  is introduced by this selection.

Owner: [version streams](lite://doc/versioning-and-naming#2-version-streams).
Implementation: [release automation](lite://doc/release-automation).

## Stable bootstrap version tags and source history, 2026-10-30

- The user emphasizes tagged versioning and version control as essential to
  rebuilding from the igniter. Tag required igniter/compiler milestones at exact
  commits and preserve their source history. Do not move/delete published or
  bootstrap-referenced tags; corrections receive new versions/tags.
- Record which exact builder tag/commit builds which source tag/commit, required
  host tools, and the build/check steps for advancing the chain. Keep the
  compatibility map with source control and verify the complete route when built.
- Ordinary investigation commits need no release tags. Exact igniter tag naming,
  milestone numbers, and bootstrap-record format remain open. No tag, version
  bump, release, or verified bootstrap result is created by this selection.

Owner: [bootstrap source continuity](lite://doc/versioning-and-naming#bootstrap-source-continuity).
[INV-061](lite://repo/research/investigations/INV-061-fvp-implementation-language.md#bootstrap-versioning-clarification-2026-10-30)
records the clarification.

## Minimal Python igniter and early self-hosting, 2026-10-30

**Historical host choice:** Python is superseded by the TypeScript/Node decision
above before any Python implementation was written. The minimal-seed,
self-hosting, and preserved-source-route direction remains selected.

- Accept Python 3 with standard library only as the minimal bootstrap igniter for
  the experimental interpreter. Avoid building enduring Python infrastructure.
- Select early self-hosting: move compiler development to LiteLang as soon as
  the language can implement its compiler, then stop developing the Python path.
  This selects the intended self-hosted implementation language, superseding the
  prior claim that the future compiler language is wholly open.
- Preserve the versioned igniter and compatible Lite-written compiler sources
  so a new user can build forward to the current compiler. Retiring active Python
  development does not mean deleting the bootstrap seed or source history.
- Exact supported seed subset, self-hosting threshold, first compatible compiler,
  output/backend, intermediate revisions/artifacts, host prerequisites, chain
  verification, and reproducible rebuild procedure remain open. No direct
  seed-to-latest shortcut or working compiler/bootstrap is claimed.
- This is a growth direction, not a reason to enlarge the selected first runnable
  checkpoint into a full compiler or build/release system now.

Owner: [Python igniter and early self-hosting](lite://doc/tooling-and-learning#typescript-igniter-and-early-self-hosting).
[INV-061](lite://repo/research/investigations/INV-061-fvp-implementation-language.md#igniter-and-self-hosting-selection-2026-10-30)
records the selection; [INV-061.06](lite://repo/research/investigations/SUBTOPICS.md#inv-061-06)
tracks the unresolved source-bootstrap route.

## Defer detailed text design for the FVP, 2026-10-30

The user accepts narrowing the immediate text work to basic quoted text and
temporary inputLine/inputWord/report helpers. Defer the detailed UTF-8/escape/
line/word proposal; it remains unselected. Use simple temporary scaffolding and
define behavior when concrete examples need it rather than requiring complete
encoding/Unicode or mixed-input contracts before starting the interpreter.
Preserve already-selected input-fault and explicit-output rules and document
actual supported behavior/limitations. No implementation is claimed.

Owner: [first executable checkpoint](lite://doc/tooling-and-learning#first-executable-checkpoint).
[INV-016 scope correction](lite://repo/research/investigations/INV-016-01-fvp-text-profile.md#fvp-scope-correction-2026-10-30)
records the deferral; permanent text semantics are not settled by this decision.

## Temporary FVP numeric profile, 2026-10-30

- Select checked signed 64-bit integer values and one 64-bit binary floating
  family for the first experimental interpreter, not permanent Float/Float64
  widths or a native ABI. Integer overflow, including negated minimum and minimum
  divided by -1, raises a typed arithmetic panic rather than wrapping.
- Division by integer or floating zero faults. Reject non-finite source/input
  values; arithmetic producing a non-finite floating result raises a typed panic.
  Source-literal diagnostics and helper input faults remain distinct channels.
- Keep selected division: 7 / 2 is 3, -7 / 2 is -3, and 7.0 / 2 is 3.5.
  Do not substitute floating computation for exact integer division.
- Exact rounding/underflow/subnormals, mixed promotions beyond selected division,
  literal/signed-boundary parsing, concrete fault categories and formatting remain
  open. This is disposable FVP scaffolding, not a numeric implementation result.

Owner: [temporary FVP numeric profile](lite://doc/numbers#temporary-fvp-numeric-profile).
[INV-014](lite://repo/research/investigations/INV-014-01-fvp-numeric-profile.md#selected-bounded-profile)
records acceptance. Language-wide numeric contracts remain reviewable and open
where not selected separately.

## First executable interpreter checkpoint, 2026-10-30

- Select one ordered file with comments/separators, integer/floating/text values,
  inferred := bindings and reads, var bindings and = replacement, basic + - * /
  arithmetic with unary minus/grouping, and temporary input/report/exit calls.
- Preserve selected language rules for admitted forms; parse/check before
  execution and diagnose unsupported or invalid code. Target a probe with inputs
  7 and 5, a var holding their sum, replacement with twice that sum, and explicit
  report of 24. No implicit binding dump or file-result display is introduced.
- Add conditionals/Booleans, loops, user functions, tuples/destructuring, and
  richer types after the first runnable slice; relative order remains open.
  This checkpoint is neither the final FVP ceiling nor completion of all 001–020.
- Remaining numeric/text details, helper contracts, internal structure, and later
  coverage remain open. No execution is claimed.

Owner: [first executable checkpoint](lite://doc/tooling-and-learning#first-executable-checkpoint).
[INV-002.02](lite://repo/research/investigations/INV-002-02-fvp-first-runnable-slice.md#selected-first-runnable-slice)
records acceptance and the candidate probes.

## Small interpreter for the FVP, 2026-10-30

- Select a small interpreter for the first viable product: read one source file,
  parse/check the supported subset, and execute it with the temporary input,
  reporting, and exit helpers. Native compilation remains a later goal.
- Preserve selected language semantics for supported features and diagnose
  unsupported features clearly. No native emission, cache, JIT/bytecode engine,
  full debugger, module/package system, or dual execution path is a gate for
  this first runnable experiment.
- The first executable feature checkpoint is subsequently selected above.
  Python is subsequently selected as the minimal igniter; concrete internal structure, numeric/text details,
  later feature coverage, remaining helper contracts, and native backend remain open.
  This selects the execution mechanism, not an implemented interpreter or a
  measured performance/footprint result.

Owner: [FVP interpreter](lite://doc/tooling-and-learning#fvp-interpreter).
[INV-004](lite://repo/research/investigations/INV-004-fvp-execution-path.md#interpreter-selection-2026-10-30)
records acceptance; the existing native deployment priority remains selected.

## Temporary input fault policy, 2026-10-30

- Accept invalid input or EOF before the requested value is available as an
  input fault for the temporary inputInt/inputFloat/inputLine/inputWord helpers.
  An unhandled fault gives a clear diagnostic and nonzero run status.
- Do not fabricate 0/empty text or automatically retry. A deliberately supplied
  empty line remains a valid empty inputLine value; no available line at EOF
  is a failed read.
- Exact parsing/ranges, token/line consumption, concrete fault category/transport,
  recovery support, and diagnostic/status codes remain open. Preserve the
  language's selected recovery/cleanup semantics wherever supported; this does
  not select a raw abort or permanent stdlib API.

Owner: [temporary input failures](lite://doc/tooling-and-learning#temporary-input-failures).
[INV-004](lite://repo/research/investigations/INV-004-fvp-execution-path.md#temporary-input-failure-selection-2026-10-30)
records acceptance. No input helper or runtime test is implemented.

## Disposable FVP scaffolding, 2026-10-30

The user explicitly reaffirms that these temporary facilities will be cleaned up
later. Input/report helpers, the provisional exit surface, and any experimental
teaching flags/marks may be removed or replaced rather than preserved as permanent
APIs. Their current names and temporary implementations carry no long-term API
compatibility promise. This confirms the provisional scope of the selections
below; it does not implement helpers or select the proposed inspection tools.

Owner: [temporary FVP input and reporting](lite://doc/tooling-and-learning#temporary-fvp-input-and-reporting).

## Report-only errors and explicit FVP exit, 2026-10-30

- Accept reportError as report-only: a successful call does not terminate or
  mark the run failed. Keep reporting separate from requesting termination.
- Accept normal FVP completion as status 0 and rejected programs/unhandled fatal
  execution failures as nonzero; exact failure codes and full failure policy
  remain open. The block's Unit result is not an exit code.
- Select the user's exit(errCode?) as the explicit way to end the current
  program run, with an optional code. exit() and exit(1) are illustrative calls;
  the question mark expresses argument optionality rather than call-site syntax.
- Omitted-code default, accepted code type/range/conversion, cleanup/finally,
  buffering/flushing, embedding, argument failures, and recovery interception
  remain open. Do not infer a raw process abort or an exception mechanism from
  the name exit. Input failures and reporting I/O failures remain separate.

Owner: [FVP completion and explicit exit](lite://doc/tooling-and-learning#fvp-completion-and-explicit-exit).
[INV-005](lite://repo/research/investigations/INV-005-fvp-completion-and-reporting.md#report-only-and-explicit-exit-selection-2026-10-30)
records the selection. No implemented exit operation or runtime result is claimed.

## Temporary FVP input and reporting helpers, 2026-10-30

- Adopt the user's temporary/fake FVP helper surface: inputInt, inputFloat,
  inputLine, inputWord, report(...), and reportError(...). Supply a minimal way
  to experiment with language features before building module/stdlib machinery.
- Select the temporary names and roles, not a permanent standard-library API,
  complete callable/variadic signatures, or an implementation. report supersedes
  the assistant's illustrative show name. Input/output still requires explicit
  calls; no automatic binding dump or change to Unit/block-result rules follows.
- Real versus scripted/mock input, exact parsing/consumption and types,
  formatting/newlines/destinations remain open. The subsequent input-fault policy
  above resolves invalid input/EOF behavior. reportError's report-only role
  and a separate exit operation are subsequently selected above; failures during
  reporting still need contracts. Additional helpers are not selected merely by
  the user's trailing ellipsis.
- This provisional FVP surface does not choose an interpreter/native backend or
  revise the deferred .lt no-implicit-import or replaceable-stdlib direction.

Owner: [temporary FVP input and reporting](lite://doc/tooling-and-learning#temporary-fvp-input-and-reporting).
[INV-004](lite://repo/research/investigations/INV-004-fvp-execution-path.md#temporary-helper-selection-2026-10-30)
records the selection and remaining contracts. No runtime verification is claimed.

## FVP focus before module architecture, 2026-10-30

- The user clarified that .lt versus .lts discussion is premature for the
  immediate **first viable product**. Focus investigation on getting a tiny
  supported language subset running with explicit observation.
- Keep the recorded source-kind direction as later design context; it is not a
  requirement to implement two modes, module imports, or packaging for the FVP.
  Defer INV-003.04's script-importability discussion without selecting its
  recommendation. Existing .lts sample names can remain.
- Standard-provider swapping, interface/implementation layout, module initializer
  effect restrictions, and metaprogramming/macros remain later investigations.
  A selected long-term direction is not automatically an FVP acceptance gate.
- Preserve selected semantics for whatever the FVP supports and clearly diagnose
  unsupported features. This clarification selects neither an execution backend
  nor a complete feature list. No compiler implementation is claimed.

Owner: [immediate FVP focus](lite://doc/principles#immediate-focus-first-viable-product).
[INV-003.04](lite://repo/research/investigations/INV-003-04-script-to-module-boundary.md#fvp-scope-correction-2026-10-30)
records the deferral; no runtime result is claimed.

## Distinct source kinds and replaceable standard modules, 2026-10-30

- Select .lts for convenient scripts with an implicit executable file body and
  .lt for declaration-oriented source belonging to packages/modules. Module
  headers, exports, initialization, and file-to-module mapping remain open.
- .lt has no implicit imports, including names such as Int and Bool. Access
  module-owned definitions through qualification or explicit member introduction.
  Local aliases are possible; exact import/unpack/using syntax is not selected.
  Syntax and literal typing do not themselves import namespace names.
- Select the goal that even the standard module/file is replaceable through an
  explicit dependency/provider model. The name std grants no ambient access.
  Replacement configuration, compatibility checks, versions/ABI, and the boundary
  between compiler primitives and module definitions remain open.
- Script-mode convenience names with a warning or runner log remain a proposal,
  illustrated by lite run script.lts. No convenience set, diagnostic policy,
  activation rule, or run/build parity is selected. Imported .lt modules retain
  explicit dependencies. Program output and tracing still require explicit acts.
- This supersedes the single .lite suffix and general-prelude scope. Rename the
  20 lesson files and 520 catalog paths to .lts, preserving lesson bodies and
  dated historical snapshots. No tool implementation or legacy input alias is
  implied, and no component release/version bump is made.

Owners: [source kinds](lite://doc/modules-and-packages#distinct-script-and-module-files),
[replaceable standard modules](lite://doc/modules-and-packages#replaceable-standard-modules),
[script convenience proposal](lite://doc/modules-and-packages#prelude), and
[source naming](lite://doc/versioning-and-naming#source-file-kinds).
[INV-003.03 and partial INV-003.04](lite://repo/research/investigations/INV-003-03-script-environment.md#source-kind-and-standard-module-selection-2026-10-30)
record the discussion and remaining questions. No compiler/runtime is implemented.

## Explicit current-function self calls, 2026-10-29

Recorded 2026-10-30:

- Select self(...) to call the implementation currently executing with its
  implementation environment. It does not perform ordinary name lookup or
  reread the live contents of the function's original binding. Shadows and
  permitted replacement of that binding do not retarget self.
- Ordinary named calls keep ordinary binding lookup. In the recursive-shadow
  probe, self(n - 1) recurses into the new implementation and yields 0 for
  step(3); the ordinary step(n - 1) selects the earlier binding and yields 4.
- Use ordinary call argument evaluation, type/access/result checks, and
  failure/cleanup behavior. This is not a loop transfer, tail-position-only
  form, or tail-call optimization guarantee. No separate header is required.
- Keep the earlier no-earlier-target implicit own-name case. Selecting self
  does not make it mandatory for every recursion. Standalone/first-class self,
  name collisions and reservation, other invocation forms, full nested/outer
  targeting, and recursive inference remain open. No object-receiver meaning,
  function tags, or unrestricted surrounding access is selected.

Owner: [explicit `.fn(...)` self calls](lite://doc/functions#explicit-current-function-self-calls) (note: the 2026-10-29 `self(...)` spelling was superseded by leading-dot `.fn(...)` with lowercase `self` restored as an ordinary non-keyword identifier; see entry above).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md#explicit-self-reference-selection-2026-10-29)
records the original selection; [grammar sketch](lite://doc/grammar-sketch#explicit-current-function-self-calls)
records the updated `.fn(...)` form.

## Readability and reasoning in every decision, 2026-10-29

- Reaffirm readability and ease of reasoning as explicit criteria for every
  design decision. Use minimal source pairs to expose the information a reader
  needs to predict behavior; familiarity alone does not establish novice clarity.
- In the recursive-shadow discussion, an explicit self-call marker was proposed
  to distinguish ordinary binding lookup from calling the current function.
  The subsequent selection above chooses self(...); name collisions and full
  keyword reservation remain open.

Owner of the review criterion: [resolving competing goals](lite://doc/principles#resolving-competing-goals).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md#explicit-self-reference-proposal-2026-10-29)
records the syntax candidates and open semantic questions. The existing
no-earlier-target self-reference selection remains current and reviewable.

## Direct self-reference without an earlier target, 2026-10-29

- Permit a direct function-valued declaration's own name in its deferred body
  when no earlier same-name binding is visible. The explicit-input/result
  countdown example is admitted without a signature-only declaration or header.
- The self-reference selects the current binding, not a strictly later shadow.
  Initialization must still finish before invocation; eager initializer reads
  do not acquire this exception. Keep top-to-bottom execution.
- This selects the shown no-earlier-target case. Ordinary earlier names retain
  lexical lookup; the explicit self form above selects the current implementation.
  Mutual recursion, recursive inference, remaining callable storage,
  surrounding-value eligibility, and escaping lifetime rules remain open.

Owner: [direct self-reference](lite://doc/functions#direct-self-reference-without-an-earlier-target).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md#direct-self-reference-selection-2026-10-29)
records the selection and next conflict probe. No compiler/runtime is implemented.

## First later binding in the defining block, 2026-10-29

- Historical scope, clarified 2026-11-15: for an admitted deferred-body
  reference with no earlier same-block target,
  select the first subsequent same-name ordinary binding declaration in the
  defining executable block. Keep that identity across later shadows and call
  positions; apply the same rule to callable and other ordinary values.
- In the read_value/value-1/intervening-call/value-2/later-call probe, both
  calls return 1. Do not hoist initialization or permit early reads. Existing
  visible bindings, including zero callables, retain priority.
- This selects the demonstrated same-block case only. Nested-scope search,
  declarations in separate conditional regions, self-name collisions,
  module resolution, access eligibility, and lifetime rules remain open.

Owner: [first later binding](lite://doc/functions#first-later-binding-in-the-defining-block).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md#forward-target-with-an-intervening-call-2026-10-29)
records the selection and alternatives. No LiteLang execution is claimed.

## Live reads of admitted surrounding bindings, 2026-10-29

- Where surrounding binding access is permitted, a deferred body reads the
  current value of its original lexical binding when it evaluates that name.
  Do not implicitly snapshot it at function creation. = replacement can affect
  later reads of that var binding; := shadowing cannot retarget the reference.
- Ordinary value copies remain copies. A fixed saved := double can freeze the
  eligible callable value deliberately; no capture-header syntax is selected.
- Evaluate each callee once before its arguments. A permitted replacement during
  argument evaluation does not replace the outer call's already selected callable.
- In the var-corrected mixed probe, x1/x2/x3/x4 are 0/4/4/16. Surrounding-access
  eligibility, permissions, storage, ownership, and escaping lifetime rules
  remain open. The initial static safety direction still applies, and private
  environment fields do not become public callable inputs.

Owner: [live surrounding reads](lite://doc/functions#live-reads-of-admitted-surrounding-bindings).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md#live-binding-reads-selection-2026-10-29)
records the selection. No compiler/runtime or lifetime analysis is implemented.

## Deferred-body binding identity and shadowing, 2026-10-29

- Historical scope, clarified 2026-11-15: the rule below holds for earlier
  symbols in the defining block; a later defining-block symbol now takes
  priority over an outer symbol in the selected nested case.
- Source order still matters when function execution is deferred. For a
  surrounding reference admitted by the access/capture rules, a free
  reference retains the binding already visible under ordinary lexical lookup
  where the function is defined. A later same-name declaration creates a new
  binding and does not retarget that earlier reference; the fixed-value
  read_value shadow probe returns 1.
- This selects binding identity, not permission for implicit local capture or
  snapshot/live capture semantics. The surrounding-access surface is being
  reconsidered in INV-003.02. Mutation,
  retention, and escaping lifetime contracts remain separate. When no suitable
  earlier binding exists, selection among later declarations and self/mutual
  recursion remain open.

Owner: [existing bindings survive later shadowing](lite://doc/functions#existing-bindings-survive-later-shadowing).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md#binding-identity-selection-2026-10-29)
records the selection and surrounding-access reconsideration. The user's
clarified requirement is a defined policy for surrounding runtime values,
including reads, while keeping simple helper calls possible; neither a blanket
outer-name ban nor unrestricted implicit capture is selected. No LiteLang
execution is claimed.

## Initial static initialization enforcement, 2026-10-29

- Reject evident early calls whose reached body would read an uninitialized
  binding. For the initial supported subset, conservatively reject calls whose
  initialization safety cannot be established as well. Distinguish demonstrated
  invalid access from insufficient proof in diagnostics.
- No runtime readiness-check fallback is selected for that subset. The later
  preferred direction requires proof for indirect calls as well; exact proof
  rules, conditional callbacks and escaping functions remain open.

Owner: [initial static enforcement](lite://doc/functions#initial-static-enforcement).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md#initial-static-enforcement-selection-2026-10-29)
records the selected starting direction and unresolved cases. No compiler
implementation, safety proof, or public callable effect/dependency list is claimed.

## Salam reference and multilingual learning proposal, 2026-10-28

- The user adds Salam to the [project reference languages](lite://doc/references#project-reference-languages). Its recorded areas of interest are Persian/English source presentation, teaching/tooling vocabulary, native C/LLVM paths, and modest runtime support. Prior twelve-language comparisons retain their historical scope; Salam's addition does not establish comparison coverage or benchmarks.
- Record the concern that children may need to learn programming concepts and unfamiliar English vocabulary at the same time. Simple English is the project's reference human-language presentation; it is distinct from the set of reference programming languages. Explore learning in a familiar language with an optional bridge back to English, preserving one set of LiteLang semantics.
- Multilingual source remains a proposal. Its desired scope includes keywords, names, predefined types/values, teaching APIs, diagnostics, lessons, and editor support, beyond already accepted Unicode identifiers. Writing system, human language, and transliteration are separate choices. Keyword mappings, supported languages, selection/mixing/versioning, API/name translation, Unicode/bidi rules, conversion guarantees, and measured educational benefit remain open.

Owner of the proposal and its boundaries: [multilingual source and learning](lite://doc/multilingual-source-and-learning). The [investigation points](lite://repo/research/investigations/multilingual-source-and-learning.md) record questions, not findings. No grammar or runtime behavior changes here.

## Lightweight native execution priorities, 2026-10-28

- Lightness is a core design priority: fast native execution, low allocation and memory overhead, fast startup, small runtime support, and small final executables. Ordinary native programs should require neither a VM nor a tracing garbage collector. These are selected goals, not implemented performance or no-GC guarantees.
- Assess execution time, compilation/startup, memory, runtime footprint, and executable/deployment size separately. Specialization/inlining can trade size for speed; required shared-library bytes must remain visible in size accounting. Numeric budgets and target-specific acceptance workloads remain open.
- Preserve selected copy, access, safety, cleanup, and failure behavior. Owned storage with deterministic cleanup, checked views, explicit sharing, static generic specialization, a typed compiler core, C generation, and a later direct LLVM path are recommendations to investigate. No ownership system, implicit move/borrow, backend, ABI, linking mode, freestanding profile, or implementation order is selected.

Owner: [memory and performance](lite://doc/memory-and-performance#lightweight-native-execution-priority). The [investigation focus](lite://repo/research/investigations/lightweight-native-execution.md) links stable questions across memory, compiler, runtime, optimization, and measurement topics; listing questions does not complete their investigations.

## First working targets, 2026-10-28

- Select a tiny working demonstrator before the first useful milestone: execute
  a `.lts` file and observe results so language features can be tried early.
- Select practical scripts as the first useful milestone, including command-line
  arguments, console input/output, and file processing. Foreign calls, explicit
  memory placement, and concurrency remain later investigations.
- Supported demonstrator features follow selected rules; unsupported features
  receive clear diagnostics. Subsequent 2026-10-30 decisions select a small FVP
  interpreter and temporary input/report/exit helpers, followed by the minimal
  Python igniter and early LiteLang self-hosting direction. Commands, native
  backend, full helper contracts, remaining numeric/text details, later feature
  order/coverage, and release targets remain open. No implementation work or
  conformance result is implied.

Owner: [first working targets](lite://doc/principles#first-working-targets).
[INV-001](lite://repo/research/investigations/INV-001-language-goals-and-boundaries.md#working-target-selection-2026-10-28)
records the investigation follow-up. The memory-control usability boundary is
selected below; its mechanisms remain open. Goal-conflict review is also selected
below.

## Ordinary and advanced memory control, 2026-10-28

- Ordinary code should receive safe automatic storage and cleanup without
  routinely requiring manual allocation/freeing, ownership bookkeeping, or
  lifetime annotations. Preserve selected copy/access semantics and understandable
  contracts for consequential copying, sharing, and ownership changes.
- Advanced memory controls must remain available through an explicit step with
  little ceremony, outside the default beginner surface. A built-in memory-module
  import is an illustrative entry point; no import spelling, module name, API,
  or specific facility is selected. Importing APIs does not itself alter
  unrelated code or remove checks; advanced operations need their own contracts.
- This selects ergonomics within one language. Reclamation, ownership inference,
  borrowing, reference counting/cycles, resource copying, placement, raw memory,
  and cleanup timing remain open. Native execution without a mandatory VM or
  tracing collector remains a goal. No advanced implementation is required in
  the tiny demonstrator or first useful milestone.

Owner: [ordinary and advanced memory control](lite://doc/memory-and-performance#ordinary-and-advanced-memory-control).
INV-001's goal-level memory question is partly settled; the memory topics own
mechanisms and concrete safety/cost cases.

## Resolving competing goals, 2026-10-28

- Preserve safety and defined behavior. Assess readability, ceremony, execution
  speed, memory use, runtime support, and executable size case by case against
  concrete uses and explicit costs. Neither convenience nor performance has a
  universal priority over the other goals.
- Record consequential tradeoffs with the use case, competing goals,
  alternatives, selection, costs, and evidence or measurement still needed.
  Distinguish expected costs from measured results. Follow the white paper's
  review questions and continuity's visible-boundary principle.
- Optimization preserves selected observable contracts. Changes to those
  contracts require an explicit design decision. Numeric budgets, feature-level
  acceptance cases, and memory mechanisms remain open.

Owner: [resolving competing goals](lite://doc/principles#resolving-competing-goals).
This settles INV-001's goal-conflict review method, not its remaining technical
capability or implementation questions.

## Initial exercise coverage, 2026-10-28

- Select exercises 001–020 as the tiny demonstrator's initial correctness batch,
  run incrementally as their features become executable. The first runnable
  experiment does not require the entire batch's feature set.
- Add focused examples as conditionals, functions, loops, and other features
  become executable. The 520-exercise catalog guides growth and is not a
  demonstrator completion gate. Exact later milestone coverage remains open.
- Retain the existing acceptance direction: in-program panic-based mismatch
  checks for 001–020, with a grading harness later. Check API, process exit,
  numeric contracts, and observation still need definition. No lesson was
  changed or executed; implemented-but-unverified status remains.

Project policy owner: [sample contributor notes](lite://repo/language/samples/NOTES.md#initial-correctness-batch).
[INV-002](lite://repo/research/investigations/INV-002-01-exercise-contracts-001-020.md) records the
contract inventory and remaining dependencies. This selects coverage, not numeric
semantics or a runner/compiler implementation.

## Source file body, 2026-10-28

- [Source file body](lite://doc/blocks-and-results#source-file-body), selected 2026-10-28: a source file that is run as a program is the outermost implicit executable block; the file boundary supplies the braces and written block constructs still require `{ ... }`. Items execute in written order, and the final item's result is computed then not observed, so a trailing expression is evaluated for its effects and its value discarded rather than rejected. The body completes with `Unit` whether empty, declaration-final, assignment-final, or expression-final. "Bodies always use braces" now distinguishes written block bodies from the source unit.
- This selects the execution model only. Top-level `return`/`break`/`continue` have no enclosing function, loop, or tag target; duplicate top-level names versus module declarations, imported-file behavior and module initialization, recursive function-literal initialization, process exit status, and observable effects remain with their owning topics. No compiler, backend, runtime, or ABI claim follows.

## Block order, deferred bodies, and module lookup, 2026-10-28

- Every executable code block, including a run-file body, evaluates reached
  items top to bottom. The later 2026-11-15 clarification permits eager code
  to resolve later symbols but not read their values before initialization;
  ordinary shadowing preserves the order of the earlier and new bindings.
- A deferred function body may refer to later identifiers. Creating the callable
  does not execute that body or move later initialization earlier. The callable
  binding itself is not hoisted. Name visibility does not permit uninitialized
  reads; exact future-shadow selection, recursion, capture mechanics, and early/
  indirect-call checking remain open. In the op/tmp2 probe, tmp2's initializer
  has not run at the read; an initialized value cannot simply be assumed.
- Module declaration lookup should permit safe forward references without
  mandatory manually maintained headers or duplicated signatures. This does
  not select arbitrary import-time execution or runtime initializer reordering.
  Module identity, cycles, cross-file inference, and scheduling remain open.
- Declaration-oriented modules do not rule out compile-time computation or
  metaprogramming. Those mechanisms, syntax, effects, and proof/diagnostic
  policies remain investigations. Safety is required, not an implementation
  result or permission to access an uninitialized value.

Owners: [block order](lite://doc/evaluation-order#executable-block-items),
[deferred-body lookup](lite://doc/functions#deferred-body-lookup), and
[module lookup](lite://doc/modules-and-packages#module-lookup-without-header-files).
[INV-003.02](lite://repo/research/investigations/INV-003-02-declarations-and-lookup.md) records the
partial selection and remaining gaps; no compiler/runtime verification exists.

## Explicit output and tracing, 2026-10-28

- Re-review retains the implicit source-file body and discarded final result.
  Evaluating a value, declaring/assigning a binding, or completing a file does
  not implicitly display a value. Program output and tracing require an explicit
  source operation or deliberately enabled tool facility.
- Apply this rule to ordinary scripts, the tiny demonstrator, and playgrounds.
  A playground alone is not permission for automatic display. An explicitly
  enabled inspector/tracer may report events in its defined scope without a
  separate request for each event; observation must not re-evaluate expressions.
- Output APIs, formatting/failure contracts, inspection/tracing controls, and
  command names remain open. Diagnostics and unused-value warnings retain their
  separate policies; no new checked effect typing is selected.

Owner: [explicit output and tracing](lite://doc/tooling-and-learning#explicit-output-and-tracing).
[Source-file completion](lite://doc/blocks-and-results#source-file-body) retains its
evaluation rule. [INV-003.01](lite://repo/research/investigations/INV-003-01-top-level-execution.md)
records the reconsideration and selection; no implementation is claimed.

## Recapture, Result inspection, and implicit panics, 2026-10-27

- [LP-0016 r1](lite://doc/proposals/LP-0016-recapture-and-warning-policy) selects legal recapture: capture(T ! Es) is T ! (Es | Panic), equal to the existing type if Es already includes broad Panic. Preserve stored success/failure occurrences, payloads, origins, multiplicity, and order without re-raising them or adding an outward layer. Deliberately nested successful Results remain data. Type deduplication never deduplicates occurrences.
- Type equality does not prove a redundant boundary: a function returning stored outcomes can still produce a separate live panic while evaluating its call. Never reject/warn solely because capture's type is unchanged. An optional proof-based redundancy warning is suppressible; all warnings are suppressible as a general policy. Exact control syntax/configuration and optional defaults remain open, without changing semantics or required errors.
- [LP-0017 r1](lite://doc/proposals/LP-0017-result-failure-occurrence-patterns) selects .err(e) first-occurrence projection as F and .err(...es) ordered all-occurrence collection as [F] for T ! F. Both branch once, no .err pattern matches success, and tag-only .err binds nothing. .ok(value) preserves the complete T. Source inspection changes no stored outcome and performs no hidden propagation or recovery mutation.
- Scalar subpatterns test the first occurrence, not a later matching member; use else filters for category searching. Occurrence internals stay intact. raise e forwards only the bound scalar; raise ...es or outcome! forwards the complete group. This Result-specific collector does not generalize enum constructor rest or tuple-pattern remainder rules. Ownership/providers and physical construction remain open.
- [LP-0018 r1](lite://doc/proposals/LP-0018-implicit-panics-without-effect-declarations) prohibits checked live-panic effect declarations or inferred transitive live-panic lists. Bounds/arithmetic/helper faults stay implicit without appearing in every caller signature. Explicit capture exposes newly caught live panics through broad Panic, retaining concrete categories/payloads for matching.
- Literal panic-bearing outcome returns remain first-class data: an ordinary call of fn(): T ! Panic returns T ! Panic, never T with a silently projected effect. The exploratory fn(): T ! SpecialPanic1 implicit-effect interpretation and exhaustive-bound recommendation are withdrawn. This does not ban custom Panic category types/construction/matching. Non-exhaustive documentary known-fault annotations remain under investigation and have no type, compatibility, or exhaustiveness effect; no annotation syntax is selected.

Normative owners: [panics](lite://doc/panics#no-checked-panic-effect-declarations), [capture](lite://doc/failure-capture-and-unwrapping#recapture-is-allowed), [Result inspection](lite://doc/result-and-errors#failure-occurrence-patterns), and [warning suppression](lite://doc/tooling-and-learning#warning-suppression). These are design rules, not execution/performance validation. Target release versions remain unassigned.

## Early function return from captured recovery, 2026-10-27

- [LP-0015 r1](lite://doc/proposals/LP-0015-early-return-recovery-paths) selects ordinary early-return semantics. For tmp1: T ! (ErrA | ErrB | Panic), `tmp2 := tmp1 else :ErrB { return 1 }` returns 1 from the nearest function/closure whenever ErrB matches, even if ErrA/Panic coexist. tmp2 is never initialized on that path; T ! (ErrA | Panic) describes only continuing paths.
- The 1 belongs to the enclosing function's success contract, never tmp2's normal result. It must fit explicit/expected output checking or eligible success inference. The return abandons the unfinished captured recovery. Unmatched categories were not consumed by the ErrB filter, but are not implicitly forwarded or grounds for an additional handling rejection here. There is no hidden forwarding of other stored Result locals.
- Handler-local tagged return is a different completion: finish only that handler and preserve its remainder for the next layer. tmp* traces already explain this distinction. A temporary binding itself does not unwrap anything.
- Applicable cleanup still runs. The abandoned captured remainder is not an active propagating failure carried into cleanup; new payload/cleanup failures follow existing rules and can prevent the normal return. The rejected automatic failure-conversion/remainder-based rejection recommendations are no longer current for plain return.
- Other exit kinds, including raise, failure-directed !, and nonlocal tagged/loop exits, retain their separate unmatched-remainder policy. This decision does not silently generalize to all exits or settle general ignored-result diagnostics.

Current owner: [early-return recovery](lite://doc/expression-recovery#early-function-returns-and-continuing-path-types). The [shortfalls list](lite://doc/failure-handling-shortfalls) now excludes ordinary early function return from the unresolved set. Accepted records remain unreleased with unassigned targets.

## Directed raises and scalar recovery, 2026-10-27

- [LP-0013 r1](lite://doc/proposals/LP-0013-scalar-recovery-selection) selects typed scalar recovery to consume all matches, expose the first in occurrence order, and intentionally discard other matching payloads. Different categories remain untouched. ...errs exposes all matches instead. Both execute once on a match and skip no-match clauses; exact ordered tuple binding is unchanged. This resolves typed scalar multiplicity, not untyped broad recovery receivers; LP-0017 now selects .err scalar/collector inspection.
- [LP-0014 r1](lite://doc/proposals/LP-0014-directed-failure-exits) selects raise failure and raise ...failures as directed exits to the nearest function/closure, for Error and Panic alike. An explicit @outer instead targets a named enclosing executable block. Return completes normally; raise completes with failure. Channels remain distinct and supplied order/origins are preserved. Tags do not cross function boundaries or make functions taggable.
- After evaluating the operand once, directed transfer bypasses intervening else/? inside its target. Recovery/capture surrounding that completed target may handle its outgoing failures. Required cleanup still runs. Generated/live operation panics keep ordinary implicit propagation. This supersedes LP-0012's earlier local interception of bare manual Panic raise; a local ? does not intercept that function-directed exit.
- Handler-local return and continuation are explained by temporary outcome layers. LP-0015 now also settles plain function return: it abandons unfinished captured recovery and returns its normal value. Carrying/rejecting other pending remainders remains only a proposal for failure-directed or other nonlocal tagged/loop exits; do not apply it to normal early function return.

Current owner: [manual failures and inference](lite://doc/manual-failures-and-inference#directed-raise-boundaries). Remaining work is narrowed in [the shortfalls list](lite://doc/failure-handling-shortfalls) and drafts LP-0005 r7/LP-0011 r4. Accepted proposals remain unreleased with unassigned targets.

## Manual failures and error inference, 2026-10-27

- [LP-0012 r1](lite://doc/proposals/LP-0012-manual-failures-and-error-inference) selects user-defined Error/Panic category capability and raise expression. Category membership must be established explicitly in the type's contract; declaration/conformance syntax and overlap remain open. Constructing a failure value alone does not raise it.
- LP-0012 selected manual failure capability; LP-0014 now makes raise a directed failure exit to the nearest function/closure for both Error and Panic, or an explicit enclosing-block target with @outer. Required scalar/group operands evaluate once; supplied order/origins and cleanup are preserved. This replaces the former bare-Panic local propagation rule; category determines the outgoing channel rather than the default target.
- Extend existing nonrecursive body-result inference with established inputs: absent explicit/expected output, infer the normal success type and all escaping returned-error categories. Include Error raises, .err returns, ! forwarding, and outward fallible tails. Exclude implicit panics, handled/local stored errors, and nested callable bodies until their outcomes escape through calls. Signatures still have no occurrence counts. Explicit/expected outputs constrain the body; general recursive/public/no-normal-completion inference remains open.
- The authenticateUser example infers Session ! InvalidUser even when it manually raises CorruptedAuthState on a panic path. Explicit capture of its call has Session ! (InvalidUser | Panic). No automatic call-site extraction is introduced.
- LP-0014 now selects scalar/group raise and explicit block destinations; no separate caught-group forwarding keyword is required. LP-0011 r4/LP-0005 r7 retain the other-pending-remainder and transport/provenance questions. LP-0013 resolves typed scalar first-match/discard. The earlier throw shorthand remains unselected history.

Normative examples: [manual failures and inference](lite://doc/manual-failures-and-inference). Continue review from [the remaining shortfalls](lite://doc/failure-handling-shortfalls), starting with exits that leave an unmatched remainder. No release or implementation claim follows.

## Explicit capture and unwrapping, 2026-10-27

- [LP-0009 r1](lite://doc/proposals/LP-0009-flat-failure-capture) selects postfix exp? capture over the entire operand evaluation. Any expression is eligible; block continuation uses ({ ... })?. The boundary is active before evaluation, including executed synchronous arguments/calls; separate statements cannot retroactively capture an earlier escaped panic.
- Outward T captures as T ! Panic; outward T ! E captures as T ! (E | Panic), normalizing one outward Result layer. No mandatory Captured/FailureGroup public wrapper is selected. Ordinary functions do not silently include Panic; T! still means T ! Error. Nested Result success payloads and explicit function/closure exits retain their own rules.
- The flat failure side retains ordered occurrences without counts in the type, including repeated categories. This extends the former one-error-only Result account while preserving one active success-or-failure side. Ordinary .err construction is singular; LP-0017 now selects aggregate .err scalar/collector inspection; physical carrier construction/representation remain open. Passing/storing/widening must retain every occurrence and origin without depending on visible capture provenance.
- Error/Panic/Failure select returned errors, typed panics, and both. The concrete panic set need not be statically enumerated. ...fails: Failure binds [Failure]; once-per-clause execution and stable filtered occurrence order remain selected. Written else order determines clause execution. Payload overlap cannot erase channel origin; complete admissible-error/overlap typing and origin-inspection APIs remain open.
- [LP-0010 r1](lite://doc/proposals/LP-0010-outcome-extraction-and-exhaustion) selects one-layer ! extraction or nearest-function/closure outward forwarding of all retained failures. Returned errors obey declared coverage; captured panics resume their panic channel through required cleanup. This is an exit that later local else does not intercept, not a new locally emitted failure. ! does not capture an uncaptured operand panic.
- Exhaust all possible failures on continuing paths and the recovery expression is the ordinary normal value type, with no extra !. Runtime success alone does not change an arbitrary fallible static type. A narrow BoundPanic handler does not exhaust open Panic; new handler/cleanup failures remain obligations.
- [LP-0011 r4](lite://doc/proposals/LP-0011-explicit-failure-raising) follows accepted LP-0013/LP-0014 raise/group/target rules and LP-0015 plain-return abandonment. The remaining draft concerns failure-directed/tagged exit remainders and provenance/transport; ordinary early return and raise spelling/destinations are no longer open.

The [capture and unwrapping reference](lite://doc/failure-capture-and-unwrapping) owns detailed examples and x11–x26 types. Capture storage, retention failure, ownership, unknown panic identity, mixed forwarding ABI, origin/construction APIs, and complete grammar still need design. LP-0016/LP-0017 now settle recapture and scalar/collector inspection. Flat syntax is no zero-runtime guarantee. Accepted records remain unreleased with unassigned targets.

## Recovery block scope follow-up, 2026-10-27

- [LP-0008 r1](lite://doc/proposals/LP-0008-recovery-block-tags-and-traces) selects explicit lexical block scope for recovery tags. A protected block tag does not enclose its handlers; a wrapper block is required to target the whole chain. A handler-local `@myblock` return completes only that handler and passes its remaining failures to later clauses.
- First untangle confusing examples into temporary expression/outcome layers, then decide target, result, remainder, and new-failure behavior. Do not confuse this review technique with an eager statement lowering for panic boundaries.
- Nonlocal exits with unmatched failures remain open in LP-0005; a valid lexical target alone does not settle that conflict.

## Established direction

### Audience and defaults

- The [LiteLang white paper](lite://doc/white-paper) is the foundational philosophy for LiteLang: keep ceremony low, make programs simple to read and reason about, and let people and programming agents focus on problem solving. Useful defaults and concise explicit operations should preserve strong contracts and support efficient implementation with modest runtime machinery. Native performance remains a goal requiring implementation and measurement.
- Static, strong typing, with ordinary type inference so first examples need no annotations.
- Beginner array algorithms such as sorting should use ordinary indexed comparisons and assignments rather than explicit Result handling at every read and write. The user accepts direct positional operations with typed faults and requests attached else for recovery; operation-specific and explicit whole-block scopes are selected; operation fault attribution and complete transfer/cleanup remain open; see [ordinary algorithm code](lite://doc/checked-fault-policy#ordinary-algorithm-code-must-remain-direct).
- Written library contracts must make collection requirements such as positional indexing visible in source. Requiring readers to inspect the body or an IDE is insufficient. Omitted inputs may still use deliberately inferred contracts; an explicit complete contract must not silently gain stronger requirements. Exact contract spellings remain open; see [signature visibility](lite://doc/collection-signature-ergonomics#revised-recommendation-complete-visible-annotations).
- Beginners should be able to create, pass, traverse, and write simple functions over collections before learning protocol names such as Iterable or Collection. Contextual construction and inferred requirements are candidate mechanisms, not selected generic syntax. See [collection ergonomics](lite://doc/collection-inference).
- Collection consumers depend on required behavioral capabilities, not a fixed List/Set/array provider or static extent unless the operation needs it. Compatible user/standard providers should work without forced materialization or a common boxed-object superclass. Primitive values and records must be supported through unified element-typed APIs without a mandatory primitive-wrapper collection split. Names, generic syntax, specialization/erasure, conformance, and ownership mechanisms remain open. See [consumer abstractions](lite://doc/collection-abstractions).
- Fresh nonempty bracket literals with an established element type and statically known total length infer fixed arrays [T; N], selected 2026-10-24, superseding the earlier unconditional List default. Known-size array/fixed-tuple spreads contribute their lengths. Read access is implicit; mut/var remain explicit and do not change family or extent. Growable storage requires an expected concrete type or constructor. Existing read-only providers keep their contracts. Known-type heterogeneous contributions now use normalized-union element inference. Empty [] is a valid zero-length array with its exact unknown-versus-Unit element default deferred; unresolved nonempty element and runtime-length literal provider inference remain open; see [fixed-array inference](lite://doc/tuple-array-shapes#known-size-fresh-literals-infer-fixed-arrays).
- Ordinary sequence literals preserve the user-supplied occurrence order and permit duplicates; ordered does not mean comparator-sorted or unique. A traversal-only consumer should accept compatible ordinary sets too, following their provider's order without imposing set-specific requirements. Set defaults, stronger ordering guarantees, and traversal-based positional extraction remain open. See [order and shared traversal](lite://doc/collection-order-and-traversal).
- [Immutability by default](lite://doc/immutability-by-default) is a language design goal: start with fixed bindings and read-only access; make mutation an explicit, practical capability through var/mut. Writable access adds authority, not a wider set of admissible stored values. This does not select deep freezing, purity, implicit copying, or an ownership model.
- **Phase 12 variable-definition `mut` cutover (2026-11-27):** Following [mut placement](lite://doc/mut-qualifier-placement#planned-variable-definition-migration), variable definitions across `.lts`/`.lt` code use prefix `mut` and `var mut` even when explicitly typed (`mut x: T = ...`, `var mut x: T = ...`), while typed parameters and `context(...)` access contracts retain `name: mut T`. Legacy `x: mut T = ...` variable definitions are rejected.
- Bindings are fixed and provide read-only access by default. `var` permits binding reassignment; `mut` permits held-data updates. Inferred `var mut x := expression` grants both, with `var mut x: T = expression` as its annotated variable form.
- Operations have read access by default; affected receiver/parameter bindings explicitly carry `mut`. There is no additional function-level mutation marker.
- Minimal visibility and capability exposure by default.
- Hide derived mathematical access summaries such as A | var B | C wherever possible. Type-side var explicitly declares caller replacement; local-only var belongs inside the body. Var replaces the former slot keyword without weakening write checks; see [var access](lite://doc/var-access-qualifier) and [access ergonomics](lite://doc/slot-ergonomics).
- Explicit optional data and typed errors instead of universal nullability.
- Recoverable failures have statically typed error contracts. To obtain a fallible call's successful payload, a caller explicitly handles/inspects the outcome, supplies a default, or propagates the error. Keeping the outcome as a `Result` for later handling does not unwrap it.
- Propagation uses postfix `!` at each extracted Result step. Calls and members can continue directly, as in `load_user(id)!.load_profile()!.name`; parenthesis-heavy chains and mandatory temporary bindings are rejected as the everyday solution. `!.` consists of two ordinary postfix-chain tokens and is not nullable access. Local recovery uses an attached `else(error) { ... }` or `else { ... }` block. The error receiver is optional and introduces no implicit name when omitted. Implicit success construction does not imply automatic call-site extraction.
- Result-producing arguments need their own explicit handling/extraction before use as plain payload parameters; an outer call's else cannot handle or unwrap them collectively. Passing intact Result data remains valid when requested by the parameter. The user prefers local fallbacks in the indexed multiply example; this does not choose the remaining panic-boundary scope. See [argument recovery](lite://doc/recovery-boundaries#result-arguments-require-their-own-handling).
- One outer propagation marker must not silently extract all intermediate Result values. Stored Results remain ordinary data; no implicit member forwarding or recursive unwrapping is selected.
- Matching stored Results preserves the explicit success/failure side; the selected patterns are lowercase .ok(value) and .err(error), with tag-only .ok/.err forms available. Success construction may remain implicit without making outcome inspection implicit. Matching does not automatically unwrap, propagate, or flatten nested Results; payload patterns and later guard conditions operate only after the outcome side is identified.
- Result recovery combines success type `T` and normally completing fallback type `D` as `T | D`, collapsing identical alternatives. An explicitly exiting fallback contributes no local alternative. Conditional/match branch results and local-lambda completion payloads also have selected normalized-union inference; the full union type grammar remains open.
- A recovery handler with outward outcome `R ! E2`, handling all of `E1` from `T1 ! E1`, yields `(T1 | R) ! E2`. Partial handling retains the original unhandled error types alongside `E2`; the handler can reintroduce an error type it just consumed. Later enclosing recovery can handle those new failures. This is composition of outward outcomes at the explicit recovery boundary, with nested successful Result payloads and function/closure-targeted `!` retaining their own rules. See [fallible handler outcomes](lite://doc/expression-recovery#fallible-handler-outcomes).
- Developers can narrow success and error unions through type-pattern matching, binding an active alternative with its narrower static type. This includes unions on both sides of `!` and recovery-created unions. An intact Result preserves its outer success/failure distinction when the payload types overlap. Complete pattern grammar, overlap, and ownership rules remain open; see [union type patterns](lite://doc/union-patterns).
- Every escaping returned error must fit its established outward contract. Explicit/expected outputs cannot silently widen. LP-0012 permits eligible unannotated nonrecursive outputs to infer returned-error categories from raises, .err returns, ! forwarding, and outward fallible tails; implicit panics remain excluded.
- Returned-error propagation follows structured-exit cleanup. When postfix `!` forwards a typed error, applicable construct-level `finally` blocks in exited scopes run inner-to-outer, then the error returns from the enclosing function or closure. Cleanup preserves the pending error; it does not recover it or trigger dynamic handler search. Body-wide cleanup sections remain deferred, and no rollback or hard-abort guarantee is implied. See [returned-error cleanup](lite://doc/finally#pending-outcomes).
- Recovery for fn/if/loop/match constructs belongs inside their bodies. External error-catching else(failure) tails on whole if/loop/match constructs are rejected; operation-level call recovery remains valid. Body-wide special sections are explicitly deferred for a joint [cleanup and resource review](lite://doc/deferred-cleanup-and-resources). See [body-owned recovery](lite://doc/body-recovery).
- Panics propagate implicitly through calls without ! or Result error declarations, until an applicable handler or the unhandled-fault policy is reached. During language-managed propagation toward an outer matching handler, exited scopes run applicable `finally` blocks inner-to-outer. No-handler policy, hard aborts, and transfer implementation remain open. Cleanup-failure precedence is selected under [completion hooks](#2-completion-hooks-and-abrupt-exits); the `A & B` receiver pattern is selected separately below.
- Pending-failure munching clarified 2026-10-26 in [LP-0003 r1](lite://doc/proposals/LP-0003-pending-failure-munching): use one pending-occurrence model for singles and aggregates. Schematic (ErrSingle,) contains one occurrence, (ErrA, ErrB, ErrC) contains several, and () means none. In written else order, independently of error occurrence order, a match consumes its match and leaves the remainder; a nonmatch runs no handler and consumes nothing. An empty remainder matches no failure clause. If the complete admitted failure and handler contracts prove exhaustion on every path, no further catch or returned-error propagation is required for those handled failures. New handler/cleanup failures and uncovered categories retain their obligations. This selects no automatic tuple payload conversion, runtime carrier, or primary-promotion algorithm; catching uses the pending remainder, with cleanup provenance kept separate. Duplicate-occurrence consumption, diagnostic relabeling, and new-failure order remain open. See [the normative traces](lite://doc/expression-recovery#pending-occurrences-and-munching-selected).
- Count-free error declarations clarified 2026-10-26 in [LP-0004 r1](lite://doc/proposals/LP-0004-count-free-error-contracts): `fn(...): T ! (ErrA | ErrB)` admits error types without occurrence counts. A caller cannot be required to predict aggregate multiplicity or write one catch clause per unknown occurrence. Complete type-directed handling needs a count-independent repeated-type policy; handler invocation and payload binding remain open. The assistant's unaccepted recommendation to consume one occurrence with at most one handler execution per clause is withdrawn. This adds no implicit Result aggregate, panic category, count syntax, or carrier ABI. See [the recovery contract](lite://doc/expression-recovery#error-contracts-do-not-declare-occurrence-counts).
- Whole-match consumption clarified 2026-10-26 in [LP-0006 r1](lite://doc/proposals/LP-0006-whole-match-failure-consumption): ordinary type-based catches consume all matching pending occurrences; receiverless catches cover the whole supported group. Complete consumption does not require explicit collection capture. Written else order and no-match/no-body behavior remain selected. LP-0007 below selects the ellipsis collector, singleton support, binding type, stable occurrence order, and once-per-clause execution; LP-0005 r7 retains unresolved scalar binding, storage/retention, and exits with a remainder.
- Typed recovery collectors selected 2026-10-26 in [LP-0007 r1](lite://doc/proposals/LP-0007-typed-recovery-collectors): `else ...errs: Error { ... }` collects all matching occurrences; errs has the readable [Error] indexed-sequence type and loop items have Error type. One match yields a singleton; none skips the clause. Matching bodies execute once, including receiverless fallback; per-error work requires an explicit loop. Collectors preserve occurrence order of the matched pending remainder, while clauses run in written else order. Error selects returned errors only; LP-0009 now selects Failure for returned errors and supported typed panics together; symbolOfAny remains a historical placeholder. Separate ErrA/ErrB captures preserve within-group order but can change original interleaving; use one suitable capture before prior clauses consume entries when the complete mixed sequence matters. The earlier `errs: [Error]` group spelling is not selected. Declared collector analogy preserves structural tuple-pattern rest; provider/storage, scalar binding, origin access, full element-filter parsing, and nonlocal exits with unmatched failures remain open.
- Failure co-occurrence and ordered-failure receivers, selected 2026-10-25: `A | B` denotes admitted alternatives. Each individual payload has one active member; LP-0009 extends the flat outcome to retain several occurrences without a count in its type. `A & B` denotes a co-occurrence failure set: both A and B are pending, `B & A` is the same pattern, and the form is type-only (`else (: A & B)`) because it binds no value yet. An ordered failure tuple uses existing tuple syntax: `else e: (: A, : C, : B)` or `else e: (a: A, c: C, b: B)` matches exactly that order and binds a real tuple; positional `.0/.1/.2` access works in both, and labeled access works only in the named form. A combined `&` clause consumes all named members; in the illustrated distinct-type case, individual `:A`/`:B` filters consume their respective matching occurrences, so both clauses run when both types are pending. Ordinary filters consume all matching same-type occurrences under LP-0006; LP-0013 now selects typed scalar first-match/discard; untyped broad binding remains open, while LP-0007 selects once-per-clause execution. Clauses are tried in written else order, independently of error occurrence order. An exact tuple clause followed by a & clause and individual consumers is one possible written chain, not an intrinsic pattern-priority rule; a final ! forwards only remaining returned errors. The outer receiver parentheses are optional when unambiguous (`else a:A` equals `else (a:A)`), while tuple parentheses remain part of the tuple type. Raw tuple patterns remain ordered: `(A, B)` and `(B, A)` are different value patterns. `&` is recovery-pattern notation, not a general type operator. Repeated-type entries in combined/ordered patterns, the `&` form's public operations, representation, and exact mixing with `|` remain open.
- Panics use a separate path; postfix ! does not catch them. The same target-level else surface handles typed panics and Result errors. Untyped handlers match all supported failures; typed receiver patterns handle only the matching type. Use `else (: Type)` to filter without binding or `else (name: Type)` to filter and bind; a bare `else (Type)` is a catch-all binding under the shared pattern rules. Unmatched panics propagate implicitly; unmatched returned errors require explicit handling or `!`. Operation-specific and explicit whole-block boundaries are selected below; operation fault attribution, complete chain integration, broad mixed-channel receiver typing, transfer implementation, and no-handler policy remain open. See [shared expression recovery](lite://doc/expression-recovery). Postfix `!` is propagation, not a panic-producing assertion.
- Panic target scopes selected 2026-10-26: [LP-0001 r1](lite://doc/proposals/LP-0001-operation-specific-panic-recovery) selects `operation(args) else { fallback }` for only that operation's defined faults; panics in evaluated arguments/operands bypass it. [LP-0002 r1](lite://doc/proposals/LP-0002-explicit-block-panic-recovery) selects `{ operation(args) } else { fallback }` for supported typed panics across the explicit block, including argument evaluation and synchronously called code. The boundary is active before the first block item; its handler is outside its own protection. Prior effects remain, applicable cleanup runs, and no work is retried. Typed filters narrow eligible failures without enlarging the target. Result data/extraction and control-flow exits retain their existing rules. Operation fault contracts, transfer ABI, aggregate transport, and complete recovery-chain integration remain open. See [operation scope](lite://doc/expression-recovery#operation-specific-panic-boundary-selected) and [block scope](lite://doc/expression-recovery#explicit-whole-block-panic-boundary-selected).
- Basic arithmetic faults use typed panics, not returned `Result` errors. Individual operation recovery uses target-level `else` with a typed filter; `!` after a typed handler explicitly propagates any remaining returned errors, while unmatched panics propagate implicitly and unwind through applicable `finally` blocks before an outer matching handler. Exact triggers, panic payloads, floating-point cases, target boundary, transfer implementation, and hard-abort policy remain open. See [arithmetic fault boundaries](lite://doc/arithmetic-faults).
- Panics should carry strongly typed categories and structured information, including underlying null access, zero division, arithmetic overflow, and related faults. This does not introduce public nullability or require every panic in a Result declaration. Exact operation policies, payloads, and host/foreign-code detection remain future work; see [typed panics](lite://doc/typed-panics).
- A user can recover from an individual operation. Returned-error handling remains explicit for `Result`; arithmetic panic recovery must be local without a prior implicit unwrap or automatic propagation, and does not require every intermediate binding to be a visible `Result`.
- Composition and interfaces as the primary reuse direction.
- Small runtime and native performance as goals, not measured achievements.

- The [T] shorthand has an accepted complete indexed-sequence direction: cheap exact count, zero-based constant-time reads, and traversal in positional order with duplicates preserved. Mut access adds supported element replacement. Underlying hooks are get_index, set_index, iterable, and count; general keyed Indexable need not supply the full sequence bundle. Growth, ownership, contiguous storage, full generic/protocol grammar, and stored representations are separate. See [indexed sequences](lite://doc/indexed-sequence-contract).

### Interfaces

- Selected 2026-11-28. [Conformance declarations](lite://doc/composition-and-interfaces#providing-an-implementation) use `impl Target as Interface`. Interface-first `impl Interface for Target` is a temporary migration spelling. Completion requires rewriting live sources and removing its parser support.

- Selected 2026-11-28. An interface can also constrain the [implementing type's API](lite://doc/composition-and-interfaces#instance-and-type-side-requirements). A type-side operation has no instance receiver and can return `Self`. Calls need a selected implementing type.

- Selected 2026-11-28. [Composition and interfaces](lite://doc/composition-and-interfaces) defines bare interface parameters and locals, shared interface operations, and concrete, tagged, or runtime-selected lowering under one API. Type parameters belong in the generic header. The target-only implementation rule is a draft, and alias spelling and migration remain open.

### Design method

- Syntax and rule decisions apply a continuity/gradient test selected 2026-10-25: a small source edit should produce a local, predictable change in meaning; similar-looking constructs should share grammar, typing, evaluation, and diagnostic shape; a semantic jump requires a visible change in the input (keyword, punctuation, type, target, channel, or explicit phase). The method is qualitative and is not mathematical differentiability or a runtime-cost promise. Learning transfer is the practical check: understanding one pattern should predict semi-similar constructs elsewhere. See [continuity and analogical coherence](lite://doc/continuity-and-analogy).

### Project and versioning

- Naming and versioning policy selected 2026-10-25: project **Lite** (`lite`); language **LiteLang** (`litelang`); a program is a **LiteScript** (`litescript`), plural **LiteScripts**; compiler **Lite compiler** (`lite-compiler`, binary `litec`); runtime **Lite runtime** (`lite-runtime`, binary `literun`); CLI `lite`; source suffixes revised 2026-10-30 to `.lts` scripts and `.lt` module files. Language, compiler, runtime, and CLI versions are independent; the runtime also carries an integer ABI version. Language changes require an accepted `LP-NNNN` proposal or a recorded ledger decision. Proposals use `LP-NNNN rN` with status, target version, and supersession links; accepted proposals are never silently edited. Releases use component tags and a manifest rather than one ambiguous project tag. Existing pages that say “LiteScript” for the language are legacy usage; new text uses LiteLang for the language and LiteScript only for a program. See [naming and versioning](lite://doc/versioning-and-naming).

### Syntax and results

- Braces are required for bodies.
- Complete record constructions end outer declaration/assignment/exit items without requiring semicolons, including record field declarations with such defaults. Trailing semicolons remain allowed; inner initializer fields still need commas. The requested x := { a = 1, b = 2 } inferred form needs brace disambiguation and identity rules; see [record literal boundaries](lite://doc/record-initialization).
- Existing-name type tests use `if person: User { ... }` without redeclaration. Narrowing changes static knowledge, not the value or declared type; stable existing-binding refinement after early exits is selected separately; complete mutation stability, broader logical flow, and generic/subtype semantics remain to formalize. See [type tests and narrowing](lite://doc/type-tests-and-narrowing).
- Conditional patterns reuse declarations: `if Some(value) := expression` and `if value: Type = expression`. Matching binds branch-local names and permits lexical shadowing; no `let` keyword is added.
- A conditional is total only with a final `else`. A no-`else` conditional is partial: matching branches supply `T`, while no match is noncontributing. In a declaration initializer the binding stays uninitialized; in an assignment no write occurs; in a loop body no contribution occurs; in a value-required context such as an argument, return, arithmetic operand, nested expression, or `then`, the missing `else` is rejected. `then` requires a final `else`. `?` is a no-value marker for explicit reservation/no-write/no-contribution, not a value. When no normally completing branch constrains `T`, it defaults to `Unit`, overridable by an expected type. Read-only `@tag.value` is available only inside an attached `then`; conditional contexts do not participate in leading-dot lookup, and ambiguous leading-dot metadata access is rejected rather than searched outward. Conditional condition metadata is hidden; if branch identity is needed after selection, include it in `T`. See [conditionals](lite://doc/conditionals) and [tags](lite://doc/tags-and-contexts).
- Pattern matches and Boolean guards combine through and, as in `if Some(user) := find_user(id) and user.age > 14`. Within an and chain, operands run left to right and stop at the first mismatch/false result; bindings from successful patterns are available to later operands and the successful body, not else or following code. Later successful bindings may shadow earlier chain names; binding-producing or alternatives join payload types and contribute Unit for absent names, while grouped not around a matching condition exports no bindings; see [conditional pattern chains](lite://doc/condition-chains).
- [Subjectless match](lite://doc/match#subjectless-boolean-selection-selected), selected 2026-10-23: match { val1 == val2 { ... } isUserSigned { ... } _ { ... } } tests ordinary Bool headers in source order, evaluating each reached condition once and selecting the first true body without fallthrough. Bare names read existing values instead of declaring bindings. A whole _ header is the unconditional fallback with no new binding or implicit subject; subject-based underscore patterns remain ordinary readable bindings. Preserve internal Boolean short-circuiting, effects/failures/exits, exhaustive actions/values, and ordinary branch-result typing. Require a fallback when Boolean completeness cannot be established; no missing-arm value is synthesized. If match is followed by an opening brace, choose this subjectless form; brace-starting subjects require grouping. This adds no binding-producing condition headers or extra pattern-arm if separator to subjectless selection. Complete recursive header/body parsing and coverage proofs remain open.
- [Nested write-grant forwarding](lite://doc/call-replacement-flow#nested-forwarding-of-a-write-grant-selected), selected 2026-10-24: a received var parameter may hand its existing source grant to one nested call using explicit var argument syntax. Only one holder is active; outer access through that grant is suspended during nested access and resumes for the same location on normal return, with nested writes visible. Preserve current-read/accepted-write checks, authority bounded by the received outer contract, single-location lifetime, ordinary call results, and evaluation/failure/cleanup obligations. No extra local var, duplicated authority, detached copy, copy-back, or escaping reference is introduced. Activation, callbacks/reentrancy, general aliases/overlap, and complete unwind/access rights remain open.
- [Recovery after a forwarded call](lite://doc/call-replacement-flow#recovery-after-a-forwarded-call-selected), selected 2026-10-24: restore the immediate caller's same-location grant after nested access and applicable callee-side cleanup end, before its recovery handler starts. The handler can read/write; existing writes persist without restoring old refinements. Normal handler completion permits following code; outward failure/transfer does not. Recovery inside the active callee does not reactivate its caller. Preserve returned-Result and typed-panic/finally ordering; no rollback, new output mode, callback policy, or complete unwind/alias model is selected.
- Clarified [union field-read result construction](lite://doc/union-field-reads#field-reads-construct-the-result-representation), 2026-10-27: copied := parent.value for stable parent: P | Q, with P.value: Int and Q.value: String, is conceptually the complete if parent: P / else read whose branches implicitly enter the common Int | String result. Generate the known parent-member to field-result-member mapping, preserving source-once evaluation, only the active field read, value/copy effects, and valid destination representation. Abstract [P][7] yields [Int][7], not a reinterpretation of source bytes. Original fields retain their declared layouts/write contracts; the produced union read does not authorize a whole-union var grant to a narrow source field. This specifies no extra physical copies, required runtime branches, reference syntax, tag encoding, or ABI.
- Selected [member-payload versus whole-union write grants](lite://doc/call-replacement-flow#union-payload-grants-and-whole-union-grants), 2026-10-26: reject unnarrowed payload-reference writes; a valid member proof at entry permits a member-only var grant to the original payload, with same-member writes retaining the tag. Existing supported assignment-flow facts can supply the proof. Preserve the complete var union contract: a var (Int | String) callee may replace Int with String without narrowing, and p = "hello" establishes [String]["hello"], not just String payload bytes. Ordinary post-call reads still follow the declared union contract unless independently proven narrower. Existing authority, initialization, entry timing, single writer, nested forwarding, direct-local replacement, and var signature invariance remain. No naked payload reinterpretation, detached copy-back, new reference syntax/ABI, or physical-store/atomicity guarantee is selected.
- Clarified [checked union payload access](lite://doc/union-membership#checked-payload-reads-and-ordinary-arguments), 2026-10-26: a valid member refinement changes reads, not declared union storage or accepted whole-value replacements. An ordinary member-typed call automatically supplies the checked payload under normal copy/callee-representation rules; a union-typed call receives an appropriate union representation. The type test itself adds no copy, shrink, reference, or write permission. In an Int branch, x = 42 can retain the Int tag; x = "hello" updates the active tag/payload and reads become String immediately. Writes need existing authority; stale refinements cannot be used. Explicit grants, Option/Result boundaries, tag encoding, physical stores, concurrency/atomicity, and reference/safety rules retain their separate contracts.
- Selected [fixed-array element widening](lite://doc/arrays#fixed-array-values-widen-element-by-element), 2026-10-26: ordinary initialized [S; N] values can be copied into [T; N] when S safely widens to T and initialization/access/element-copy contracts hold. Preserve extent, order, each logical index/value, source contract, and ordinary effects; compiler adaptation may change element layout/stride/tags. Widening itself grants no write permission, var/mut authority, or access to the source locations. The same value-compatibility proof applies to initialization, assignment, arguments, and returns, including compatible nested fixed-array/tuple payloads. Unchecked reverse narrowing is rejected. No array/tuple identity, resize, implicit reference, shared-view reinterpretation, List/runtime-owner cloning, new allocation/ABI policy, or changed empty-element inference is selected.
- Selected [component-wise tuple value widening](lite://doc/types-and-inference#tuple-values-widen-component-by-component), 2026-10-25: tuples group values, so each corresponding component uses ordinary value-widening proofs under a compatible ordered shape. Apply to initialization, assignment, arguments, and returns; recurse through nested tuples without flattening. Preserve source type, ordinary copy effects, label checks unless the explicit typed-declaration bypass applies, and segment roles/extent obligations. A wider destination can need different representation; no manual reconstruction, implicit reference, byte cast, permission upgrade, or wider write grant follows. Stored callbacks and generic/array components retain their full compatibility checks. Unchecked reverse narrowing is rejected; tuple identity and whole-union alternatives are unchanged.
- Selected [generic widening by complete compatibility](lite://doc/types-and-inference#generic-widening-requires-complete-compatibility), 2026-10-25: permit a generic value conversion when the compiler proves compatibility of the complete instantiated contracts; reject it when that proof cannot be established. Int fitting Int | String alone does not prove G<Int> fits G<Int | String>. A simple compatible inline payload can be copied into a wider independent value, preserving the source contract; a stored fn(value: Int): Unit cannot become fn(value: Int | String): Unit. Account for fields, stored operations, methods, constraints/invariants, and access/copy contracts. No implicit reference, wider write grant, nominal-family bypass, unchecked narrowing, or raw cast follows. Generic syntax, variance declaration/inference, proof algorithms, specialization, reference safety, and recursive-family rules remain open.
- Selected [general safe widening](lite://doc/types-and-inference#safe-widening) and [stored Result widening](lite://doc/result-and-errors#stored-result-values-widen-safely), 2026-10-25: supported value-compatibility proofs admit a source into a wider destination while preserving the value and source contract. S ! E fits T ! F when both payload types fit by selected widening, recursively across matching Result layers. Ordinary value transfers preserve .ok/.err, active payloads, copies/effects, and source zero values; compiler representation adaptation needs no manual wrapper. No flattening, added success layer, unchecked reverse narrowing, implicit unwrap/propagation, new escaping errors, implicit relabeling, writable-grant widening, arbitrary container variance, or raw in-place cast follows. [Unchecked narrowing is rejected](lite://doc/types-and-inference#unchecked-narrowing-is-rejected) as a compile-time error: a narrower annotation alone supplies no proof; valid static refinement or checked selection/handling must establish the narrower contract. This applies to initialization, assignment, arguments, and returns; no unchecked reverse conversion or new cast syntax is selected. Success construction and other Result conversions remain separate.
- Selected [fallible callable outcome widening](lite://doc/callable-value-variance#fallible-callable-views-may-widen-outcomes), 2026-10-25: a callable with outer T ! E may be viewed with wider success payload and/or declared error payload types when source payloads fit the destinations. Source: fn(value: Int): Int ! ReadError can be used directly as Int ! (ReadError | ParseError), (Int | String) ! ReadError, or (Int | String) ! (ReadError | ParseError) result views. All can coexist; source keeps its own original contract. Narrowing from a broader view is rejected unless extra errors are handled/mapped. Compiler adaptation preserves .ok/.err and active payloads, original implementation/default/error promises, source single evaluation/copies/effects, and zero-source outcomes, without requiring a manual wrapper. No new error production, silent error inference, unwrap/propagation, panic conversion, Result flattening, arbitrary Result conversion beyond selected widening, or nonfallible/fallible callable conversion is selected. Input contravariance, var invariance, labels, omission, and access checks remain.
- Selected [var T callable invariance](lite://doc/callable-value-variance#var-parameters-keep-their-value-type), 2026-10-25: a basic var T parameter must keep the same resolved value type and read/write caller-location contract when converting callables. A var (Int | String) implementation cannot fit a public var Int slot because it may write String; the reverse cannot fit because a String read may reach an Int implementation. Current write-only-looking bodies do not weaken declared read contracts. Transparent aliases and normalized equal unions count as the same T. Explicit typed public-label conversion remains possible, but cannot change T/access or fabricate grants. No temporary-copy/writeback adapter, discarded write, or undeclared runtime check repairs an incompatible conversion. Individual argument-flow admission remains: broader declared storage currently reading Int can supply var Int when it accepts Int writes. Ordinary value slots/results retain selected variance. Mut/split access variance, future output-only modes, reference/safety/ownership/ABI remain separate.
- Selected [implementation-owned default promises](lite://doc/callable-value-variance#omission-remains-an-implementation-promise), 2026-10-25: a default is an implementation promise; no public signature can provide, replace, convert, or alter its definition/handling. A public fn(value?: Int): Int view may adapt an Int | String implementation defaulting to "auto": supplied Int values fit the implementation, omission reaches its String default, and results still fit the public contract. The public input type constrains caller-supplied values; the default is checked against the implementation's own input type. Every allowed omission must already be promised by the source callable contract; no required view regains hidden capability and no signature invents a default. Compiler adapters preserve omission rather than inserting zero(Int), changing a default, or re-inferring implementation types. Supplied-expression/default order, local default dependencies, ordinary copies, labels, and zero-callable behavior remain. Internal unvalued representation, mut/other-access/generic/variadic variance and other error/effect transformations, safety/ownership/ABI remain separate.
- Selected [safe callable value adaptation](lite://doc/callable-value-variance), 2026-10-25: wide: fn(value: Int | String): Int can be assigned directly to view: fn(value: Int): Int | String. Every permitted view input must fit the implementation input; every implementation result must fit the view result. This selects contravariant ordinary supplied-input checking and covariant ordinary result checking using existing value admission, with unsafe reverse directions rejected. A manual forwarding wrapper is optional, not required: the compiler must preserve argument/result representation, normal copies/effects, source single evaluation, and the obtained callable value. Safe adaptation may need a backend adapter and is not byte reinterpretation or a zero-overhead claim. Adapting a zero callable preserves zero(source result) before destination admission, not fresh zero(destination function/result). Labels still require ordinary matching or an explicit typed-declaration bypass; defaults/access/error contracts remain separate. Mut/other access variance, generic/variadic/overload/other-error transformations, captures/safety/ownership/ABI remain open or deferred.
- Selected [explicit conversion and ordinary label checks](lite://doc/tuple-label-conversions#ordinary-transfers-check-labels), 2026-10-25: ordinary tuple/callable assignment, argument passing, and returns remain label-sensitive. An explicitly written destination tuple/callable type on the receiving declaration is the positional label-conversion bypass; a type merely known from a mutable target, parameter, or result contract is not enough. The accepted size -> renamed: (x: Int, y: Int) example permits later point = renamed, while point = size is rejected. A stored source with public n may be explicitly converted by target: fn(amount?: Int): Int = source; callers use amount while the implementation retains n and its defaults. Positions, component types, access/copy, shape, result/error and omission checks remain; no implicit permutation, byte cast, reference, or new ABI. Inference preserves source labels, records stay nominal, and normal calls keep label routing. This narrows the earlier broad expected-destination admission rule; inline/in-place cast syntax remains a separate future discussion.
- Future discussion requested, 2026-10-25: [future in-place memory-compatible casts](lite://doc/tuple-label-conversions#future-in-place-memory-compatible-casts) may explore shape-changing explicit casts when layouts are proved compatible, with the user's schematic ((:Int, :Int), :Int) versus (:Int, :Int, :Int) example. Current tuple identities/shapes and strict ordinary label checks remain; the selected typed-declaration bypass only relabels matching positions/types. No cast syntax, implicit flattening, shared storage, source/alias validity, permission/lifetime/ownership rule, copy bypass, or callable arity/ABI change is selected. Preserve this as a future topic, not an implementation claim.
- Selected [zero-callable omission](lite://doc/callable-default-contracts#zero-callable-omission-selected), 2026-10-25: default definitions and handling belong to the implementation. A zero-initialized callable needs no actual default definition for publicly omittable ordinary inputs, executes no body/default expressions, and returns zero(R). Omitted TP inputs can safely be reasoned about as zero(TP) without materialization, synthetic default execution, or construction/copy effects for absent values. Callee/supplied-expression evaluation, routing, ordinary copies, failures/cleanup, type/access/initialization checks, and required public inputs still apply. No old implementation defaults survive replacement by zero. This supersedes the earlier claim that zero callables execute applicable defaults and resolves the missing-provider question. A possible special internal non-public unvalued state analogous to undefined is explicitly deferred for future discussion; no public undefined/Unit/null value, input hole, new grant, storage layout, ABI, or resource policy is selected. Ordinary user implementations still require declared defaults.
- Selected [public omission marker](lite://doc/callable-default-contracts#public-omission-marker), 2026-10-25: the user's n?: Int named and ?:Int unnamed forms replace the earlier public = ... marker. Required component forms remain n: Int and :Int. Public function types use fn(n?: Int): Int and fn(?:Int): Int, retaining fn(Int): Int for required unnamed inputs; one function input needs no tuple comma. Input-tuple singleton illustrations retain (:Int,) / (?:Int,). ? marks omission permission only; implementations keep actual default expressions and zero callables keep no-body/no-default execution. No Unit/undefined/nullable type, reservation, argument hole, or default value is introduced. = ? stays reservation/no-value syntax; = ... is retired for public omission. Optional ordinary stored tuple construction/absence semantics, permission-bearing/variadic forms, full grammar, callable labels/compatibility, and internal unvalued representation remain separate.
- Selected [public omission contracts and implementation defaults](lite://doc/callable-default-contracts), 2026-10-25: the public ordinary-input contract records omission permission only; the selected implementation owns and can change compatible default expressions. one(n: Int = 1) and two(n: Int = 2) have the same omission-capable public input/result contract; replacing one with two changes an omitted call's result, not that contract. Required fn(n: Int): Int views still require n even when the implementation has a default. An omission-capable contract requires valid implementation handling: ordinary user implementations need actual defaults, while selected zero-callable behavior needs no default definition or execution. Do not add a general implicit-zero or adapter fallback. This selects omission compatibility for stored/passed/returned/replaced callables, leaving other callable checks intact. Ordinary user implementation defaults run from the initially selected callee after supplied arguments and before body invocation, with ordinary copies and earlier prepared-parameter reads. Full marker grammar/compatibility, labels, captures/access-aware defaults, and zero-callable omitted-input representation remain open; reference/safety/resource design stays deferred.
- Selected [earlier-parameter defaults](lite://doc/parameter-default-inference#defaults-may-read-earlier-parameters), 2026-10-25: an ordinary default may read earlier ordinary inputs using their final prepared supplied/defaulted values. Supplied expressions retain written order; missing defaults retain declaration order. make_range(start = 0, count = 3, end = start + count) uses final start/count, including reordered named inputs and permitted spread replacement. Copied start = seed stays at its evaluated value when a later supplied expression changes seed. Statically reject self/later references even when a call supplies the later input or skips the default; do not fall through to enclosing same-named bindings. Earlier values/defaults are not reevaluated, and no dependency-driven reordering, implicit references, new grants, or call-dependent visibility is added. General lexical/helper lookup, captures, access-aware var/mut dependencies, pattern/variadic defaults, complete omission-marker integration and remaining callable compatibility, and reference/safety/resource design remain separate.
- Selected [parameter types inferred from defaults](lite://doc/parameter-default-inference), 2026-10-25: for ordinary value inputs, annotations and established expected input contracts constrain defaults; otherwise infer omitted types from the default using ordinary declaration-style static rules. count = 3 and label = "item" establish Int and String, equally with or without fn. Establish one callable input contract; later calls do not widen it, and body operations alone do not infer arbitrary inputs. A helper's known static result type suffices without executing it; statically validate defaults even when a call supplies the input. Insufficient evidence needs an annotation or established context. Preserve selected call-time missing-default evaluation, final-input checking, ordinary copies, and explicit grants. Permission-bearing/pattern/variadic defaults, general lexical lookup/captures and access-aware dependencies, recursive/generic inference, complete omission-marker integration and remaining callable compatibility, and reference/safety/resource design remain separate.
- Selected [call-time default evaluation order](lite://doc/evaluation-order#default-argument-evaluation-selected), 2026-10-25: evaluate the callee once, supplied expressions once in written order and route them, then only missing applicable defaults once per reached call in declared slot order, before invocation. For the user's b, c, a, d header supplied as d = new_d(), c = new_c(), execute new_d(), new_c(), default_b(), default_a(); c/d defaults never run. Final prepared positional order is b, c, a, d. Defaults do not prefill slots or execute at function definition; exits stop later preparation, intrinsic pack application keeps the same implementation-specific preparation rule, while zero callables now skip default execution, and no automatic zero/arity fallback is added. Entry types, permissions, initialization, and location validity include default effects; ordinary value copies remain stable. The header is a surface sketch; full default grammar, general lexical lookup/captures and access-aware dependencies, complete omission-marker integration, runtime spread/default shape proofs, and permission-bearing defaults remain separate. Reference/safety/resource design stays deferred.
- Selected [the general copy default with no implicit references](lite://doc/parameter-values-and-slots#general-copy-default-selected), 2026-10-25: the user makes copying the general ordinary-value behavior, including returns, rather than a per-type tentative default. Ordinary value reads, initializers, assignment values, call inputs, and explicit/function-tail results copy evaluated values under valid type contracts. Returning a Counter value 20 read through var target does not export its grant; later caller replacement with value 30 leaves the result at 20. Existing var/mut are explicit access grants, and declared reference fields retain the agreed shallow reference values/targets/permissions. Backend direct construction/indirection/copy elimination must preserve all observable values/effects; no implicit live reference, borrow, sharing, move fallback, deep clone, or universal byte copy is selected. Copy eligibility/effects and future explicit reference modes remain separate; reference syntax, memory safety, ownership/lifetimes, aliases, resources, and implementation remain explicitly deferred. Rest backing reuse must preserve copied values and cannot repair ownership/escape implicitly. See [ordinary result copies](lite://doc/parameter-values-and-slots#ordinary-return-values-are-copies-selected).
- Selected [copyable union and enum value preservation](lite://doc/parameter-values-and-slots#copyable-union-and-enum-values-selected), 2026-10-25: ordinary inputs and fixed temporaries preserve the evaluated active member/case and payload under valid copy contracts. Copying Int 42 in String | Int leaves that copy at Int 42 when the source becomes String "ready"; copying Email(payload) keeps its case after source replacement, and distinct same-payload cases remain distinct. Inactive alternatives are not constructed, and already-copyable references keep shallow targets/permissions. Declared types, public result contracts, existing flow rules, and union-zero policy are unchanged; no implicit unwrap, new constructor syntax, byte-copy/discriminator layout, universal copyability, or extra grant is selected. Reference syntax, memory safety, ownership/lifetimes, aliases, noncopyable resources, moves, and eligibility remain explicitly deferred.
- Selected [ordinary copyable fixed tuple and array values](lite://doc/parameter-values-and-slots#copyable-fixed-tuple-and-array-values-selected), 2026-10-25: ordinary inputs and simple fixed temporaries preserve evaluated fixed aggregate components under valid copy contracts. A separate var input replacing [10, 11] with [20, 30], or (10, 11) with (20, 30), leaves the ordinary input's first component at 10. Preserve tuple labels/order/types, array extent/element type, initialized reads, authority, source order, effects, and shallow mapping of already-copyable references. Value semantics may require substantial inline copies but impose no physical-copy ABI. Future reference-copy/borrowed-view contracts must be explicit, with syntax deferred; existing reference fields keep shallow targets without making the containing value a source-location alias. Runtime owners, slices, array tails/variadic rest retain their separate contracts. Reference syntax, memory safety, ownership, aliases, and resources remain explicitly deferred.
- Selected [shallow values for already-copyable reference-bearing records](lite://doc/parameter-values-and-slots#copyable-reference-bearing-record-values-selected), 2026-10-25: ordinary record inputs and corresponding fixed temporaries preserve inline field values and copied reference values/targets/permissions where all required copy contracts are already valid. In tmp := profile, replacing profile does not retarget tmp.user, while separately authorized target changes may remain observable under eventual alias/lifetime rules. No deep clone, new writable capability, public reference syntax, ABI/copy instruction, or safety implementation is selected. **Explicitly deferred by the user:** reference syntax, memory safety, ownership/borrowing, lifetimes/escape, alias enforcement, capability copyability, resources, and implementation must be discussed later. This is a conditional value mapping, not adoption of a complete reference model.
- Selected [ordinary copyable inline-Int record values](lite://doc/parameter-values-and-slots#copyable-records-with-inline-int-fields-selected), 2026-10-25: ordinary arguments for records with a valid copy contract and inline Int fields preserve their evaluated values. For Counter { value = 10 }, read_original(var counter, counter) may replace counter with value 20 while returning original.value == 10. The user's tmp := counter; saved := read_original(var counter, tmp); expansion preserves tmp.value == 10. Ordinary inputs have value semantics for the selected Int/record cases; var supplies the caller location and mut keeps writable-payload meaning. This imposes no physical-copy ABI, universal copyability, byte-copy/deep-clone operation, new grant, or zero-copy promise. Other aggregate transport, reference syntax/safety and capability copyability, noncopyable resources, moves, ownership, and aliases remain deferred or open.
- Selected [ordinary Int evaluated values](lite://doc/parameter-values-and-slots#ordinary-int-evaluated-values-selected), 2026-10-25: an ordinary Int argument supplies its value at its source-order evaluation point. In read_original(var count, count), initially 10, the var input targets count while the ordinary input stays 10 after count is written to 20; returning that input yields saved == 10. The user's tmp := count; saved := read_original(var count, tmp); form captures the same Int value, with tmp preserved. This adds no second grant or live view, physical copy/ABI requirement, general effect-hoisting rewrite, or aggregate copy/move/borrow rule. Keep initialized reads, type/access checks, source order, and caller-location semantics. The general ordinary-value copy default now applies beyond this example; type-specific eligibility, physical representation, ownership, and aliases remain separate or deferred.
- Selected [element distinctness after an early exit](lite://doc/call-replacement-flow#element-distinctness-after-an-early-exit-selected), 2026-10-25: if i == j { return; } leaves the supported built-in Int i =!= j fact at a following call when the equal-index branch exits the containing function. Stable index locals on the same initialized writable fixed array may then supply separate var element grants. An equality branch that logs/continues prevents the proof; retain only facts valid on every reaching path and follow actual exit targets/completion. Preserve bounds checks/typed faults, initialization, compatibility, writable authority, single selection/source order, lifetime, and effect invalidation. No extra alias check, new binding/type, arbitrary predicate/arithmetic solver, overloaded-comparison proof, or general reference/view alias model is selected.
- Selected [unproven fixed-array overlap rejection](lite://doc/call-replacement-flow#unproven-fixed-array-element-overlap-rejected), 2026-10-25: multiple var element grants into the same fixed array require a supported proof of disjoint selected locations. Reject known overlap and unavailable proofs statically, including unguarded runtime i/j that may coincide; different names or observed tests do not prove safety. Distinct valid constants and the selected stable built-in Int inequality guard are supported cases, subject to proof stability. Keep ordinary bounds checks, initialized compatible writable storage, valid lifetimes, source order/single selection, and one active holder per location. No automatic alias check/failure channel, cloning, copy-back, arbitration, or general arithmetic solver is selected. Additional proof forms, views/slices, reference aliases, callbacks, and full overlap enforcement remain separate.
- Selected [guarded runtime-index grants](lite://doc/call-replacement-flow#guarded-runtime-index-grants-selected), 2026-10-25: the true path of a direct built-in Int i =!= j guard proves distinct element locations for stable index locals on the same initialized writable fixed array, allowing swap(var values[i], var values[j]). Parent mut supplies per-element var grants without making the binding replaceable. Keep ordinary bounds checks/typed faults, initialized compatible storage, single selection/source order, entry-type and lifetime checks; failed selection prevents invocation. Invalidate stale facts after relevant changes. No hidden alias check, bounds elimination from inequality, arbitrary arithmetic/predicate solver, overloaded-comparison proof, or general slice/reference alias policy is selected. The selected same-fixed-array default rejects multiple element grants without a supported disjointness proof; further proof forms and general alias analysis remain open.
- Selected [constant fixed-array element grants](lite://doc/call-replacement-flow#distinct-constant-fixed-array-element-grants-selected), 2026-10-25: known-valid distinct constant positions in an initialized fixed array are separate source locations. For mut values := [10, 20], swap(var values[0], var values[1]) supplies one var Int grant per slot while the array binding stays fixed; repeating position 0 is rejected. Preserve initialization, bounds, read/write compatibility, single selection/source order, containing-storage lifetime, and parent/child overlap restrictions. No copies, copy-back, new pointer/layout rule, partial construction, or runtime alias repair is selected. The guarded runtime-index case is selected separately; other runtime-index distinctness rules, reference-target aliases, overlapping views, callbacks, and complete overlap enforcement remain open.
- Selected [disjoint inline field grants](lite://doc/call-replacement-flow#disjoint-inline-field-grants-selected), 2026-10-25: distinct accessible inline sibling fields are separate locations, illustrated by the user's symbolic @x/@y storage positions. Writable parent mut access may supply var grants for pair.left and pair.right, with one active holder per field and the parent binding still fixed. Reject repeated-field and overlapping whole-parent/field write grants; overlapping parent access cannot bypass active child holders. Preserve field contracts, initialization, visibility, lifetime, and single-selection/source-order evaluation. No new address syntax, parent-reassignment permission, hidden copy, copy-back, or runtime alias repair is selected. Dynamic indices, reference-target aliases, resource invariants, callbacks, and full overlap enforcement remain open.
- [Single source write grant](lite://doc/call-replacement-flow#single-source-write-grant-selected), selected 2026-10-24: one underlying location supplies only one active write grant. Reject two explicit var arguments identifying the same local in one call, independently of matching parameter types or a body that happens not to write. Otherwise writes through a wide second parameter could invalidate a narrow first parameter's read contract. Compare binding/location identity, not equal values; distinct locals can supply their own grants subject to ordinary compatibility. Preserve location/evaluation semantics without copies, write-back arbitration, or runtime alias checks. General alias/path/field/index overlap, callbacks, mut payload relationships, and grant activation remain open.
- Selected [nested granting calls during argument preparation](lite://doc/call-replacement-flow#nested-granting-calls-during-argument-preparation-allowed), 2026-10-24: for a simple initialized local, add(var count, prepare(var count)) hands the active grant caller -> prepare -> caller -> add -> caller, with no overlapping holders. The established scalar example corresponds to evaluating prepare(var count) into a fresh tmp before add(var count, tmp); the grouped direct-write block likewise corresponds to an executable block initializer for tmp, then the add call. Each preparation runs once, yields 21/leaves count at 20, and add writes 41. These are alternative forms for stable callable names/simple storage, not general hoisting past an effectful callee or earlier arguments. Preserve location selection, scope/lifetimes, final entry checks, duplicate-grant rejection, and ordinary cleanup/failure/recovery without rollback. Broader aliases, overlap, callbacks/reentrancy, and complete activation/effect rules remain open.
- Selected [later argument writes](lite://doc/call-replacement-flow#later-argument-writes-to-a-selected-local-allowed), 2026-10-24: a later supplied argument may directly write the earlier selected initialized local under the caller's existing grant. Hand the grant to the callee at invocation; the holders never overlap. In add(var count, ({ count = 20; count + 1 })), initially 10, select once, write 20/compute 21, then invoke and write 41. Retain the explicit parenthesized block, valid writes/location, final entry-type checks, duplicate-grant rejection, and ordinary failure/exit effects without rollback. Simple nested granting calls during preparation are selected separately; broader aliases, callbacks, and complete activation/cleanup rules remain open.
- Selected [later argument reads](lite://doc/call-replacement-flow#later-argument-reads-of-a-selected-local-allowed), 2026-10-24: an earlier var selection of an initialized local permits later supplied expressions to read that local and compute scalar inputs before invocation. For add(var count, count + 1), initially 10, select the location once, compute 11, then invoke the var Int / Int callee and write 21. Preserve source order, entry compatibility, initialization, failure/exit behavior, and duplicate-grant rejection. Later direct local writes are selected separately; retained-alias, aggregate-transfer, callback/reentrancy, and complete activation policies remain open.
- Selected [entry compatibility established during preparation](lite://doc/call-replacement-flow#entry-compatibility-established-during-preparation-selected), 2026-10-24: an earlier selected initialized local need not fit the callee read type until invocation. For String | Int storage initially holding Int, use_text(var value, ({ value = "ready"; 0 })) establishes String before the var String / Int callee begins. The user's scalar block-initializer temporary form is equivalent for this stable callable/simple location. Before invocation the local reads String, but caller writes still accept String | Int; the callee receives only read/write String. Preserve proof on all reaching paths, single location selection, source evaluation order, permitted writes, lifetime, and duplicate-grant rejection. No uninitialized-input mode, write-only guarantee, runtime check, or general effect-hoisting rule is selected.
- [Var entry facts after argument evaluation](lite://doc/call-replacement-flow#entry-facts-after-argument-evaluation-selected), selected 2026-10-24: an earlier var argument's required readable type must remain justified when the callee begins after later supplied argument effects. A String-selected location changed to Int by a later argument cannot enter var String; the call is rejected statically even though that write fits declared String | Int storage. Preserve callee-first/left-to-right evaluation and single location selection; no snapshots, reordering, or reevaluation repair it. Calls whose arguments exit never invoke the callee. This necessary input obligation selects no runtime guard, borrow-activation timing, or complete alias/exclusivity policy.
- [Call replacement flow](lite://doc/call-replacement-flow), clarified 2026-10-24: var T both reads and may write T. Check current readable alternatives against the callee input and callee replacements against declared caller writes. String | Int storage reading Int can enter var Int and remain Int, but cannot enter var String. A wide var (String | Int) call may widen Int reads to String | Int. Valid single-member calls need no required write to preserve that member, since entry already fits. Rejected calls establish no post-call fact; helper names imply no output guarantee. Preserve call results, initialization/authority, stability, and failure/effect obligations. Future single-write-only and multi-write-only function parameters could accept uninitialized caller storage, motivated by users: [User; 100000] = ?. Write allowance, read authority after writes, per-element/region versus whole-destination scope, complete-initialization guarantees, partial-failure cleanup, and syntax remain open. See [future write-only access](lite://doc/call-replacement-flow#future-write-only-access); no current output mode or final-state-guarantee syntax is selected.
- [Never and unreachable flow](lite://doc/never-and-unreachable-flow), selected 2026-10-24: supported exhausted conditional type-test branches warn; the exhausted binding reads as internal Never, with no possible runtime value. That read can satisfy a known ordinary value parameter, preserving log_float(x) when removing Float makes a fallback unreachable. Unrelated bindings retain their types and independent name/syntax/type/access errors remain errors; no value, Unit, write capability, or public storage type is manufactured. Unreachable branches contribute no normally produced result. Preserve no-`else` noncontributing paths and declaration defaults, not implicit User | Unit. Record future public Never, member/generic behavior, and Never | T / Never & T exploration without selecting general algebra or intersection syntax.
- [Flow types after direct assignment](lite://doc/type-tests-and-narrowing#flow-types-after-direct-assignment-selected), selected 2026-10-24: throughout ordinary code blocks, direct local writes check the declared replacement contract; after successful assignment, reads use justified replacement types and stale value-dependent proofs are replaced. Var x: String | Int = ? followed by x = 42 reads Int but still accepts String | Int; a later String assignment gives String reads, while Bool remains invalid. Respect reserved-storage initialization and var/mut capabilities; bare local multi-member unions are zero-initialized. Nested-block writes to the same local persist; shadow bindings are distinct and joins include all normally reaching paths. Assignment still produces Unit, declared access remains var (String | Int), and ordinary value reads grant no writable alias. Full alias/effect, captured/shared-location, loop-analysis, and ownership contracts remain separate.
- [Union targets in type tests](lite://doc/type-tests-and-narrowing#union-targets-in-type-tests-selected), selected 2026-10-24: a target type may be a plain union in existing supported type-test/pattern forms. For closed distinct members, normalize input/target unions, retain shared members on success, and input members outside the target on failure. String | Float | Int tested against String | Float gives String | Float in the body and Int in else; testing String | Bool cannot introduce Bool. Preserve alias/nominal identity, normal binding/mismatch and coverage contracts, constant-test warnings for existing-name tests, stability, and once-per-test subject evaluation. No conversion, new member/storage, new syntax form/header, or complete subtype/interface/generic overlap algorithm is selected.
- [Successful or narrowing](lite://doc/condition-chains#narrowing-after-successful-or-conditions-selected), selected 2026-10-24: after or succeeds, each stable existing binding receives the normalized union of supported possibilities from every successful path, including the failure facts needed to reach that alternative. String | Float | Int tested for String or Float leaves String | Float in the body and Int in else. Refinement can feed a later and operand after grouping. Add no Unit solely for an existing-binding join; actual Unit possibilities and separate payload-or-Unit joins for new names remain. Boolean-only alternatives may preserve wider input possibilities; guarded failures may retain their type in else. Track identities and stability through effects; preserve first-success short-circuiting and no-retry behavior. Declared types and allowed forms are unchanged; full predicate/subtype/alias analysis remains open.
- [Provably constant type tests](lite://doc/type-tests-and-narrowing#provably-constant-type-tests-selected), selected 2026-10-24: well-formed existing-name tests proven always true or false remain valid with a warning. For text: String, text: String always succeeds and text: Int never succeeds when String/Int are disjoint. Diagnose the proven constant test, even if a larger condition depends on other operands; ordinary irrefutable-binding-prefix warning policy is unchanged. Unknown subjects/types, malformed syntax, and ordinary type errors remain errors. No conversion or reachable narrowed value is manufactured for an impossible test. Preserve evaluation/effects/failures/exits and short-circuiting; complete type relations, public/member/generic Never behavior, warning controls, and broader unreachable/impossible-pattern analysis remain open; supported exhausted conditional branches now have the selected internal Never checking rule.
- [Condition negation scope](lite://doc/operators#negation-scope-in-conditions-selected), selected 2026-10-24: not negates the following Boolean operand or complete existing-name type test; comparison chains/type tests complete before not, then and, then or. Thus if not blocked or trusted and ready means (not blocked) or (trusted and ready); requiring ready on both alternatives needs ((not blocked) or trusted) and ready. The keyword sequences if not/and not/or not retain one ordinary prefix operator, including outside conditions. Allow not value: String as not (value: String), preserving stable refinement without binding. Source-pattern negation remains parenthesized, including not (user: User = source); ungrouped not pattern := source and not name: Type = source are rejected. Compound negation groups its whole intended condition; no internal binding escapes. Full expression/type grammar and logical subpatterns remain separate.
- [Narrowing into later or operands](lite://doc/condition-chains#narrowing-into-later-or-operands-selected), selected 2026-10-24: supported facts from preceding failed alternatives refine stable existing bindings on the path to a later condition operand, like entering else. With String | Int, value: String or value > 0 checks the right operand as Int and the body as String | Int. Apply successive exclusions through longer chains, without subtracting a whole type for guarded/partial failure. Alternatives retain common incoming lexical bindings; no failed-alternative names leak, and new success names still join with payload-or-Unit. Preserve first-success short-circuiting, once-when-reached evaluation, ordinary effects/failures/exits, and stability/identity. Full predicate/subtype/alias analysis remains open.
- [Irrefutable pattern conditions](lite://doc/conditionals#irrefutable-pattern-conditions-selected), selected 2026-10-24: permit irrefutable matching conditions; they succeed on normal source completion even for false payloads. Warn when the complete matching condition is provably always successful, as in if flag := false. An irrefutable prefix in if flag := check_ready() and flag binds first, then the explicit Bool test can reject the condition, so the prefix alone causes no always-success warning. Preserve source-once evaluation, effects/failures/exits, successful-condition scope, and ownership obligations. Applies in supported conditions and subject-based guards without adding subjectless/header binding forms. Exact diagnostic controls and broader impossible/coverage analysis remain open.
- [False-branch narrowing](lite://doc/type-tests-and-narrowing#false-branches-and-else-if-chains-selected), selected 2026-10-24: a failed whole-member type test on a stable closed distinct union carries its remainder into else and every later else-if condition, including equivalent explicit nesting inside else. String | Float | Int tested for String, then Float, leaves Int in the final else. Failure of a guarded type test may retain that type, since the guard can reject matching values. Preserve binding identity, source-order single evaluation, and stability across effects; failed/branch-local names never leak. Declared types and conditional results are unchanged; general predicate complements, overlap, and complete alias/effect analysis remain open.
- [Early-exit narrowing](lite://doc/type-tests-and-narrowing#narrowing-after-early-exits-selected), selected 2026-10-24: retain supported type facts about stable existing bindings on every path reaching the next item. For value: String | Int, if not (value: String) { return; } leaves value usable as String afterward. A normally completing rejected branch prevents that exclusion; follow actual exit targets/completion paths and invalidate affected proofs on replacement or effects unless preserved. No names escape negation or branch scope, and declared types remain fixed. Closed distinct union type-test cases are selected; arbitrary predicate complements, overlapping types, complete alias/effect rules, and broader flow remain open.
- [Related stable-binding narrowing](lite://doc/pattern-binding-inference#narrowing-related-stable-bindings-selected), selected 2026-10-23: retain finite known combinations from input/pattern alternatives instead of forgetting them after projecting individual unions. A successful type test of one stable binding removes incompatible combinations and reprojects related binding types. Email(String)/Sms(PhoneNumber) with separate email/phone names gives only (String, Unit) or (Unit, PhoneNumber); email: String proves phone: Unit. If Email may carry Unit, email: Unit retains Email(Unit) and Sms possibilities, so phone remains Unit | PhoneNumber. Apply after whole-pattern/or-group success in guards, later tests, or bodies, including supported nested and condition alternatives. Preserve binding identities and invalidate affected unpreserved proofs after replacement/effects; shadowing introduces a new identity. No sibling pattern-RHS lookup, negation export, runtime absence discriminator, conversion, or mutation permission follows. Complete alias/effect/inference algorithms, arbitrary relations, ownership, and coverage remain open.
- [Preferred compound comparisons](lite://doc/match-guards#preferred-style-for-compound-comparisons), confirmed 2026-10-23: show a variable collector before an if guard, as in score if minimum <= score < maximum or .Some(score) if minimum <= score < maximum. The whole-subject and nested forms use the same selected binding/guard rules. Direct single-comparison patterns stay available; pattern-level comparison and remains unselected at both levels. This records a readability preference without selecting or permanently rejecting the open conjunction proposal.
- [Nested or patterns](lite://doc/match#nested-alternative-patterns-selected), selected 2026-10-23: constructor payloads and tuple component patterns may join alternatives with or, using existing parentheses/commas as local boundaries. Reuse the same supplied component and short-circuit at first local success; join final binding names/types with Unit where absent. The entire enclosing pattern must succeed before candidate bindings escape to a continuation, guard, or body. Preserve pre-pattern comparison-RHS lookup and recursive ordered shadowing. Later component failure rejects the enclosing pattern without retrying an earlier successful local choice; ordinary enclosing alternatives may still run. Shared arm guard failure moves to the next arm with no initial/nested retry. Reuse in supported conditional patterns, retain declaration irrefutability and no new headers/filtering. Logical and/not subpatterns, complete recursive parsing, record-field destination composition, extraction effects/ownership, and coverage remain open.
- [Unit for absent condition-alternative names](lite://doc/condition-chains#binding-names-and-types), selected 2026-10-23: conditional chains and subject-based match-guard or alternatives use the same missing-name rule as initial arm alternatives. Collect the union of final visible introduced names after per-branch shadowing; the first successful alternative supplies payloads and initializes absent names with Unit. Types join payload contributions plus Unit where absent; same-name alternatives add no Unit when all supply the name. Boolean-only alternatives may mix with binding-producing alternatives and contribute Unit for every new name they omit. Common incoming scope is preserved during alternatives; failed names do not leak, and shared Unit-filled bindings shadow outers only in the successful continuation. All-false conditions and grouped negation export no names. Retain short-circuiting, and-over-or precedence, no retry of a completed successful group, effects/failures, and access/ownership obligations. This supersedes the identical-name-set restriction; subjectless headers remain Boolean-only, and stable known-alternative relationships now support the selected related-binding narrowing rule; arbitrary relationships remain open.
- [Remaining subject narrowing](lite://doc/type-tests-and-narrowing#remaining-subject-types-across-match-arms-selected), selected 2026-10-23: later subject-based arms/initial alternatives see possibilities remaining after supported earlier failure facts, while failed bindings remain invisible. For initialized stable value: String | Float | Int, an unguarded : String arm leaves value and a following catch-all _ binding typed Float | Int in that arm. Infer later bindings from this remainder; declared types after the match do not change. A guarded String arm or partial literal/comparison/payload pattern can leave Strings and must not erase the type wholesale. Refine the original name only while it still denotes the same subject; fresh calls/getters/replacements receive no snapshot guarantee. Complete subtype overlap, arbitrary predicates/coverage, broader predicate/conditional flow beyond selected else/else-if remainders, complete exit-flow integration, ownership, and mutation invalidation remain open.
- [Differently named arm bindings](lite://doc/match#differently-named-arm-bindings-selected), selected 2026-10-23: initial arm alternatives may introduce different names; their shared guard/body exposes the union of final visible name sets, with each name's type normalized from payload contributions plus Unit where absent. Email(email)/Sms(phone) gives email: String | Unit and phone: PhoneNumber | Unit. The selected alternative supplies its payload and initializes absent names with Unit. Same-name address remains String | PhoneNumber without added Unit. New names shadow outers even on Unit paths; failed patterns leak no names. Unit is an actual value, not Option/None or an absence discriminator, so genuine Unit payloads may be indistinguishable. Complete condition/guard or alternatives now use the same Unit rule. The identical-name-set requirement is superseded in both contexts; ownership/access remain separate, while known-alternative related-binding narrowing is selected subject to stability.
- [Initial alternatives before a shared guard](lite://doc/match#alternative-selection-before-a-shared-guard-selected), selected 2026-10-23: an arm admits any finite number of initial patterns. A or B or C if guard first short-circuits the whole pattern section at its first success against the single evaluated subject, then evaluates one complete shared guard using the successful bindings. A failed complete guard continues to the next arm without retrying remaining initial alternatives. Ordinary and/or precedence applies within conditions; if is the boundary between the pattern section and guard. Guard-internal or alternatives keep their own short-circuit behavior. Failures/exits/effects retain normal semantics.
- [Initial alternative arm patterns](lite://doc/match#alternative-arm-patterns-selected), selected 2026-10-23: .Email(address) or .Sms(address) shares the once-evaluated subject. The later selected missing-name rule collects the union of final visible binding names after each alternative's recursive ordered shadowing and contributes Unit where a name is absent. First success supplies the shared body; failed alternatives leak no names. Per-name body types are normalized unions: Email(String) and Sms(PhoneNumber) give address: String | PhoneNumber. Retain a distinct PhoneNumber identity even with numeric representation; transparent aliases resolve normally. Preserve pre-pattern free-name lookup, effects/failures, and ownership obligations. No implicit conversion, binding mutation, or arbitrary cross-binding refinement follows. Nested or in constructor payloads/tuple components is selected with local first-success and payload-or-Unit joins; logical and/not subpatterns remain open. Shared guards now run once after first initial-pattern success, with no retry of remaining initial patterns after complete guard failure. See [alternative binding inference](lite://doc/pattern-binding-inference#alternative-arm-binding-types-selected).
- [Negated matching conditions](lite://doc/condition-chains#negated-matching-conditions-selected), selected 2026-10-23: not (condition) complements the inner condition's normal Bool result. Explicit patterns may bind for subsequent inner tests, but no inner binding escapes to later outer operands, the body, else, other alternatives, or following code; nested/double negation restores no names. Preserve incoming bindings, per-source/test once-when-reached evaluation, ordinary internal and/or scope/short-circuiting, and effects/failures/exits. The negated operand contributes an empty name set to an enclosing or, while inner or joins contribute Unit for absent names without exporting any through the negation. Require grouping for source-pattern negation; existing-name tests separately permit concise not name: Type. Ordinary Boolean not is unchanged. All ten comparisons, including =!=, introduce no bindings in expressions or comparison-pattern positions; explicit variable collectors do the binding. Conditional chains and subject-based guards support this form; subjectless headers remain ordinary Boolean expressions. Stable existing-binding early-exit refinement is selected separately without exporting inner names. Logical not subpatterns, broader negative flow, full recursive parsing, ownership, and coverage remain open.
- [Binding-producing or alternatives](lite://doc/condition-chains#binding-producing-or-alternatives-selected), selected 2026-10-23: complete conditional or subject-based match-guard alternatives may introduce different visible binding names, including underscore pattern bindings, after each branch's own ordered shadowing. Collect their union of names and contribute Unit for absent paths; incoming names never fill a missing introduced name. Try alternatives left to right from the same incoming scope; the first success supplies the continuation's bindings and skips later alternatives. A failed alternative leaks no tentative names to the next; effects/failures/exits retain ordinary behavior. Each shared name has the normalized union of the alternatives' final binding types and any absent-path Unit contributions, without implicit payload conversion or new access/ownership permission. And binds more tightly than or; grouped conditions allow a shared later test, whose failure does not retry an already successful or group. Top-level and/or delimit pattern sources; group Boolean operators intended inside a source. Different name sets and Boolean-only alternatives are allowed; absent shared names receive initialized Unit, shadowing incoming names on successful paths. Subjectless headers remain Boolean-only. Grouped matching-condition negation is selected separately with no exported bindings. Nested constructor/tuple or alternatives are selected separately; logical and/not subpatterns, complete recursive parsing, ownership, and coverage remain open.
- [Ordered chain shadowing](lite://doc/condition-chains#ordered-shadowing-across-operands-selected), selected 2026-10-23: a later successful pattern binding may shadow an earlier conditional-chain or subject-based match-arm/guard binding. Resolve its source and comparison-pattern RHS free names in the scope before that pattern, including earlier successful bindings; apply recursive binding order within the pattern, then expose its final bindings only after whole-pattern success. Later operands and the body see the newest binding. Bindings may have different types; no var, reassignment, equality, or union widening is implied. Include ordinary underscore pattern bindings. Failed chains leak no bindings to else, sibling arms, or following code; outer names retain normal lookup, effects are not rolled back, and ownership/cleanup obligations remain. Subjectless match headers remain Boolean expressions. Binding-producing or alternatives are now selected for complete conditions with payload-or-Unit shared names; grouped matching-condition negation now exports no bindings; nested constructor/tuple or alternatives are selected separately; logical and/not subpatterns remain open.
- [Match-arm guard separator](lite://doc/match-guards#binding-visibility-and-simple-arms), selected 2026-10-23: pattern if guard { body } replaces the earlier pattern-and form. v: T if condition type-tests and binds before guarding; v if condition binds without a type constraint. Simple v: T, v, _v, and _ arms remain valid without a guard; underscore names are readable and permit nonuse. No as marker is selected. Preserve one subject evaluation, arm-local scope, first-success selection, and false/mismatch continuation. Extra guard operands still use and, including explicit pattern matches; ordinary conditional chains are unchanged.
- Match arms may follow their initial pattern with an if guard containing Boolean conditions and additional explicit pattern matches, combined through and chains and or alternatives with payload-or-Unit binding joins. Earlier bindings are available along successful paths; a failed complete guard tries later arms, and the first fully successful arm is selected without implicit fallthrough. Nested typed destructuring uses the same pattern system. See [match arm chains](lite://doc/match-guards).
- Subject-based match arms use pattern { body } without case, an arrow, or required arm separators; trailing semicolons after arm bodies are allowed. Match shares action/value syntax and requires exhaustive coverage for every match. Ignored cases need an explicit arm, such as _ {}, whose empty block already returns Unit. Complete coverage proofs, optional else fallback syntax, and ownership remain open; see [match coverage](lite://doc/match-coverage).
- Enum case shorthand keeps its dot: `.started` or `.completed`, with the owner inferred from a single established match-subject or expected enum type. Payload cases use the same form, such as `.Click(x, y)`. Qualified access remains available; no bare-name contextual case lookup or enum search across unrelated types is selected. Collision handling with metadata .field remains open. See [enums and variants](lite://doc/enums-and-variants#inferred-case-names).
- Explicit enum backing types follow enum with a colon, and case values use `=`, as in `Status := enum : Float { Ready = 1.1; Busy = 2.2; Stopped = 3.3 }`. The colonless header is superseded. This selects Float backing-value support, without selecting implicit numeric conversions, physical layout, omitted-value numbering, or how backing values combine with payload cases. See [backing types and assigned values](lite://doc/enums-and-variants#backing-types-and-assigned-values).
- The enum backing-type clause and each assigned case value are independently optional, including mixtures of explicit and omitted values. A written backing type still requires colon. Backing inference/defaults and automatic case numbering remain semantic decisions; omission itself is selected. See [optional enum type and values](lite://doc/enums-and-variants#independently-optional-type-and-values).
- The three base pattern operations are bind (`name`), type match (`: Type`), and value match (`== expected`). Type/value tests introduce no name; `name: Type` composes binding and type matching. Literals are concise value tests. Structure and case patterns route components and test shape/tag identity without requiring whole-value equality. Complete operand, effect, and ownership contracts remain open; see [pattern primitives](lite://doc/pattern-bindings-and-tests).
- Pattern source placement and equality remain distinct: `if .Some(age) := source` binds its payload, while `if .Some(== expected) := source` tests the payload against an existing value. Ordinary expression == never introduces bindings, and `.Some(age) == source` is not a binding-condition spelling. Match arms and receivers already receive their input from their construct and do not add := merely to use the same pattern; see the [operator-placement audit](lite://doc/pattern-contexts#operator-placement-audit).
- Whole typed declarations and typed conditions use `name: Type = source`; `name: Type := source` is rejected. The := source form excludes an outermost typed binding, while type constraints inside structural patterns remain valid, such as `if .Some(age: Int) := source` or `(age: Int, name) := pair`. Direct typed patterns in match arms and receiver slots retain their separate contracts. This resolves the previously open typed-binding syntax overlap.
- Bare identifiers in patterns bind, independent of capitalization or an outer constant/type. Use `.None` for the absent Option case; bare None binds. Existing Some(value) payload constructor heads keep their explicit role, and ordinary expression uses of prelude None retain normal lookup. Bare `User` is therefore not a type-test shorthand. See [pattern bindings and tests](lite://doc/pattern-bindings-and-tests).
- Option pattern examples use `.Some(value)` and `.None` consistently as contextual case patterns. This uses existing selected syntax without banning the older named Some(value) payload head. An unguarded top-level `_` accepts remaining whole subjects and binds one to readable `_`; it is not an absent-case selector or a nonbinding discard. A component `_` binds its supplied component under the same ordinary rule.
- Tag-only enum patterns omit the complete payload-pattern list and introduce no payload binding: `if .Some := source` and `.Some { body }` in match test the same case. This applies to any payload-bearing case and nested case patterns. An unguarded tag-only arm covers every payload of its case under first-success selection. It does not construct a value without data, select partial/empty argument-list rules, or introduce filtering/dispatch in receiver contexts. See [tag-only patterns](lite://doc/enums-and-variants#tag-only-patterns).
- Match must support equality, conventional payload-free enums, enums with associated values, destructuring, and type checking/matching. Enum cases are not assumed to be separate types; plain enum support does not silently select integer conversion or representation rules. See [match pattern capabilities](lite://doc/match-patterns) and [enums and variants](lite://doc/enums-and-variants).
- Type matching composes with destructuring: `(x: Int, y: String)` can test and bind tuple components directly in a match arm or an `if` pattern; constructor payload patterns can contain such subpatterns. The whole pattern must match before its branch executes. This narrows without implicit conversion; complete ownership and nested grammar rules remain open. See [typed destructuring](lite://doc/match-patterns#typed-destructuring-selected-composition-rule).
- In partially annotated patterns, infer every unannotated binding from the input portions compatible with the entire pattern. Give it the corresponding concrete type or union, excluding impossible alternatives from all projections. Preserve composite alternatives rather than inventing combinations by independently widening their components. This rule concerns bound input values, not arbitrary unions of match-arm results; see [pattern binding inference](lite://doc/pattern-binding-inference).
- Whitespace outside token separation and literal data does not determine structure.
- Ordinary `/* ... */` comments nest; raw `/*# ... #*/` comments use matching hash fences and do not nest.
- Comments do not parse source text or insert item separators; missing closing delimiters are errors.
- Unicode identifiers are supported; the precise Unicode profile and normalization policy remain open.
- Fractional literals require a leading digit: write `0.5`, not `.5`; leading-dot context access remains distinct.
- `_` is an ordinary readable underscore-prefixed binding, not a separate wildcard. Every repeated binding name within a pattern shadows in recursive written order, including `_`; the last occurrence is visible without implying equality or changing an earlier binding's type. Source lookup precedes new bindings. This replaces the nonbinding-wildcard decision; see [pattern binding and shadowing](lite://doc/pattern-shadowing) and [underscore bindings and skips](lite://doc/wildcards-and-skips).
- Sequential local declarations may shadow earlier names in the same block, consistent with repeated pattern bindings. Resolve the ordinary initializer against the previous bindings before introducing the new names. Parameter/field/module declaration lists and recursive function initialization retain separate contracts. See [local shadowing and copies](lite://doc/local-shadowing-and-copies).
- A mutable declaration from an existing copyable record creates a shallow mutable copy. Every nested inline record is part of the outer value layout and is copied; reference fields retain targets and permissions, including existing mutable reference permissions. No recursive graph clone or universal unchecked resource-copy rule is selected. Fresh construction needs no redundant copy; general transfer, copy eligibility, cleanup, and alias rules remain open.
- An underscore-prefixed name, including _, _user, or _left, remains an ordinary readable name and explicitly permits nonuse without unused-name warnings. This applies to locals, pattern/parameter/receiver bindings, and declared fields where those diagnostics apply. It does not alter visibility, initialization, ownership, type constraints, or separate required-use/error-handling rules. See [unused-name intent](lite://doc/unused-name-intent).
- Explicit semicolons separate ordinary items; there is no automatic insertion.
- Complete block constructs end their items without requiring semicolons, including declarations initialized directly by block/record constructs. Documentation and formatter style omit the optional semicolon after closing a complete item at every nesting depth. The grammar still permits it; this is not a syntax ban. Required ordinary-item separators, enclosing punctuation, and nonblock import-list separators remain. See the [shared semicolon rule](lite://doc/lexical-structure#semicolon-style-after-closing-braces).
- Continuing a block construct's value with an operator, call, member access, or indexing requires parentheses around that construct.
- Attached `else`, `then`, and `finally` clauses belong to the complete construct before its item ends.
- Extra semicolons are harmless, including after complete block items, and do not become empty result-producing statements. Trailing commas in comma-separated lists are optional and allowed; required separators between ordinary items/list elements remain significant.
- [Optional leading chain separators](lite://doc/leading-separators), selected 2026-10-24: a complete ordinary Boolean expression or condition may begin with one optional `and` or `or`, including unparenthesized initializers, Boolean loop sources, subjectless match Boolean headers, if/else-if conditions, subject-based guards, and explicit expression/condition grouping. A nonempty plain-union chain in type context may begin with one optional |. Removing that leading token preserves normal precedence, evaluation, short-circuiting, effects/failures, binding joins, narrowing, and type identity; there is no implicit Boolean operand, empty alternative/member, or Unit contribution. Require a real operand/member and reject stacked, interior extra, or trailing separators. Whitespace does not select grouping. A prefixed ordinary expression must type-check as Bool, including a singleton, and gains no pattern bindings. Existing item/header delimiters apply; newlines do not terminate or group expressions. The earlier if/guard-only restriction is superseded; initial/nested pattern alternatives separately permit one leading or under their nonempty-list grammar. Leading & remains unselected and does not follow from the recovery-only `A & B` receiver pattern. The compact/multiline formatter policy is selected separately on 2026-10-25; complete parsing remains open and no implementation is claimed.
- Final expressions produce block results; final declarations/assignments produce `Unit`.
- [Power spelling and explicit negation grouping](lite://doc/power-and-negation), selected 2026-10-25: use `**` for power and reject an unparenthesized unary-minus/base boundary, including -2 `**` 2, -2 `**` 3, and -base `**` exponent. Write (-base) `**` exponent or -(base `**` exponent) to state intent; outer grouping alone does not resolve the inner ambiguity. Require this independently of parity, constant folding, type/overload success, whitespace, and neutral comments; identity leading + cannot bypass it. Python/Lua choose power-first precedence while JavaScript rejects the source, so the user selects rejection rather than silently choosing either interpretation. Chained-power association, full recursive precedence/grammar, right-operand forms, numeric/result types, power updates, and exact fault rules remain separate. No parser/runtime execution is claimed.
- [Basic arithmetic grouping](lite://doc/operators#basic-arithmetic-grouping-selected), selected 2026-10-25: prefix negation binds above multiplicative * / :/ % :%, then binary + -. Binary operations at each level associate left to right, parentheses override grouping, and ordinary operand evaluation stays left to right. Identity leading + does not change the expression tree or add an operation. Power spelling and explicit unary-minus grouping were selected separately; chained-power association, complete precedence, power updates, bitwise operators, full recursive integration, and numeric contracts remain open. The [cross-language comparison](lite://doc/arithmetic-operators-comparison) separates primary-source findings and seven local foreign toolchains from selected LiteScript behavior; no LiteScript execution is claimed.
- [Identity leading plus on additive chains](lite://doc/leading-separators#additive-chains-with-leading-plus), selected 2026-10-25: permit one optional + at a complete nonempty additive-chain entry, including a singleton. +A preserves the admitted operand's value/type; removing the first + from +A + B preserves the remaining expression's grouping, real operations, evaluation, and effects/failures. No implicit 0, extra overload/addition, conversion, or promotion is introduced. Commenting out/deleting earlier contributions leaves a valid singleton leader; removing all operands is invalid. Minus retains negation/subtraction and cannot be ignored. Leading * and / are not admitted by this rule; no 1 seed or reciprocal follows, and :/, %, or :% gain no automatic prefix. Complete unary/arithmetic integration, nonnumeric/custom contracts, remaining power contracts, and ownership remain open; the basic arithmetic grouping is selected separately, and no parser/runtime implementation is claimed.
- [Read-only formatter check mode](lite://doc/tooling-and-learning#read-only-check-mode-for-ci), selected 2026-10-25: lite fmt --check writes no files, generates normal formatting's proposed output under the same version/effective configuration, and runs the same parsing/structure/typing-requirement/comment-preservation verification. Compare original bytes with verified formatted bytes and identify files with differences, source errors, or verification failures. Continue checking other valid requested files; succeed only when every requested file parses, verifies, and already matches, otherwise report overall failure. This shares local/CI rules without requiring an extra runtime idempotence pass or full compilation/type checking. Exact numeric codes, diagnostic/diff presentation, discovery, and empty-selection behavior remain open; no CLI implementation or CI execution is claimed.
- [Formatter verification before writing](lite://doc/tooling-and-learning#verification-before-writing), selected 2026-10-25: generate proposed output in memory, parse it again, and compare original executable structure/source-imposed typing requirements using only approved formatting differences. Check opaque comment contents and same-code attachment separately. Preserve singleton-leading-and Bool constraints rather than erasing them during normalization. Only verified output may replace a file or editor buffer. Generated-output parse failure, mismatch, failed comment checks, or unestablished preservation discard the proposal and leave the entire affected file/buffer unchanged with a formatter-verification error. Other valid files can finish, but any verification failure gives overall failure. This adds no full-compilation/name/type-check prerequisite or singleton rewrite policy; exact normalization, attachment identity, diagnostics, and write protocols remain open. Future accept/reject conformance fixtures and idempotence checks are required; no implementation is claimed.
- [Formatter idempotence](lite://doc/tooling-and-learning#formatter-stability-and-idempotence), selected 2026-10-25: fmt(fmt(source)) == fmt(source) for successful formatting under the same formatter version and effective configuration. Require the second pass to succeed and produce byte-for-byte identical complete source. Leading separators, compact/multiline layout, wrapping, indentation, comments/attachment, separators, and final whitespace must not oscillate. Future conformance fixtures must compare successful first/second outputs; failed or skipped passes are not proof. This does not freeze output across upgrades/settings changes, require full type checking, or change malformed-file preservation. The separately selected --check mode compares source with verified output without adding an extra runtime idempotence pass. No LiteScript formatter implementation or executed conformance result is claimed.
- [Formatter handling of incomplete source](lite://doc/tooling-and-learning#incomplete-or-malformed-source), selected 2026-10-25: lexical/syntax errors leave the entire affected file unchanged and produce a focused diagnostic, such as Expected an operand after 'and'. No partial-region rewrite, deletion of unfinished operators, or invented operand is permitted. Continue formatting other valid requested files, but report overall failure when any requested file fails to parse; exact numeric codes remain open. Format-on-save applies no edits to an invalid buffer and surfaces the diagnostic without discarding unfinished work. This is per-file preservation, not all-files rollback or a requirement for full name/type checking before formatting. Parser recovery and editor protocol remain implementation work; no formatter implementation is claimed.
- [Opaque comment formatting](lite://doc/comments#selected-formatting-contract), selected 2026-10-25: preserve ordinary/raw comment contents as opaque text and keep each attached to the same nearby code, allowing indentation at its source position and surrounding line breaks to change. Do not parse/reflow bodies as code/prose or infer disabled conditions, phantom chain entries, hidden controls, or a keep-multiline directive. Count only real operands/patterns/members for chain formatting. Comment presence alone requires no specific vertical layout. Exact attachment/trivia and line-placement algorithms, singleton-leader normalization, documentation-comment syntax, and any explicit leave-region-unformatted mechanism remain separate open decisions; no formatter implementation is claimed.
- [Comment neutrality and Ali's singleton edit](lite://doc/comments#neutrality-in-code-and-parsing), confirmed 2026-10-25: well-formed ordinary/raw comment bodies are opaque lexical trivia and contribute no operators, operands, patterns, bindings, values, or separators to parsing. Commenting out the first and authenticated in a chain leaves and connected as a valid singleton Bool initializer; deleting that comment remains valid. Removing every real operand remains invalid. Preserve token separation and lexical attachment rules; comment text is not a phantom chain entry or an implicit formatting command. [Current formatter research](lite://doc/comment-formatting-research) records local Deno/Rustfmt probes and official Bun/Dart/Flutter/Prettier behavior without selecting comment-pinned layouts, singleton normalization, or directive syntax.
- [Compact/multiline chain formatting](lite://doc/leading-separators#formatter-presentation-selected), selected 2026-10-25: for two-or-more-entry Boolean/condition chains, initial/nested pattern alternatives, and plain unions, formatter output omits a leader in compact layouts and uses aligned leading separators on every multiline entry. Add/remove only the optional first token at admitted complete-chain boundaries. Choose the outer chain operator under existing grouping: a and b or c uses leading or without regrouping. A multiline surrounding body or entry content alone does not trigger this policy. Do not synthesize singleton leaders or repair type errors through removal; explicit-singleton normalization, width, and comment-aware wrapping remain open. Preserve semantics, comments, delimiters, source validity, and the existing semicolon style. This supersedes the open preservation/normalization choice for multi-entry chains; no formatter implementation is claimed.
- [Leading or on pattern alternatives](lite://doc/leading-separators#pattern-alternatives-with-one-shared-body), selected 2026-10-24: one optional or may start a complete subject-based arm-pattern list or supported nested constructor-payload/tuple-component alternative list. Payload-binding and payload-free patterns share one arm body and at most one if guard. Removing the first or preserves source-once evaluation, first-success/no-backtracking, final-name payload-or-Unit joins, and guard-once/no-retry behavior; only real alternatives contribute bindings or Unit. Require a real pattern and reject stacked/interior extra/trailing separators. Existing nested delimiters and exhaustiveness rules remain; no and/not subpatterns or new loop/lambda/recovery pattern headers are selected. This supersedes the earlier exclusion of leading or from patterns; full recursive parsing and ownership remain open.
- Explicit `Unit` should be supported as a value.
- [Tuple labels and storage](lite://doc/memory-and-performance#tuple-labels-describe-positions-without-changing-storage), clarified 2026-10-23: every component has a positional accessor; a label gives that position a semantic name with no per-value name metadata or added representation cost. Identical ordered concrete component types have the same storage size, alignment, and offsets regardless of labels. Labels still affect structural identity and compatibility, as with studentId versus teacherId roles on Int slots. The user's ...T1.T2.T3... is schematic punctuation, not a packed-layout directive. No representation constraint requires labels at the end; tuple value interleaving is selected. Exact ABI, type-changing replacement, and ownership remain separate.
- [Singleton storage layout](lite://doc/memory-and-performance#empty-and-singleton-tuple-layout), selected 2026-10-22: a singleton has exactly its component's size/alignment and stores it at offset zero, without wrapper metadata. Unit/() has zero payload bytes. Equal storage does not merge static type identities; a runtime distinction after erasure needs type information, and unions retain their existing discriminator mechanism. Calling-convention equivalence remains separate.
- [Fixed-array/homogeneous-tuple layout](lite://doc/memory-and-performance#fixed-arrays-share-homogeneous-tuple-storage), selected 2026-10-25: [T; N] has the same size, alignment, and corresponding offsets as N unnamed fixed T components, stored inline without an array header, runtime length field, tag, wrapper, indirection, or allocation. Element metadata remains part of T. [T; 0] has no element payload; fixed Unit arrays have static counts and zero element bytes. This does not identify array/tuple/scalar types, choose their ABI, permit arbitrary aliasing/reinterpretation, or promise no copy work. Runtime-sized arrays need count information; exact descriptors and ownership remain open.
- [Zero storage preserves semantic shape](lite://doc/unit#zero-storage-does-not-erase-shape), selected 2026-10-25: Unit/() alone is the empty tuple, but an ordinary Unit entry is one component. (A, (), C) differs from (A, C); only explicit ...() emits zero items. ...rest: () accepts any count of Unit elements, and ...rest: [Int; 0] any count of empty-array elements. Neither declares an absent tail. [Unit; 5] retains five positions and one possible initialized element sequence; [(), (), ()] infers [Unit; 3]. Runtime counts belong to containers and member discriminators to unions; Unit gains no per-instance information. Preserve effects, bounds, traversal counts, and required cleanup despite zero payload. Equal storage does not identify [Int; 0] with Unit.
- Unit is the zero-component tuple, with () accepted as equivalent syntax in both type and value contexts, selected 2026-10-22. The spellings denote one type/value, so they are not separate union alternatives. Unit arguments still require explicit supply or applicable declared defaults; singleton products containing Unit remain distinct.
- Since `Unit` has one inhabitant, the selected universal zero rule makes `zero(Unit) = Unit`. The user selected zero-sized physical storage on 2026-10-22; Unit alignment, calling convention, and foreign ABI lowering remain separate representation details. See [Unit](lite://doc/unit) and [universal zero initialization](lite://doc/zero-initialization).
- `:=` declares with inference; `: Type =` declares with annotation; `=` assigns.
- Inferred declaration prefixes are `mut`, `var`, or `var mut`. Annotated variable definitions likewise use prefix `mut name: T` and `var mut name: T` (Phase 12 cutover; see [mut placement](lite://doc/mut-qualifier-placement#planned-variable-definition-migration)). Typed parameters and `context(...)` contracts use `name: mut T`. Inferred `mut var` and repeated modifiers are rejected.
- Typed mutation parameters use `fn (user: mut User) { ... }`. Inferred declarations retain `mut user := expression`, and typed variable definitions use `mut user: User = expression`. This separates variable storage declaration modifiers from parameter/context access contracts without changing access or argument-passing semantics.
- After initialization, whole-binding `=` requires `var`; a first write to `= ?` is the exception. Compound updates follow their target: `var` for the binding, `mut` for held data. Field/element updates require `mut` and the target's other permissions.
- Assignments are not general expressions or chained value assignments.
- Function result annotations use `:`, not `->`.
- Uniform name bindings can hold function and type definitions.
- The [unified callable/input-pack model](lite://doc/callable-input-packs), clarified 2026-10-24, selects one function concept: `fn (a) { ... }` and `(a) { ... }` differ only by the optional keyword before a parenthesized header. Context, annotations, or selected ordinary defaults establish input shape/types; known-input nonrecursive local result inference applies to either spelling. This supersedes the earlier retirement of contextual fn and the full-function/contextual-only-lambda distinction. Headerless `fn { arguments.0 * 3 }` retains the implicit complete input tuple; `fn pack { ... }` names it. Without expected inputs, a headerless fn has Unit inputs. Both bodies end outer declaration/assignment items with optional semicolons. Unknown-input/generic inference, recursive results, captures, and full parsing remain open.
- Callable type input headers admit `fn (Int): Ret`, `fn (Int, String): Ret`, and existing labeled inputs. This signature position already denotes an input tuple, so a singleton comma is optional there; ordinary tuple grouping/singleton rules remain unchanged. Intrinsic `f.call pack` applies a tuple of supplied inputs, and bare `f.call` supplies Unit. `f.call`, `f.call Unit`, `f.call ()`, and invocation sugar `f()` supply zero inputs. `f.call(pack)` groups the existing pack, unlike `f(pack)`, which supplies one tuple-valued input. `f.call (4,)` supplies one Int while `f.call(4)` rejects a scalar pack. Both application paths retain selected routing/defaults/evaluation/permissions/cleanup. General operand precedence, reserved-member/chaining policy, implicit-name collisions, and complete grammar remain open; see [application](lite://doc/callable-input-packs#application-with-an-existing-pack).
- Optional lambda signatures are selected: `(n: Int): Int { n * 2 }` and the corresponding fn form share annotations, checking, and local result inference. An expected destination is sufficient but not necessary: `(x: Int) { x * 3 }` establishes its input and infers an Int result, while `(x: Float): Float { x * 3 }` checks explicit input/result types under ordinary numeric rules. `(x) { x * 3 }` and `fn (x) { x * 3 }` remain unresolved independently. Parsing recognizes the lambda before checking its destination; type lookup does not choose its parse. Preserve the contextual empty/prefix receiver rules and independent zero-input header rule. See [optional signatures](lite://doc/functions#optional-lambda-signatures).
- [Independent lambda result inference](lite://doc/functions#independent-lambda-result-inference) is selected for nonrecursive local lambdas with established input types: `(n: Int) { n * 2 }` yields Int, `() { 42 }` yields Int, and `() {}` yields Unit. Require annotations for ambiguous results and retain explicit recoverable-error contracts. Unknown input/generic inference, recursive results, and public-signature policy remain separate. Conditional/match joins are selected separately. Mixed local completion payloads use the selected union rule below.
- [Mixed local result types](lite://doc/functions#mixed-local-result-types) infer a normalized plain union of completion payload types for a nonrecursive local lambda with known inputs and no explicit/expected result contract. An Int return plus a String tail infers Int | String; duplicate members disappear. Explicit/expected results still constrain every payload. Preserve composite/Result boundaries and explicit escaping-error contracts. Conditional/match result joins use the separately selected branch-result rule.
- [Conditional and match result inference](lite://doc/branch-result-inference) is selected: infer normalized plain unions of normally completing branch/arm results when no expected result contract supplies the type. Explicit/expected contracts remain constraints. Preserve no-`else` noncontributing paths, declaration defaults, genuine Unit alternatives, then T/R separation with a required final else, composite/Result boundaries, and match exhaustiveness. A multi-member union declaration initializer requires an explicit else or `?` under the separately selected rule; assignment and loop no-match paths do not. This supersedes the older prohibition on forming unions from mixed branch results.
- Union storage follows the [metadata-plus-overlapping-payload model](lite://doc/union-zero#current-storage-model). All-zero storage has Kind 0 and no known active member; it is an initialized union value. Exact encoding, ABI and operations remain open.
- [Plain-union zero](lite://doc/union-zero) has no known active member, superseding the earlier listed-member-only rule. Matching and type-test behavior require separate review.
- [Unambiguous meaning](lite://doc/unambiguous-meaning) is a language-wide principle: unresolved distinct viable interpretations produce a diagnostic, not a silent choice. Explicit runtime choices and documented resolution rules remain valid.
- An omitted record field uses its declared default; if none is declared, it uses zero of its type, including for nested records. A field declared with `= {}` explicitly requests that record type's defaults. Whole-record zero bypasses all declared defaults. See [nested record defaults](lite://doc/record-initialization#nested-default-versus-zero).
- [Contextual zero in a union](lite://doc/union-initialization-policy#selected-rejection-and-explicit-member-choice) is an inference error when zeroed union and active numeric zero are distinct viable results. A nonnumeric record union has the zeroed union result if no other candidate is viable. Explicit disambiguation syntax remains open.
- [Bare typed declarations](lite://doc/union-initialization-policy#bare-local-declarations) create zero-initialized slots for every type. Multi-member union zero has Kind 0 and no known active member. Placement and operation details remain open.
- Conditional union fallback is selected: require an explicit else or `?` for a declaration initializer whose resolved T is a normalized multi-member plain union and selection can normally finish without a contributor. Exhaustive chains construct their chosen result without an initial undirected zero(T); then requires a final else and receives valid T before producing R. Keep declaration-default and branch-union inference. A wider destination alone is not the criterion. Assignment and loop no-match paths perform no write/contribution and need no union member; loop/argument/callable/aggregate zero sites remain separate.
- Callable capture/context design and environment context such as allocators are postponed at the user's request. Earlier explicit-capture directions are retained as pinned ideas rather than current language feature commitments. Existing lambda syntax and optional annotations remain in scope. See [deferred contexts](lite://doc/deferred-contexts).
- For contextual lambda headers, `()` retains the entire expected callable signature while binding none of its inputs locally. Thus `x = () { "replacement" }` can satisfy `x: fn (a: Int): String` without introducing `a` into the body. `(a)` binds the input locally; `(_)` uses the ordinary readable underscore binding with permitted nonuse. Normal input evaluation, permissions, and cleanup apply. This settles empty-header meaning within the lambda direction, not general standalone inference or complete lambda parsing; see [lambda headers](lite://doc/functions#named-underscore-and-empty-headers).
- Lambda headers may bind a positional prefix of expected inputs and omit trailing names. Under an expected `fn (left: Int, right: Int): Int`, `(left) { left * 2 }` retains both inputs and binds only the first; `(_, right)` binds the second position explicitly. Local names do not match signature names, and more header positions than expected inputs are rejected. Preserve ordinary evaluation, permissions, passing, and cleanup for every input. Destination input-label adaptation is now selected for otherwise compatible stored callables; other callable compatibility remains separate. See [partial lambda headers](lite://doc/functions#partially-named-input-headers).
- Without an expected callable type, an empty lambda header declares zero inputs: `constant := (): Int { 42 }` has `fn (): Int`. With an expected callable, retain its inputs and bind none locally. This selects independent empty-header arity; local result inference is selected separately, and compatibility/conversion of already-created callables remains open. See [independent empty headers](lite://doc/functions#empty-headers-without-an-expected-callable).
- Explicit function types use the signature without a body, as in `fn (a: Int): Int!`, whose callable result is `Int ! Error`. Function literals are ordinary value expressions usable in initializers and assignments. `var myfn: fn (a: Int): Int!;` immediately creates a zero callable; `myfn = fn (a: Int): Int! { a + 1 }` replaces it through ordinary `var` binding assignment. Broader callable compatibility, parameter-name identity, captures, ownership, and complete recursive type grammar remain open. See [function types and reassignment](lite://doc/functions#function-types-literals-and-reassignment).
- Field aggregates use record, as in `Student := record { name: String; grade: Int; }`, replacing the earlier type-body record sketch. Declared field types use colon; construction supplies predefined fields as field = expression. Named patterns use inferred braces and destinationPattern = sourceField; the previous reverse direction is superseded. field == expected compares without binding, while field: Type type-tests and binds that same-named field. Type-only testing is : Type = sourceField. Construction may name its type explicitly or omit it when a unique expected record type is known, including annotated bindings and nested record fields. Distinct identity per declaration is selected. Complete inference/brace disambiguation, generic instantiation, visibility, and memory remain open; see [records](lite://doc/records) and [aggregate clauses](lite://doc/aggregate-patterns#named-field-clauses).
- Empty contextual record initialization is selected: profile: Profile = {} constructs a record and applies its declared-default policy. Empty executable bodies, including fn () {} and _ {} match arms, still produce Unit. Expected record result types must not silently reinterpret body braces as data. The grammar must express initializer and body roles explicitly; see [initialization modes](lite://doc/record-initialization#2-two-initialization-modes).
- A simple typed declaration `value: Type;` initializes all-zero storage and bypasses field defaults. Contextual literal `0` also permits all-zero initialization when there is one distinct result; an explicit zero-value expression is under design. `= ?` remains separate uninitialized storage. See [zero initialization](lite://doc/zero-initialization).
- Literal `0` can mean contextual zero initialization or a compatible numeric value. Distinct viable results cause an inference error; inferred literal defaults and numeric compatibility remain separate. The `= {}` form applies declared defaults.
- A zero-initialized `T ! E` contains `.ok(zero(T))`; `attempt: Int ! ReadError;` therefore starts as `.ok(0)`. Recursive zeroing preserves nested Result layers. Declaration defaults and loop value contexts use the same mapping when their type is fallible; a no-`else` conditional is noncontributing, not a zero result. Representation and ABI remain open; see [Result zero](lite://doc/zero-initialization#result-and-error-boundaries).
- A zero-initialized function performs no user-body work and returns zero of its declared result type, including `.ok(zero(T))` for a `T ! E` result. Callee and argument evaluation retain their ordinary order and effects; required argument ownership/cleanup still applies. The zero callable does not update data through `mut` or `var` grants. Callable type grammar, complete ownership/cleanup timing, representation, and ABI remain open; see [zero-initialized functions](lite://doc/zero-initialization#zero-initialized-functions).
- Ordinary user implementation argument omission requires public permission and an applicable explicitly declared default. The selected zero implementation needs no actual default definition or execution for publicly omittable ordinary inputs. This supersedes automatic zero argument defaults, including Int and Unit. Supplied arguments take precedence. Unused/unnamed inputs and zero callables retain their input contracts. Default timing is selected separately; complete grammar and permission-aware typing/dependencies, general lexical lookup/captures, complete omission-marker integration, complete recursive named-call grammar, and caller-access permission integration remain open; core named-call routing and validation are selected separately; see [argument defaults](lite://doc/union-parameter-defaults) and [functions](lite://doc/functions#omitted-value-arguments).
- The four-form direction is selected: value: Type; means implicit zero, = 0 means explicit zero, = {} means declared defaults, and = ? explicitly requests uninitialized storage. The final form is a special construction/storage marker for simple typed value declarations, not a usable unknown value. Full initialization-state, first-write, eligible-layout, and allocation/cleanup contracts remain open. Reserve(), {?}, ?=, and ?Type are unselected alternative spellings, not synonyms. See [reserved storage](lite://doc/reserved-storage).
- Whole-value first initialization of an explicitly reserved binding uses = without var, once per execution path. Multiple source sites in mutually exclusive branches are allowed; every path reaching ordinary value use must have initialized the binding. Missing branches are compile errors, not implicit zero/default construction. Later whole-binding replacement requires var. The first successful write installs the valid value; before it, both fixed and var reserved storage reject ordinary reads. After it, fixed storage is readable without replacement permission, while var storage remains readable/writable. The same state checks apply alongside union read-flow rules without adding Unit or an unknown member. Partial/callee construction and cleanup remain open. See [first initialization](lite://doc/first-initialization#writable-before-initialization-readable-afterward).
- Large arrays/buffers are the main motivation for explicit uninitialized reservation. Storage exists; payload bytes are unspecified, not null/missing storage or readable random values. Avoid a mandatory preliminary zero pass before bulk filling. Element-initialization syntax, coverage/prefix tracking, allocation policy, and partial cleanup remain open; see [reserved arrays](lite://doc/reserved-storage#main-use-case-large-arrays-and-buffers).
- Initialization requirements describe source semantics, not mandatory physical stores. In var x: User; x = make_user();, the optimizer may omit unobservable zero stores and use untouched destination storage internally while preserving all defined observations and required cleanup, including exits before replacement. Every type has a valid all-zero representation regardless of optimization; this does not expose a source-level uninitialized value. See [semantic initialization versus physical writes](lite://doc/memory-and-performance#semantic-initialization-versus-physical-writes).
- Each record type declaration creates a distinct type, including unnamed inline declarations, even when field shapes are identical. Convert through explicit destination reconstruction, subject to visibility and ownership. Contextual construction and headless deconstruction do not introduce implicit structural assignment. Reuse one shared record type declaration when different fields need the same type; see [record type identity](lite://doc/record-type-identity).
- Selected 2026-11-21. `Name := alias Target` adds another name for a type or existing symbol. `Name := distinct TypeExpression` introduces a fresh type identity. The compiler now uses `:= alias` / `:= distinct` for type declarations and rejects legacy `:= type`. See [aliases and distinct type declarations](lite://doc/type-aliases).
- Plain unions ignore member order, flatten nested plain unions, and remove duplicate resolved type identities, including transparent aliases. A | (B | A) is the same type as A | B. Distinct record declarations and enum cases retain identity; Option/Result and whole product alternatives are not flattened or redistributed. Match-arm order remains source order. See [union normalization](lite://doc/union-normalization).
- An existing value of a listed member type is admitted to a plain union automatically, without a cast or explicit case wrapper. Using an arbitrary union value as a particular member requires checked narrowing. Resolve aliases/normalization before exact membership; do not infer numeric conversions, equal-shaped record conversion, or interface implementation. See [union membership](lite://doc/union-membership).
- A plain union widens automatically to another when every normalized source alternative is an exact destination member. Preserve the active member's identity; no numeric conversion, record reconstruction, interface conversion, or recursive container/Result conversion follows. Reverse assignment needs checked narrowing when the source permits uncovered alternatives. Ownership, permissions, and layout remain separate; see [union widening](lite://doc/union-widening).
- The [reference comparison](lite://doc/union-membership-comparison) distinguishes direct unions (Scala/TypeScript), discriminated sums (Odin/V), explicit named cases (Rust/Zig/Swift), common-root sealed hierarchies (Kotlin/Dart), C++ variant construction, and Python/Lua dynamic behavior. It supports the chosen admission ergonomics without importing their nullable defaults, casts, hierarchy obligations, or representation policies.
- Early returns are encouraged.
- Common field reads through a plain union require a readable field on every possible alternative. The result is the normalized union of field types, including duplicate removal and order independence. Missing or inaccessible fields reject the projection; they are not bottom-type members to discard during normalization. Record identity stays nominal. Methods and full flow/ownership rules remain separate; see [union field reads](lite://doc/union-field-reads).
- Field writes through a plain union must be accepted by every possible target field, with mut and writable access. For P.field: C | D and Q.field: C | E, reading through P | Q produces C | D | E but only C can be written without narrowing. A standalone variable declared C | D | E can accept any member; the projected read type does not replace each parent's storage contract. See [union field writes](lite://doc/union-field-writes). Explicitly presentable access contracts are investigated in union values and access; their public notation and first-class status remain proposals.
- Ordinary `Result` success is implicit when an appropriate contract is expected; errors are explicit.
- A var-qualified function parameter provides temporary access to the caller's location. Assignment through it replaces the supplied caller variable or field. The explicit call grant replace(var value) requires an already writable location; a whole binding must be var. Var alone grants no held-data mutation. This selects neither public pointers/general reference values nor a complete borrowing model. Ordinary read-only value transfers use the general copy default with no implicit references; type-specific eligibility, general aliasing, and full access compatibility remain deferred; see [var parameters](lite://doc/slot-parameters).
- Type-side var is the canonical replacement qualifier, superseding slot in signatures, explicit call grants, and access summaries. Fn(param: var T) receives writable caller storage; local-only fn (var param: T) headers are omitted. Use var param := param in the body for local working state. The shorthand fn (param: var) requires an inferable value type; general parameter inference remains open. See [var access](lite://doc/var-access-qualifier).
- A mut-qualified parameter requires an explicit mut argument grant, as in rename(mut userVar). The caller must already possess mutable access, and writes affect that supplied data rather than a silent detached copy. Ordinary read-only inputs grant neither writable caller-data access nor caller replacement. See [caller grants](lite://doc/caller-mutation-grants).
- Local-only var parameter headers are retired: use local declarations and sequential shadowing inside a normal parameter's body. Var count := count preserves the input as the working value; var count := 5 initializes that working value to 5.
- Within an access contract, var marks accepted replacement alternatives: A | var B | C reads A/B/C and accepts B on a permitted write. It supersedes mut for this marker; declaration var/mut keep their separate meanings. Grouped scope distributes within one contract: var (A | B) is equivalent to var A | var B. A var binding of A | B has that whole-binding replacement summary, independently of mut. Prefix scope preserves the full denotation of a transparent alias operand. Full access declaration grammar, contract boundaries, and first-class access types remain open. See [var access qualifier](lite://doc/slot-access-qualifier).
- Fallible type notation is `T ! E`; `T!` means exactly `T ! Error`, declaring the general recoverable error contract. A plain `T` declares no recoverable failure. Refined error types remain available; `!T` is not an alternate spelling. Type and expression contexts distinguish a fallible type from postfix propagation without whitespace semantics.
- In type declarations, union `|` binds more tightly than binary fallible type `!`: `A|B|C!D|E|F` is valid and means `(A | B | C) ! (D | E | F)`. Official reference documentation prefers the explicitly grouped form for union operands on either side; this is a style preference, not a restriction on users' code. Precedence with other constructors and associativity of repeated `!` remain open. See [type grouping](lite://doc/fallible-types-and-error-composition#grouping).
- Multiline strings and adjacent literal joining are desired.

### Operators

- Use `and`, `or`, and `not`.
- Use `==` for equality and `=!=` for its Boolean complement; prefix not remains available and negates an entire comparison chain.
- Comparison binds more tightly than `not`, followed by `and` and `or`.
- All ten operators ==, =!=, >, >!, <, <!, >=, >!=, <=, and <!= form comparison chains at exactly one shared precedence level, checking adjacent operands with strict Bool results. Negative forms complement their corresponding positive comparison for one adjacent pair.
- Chain operands evaluate at most once from left to right; a false comparison skips later operands and comparisons. All pairs must type-check.
- Mixed comparisons and changes in direction use the same adjacent-pair rule; `not` applies to the complete chain unless parentheses specify another grouping.
- Ordinary operator operands evaluate left to right after grouping. Calls evaluate the callee first, then supplied argument expressions in source order, then invoke the callable. Short-circuiting skips unneeded expressions.
- Assignment selects its target once before the right-hand side; compound updates read its current value before their right operand, then compute and write the result. Alias and lifetime rules still need formalization.
- `?=` and `!=` have no selected meaning in the current design.
- [Negated comparisons](lite://doc/negated-comparison-operators) are selected, 2026-10-23: =!= negates ==, >! negates >, >!= negates >=, <! negates <, and <!= negates <=. Each underlying comparison executes once if reached; complement its normal Bool result while preserving effects/failures. All ten share exactly one comparison precedence and the existing adjacent-pair chain rules. Recognize longer comparison tokens before their prefixes in expression context; trailing = is part of the comparison, not an update. Preserve the selected attached T! type boundary: x: Box<Int>! = load(), x: Box<Int>!= load(), and x: Box<Int>!=load() are equivalent, while x: Box<Int> != load() is invalid shorthand. Angle-bracket generic source syntax remains unselected, but any adoption must preserve the conditional type-context split. Unicode operators and infix not phrases are not selected. All ten nonbinding comparison-pattern prefixes are also selected, with ordinary meanings and runtime RHS evaluation once when reached. Full generic grammar, complete pattern operands, custom comparison/Float contracts, and executable verification remain separate.
- Supported `op=` updates use defined underlying operations and evaluate the target once.
- [Contextual division](lite://doc/division#floating-calculation-and-integer-storage), clarified 2026-10-25: floating operands supply floating arithmetic, including nonintegral literals and established values. Int storage accepts the quotient using / truncation toward zero or :/ floor: 7.5 / 2 stores 3, -7.5 / 2 stores -3, -7.5 :/ 2 stores -4, and 2 / 0.5 stores 4. Never truncate operands before division. Float/Float64 destinations retain fractional /, including 2 / 7; integer-only division without floating evidence/expectation retains its integer default.
- The earlier operand-only / rule is superseded, and result-directed wording is clarified: Int storage does not force integer arithmetic when a floating operand is present. This division rule does not select a general Float-to-Int assignment cast, mixed floating-width precision, out-of-range/non-finite storage behavior, or complete expected-type propagation through unresolved subexpressions/calls/returns. The user separately selected preservation of floating intermediates until the complete admitted expression reaches Int storage: (7.5 / 2) * 2.0 stores 7; half: Int = 7.5 / 2 stores 3 before half * 2 produces 6. Parentheses only group. Explicit rounding operations retain their own boundaries; see [the selected rule](lite://doc/division#floating-intermediates-and-storage-boundaries). Ordinary integer-only division still needs no floating intermediate or mandatory named helper.
- [Arithmetic family / :/ % :%](lite://doc/division#integer-remainder-and-modulo-selected), selected 2026-10-25: / with an Int quotient and % are the truncating integer pair; :/ and :% are the floor pair. A nonzero remainder follows the dividend, while a nonzero modulo follows the divisor. The integer identities are a == b * (a / b) + (a % b) and a == b * (a :/ b) + (a :% b). Updates are /=, :/=, %=, and :%=; the operators share multiplicative precedence/left association. The earlier always-fractional / and // / %% floor spellings are superseded. Ordinary methods are requested in addition, including plus, div, and floorDiv, with working rem/mod names. Exact signatures/dispatch, mixed operands, conversions, and faults remain open. The user retains compact/spaced equivalence, with unambiguous colon-prefixed operator scanning; no mandatory-space rule or // comment rule is selected. See [the selected family](lite://doc/arithmetic-methods-and-division-revision).
- Retiring `//` arithmetic does not select line comments. Once an operator boundary is established, recognize the longer updates `/=`, `:/=`, `%=`, and `:%=` before their shorter prefixes; colon-prefixed updates use longest-match scanning.

### Conditional and loop direction

- One `if` form works for actions and values; branch braces establish ownership.
- One `loop` keyword handles Boolean, iterable, and unconditional sources.
- The loop header shape is source-capability-neutral: `loop source as item { ... }` keeps the same item binding, body, `then`, and `.item`/`.value` rules across sources. `.index` is a positional capability, available for arrays/lists/slices and explicit reverse positional views, not for a unique set or other nonpositional iterable. A set traversal does not synthesize an index or stable positional order; requiring a position needs an explicitly ordered source or an external counter. Reverse traversal is an explicit source/provider capability, not a silent loop mode. See [continuity examples](lite://doc/continuity-and-analogy#similar-input-different-capabilities).
- Remove post-condition loop syntax; use inner conditions and explicit exits.
- Loop headers allow one optional item identifier introduced by as; colon and header patterns are retired. Count/value receiver lists, receiver-slot shadowing, and header tuple patterns are retired. The item name denotes the same current element as .item; destructuring and refutable selection belong inside the body. See item naming.
- Loop metadata supplies .item, .count, and .value for every source. `.index` is additionally available only for positional sources such as arrays, lists, and slices; a unique set or other nonpositional iterable exposes `.item` but not `.index`. Index is zero-based traversal position, independent of original source keys/positions and reversal/step. Count counts entered iterations. Item and positional index are readable during active iterations and as last-visited metadata in then if an iteration occurred, not in source/condition evaluation. After zero entries, then exposes a typed zero `.item` and, for positional sources, `.index == 0`, with .count == 0 distinguishing them from an actual first entry. Count/value are available before the first condition, in the body, and in then. Retain last-item state for completion only when observable use requires it.
- Loop .value replaces .acc and automatic Option accumulators. It has a static body-result type and is zero-initialized before iteration; tail completion, continue value, or break value commits; plain continue and bare break preserve. No value_or helper or previous receiver is required. See [loop value](lite://doc/loop-completion#accumulated-loop-value).
- Do not inject implicit ordinary names such as `it` or `acc`.
- Direction and stepping should be source/range capabilities rather than more loop keywords.
- Plain continue preserves .value and advances; continue value commits early and advances. `continue @tag [value]` applies the same rule to an explicitly named enclosing loop: it commits to that loop before advancing when a value is supplied, and preserves `.value` without one. Bare break preserves .value and runs then. Break value commits its T operand, stops the nearest loop, and runs then. `break @tag [value]` applies the same loop exit to an explicitly named enclosing loop; without a payload it preserves `.value`, and with one it commits T. Untagged break still targets the nearest loop even if it has a tag. A tagged return supplies T to its named target and runs that target's then if present; constructs exited on the way skip their own then blocks. Target support is sparse: break/continue target loops; tagged return targets loops, ifs, or general result blocks; plain return targets the nearest function/closure. Functions and closures are not current tagged-return targets; function tags, nested-function/lambda boundary crossing, and any visibility or metadata role remain deferred. Unsupported operation–target pairs are invalid.
- Exit target and payload boundaries, selected 2026-10-25: after `return`, `break`, or `continue`, an optional target is exactly one `@` identifier, and the payload begins at the next token. A target followed directly by `.` is rejected as ambiguous; `@scan.value` is not a target-plus-payload spelling. Write `@scan (.value)` for a targeted current-context metadata payload, or `(@scan.value)` for an untagged payload. A context-reference payload may be repeated explicitly after the target, as in `return @outer @inner.value`, which is unambiguous. Whitespace and comments never choose the reading. An untagged `continue .value` remains valid.
- Loop completion uses receiverless then { ... }. Its current context is the owning loop, tagged or untagged: .count and .value are available directly. The tail expression supplies the completion result, including Unit; the earlier completion-receiver and action-preservation distinction is superseded. Nested contexts retain no outward field search.
- Without then, normal completion returns final .value; with then it returns that block's tail expression, and then {} returns Unit.
- Loop type inference uses body constraints and destination-side expected types. A Long destination can constrain .value, including a body consisting only of .value. With then, expected final type R constrains body type T only through actual type relationships. Numeric promotion/casts remain the arithmetic contract; see [loop inference](lite://doc/loop-completion#loop-result-inference).
- Concise optional search loops should not require redundant `None` bodies or `else { None }`.

### Tags

- A tag is an explicit typed construct context, not a global loop object.
- Put it before the construct: `@name loop ...`, `@name if ...`, or `@name { ... }`.
- Construct kind determines metadata and permitted operations.
- Tags follow lexical shadowing; an inner tag may reuse a name.
- Loop `.field` shorthand refers only to its current loop context, with no outward fallback; within a conditional, use an explicit loop tag. Conditional `.value` requires `@tag.value` and is available only inside the conditional's attached `then`; ambiguous leading-dot metadata reads are rejected.
- `@name.field` explicitly selects a named context.
- A loop's tag remains accessible in its attached completion block. Final count and typed value are readable there; other metadata must be valid for that phase. This scope does not keep iteration-local items/references alive automatically. See [completion tag access](lite://doc/unified-loop-completion#access-through-the-owning-loop-tag).
- `return @tag [value]` exits a named construct; its payload supplies the target's pre-then T, and the target's `then` runs to produce R if present. Constructs exited on the way skip their `then` blocks. Without a target `then`, T is the target result; an omitted payload is `Unit`.

## Working proposals requiring confirmation or formalization

- [LP-0005 r7](lite://doc/proposals/LP-0005-handler-execution-and-exits), draft 2026-10-26, retains the expensive-fallback counterexample and earlier bracket-capture candidate as history. LP-0006/LP-0007 now select whole-match consumption, ellipsis collector binding, once-per-clause execution, and stable occurrence order. This draft continues review of untyped broad receiver binding, optional domain-owned counts/details, retention/transport, and nonlocal exits with an unmatched remainder. LP-0009 separately selects Failure as the all-failures selector. No automatic payload merging/deduplication or exit-suppression rule is selected.



- Tuple type components now have three selected forms: name: Type, bare name with an inferred type, and :Type without a name. In type context, (l, r) supplies labels and infers types from the static initializer/expected contract. Unnamed types require (:Int, :Int); bare (Int, Int) is no longer that type spelling. Ordinary dangling name: forms such as (l:, r:) remain removed: their written colon requires a following type. The later declared-rest exception (...rest:) is selected separately below. Parenthesized values and patterns keep their existing meanings; nested tuple components now choose a variable binding or nested pattern, without a combined whole-value-plus-pattern binding; complete recursive parsing remains open. See [component grammar](lite://doc/named-input-routing#selected-tuple-type-component-grammar).

- The [current scalar boundary](lite://doc/tuple-entries-and-access#current-scalar-boundary-and-deferred-equivalence), reaffirmed 2026-10-22, keeps grouped T scalar and a one-component tuple distinct. Treating the scalar as a tuple, merging their identities, or automatically using the singleton as its component is deferred for future discussion. Equal storage layout remains selected, without implicit scalar .0, wrapping, or unwrapping.
- [Empty tuple pattern](lite://doc/tuple-entries-and-access#empty-tuple-pattern-selected), selected 2026-10-22: () matches only Unit and introduces no bindings. Ordinary declarations require an irrefutable Unit source; supported conditional/match contexts retain their mismatch behavior. Evaluate the source once, preserving effects, failures, and ordinary cleanup. A singleton containing Unit does not match. This does not change call/lambda headers or select rest semantics.
- [Singleton binding patterns](lite://doc/tuple-entries-and-access#singleton-binding-patterns-selected), selected 2026-10-22: (pattern) groups and preserves the entire source; (pattern,) extracts one positional tuple component; (local = label) extracts the named component. Thus (local) := one binds the whole singleton tuple rather than extracting it. Named extraction permits an optional trailing comma. Source evaluation occurs once; expected types do not select the parse. The empty tuple pattern () is now selected; complete recursive parser integration remains separate. The follow-up [reference comparison](lite://doc/tuple-entries-and-access#follow-up-proposals-and-scalar-versus-tuple-examples) retains the earlier singleton type alternatives as history and the missing-value (label=) proposal for review.

- The requested [empty/singleton cross-context review](lite://doc/tuple-entries-and-access#empty-and-singleton-review-across-contexts), 2026-10-22, retains evaluated alternatives; the user subsequently selected Unit/empty identity and () as equivalent value/type syntax. It separates zero-component identity from spelling, compares singleton type alternatives and the now-selected pattern boundary, and checks call arity, arrow-free lambdas, nominal empty records, zero-sized shape preservation, union/Option/Result identity, reserved initialization state, spread/rest evaluation, and formatting. Primary-source comparisons cover the twelve established references plus C#. The singleton type boundary is now selected: (T) groups, (:T,) is unnamed, (label: T) is named with an optional trailing comma, and (label,) infers the named component type. Reject (:T), and require static evidence for inferred types. See the [selected type boundary](lite://doc/tuple-entries-and-access#2-singleton-type-boundary-selected).

- [Tuple entries and access](lite://doc/tuple-entries-and-access) select (= cake, = tea) as shorthand for (cake = cake, tea = tea); bare (cake, tea) remains unnamed without an expected named destination. Both named and unnamed tuples expose fixed zero-based .0/.1 access in stored order, with compile-time rejection of invalid positions. Expected named destinations retain positional initialization. Runtime variable tuple indexing is rejected, including for homogeneous tuples; identifier dot access means the literal field name, never index-variable substitution. Mixed standalone inference with an unnamed prefix and named suffix is selected: (42, = tea) infers (:Int, tea: String) when tea is String. The corresponding mixed type components are selected, with no invented names for positional entries. Singleton value construction is selected: (value) groups, (value,) constructs an unnamed singleton, and (= value) or (label = expression) constructs a named singleton with an optional trailing comma. Complete numeric-suffix scanning, complete recursive type/pattern integration, computed compile-time position syntax, numeric access writes, and other intact stored shape/type conversions remain open; label-only named/unnamed destination admission is now selected. Tuple pattern shorthand is selected separately: = identifier expands to identifier = identifier. Same-name call shorthand is now selected separately; record shorthand remains separate.

- [Same-name tuple pattern shorthand](lite://doc/named-input-routing#same-name-tuple-pattern-shorthand-selected), selected 2026-10-23: (=fruit, =tea, =cake) := meal is equivalent to explicit fruit = fruit, tea = tea, cake = cake selectors in that order. Shorthand accepts one identifier and selects a source field rather than an outer lexical value; it also works with one final rest or as a named singleton. Evaluate the source once. Reject unknown/duplicate source selectors after expansion and require complete coverage without rest. Reject ambiguous mappings rather than guessing from types, lookup, capitalization, or whitespace. Existing ordered destination shadowing remains valid. Mixed positional/named tuple patterns are now selected: entries process left to right, positional entries take the next unselected source position, and named entries select their field. Reject duplicate source selection, unknown labels, and positional exhaustion; keep one final rest or require complete coverage. See [mixed tuple patterns](lite://doc/tuple-spread-and-rest#mixed-positional-and-named-tuple-patterns-selected).

- [Call input tuple shape](lite://doc/named-input-routing#call-input-shape-shorthand-and-spread-selected), selected 2026-10-23: parameter declarations define a fixed typed input shape with named and positional slots. Explicit ...tuple call spread routes labeled components by name and unnamed components to the next unfilled declared slot; =name shorthand expands to name = name. Positional/named inputs may interleave. Explicit argument labels must be unique within a call, including =name shorthand. Spread collisions may replace earlier supplied values in the same slot, and a unique named entry may replace an earlier positional contribution; each final input must fit its declared type/access, while every supplied expression must be valid and still evaluates once in written order. Unknown/ambiguous labels, excess positional inputs, and missing required inputs fail statically. Remaining inputs require declared defaults. op(tuple) remains one tuple-valued argument. No intermediate tuple allocation, runtime name dictionary, ABI change, implicit Option/Result unwrap, or mut/var grant follows. Superseded-value cleanup/ownership, callable remaining callable compatibility beyond destination label adaptation, collection spread, and full recursive parsing remain separate. Earlier prefix/suffix ordering and blanket duplicate-supplied-slot rejection are superseded; explicit argument labels must remain unique; duplicate labels in the signature remain invalid for named routing.

- [Named calls](lite://doc/named-arguments-and-tuples#selected-basic-call-forms) have selected positional, name = value, and positional-prefix-plus-named forms: op(1,2,3), op(a=1,b=2,c=3), op(1,2,c=3). All omitted arguments still require applicable explicitly declared defaults. The user also selected source-order evaluation, fresh named initializer reordering into a known destination, and preserved stored positions with explicit destination label adaptation and reconstruction for actual value reordering. Calls now permit interleaving: positional inputs fill the next unfilled declared slot, named inputs select their declared slot and may replace an earlier supplied value, subject to explicit-label uniqueness, =name expands to name = name, and explicit tuple spread preserves labels for routing. Reject unknown/ambiguous labels, excess positions, missing required inputs, and incompatible types/access. Every supplied expression evaluates in written order even if later replaced. Fresh construction under a known tuple destination now uses call-style routing: unique explicit labels, next-unfilled positional slots, permitted named replacement, final-slot type/access checks, complete coverage, and no implicit tuple component defaults. The earlier four contextual two-field forms and destination = sourceField tuple patterns remain selected, with complete coverage when rest is absent and no unknown/duplicate source selectors. Named selectors with one final ...rest now capture every unselected component in source order with labels and types intact. Typed tuple destructuring supplies a tuple type after the colon, as in (left, right): (l: Int, r: Int) = expr; := infers that contract. Different stored tuple labels permit conversion at an explicitly typed receiving declaration when positions/types/access agree; ordinary assignments/arguments/returns check labels. Actual value reordering still needs reconstruction. Positional destructuring remains valid. Tuple identity is structural: identical ordered component labels and resolved types describe the same tuple type wherever written; separately declared records remain nominal. Callable public-name compatibility, complete recursive grammar, other shape/type conversions, and superseded-value cleanup remain open; lambda header bindings retain their selected positional meaning. See the [concrete case catalogue](lite://doc/named-input-routing) for selected diagnostic/destructuring rules and remaining conversion proposals.

- **Failure transfer remains partly open:** tagged return completion is selected: payload T reaches the named target's then, while inner constructs exited on the way skip their then. Propagated errors and unhandled panics provide no conditional T. During language-managed typed-panic propagation, applicable exited-scope `finally` blocks run inner-to-outer before an outer matching handler. Returned-error propagation runs the same applicable construct-level cleanup before the error leaves the enclosing function or closure; body-wide cleanup remains deferred. Cleanup-failure precedence is selected under [completion hooks](#2-completion-hooks-and-abrupt-exits). See [tagged return](lite://doc/control-flow#tagged-return-and-completion).

- [Last-item/index completion access](lite://doc/loop-completion#last-entered-item) has selected use-based retention: .item and, for positional sources, .index describe the last entered body in then, including skipped/broken entries. After zero entries, then exposes a typed zero `.item` and, for positional sources, `.index == 0`, with count 0; an unobserved item needs no retention. Reading only count/index (where available)/value or declaring a tag does not retain every field. Generic ownership/borrowing and lowering remain shared implementation contracts.

- [Unified loop completion](lite://doc/unified-loop-completion) uses the selected single receiverless `then` block. Entered count and typed zero-initialized value come from the owning loop context, with no done/result binding or dummy receiver. Full typing, additional metadata, nonzero initialization, and optional-search inference remain open. Full cleanup on escaping returns/errors/panics stays deferred; tagged returns run only the named target's `then`, as recorded in [control flow](lite://doc/control-flow#tagged-return-and-completion).

- **Deferred by the user:** body-wide special sections will be reviewed together with future defer and scoped resource management, including TypeScript using/await using as comparison material. The [body-section examples](lite://doc/body-recovery#concrete-body-section-proposal) are retained as candidates, including the unselected semicolon delimiter. Syntax, activation scope, body-wide finally placement, initialization, values, and whether the selected construct-level cleanup-failure precedence extends to body-wide/deferred cleanup await the [joint review](lite://doc/deferred-cleanup-and-resources); explicit inner Result handling and ! targets are unchanged. This is separate from the selected construct-level order: `then` completes before `finally` cleanup.

- The loop recovery example is historical where it attaches recovery outside a grouped loop. Body-local ownership supersedes that workaround; normal accumulator/completion rules remain, while internal iteration/run recovery scope and cleanup require review.

- The [finally review](lite://doc/finally) responds to the missing cleanup in the full example, adding operation, entered branch-region, and whole-conditional cleanup hooks. Its external construct-handler placement is superseded. Cleanup-only `finally` has no pending-outcome receiver and does not recover failures. When a loop or conditional has both `then` and `finally`, `then` completes first, then cleanup runs; normal cleanup preserves the pending result or exit. A matching typed-panic handler recovers before its own scope's `finally`; during propagation toward an outer matching handler, exited inner scopes run `finally` inner-to-outer first. Cleanup failure preserves a pending work failure as primary and retains cleanup failures as secondary; otherwise cleanup failure becomes primary and cancels normal completion. No-handler policy, hard abort, aggregate handling, and exact attachment scope/grammar remain open.

- The external conditional recovery investigation is superseded by the user's [body-local ownership rule](lite://doc/body-recovery). Operation-local recovery remains valid; internal whole-body handler syntax, entry scope, and body-wide finally placement are not finalized.

- The [recovery receiver review](lite://doc/recovery-receiver-types) recommends direct E | Panic for combined error/fault handlers rather than a mandatory wrapper. Typed receiver filters are selected: they handle only matching failures, leave unmatched panics to implicit propagation, and leave unmatched returned errors as explicit obligations. The broad receiver representation, carrier/category types, origin metadata, exact type relationships, and filter coverage diagnostics remain open; existing E-only examples describe Result-only handling.

- [Shared expression recovery](lite://doc/expression-recovery) uses one selected else surface for returned errors and typed panics, without extra pop_front_or helpers or implicit conversion of every call to Result. The later 2026-10-26 selections use an operation-specific bare target and an explicit block for broad recovery; the [outcome comparison](lite://doc/recovery-boundaries) records both current traces and the historical unbraced broad-call alternative. Mixed-channel receiver typing, assignment attachment, cleanup, ABI, and runtime costs remain open; postfix ! and declared recoverable error coverage are unchanged.

- The [end-operation review](lite://doc/sequence-end-operations) responds to requested insertion/removal at both ends. It proposes push_front/push_back/pop_front/pop_back and structural capabilities separate from mut [T] element replacement. After the user's consistency objection, its default Option-pop recommendation is withdrawn: the user accepts direct ordinary removal/indexing with typed faults and attached else recovery. Operation-specific versus explicit whole-block scope is selected; operation attribution and mechanics remain open, with optional removal distinguished. Fixed arrays/slices need not grow; concrete Lists can expose more operations. Names, empty/failure channels, efficiency refinements, ownership, and invalidation remain open.

- The [indexed-sequence contract](lite://doc/indexed-sequence-contract) now has accepted direction: [T] guarantees finite cheap count, zero-based constant-time positional reads, and traversal in positional order, preserving duplicates without promising contiguity, ownership, growth, sorting, or uniqueness. Mut [T] additionally needs a real writable positional implementation and caller grant. General keyed lookup is separate. [T; count] extent versus inline storage, [T;] meaning, representations, complexity laws, and exact grammar remain open. User clarification, 2026-10-22: the promise/API itself has no single storage layout; that is provider-dependent, not size zero. An empty literal and a runtime-erased provider value are separate representation decisions. See [contract versus layout](lite://doc/indexed-sequence-contract#contract-versus-storage-layout).
- The [signature-ergonomics review](lite://doc/collection-signature-ergonomics) compares complete minimal shorthand, partial element/shape annotations, and convenient strong defaults with API guidance. After the user's source-visibility objection, partial complete-looking library annotations are no longer recommended. Current evaluation favors complete visible contracts, accepted short indexed-sequence notation plus a distinct traversal-only contract; full generic/protocol grammar remains deferred. The [fault-policy review](lite://doc/checked-fault-policy) compares typed fallible bounds with asserting operations and preserves arithmetic alternatives as history. The sequence decision selects direct operations and attached else recovery; arithmetic uses typed panics with target-level typed filters, while mixed-channel receiver typing, transfer, and cleanup remain open.
- [Collection operation contracts](lite://doc/collection-operation-contracts) connect loop/index sugar to static explicit implementations, with missing capability as a compilation error and supported-operation failures following declared Result contracts. The [function-signature review](lite://doc/collection-function-signatures) recommends inferred script inputs, complete stable API requirements, preserved generic input/output relationships, and separate concrete, static-abstract, and explicit runtime-erased output models. Full generic/interface syntax, opaque identity, function-value representation, ownership, and ABI remain open; the later indexed-sequence decision establishes the [T] direction.
- [Inferred indexing](lite://doc/collection-inference#inferred-indexing-for-small-scripts) keeps Indexed<Int> as explanatory/advanced vocabulary: an omitted parameter type can acquire its indexing requirement from values[index], while a loop-only body needs traversal alone. Local else recovery leaves no escaping bounds error; postfix ! still requires a declared outward error contract. The generic inference/public-contract boundary, full type grammar and precise indexing cost laws remain open; [T] now has the accepted indexed-sequence direction. No new indexability marker, implicit set conversion, or hidden generator consumption is proposed.
- [Tuple construction spread and pattern rest](lite://doc/tuple-spread-and-rest) retain fixed-tuple component spread and structural pattern remainders. The 2026-10-24 extension selects type spread with label overriding, fixed-array/fixed-tuple construction, and declared ...rest: T array tails in callable and ordinary tuple schemas. Type-spread labels replace their original slot's type without moving it; unnamed components append. Each variadic input has T, including tuple-valued T, and the collector is an array. Both static and runtime array lengths may feed the tail. Rest access and retention now follow the selected rule below. Exact array type spelling, complete ownership/lifetime machinery, tail normalization, general length proofs, and full mixed routing remain open; see [tuple/array shapes](lite://doc/tuple-array-shapes).
- [Static input shape and call proof](lite://doc/tuple-array-shapes#a-declared-variadic-tail-collects-an-array), selected 2026-10-24: the guaranteed contract is the statically known input tuple shape. Prove that the supplied argument composition satisfies required fixed coverage, routing, final surviving slot types/access, and tail element requirements. Each spread source need not have a statically known length: both max(...fixed, ...extra) and max(...extra, ...fixed,) are valid for compatible Int sources when fixed: [Int; 5] guarantees enough total inputs. The runtime spread may supply fixed-slot values; their possible types/access and total coverage must be proven for the whole written-order composition. Value origins may depend on runtime length; destination shape stays static. Runtime tail length does not create tuple fields. Reject missing required coverage without an established proof; runtime arity checking does not replace it. General length-refinement syntax, named/runtime composition, and spread/default interactions remain open.
- [Optional call boundary commas](lite://doc/grammar-sketch#call-input-entries-selected), selected future syntax direction, 2026-10-24: a nonempty call argument list may have a leading comma, a trailing comma, or both. max(, ...extra, ...fixed,) supplies the same entries as max(...extra, ...fixed). Edge commas are punctuation only; they do not provide Unit, omitted slots, defaults, or evaluation effects. Interior separators still require actual entries. Empty-list boundary variants and complete recursive grammar remain open; no implementation is claimed.
- [Tuple construction and rest-only inference](lite://doc/tuple-array-shapes#construction-guarantees-the-destination-type), selected 2026-10-24: an expected tuple schema guarantees the resulting value type even when runtime source lengths determine which values fill its fixed slots. Prove whole-composition coverage, final-slot types/access, and tail element compatibility. A tuple can also have zero fixed components plus an array tail; (...extra) for an established runtime-sized T array infers this rest-only shape without an expected destination. Empty array length preserves the same tail-bearing shape, which is distinct from Unit. The discussion's (...(), ...rest) is the empty-prefix-plus-tail decomposition. The inferred tail now uses the canonical label rest unless an expected schema or explicit tail declaration establishes another label. Full tail compatibility with explicitly named schemas, bare-array equivalence/normalization, exact representation, and multiple rest segments remain open. See [rest-only tuples](lite://doc/tuple-array-shapes#rest-only-tuples-need-no-fixed-components).
- [Colon-only inferred rest declarations](lite://doc/tuple-array-shapes#a-colon-distinguishes-inferred-rest-declarations-from-type-spread), selected in the 2026-10-24/25 discussion: c: (...rest:) = (...extra) explicitly names a rest-only tuple tail and infers its element type from sufficient static source/expected-contract information. A compatible fixed source can also be collected into that explicitly requested tail. The colon distinguishes a declaration from (...Params), which retains tuple-type expansion meaning; capitalization/name lookup must not select the parse. No infer keyword is selected. This scoped exception leaves ordinary name: components invalid and preserves unannotated rest-only tuple inference. Unresolved constraints need an explicit type or diagnostic; established heterogeneous types now use the normalized-union rule below, while generic aliases and unknown callable-input inference remain separate.
- [Rest labels and named tail values](lite://doc/tuple-array-shapes#named-rest-values-and-same-name-shorthand), selected 2026-10-25: an unannotated runtime-array spread (...extra) infers a rest-only tuple with the default member label rest, independent of the source expression name. rest is not a keyword. (...extra = expression) explicitly declares a tail labeled extra; (=...extra) expands to (...extra = extra), reading the lexical source once. Explicit naming requests a tail even from [1, 2, 3, 4] rather than inferring four fixed components. The label before = is not assignment to a variable. (...extra = []) constructs a declared empty segment without a mandatory element annotation; the exact unknown-versus-Unit element default remains deferred. Preserve access/lifetime/retention rules without implicit write grants or ownership promises. Mixed-entry composition, other collisions involving tail labels, multiple tails, and full tail compatibility remain open. These tuple-value entry forms do not automatically extend call-entry or pattern syntax; forwarding a stored rest-bearing tuple is selected separately below.
- [Named array segments and optional static extents](lite://doc/tuple-array-segments), selected 2026-10-25: the rest operator declares a named homogeneous array within a tuple, currently one trailing segment. ...name: T permits a runtime-known count; ...name: T; C requires exactly nonnegative compile-time C and exposes [T; C]. The segment syntax supplies the array meaning without brackets around T; C. An uncontextual named-tail construction from [T; C] retains that extent in its inferred type; an explicit general schema stays authoritative. Rest means grouping/collection, not inherently unknown count; ordinary array fields and declared segments retain different unpacking behavior. T may itself be a tuple/array and stays one element. Fixed zero/Unit segments preserve named grouping and counts without adding array runtime metadata. Standalone runtime-array spelling, full extent inference/compatibility, ownership, and ABI remain separate.
- [Automatic segment packing and stored tuple positions](lite://doc/tuple-array-segments#automatic-packing-and-tuple-positions), selected 2026-10-25: an expected (head: Int, ...rest: Int; 3) packs (10, 20, 30, 40) as (head = 10, ...rest = [20, 30, 40]). Keep the ellipsis in grouping examples. Each declared segment occupies one stored tuple position at any array length, including zero; value.1 and value.rest select the same array member. An ordinary rest = array field has the same positional/labeled access but retains its distinct unpacking behavior. Stored component count and emitted logical-item count differ; runtime element counts add no tuple fields. No new write authority, per-value role tag, middle declaration, or pattern/call integration is selected.
- [Segment and pattern-rest re-evaluation](lite://doc/tuple-segment-pattern-review), followed by the accepted [gradual-change outcome](lite://doc/tuple-remainder-gradual-reasoning), 2026-10-25: the examples were progressively smaller edge probes. Keep structural tuple remainders, preserving labels, individual types, stored order, and segment markers. A sole empty segment stays wrapped; only no remaining stored components gives Unit. No automatic array projection or universal homogeneous array capture is selected. Removing one field must not also erase an untouched segment wrapper. Direct member binding and rest capture may differ because the operator explicitly changes. Identity and label-only conversion preserve ordinary/segment roles and extents. The review retains other callable, API, middle-construction, ownership, and performance boundaries; no compiler/runtime conformance is claimed.
- [Empty array simplicity](lite://doc/tuple-remainder-gradual-reasoning#empty-means-empty-exact-element-defaults-can-wait), clarified 2026-10-25: x := [] constructs an empty array of extent zero, and (...rest = []) a declared empty segment, without a mandatory element annotation for these examples. Its exact unknown-element versus Unit-element default is deliberately deferred; do not make that choice a gate for shape reasoning or collapse the array/segment to Unit. Expected element contracts remain useful optional context. This selects no public Unknown, Any/Never default, standalone [] type spelling, or general dynamic typing.
- [Future middle collectors](lite://doc/tuple-array-segments#future-middle-collectors), discussed 2026-10-25, remain unselected: (:Int, ...mid: Int; 5, :Int, ...rest: Int) has a clear positional candidate with seven required inputs and the remainder in rest. A single runtime middle with a fixed suffix could reserve that suffix; multiple unspecified lengths can yield several valid partitions. Future explicit boundaries, a deterministic policy, or rejection must settle ambiguity. The stored-position rule would count each segment once; named/default routing, patterns, collisions, and multi-segment grammar remain open. Optional static extents do not enable middle/multiple stored segments now.
- [Rest-bearing tuple logical unpacking](lite://doc/tuple-unpacking), revised 2026-10-25: expression spread emits fixed labeled components plus each declared-tail element as an unnamed item, omitting the container label. Both construction and calls consume that stream. copy := source retains organization; (...source) reconstructs under an explicit or inferred destination. Known counts may form fixed tuples; unknown portions infer a tail. Merging same-named source tails concatenates their emitted items, not their container labels. Ordinary fixed-label replacement, static proofs, source evaluation, and type/pattern ellipsis roles remain. This supersedes shape-preserving expression spread; anonymous declarations and multiple stored tails remain unselected.
- [Fixed-array literal dot positions](lite://doc/arrays#literal-numeric-dot-access-selected), selected 2026-10-25: [T; N] admits arr.0-style fixed-position access with statically checked bounds. It designates the same element/location and permissions as arr[0]; arr.ind remains literal member lookup, while computed indexing uses brackets. This shares homogeneous tuple positional access without selecting type identity, implicit conversion, runtime-sized array dot access, or new write grants.
- [Destination-guided prefix/tail repacking](lite://doc/tuple-array-shapes#destination-guided-repacking), selected 2026-10-25: compatible fixed-prefix-plus-tail and rest-only schemas are distinct types with different .rest values and fixed guarantees, but explicit destination: Shape = (...source) can reconstruct between them. Gathering compatible fixed values into the tail is admitted; extracting fixed values requires a sufficient static length/type/access proof. Ordinary copy retains organization; (...source) reconstructs emitted logical items; plain stored assignment keeps ordinary compatibility. Preserve labels, written-order single evaluation, and ownership/permission requirements. Constructor-length fact retention, general mixed-label collisions, layout identity, and allocation/copy guarantees remain open.
- [Union rest/array element inference and concrete extents](lite://doc/tuple-array-shapes#union-element-inference-and-known-construction-extents), selected 2026-10-25: known-size nonempty heterogeneous contributions with established types infer their normalized union as the common array element type when no expected contract selects another compatible type. Packing (1, "tea", true) through (...rest:), a named tail literal, or the corresponding same-name shorthand constructs [Int | String | Bool; 3]. Uncontextual named-tail construction now retains extent three in (...rest: T; 3); an explicit general (...rest: T) schema alone does not encode that extent, even if construction supplies a stronger local count fact. Each array position has the common union type, not the original heterogeneous position type. Explicit element contracts constrain admission; empty/unresolved-element inference and general fact propagation across effects/API/ownership boundaries remain open. No ...rest[...] declaration syntax is selected: it overlaps spreading an indexed expression; use ...rest = [...].
- [Destination precedence and positional shape defaults](lite://doc/tuple-array-shapes#destination-types-take-precedence-over-inferred-shape), selected 2026-10-25: an explicit or established expected tuple type is the reference contract; source-driven shape defaults apply only without one, and inference fills only omitted types. For unnamed positional construction, keep the fixed prefix before the first runtime-sized array spread, then collect that spread and later positional values/spreads into one final array named rest. Hence a/b/c/e in the five-case example are rest-only; d keeps its leading two fixed components. Fully static counts infer fixed components unless an explicit tail is declared. Tail types use normalized-union inference; fixed-prefix types remain individual. An explicit schema can request another partition with a whole-composition proof. No inferred fixed suffix, general named-tail collision/merge, or new runtime arity fallback is selected.
- [Zero/singleton expansion versus declared tails](lite://doc/tuple-array-shapes#zero-and-singleton-fixed-expansion-versus-declared-tails), selected 2026-10-25: inferred fixed-array spread preserves known arity, so [Int; 0] expands to Unit and [Int; 1] to the fixed singleton (:Int,), without requiring a singleton comma in the spread expression. Explicit ...rest = array construction instead preserves a named tail with zero or one element. Empty declared tails are not Unit, and one-element tails are not fixed singletons/scalars. Concrete tail extents remain known; the general rest schema itself encodes no exact count. Call expansion supplies the same zero/one input sequences without equating value types. Unit-only patterns, source evaluation, explicit destination precedence, ownership, and layout rules retain their separate contracts. Bare-array equivalence remains open.
- [Default rest-label collision rejection](lite://doc/tuple-array-shapes#default-tail-label-collisions-are-rejected), selected 2026-10-25: reject value := (rest = 10, ...items) when the implicit tail rest conflicts with the fixed member rest. Do not overwrite that member, generate a hidden alternate label, or reserve rest. The explicit reference type in value: (rest: Int, ...numbers: Int) = (rest = 10, ...items) establishes distinct fixed/tail names and resolves the construction, subject to normal coverage/type/access checks. This declaration-collision check does not change ordinary fixed-slot append-or-replace behavior; lexical variable names alone do not declare tuple labels. Other tail collision/merge cases remain separate.
- [Named slot discovery without reservation](lite://doc/tuple-array-shapes#named-slot-discovery-does-not-reserve-a-value), selected 2026-10-25: simple statically named fixed entries after a runtime array spread can establish fixed slots in an omitted tuple schema before its final tail, following leading fixed components in first-declaration order. Infer shape first; all slots start unfilled for existing written-order routing. (...items, score = 10) infers (score: Int, ...rest: Int) for Int items: [1, 2, 3] consumes 1 into score, collects 2/3, then replaces score with 10. No positional value is restored or rerouted. Explicit destinations, purely positional defaults, label uniqueness, default-rest collision rejection, and final coverage/type/access proofs remain unchanged. The four-slot examples with late score overrides remain rejected for missing coverage. Logical unpacking now composes supported rest-bearing sources; inferred fixed suffixes and multiple stored tail declarations remain separate.
- [Fixed tuple spread slot discovery](lite://doc/tuple-array-shapes#fixed-tuple-spreads-participate-in-slot-discovery), selected 2026-10-25: fully fixed tuple operands supply statically known labels/order/types for omitted-schema fixed-slot discovery, just like direct named entries. (...items, ...base) with Int items [1, 2, 3] and base = (score = 10, rank = 20) infers score/rank before one final tail; 1/2 fill those slots, 3 enters the tail, and base replaces the first two values. Spreading base first leaves all items in the tail. Discovery reserves no values and changes no evaluation order. Preserve source-label validation, explicit enclosing-label uniqueness, permitted spread replacement, final-slot checks, and default-rest collision rejection. No runtime array-element label discovery or new ownership policy is selected. Logical unpacking now applies this fixed-label discovery to supported rest-bearing sources too.
- [Rest-array access and retention](lite://doc/tuple-array-shapes#rest-access-storage-and-retention), selected 2026-10-24: variadic rest provides readable array access by default without mandating heap allocation. Compatible existing storage or call temporaries may supply the backing only when lifetime, access, and observable behavior are preserved. Retaining rest requires lasting ownership or a proven backing lifetime; creating independent owned storage requires an explicit copy/ownership operation. No automatic copy, clone, or heap promotion repairs invalid escape. Writable rest needs an explicit contract and caller permission; ordinary spread grants no writes. Runtime-array/copy-operation syntax, element ownership, mutation observability, overlap, allocation/failure policy, and general borrow enforcement remain open. This does not choose general parameter transport or ordinary tuple-tail ownership.
- Throw as an error return preserves the historical unselected shorthand. LP-0012 selects custom failure/inference capability; LP-0014 now makes raise directed, with a function/closure default for both Error and Panic or an explicit block target. Declaration syntax/overlap and unmatched-remainder policy remain open.
- Checked collection operations retains fallible dynamic indexing as history; the selected direction is direct positional access with typed faults and attached else recovery. The page's flat checked sequence binding with an explicit else handler remains a proposal. Shape-test mismatch remains ordinary conditional selection; extraction failure and producer failure are separate contracts. Indexing capability, proof-based infallible cases, binding fallback types, propagation syntax, and ownership remain open. [Source contracts](lite://doc/collection-source-contracts) distinguish static/runtime/unknown size from hot/cold production, replay, indexing, and future generator consumption; ordinary patterns must not implicitly drain or subscribe to sources.
- [Collection inference](lite://doc/collection-inference) proposes carrying expected element types into nested literals and inferring reusable traversal requirements for omitted function annotations. The later icons: [Icon] shorthand decision chooses a complete indexed-sequence contract rather than a concrete owner or traversal-only type. Stored representation, generalization, empty/unresolved-element literals, overloads, and public-signature policy still need review. Explicit mut/var grants and declared escaping errors remain required. The [reference comparison](lite://doc/collection-ergonomics-comparison) separates ordinary use from authoring generic APIs in Rust, Zig, and V.
- The [algorithm proposal](lite://doc/collection-algorithms) recommends lawful provider customization with generic fallbacks, lazy transformations, and caller-selected sinks/factories so standard containers do not become compulsory outputs. The [performance review](lite://doc/generic-collection-performance) recommends static specialization for ordinary capability constraints and separates explicit runtime-erased providers from heterogeneous elements. Customization precedence/coherence, effects and cost laws, binary ABI, specialization budgets, exact output contracts, and generic/dispatch syntax remain open.

- The [collection-capability proposal](lite://doc/collection-capabilities) decomposes traversal, cheap exact size, repeatability/order, indexing, contiguity, reversal, membership, and output abilities. A traversal input alone does not promise size, replayability, or a Slice. Interface names, refinement/law/cost rules, cursor consumption and yielded access, fallible/async protocols, dispatch, and conformance/coherence remain open. Existing mut/var grants do not create unsupported operations or authorize hidden iterator consumption.

- Generic source syntax is explicitly deferred. Angle-bracket examples such as `Array<Float, 3>`, `List<Int>`, `Option<User>`, and `Result<T, E>` describe concepts only; they select neither declaration/application grammar nor a generic parameter mechanism. Type inputs and compile-time values are distinct concerns for the future review. Existing literal defaults and selected T ! E fallibility syntax retain their independent status. See [temporary generic notation](lite://doc/generic-notation).

- The [sequence-family review](lite://doc/sequence-types) separates fixed-length arrays, growable Lists, and borrowed views. Fresh known-size literals now infer [T; N]; growable List construction is explicit. Runtime-sized arrays support variadic tails, while runtime-array spelling, owner/view transport, allocation, copy/move rules, bounds behavior, and full generic grammar remain open. The earlier unconditional List default is superseded; see [arrays](lite://doc/arrays), [lists](lite://doc/lists), and [tuple/array shapes](lite://doc/tuple-array-shapes).

- Explicit reserved storage has the selected = ? surface direction and whole-value first = rule. The earlier generic reserve() operation, anonymous-record sketch, and other punctuation forms remain unselected alternatives. Full expected-type/layout rules, stack/heap allocation policy, field/element and callee initialization, ownership, allocation failure, and cleanup remain open. Ordinary omitted declarations still zero-initialize; reserved storage requires a distinct initialization/validity contract before value use. See [reserved storage](lite://doc/reserved-storage).

- The [parameter-permission review](lite://doc/parameter-permissions) distinguishes local var declarations, writable caller data via mut, and caller-location replacement via var. The location association is fixed; local-only var parameter headers are retired. Combined payload/replacement qualifier syntax remains open.

- [Type-side mut placement](lite://doc/mut-qualifier-placement) is selected and canonical typed examples have been migrated. Qualified aliases, per-alternative access qualifiers, recursive scope/normalization, and complete type grammar remain separate decisions. The placement change does not select borrowing, copying, caller replacement, or a ref mode.

- The historical caller-location keyword comparison evaluates ref/mut/slot/mut ref. Its recommendation to retain slot is superseded by the [type-side var decision](lite://doc/var-access-qualifier). General ref values remain outside the selected feature set; mut retains its held-data role.

- The [ordinary parameter review](lite://doc/parameter-values-and-slots) keeps public pointers and general reference values outside the current selected feature set. Temporary writable slots can be received without them. The general ordinary-value default is copy semantics with no implicit references; future reference-copy/borrowed-view modes must be explicit, while compiler representation must preserve copied-value behavior. An explicit read-only reference feature is not required merely for optimization.

- [Var parameters](lite://doc/slot-parameters) have selected temporary caller-location semantics and explicit var call grants. Checking both readable possibilities and accepted writes needs complete compatibility rules. Ordinary parameter values and return results copy under the general no-implicit-reference rule; type-specific eligibility, combined call grants, general lifetimes, aliasing, and first-class access values remain deferred; the review compares Swift, Rust, Zig 0.15.1, and V.

- The qualified access-summary investigation explores combining complete contracts that accept A | B and C | B into a summary reading A | B | C and accepting B. Its original A | mut B | C spelling is superseded by the selected var marker. Whole-contract composition and correlation preservation remain open; this is not a rewrite of ordinary union normalization.
- The [var qualifier](lite://doc/slot-access-qualifier) and grouped distribution are selected. Its prefix applies to one type operand, including a parenthesized union or a transparent alias denoting that whole union. Complete declaration syntax, whole-contract boundaries, and access-value ownership remain open. A common projection from several parent fields must still respect every original storage contract; distribution within one contract does not flatten those parent paths into one unrestricted writable location.

- The original selection used an explicit `type` prefix for transparent aliases. The 2026-11-21 [alias and distinct design](lite://doc/type-aliases) replaces that spelling with `alias`. Generic alias parameters and aliases of computed storage places remain open.

- [Record type identity](lite://doc/record-type-identity) selects distinct identity per named and unnamed inline declaration, with explicit reconstruction between distinct types. Alias spelling is now selected separately; inferred standalone record literal types, generic instantiation, and additional conversion facilities remain open.

- In an explicit record-field type position, the proposed `stats: { points: Int; level: Int = 1; }` omits record because colon already requires a type. Keep the top-level Profile := record { ... } form pending broader type/value brace grammar. Distinct unnamed-type declaration identity is selected; the shorthand and whether to retain the longer nested spelling remain open. See [inline record types](lite://doc/record-initialization#6-unnamed-record-type-inside-a-record-proposal).

- [Universal zero initialization](lite://doc/zero-initialization) is selected: all-zero storage represents a valid value of every type, explicitly including callable function values. The old zeroability restriction is retired. Callable zero and zero-result invocation are selected; exact callable representation/ABI and mappings for references, enums, unions, resources, and constrained domains remain design work. No invalid-zero fallback is allowed, and the no-op zero callable is selected behavior rather than a proposal. Field defaults, broader literal contexts, and foreign representations retain their separate contracts.

- Record-pattern syntax investigation: the selected named pattern has no type-name prefix; construction-shaped TypeName { ... } is not an alternative deconstruction form. Nominal selection uses explicit colon type tests. A bare match-arm name still binds before its body, so not every name-plus-braces sequence can be banned. The suggested same-name shorthand { name, age } and removal of record from type declarations remain separate proposals; see [records](lite://doc/records#no-construction-shaped-record-patterns).

- The [all-type pattern review](lite://doc/pattern-type-review) checks records, ordered sequences, sets, tuples/pairs, enums, strings, ranges, numbers, maps, unions, and opaque types. Confirmed primitives, loop-body selection, and lowercase Result cases remain selected; new collection forms are not silently finalized. [Sequence patterns](lite://doc/sequence-patterns) propose list lengths and list rest; positional tuple exact arity and one trailing rest capture are now selected separately. [Set patterns](lite://doc/set-patterns) distinguish whole-set equality, membership, and unordered extraction, with extraction deferred as the recommendation. Subsequently selected field operators distinguish typed declaration, destination-first = initialization/deconstruction, == comparison, and typed same-name binding. Record patterns infer their type from their source. Construction may omit a known expected type. Earlier field-colon and reversed field-routing recommendations are superseded; complete brace/inference grammar remains open. See [aggregate patterns](lite://doc/aggregate-patterns#construction-and-matching-must-be-reviewed-together).
- The [pattern operator-placement audit](lite://doc/pattern-contexts#operator-placement-audit) checks conditions, match arms, nesting, declarations, parameters, loop receivers, and completion/recovery hooks. The same pattern meanings fit their current contracts: := supplies an explicit source, == expected tests an existing value, and constructs that already supply input do not need := in each receiver/arm. Subsequent selections keep whole typed : Type = declarations, reject whole typed : Type := aliases, permit tag-only enum patterns, while loop headers now take only an optional item identifier. Parameter and completion/recovery receiver mismatch policies remain open; no filtering is selected.
- The [type-category comparison](lite://doc/type-categories-comparison) separates products, named sums, unions of existing types, domain wrappers, generated operations, and value/reference semantics. The [enum proposal](lite://doc/enums-and-variants#design-direction-after-the-category-review) recommends one nominal enum concept for plain and payload cases, without automatic independently annotatable case subtypes. Raw mappings, checked conversion, flags, and physical layout remain separate decisions. The subsequent backing-type header and assigned case-value spelling are selected separately; data-class, value-class, and sealed-family declaration syntax remain open.
- The [match keyword-placement review](lite://doc/match-keyword-placement) compares `match value { ... }` with subject-first `value match { ... }` and recommends retaining the current prefix form. The alternative would need explicit expression precedence and a decision on block-result continuation; no alias or syntax migration is selected by the review.
- The [comparison-pattern family](lite://doc/comparison-patterns) selects all ten prefixes ==, =!=, >, >!, <, <!, >=, >!=, <=, and <!= as nonbinding value tests, 2026-10-23. Each compares its supplied subject/component with its right operand using ordinary operator/complement semantics. Runtime RHS expressions evaluate once when reached and resolve names in the pre-pattern scope; false is mismatch, while expression/operator failures remain failures. Compound or cross-component conditions use if guards in match arms and later and operands in conditional chains. This adds no logical and/not subpatterns, implicit-subject pattern chains, automatic coverage proof, or new header/receiver filtering behavior. Complete operand parsing, generic/operator applicability, extraction effects, ownership, and coverage remain open.
- Given a generic User with two exposed constructor fields, `User(: Int, == outVal)` recognizes the aggregate family/schema, type-matches the first component, and compares the second with an existing value, introducing no names. Generic syntax, parameter identity, variance, runtime type-test support, and the schema contract remain open; see [generic aggregate matching](lite://doc/aggregate-patterns#generic-aggregate-example).
- [Aggregate patterns](lite://doc/aggregate-patterns) compare candidate named-field constraints such as `Student(age == outVal, name == "ali")` with `Student(== outVal, "ali")`. Equivalence requires an explicit `(age, name)` matching schema. `Student(outVal, "ali")` instead binds the first component under the selected primitive rule. Named braces with destination-first source-field selection are now selected; the older named Student(...) wrapper is superseded. Positional schema declaration, field/position mixing, omitted-field policy, and extraction contracts remain proposals.
- [Common comparison-pattern operands](lite://doc/comparison-patterns#common-right-operands-selected), selected 2026-10-23: arithmetic, calls, and member access need no extra pattern-specific grouping, as in >= minimum + margin, == expected(), and == settings.limit. Each performs one nonbinding comparison with ordinary expression meaning, static compatibility, pre-pattern name lookup, and RHS-once-when-reached evaluation. Ungrouped implicit-subject comparison-pattern chains such as >= lower < upper are invalid; use v if lower <= v < upper for a visible binding and ordinary Boolean guard. The subsequently selected grouped RHS rule admits computed comparison/Boolean and conditional/block values with required outer grouping; all remain nonbinding tests. Complete recursive operand and delimiter parsing remains open.
- [Grouped comparison-pattern operands](lite://doc/comparison-patterns#grouped-right-operands-selected), selected 2026-10-23: admit a parenthesized value expression as the RHS for all ten comparison prefixes. Require grouping for outer-level comparison operators, Boolean logic, and conditional/block expressions. Thus == (left == right), == (ready or retry), == (if ready { first } else { second }), and == ({ compute_expected() }) are nonbinding tests against computed values. Preserve static comparison compatibility, pre-pattern free-name lookup, block-local scope, RHS-once-when-reached evaluation, ordinary internal short-circuiting/effects/failures/exits, and source-once evaluation. Arithmetic/calls/member access retain concise forms, and nested operands keep ordinary delimiters. An arm if guard follows the complete pattern. Ungrouped RHS comparison/Boolean/conditional/block forms are rejected; >= lower < upper remains invalid. Complete recursive parser integration, ownership, and coverage remain open.
- The [pattern primitive review](lite://doc/pattern-bindings-and-tests) now selects the base spellings. Complete value-operand boundaries, comparison effects/fallibility, exact type/subtype rules, and narrowing stability. No bare prelude-constructor exception is retained; broader inline pattern combinations require their own grammar.
- Named deconstruction uses destinationPattern = sourceField in inferred braces, superseding field as localName and the reverse field = destinationPattern. Same-name field: Type binds and type-tests; : Type = sourceField only tests. Complete schema rules, duplicate source-field selection, and ownership remain open; see [pattern aliases](lite://doc/pattern-aliases).
- The [pattern context review](lite://doc/pattern-contexts) retains refutable if/match selection; current loop headers take only an optional item name, with no hidden filtering or error swallowing. Irrefutable parameters and completion/recovery receivers remain recommendations. Remaining colon/type/record grammar is proposed. The bind/type-match/value-match distinction is selected; the former duplicate-binding rejection recommendation is superseded by selected ordered shadowing within patterns; loop receiver lists are now retired.
- Nested tuple components use either a variable collector or a pattern collector, selected 2026-10-23: (first, pair, ...rest) names the whole second component, while (first, (a, b), ...rest) destructures it. Combined whole-value-plus-subpattern binding is rejected, including the earlier name: (subpatterns) proposal; colon remains for type constraints and tuple-type labels do not declare locals. Typed nested components, compatible-input inference, and selected tuple rest/routing rules remain applicable. Complete recursive parsing and ownership remain open. See [nested tuple collectors and rest](lite://doc/tuples-and-patterns#nested-tuple-patterns-and-rest-selected).
- Enum/metadata collision handling still needs a policy, with an explicit ambiguity diagnostic recommended rather than silent reinterpretation. The .case shorthand and explicit Float backing-value declarations are selected. Raw mapping, uniqueness, representation, conversions, and floating-point equality details remain open. See [enums and variants](lite://doc/enums-and-variants#inferred-case-names).
- Type-only arms now use selected `: Type` and can narrow a stable existing subject without redeclaration. Every match is now exhaustive, with explicit empty ignore arms. Remaining proposals include a final else fallback and any explicit fallthrough capability. Source-order first-success selection, no implicit fallthrough, and if-introduced guards with and-chained operands are selected. Complete operand grammar and constructor-head resolution; see [match](lite://doc/match#type-only-arms-and-remaining-coverage-proposals) and the [reference comparison](lite://doc/pattern-syntax-comparison#match-specific-comparison-and-recommendations).
- Multiple error families can be composed as `T ! (E1 | E2)` and reused through a transparent alias such as `CombinedError := alias E1 | E2;`. Alias spelling is selected. Complete propagation membership, general union semantics, alias scope/generics, and conversions still need formalization. `T ! E` and the `T!` expansion are selected; define the general Error contract separately. See [fallible types and error composition](lite://doc/fallible-types-and-error-composition).
- Full method notation, combined caller grants, access inference and conversions, capture permissions, and aliasing rules remain open. Separate mut/var call grants are selected; local-only var parameter headers are retired. Affected receiver/parameter bindings use `mut`, without an additional function-level mutation marker; see [mutability](lite://doc/mutability).
- Identifiers use `XID_Start` plus `_` initially and `XID_Continue` thereafter, with case-sensitive lookup; pin the Unicode version and settle normalization separately.
- Counter value zero before the first condition, then one-based body-entry counts.
- The uniform `.item` interface is selected for Boolean/unconditional loops: active-body `.item` is `Unit`. After zero entries, `then` exposes a type-directed zero `.item` and, for positional sources, `.index == 0`, with `.count == 0` distinguishing the metadata state. A nonpositional source exposes no `.index`. The source-less alternatives are recorded as rejected in item naming; see [zero-iteration placeholders](lite://doc/loop-completion#last-entered-item).
- `Unit` is single-inhabitant, so the selected zero rule makes it the zero value for no-contributor loops and source-less `.item` placeholders. The user selected zero-sized physical storage; ABI lowering remains open. See [Unit](lite://doc/unit).
- Loop metadata is read-only; the one optional item name follows its eventual ownership/access contract.
- Count and typed value metadata exist before the first loop condition; old count/previous receiver names are retired.
- Iterable expressions evaluate once; Boolean sources are reevaluated through static mode selection.
- Public functions require explicit signatures.
- `Int` is a checked signed 64-bit default, with explicit other representations.
- A small prelude includes output, basic collections, `Option`, and `Result`.
- Module-private declarations, type-private fields, explicit exports, a manifest, and a lockfile.
- Native compilation/caching behind a run command.
- Ownership, deterministic cleanup, and explicit shared ownership as a candidate memory model.

- The [compact-function comparison](lite://doc/functions#compact-implementations-under-review) retains arrows, signature-inherited names, and pipes as unselected review history. Parenthesized fn and keyword-omitted lambdas now share one selected model; contextual fn is no longer retired. The sourced Rust/V/Odin/Zig comparisons are references, not implementation evidence. Complete parsing, captures, and costs remain open.
- Complete the arrow-free lambda grammar: reserve a parenthesized receiver-header-plus-body shape in ordinary expression positions with optional fn; preserve construct-owned if/loop headers and avoid competing grouped-type record construction. Expected contracts check an already recognized lambda; annotations can establish independent inputs and known-input bodies infer local results. Direct outer body assignments permit optional semicolons. The existing empty-contextual-header and positional-prefix rules remain selected; general exact/nested/rest patterns require separate integration. See [lambda boundaries](lite://doc/functions#c-arrow-free-lambda-parameter-list-followed-by-a-block-current-direction).

- The earlier [union zero-member selection alternatives](lite://doc/union-zero#member-selection-possibilities-open-review) are historical: zero has no known active member. Mappings for known member Kinds remain a separate design question.

- [Unit priority for union zero](lite://doc/union-zero#unit-priority-open-review) is the next open canonical rule: recommend selecting Unit whenever it is an explicitly listed normalized member, independently of written order. Never add Unit, unwrap Option/Result, reinterpret nominal empty records, or change the active source member during widening. The user explicitly keeps this open and requests more cases. The [expanded comparison](lite://doc/union-zero#more-unit-priority-cases-requested-by-the-user) covers typed 0 initialization versus member admission, declaration-default zero for partial conditionals, Option/Result members, adding Unit, and nominal empty records. Other type priorities and the nominal tie-break remain open. No choice selected.

- The user proposes [empty union zero](lite://doc/union-empty-zero-proposal): tag zero is a valid union state with no active A/B member, and both type tests fail. This reopens the previously selected member-only boundary; no revision is adopted yet. It would remove zero-member ranking but needs coverage/negative-flow, direct-field, cleanup, Unit/Option/Result separation, widening, and A | A normalization contracts. Evaluate before further canonical-order or Unit-priority decisions.

- [Union initialization policy](lite://doc/union-initialization-policy) selects bare typed zero initialization for every type. Contextual `0` admits zeroed storage and compatible numeric candidates, rejecting distinct viable results. `= ?` remains uninitialized storage.

## Deferred context design

[Pinned context ideas](lite://doc/deferred-contexts) preserve allocator/environment context, explicit capture headers, context in callable signatures, caller-supplied versus private stored state, and lifetime/ownership alternatives. The user postponed these topics on 2026-10-21 because of their complexity at the current language stage. The earlier clarification and capture-lifetime recommendation are parked, not pending choices for the next review. Resume on explicit request. Detailed reference comparisons remain in [closures](lite://doc/closures).

Conceptual clarification: public context requirements describe dependencies supplied by an invoking caller; implementation captures can remain private and already bound. Captured field names are not automatically part of the public call signature. The C++ example `[offset](int n) { return n + offset; }` still has an integer input/result call shape. Concrete environment storage, callable compatibility, and lifetime checking remain deferred; see [public signature versus implementation](lite://doc/deferred-contexts#public-signature-and-private-implementation).

## Contracts to settle next

### 1. Loop contribution and construct-result inference

Define body-result type T and final construct-result type R independently. The .value storage has T and is zero-initialized; it is not automatically Option<T>. A body whose only value-producing path is `.value` is circular and remains ambiguous without an independent type constraint; the no-contributor `Unit` default does not resolve it. Complete inference for last-value loops, Unit actions, targeted-result-only search loops, and optional results without nested wrapping. Implement a coherent inference specification for the selected no-then .value rule and any future nonzero initialization mechanism.

When a loop has no contributing path and nothing else constrains T, T defaults to Unit; an expected type can override that default. Plain continue and bare break do not themselves contribute Unit; an action body that normally completes with Unit does. A `then` result independent of `.value` determines R but leaves T at its default. See [noncontributing loop paths](lite://doc/loop-completion#loop-result-inference).

For conditionals, when no normally completing branch constrains T, T defaults to Unit; an expected type can override it. A no-`else` conditional is partial: no match is noncontributing. A declaration leaves the binding uninitialized, an assignment performs no write, a loop body contributes nothing, and a value-required context requires `else`; `then` requires `else`. This differs from a normally completing `Unit` contribution, which the loop does commit. Inside the `if`, use an explicit loop tag to read the enclosing loop's `.value`.

### 2. Completion hooks and abrupt exits

For a typed panic that matches a handler in the same scope as its `finally`, the handler recovers first and that scope's `finally` runs once as it exits. If the panic escapes toward an outer matching handler, exited inner scopes run their applicable `finally` blocks first.

The single receiverless `then` is selected for loops and complete conditional chains. A conditional `then` requires a final `else`, processes the selected T into final R, and exposes read-only `@tag.value` only in that block. A partial no-`else` conditional cannot carry `then`. `then` names result processing; reserve `finally` for cleanup that preserves a pending result or exit. When both hooks are attached to a loop or conditional, `then` completes before `finally` runs cleanup as the construct exits. Normal completion and a return targeting the conditional supply T and run its `then`; a return to an outer target skips the inner conditional's `then`, while applicable cleanup still runs on exit. Propagated errors and unhandled panics provide no conditional T and skip result processing; applicable cleanup runs while leaving. During language-managed panic propagation, exited-scope `finally` blocks run before an outer matching handler. Exact attachment syntax/scope remains open. Loop count and typed value remain available from the owning context.

The user selected cleanup-only `finally`: no implicit pending-outcome receiver, recovery, or result/exit transformation. If cleanup completes normally, preserve the pending result, control-flow exit, propagated recoverable error, or typed panic. On normal loop/conditional completion with both hooks, `then` completes before `finally`; the cleanup result does not replace the construct result. If any failure is pending, preserve it as primary and retain every cleanup failure as secondary. If only normal completion is pending, the first cleanup failure becomes primary and cancels that completion. A same-scope handler recovers a matching typed panic before that scope's `finally` runs once on exit, so a later cleanup failure is primary. The `A & B` receiver pattern is selected; still define the `&` form's public value/operations, which scopes can attach `finally`, and no-handler/hard-abort behavior. A reusable failure-aggregation type or mechanism for other multi-failure cases is a separate open design question; see [failure aggregation](lite://doc/finally#failure-aggregation-and-open-design).

The selected policy prevents a cleanup failure from hiding the failure that caused cleanup to run. For example, when writing fails with `DiskFull` and closing then fails with `CloseFailed`, callers must still see `DiskFull` as the primary failure and retain `CloseFailed` as secondary. No public aggregate type, collection shape, or inspection API is selected; `A & B` is the selected order-insensitive co-occurrence pattern, and the `&` form binds no value. A general `Error` accumulator could serve other aggregation cases, but a recoverable-error-only type must not erase the separate typed-panic channel; any shared carrier must preserve each component's category and match behavior. The user selected declaration-ordered member-wise handling: each typed handler consumes matching pending members, and the next clause sees the remainder. Clause order is observable: individual `:A` and `:B` filters both run when both members are pending, while a combined `A & B` clause consumes both and prevents later individual consumers. A surviving remainder propagates. The `&` form's public value/operations and duplicate-member consumption remain open.

Recovery chains compose as nested expressions: each later `else` wraps the entire preceding recovery, including its handler body, and can catch a matching new failure from that handler. A handler remains outside its own recovery boundary. Separate assignments show the Result type progression but cannot retroactively catch a panic from an earlier statement; chained outer recovery is active during inner evaluation. Explicit Result extraction and function/closure-targeted `!` retain their existing rules. A new handler failure joins the already pending remainder: consuming A from an A-and-B failure set and then failing with C leaves B and C pending, with A still consumed. A subsequent B handler can consume B, but its recovery value cannot make the expression successful while C remains. The known occurrence order preserves the older B before the handler's new C under LP-0007. The `&` form's public value/operations and repeated-type combined-pattern matching remain open; see [fallible handler outcomes](lite://doc/expression-recovery#fallible-handler-outcomes).

Break value is selected as commit-and-stop followed by normal completion. Tagged-return behavior is selected: its payload satisfies T and the named target's `then` produces R when present; intermediate `then` hooks are skipped. Labeled continue is selected: an optional value commits to the named loop before it advances; intervening constructs skip their `then` blocks.

### 3. Optional item naming and initialization

As is selected for one optional item name, with colon retired. There is no remaining count/value receiver list or header tuple pattern. Define any future nonzero value initialization without reviving the retired receiver/seed forms accidentally.

### 4. Context phase rules

Specify initialized fields during source evaluation, conditions, bodies, hooks, and cleanup. A conditional's internal result exists before selection and is readable as `@tag.value` only inside its selected post-selection `then`; branches and conditions cannot read it through metadata. Conditional condition metadata is hidden for simple conditions and `else if` chains. Ambiguous leading-dot metadata reads are rejected, without outward fallback. Keep `then`'s result-processing role distinct from cleanup-only `finally`; when both hooks are attached, `then` precedes `finally`, which does not recover failures. A tagged return to the conditional enters its `then`; a return to an outer target skips it while cleanup still runs on exit. Propagated errors and unhandled panics supply no conditional result. Language-managed panic propagation runs applicable exited-scope `finally` blocks before an outer matching handler; exact attachment syntax/scope remains open. Define whether an untagged expression block establishes a new current context. Ordinary body braces do not add a wrapper context.

For an `if` chain, distinguish the selected branch from conditions that were never evaluated. Do not represent an unevaluated condition as if it had evaluated false.

### 5. Type-system and ownership foundations

Choose generics, nominal identity, interfaces, variance, borrowing/moves/copies, shared values, and type-level values. Callable capture/context and environment context are [postponed](lite://doc/deferred-contexts), rather than part of the next foundation review. Define general type/value namespace rules; the Unit-specific `Unit` type and expression spellings are selected, while broader name resolution remains open.

Supporting review, 2026-10-26: the [runtime-cost review](lite://doc/memory-and-performance#runtime-cost-review) identifies static lowering opportunities and unresolved costs in ordinary copies/resource ownership, zero callables, typed-panic transfer, and secondary-failure retention. It also tracks the colon-prefixed operator scanning and `.call` operand-boundary gaps. This records review findings and recommendations, not new syntax, a memory-model selection, a mandatory runner, or a zero-cost guarantee. Reference/ownership design remains deferred.

Binding reassignment (`var`) and held-data access (`mut`) are independent. Complete method notation and receiver/parameter passing rules, define how read-only access propagates, and decide whether a stronger frozen-value guarantee exists. Mutation is marked on affected receiver/parameter bindings, without an additional function-level marker. Do not infer purity or global immutability from a read-only receiver.

### 6. Standard library and project boundaries

Specify range/iterator capabilities, invalid dynamic stride handling, collection ownership, I/O failure, import/export grammar, package identity, and build behavior.

### 7. Numeric arithmetic

Int-stored / truncates the quotient and pairs with % remainder for integer operands; :/ floors and pairs with :% modulo for integer operands. Floating operands supply floating calculations even when the destination stores only the quotient's integer part; Float/Float64 destinations retain fractional /. Nonzero integer remainder/modulo results follow the dividend/divisor respectively. Defined arithmetic faults retain typed panics and local typed-else recovery; unmatched panics propagate implicitly and returned errors stay explicit. Floating precision/mixed widths, representability/non-finite storage, general conversions, expected-type propagation through unresolved subexpressions/calls/returns, floating remainder/modulo, and exact faults remain open. Colon-prefixed operator recognition uses ordinary longest-match scanning. See [arithmetic faults](lite://doc/arithmetic-faults) and [division](lite://doc/division).

Proposed, not selected: [truncDiv](lite://doc/arithmetic-methods-and-division-revision#explicit-truncating-division-proposal) could force a truncating integer quotient independently of a surrounding fractional expectation. Existing integer-only / and floor :/ remain sufficient with an explicit Int intermediate; no new symbol or builtin is adopted.

### 8. Typed recovery syntax and arithmetic failure boundaries

Local recovery is required for individual operations, including arithmetic panics and returned function errors. Returned recoverable errors use postfix `!` propagation or `else` recovery with optional and typed receivers; ordinary calls can retain their Result as data. Recovery forms `T | D` from success and normal fallback types. Every escaping recoverable error must fit its established explicit, expected, or eligible LP-0012 inferred contract: `T ! E` is refined and `T!` explicitly means `T ! Error`. Define the general Error contract, generic error contracts and conversion, union composition and narrowing, representation, complete expression precedence, operation fault attribution, recovery-chain integration, and ignored-outcome diagnostics. Arithmetic's panic channel and typed-filter recovery are selected; language-managed panic propagation unwinds applicable `finally` blocks before an outer matching handler. Exact triggers, broad receiver typing, operation fault attribution, complete recovery-chain integration, and hard-abort policy remain open. See [result and errors](lite://doc/result-and-errors), [fallible types and error composition](lite://doc/fallible-types-and-error-composition), [propagation and call chaining](lite://doc/propagation-and-chaining), and [panics](lite://doc/panics).

### 9. Pattern matching after underscore unification

Ordinary readable underscore bindings and ordered shadowing within patterns are settled. The next pattern review should distinguish binding from existing-value equality and type-only tests. Then complete recursive pattern grammar, for the selected variable-or-pattern collectors, aliases, and tuple rest; preserve selected shadowing across successful and operands, and preserve selected payload-or-Unit condition or alternatives, preserve selected grouped negation with no exported bindings, and define stability of narrowed names under mutation.

The [focused review](lite://doc/pattern-bindings-and-tests) compares Rust, Python, Dart, Swift, Kotlin, Odin, Zig, and V. Bind (`name`), type match (`: Type`), and value match (`== expected`) are now selected base operations, alongside explicit `.None` case spelling. Complete operand/effect, recursive composition, and type-refinement contracts.

Loop headers now bind only one optional item name; no receiver pattern needs an irrefutability rule. Parameter and recovery receiver policies remain to confirm; loop completion is receiverless and its receiver forms are retired. Complete coverage and fallback rules, enum-case/metadata collisions, stored Result payload extraction, and ownership/lifetime contracts remain open. These are separate from underscore unused-name intent; see [pattern binding and shadowing](lite://doc/pattern-shadowing) and [pattern context review](lite://doc/pattern-contexts#review-findings-and-decisions-to-settle-first).

## Superseded suggestions

- Combined whole-value-plus-nested collectors, including the proposed name: (subpatterns) and name @ pattern spellings. Use a variable collector for the whole supplied component or a pattern collector for its contents; colon retains its type role. This rejection does not remove ordinary nested tuple destructuring.

- Keeping slot as a separate source keyword for caller replacement. Type-side var now carries the same contract, and explicit var call grants preserve visibility. The earlier rejected left-side fn (var param: T) substitution and local-only header proposal do not define this later type-side form.

- *(Historical 2026-10 note, superseded by Phase 12 variable cutover above):* Variable definitions now use prefix `mut user: User` / `var mut user: User`, while typed parameters and `context(...)` access contracts keep `user: mut User` (still rejecting `fn (mut user: User)`).

- Bare None as an absent-case pattern or a special prelude-constructor exception. Use `.None`; bare pattern identifiers bind.
- Bare `User` as a type-only arm selected through type-name lookup. Use the selected marked `: User` type-only pattern instead.

- Indentation or newlines as statement/body delimiters.
- Optional unblocked function, conditional, and loop bodies.
- The earlier pattern-and match-arm separator. Use pattern if guard; and remains between subsequent guard operands. The alternative as-name arm marker was considered but not selected.
- Provisional LiteScript `if let` headers or mandatory `case`, `=>`, or `then` separators in match arms.
- `do/end`, `then/endif`, or specialized `endfn/endloop` as the selected block system.
- Mandatory parentheses around every conditional as the chosen source/body divider.
- Post-tested loop syntax and a separate required `loop if` spelling.
- Treating every loop receiver as an automatic metadata tuple.
- Changing the supplied value based on whether a pattern is a simple name or tuple.
- Requiring `.with_state()` or a separate `with` clause just to access ordinary loop metadata.
- Implicit `it`, global `loop.field`, or a current-context lookup that searches outward.
- A prohibition on nested tag shadowing.
- Suffix tags or `name: construct` as the current tag placement.
- Mandatory `Ok(...)` on normal success paths.
- Automatic extraction of success and propagation of recoverable failure from an ordinary call without an explicit caller choice.
- Prefix `try` or postfix `?` as recoverable-error propagation aliases; postfix `!` is selected.
- Requiring a `?` marker to retain a call's Result outcome.
- Silently inferring additional escaping recoverable errors outside a function's declared error contract.
- Requiring every fallible declaration to use general Error instead of allowing refined error contracts. `T!` deliberately chooses general Error; `T ! E` retains a refined contract.
- Mandatory trailing `None` or redundant empty clauses for simple searches.
- Semicolons suppressing final-expression results.
- Requiring a semicolon after a complete block item, or the earlier prohibition on allowing one. Trailing semicolons are now optional and allowed.
- Continuing an unparenthesized block value across its item boundary through an operator, call, member access, or indexing.
- Treating `_` as a nonbinding wildcard or prohibiting reads of it. It is an ordinary underscore-prefixed name; ordered shadowing replaces the intermediate wildcard decision.
- Requiring unique binding names within a single pattern or prohibiting sequential local shadowing in the same block. Later pattern names and later local declarations shadow earlier ones; parameter/field/module declaration lists retain separate rules.
- `_ = value` as special discard syntax. It is ordinary assignment requiring an existing var binding with a compatible type.
- Granting writable owned fields through `var` alone; `mut` is required explicitly.
- Requiring an additional function-level mutation marker beyond explicit `mut` receiver/parameter contracts.
- Rejecting comparison chains merely to simplify the grammar, or treating them as ordinary left-associated binary comparisons.
- Requiring verbose named division helpers as the only ordinary integer interface; / and :/ provide the selected truncating and floor operations, with named methods requested in addition.
- Earlier always-fractional / and operand-only / rules, // floor division, and %% modulo spellings. The final selected family is /, :/, %, and :%; tilde and R-style alternatives were not chosen.
- `?=` equality or conventional `!=` inequality as currently selected operators.

## Documentation boundaries

These files preserve the design's evolution without claiming every assistant suggestion was approved. External languages supply comparisons, not inherited semantics. No parser, runtime, package manager, tests, or benchmarks are present or claimed.

See the [index](lite://doc/overview), [grammar sketch](lite://doc/grammar-sketch), and [references](lite://doc/references).
