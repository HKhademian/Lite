# Type-owned declarations

**Status** Design direction agreed on 2026-11-30, including owner
specialization and receiver equivalence. Compiler support and source
migrations are planned.

Lite should let an owning type declare another type through dot syntax.
A caller can use `Interner.Stats` or `PriorityQueue<T>.Entry` alongside
the owning type's methods and constants. Allow the ordinary type-declaration
forms at this location and preserve the established rules for each form.

[Existing type operations](lite://doc/type-operations) ·
[Interface composition and `Self`](lite://doc/composition-and-interfaces)

The selected implementation baseline is planning commit `d8d55f67`.
The Stage 2.2 package-provenance audit and compile-time and non-ABI dispatch
migration remain open.

## Declaration and lookup contract

A type-member declaration uses an owner pattern on the left and an ordinary
type declaration on the right. Cover `alias`, `distinct`, `record`, `enum`,
and `interface` in the completed feature. Structural type expressions such as
tuples, unions, and function types use the existing `alias` form.

```lite
pub PriorityQueue<T>.Entry := record {
    priority: Int;
    item: T;
};

pub PriorityQueue<T>.Ticket := distinct Int;
pub PriorityQueue<T>.Pair := alias (first: T, second: T);
pub PriorityQueue<T>.Input := alias T | PriorityQueue<T>.Entry;

pub Interner.Lookup := enum {
    Missing;
    Found(SymbolId);
};
```

These examples show proposed declarations. They are acceptance cases for
implementation.

- Resolve the left-hand owner using the existing owner-pattern rules.
  Owner parameters are in scope on the right and can be used or left unused.
  The right-hand declaration can introduce its own parameters. For example,
  `Tree<T>.Visitor := interface<R: Type> { ... }` is addressed as
  `Tree<Int>.Visitor<String>`. Apply the ordinary binder and constraint
  rules to each parameter list.
- Resolve an owned type by the canonical declaration of its owner and its
  declared member name. Apply the usual visibility and owner authority
  checks. A transparent alias can address an owner's public types. A
  narrowed alias supplies its existing type and value arguments. For example,
  `IntPriorityQueue.Entry` resolves to `PriorityQueue<Int>.Entry`.
- A single import of the owner makes its public type members available
  through that owner. Callers use the qualified path without importing the
  member or its backing declaration separately. Member names enter scope
  through the owner qualification.
- An attached alias keeps the identity of its target. An attached nominal
  declaration creates its own identity under the resolved owner. Concrete
  owner arguments and the member's own type arguments distinguish nominal
  instantiations. An alias can deliberately expose the same underlying
  type through multiple owners. Nesting alone grants no subtype relation.
- Use type-member lookup in annotations, signatures, type arguments, alias
  targets, and construction. For expression chains, resolve type segments
  before applying ordinary enum-case, static property, or operation lookup.
  Preserve existing rules for instance fields and methods.
- Preserve conformance-selected associated types such as `T.Item`.
  Report ambiguity when more than one applicable type declaration would
  satisfy the same path. A collision between distinct visible declarations
  is a compile-time error with both declaration locations. Apply the ordinary
  overload rules to operation signatures. Deduplicate repeated import paths
  to the same declaration by its original identity.
- An attached alias can expose a selected imported type, preserving the
  imported declaration's identity. Attaching a whole module namespace to a
  type is a separate proposal. Module imports, re-exports, and host authority
  retain their existing boundaries.

## Public companion types and convenience aliases

Put a companion type on the API that owns it. Use the qualified name where
it helps the reader find that API. A library can also export a short name
for common use or compatibility. For example, after the queue owns its
entry declaration, its existing export can be written as:

```lite
pub PQEntry := alias<T: Type> PriorityQueue<T>.Entry;
```

A caller who imports only the owner can pick a shorter name for the
specialization it uses locally:

```lite
{ PriorityQueue } := import "ds/heap";
StringEntry := alias PriorityQueue<String>.Entry;
```

Both aliases preserve the companion declaration's identity. Keep the
owner-qualified path as the primary name in the library reference and
cross-link any public convenience aliases.

### Expose one dependency through a type

A library can optionally attach an alias for a dependency type that appears
in its public API. For example, a library defining `TypeA<A>` can expose the
comparison contract it uses:

```lite
order := import "./ordering";

pub TypeA<A>.Comparator := alias<B: Type> order.Comparator<A, B>;
```

A caller importing only `TypeA` can use `TypeA<Int>.Comparator<String>`.
That name denotes the same interface as `order.Comparator<Int, String>`.
Conformance through either name applies to that same interface. The library
chooses which dependency types to expose this way.

## Lexical binding of `Self`

The left-hand owner supplies the initial `Self` binding. A right-hand
declaration introduces its own `Self` exactly where the equivalent
top-level declaration would. The innermost binding wins. The owner
parameters remain in lexical scope in either case.

For an owner pattern `TypeX<T, U, V>`, bare `Self` denotes that complete
specialization. `Self<A, B, C>` applies replacement arguments to the owner
family and means `TypeX<A, B, C>`. Use ordinary generic argument checking
for the owner's type and value parameters. Bare `Self` remains the short
spelling for `Self<T, U, V>`. The member's own independent parameters
remain attached to the member name in a qualified path.

```lite
/* The outer declaration context binds Self to Tree<T>. */
pub Tree<T>.Forest := alias List<Self>;
pub Tree<T>.Snapshot := distinct Self;

/* The interface binds Self to its implementer. T comes from Tree<T>. */
pub Tree<T>.Visitor := interface<R: Type> {
    visit: fn(visitor: Self, tree: Tree<T>): R;
};
```

```lite
{ Tree } := import "./tree";

IntForest := alias Tree<Int>.Forest;
StringVisitor := alias Tree<Int>.Visitor<String>;
```

Inside a nested record or enum body, apply the ordinary `Self` scoping rules
for that declaration form. Where the body creates a new binding, write
`Tree<T>` explicitly to name the outer type. Apply the existing recursion
and layout rules to any references to the declared type. An operation
declared on `Tree<T>.Node` binds `Self` to that complete owner, while an
operation declared on `Tree<T>` binds it to the tree.

## Receiver equivalence

For a type-attached function, classify the first parameter using its
resolved type in the owner-pattern declaration context. If it has the
same type as the attached `Self`, the function is an instance operation.
Compare type identity after resolving transparent aliases and owner
arguments. Preserve the first parameter's passing mode and its existing
mutation rules. An independent distinct type or a different specialization
does not count as the owner. A call-site inference choice must not change
whether the declaration takes a receiver.

```lite
pub TypeX<T, U, V>.same := fn(value: TypeX<T, U, V>): Self {
    value
};
```

Both `value.same()` and `TypeX<T, U, V>.same(value)` call that one
operation. The type-qualified form supplies the receiver explicitly.
`fn(value: Self<T, U, V>): Self` and `fn(value: Self): Self` classify the
same way. A function taking a different first parameter, or no
parameters, remains type-qualified only.

[Selected owner and receiver rules](lite://doc/type-operations)

## Transition and compatibility boundary

Make builtin status explicit first. Keep a verified bootstrap at each
handoff between compiler support, seed promotion, and source adoption.
After marking, a temporary adapter may still dispatch marked declarations
to existing handlers. Each family leaves that adapter when its explicit
implementation path passes on TS and C11.

The target is ordinary resolution followed by explicit builtin selection.
Every name resolves to a declaration through its local scope and imports.
An alias introduces a name and can bind generic arguments. Builtin status,
owned members, representation contracts, and replacement policy are facts
of the resolved declaration. A directory, module, type, or function spelling
alone grants no special behavior.

Default compiler mode uses the declared builtin implementation. A build can
select the declared Lite alternative through its compile configuration,
including the existing `pure` mode. When a marked declaration provides just
one Lite implementation, that body is the builtin implementation as well.
Record available implementations as declaration facts so mode selection can
finish before provider lookup. A selected implementation follows the usual
type checking and evaluation rules. Update migration tests to verify this
contract as each family switches.

## Phase 1. Mark every builtin declaration with `#host`

This is the first implementation phase. Complete explicit marking before
replacing the builtin registry. The marker belongs to the declaration,
including a pure Lite function with a body, a Lite-defined type, or a
specific interface implementation.

```lite
pub myPureLiteSoftBuiltIn := fn(...) #host {
    ...
}
```

The function example shows the target spelling. Current seeds accept
bodyless host declarations in verified host modules. Define and test the
expanded grammar and marker placement for every builtin declaration form
before adopting it in maintained sources.

### Stage 1.1. Inventory and baseline

1. Inventory current hard and soft builtins across functions, types,
   interface implementations, and any other declaration kind currently
   receiving builtin treatment. For each, record how the frontend,
   compile-time evaluator, and backends recognize and implement it.
2. Capture TS and C11 behavior, diagnostics, and representative emitted
   operations on the starting seed. Record compiler file loads and check time
   for both preload configurations.

### Stage 1.2. Accept and promote marker support

1. Recognize the marker during declaration discovery and full checking.
   Preserve it on the resolved declaration through imports and re-exports.
   A marked `impl` marks that conformance alone. Test marked Lite functions
   with bodies, types with ordinary representations, and ordinary `impl`
   blocks, plus invalid placement and duplicate markers.
2. Keep required external declarations on the existing verified binding
   path during this stage. A marker by itself grants no external capability.
   Verify that bodyless host syntax keeps working and a marked Lite
   implementation with no legacy handler compiles its ordinary body.
3. Verify and promote both seeds while maintained compiler sources still
   use syntax supported by the preceding seeds.

Adjacent `#host(...)` is attribute-argument syntax and is rejected.
A parenthesized distinct representation can follow `#host` after
whitespace or comment trivia. Represented types use their Lite
representation in pure mode. A provider for a represented type must
preserve its public field and cast semantics. An opaque provider needs
an explicit opaque contract.

### Stage 1.3. Mark maintained sources and gate builtin dispatch

1. Mark the inventories for functions, types, interfaces, conformances,
   and any other declaration kind handled as a builtin. Keep status on the
   declaring symbol through a selective rename or a barrel.
2. After coverage of the inventory, require the marker before entering
   builtin dispatch. Retire recognition of unmarked builtins. Keep the
   existing handling of already marked families behind the adapter until
   Phase 5 replaces it. Phase 5 owns removal of name and signature matching
   still used there to select an implementation.

**Exit criteria.** All inventoried builtins are explicitly marked. An
ordinary declaration triggers no builtin probe. A marked Lite declaration
without a handler compiles through its ordinary path, and required external
binding failures remain compile-time errors. Both selected seeds rebuild the
marked sources. Remaining implementation dispatch is tracked per family.

## Phase 2. Verify explicit preload and binding origins

Lite tooling is an ordinary project with an empty `$preload.lt` at its
project root. Project-root preload selection ends the lookup even when the
file is empty. Projects without that file fall back to `lib/$preload.lt`
in the bundled library.

### Stage 2.1. Apply project preload rules

1. Verify project-root selection and empty-preload adoption against the
   [preload isolation plan](#phase-2-verify-explicit-preload-and-binding-origins).
   The newer main checkout supplies the empty root preload and has removed
   the user `lib/core/` and `lib/type/` path exemptions. Reuse that work
   in the implementation baseline.
2. Make tooling resolve every type, function, constant, and interface from
   its declarations and explicit imports. Verify that an undeclared
   `Int` fails in empty scope and an explicitly imported `Int` resolves.

### Stage 2.2. Verify path independence and measure loading

[Preload provenance audit and measurements](lite://repo/compiler/reports/type-owned-declarations-baseline.md#stage-22-preload-provenance-audit).

1. Verify ordinary preload behavior for user modules in `lib/core/`,
   `lib/type/`, and other directories. Audit the remaining host-identity
   exceptions separately. Retire them where explicit package provenance,
   the selected preload, or the normal rules for building its dependency
   graph supply the corresponding decision. Preserve the bundled library's
   own preload environment through package ownership. Keep the distribution
   fallback available to user projects without a root preload, including
   projects with a `lib/type/` directory. Prevent the preload from adding
   an edge back to itself.
2. Measure source files opened, modules checked, and check time for the
   empty-preload tooling build and a project using the distribution
   fallback. Count provider loads separately once Phase 5 adds them.
3. Inventory the lexical `Int` and `Float` default helpers. Keep literal
   inference independent of name visibility as Phase 5 moves defaults to
   explicit type selection. In the standard library, `Int` resolves through
   `SignedInt` to `SignedInt64`; `Int64` is another alias of the same type.
   Type operations and capabilities belong to `SignedInt64`.

### Stage 2.3. Trace and cut type-library import cycles

1. Record the resolved dependency graph and capture current module reads,
   public exports, and conformance visibility. A scan of literal imports
   in the main checkout found one cyclic group of 11 modules under
   `lib/type/`. Verify the group in the compiler's graph, including the
   effect of preload and re-exports.
2. Start with ordinary contract edges. Pilot moving the dependency-free
   `Scalar` interface into `type/ops/scalar`. Re-export it from `type/ops`
   using a public selective import. Point `type/unit` at the contract
   module. Check that `type/ops` still exposes `Scalar`, verify the
   `Unit as Scalar` conformance, and confirm the `unit` to `ops` back edge
   is gone on both targets. Keep the host declarations in their current
   files for this pilot.
3. Record concrete edges separately, such as `List.counts` returning a
   `Map`, `Map.keys` returning a `List`, and text operations that use
   scalars and containers. Identify candidates for method modules and
   public entry modules. Schedule moves requiring barrel visibility in
   Phase 3 and host declaration relocation in Phase 5. Keep ordinary
   dependencies needed by declaration signatures, such as the type of
   `N` in `Array<T, N>` and `Simd<T, N>`.

**Exit criteria.** One contract edge has been cut and verified through
existing entry points. Remaining cycles have named edges and migration
dependencies. Removal of the cycle-specific compiler code comes after the
last dependent cycle in Stage 5.4.

## Phase 3. Unify selective aliases and barrel exports

The scoped-extension barrel work can be verified independently before a
library adoption slice needs it. Use the
[working and target examples](lite://doc/type-operations)
as the reference.

### Stage 3.1. Share alias registration

1. Pin the current behavior with a private explicit alias and a public
   property. Verify direct extension activation, explicit public namespace
   re-export through a barrel, and the absence of the property with only
   the owner imported.
2. Make each selected type export an ordinary local transparent alias.
   `{ Int }` binds `Int` to the resolved export, and `{ Word = Int }` binds
   `Word` to that same export. This applies to same-name imports as well as
   renames. Reuse the explicit type-alias path after resolving the target.
   Preserve the target's canonical identity, owner, and generic arguments.
   Keep the local alias in the importing module's scope. The module that
   declares an extension owns it and records the resolved target and any
   specialization. `pub` on the binding and `pub` on an extension remain
   independent. The visible extension applies through equivalent spellings
   of that resolved type.
   - The module graph resolves the export and local spelling. Feed the
     resolved target into the shared alias registration used for explicit
     aliases, so the import and declaration paths share duplicate checks,
     type resolution, `Self`, and scoped member attachment. Carry binding
     origin explicitly where authority checks need it. Today
     `resolveOwnedTypeOpTarget` uses a negative source offset to reject
     imported bindings. Distinguish a local selective alias from
     namespace-qualified and preload-only bindings at that check.
   - Select accompanying extensions by the resolved type and the barrel's
     public export set. Keep their original declaration identity when the
     local binding changes name. Replace the alias-operation name matching
     and key rewriting in `selectDestructuredExports` once the shared
     lookup covers those cases. Remove `renameAliasOpKey` and its frontend
     forwarding export when their last caller is gone. Keep the ordinary
     selection and renaming of non-type exports.
   - Compare explicit aliases with same-name and renamed imports on TS and
     C11. Cover private and public bindings, methods and properties, and a
     selected generic family and narrowed alias. Verify that members use
     the same `Self` and target type through all three forms. Verify that
     a local binding grants only scoped attachment authority. Confirm that
     all equivalent type spellings carry the same builtin marker, callable
     identity, and replacement selection when Phase 5 is available.

### Stage 3.2. Assemble and verify barrels

1. Enable unaliased `pub import` in ordinary modules. Use the public export
   collector to forward declarations and scoped extensions. Verify that
   two such imports can assemble the owner and the extension through one
   barrel. Check both namespace access and selective import of the
   assembled type. A separate direct import of the same extension
   contributes only once. For conflicting declarations in the same scope,
   report both source locations at compile time. Check the owner member
   against a colliding scoped extension and check a valid overload as a
   control. Cover re-export cycles and private bindings on both targets.
2. Exercise the numeric barrel example in the
   [module reference](lite://doc/modules-and-packages#import-expansion-and-re-exports).
   A selective alias of `Int` receives its public extensions from the
   barrel, including those re-exported from another module. Repeat with a
   renamed `Int` import. Make `Float` visible through another import or
   preload, then verify that selecting `Int` adds no `Float` extensions.
   Compare files opened separately from symbols made visible.
3. Add a diamond regression. On the current TS and C11 compilers, two
   branches forwarding the same `Token` type fail with a duplicate-type
   diagnostic. Giving `Token` a distinct local name from each branch
   succeeds. Unify repeated routes by original export identity and exposed
   name, including a shared module-namespace alias (`pub core := import "./core"`)
   forwarded through two branches and deduplicated by `(exposedName, canonical depPath)`
   in `publicExportKey` while keeping direct duplicate local `alias := import`
   rejections. Preserve intentional renames. Check a shared type, value,
   function, namespace alias, scoped method, property, and public conformance.
   Check a true collision (including two different modules under the same
   namespace alias) with both source locations and a valid overload with two
   candidates.
4. Verify facade visibility before splitting public library modules. Pin
   the current visibility of public `impl`s, which the loader collects
   through its transitive operation path. Require existing callers of the
   facade to see their conformances and require scoped extensions to obey
   the agreed import rules. Track any broader change to transitive
   conformance visibility as a separate language decision.

**Exit criteria.** A diamond contributes each original export once under a
given name and each visible extension or conformance once by declaration
identity. A public facade preserves the tested API on TS and C11.

## Phase 4. Resolve members through canonical type owners

Preserve associated-type behavior during this phase. Run the Phase 7 usage
inventory before designing the shared lookup in Stage 4. `Self` and receiver
work can proceed while that audit runs. A language-wide decision about
associated types can follow the inventory.

### Stage 0. Establish the current dot-access baseline

[TS and C11 type-member baseline](lite://repo/compiler/reports/type-owned-declarations-baseline.md#phase-4-type-member-baseline).

1. Verify the existing attached operation and static property tests and the
   associated-type projection cases. Include both a concrete associated
   type and a constrained generic projection.
2. Pin the current behavior for an attached alias, nominal record, and
   namespace import used through a type member. A prior TS bootstrap probe
   resolved a conformance-provided `Owner.Item`. Similar probes with direct
   declarations failed when accessing the member. Recheck on the seed
   revision used to start implementation.
3. Record module alias and re-export paths, how public attached symbols
   travel with a type, and the backend names of the migration candidates
   that participate in host signatures.
4. Before changing receiver classification, inventory type-attached
   functions whose first parameter repeats the owner spelling. Record
   current overload sets, type-qualified call sites, and any deliberately
   static uses. Identify the cases that would newly support instance
   calls and the cases that could produce an overload conflict.

[Associated-type tests](lite://repo/compiler/tests/codegen/phase18-hardening.test.lts) ·
[Type-operation tests](lite://repo/compiler/tests/codegen/type-operations.test.lts) ·
[Generic type-operation tests](lite://repo/compiler/tests/codegen/type-operations-generics.test.lts)

### Stage 1. Resolve bare and specialized `Self` under owner patterns

1. Bind bare `Self` to the matched owner specialization. Resolve
   `Self<...>` by applying arguments to the named owner family under the
   ordinary parameter and constraint rules. A nongeneric owner has no
   arguments to replace.
2. Test rebinding in parameters, results, and type references inside
   static property expressions. Cover changed type arguments, changed
   compile-time value arguments, a narrowed owner, and missing, extra, or
   invalid arguments. Extend the same checks to attached alias and
   distinct declarations in Stages 4 and 5.
3. Keep the owner-pattern requirement for attaching generic operations.
   Test the scoped spelling separately from the historical form where
   `Self<...>` on the right supplied owner binders omitted on the left.
   Check that precheck, full checking, and specialization all resolve
   the same type.

**Exit criteria.** `Self` and `Self<T, U, V>` denote the same type in
`TypeX<T, U, V>.member`, and changed arguments select the same type as
the explicitly named specialization on both targets.

### Stage 2. Classify receivers by resolved type identity

1. Use one receiver classification in function header prechecks,
   full checking, overload registration, and emission. Compare the
   first parameter against the attached `Self` before resolving a call.
2. Exercise all three equivalent receiver spellings, including a
   transparent alias. Check that instance and explicit-receiver calls
   select the same operation, evaluate the receiver and arguments once
   in the existing order, and preserve mutation grants and diagnostics.
   Cover cross-module imports and a distinct or differently specialized
   first parameter that remains type-qualified only.
3. Test overloads that become receiver operations under the new rule.
   Preserve existing explicit-receiver call sites, and report a
   declaration conflict where normalization makes signatures collide.
   Include function-value references and host-facing signatures in the
   compatibility checks.

**Exit criteria.** Both generated targets agree on receiver
classification. Existing type-qualified calls still select the intended
operation. Verify and promote the compiler seeds before converting
maintained source to the new forms.

### Stage 3. Remove redundant spellings from existing source

1. Migrate one module family at a time. Use bare `Self` for the current
   owner specialization everywhere on the RHS (with or without a receiver
   parameter, including static constructors and attached type or alias RHS).
   Prefer `Self<...>` for re-specializations of the same generic owner family
   (e.g., `List<T>.map` returning `Self<U>`, `Array<T, N>.map` returning
   `Self<U, N>`, `Mat<T, R, K>.mul` taking `Self<T, K, C>` and returning
   `Self<T, R, C>`, and `Mat<T, R, C>.transpose` returning `Self<T, C, R>`).
   Replace `Self<T, U, V>` or `TypeX<T, U, V>` with `Self` where resolved
   identity is the same, and keep explicit type names where a different type
   family is returned (e.g., `Array<T, N>.toList` returning `List<T>`).
2. Use receiver calls where they remove a repeated owner and preserve
   the selected overload, evaluation order, and mutation grant.
   Keep type-qualified calls where they select a particular operation
   or make the receiver or function-value use clear.
3. Apply the audit to maintained library, compiler, tooling, site, and
   sample sources. Update embedded fixture source and docs in the same
   migration slices. Keep focused coverage of the equivalent spellings
   and both invocation forms. Regenerate seeds through the bootstrap
   workflow.

**Exit criteria.** Each cleanup preserves TS and C11 behavior. Record
which source groups were checked and why any repeated owner spellings
that remain carry meaning.

### Stage 4. Collect and resolve attached aliases

1. Anchor every declaration (module-level, type-owned, and block-scoped
   inside `do { ... }`) to a canonical `DeclId` keyed by
   `(moduleKey, ownerOrScopeId, declAt)` rather than flat module-level
   `$alias:<mod>#<name>` or moduleless `"b" + blockDepth` keys. Store lexical
   bindings in one scoped symbol-binding table
   `(scopeId, localName, bindingOrigin, symbolKind, target, genericParams)`
   shared across direct declarations, selective imports, barrel re-exports,
   `do { ... }` locals, and aliases (types here, structured so non-type
   symbol aliases plug into the same table without kind-specific side-sets).
   Key scoped extensions by `(bindingScopeId, bindingDeclId, resolvedTargetPattern)`.
2. Reuse and extend the attached owner-pattern reader for type-declaration
   headers: owner pattern on the LHS (`TestType1<T>.SubType1 := ...`), member
   generic parameters on the RHS (`enum<U: Type> ...`, `record<U: Type> ...`,
   `distinct<U: Type> ...`, `alias<U: Type> ...`, consistent with `fn<U>` and
   top-level `alias<V>`), and multi-segment owner headers
   (`TestType1<T>.SubType1<U>.op := ...`) when attaching operations to nested
   types. Classify the right-hand declaration before building the member, and
   collect type members during declaration discovery (both at module scope
   and inside `do { ... }` blocks) using one canonical `TypeMemberDecl` entry
   from both precheck and full checking.
3. Store the `DeclId`, `scopeId`, owner match, owner parameters, member name,
   member generic parameters, visibility, declaration location, and RHS
   target. Carry public type members through module exports and preserve
   their original `DeclId` through imports and re-exports (including diamond
   deduplication). An imported module qualifier and a type member access each
   retain their ordinary visibility rules.
4. Resolve qualified paths one segment at a time in a shared semantic
   resolver used by type expressions (`parseTypeAtomWithSeen` /
   `canResolveTypeAt`), the expression checker, and tooling. When a member
   declares its own generic parameters (`<U>`), parse `<MemberArgs>` after
   `.Member`, validate arity and constraints on the member parameter list,
   and apply two-stage substitution (owner parameters `<T>` first, then member
   parameters `<U>`), preserving cycle detection across chained parameterized
   aliases. Supply conformance-selected projections as a distinct candidate
   source for paths such as `T.Item`, preserve their current semantics, and
   diagnose ambiguity at the relevant segment. Use the same resolver for
   non-failing queries.
5. Run a nongeneric alias pilot, a generic alias pilot, and block-scoped
   attached alias checks. Check direct use, a module-qualified owner, a
   selective import of only the owner, and a narrowed alias. Verify that the
   selective import gives qualified access to public members and keeps
   private members inaccessible. Include alias RHS forms for tuples, unions,
   callable types, and references to the outer `Self`, plus both:
   - Top-level `TestType1<T>.SubType1 := enum<U: Type> ...` with
     `TTST1 := alias<V: Type> TestType1<V>.SubType1<List<V>>` normalizing
     identically to `TestType1<Int>.SubType1<List<Int>>`.
   - Block-scoped `do { TestType2<T>.SubType2 := enum<U: Type> ...; TTST2 := alias<V: Type> TestType2<V>.SubType2<List<V>>; ... "hi" }`,
     plus two sibling `do` blocks reusing the same local names to verify no
     cross-block collision and no leak outside `do`.

**Exit criteria.** An attached alias denotes exactly its backing type on both
targets. Existing associated types, enum cases, static constants, instance
methods, and free functions still resolve. Add rejections for private and
unknown members, alias cycles, and ambiguous projections.

[Declaration collection](lite://repo/lib/lite/compiler/frontend.lt) ·
[Type resolution](lite://repo/lib/lite/compiler/frontend-types.lt) ·
[Module graph](lite://repo/lib/lite/compiler/modules.lt)

### Stage 5. Declare nominal types and interfaces under owners

1. Route attached `record`, `enum`, `distinct`, and `interface` declarations
   (both at module top level and inside `do { ... }` blocks) through the
   ordinary checking and layout logic. Bind the attachment owner first, then
   use the declaration's ordinary lexical binding rules for its body and
   representation expressions. Preserve the full source path for diagnostics
   and assign each declaration a two-stage canonical nominal identity
   `(moduleKey, scopeId, ownerCanonicalId, declAt, memberName)` carrying both
   owner and member specializations (so `TestType1<Int>.SubType1<String>` is
   distinct from `TestType1<Float>.SubType1<String>`) in emitted type and
   operation names.
2. Resolve a member's own generic arguments after resolving its owner.
   Exercise captured owner type arguments, unused owner parameters,
   independently declared member parameters, and supported owner
   compile-time value arguments. Verify constraints and arity on the
   component that owns each parameter list.
3. Handle an attached interface's `Self` as the implementing type. Keep
   outer parameters available in its signatures. Verify that a concrete
   type can implement the resolved nested interface using ordinary
   conformance rules.
4. Exercise nominal identity across module, block (`do { ... }`), and alias
   paths (`TestType1<Int>.SubType1<List<Int>> == TTST1<Int>`) and across
   distinct owner and member instantiations. Prevent block-scoped attached
   types from colliding across sibling `do` blocks or leaking/escaping out of
   their enclosing `do` block. Keep recursive construction and storage
   checking on the existing type-layout path.

**Exit criteria.** Example declarations for each supported form compile on
both targets and follow the existing layout, compatibility, and conformance
rules. Incorrect bounds, missing or surplus arguments, self-referential
aliases, and illegal recursive layouts produce the appropriate diagnostics.

### Stage 6. Use type members from expression and tooling paths

1. Verify the common lookup from record construction, enum construction and
   patterns, casts, and type-qualified operations. Cover
   `module.Owner<T>.Member<U>` and an operation attached to that type.
   Bind its receiver `Self` to the nested type and check mutation grants
   and overload resolution through that owner.
   Cover `Option<Self.Entry>` in an owner method signature and
   `Self.Visitor<String>` where the member takes its own argument.
   Verify that these select the same members as the fully qualified
   spellings.
2. Keep bare and narrowed aliases on the same canonical lookup path.
   Include a public re-export of the owner and an alias that references an
   imported type by module qualifier. Verify that a caller importing only
   the owner can use and implement an aliased interface, and that a caller
   importing the original interface observes the same conformance.
3. Update the standalone checker, formatter, documentation extraction,
   and affected editor grammar. The documented name should use the
   owner-qualified spelling, with a link to an existing declaration where
   a type member is an alias. Add examples once the generated compilers
   can run them.
4. Use compiler resolution for member completion and Go to Definition.
   Apply the current file's import visibility, the resolved owner and its
   arguments, and the cursor context. For example, completion at
   `IntPriorityQueue.` should list `Entry` as `PriorityQueue<Int>.Entry`
   with the applicable type-qualified operations and constants in an
   expression. In a type annotation, offer type members. At an instance,
   offer fields and instance operations. Go to Definition should reach the
   member declaration through a narrowed alias or a barrel. Prototype the
   query on an unfinished dot expression and measure editor latency before
   choosing how to cache or refresh compiler state.
5. Support general non-type symbol `alias` declarations (functions,
   values/constants, modules, and owned members) on the Stage 4 unified
   scoped symbol-binding table once type members are verified on both targets,
   without re-introducing kind-specific alias side-sets.

**Exit criteria.** The supported type path produces the same resolution
in annotations, construction, and subsequent dot operations. Failed
or inaccessible member lookup reports the right path segment. TS and
C11 emit the expected type and normal direct operations.

[Expression resolution](lite://repo/lib/lite/compiler/frontend-expr.lt) ·
[Import and re-export tests](lite://repo/compiler/tests/codegen/destructured-imports.test.lts)

### Stage 7. Adopt the feature in library slices

1. Introduce `Interner.Stats` as an attached alias to `InternStats`.
   Verify direct use and construction through an imported owner. When
   the nominal declaration path is ready, move the declaration under
   `Interner` and keep `InternStats` as a compatibility alias.
2. Introduce `PriorityQueue<T>.Entry` and verify that `pop` and `peek`
   produce the same type through the public member and the existing
   `PQEntry<T>` export. Cover a narrowed owner such as
   `IntPriorityQueue` and a caller-local alias such as `StringEntry`.
   Check that values and function signatures agree across qualified,
   public alias, and local alias spellings. Keep the old source spelling
   working during adoption.
3. Pilot `Surface.FrameInput` and `Surface.Vitals` as attached aliases to
   existing records. Confirm host-signature identity and the worker's
   callback contract before considering a nominal declaration move.
   Measure ABI and code generation for that move in a separate change.

[Interner](lite://repo/lib/ds/intern.lt) ·
[Priority queue](lite://repo/lib/ds/heap.lt) ·
[Surface and host callbacks](lite://repo/lib/gfx/surface.lt)

## Phase 5. Replace builtin recognition and lowering

Begin after explicit marking in Phase 1. The lookup and replacement rules
below govern this transition. Use the
[builtin provider plan](#phase-5-replace-builtin-recognition-and-lowering)
for the existing dispatch inventory, typed contracts, effects, and backend
migration details. Use canonical resolution from Phases 2 and 3 for the
alias and preload acceptance cases.

### Stage 5.1. Discover and bind required providers on demand

1. Derive the provider location from the owning package and the canonical
   package-relative path of the declaring source file. Mirror the full
   path under the package's `builtin/` directory. For example, use
   `builtin/lib/x/y.lt` for `lib/x/y.lt`. Mirroring the full path gives a
   separate location to a declaration in `x/y.lt`. Carry package ownership
   from source-module resolution, including for packages without a local
   preload. A move updates ordinary module references and moves the
   mirrored provider with its source.
2. Define one typed binding protocol for the file. A binding names the
   resolved declaration and its contract. Overloaded functions need the
   matching signature and an `impl` needs the specific conformance. Carry
   canonical types or generic patterns, passing modes, and any required
   layout and ABI facts. A formal parameter rename preserves a match when
   its public call label and contract stay the same. Derive authority to use
   native or compiler capabilities from package provenance and the verified
   binding contract.
3. Collect declaration identities, generic parameters, and signatures before
   binding implementations. A provider may refer back to a published header.
   Layout, operation bodies, and computed constants can require additional
   resolution. A provider can use an associated constant value such as
   `SignedInt1.BIT_SIZE` once its dependencies resolve independently of the
   active binding. Load provider binding files only through binding
   resolution. Keep ordinary imports and re-exports on the source API
   side of this boundary.
4. Resolve mode before opening a provider. On semantic demand for a selected
   external binding, validate it before checking or lowering work that needs
   it. Track active requests by resolved declaration, binding contract, and
   specialization in the current build environment and target. A repeated
   active request is a compile-time dependency cycle. Report the chain
   immediately. Keep this check separate from provider-file caching so
   several declarations can share one file. Reuse completed binding
   decisions for checking, evaluation, and emission.
5. Pilot a bodyless function with an existing linked handler, then a
   mutable generic function such as `List.setAt`. Exercise the ordinary
   check and compile entry points. Report a missing provider file, missing
   or duplicate binding, incompatible contract, and unavailable required
   target as focused compile-time errors. Use declaration locations and
   the provider path in diagnostics where relevant. Verify a provider can
   read its target header and that two dependent bindings can share a file.
   Check a nested generic layout whose inner specialization uses the same
   declaration. Reject self-demand and a cycle spanning two bindings,
   including a constant initializer that needs the binding it helps resolve.

### Stage 5.2. Select builtin, pure, and replacement implementations

1. Define how a `#host` declaration exposes its implementations. Record
   whether it has a Lite body alone, a separate builtin binding plus a Lite
   alternative, or a required binding with no Lite alternative. Carry the
   same information for type representations and interface implementations.
   The marker identifies builtin participation. The declaration facts
   identify which implementation inputs are needed.
2. In default `builtin` mode, select the declaration's builtin
   implementation. In `pure` mode, select its Lite alternative when one is
   declared. A Lite-only declaration uses its Lite implementation in both
   modes. A required external binding stays required in both modes. Resolve
   mode once for the original declaration using the existing precedence
   of declaration over module over project over default. Replace legacy
   spelling-based selector validation with ordinary resolution as each
   family migrates.
3. Read a provider only if the selected implementation needs its binding.
   A soft builtin whose pure implementation is selected skips its builtin
   provider. A Lite-only declaration skips its provider in both modes.
   An unavailable selected binding fails during compilation. Mode selection
   comes from the declaration and build configuration, with provider reads
   driven by that result.
4. Resolve any explicitly configured replacement to the original `#host`
   declaration once. A permitted replacement substitutes for its builtin
   binding in builtin mode and uses the same typed contract. Selecting a
   declaration's supplied pure alternative is part of ordinary mode
   selection. Reject conflicting replacements and attempts to replace a
   fixed builtin during checking.
5. Pilot a dual implementation such as `SignedInt64.toText` and a fixed
   declaration. Verify default builtin mode, explicit pure mode, a permitted
   replacement, and rejection of missing, incompatible, or forbidden
   selections. Check a project-wide pure setting with a declaration-level
   builtin override. Compare direct, aliased, renamed, and re-exported
   calls, including compile-time evaluation where supported. Use the same
   effective implementation for checking and lowering.

### Stage 5.3. Migrate by family and retire dispatch adapters

1. Move each coherent family through checking, compile-time evaluation,
   TS, and C11. Include host type representations, marked Lite types,
   interfaces, and specific implementations as their contract support
   becomes available. A replacement supplies the original declaration's
   contract. A different nominal type enters scope as a separate declaration.
2. Preserve existing linked handlers where they serve migrated bindings.
   Remove each family's old name, path, and serialized signature matches
   after it passes parity and has migrated its consumers. Finish removing
   the legacy adapter after the last family. Compiler-specific algorithms
   may remain behind explicit typed capabilities.
3. Make literal default selection explicit. Resolve configured integer and
   float types to declarations through ordinary lookup. The literal policy
   adds no implicit name binding. Cover contextual literals and a required
   default that is absent. Bind an unrelated type locally as `Int` and check
   that the configured default still controls untyped integer literals.
   Inventory custom preloads using lexical `Int` or `Float` to set literal
   defaults, provide their explicit migration path, then delete those
   spelling checks. Verify a custom provider can compile numeric code
   without loading the standard integer declarations.
4. Check numeric identity separately from literal defaults. `Int`, `Int64`,
   and a renamed `SignedInt64` import must select the same overload and
   provider for the same arguments. Verify that the backend representation
   follows the resolved declaration and that diagnostics still show a
   meaningful source type name.

### Stage 5.4. Verify host declaration relocation and finish cycle cuts

Apply these steps as families meet their facade and provider gates.

1. After the Stage 3.2 facade checks and a typed host binding pilot, move
   one `#host` type declaration and its mirrored provider together. Retain
   the original public module path as an entry point. Verify namespace and
   selective imports, bound operations, and conformances. Compare TS and
   C11 behavior and layout against the original declaration.
2. Apply the two pilots to the remaining cyclic groups from Stage 2.3.
   Have declaration modules import their declaration dependencies directly.
   Put cross-type methods and conformances above the declarations they use,
   and expose them from public entry modules where the existing API includes
   them. Check that extracting a companion actually reduces the dependency
   graph for its narrow callers before treating it as a loading improvement.
3. Verify that the bundled type-library import graph is acyclic. Remove
   `shouldDeferTypeCycleDep` and `collectCycleHostTypeExports` once the
   compiler builds and the library entry points work without them on both
   targets. Retire host module and type-name binding tables through the
   provider parity checks in Stage 5.3.

### Stage 5.5. Verify loading, cache behavior, and bootstrap

1. Check that an empty-preload program with no selected external
   implementations opens zero provider files. A self-contained Lite-only
   builtin also opens none. Exercise a dual declaration in both modes.
   Default mode opens its provider when needed and pure mode compiles the
   alternative without opening that provider, including when that provider
   is absent. Two needed bindings from one module open one provider file.
   Identically named modules in different packages use separate providers,
   including through barrels and renamed imports.
2. Record selected providers, implementation dependencies, and effective
   selections in build provenance. Exercise a warm build after editing a
   provider and after adding, changing, or removing an explicit selection.
   Verify independent targets and builds cannot reuse stale bindings.
   Compare provider file reads, ordinary module reads, and elapsed checking
   time separately. Benchmark hot paths where emitted lowering changes.
3. Rebuild Lite tooling as a project under the same discovery and selection
   rules. Verify both bootstrap chains and the standard and alternate
   environments. Existing handlers can remain linked for this transition.
   Loading new executable compiler handlers can be implemented later using
   the same typed binding boundary.

**Exit criteria.** Provider lookup follows the effective implementation.
Ordinary declarations and selected Lite implementations skip provider
lookup for themselves. Selected provider bindings resolve on demand and
generated code uses direct lowering. A new provider using existing
capabilities needs no edit to central compiler or tooling dispatch.

## Phase 6. Consolidate indexing and borrowed-slice rules

### Stage 6.1. Resolve index operations once

1. Inventory read, write, and compound assignment paths for the reserved
   `$getIndex` and `$setIndex` hooks, interface contracts, and intrinsics.
2. Share resolution of the selected operation, receiver mode, index type,
   and element type. Route existing hooks through that result during
   migration. Delete superseded hook branches after contract adoption.
3. Verify builtin and user-defined receivers, invalid signatures and
   mutation grants, bounds behavior, and single evaluation of the receiver
   and index during compound assignment on TS and C11.

### Stage 6.2. Remove module-based borrowed-slice exceptions

1. Identify each declaration relying on the core Slice host-module
   exception. Record its authority and the lifetime promised to callers.
2. Express that authority through an explicit declaration contract and
   share the check between header discovery and full checking.
3. Verify allowed returns and reject an unauthorized return. Move or
   rename a declaration while preserving its binding and contract, then
   remove the old module-identity check after parity.

## Phase 7. Audit associated-type usage

### Stage 7.1. Inventory, compare, and decide

1. Separate maintained compiler and library uses from tests and examples.
   Record uses of concrete and generic projections, defaults, bounds, and
   cross-module conformances.
2. Use `Arena<T>` for the arena design. Compare explicit generic
   parameters with each remaining associated-type use, including call-site
   inference, compatibility, and constrained generic callers.
3. Decide whether to retain language-wide support after the comparison.
   If retained, use resolved conformance data for projection and share
   qualified path traversal where appropriate. If removal is approved,
   migrate verified callers before deleting syntax, metadata, resolution,
   and tests. Owner-declared companion types keep their own lookup.

## Phase 8. Replace playground coupling and verify editor tooling

### Stage 8.1. Publish an explicit playground runtime contract

1. Inventory emitted-text rewriting and generated symbol discovery,
   including the TS entry point and audio drain. Define a stable entry
   point and explicit capabilities in compiler output or its generated
   wrapper.
2. Migrate the producer and worker together. Remove mangled-name scans
   after the integration works with changed internal symbol names.
3. Run Audio Chime with namespace, selective, and renamed imports. Run a
   sample without audio and verify ordinary startup and shutdown.

### Stage 8.2. Verify semantic editor queries

1. Use the member lookup and completion work in Phase 4. Check narrowed
   aliases, barrels, and visibility in type, expression, and instance
   positions. Verify Go to Definition reaches the source declaration.
2. Measure completion latency on unfinished code before choosing how to
   cache compiler state.

Phase 1 starts the implementation. The provider pilot can proceed after
marker adoption and package ownership resolution. The type-library graph
and associated-type inventories can start after the initial baseline. The
ordinary contract pilot can use existing selective re-exports. The first
host declaration move uses the Phase 3 facade gate and the typed provider
pilot. Run the associated-type inventory before the shared member resolver.
Indexing uses the provider work where it lowers intrinsics. The playground
audit can proceed after the baseline, and editor verification follows the
member resolver.

## Final verification

Keep language support, generated seed promotion, and source adoption
independently reviewable. Establish a working dual-target bootstrap before
using new syntax in compiler or library sources. Run focused admission and
rejection cases and `./bin/lite test --fast` during implementation. Before
closing the feature, run `./bin/lite test --full`,
`./bin/lite bootstrap verify`, `./bin/lite corpus-parity`, and any affected
editor and playground checks. Record commands, cases, and results at each
stage. Verify associated-type behavior and public compatibility against
the same seed revision used for the migration.

[Compiler development rules](lite://repo/.agents/rules/compiler-development.md) ·
[Bootstrap workflow](lite://doc/compiler/bootstrap-readme)
