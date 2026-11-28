# Type-attached operations

Status: **shipped across TS and C11, 2026-11-23; static receiverless operations + alias propagation added 2026-11-25**. Uniform `TypeName.op := fn[<...>](...)` declarations, `self` versus `Self`, `Self`/`Self<...>` instance operations as well as receiverless static (type-level) operations automatically inherited through transparent concrete and generic `alias`es, owned nominal types (`record`, `enum`, `distinct`, and verified core built-ins `List`, `Array`, `Map`, `Set`, `String`, `Int`), monomorphized generic function bodies (`fn<T>`, `fn<K, V>`, `fn<T, U>`), explicit call-site `mut` lease dot calls (`mut xs.pushBack(42)`, `x := mut xs.popBack()`, `mut player.takeDamage(10)`, or optional `(mut xs).popBack()`, with COW snapshot isolation), explicit calls for computed reads (`xs.length()`, `m.size()`, `s.isEmpty()`), provisional `$getIndex`/`$setIndex` operator hooks, and rejection of attaching new operations to aliases or foreign targets are implemented and verified across both TS and C11 self-hosting targets. Explicit imported extensions and `get`/`set` backing properties remain recorded future directions.

## Purpose

Provide `value.operation(...)` dot-call ergonomics and `TypeName.operation(...)` / `Alias.operation(...)` type-level constructor/factory ergonomics for records, enums, `distinct` types, and generic built-in or user type families (such as `List<T>`, `Map<K, V>`, and `Vec<T, N>`) without introducing classes, inheritance, prototypes, or hidden runtime dispatch.

Every dot call lowers statically at compile time to an ordinary function call with identical runtime cost to `module.operation(value, ...)`.

## Declaration shape

Type-attached operations reuse LiteLang's uniform binding syntax (`:= fn`) and separate angle-bracket type parameters ([generic notation](lite://doc/generic-notation#separate-function-type-parameters)):

```text
[pub] TypeName.op := fn[<TypeParams>](receiver: [mut] Self[<...>], ...): ResultType { ... } // instance
[pub] TypeName.ctor := fn[<TypeParams>](...): ResultType { ... }                          // static (no Self receiver)
```

**Receiver differentiation rule:** if the first parameter is explicitly written with `Self` (`Self`, `mut Self`, `Self<...>`, or `mut Self<...>`), the operation is an **instance operation** callable via `value.op(...)` or `TypeName.op(value, ...)`. Otherwise — including zero parameters `fn()` OR any non-`Self` first parameter type, even if it names the owning concrete type explicitly such as `UserProperties.createFrom := fn(v: UserProperties, options: Options): Self` — the operation is a **static (type-level) operation**: it is callable on the type (`UserProperties.createFrom(v, opts)`, `TypeName<Args>.ctor(...)`, or through any transparent concrete/generic `alias` such as `IVec2.zeroed()`, `Vec2.splat(3.5)`, or `Vec2.zeroed<Int>()`), and is rejected on value dot calls (`v.createFrom(opts)` or `v.zeroed()`). `Self` refers directly to the attached `TypeName`, obeying the same explicit parameterization and `name: mut Type` placement rules as ordinary type names ([mut qualifier placement](lite://doc/mut-qualifier-placement)).

### Non-generic nominal types

```text
Vec2 := record {
    x: Float;
    y: Float;
}

pub Vec2.add := fn(a: Self, b: Self): Self {
    Vec2 { x = a.x + b.x, y = a.y + b.y }
}

pub Vec2.scaleBy := fn(v: mut Self, factor: Float): Unit {
    v.x *= factor;
    v.y *= factor;
}
```

### Generic type families and concrete specializations

The agreed [generic parameter inference direction](lite://doc/generic-notation#explicit-generic-names-and-inferred-parameter-declarations)
keeps `fn<...>` binders explicit and allows their annotations to be inferred
from the signature. The following examples use the currently supported forms.

All type parameters stay in `fn<...>`, with no angle brackets on the left-hand side of `:=`, and the receiver uses `Self<...>`:

```text
// Generic operation on a generic type family:
pub List.pushBack := fn<T>(items: mut Self<T>, value: T): Unit { ... }
pub Map.getOr := fn<K, V>(entries: Self<K, V>, key: K, fallback: V): V { ... }

// Receiver type parameter T plus operation-only type parameter U:
pub List.map := fn<T, U>(items: Self<T>, f: fn(T): U): Self<U> { ... }

// Nested generic receiver:
pub List.flatten := fn<T>(items: Self<Self<T>>): Self<T> { ... }

// Operation restricted to one concrete instantiation:
pub List.sum := fn(items: Self<Int>): Int { ... }
pub List.join := fn(items: Self<String>, sep: String): String { ... }
```

Keeping `<...>` solely on `fn<...>` avoids ambiguity between fresh type variables (`T`) and concrete types (`Int`), keeps the right-hand side of `:=` a standalone function expression, and lets receiver-driven inference bind `T` from the receiver before checking callback arguments.

## `self` versus `Self`

LiteLang keeps two distinct roles so receiver typing and direct recursion never collide:

- **`self`** — value reference to the current function itself, preserving selected direct self-recursion `self(...)` ([functions](lite://doc/functions)).
- **`Self`** — type reference to the attached receiver type itself (required for the receiver parameter: `v: Self`, `v: mut Self`, or `items: Self<T>` / `items: mut Self<T>` / `items: Self<Int>`, and usable elsewhere in the signature and body such as `: Self` or `: Self<U>`).

Because the receiver binding is an ordinary named first parameter (`v`, `a`, `items`, `entries`), a recursive type-attached operation can reference both its receiver value and `self(...)` unambiguously. Requiring the receiver to be `Self` (or `mut Self`, parameterized as `Self<...>` for generic families) also ensures every attached operation visibly binds to its owning type rather than an unrelated first parameter.

## Unified call and value semantics

An attached operation is an ordinary function in `TypeName`'s namespace:

- **Dot call:** `p.add(q)` resolves statically to `Vec2.add(p, q)` only when `p`'s type satisfies the receiver's `Self` / `Self<...>` contract (for example, calling `names.sum()` on `List<String>` when `List.sum` requires `Self<Int>` is a compile-time error).
- **Mutating dot call:** `mut Self` and `mut Self<...>` require an explicit call-site grant. See [mutation grants for field receivers](lite://doc/type-operations#mutation-grants-for-field-receivers).
- **Type-qualified call:** `Vec2.add(p, q)` calls the same symbol explicitly.
- **Unbound function value:** `Vec2.add` denotes an ordinary function value of type `fn(Vec2, Vec2): Vec2` with no hidden bound-method closure allocation.
- **No field shadowing:** declaring a type-attached operation with the same name as a field of that type is a compile-time error.
- **Explicit calls for computed reads (selected 2026-11-23):** computed operations such as `.length()`, `.size()`, and `.isEmpty()` are ordinary `fn` type operations called with `(...)`, keeping a sharp visual boundary where `value.field` denotes stored data and `value.op(...)` invokes code. Existing compiler-hardcoded `.length`, `.size`, and `.isEmpty` properties will migrate to explicit calls under [the migration plan](lite://doc/compiler/type-operations-migration-plan); `get`/`set` backing properties are deferred for future design once field privacy and ownership rules exist.
- **No overloading yet (one symbol per `TypeName.op`):** LiteLang has no function or operation overloading yet. Each `TypeName.op` is a single unique binding in `TypeName`'s namespace — declaring two operations with the same name on the same type family (such as `List.sum` for `Self<Int>` and `List.sum` for `Self<Float>`, or coexisting `T.createFrom(v: T, ...)` and `T.createFrom(v: Self, ...)`) is rejected. Once function/operation overloading is introduced in a future milestone, same-name overloads across distinct arities, parameter types, or static-versus-`Self` signatures can be supported. Future overloading, generic constraints, and [interfaces](lite://doc/composition-and-interfaces) remain separate later design decisions.

### Mutation grants for field receivers

The call-site `mut` grant covers the **first method call**. In
`mut a.b.c.d.e.op()`, the receiver is the field path `a.b.c.d.e`. The root
binding must have writable `mut` access, and the fields along the path must
permit that access. The operation can update the original field. An earlier
value copy of the record retains its own values.

```text
mut state.inner.counter.bump();             /* grant to bump */
mut state.inner.counter.bump().toText();    /* grant ends when bump returns */
mut state.inner.counter.view().bump();      /* rejected at read-only view */
state.inner.counter.bump();                 /* rejected because bump requires mut */
```

A read-only first call rejects the grant even if a later call mutates.
Later calls use their own receiver and grant rules. See [compiler mutation lowering](lite://doc/compiler/mutation-lowering) for backend details. See [explicit caller
grants](lite://doc/caller-mutation-grants).

For simple bindings, `mut counter.bump()`, `(mut counter).bump()`, and
`mut (counter).bump()` are equivalent. The agreed grouped field form
`(mut state.inner.counter).bump()` designates the same receiver as the bare
field form. The bare field form is implemented. Support for the grouped
field form is pending on TS and C11.

## Provisional operator hooks (`$getIndex`, `$setIndex`)

Status: **provisional temporary bridge selected 2026-11-23; final operator/interface syntax deferred**.

Until LiteLang settles its long-term operator and [interface](lite://doc/composition-and-interfaces) syntax, owned nominal types may define bracket-indexing behavior using a closed, compiler-reserved `$`-prefixed hook pair on `TypeName.$...` — one unified pair for both positional indexing (`List<T>`, `Array`) and keyed lookup (`Map<K, V>`, user types), rather than splitting `[]` into separate `At` versus `Key` operators:

```text
// Hard builtins in lib/type/list.lts and lib/type/map.lts:
pub List.$getIndex := fn<T>(items: Self<T>, index: Int): T;
pub List.$setIndex := fn<T>(items: mut Self<T>, index: Int, value: T): Unit;

pub Map.$getIndex := fn<K, V>(entries: Self<K, V>, key: K): V;
pub Map.$setIndex := fn<K, V>(entries: mut Self<K, V>, key: K, value: V): Unit;

// Pure-Lite hook on a user nominal record:
pub Grid.$getIndex := fn(g: Self, pos: Int): Int { ... }
pub Grid.$setIndex := fn(g: mut Self, pos: Int, value: Int): Unit { ... }
```

Rules for provisional `$` hooks:

- **Bracket lowering:** `x[k]` lowers to `$getIndex` (built-ins) or overloaded `core/interface.Index<K, V>` (`getIndex`), and `x[a..b]` on user types lowers to `Index<core/interface.Range, V>` (while addressable `List<T>`/`[T; N]`/`Slice<T>` range slicing yields a non-escaping `Slice<T>`). `x[k] = v` lowers to `$setIndex` or `core/interface.IndexMut<K, V>` (`setIndex`), statically requiring writable `mut` access on `x` (or mutable fixed arrays) and `mut Self`. Multiple `Index<K, V>` and overloaded type operations coexist on the same type (positional indexing `xs[i]` alongside range indexing `xs[a..b]` or keyed indexing `xs["sum"]`). Compound updates (`x[k] += v`) evaluate `k` once before reading and writing.
- **Read-only indexing:** a type that defines only `$getIndex` or `Index` admits `x[k]` reads and rejects `x[k] = v` writes at compile time.
- **Closed compiler allowlist:** `$` is reserved strictly for compiler-recognized built-in indexing hooks (`$getIndex` and `$setIndex`; provisional `$getSlice` / `$getMutSlice` hooks were retired in Phase 11). Arbitrary user-invented `$foo` declarations are compile-time errors.
- **Hook-only invocation:** `$getIndex` and `$setIndex` are invoked through bracket syntax (`x[k]`, `x[k] = v`), not exposed as ordinary `x.$getIndex(k)` dot calls.
- **Migration safety:** because `$` is unused in ordinary LiteLang identifiers, migrating to final operator/interface syntax later is mechanical and unambiguous. Positional `[T]` versus keyed `Indexable<K, V>` remains a semantic contract distinction ([indexed sequence contract](lite://doc/indexed-sequence-contract)).

## Ownership and visibility

### Owned nominal types only (selected for now)

Inherent type-attached operations may be declared **only in the module that owns the nominal type**:

- `record` declarations
- `enum` declarations
- `distinct` declarations (which introduce a fresh owned type identity; see [aliases and distinct types](lite://doc/type-aliases#declare-a-fresh-type))
- built-in nominal type families owned by their standard modules (`List<T>`, `Map<K, V>`, `Set<T>`, `String`, scalars)

Visibility follows LiteLang's file-block `pub` rule ([visibility](lite://doc/visibility)):

- `TypeName.helper` (without `pub`) is private to the defining module.
- `pub TypeName.op` travels with `TypeName`: any importer holding a value of type `TypeName` (directly or transitively) can invoke `value.op(...)` without separate operation imports and without cross-module conflict.

```text
// Owned distinct wrapper: operations travel with Scores to importers.
pub Scores := distinct List<Int>;
pub Scores.average := fn(s: Self): Float { ... }
```

### Scoped `Alias.op`, static properties, and foreign-type isolation

In addition to nominal `Type.op` declarations, LiteLang supports:

1. **Static properties** (`[pub] Type.PROP := expr;`, `[pub] Alias.PROP := expr;` with optional `: Type` annotation) on concrete owned types and local aliases, supporting `Type.PROP`, `mod.Type.PROP`, contextual `.PROP`, and compile-time evaluation.
2. **Scoped alias operations** (`[pub] Alias.op := fn(...) ...`) on locally declared transparent aliases, including narrowed generic instantiations (such as `FVec2 := alias Vec<Float, 2>; FVec2.x := fn(v: Self): Float { ... }`).

```text
pub Scores := alias List<Int>;
pub Scores.average := fn(s: Self): Float { ... }

/* Rejected: un-aliased foreign nominal types cannot be patched outside their owning module. */
myLib := import "./someLib";
pub myLib.TheirRec.extra := fn(v: Self): Unit { ... }
```

Scoped `Alias.op` operations are **lexically scoped (non-transitive)**:

- Importing only the underlying type's module does **not** expose an alias extension defined elsewhere.
- Importing the extension module (via `ext := import "..."`, `{ Scores } := import "..."`, or `$preload.lt`) activates `Scores.op` on both `Scores` and matching underlying `List<Int>` values in that module.
- Declaring or importing two visible operations on the same target type with colliding names and signatures is rejected at compile time.

Directly patching a foreign nominal type *without* declaring a local alias remains disallowed; wrap foreign types in either a local `alias` (for scoped operations) or `distinct` (for an independent nominal identity).

## Future direction: explicit imported extensions (deferred)

Status: **recorded future direction, not yet selected or enabled**.

LiteLang intends to revisit **explicitly imported extension operations** on foreign and aliased types in a later design stage — inspired by the extendability of Kotlin and Swift, **without** implicit or ambient activation:

- An extension operation declared in module `B` for a type owned by module `A` would belong to **module `B`'s namespace**, never silently patching `A`'s type globally.
- A consumer `C` that does not import `B` would never see `B`'s extensions.
- In `C`, calling via module qualification (`ext.myType.itsFn(x, ...)`) would remain explicit; enabling dot-call syntax (`x.itsFn(...)`) would require an **explicit lexical opt-in** in `C` (to be designed alongside LiteLang's explicit member-introduction / `using` syntax in [modules and packages](lite://doc/modules-and-packages#distinct-script-and-module-files)).
- Extensions would remain statically resolved, could never override real fields or inherent operations of the owning type, and would report a compile-time ambiguity error if two opted-in extensions collide.

## Reference-language influences

Consulted selectively from the [project reference languages](lite://doc/references#project-reference-languages):

- **Zig and Rust:** zero-cost static method lowering, inherent operations traveling with the defining type, `Self` as receiver type, and coherence for separate compilation.
- **C3 and V:** external receiver functions outside data definitions with ordinary named first parameters (avoiding receiver-keyword collision with `self(...)`).
- **Kotlin, Swift, Scala 3, and Dart:** inspiration for future explicitly scoped extension operations and generic receiver specialization without adopting classes or implicit global patching.

## Open decisions

- **Arbitrary expression `mut` targets:** extending call-site `mut` leases beyond root-binding field paths (for example indexed targets `mut table[key].pushBack(item)`) alongside explicit `mut` rules.
- **Deferred `get`/`set` backing properties:** whether LiteLang later introduces computed property getters/setters after field privacy, backing storage, compound assignment, and `var`-grant rules are established.
- **Explicit call-site type arguments:** syntax for supplying unbound method-only type parameters at instance dot calls (static calls already accept explicit remaining type arguments such as `Vec2.zeroed<Int>()`).
- **Deferred operator/interface syntax & overloads:** replacing the provisional `$getIndex`/`$setIndex` compiler hooks with LiteLang's final operator and [collection operation contract](lite://doc/collection-operation-contracts) syntax (including range slicing and iterators), plus future overloading across arities, parameter types, static-vs-instance signatures, and overloaded `$getIndex`/`$setIndex` hooks (such as positional `xs[i]` alongside range `xs[a..b]`, or coexisting type-level and instance-level index accessors).
- **Explicit extension opt-in syntax:** exact `using`/import syntax, extension grouping, and interaction with future [interfaces](lite://doc/composition-and-interfaces).

## Compiler status

Implemented across both self-hosted TypeScript and C11 compilers. Member dot access routes `module.symbol`, tuple/record fields, enum `.value`, and type-attached operations declared in user modules and `lib/core/*.lts`. See [the type-operations and builtin dot-access migration plan](lite://doc/compiler/type-operations-migration-plan).

## Related concepts

- [Interfaces and type extensions implementation plan](lite://doc/interfaces-and-type-extensions-plan)

- [Documentation index](lite://doc/overview)
- [Type-operations migration plan](lite://doc/compiler/type-operations-migration-plan)
- [Functions](lite://doc/functions)
- [Generic notation](lite://doc/generic-notation)
- [Records](lite://doc/records)
- [Aliases and distinct types](lite://doc/type-aliases)
- [Composition and interfaces](lite://doc/composition-and-interfaces)
- [Mutability](lite://doc/mutability) and [caller mutation grants](lite://doc/caller-mutation-grants)
- [Visibility](lite://doc/visibility) and [modules and packages](lite://doc/modules-and-packages)
- [Decision ledger](lite://doc/decisions-and-open-questions)
- [INV-030 investigation note](lite://repo/research/investigations/INV-030-method-declaration-syntax.md)
