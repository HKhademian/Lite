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

Use the existing `impl Interface for Target` spelling for the first
implementation phase. The target-first sketch `impl Target as Interface` is
an alternative syntax from the discussion. It has no effect on ownership,
lookup, or lowering. Inline and bodyless forms must both match required
receiver kind, arguments, permissions, result and declared dependencies.
Defaults can use the declared interface requirements and their lexical scope.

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
`Vec.lengthSq := fn<T, N>(v: Self<T, N>): T { ... }` working during rollout.
Use the explicit owner pattern for new examples of the uniform form. The
grammar for calling with explicit method-only arguments and any later source
migration should follow the [generic parameter rules](lite://doc/generic-notation).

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
language. An exhaustive list of currently imported implementations does
not by itself close an API or make an open match exhaustive.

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

## 6. Implementation order and exit gates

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
qualified calls identify their contract. Record the ownership migration
decision before tightening the existing ownership check.

**Exit gate.** Concrete, bounded, and shipped `dyn` calls agree on the
implementation. Reversing the declarations of an overlapping pair fails
in both orders. Type-side calls need a selected implementing type.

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

### 7. Integrate and migrate

Update formatter, syntax highlighting, checker entry points, diagnostics,
handbook, and examples with each accepted form. Port
[the plugin pipeline](lite://repo/samples/programs/records/plugin-pipeline.lts)
once it can demonstrate both paths. Assess associated-type uses and
existing orphan-rule conformances before selecting their migrations.
Promote the generated seeds with the existing bootstrap verification.
Adopt new syntax in compiler sources only after support and seed promotion
are verified, in a separate atomic increment.

**Exit gate.** Migrated samples and their explanations agree with the
accepted contract. The promoted seed can reproduce itself on both targets.

## 7. Planned regression cases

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
