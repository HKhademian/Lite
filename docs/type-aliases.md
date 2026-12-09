# Aliases and distinct type declarations

The selected design uses `alias` to give a type or an existing symbol another
name. The `distinct` declaration creates a fresh type identity from a type
expression. Record and enum declarations create their own nominal types.

**Compiler status.** Transparent type aliases (`Name := alias TypeExpression`, including generic `Name := alias<...> TypeExpression`), distinct nominal types (`Name := distinct TypeExpression`, including generic `Name := distinct<...> TypeExpression` with explicit `cast<T>(expr)` and context-inferred `cast(expr)`), lexically scoped symbol/module/function aliases (`xalias := alias x1`, `points := alias pointLib`, `f := alias g`, including `pub` re-exports), and specialized or partially specialized generic function aliases (`ivec2 := alias vecN<Int, 2>`, `splat2 := alias<T: Type<Numeric>> splat<T, 2>`) are implemented across both TS and C11 backends; legacy `:= type` declarations have been migrated to `:= alias`.

## Name a structural type or an existing type

```text
Point0 := alias (x: Int, y: Int);
Point1 := alias [Int; 5];
Point5 := alias Point1;

x1: Point1;
x5: Point5 = x1;
```

`Point0` names the structural named-tuple type. `Point1`, `Point5`, and
`[Int; 5]` all denote the same structural array type. `x5` is a separate
variable initialized from the value of `x1` under ordinary value-transfer rules.

A type alias accepts a complete type expression, including a tuple, array,
union, fallible type, generic application, or function signature. Each form
retains its existing type grammar and precedence. For example,
`Value := alias | String | Int` and `Value := alias String | Int` name the same
union. Type aliases can be declared at file scope and inside blocks. A type
annotation can refer to a later type alias under the applicable forward
type-lookup rules.

## Give an existing symbol another name

```text
xalias := alias x1;

pointLib := import "./points";
points := alias pointLib;
```

`xalias` and `x1` name the same variable and share its storage. A read through
either name observes the same value. A write through either name is visible
through the other when the corresponding reassignment or held-data mutation
permission allows it. Declaring an alias creates no storage and grants no
additional access.

A reference to a function can likewise acquire a second name while preserving
the callable it denotes. `import` introduces the local module name `pointLib`
directly. `points` resolves to that same module with its existing visibility
rules.

Resolve alias operands in the ordinary lexical namespace. A name can denote a
type, variable, function, or module. In particular, a local value binding that
shadows a type name still resolves to a value, so using it as a type annotation
is a type error. Capitalization plays no role. Resolution must respect scope,
visibility, and initialization. Chaining aliases preserves the original target
and cycles are errors.

The initial symbol-alias contract covers existing names and type expressions.
Computed expressions such as `alias (a + b)` have no alias meaning in this
contract. Aliases of fields or indexed places remain open, including when a
receiver or index would be evaluated and how long the resulting place remains
valid.

### Transparent `alias` propagation for static type operations

Any static or instance operation owned by an underlying nominal type is automatically available through transparent concrete or generic aliases with pre-bound compile-time arguments.

### Type-attached operations and scoped extensions (`Alias.op` = `Target.op`)

```text
pub Vec  := record<T: Type<Number>, N: Int> { data: [T; N]; }
pub Vec2 := alias<T: Type<Number>> Vec<T, 2>;
pub FVec2 := alias Vec<Float, 2>;
pub IVec2 := alias Vec<Int, 2>;

pub Vec<T, N>.zeroed := fn(): Self { res: Self; res };
pub Vec<T, N>.splat  := fn(val: T): Self { ... };

pub FVec2.ZERO := FVec2 { data = [0.0, 0.0] };  /* contextual `.ZERO` and `FVec2.ZERO` */
pub FVec2.x    := fn(v: Self): Float { v.data[0] };
```

Under the **Single Transparency Law**, `alias` introduces only a lexical name — never a distinct type identity, storage slot, or permission upgrade. Writing `IVec2.myOp`, `Vec<Int, 2>.myOp`, or `MyVec.myOp` resolves identically to the canonical target `Vec<Int, 2>`. Whether a type-attached operation is **inherent** or a **scoped extension** depends **only** on which module defines it:

- **In the canonical type's defining module:** the operation is inherent and travels with the type everywhere (subject to normal `pub` visibility).
- **In an external module `m`:** the operation is a **scoped extension** owned by `m` (requiring `pub` to export). It is invisible outside `m` unless a caller imports `m` (`ext := import "m"` / `[pub] { ... } := import "m"`, or through a downstream barrel re-exporting `pub import "m";`) **or** selectively imports a `pub` symbol from `m` whose canonical type matches (e.g., `{ MyVec } := import "m"` where `pub MyVec := alias IVec2`), which activates `m`'s matching `pub` extensions on all aliases and the underlying canonical type alike.
- **Zero Silent Ambiguity:** colliding operations/extensions on the same canonical target type (within one module or across imported modules) are a compile-time error citing the conflicting `file:line` declarations.

### Private-target re-export (`pub U := alias T`)

A `pub` alias may re-export a private binding (`pub U := alias T`, `pub f := alias privFn`, `pub val := alias privVal`). Visibility is checked on the accessed binding (`U`, `f`, `val`); internal fields and members of `T` keep their own `pub`/private visibility, and `var`/`mut` permissions are never upgraded.

### Specializing standalone generic functions with `alias`

Implemented in Phase 17 on both TS and C11 backends:

```text
pub IVec2 := alias Vec<Int, 2>;
pub ivec2 := alias vecN<Int, 2>;
pub zeroIVec2 := alias zeroVec<Int, 2>;
pub splat2 := alias<T: Type<Number>> splat<T, 2>;
```

- **Uniform symmetry:** Uses the exact same `alias` and `alias<...>` syntax
  already implemented for generic type aliases (`alias Vec<Int, 2>`,
  `alias<T> Vec<T, 2>`).
- **Zero wrapper overhead:** Resolves directly to the specialized target
  callable at compile time across both TS and C11, emitting no runtime
  forwarding function.
- **Signature preservation:** Specializing compile-time parameters preserves the
  target function's runtime parameter list. For example, `vecN<Int, 2>` keeps
  `(data: [Int; 2]): Vec<Int, 2>` rather than turning into a positional scalar
  helper `(x: Int, y: Int): IVec2`; targets such as `zeroVec<Int, 2>` and
  `splat<T, 2>` match 1-to-1.
- **Module aliases, specializations, and generative clones:** The exact same
  `alias` / `alias<...>` syntax extends to re-binding modules (`solver := alias file1.solver`)
  and specializing parameterized modules (`solver4f := alias solverT<4, Float>`,
  `solverFloat := alias<W: Int> solverT<W, Float>`), while `distinct` / `distinct<...>`
  creates fresh generative module instances (`c := distinct import "./counter"`,
  `Cache := distinct<Domain: Type> import "./cache"`). Bare `:=` module bindings without
  `alias` or `distinct` are rejected. See [inline and parameterized modules](lite://doc/modules-and-packages#inline-modules-parameterized-modules-and-block-local-imports)
  and [generative module re-instantiation](lite://doc/modules-and-packages#generative-module-re-instantiation-distinct-module).

## Declare a fresh type

```text
Point2 := record { x: Int, y: Int }
Point3 := enum { x, y }
Point4 := distinct Point1;
```

Each declaration introduces its own type identity. Because `Point1` resolves
to `[Int; 5]`, writing `Point4 := distinct [Int; 5];` in place of the last
line has the same meaning. Each separate `distinct` declaration creates its
own identity even when several declarations use the same underlying type.
An alias of `Point4` preserves `Point4`'s identity.

A distinct type shares its underlying representation subject to the target's
layout and ABI contract. An established `[Int; 5]` value cannot be assigned
implicitly to `Point4`, and an established `Point4` value cannot be assigned
implicitly to `[Int; 5]`. Existing rules for contextual fresh literals are a
separate contract: in [`lib/type/meta.lt`](lite://repo/lib/type/meta.lt) (`lib/lite/intrinsic/meta.lt`),
the `#sealed` meta category `Distinct<Base>` matches any `distinct` chain whose
underlying base reaches `Base` (`Id := distinct String; StudentId := distinct Id;`
satisfies both `Distinct<Id>` and `Distinct<String>`). Combined with
[`lib/type/literal.lt`](lite://repo/lib/type/literal.lt)'s literal protocols,
`distinct` types automatically inherit contextual literal construction from
their base chain (including compile-time numeric bounds checks on `distinct`
integer types and ambiguity diagnostics when an unannotated polymorphic literal
flows into conflicting targets such as `CityId` vs `String`), while keeping
arbitrary methods and operators isolated unless explicitly implemented (`UserId * UserId`
is rejected unless `UserId` implements `Mul`). Explicit `cast<T>(expr)` / `cast(expr)`
converts between a `distinct` type and its base. The earlier design review also
specifies default same-type equality and compatible hash reuse where the backing
type supports them. Backing representation alone does not grant mixed-type
equality or arithmetic. See [the core type review](lite://repo/research/investigations/language-review/01-core-types.md#12-identity-and-distinct-types).

The same `alias` vs. `distinct` symmetry applies to compile-time modules: `alias M` shares `M`'s identity, static globals, and nominal types, whereas `distinct M` (and `distinct<...> M`) creates a fresh generative module instance with independent static storage and incompatible nominal types (`c1.Handle != c2.Handle`, with no `cast` between instances). See [generative module re-instantiation](lite://doc/modules-and-packages#generative-module-re-instantiation-distinct-module).

## Example outcomes

- `x5: Point5 = x1` is accepted with ordinary array value transfer.
- With `x1` declared as `mut x1: Point1;`, writing `xalias[0] = 9` is
  observable as `x1[0] == 9`. The same write is rejected without writable
  access to `x1`.
- `Other := distinct [Int; 5]` declares a different type from `Point4`.
  Passing an established `Other` value to a parameter of type `Point4` is
  rejected without an explicit conversion.
- A module member accessible through `pointLib` is accessible through
  `points` under the same visibility rules. Private members stay private.

See [record type identity](lite://doc/record-type-identity),
[enums and variants](lite://doc/enums-and-variants),
[type-attached operations](lite://doc/type-operations),
[mutability](lite://doc/mutability), and [grammar sketch](lite://doc/grammar-sketch).
