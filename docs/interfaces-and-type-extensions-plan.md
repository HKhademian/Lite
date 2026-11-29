# Interfaces and type extensions implementation plan

**Status.** Implementation plan, 2026-11-28. The examples and named cases below
describe the intended work. The new forms are pending compiler support. The
[interface specification](lite://doc/composition-and-interfaces) owns the
selected contract for bare interface values, shared interface operations, and
type-side requirements. The [type operations reference](lite://doc/type-operations)
describes the forms already available, including scoped alias extensions.

## 1. The programming model

Use ordinary type annotations and dot operations to state what a program needs.
An interface lets the compiler derive an open family of implementations.
A union gives it a closed set of alternatives. An alias names either expression
without changing type identity. A type-attached declaration gives those types
an operation or a property whose body the author writes once.

Keep these questions independent:

- **Which types are admitted?** A concrete type gives one identity, a union
  lists alternatives, and an interface requires explicit conformance.
- **Which operation does the call name?** The declared contract, receiver,
  and visible extensions determine lookup. Resolve the operation before
  choosing a storage or dispatch strategy.
- **Which value can reach this use?** Use flow facts to decide whether a direct
  call, a finite set, or open implementation selection is needed.
- **Which facts are available when?** Owner and interface arguments can already
  be known at compilation. A conformance can provide other facts. Instance
  state and open provider selection can be runtime inputs.

A declaration such as `runStage := fn(s: Stage) { ... }` exposes one API. Calls
with known concrete stages can specialize. Calls with uncertain stages can use
a tagged representation or the shared dispatch entry. The caller can combine
these uses without the API author predicting their mix.
`fn(a: Stage, b: Stage)` admits independent implementations. A named
constraint such as `fn<S: Type<Stage>>(a: S, b: S)` can require the same
concrete type for both arguments.

`KnownAnimals := alias Cat | Dog` fixes its members in the type expression.
`Animal := interface { ... }` admits types through their visible conformances.
Both can expose shared operations such as `Animal.instanceOp` and type-side
properties such as `Animal.CONST_VAL` using the same declaration shape.
The spelling of the call can stay the same when its representation changes.

## 2. Conformance and the type-side API

The interface declares methods that an `impl` must supply or inherit from an
interface default. A signature with a receiver describes the instance API. A
signature without an instance receiver describes the implementing type's API.
Type parameters are in the interface header. For example:

```text
Codec := interface<T: Type> {
    fromValue: fn(value: T): Self;
    value: fn(self: Self): T;
};
```

`Codec<Int>` fixes the input and output value type. Within
`fn<C: Type<Codec<Int>>>(value: Int): C { C.fromValue(value) }`, the result
`Self` is `C`. A known implementing type permits a direct call.
`Codec<Int>.fromValue(value)` has no selected implementing type. A caller
that needs runtime choice can supply a typed factory. A runtime reference to
an implementing type and its construction permissions need their own contract.

Use target-first `impl Target as Interface` as the final spelling. The
current interface-first form is a temporary bootstrap and source-migration
bridge. The spelling change preserves ownership, lookup, and lowering.
Inline and bodyless forms must both match required receiver kind,
arguments, permissions, result and declared dependencies. Defaults can
use the declared interface requirements and their lexical scope.

A conformance has one identity for each resolved interface instance and
concrete target. Two implementations may coexist for distinct instances such
as `Codec<Int>` and `Codec<String>`. Reject overlapping implementations of the
same pair, including overlaps between a generic pattern and a concrete case.
An inherent method or an unrelated interface with the same spelling must
leave calls through the selected interface unchanged.

**Ownership decision before migration.** The spec's draft permits only the
declaring owner of the resolved target to provide its conformance. The current
compiler permits either side to own an implementation. Inventory the affected
cross-module and standard conformances, including `Index` and `IndexMut`,
before adopting the tighter rule. An alias leaves ownership with its resolved
target. Permission to spell a legitimately owned target through an alias
remains open. A locally owned record or distinct wrapper can provide its own
conformance. Extension visibility does not confer conformance authority.

## 3. One declaration shape for type operations and properties

### Generic owners

The proposed owner pattern on the left introduces parameters and inherits
their kinds and bounds from the type or alias declaration. The right side
uses them directly. The owner pattern works the same way for instance
functions, static functions, and compile-time properties.

```text
FVec := alias<N: Int> Vec<Float, N>;

FVec<N>.size := fn(v: Self): Int { N };
FVec<N>.zeroed := fn(): Self { z: Self; z };
FVec<N>.DIM := comptime { N };
FVec<N>.toVec := fn<T: Type<Number>>(v: Self): Vec<T, N> { ... };
```

At `FVec<3>.DIM`, the owner supplies `N = 3`. In the corresponding function
bodies `Self` is the resolved `Vec<Float, 3>`. The same declarations apply
to `Vec<Float, 3>` where the extension is visible. To restrict an operation
to a subset of a generic family, define the restriction on an alias first.
The attachment inherits owner constraints, while a function's own header
can introduce additional independent parameters such as `T` in `toVec`.
An attached `comptime` block has no generic header and reads its owner
parameters from the enclosing declaration.

Keep current receiver-driven forms such as
`Vec.lengthSq := fn<T: Type<Number>, N: Int>(v: Self<T, N>): T { ... }`
working during rollout. Migrate these owner-binding declarations to the
uniform owner pattern before removing the bridge. Ordinary generic functions
and method-only parameters still use `fn<...>`. See the
[generic parameter rules](lite://doc/generic-notation).

### Closed union owners

An extension can be written once over a set of types:

```text
OwnedTypes := alias T1 | T2 | T4 | T19;

OwnedTypes.zeroed := fn(): Self {
    z: Self;
    z
};

(T1 | T2).commonOp := fn(v: Self): Int { ... };
```

For `T4.zeroed()`, `Self` is `T4`. The compiler can parse and register the
declaration once and emit bodies only for the concrete instantiations the
program reaches. If only `T4.zeroed()` and `T19.zeroed()` are used, the
feature adds no required runtime body for `T1` or `T2`. Validate promised
member cases even when their bodies will not be emitted, either by checking
each applicable case or proving a common constraint once.

An actual `T1 | T2` value can also call `commonOp` with the whole union as
`Self`, provided that body is valid for the union. It can receive the
existing tagged value directly. A method can inspect the tag within the
body. A union specialization cannot silently pick a default member for
`z: Self`. Apply the [existing zero and member-choice rules](lite://doc/union-zero).
Check the whole-union use separately from the promised member cases. A
body that works only for the whole union may need a separate way to declare
its domain. That syntax and application to partial union subsets are open.

The same lookup family should cover type-side operations and constants.
For `Number := alias Floating | Integer`, the planned member extension
makes `x.instanceOp()`, `Float32.staticOp()`, and `Float32.constVal` work
where the corresponding extension is visible and valid for `Float32`.
The resolved union determines the set. Its alias spelling adds no members,
runtime representation, or separate operation identity.

### Open interface owners

An interface-level operation or property supplies a shared definition.
Requirements inside the interface ask each implementation to supply a fact
or operation. Keep the two ownership roles visible:

```text
Block := interface<N: Int> {
    remaining: fn(self: Self): Int;
};

Block<N>.DIM := comptime { N };
Block<N>.capacity := fn(block: Self): Int { N };
```

`Block<64>.DIM` is defined from the interface arguments alone. `capacity`
has one shared body that can specialize for a known concrete implementer or
use a shared entry for an open interface value. The shared body is checked
against the interface contract. A type-side requirement returning `Self`
still needs the chosen concrete implementer.

### Lookup decisions to settle before enabling new domains

Reuse current lexical visibility for scoped alias extensions as the baseline.
An import of a foreign nominal type by itself must not pick up arbitrary
extensions from another module. The first implementation should reject
collisions that remain after normal overload resolution. It must give the
same answer when import or implementation order changes. An explicit
interface view resolves through that contract. Aliases of the same resolved
domain participate in the same collision checks.

Before admitting programs with overlapping extensions, settle whether an
inherent operation wins, whether a strict subset such as `Floating` outranks
`Number`, and how to qualify a call or property when the overlap is
intentional. Include instance methods, static methods, and properties in
the decision. Keep explicit `impl` ownership separate from extension
activation and keep conformance selection separate from operation overloading.

## 4. Facts and guarantees provided by implementations

Use the weakest mechanism that gives the caller the required information:

- **Interface arguments** are part of the type contract. For `Block<64>`,
  `N = 64` is known even if the concrete provider is selected at runtime.
  This handles type and value parameters without a new associated-type
  declaration inside the body.
- **Per-implementation compile-time facts** could require each conformer to
  supply a typed constant such as `ALIGNMENT`. A shared `Block<N>.DIM` has one
  definition, while conformers can each supply a different alignment.
  Resolve a known implementation's fact at compilation. Expose facts to
  runtime interface use only through a runtime-visible requirement, such
  as an accessor or optional implementation-table data. The static-only
  declaration spelling and runtime exposure mechanism are open.
- **Runtime requirements** such as `block.remaining()` depend on the
  receiver. Resolve them through the selected contract and lower them
  according to the call site.
- **Validated guarantees** can follow from checking an implementation's
  compile-time facts. For an alignment contract, a validator could require
  an `Int` greater than zero with exactly one set bit. The check belongs to
  conformance admission, where failure identifies the implementation and
  the requirement. The validation form and evaluation limits need a
  separate decision before implementation.

Signatures enforce type, access, and callable dependencies. Laws such as
“allocation never occurs” require a checkable contract or existing language
mechanism before callers can rely on them as compiler guarantees. Keep
plain documentation promises distinct from enforceable invariants.

## 5. Lowering interface values

Compiler discovery of the available `impl`s gives a pool of conformances.
The possible concrete types of a value come from the program's data flow
and the boundaries it crosses. An interface is open in the source
language. Use the [shared match coverage rules](lite://doc/match#shared-coverage-for-enums-unions-and-interfaces)
for enums, unions, and interface values.

| Knowledge at the use | Representation and call |
| --- | --- |
| One proven concrete type | Use its normal representation where possible. The selected method or shared body specializes to that type. |
| A proven finite set of reachable types | Use tagged storage when needed. Lower to a tagged shared body or route to the applicable specializations with equivalent observable behavior. |
| Open runtime choice | Use a shared entry with a receiver and the selected implementation's table. Borrow where the receiver lifetime is known to cover the use. |
| One proven type after a write to an existing tagged slot | Keep the slot layout. Select the payload's known concrete path and call directly. |

A `var` assignment can change the flow facts without changing the declared
interface or the slot layout. Merge facts at joins. Invalidate facts when a
permitted caller-location write can change the stored concrete type. Preserve
argument evaluation order, access grants, borrow durations, moves, copies,
cleanup, and context propagation in each lowering. Keep borrowed and owned
representations explicit in compiler data. Owning open slots, returns,
containers, escaping callable values, and fixed ABI boundaries require
separate lifetime and representation contracts.

For a proven concrete ordinary Lite call, require **zero interface dispatch
overhead**. The generated call and receiver passing should have the same
shape as the equivalent concrete code before host optimization. Require
no added box, interface object, lookup or runtime conformance check. The
operation's arithmetic, bounds checks, context work, and ownership operations
still apply. Reuse reachable specializations and report code-size changes
separately from call cost. A finite or open call can pay for its actual
dispatch. For borrowed open C11 values, reuse the existing receiver and
static table model where possible. In TS, share tables and adapters where
observably equivalent. Measure wrapper construction and runtime setup in
both targets before claiming allocation or throughput guarantees.

## 6. Current-to-proposed language changes

Use a temporary compatibility bridge for each source form selected for
replacement. Add the new form, migrate maintained callers and compiler
sources, then remove the old form from the compiler and tooling.
Each retirement needs TS and C11 rejection cases and a clean inventory
of live uses. Preserve forms that still express a distinct supported
contract until their disposition is decided.
In the examples below, **Today** describes the current compiler and
**Change** describes the proposed increment. The
[prototype checks](#prototype-checks) record which boundary cases were
actually tried.

### 6.1 Generic binders and `Self`

**Today.** The declaration head names a type or alias directly. The
`fn<...>` on the right introduces generic parameters. The receiver
`Self<T, N>` connects those parameters to the owner of an instance method.
A static constructor can use `Self<T, N>` in its result, and a fully
specified call such as `Vec<Float, 3>.zeroed()` binds the owner arguments.
The [current vector source](lite://repo/lib/math/vector.lt) contains both
forms. On a local vector with `T: Type, N: Int`, `fn<T, N: Int>` succeeds
and `fn<T, N>` fails with “expected comptime Int value, got N” at
`Self<T, N>`. Inferring the kind of a type parameter and inferring the
kind of a value parameter are separate cases.

```text
// Today, owner parameters are declared on the function.
Vec.lengthSq := fn<T: Type<Number>, N: Int>(v: Self<T, N>): T { ... };
Vec.zeroed := fn<T: Type<Number>, N: Int>(): Self<T, N> { ... };

// Proposed, the owner pattern declares both parameters.
Vec<T, N>.lengthSq := fn(v: Self): T { ... };
Vec<T, N>.zeroed := fn(): Self { z: Self; z };
```

**Change.** Parse the declaration head as an owner pattern before processing
the initializer. Resolve the family and bind each pattern name to the
corresponding declared parameter, inheriting its kind and bounds. In the
example, `T` is a type constrained by `Number` and `N` is a compile-time
`Int`. The declaration is checked with those symbolic parameters. Concrete
values arrive when the operation is selected. Bare `Self` denotes the
matched, fully applied owner. Use the ordinary first-parameter rule for
instance versus static operations.

A function can still add its own parameters on the right. In
`FVec<N>.toVec := fn<T: Type<Number>>(v: Self): Vec<T, N> { ... }`, the
receiver or qualified owner binds `N`. Call inference or an explicit
method argument binds `T`. A static operation resolves its owner from the
type qualifier by the same rule. Keep ordinary function-only binders and
accept the existing receiver-based owner form during the bridge. For the
new owner-pattern form, report
duplicate or unbound names and reject an attachment-local constraint that
would silently narrow the owner family. Declare a narrowed alias first.

### 6.2 Transparent aliases and scope

**Today.** `FVec := alias<N: Int> Vec<Float, N>` and
`FVec2 := alias FVec<2>` already work. A local concrete alias can attach a
scoped operation, so `FVec2.dim := fn(v: Self): Int { 2 }` is available on
a matching `Vec<Float, 2>` in that scope. This is already established
[alias operation behavior](lite://doc/type-operations#scoped-aliasop-static-properties-and-foreign-type-isolation).
A generic alias can also attach an operation today by binding its
parameter on the right:

```text
FVec.dim := fn<N: Int>(v: Self<N>): Int { N };
```

**Change.** Let the same scoped extension use the entire alias family
with `FVec<N>.dim := fn(v: Self): Int { N }`. Use two pieces of information
during resolution. The resolved type pattern controls applicability and
specialization, and the declaring module controls extension visibility.
Expanding this alias fixes the first `Vec` argument to `Float` and exposes
only its dimension as a binder. Access through `FVec<3>` or the equivalent
`Vec<Float, 3>` must find the same operation wherever it is visible. A
consumer that imports only `Vec` keeps its existing lookup. Canonicalize
equivalent alias patterns for overlap checks. The alias grants no new
conformance authority and creates no fresh type identity.

### 6.3 Union values versus union extension domains

**Today.** `Either := alias A | B` names a normalized union. It can already
store either member, and a type test or pattern can narrow the payload.
`Either.pick := fn(): Self { A { x = 7 } }` already works as a
qualified operation on the union alias. The tested instance method
`Either.get := fn(v: Self): Int { ... }` also works on the whole union
returned by `Either.pick()`. A concrete property such as
`Either.DIM := comptime { 2 }` works too. Those forms leave member
lookup unchanged. `Either.zeroed := fn(): Self { ... }` does not add
`A.zeroed()`. The unaliased declaration head `(A | B).zeroed` needs new
parser and type-checking support.

The [selected union initialization rule](lite://doc/union-zero) requires
an explicit member choice for a bare multi-member union. The current
compiler diverges from that rule in a probe with `v: A | B;`. TS and C11
both compile it. The TS artifact initializes `A` and prints `true false`
for the two membership tests. The C11 artifact initializes an empty
discriminator and prints `false false`. Reconcile this behavior before
using whole-union zeroing as a feature example.

**Change.** Recognize both `Either.op` and `(A | B).op` as extension
declarations over the same normalized domain. A concrete member call
binds `Self` to that member. An actual whole-union call can bind `Self`
to the union and pass the tagged value to one body. Decide `Self` during
source-level resolution. An optimization that proves the active payload
may simplify that body while preserving its meaning. A call that is
already narrowed by the language's flow rules can select the concrete
member operation. Keep a whole-union body and any member bodies as
separate specializations of one declaration. Type-check the applicable
members and emit only reachable versions.

For example, `(A | B).zeroed := fn(): Self { v: Self; v }` can define
`A.zeroed()` and `B.zeroed()` when both are zeroable. The selected union
zero rule still governs a call with `Self = A | B`. Likewise,
`c.commonOp()` can use a whole-union body on an unnarrowed `c: A | B`.
The syntax for declaring whole-union-only operations or extending an
arbitrary subset remains open.

### 6.4 Extension lookup and ownership

**Today.** Inherent public operations travel with the owned nominal type.
A module can declare operations through a local alias and expose them
under scoped lookup. A static property such as `FVec2.DIM` also works on
a concrete owner. Visibility and right to declare `impl` are separate
checks.

**Change.** Extend scoped applicability to normalized union domains and
to the conformers of an interface. Use the same domain rules for
instance operations, type-side operations, and properties. In scope,
`Number := alias Floating | Integer` can make an extension applicable
on `Float32` directly. An explicit interface view still selects its
own contract. The first increment should diagnose unresolved overlap
after ordinary overload selection. Choosing precedence between an
inherent operation, an interface extension, and overlapping sets such
as `Floating` and `Number` requires a separate decision. A named alias
and the underlying type expression must participate under the same
identity. Test scope with two modules and reverse import order.

### 6.5 Owner-bound `comptime` and required facts

**Today.** `FVec2.DIM := comptime { 2 }` works with a concrete alias.
Current compile-time blocks use `comptime { ... }`. A generic family
property cannot bind its owner arguments with the new declaration head
`FVec<N>.DIM`, and Lite has no generic `comptime<N>` block syntax.

**Change.** An owner-dependent property is a declaration template:

```text
FVec<N>.DIM := comptime { N };
Block<N>.DIM := comptime { N };
```

The property has no second parameter list. The owner supplies resolved
compile-time bindings to the existing evaluator. Resolve the property
and owner before evaluating it. A read of `FVec<3>.DIM` materializes
`3` on both targets. Equivalent aliases reuse the same declaration and
bindings. Runtime-dependent names are errors in this block, and
effectful evaluation needs the existing effect policy plus the planned
build-input rules. A per-implementation constant is a different
declaration kind. It must be supplied and checked when admitting a
conformance. Its spelling, validation syntax, and runtime exposure
are separate decisions. Preserve existing compile-time blocks and
concrete static properties throughout.

### 6.6 Interface slots, shared bodies, and type-side requirements

**Today.** An interface is usable as a generic bound and as a borrowed
`dyn Stage` value. A concrete argument to a `dyn Stage` parameter uses
the dynamic representation for that call. Bare `Stage` parameters and
locals are rejected. Default method bodies can be supplied inside an
interface. Its parser requires an instance receiver for interface
method declarations. A separate `Stage.runStage := fn(s: Self) ...`
and a type-side requirement such as `fromValue: fn(value: T): Self`
need support.

**Change.** Admit bare interface types in non-escaping parameters and
locals first. Carry the declared interface and method identity across
type checking and substitution. Track possible concrete types
independently for storage and dispatch. For
`a: Stage = Cat { ... }`, member lookup uses `Stage` and the call can
lower directly. When a slot such as `var s: Stage` can hold a proven
finite set, it can carry a tag. At an open borrowed boundary, use a shared
entry and an implementation table. A caller with an existing borrowed
`dyn Stage` can supply it to a bare `Stage` parameter by reusing that view.
Preserve explicit `dyn Stage` during migration. A shared operation such
as `Stage.runStage` has one
body checked against the interface. A required type-side operation
belongs to each conformance and needs a selected implementing type.
Escaping storage and ABI cases remain gated on their ownership rules.

The existing sample also uses an associated type. Migrate that part of
the example to a header argument when the conformance inference change
can support it:

```text
// Today
Metric := interface {
    Value: Type;
    measure: fn(self: Self): Self.Value;
};
impl Metric for FilterStage {
    Value := Int;
    measure := fn(self: Self): Int { self.passed };
};

// End state
Metric := interface<V: Type> {
    measure: fn(self: Self): V;
};
impl FilterStage as Metric<Int> {
    measure := fn(self: Self): Int { self.passed };
};
```

Both interface declaration forms already exist in the compiler. The
end-state `impl` spelling requires the migration below. A reader that
uses `M.Value` can use `V` once its signature explicitly
constrains `M: Type<Metric<V>>` and the call can infer `V`. Keep shipped
associated-type source working until migration rules are verified.

### 6.7 Inference from interface arguments

**Today.** A call through a known bound like `M: Type<Metric<Int>>` works.
For `fn<V: Type, M: Type<Metric<V>>>(m: M): V`, the current compiler
can learn the receiver type from `m` but does not infer `V` merely
because that receiver has a matching `Metric<Int>` implementation.

**Change.** Resolve ordinary explicit arguments and receiver types first.
For a still-unbound interface argument, consider the visible conformances
of that receiver. Unify the candidate interface instance with the
required pattern, applying explicit bindings and any expected type
information the callable inference rules permit. A single surviving
binding infers `V`. Zero candidates report the unsatisfied constraint.
Multiple candidates report ambiguity and name the competing interface
instances. A fixed `Metric<Int>` contract needs no search for `V`.
Keep this inference separate from owner binder inference in section 6.1
and from dynamic lowering in section 6.6.

### 6.8 `impl` syntax and migration

**Today.** The accepted forms are `impl Stage for Cat { ... }`,
`impl Stage for Cat;`, and `pub impl<T: Type> Stage for Box<T> { ... }`.
The parser expects the interface first, then `for`, then the target.
Ownership is checked after resolving names. The current rule recognizes
either interface ownership or target ownership.

**Change.** The final grammar uses
`[pub] impl[<params>] Target as Interface { ... }` and its bodyless
`;` form. Preserve generic parameter scope over both type expressions
and the implementation body. For example:

```text
impl Cat as Stage {
    label := fn(self: Self): String { "cat" };
};
impl Dog as Stage;
pub impl<T: Type> Box<T> as Stage { ... };
```

1. **Add the bridge.** Accept the target-first spelling alongside the
   interface-first spelling. Parse both into the same conformance. Preserve
   the target, interface, generic binders, visibility and body. A pair
   written in both styles is a duplicate. Add malformed separator,
   missing type, wrong role, missing-method, generic-overlap and
   cross-module cases. Update the formatter and diagnostics with the parser.
2. **Migrate all live uses.** Rewrite declarations in compiler sources,
   libraries, samples, test fixtures, embedded source strings, executable
   docs, and tooling. Check inline, bodyless, public, generic, multiline,
   alias-qualified, and module-qualified declarations. Use a syntax-aware
   inventory for the final sweep. Retain the old spelling in clearly
   marked historical examples and the rejection cases that verify removal.
3. **Remove the bridge.** Delete the interface-first parsing and formatting
   paths. Require both targets and the language checker to reject the old
   spelling. A diagnostic may show its replacement. Rebuild and verify the
   final seed using only target-first compiler sources. The migration is
   complete when maintained code uses the new spelling and the released
   compiler accepts only that spelling.

Resolve the target-only ownership draft independently of spelling.
An alias may be considered as a spelling for an owned target, and
cannot act as a grant to implement foreign types. Check duplicate
identity after alias expansion.

### Prototype checks

The checks in this subsection classify present compiler behavior. The
named regression cases below describe future behavior and remain pending.

Probed on 2026-11-28 using the public TS and C11 compiler entry points
with the tracked seed in use at `3d44843b`
([seed provenance](lite://repo/compiler/bootstrap/seed.ts), igniter hash
`d43866c2…`). This is a focused snapshot. The native self-hosting and
full corpus baselines are separate implementation gates.

- **Generic owner.** On a local `Vec<T: Type, N: Int>`,
  `Vec.dim := fn<T, N: Int>(v: Self<T, N>): Int { N }` compiles.
  `fn<T, N>` rejects the value argument in `Self<T, N>`.
  `Vec<T, N>.dim := fn(v: Self) ...` fails while parsing the owner type.
- **Aliases and properties.** A local `FVec2.dim` is callable through a
  concrete `Vec<Float, 2>`, and
  `FVec.dim := fn<N: Int>(v: Self<N>): Int { N }` also works.
  `FVec2.DIM := comptime { 2 }` compiles.
  `FVec<N>.DIM` rejects the symbolic owner argument. The separate
  attempt `FVec.DIM := comptime<N: Int> { N }` is rejected before the
  right-hand block because the static property needs a concrete owner.
  On a concrete owner, the same block form reaches the parser and
  reports “expected { after comptime”.
- **Union extension.** A qualified `Either.pick()` compiles, as does
  `Either.DIM`. Calling `A.zeroed()` after attaching the operation to
  `Either` fails because `A` has no such operation. The parenthesized
  declaration head `(A | B).zeroed` is rejected.
- **Interface types and operations.** A concrete value can be supplied
  to a `dyn I` parameter. A bare `I` parameter or local is rejected with
  a hint to use a bound or `dyn I`. `I.shared := fn(x: Self) ...` reports
  that the operation cannot be attached to an interface. A receiverless
  constructor requirement reports that its first parameter must be
  `Self` or `mut Self`.
- **Conformance inference and spelling.** The fixed `Metric<Int>`
  bounded call compiles. The corresponding `Metric<V>` call reports
  that it cannot infer `V`. A `dyn I` argument also fails a generic
  `Type<I>` bound in the tested call. `impl I for NamedA` compiles when
  `NamedA := alias A` refers to a locally owned target. The target-first
  `impl A as I` fails because the parser expects an interface type first.

## 7. Implementation order and exit gates

Keep the existing TS and C11 paths working across each increment. Track
decisions in the owning references when the corresponding surface is ready.
The compiler implementation is in `lib/lite/compiler`, including the
[shared frontend](lite://repo/lib/lite/compiler/frontend.lt).
Use parser, type checking, specialization and emitter support in the shared
Lite compiler rather than implementing the feature separately in each host.

### 0. Pin a baseline and write acceptance fixtures

Record the source, seed and generated compiler identities. Rerun the
[interface suite](lite://repo/compiler/tests/codegen/phase9-interfaces.test.lts),
[overloading and indexing suite](lite://repo/compiler/tests/codegen/phase11-overloading-and-index.test.lts),
[hardening suite](lite://repo/compiler/tests/codegen/phase18-hardening.test.lts),
and [comptime suite](lite://repo/compiler/tests/codegen/phase16-comptime-eval.test.lts).
Replay the earlier audit cases for same-named methods, overlapping `impl`s,
and compile-time overload, defaults, checked numeric operations, and mutation.
Record which gaps still reproduce. Pin tests for real contract mismatches
before changing the underlying code.

**Exit gate.** Named positive and negative cases exist for the next increment.
Existing failures have a separate baseline and a clear owner.

### 1. Make conformance and method identity coherent

In `interfaces.lt`, `frontend.lt`, `frontend-types.lt` and
`frontend-expr.lt`, resolve a conformance and its method before lowering
calls. Replace first-match overlap behavior with a deterministic check.
Cover default method checking and add type-side requirements, including
inline and bodyless implementations. Establish how defaults and explicit
qualified calls identify their contract. Prepare the target-first syntax
bridge and verify that both spellings register the same conformance.
Record the ownership migration
decision before tightening the existing ownership check.

**Exit gate.** Concrete, bounded, and shipped `dyn` calls agree on the
implementation. Reversing the declarations of an overlapping pair fails
in both orders. Type-side calls need a selected implementing type.
The bridge accepts target-first source on both targets and rejects
duplicate pairs declared using both forms.

### 2. Add owner patterns and scoped set extensions

Extend the parser and type-operation registration to resolve the owner
pattern and bind its parameters before typing the operation. Reuse generic
alias expansion, canonical union types, type operation lookup, and the
existing lexical extension mechanism. Add support in this order:
generic owner patterns on existing types and aliases, member extensions
over a closed union, then whole-union bodies where valid. Add shared
operations on interface owners using the same registration and lookup.
Register one declaration template per extension. Reuse its parsed form
where the frontend allows it, and keep validation and reachable body
emission separate. Measure parsing and instantiation work independently.
Cover explicit and inferred function-only generic arguments and retain
existing operations through the transition.

**Exit gate.** Instance, static, and property declarations resolve the same
owner bindings. Property materialization follows in the next increment.
Imported aliases leave type identity intact.
One union declaration supports reachable member and whole-union bodies
without extra emitted versions. Collision diagnostics are order-independent.

### 3. Materialize owner-dependent compile-time properties

Connect attached properties to resolved owner bindings and selected
operation lookups. Reuse the evaluator and existing materialization and
dependency trace rules. Address replayed evaluator mismatches that affect
these cases before relying on values it bakes. Key reuse by the property
definition and resolved bindings plus applicable build inputs. Keep
`comptime { ... }` as an evaluation block that reads enclosing bindings.
Decide cache handling for host effects before promising build reuse for
effectful properties.

**Exit gate.** `FVec<3>.DIM` and `Block<64>.DIM` materialize the correct
compile-time values in both targets. Equivalent transparent spellings
resolve to the same property and bindings. No runtime property call
appears in generated code for those reads.

### 4. Add bare interface annotations with direct specialization

Start with non-escaping parameters and locals whose concrete type is
provable. Preserve the declared interface in semantic analysis after
narrowing. Feed the proven concrete receiver into specialization while
keeping the selected interface method. Handle interface-level instance
operations, readonly and writable parameters, and lexical context.
Keep the shipped explicit `dyn` route available for compatibility.

**Exit gate.** The plugin pipeline's one `runStage` API emits direct bodies
for its concrete stages under ordinary settings, including `-O0`, and
resolves through `Stage` in the presence of conflicting names.

### 5. Support finite and open calls through the same declaration

Extend flow and storage analysis for assignment, joins, and known
closed-union input. Share applicable ownership and tag machinery with
unions. Use the existing borrowed interface lowering for open cases
and trim helper emission to what those cases need. Prove direct calls
after narrowing even when the slot remains tagged. Keep diagnostics for
unsupported escaping cases until their ownership and ABI plan is ready.

**Exit gate.** The sample exercises a concrete call, a runtime choice,
and a direct call after `s3 = s1` through the same declaration and with
the same context. Generated TS and C11 show the expected direct and
runtime paths. Ownership and borrow tests pass for each path.

### 6. Add implementation facts and validate guarantees

After choosing syntax, start with typed per-implementation constants
usable by known concrete providers. Route fact evaluation through the
same owner and conformance selection as calls. Add opt-in runtime access
to a fact when the contract needs it. Add compile-time validation once
the evaluator can reliably reject invalid conformances. Keep runtime
validation for facts that depend on instance state.

**Exit gate.** Two conformers can provide different valid alignments for
the same `Block<64>`. Invalid constants are rejected even when the
implementation is unused. Shared `DIM` still evaluates to `64`. Compiled
metadata appears at runtime only where the program requires it.

### 7. Rewrite maintained source to use the new forms

Start this stage with a verified migration seed and the behavior baselines
of the modules being rewritten. Build an inventory of live declarations
and callers in the compiler, libraries, tools, samples, documentation
fences, and test source strings. Classify each change as a mechanical
spelling rewrite, a shared declaration replacing duplicate code, or a
public contract change. The formatter normalizes migrated syntax. A
source rewrite changes declaration shapes and must also check lookup,
typing, and generated behavior.

Use several reviewable batches. Make each batch work on both targets with
the migration compiler before moving to dependent code.

#### 7.1 Integer properties and shared bodies

[Signed integers](lite://repo/lib/type/int.lt) and
[unsigned integers](lite://repo/lib/type/uint.lt) currently spell
`MIN` and `MAX` on each of seven widths. Use these modules as the first
test of compile-time properties shared across a union. Introduce the
width fact on each canonical primitive in its owning module. Transparent
aliases such as `Int64`, `Int`, `Byte`, and `Nibble` resolve to the same
facts as their underlying types. Use bit width, including for 1-, 2- and
4-bit integers that may occupy a larger standalone storage slot.

```text
// Proposed shape, with the remaining widths declared the same way.
SignedInt64.BIT_SIZE := 64;
SignedInt32.BIT_SIZE := 32;

SignedInteger.MAX := comptime { ... };  // From Self.BIT_SIZE
SignedInteger.MIN := comptime { ... };  // From Self.MAX
```

The signed maximum is mathematically `2^(width - 1) - 1`, and the signed
minimum is `-MAX - 1`. The unsigned maximum is `2^width - 1`, and its
minimum is zero. [Integer](lite://repo/lib/type/number.lt) includes both
families, so a signed-only formula belongs to `SignedInteger`. Share a
common rule on `Integer` only when it accounts for both families. Each
typed bound must have the exact concrete scalar type. These uses select
a concrete member, such as `Int64.MAX`. A property read on the unresolved
union would need a separately defined meaning.

Use exact integer evaluation for the bounds. Lite's
[power operator](lite://doc/operators#power-and-unary-minus-selected)
returns `Float`, and the intermediate mathematical powers at the widest
widths exceed their result types. One candidate is to construct the
maximum from zero by adding one low bit at a time, using `width - 1`
steps in a signed carrier and `width` steps in an unsigned carrier.
Every intermediate then fits in the respective 64-bit carrier. Convert to
the concrete scalar only after deriving the exact bound. Test the
evaluator back-to-back with literal bounds before removing the literals.
Check property dependencies such as `MIN → MAX → BIT_SIZE` and avoid
introducing a dependency from scalar modules back to the number barrel.

Preserve the public paths and checked arithmetic behavior, including
minimum divided by minus one, minimum remainder minus one, and
multiplication near the limits. Once the derived properties agree at
every width on both targets, remove the replaced individual definitions.

#### 7.2 Vector and matrix owner patterns

[Vec](lite://repo/lib/math/vector.lt) and [Mat](lite://repo/lib/math/matrix.lt)
already provide families, narrowed aliases, and typed operations. Use
them to test that the owner pattern removes repeated owner binders while
keeping method-only parameters explicit. These are migration examples:

```text
Vec<T, N>.lengthSq := fn(v: Self): T { v.dot(v) };
FVec<N>.ZERO := comptime { Self.zeroed() };

Mat<T, R, K>.mul := fn<C: Int>(left: Self, right: Mat<T, K, C>): Mat<T, R, C> {
    ...
};
```

`Vec<T, N>` binds the element type and dimension once. The `FVec<N>`
alias fixes the element type to `Float`. The matrix multiplication
receiver supplies `T`, `R`, and `K`. Its right operand supplies the extra
method parameter `C`. Preserve the inner-dimension equality check and
the result shape. Use bare `Self` for an exact receiver or an unchanged
result type. Spell a changed shape directly, as with the return type
`Mat<T, C, R>` of transpose.

Migrate the general constructors and operations before folding repeated
constants such as vector `ZERO` and square floating matrix `IDENTITY`.
Give a square-only property a square alias as its owner domain. Keep
axis constants and geometry transforms within the dimensions they
currently support. Remove the individual definitions replaced by a
family property in the same batch so lookups stay unambiguous. Verify
that existing concrete aliases and qualified imports still find it.
Keep the existing `dim()`, `rowsCount()`, and `colsCount()` callers unless
their API migration is selected separately.

Exercise signed and floating vectors, square and rectangular matrices,
zeroed and identity values, multiplication and transpose, and the existing
geometry, graphics, and sample consumers. Spot-check direct calls and
compile-time materialization in the emitted artifacts.

#### 7.3 Indexed access contracts and data structures

[Indexable contracts](lite://module/type/indexable) already supply
`Index<K, V>` for read access and `IndexMut<K, V>` for writes. They use
`getIndex` and `setIndex` to back bracket syntax. `Vec<T, N>` already
reads and replaces elements. `Mat<T, R, C>` currently reads a row for
an integer key. Keep `m.at(row, col)` for scalar access in this migration.
Migrate the existing conformances, including bodyless ones:

```text
pub impl<T: Type<Number>, N: Int> Vec<T, N> as Index<Int, T> { ... };
pub impl<T: Type<Number>, N: Int> Vec<T, N> as IndexMut<Int, T> { ... };
pub impl<T: Type<Number>, R: Int, C: Int> Mat<T, R, C> as Index<Int, Vec<T, C>>;
```

A `getByIndex` spelling can be a shared operation over the existing
integer-keyed read contract if it performs the same lookup. Introduce a
new conformance only when callers need a stronger guarantee. The existing
[indexed-sequence direction](lite://doc/indexed-sequence-contract)
describes one such refinement with an exact count, zero-based positions,
constant-time reads, and ordered traversal. Decide how an implementation
supplies and validates those guarantees before adding a new contract.
Keep writable access, range access, and borrowed access distinct.
Verify brackets and named calls against the same provider, and exercise
the current bounds behavior, read-only rejections, and writable grants.
Extend the batch to [deque](lite://repo/lib/ds/deque.lt),
[ring](lite://repo/lib/ds/ring.lt), and [bitset](lite://repo/lib/ds/bitset.lt)
after the vector and matrix cases pass.

#### 7.4 Complete the source and tooling sweep

Rewrite every maintained use of `impl Interface for Target` to
`impl Target as Interface`, including compiler inputs embedded in tests.
Use the same inventory to find legacy owner declarations selected for
replacement. Check all public callers, tests, examples, formatter output,
syntax highlighting, checker diagnostics, handbook, and generated
documentation. Port the
[plugin pipeline](lite://repo/samples/programs/records/plugin-pipeline.lts)
when it can demonstrate direct and runtime-selected calls. Assess
associated-type uses and existing orphan-rule conformances before selecting
their migrations. Rebuild generated artifacts from the migrated sources.
Keep compiler support, library and tool adoption, and source retirement
in separate atomic increments.

#### 7.5 Record the end state for each source form

The final inventory needs an explicit disposition for each affected form.
A spelling can be scheduled for compiler removal, superseded in maintained
source, or kept because it expresses a separate contract. For cases that
still need a language decision, record the remaining uses and their blocker.

- **Remove interface-first conformance declarations.**
  `impl Stage for Cat` becomes `impl Cat as Stage`. Apply this to every
  inline, bodyless, generic, public, and qualified declaration. Start with
  [type/indexable](lite://module/type/indexable) and the math and data
  structure implementations above. Migrate compiler inputs in the
  [interface](lite://repo/compiler/tests/codegen/phase9-interfaces.test.lts)
  and [indexing](lite://repo/compiler/tests/codegen/phase11-overloading-and-index.test.lts)
  suites, including declarations embedded in strings. The retired form
  stays only in clearly marked history and rejection cases.
- **Replace receiver-encoded owner parameters on attached operations.**
  Rewrite `Vec.lengthSq := fn<T: Type<Number>, N: Int>(v: Self<T, N>) ...`
  as `Vec<T, N>.lengthSq := fn(v: Self) ...`. Apply the same rewrite to
  static methods and generic alias owners. A narrowed owner becomes an
  alias first, for example `FVec<N>.length` for a floating-only operation.
  Keep method-only parameters in `fn<...>`, as with the result-column
  parameter of matrix multiplication. Once the rewrite covers maintained
  code, retire the legacy attached-declaration form that binds the owner
  through the function header and its `Self<...>` uses. Target the old
  declaration shape in the parser and checker. Ordinary generic functions
  and independently useful `Self` forms stay governed by their own rules.
- **Consolidate replaced properties and wrappers.** Use a family
  `FVec<N>.ZERO := comptime { ... }` in place of repeated concrete
  definitions when it preserves their values and visibility. A shared
  integer-family definition can replace literal `MIN` and `MAX`
  declarations after the exact-bounds cases pass. Remove redundant bodies
  and test the old public access paths through transparent aliases.
  Concrete properties, ordinary `comptime { ... }`, and aliases still
  have uses independent of these rewrites.
- **Use bare interface slots for ordinary adaptive APIs.** Rewrite
  `fn(s: dyn Stage)` and ordinary local `dyn Stage` annotations to
  `Stage` where the new form preserves value and access semantics.
  Start with the
  [plugin pipeline](lite://repo/samples/programs/records/plugin-pipeline.lts)
  and the [interface handbook](lite://handbook/interfaces-contexts-and-overloading).
  Audit `mut dyn`, lexical contexts, callable types, escaping values, and
  fixed ABI boundaries individually. Retiring the `dyn` keyword needs
  a decision for uses that require explicit erasure, borrowing, or a
  stable representation. The ordinary slot rewrite alone does not
  settle those uses.
- **Move associated type uses to a generic interface header where
  equivalent.** Migrate `Metric.Value` to `Metric<V>`, move each
  implementation's binding into the interface arguments, and update
  projections such as `M.Value` and bound inference. Cover the sample,
  handbook, and
  [hardening fixtures](lite://repo/compiler/tests/codegen/phase18-hardening.test.lts).
  Full parser removal needs a rule for any remaining use of dependent
  defaults, projections, or a single associated type per implementer
  that a generic header would otherwise leave ambiguous.
- **Keep type identity and distinct contracts.** `alias`, `A | B`,
  `interface`, and `T: Type<I>` remain useful. A named bound can tie
  multiple parameters to the same concrete type. An ordinary bare
  interface parameter expresses an independent capability. Existing
  alias-scoped operations and concrete union or type operations continue
  to resolve under the new extension rules. Preserve named indexing
  operations that carry distinct semantics, such as matrix scalar access.

Run the inventory over live Lite source, embedded compiler inputs,
registered snippets, editor and formatter grammars, docs renderer
examples, and generated seeds. Regenerate derived files from the migrated
source. Compare each source batch before and after formatting and compile
the formatted result on both targets. A bridge can retire only after its
live count reaches zero and the replacement passes its own coverage.

**Exit gate.** The numeric, vector, matrix, and indexing batches pass on
TS and C11. The source inventory accounts for every replaced form, and
the migrated compiler builds using the verified bridge.

### 8. Remove the migration bridges

Build and verify the migrated source with the bridge before removing the
old parser, checker, and formatter branches. Promote the final seeds
using the existing bootstrap checks and the
[breaking source-form migration process](lite://doc/evolving-language#breaking-source-form-migrations).

**Exit gate.** Migrated samples and their explanations agree with the
accepted contract. The source inventory contains no remaining live use
of interface-first `impl` or any other declaration form selected for
retirement. Both targets and the checker reject each removed form. All
remaining representation and type-relation cases have an explicit
disposition before changing their syntax. The final seed can reproduce
itself on both targets.

## 8. Planned regression cases

Each case is pending. Verify accepted code and rejected code independently
on TS and C11. Any runtime fixture should also name its ordinary output,
fault behavior where applicable, and relevant codegen assertions.

- **CONFORMANCE-01.** `Codec<Int>` with a type-side constructor and instance
  getter. Supply `17`, read `17`, and type-check the constructor result as the
  chosen concrete type. Reject an instance implementation of its constructor
  and reject calling the constructor through an unselected interface name.
- **CONFORMANCE-02.** Add inherent and unrelated interface methods with
  the same spelling as `Stage.render`, with distinct string literals as
  results. A call through `Stage` must print its implementation's literal.
  Reject overlapping generic and concrete conformances in both orders and
  report both declarations.
- **IMPL-MIGRATION-01.** The bridge accepts equivalent public, generic,
  inline and bodyless declarations in both spellings. A mixed-spelling
  duplicate is rejected. After retirement, run the corresponding
  target-first cases on both targets and require a syntax diagnostic for
  interface-first input. Verify the maintained-source inventory and
  final three-generation bootstrap.
- **OWNER-MIGRATION-01.** Compile equivalent old and new attached
  declarations in separate bridge fixtures. Cover a generic family, a
  narrowed alias, a static constructor, and a method-only parameter.
  After retirement, reject the old owner-binding shape and re-run the
  new declarations on both targets. Include a standalone generic function
  to check that ordinary `fn<...>` still works.
- **LIB-NUMERIC-01.** Check `BIT_SIZE` and the exact `MIN`/`MAX` value and
  type at every signed and unsigned width. Compare with the original
  literals, especially `Int1`, `Int64`, and `UnsignedInt64`. Verify alias
  equivalence and run checked arithmetic at the boundaries.
- **LIB-MATH-01.** Zero an integer and a floating vector, read the same
  constant through two equivalent aliases, and use a 3-by-3 identity
  matrix on a known vector. Multiply a 2-by-3 matrix by a 3-by-4
  matrix, check a 2-by-4 result, and reject a mismatched inner dimension.
- **LIB-INDEX-01.** Read and replace a vector element through bracket
  syntax. Read a matrix row and compare it with the existing named row
  access. Check an out-of-range access and a write through read-only
  access. Run the same conformance checks on one indexed data structure.
- **OWNER-01.** `FVec<3>.DIM` evaluates to `3` through `FVec<3>` and
  `Vec<Float, 3>` in an importing module. `FVec<3>.toVec<Int>()` type-checks
  as `Vec<Int, 3>`. Reject an owner constraint mismatch, an unbound owner
  name, and a generic header on the `comptime` block. Verify that compiling
  a consumer that only imports the underlying type preserves scoped lookup.
- **SET-01.** Attach `zeroed` once to a union of fifty zeroable types. Call
  it for `T4` and `T19` only. Require two concrete bodies and no interface
  runtime machinery. Reject a nonzeroable member under the promised member
  contract. Separately reject the whole-union zero call when it cannot
  select a member.
- **SET-02.** Make `receiveT1or2()` produce each member in a separate run.
  `c.commonOp()` uses one whole-union body with the tagged input and
  reports the correct active case. Repeat after narrowing to `T1` and
  separately test member static operations and constants on `Float32` in
  a module with the `Number` extension visible.
- **DISPATCH-01.** Use `runStage` with a concrete filter, a concrete
  formatter, and a runtime-selected stage. Observe one context counter
  increment per invocation and the correct rendered stage. Check generated
  bodies and context arguments for direct and runtime dispatch.
- **DISPATCH-02.** Start with a two-member tag, assign a known filter,
  call directly, then assign a mixed result and reintroduce runtime choice.
  Check both branches of a join, a permitted write that invalidates
  narrowing, and rejection of a nonconforming union member.
- **LIFETIME-01.** Pass readonly and writable interface views over owned
  data, including a valid temporary at an ordinary call. Reject overlapping
  writable access and a view that outlives the owner. Exercise drop and
  cleanup at replacement, exceptional exit and scope exit under C11 sanitizers.
- **FACT-01.** Supply alignments `16` and `32` for two `Block<64>`
  conformers and read the known fact at compile time. Reject `0`, `-8`,
  and `12` under the proposed positive-power-of-two contract. If runtime
  fact access is enabled, check the return value through an open view while
  `Block<64>.DIM` still resolves directly to `64`.

### Verification standard

Compile the same feature cases with both generated targets using strict
TypeScript and C11 diagnostics. Inspect generated code at low and normal
optimization levels. Count emitted specializations, descriptors, and
indirect calls where those counts express the contract. Use ASan and UBSan
for borrow, tag and ownership transitions. Re-run corpus verification and
the three-generation bootstrap before seed promotion.

Verify language correctness for the intended semantics of each operation.
Use deterministic inputs for byte comparisons of generated code within a
fixed target and build configuration. Cross-platform floating-point bit
identity is outside this guarantee. Report compilation time, artifact
size, and runtime dispatch or allocation costs as separate measurements.

## Related specifications

- [Composition and interfaces](lite://doc/composition-and-interfaces)
- [Type-attached operations](lite://doc/type-operations)
- [Aliases and distinct types](lite://doc/type-aliases)
- [Union normalization](lite://doc/union-normalization)
- [Compile-time evaluation](lite://doc/compile-time-evaluation)
- [Language evolution](lite://doc/evolving-language)
