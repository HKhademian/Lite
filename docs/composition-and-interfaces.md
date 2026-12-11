# Composition and interfaces

**Selected design, 2026-11-28.** An interface can be used directly as the type of
a parameter or local binding. A single declaration supports concrete and
runtime-selected calls. An interface can require operations on an instance
or on the implementing type itself. Interface-level operations use ordinary
type-attached operation syntax. Interface type parameters belong in the
generic header. Implementations use the target-first form
`impl Target as Interface`.

**Compiler status.** C11, Direct `.wasm`, and LiteVM support nominal `interface`, target-first
`impl Target as Interface`, default methods, interface bounds, associated types,
generic-header interfaces with conformance argument inference (`Metric<V>`),
owner-dependent `comptime` properties, per-`impl` `comptime` facts and
conformance-admission validators (`comptime check`), bare interface value
positions (`fn(s: Stage)`, `fn(s: mut Stage)`, locals, lexical `context(...)`,
and `fn(Stage): R` callable types), adaptive 3-way dispatch (zero-overhead
concrete specialization, finite tagged sets, and open implementation tables),
and shared `match` coverage across concrete, finite, and open lowerings.
See [implementation status](lite://doc/implementation-status).

## Declaring an interface

An interface names an open, nominal contract. A type conforms through an
explicit implementation of that interface. A matching method shape alone
does not establish conformance. Interface identity comes from its declaration
and resolved generic arguments. This lets unrelated data types share a
capability without sharing a representation or a base class.

```text
Stage := interface {
    label: fn(self: Self): String;
    render := fn(self: Self): String { "<" + self.label() + ">" };
};

Metric := interface<V: Type> {
    measure: fn(self: Self): V;
};
```

A method signature declares a requirement. A method definition in the
interface provides an overridable default. Defaults are checked against
the interface contract and the lexical scope of the interface declaration.
For example, `Stage.render` can call `self.label()`. Access to a field that
only some concrete types happen to define is a declaration error.

Use header parameters for relationships such as `Metric<V>` and
`Index<K, V>`. For example, a `Metric<Int>` returns an `Int` and a
`Metric<Float>` returns a `Float`. This is the selected form for new
interface designs. The compiler currently also supports associated declarations
such as `Value: Type` inside the interface and bindings such as `Value := Int`
inside an implementation. Their migration or retention is open. Inference
of an omitted interface argument from a conformance needs a unique solution
and remains implementation work.

### Interface member visibility (`pub` vs non-`pub`) and `#Sealed` interfaces

Interface members follow the same uniform visibility rule as `record` fields:

- **`pub` interface members** (`pub add: fn(self: Self, rhs: Rhs): Out;`): any module that sees the interface can implement it **and** call the member directly.
- **non-`pub` interface members** (`fromString: fn(comptime raw: String): Self;`, `drop: fn(self: mut Self): Unit`): any module that sees the interface can implement it, while **only the interface's defining module** (and the compiler when also bound via `#intrinsic(.X)`) may invoke the member directly.
- **`#Sealed` interfaces** (`pub Enum := interface #Sealed ...`): any module can use the interface as a generic constraint (`T: Type<Enum>`, `T: Type<Distinct<String>>`), while only the interface's defining module (or the compiler for `#intrinsic` meta categories) can supply implementations.
- **Bodyless `impl T as I;` shorthand:** Marker and default-satisfied implementations may omit `{}` and terminate with a semicolon (`pub impl Type<Packed> as Attribute<Record>;`, `pub impl<T, N: Int> Array<T, N> as ArraySugar<T, N>;`); any missing required member remains a compile-time error.

Literal contracts (`FromBoolLiteral`, `FromIntegerLiteral`, `FromFloatingLiteral`, `FromStringLiteral`, `FromArrayLiteral`, `FromListLiteral`, `FromMapLiteral`, `FromRangeExclusiveLiteral`, `FromRangeInclusiveLiteral`, `FromRangeFromLiteral`, `FromRangeToExclusiveLiteral`, `FromRangeToInclusiveLiteral`, `FromRangeFullLiteral` in [`lib/type/literal.lt`](lite://repo/lib/type/literal.lt)) use non-`pub` `comptime` hooks bridged in stdlib to the raw compiler protocols (`FromRaw*Literal`) so user types can implement compile-time literal construction while callers construct values through ordinary literal syntax rather than calling `.fromString(...)` directly. Similarly, indexing (`IndexGetView`, `IndexGetMut`, `IndexSet`, `IndexModify` in [`lib/type/indexable.lt`](lite://repo/lib/type/indexable.lt) / [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt)), iteration (`Iterable`, `Iterator` in [`lib/type/iterable.lt`](lite://repo/lib/type/iterable.lt)), and display/diagnostic formatting (`Formattable`, `Debug` in [`lib/type/formattable.lt`](lite://repo/lib/type/formattable.lt)) dispatch uniformly through stdlib interfaces with zero compiler bypasses; see [custom-indexing.lts](lite://repo/language/examples/custom-indexing.lts), [custom-iteration.lts](lite://repo/language/examples/custom-iteration.lts), and [custom-literals-and-formatting.lts](lite://repo/language/examples/custom-literals-and-formatting.lts).

### Instance and type-side requirements

Lite cleanly separates **instance-level** operations from **type-level** contracts with zero special-case parameter-name checks:

- **Universal sugarability rule:** A member declared on `T` is sugarable on an instance value `x: T` (`x.m(...)` / `x.p`) **if and only if** its first parameter has canonical type `T` (`Self`, `mut Self`, or `var Self` — regardless of parameter name). Non-sugarable members (such as 0-param factories, constants, or static helpers) are rejected on instance receivers and must be accessed via `T.m(...)`. Bare-interface vtables include only sugarable members (`0`-byte vtable for static/marker interfaces).
- **Zero-byte `Type<T>` singletons:** Every type name `T` in value position evaluates to a zero-byte `Type<T>` singleton value. Type-level reflection (`Type<T>.bitSize`, `Type<T>.byteSize`, `Type<T>.byteAlign`, `Type<T>.name`, `Type<R>.fieldCount`, `Type<E>.variantCount`, `Type<E>.from(raw: EnumValue<E>): E?`, `Type<U>.variantCount`, `Type<Tup>.length`, `Type<Arr>.length`) and external attribute reflection (`Type<Foo>.#A`, `Type<Foo>.hasAttr<Type<MyMarker>>()`, `Type<Foo>.tryGetAttr<A>()`, `Type<Foo>.attrs`) live strictly on `Type<T>`, keeping `T`'s own static namespace unpolluted. Instance `Enum.{name, value}` (returning exact `EnumValue<Self>`) remain available on enum values.
- **Bare-type marker attributes:** Marker attributes declare `impl Type<MyMarker> as Attribute<Record>;` so `#MyMarker` works with zero constructor call or compiler-hardcoded attribute names; see [type-contracts-and-attributes.lts](lite://repo/language/examples/type-contracts-and-attributes.lts).

```text
Codec := interface {
    fromText: fn(text: String): Self;
    toText: fn(self: Self): String;
};

decode := fn<C: Type<Codec>>(text: String): C {
    C.fromText(text)
};
```

`JsonCodec.fromText(text)` uses the `Codec` requirement on `JsonCodec`,
and `value.toText()` uses its instance API. In `decode`, `Self` in the
constructor's result is the implementing type `C`. Calls with a known implementing type
specialize directly, and type-level contracts (`impl Type<User> as Schema`) compose
uniformly with generic bounds (`fn<T: Type>(t: Type<T>)`).

## Providing an implementation

Write `impl Target as Interface` with the implementing type first. An
inline implementation defines the required methods. In an `impl`, `Self`
is the implementing type. A bodyless implementation uses existing type
operations with matching signatures and the interface's applicable defaults.

```text
FilterStage := record { name: String; passed: Int; };

impl FilterStage as Stage {
    label := fn(self: Self): String { self.name + ":" + self.passed.toText() };
};

FilterStage.measure := fn(self: Self): Int { self.passed };
impl FilterStage as Metric<Int>;
```

The compiler substitutes the interface arguments and `Self`, then checks
each operation's receiver form, parameters, result, and access requirements.
An inline or bodyless implementation must satisfy a type-side requirement
with a type-side operation. A method that
takes `self: Self` promises read access. A method that takes
`self: mut Self` requires writable access and the usual caller grant. An
implementation cannot add a context dependency absent from its contract.
An omitted method must have an applicable default. A bodyless implementation
must find a unique matching operation for each method that needs one.
`pub impl` exposes the conformance where its interface and implementing type
are visible.

Conformance is unique for a resolved pair of interface instance and concrete
type. Separate instances, such as `Metric<Int>` and `Metric<Float>`, are
different contracts. Duplicate implementations and overlapping generic
patterns for the same pair must be diagnosed. In particular, an
unrestricted `impl<T: Type> Box<T> as Stage` overlaps an
`impl Box<Int> as Stage`. Declaration order has no role in selection.

Target-first `impl T as I` is the sole supported conformance spelling; legacy interface-first `impl I for T` declarations are rejected by the compiler.

### Flat interface spreads, general bodyless `impl`, and explicit `via` delegation (`Plan 12`)

Status: **implemented across C11, Direct `.wasm`, and LiteVM (`Stages S2–S3`)**.

- **Flat interface spreads (`...Reader;`):** Copies required method signatures, associated types, and default bodies into a target interface (`ReadWriter := interface { ...Reader; ...Writer; }`). This is pure compile-time schema copy and never implies nominal subtyping; add bodyless `impl ReadWriter as Reader; impl ReadWriter as Writer;` when nominal conformance is desired. Named spreads (`...reader: Reader;`) are rejected inside `interface { ... }`.
- **General bodyless `impl T as I;`:** Any `impl` declaration may terminate with `;` whenever normal `T.op` type extensions and/or interface default methods already satisfy every required member of `I`.
- **Explicit 1-line interface delegation (`impl Entity as Iface via base;`):** Named embedded spreads (`...base: Base;`) never silently inherit `Base`'s interface conformances. Opt in explicitly with `impl Entity as Iface via base;` (supporting nested paths like `via a.b`, associated types, generics, `dyn Iface`, and optional override blocks `impl Entity as Iface via base { ... }`). Delegating through a missing field or a field whose type does not conform to `Iface` is a compile-time error.

### `Module` metatype and plain-`interface` `Module<...>` parameters (`Plan 12 Stage S4.4`)

[`lib/lite/intrinsic/meta.lt`](lite://repo/lib/lite/intrinsic/meta.lt) (re-exported via [`lib/type/meta.lt`](lite://repo/lib/type/meta.lt) and [`lib/$preload.lt`](lite://repo/lib/$preload.lt)) defines `#sealed #intrinsic(.MetaModule) Module` alongside `Type`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct`, `Function`, `Interface`, and `InlineMode`.

- **Plain `interface` contracts:** Any ordinary `interface` declaring module-level static functions, types, or constants can constrain a module parameter via `M: Module<Contract1, Contract2<T, V, X>>` across `fn`, `module`, `record`, `enum`, `interface`, and `alias` generic headers, including forward-referenced generic parameters declared later in the same `<...>` list.
- **Zero-overhead specialization:** `Module<...>` parameters specialize completely at compile time (0 vtables, 0 heap allocation, full inlining).
- **Universal contextual `Self` (zero special cases):** `Self` is a transparent contextual `alias` to the bound target everywhere (`record`, `enum`, `distinct`, `interface`, `union`, `module`, and `M: Module<Contract>`). On `M: Module<Contract>`, substituting `Self -> M` applies normal typechecking automatically:
  - Any runtime value-position `Self` (`fn(x: Self)`, `fn(x: mut Self)`, `fn(a: Int, b: Self)`, `fn(): Self`, `ZERO: Self`, `Option<Self>`, `List<Self>`) is rejected at compile time because a module has no runtime representation.
  - `Self.Member` (`Self.Handle`, `Self.SubMod.T`, `[Byte; Self.WIDTH]`) resolves strictly against `M`'s exports, and `Self` in a compile-time `Module` slot (`Helper<Self>`) is valid automatically.
  - Associated `Type<Bounds>` and `Module<Bounds>` contract members are checked against `M`'s exported types and submodules via normal bound validation, and valid static interface default method bodies (`pub doubledWidth := fn(): Int { Self.WIDTH * 2 };`) work on `M: Module<Contract>` via `Self -> M`.
  - Lowercase `self` is an ordinary identifier with zero special meaning (`fn(self: Int): Int` is valid anywhere, and `T.op := fn(p: Self, ...)` works with any receiver parameter name).
- **Generative clones of module parameters (`distinct M`):** Inside a parameterized `module<M: Module<Contract>>` or generic `fn<M: Module<Contract>>`, `local := distinct M;` materializes a fresh compile-time static module clone per `(enclosingSpecialization, declarationSite)` with isolated static globals and nominal types, while preserving `Module<Contract>` conformance with `Self` bound to the clone. See [generative module re-instantiation](lite://doc/modules-and-packages#generative-module-re-instantiation-distinct-module).

### Standing language principle: Zero Silent Ambiguity (Law 0)

Any ambiguous syntax/grouping, multi-candidate type inference, or spread/composition collision is a compile-time error—never silent precedence guessing or hidden fallback:
- Bare `try op() else { -1 }` and bare `comptime op() else { -1 }` are parse errors requiring explicit grouping (`(try op()) else { -1 }` / `try { op() } else { -1 }` vs `try (op() else { -1 })` / `try { op() else { -1 } }`).
- Duplicate explicit fields, colliding named-embed promoted fields, colliding unqualified embedded enum variants, and ambiguous `via` delegation are compile errors.

### Implementation ownership

**Draft rule.** The module that declares the resolved nominal target owns
its conformance declarations. It can implement its own or a visible imported
interface for that target. Records, enums, and distinct types have their
own identity. A generic type instance belongs to the declaration of its
type family. A different module can declare a local `distinct` type or a
record adapter and implement the interface for that new identity.

A transparent `alias` preserves the target's identity and ownership. Whether
an owner may spell an `impl` target through an alias is open. If allowed,
`impl LocalAlias as Stage` and `impl Original as Stage` denote the same
conformance whenever the alias resolves to `Original`. An alias of an
imported type never confers ownership over that type. See
[aliases and distinct types](lite://doc/type-aliases).

The current compiler accepts an implementation when the declaring module
owns either the interface or the target. A change to target-only ownership
needs a migration rule for existing cross-module implementations and
standard conformances such as those in [type/indexable](lite://module/type/indexable), [core/allocator](lite://module/core/allocator), and [core/logger](lite://module/core/logger).
Ownership here concerns the declaration site. The lifetime and access of a
particular receiver follow its normal value, borrow, and mutation rules.

## Using an interface as a type

A binding or parameter annotated `Stage` accepts any value whose concrete
type has a visible `Stage` conformance. A closed union can supply the value
when every member that can reach the use conforms. The interface is the
declared type of the binding or parameter. A parameter annotated
`mut Stage` requires the caller's ordinary writable access grant.
Within that contract, the compiler can track the current concrete type
through initialization, branches, and assignments. A call through `Stage`
resolves methods through the `Stage` contract even when a concrete type has
an inherent method with the same name.

An interface-level operation supplies a body shared by all conforming
types. It is distinct from an overridable default declared inside the
interface. Its `Self` receiver has the interface contract.

```text
Stage.runStage := fn(s: Self)
    context(pipelineId: String, stepNo: mut Int): Unit {
    stepNo += 1;
    io.outputLine(pipelineId, stepNo, s.render());
};
```

This is the instance form of a standalone `runStage := fn(s: Stage) { ... }`.
The body uses `Stage.render` for either calling convention. The lexical
context supplies dependencies independently of how the stage is dispatched.

Separate `Stage` parameters can receive different concrete types. To require
one common concrete type, use a named bound such as
`fn<S: Type<Stage>>(a: S, b: S)`. An interface is open to additional
implementations. A [plain union](lite://doc/union-normalization) explicitly
enumerates a closed set of member types.

## Storage and dispatch

The compiler chooses a representation for a local slot and a dispatch
strategy at each use. These decisions preserve ordinary Lite initialization,
evaluation order, ownership, and mutation rules.

- **One known concrete type.** Use concrete storage when every value that
  can occupy the slot has the same representation. A call with a known
  concrete receiver specializes to a direct call through the selected
  implementation. An immutable binding often proves this at initialization.
  A `var` binding can prove it too.
- **A proven finite set.** If all possible types are known and more than one
  can reach a use, the compiler can use tagged storage and branch to
  specialized bodies. This representation is a lowering choice. The
  public interface remains open.
- **A runtime-selected implementation.** A shared entry can operate through
  a representation carrying the receiver and its interface implementation
  table. The caller uses the same API as a caller with a concrete value.
  The runtime path uses the same method contracts and defaults.

A reassignment can narrow a particular use without changing the slot's
physical representation. For example, suppose `nextStage()` can produce
`FilterStage` or `FormatStage` at runtime.

```text
s1: Stage = FilterStage { name = "dedup", passed = 18 };
var s2: Stage = FormatStage { tag = "json" };
var s3: Stage = nextStage();

s1.runStage();      // Known FilterStage
s2.runStage();      // Known FormatStage
s3.runStage();      // Runtime choice
s3 = s1;
s3.runStage();      // Known FilterStage at this use
s3 = nextStage();
s3.runStage();      // Runtime choice again
```

In this case `nextStage()` can return the closed union
`FilterStage | FormatStage`. Assignment follows the ordinary transfer rules
for the value. A write through an allowed alias or a control-flow join
must widen the compiler's
knowledge when it can change the concrete identity. A tagged slot can
remain tagged after narrowing while a call on the narrowed path skips
the dispatch branch.

### Zero runtime overhead for concrete calls

For an ordinary Lite call with a proven concrete receiver, the target
is the same direct call and receiver passing as for an equivalent
concrete version. The compiler must emit no interface box, dynamic
descriptor, table lookup, or runtime conformance check on that path.
This property must hold when inspecting generated code before the host
optimizer runs. Arithmetic, checks, ownership work, and context passing
required by the equivalent concrete code still apply.

The compiler can reuse a specialization for multiple calls with the same
concrete types. Specialization can increase code size. A tagged path pays
for selecting a branch, and a shared table path can pay for an indirect
call. The current C11 borrowed `dyn` representation is a receiver pointer
plus a table pointer. This requires no interface header in every concrete
value. Runtime allocation and ABI guarantees depend on the representation
and lifetime chosen for an escaping value and remain open.

### Remaining lifetime, escaping-value, and fixed-ABI boundaries

With bare interface types (`Stage` / `mut Stage`) serving as the single public
API across compile-time-known, finite-choice, and open runtime-selected values,
the compiler's internal implementation-table representation (`{ data_ptr, vtable_ptr }`
in C11 and equivalent fat-pointer handles on Direct `.wasm` / LiteVM) remains non-escaping and borrowed. The
following boundaries stay explicitly enforced at compile time until an owning
escaping-value or fixed-ABI contract is designed:

- **No escaping interface return types:** `fn(...): Stage` is rejected because
  returning a borrowed table handle would outlive its backing local.
- **No owning container storage:** storing bare `Stage` in record fields,
  `List<Stage>`, `Map<K, Stage>`, or `Set<Stage>` is rejected.
- **No escaping closure capture of borrowed interface views or contexts:**
  capturing a runtime-selected `Stage` parameter or `context(s: Stage)` slot
  into an escaping closure is rejected.
- **Mutable borrow exclusivity:** `mut dm: Tick = mut c;` borrows `c` mutably
  and enforces NLL exclusivity while `dm` is live; calling a `mut Self` method
  requires `mut` on both binding and call site.
- **Generic interface methods & fixed-ABI boundaries:** Interface methods may
  declare their own generic type parameters (for example
  `stage.convert<Int>()` or `Hashable.hash<H: Type<Hasher>>(self, h: mut H)`).
  In a closed build, the compiler specializes concrete calls directly,
  dispatches finite unions via a tag switch, and synthesizes closed-build
  runtime dispatch for open interface values over all reachable
  `(Interface, Method, TypeArgs)` specializations without bloating the
  non-generic implementation table. Open binary / separate dynamic-linking
  boundaries (where call-site type arguments and implementers are not jointly
  visible in one build) remain an explicit open design decision.

## Compiler-restricted attributes (`#intrinsic`, `#Sealed`) and lifecycle interfaces

Three orthogonal, zero-magic mechanisms govern compiler-owned hooks on any declaration (with zero hardcoded special-case names):

- **`#intrinsic(.<Variant>)`**: marks a declaration as compiler-owned/provided using the open `IntrinsicId` key in [`lib/lite/intrinsic/id.lt`](lite://repo/lib/lite/intrinsic/id.lt). Strictly confined to [`lib/lite/intrinsic/`](lite://repo/lib/lite/intrinsic) (`0` external imports) and gated by manifest `Capability.IntrinsicDecl` / `Capability.IntrinsicImport` grants in [`lib/lite.lt`](lite://repo/lib/lite.lt).
- **`#Sealed`**: restricts conformance to the interface's defining module (or the compiler for `#intrinsic` meta categories) while still allowing any module to use the interface as a generic constraint (`T: Type<I>`).
- **Non-`pub` interface members**: any module that sees the interface may implement the member, while only the interface's defining module (and the compiler when bound via `#intrinsic(.X)`) may invoke it directly.

[`lib/lite/intrinsic/lifecycle.lt`](lite://repo/lib/lite/intrinsic/lifecycle.lt) defines the four standard lifecycle interfaces using these mechanisms, publicly wrapped and re-exported by [`lib/type/lifecycle.lt`](lite://repo/lib/type/lifecycle.lt), [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt), and [`lib/$preload.lt`](lite://repo/lib/$preload.lt):

- `Init := interface #Sealed #intrinsic(.Lifecycle.Init) {};` — compiler-owned zero/default initialization (`T: Type<Init>`).
- `Move := interface #Sealed #intrinsic(.Lifecycle.Move) {};` — compiler-owned bitwise relocation (`T: Type<Move>`).
- `Copy := interface #intrinsic(.Lifecycle.Copy) { copy: fn(self: Self): Self #intrinsic(.Lifecycle.CopyFn); };` — user-implementable, compiler-invoked only via non-`pub` (`T: Type<Copy>` rejects move-only `Drop` types).
- `Drop := interface<U: Type = RawUnit> #intrinsic(.Lifecycle.Drop) { drop: fn(self: mut Self): U #intrinsic(.Lifecycle.DropFn); };` — user-implementable, compiler-invoked only via non-`pub`.

Explicit user-callable copying and default construction stay on ordinary non-magic interfaces (`Cloneable.clone()` and `Defaultable.default()`).

## Acceptance cases

These are design cases across C11, Direct `.wasm`, and LiteVM. They describe expected compiler
behavior for the new contract.

- **Concrete calls.** Call one `runStage` declaration with a `FilterStage`
  and a `FormatStage`. Each must invoke its own `Stage.render`. Inspect the
  generated code for direct calls without dynamic descriptors. Repeat a
  concrete type and confirm that it can reuse its specialization.
- **Mixed calls.** Call the same declaration with one open runtime-selected
  stage. Confirm that it uses the selected implementation and updates the
  same lexical `stepNo` as the concrete calls.
- **Flow narrowing.** In the example above, inspect the call after
  `s3 = s1` for direct dispatch and the calls after `nextStage()` for
  runtime selection. Check a branch join and a write that invalidates
  narrowing. Reject a union admission with a reachable nonconforming member.
- **Method identity and defaults.** Give `FilterStage` a same-named inherent
  operation and another interface with a same-named method. Calls through
  `Stage` must still select `Stage`. Reject an interface default that depends
  on an undeclared concrete member.
- **Conformance.** Cover inline and bodyless implementations, a default and
  an override, a missing method, and a mismatched result or receiver
  permission. Reject overlapping generic and concrete implementations in
  either declaration order.
- **Ownership.** Under the draft rule, accept an owner implementing an
  imported interface for its own type. Reject an implementation of that
  interface for an imported target, including via a local alias. Confirm that
  a locally declared distinct wrapper can provide its own conformance.
- **Typed results.** Verify that a generic-header `Metric<Int>` exposes an
  `Int` result in both concrete and runtime-selected calls. Confirm that an
  open interface parameter does not admit a type with only a matching method
  and no conformance.
- **Type-side requirements.** Implement both operations of `Codec`. Check
  that `C.fromText(text)` returns the chosen concrete type and lowers to a
  direct call. Reject an implementation that supplies an instance method
  for `fromText` and reject a call to `Codec.fromText(text)` without a selected
  concrete type.

## Open decisions

- Whether an owner may write an alias as an implementation target and how
  the draft target-only rule applies to built-in conformances.
- How to migrate existing associated types and when omitted interface
  arguments can be inferred from a unique conformance.
- The representation and ownership contract for escaping interface values,
  including returns, owning fields or collections, first-class callable
  values, and ABI boundaries. The shipped restrictions on borrowed `dyn`
  remain in force until those contracts are implemented.
- How to qualify colliding methods at a concrete receiver or among multiple
  bounds, and how interface-level operations coexist with same-named
  operations on a conforming type.

## Related references

- [Type-attached operations](lite://doc/type-operations)
- [Generic parameters](lite://doc/generic-notation)
- [Types and inference](lite://doc/types-and-inference)
- [Caller mutation grants](lite://doc/caller-mutation-grants)
- [Composition and collection capabilities](lite://doc/collection-capabilities)
- [Interface compiler tests](lite://repo/lib/tests/compiler/codegen/phase9-interfaces.test.lts)
- [Documentation index](lite://doc/overview)
