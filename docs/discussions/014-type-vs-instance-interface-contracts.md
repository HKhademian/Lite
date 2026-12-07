# Topic 014 — Type-Level vs. Instance-Level Interface Contracts

Status: **Locked & Amended (2026-12-07)**.

## Origin & Motivation

Spawned during [Topic 006](./006-attribute-metadata-and-declarations.md) and directly informing [Topic 011 (`11C`–`11D`)](./011-zero-special-cases-compiler-audit.md) and [Topic 015](./015-bare-type-attributes-post-014.md):

1. **Repo ground-truth bug in `lib/lite/intrinsic/meta.lt:43-95`:** Type-level metadata (`Type.name`, `Type.bitSize`, `Type.byteSize`, `Type.byteAlign`, `Enum.variantCount`, `Record.fieldCount`, `Tuple.length`, `Union.variantCount`, `Array.length`) and instance-level metadata (`Enum.name`, `Enum.value`) were all declared identically as `property { get := fn(self: Self): ... }` and attached directly onto `T`, forcing hardcoded compiler switches to distinguish `Color.name` from `Color.Red.name` and polluting every user type's namespace (`T.name`, `T.byteSize`, `T.length`, `T.fieldCount`, `T.variantCount`, `Color.from`).
2. **Type-singleton conformance (`impl Type<T> as C`):** Needed a clean, zero-special-cases way for a compile-time `Type<T>` itself (not runtime instances `x: T`) to conform to an interface contract — e.g. `pub impl Type<Packed> as Attribute<Record>;` ([Topic 015](./015-bare-type-attributes-post-014.md)) or `pub impl Type<User> as Schema { ... }` — without colliding with `impl T as I` or leaking onto `T`.

## Locked Specification

### 1. Universal Dot-Access Sugarability Rule (Zero Magic)

- `Self` has no special semantics beyond [Topic 003](./003-self-semantics-and-module-contracts.md): it is a transparent contextual `alias` of the bound target (`T`, `Type<T>`, `M`, etc.). Lowercase `self` remains an ordinary identifier with zero special meaning.
- Runtime instances (`x: T`) are pure memory maps (`pub` fields only). Every non-field dot access on an instance is pure call-routing sugar feeding the instance as the first argument:
  - `x.f(a, ...)` ≡ `T.f(x, a, ...)`
  - `x.p` ≡ `T.p.get(x)`
  - `x.p = v` ≡ `T.p.set(mut x, v)`
- **Exact sugarability condition:** A member attached to `T` (via `T.op := ...` or `impl T as I`) is **sugarable on instances `x: T`** iff its first parameter's canonical type (after resolving `Self` and transparent aliases) is `T`, `mut T`, or `var T` (parameter name is irrelevant).
- **Non-sugarable members:** Any member attached to `T` whose first parameter is **not** canonical `T` / `mut T` / `var T` — including `fn(): Self` (`Defaultable.default`), `fn(text: String): Option<Self>` (`Parsable.parse`), `property { get := fn(): R }` (getter with no `Self` parameter), and static constants (`Int.MAX`) — simply cannot receive an instance, has **0 instance memory footprint**, and is accessible on `T.m` only (`x.m` is a compile-time error).
- **Bare interface values (`fn(c: Codec)`):** Lite has no artificial object-safety ban on interfaces that mix sugarable and non-sugarable members. On a bare interface value `c: Codec`, sugarable members (`c.toText()`) work directly, while non-sugarable members (`fromText`) are already uncallable on any instance value (`c.fromText(...)` is a compile error, and `Codec.fromText(...)` has no selected concrete type).

### 2. Removing `Type<T>` Special Cases — Ordinary Generic 0-Byte Singleton (`Type<T>.*` & `impl Type<T> as C`)

We are **not** adding a special feature for `Type<T>` — we are **deleting** the compiler's legacy special-case bridge that secretly moved `Type.*` / `Enum.*` / `Record.*` metadata onto `T`, so `Type<T>` obeys the exact same generic-type rules as `Vec<Int, 2>`, `List<T>`, `Grid<T>`, and `FieldOf<T>`:

- **0-byte singleton value type (zero hardcoded rules):** `Type<T>` (`pub Type := record<T: Type> #intrinsic(.TypeMetaType) {};` / 0-byte singleton whose sole inhabitant is `T`, with `Type<Type<T>>.byteSize == 0`) follows the exact same rules as `Unit` / `record {}`:
  - `tt: Type<T>;` (zero-init) is a valid **0-byte singleton** holding `T` (compiles away to zero runtime bytes — unlocking zero-cost phantom fields `Phantom := record<T: Type> { marker: Type<T>; };` and type-inferred value args `sizeOf := fn<T: Type>(_: Type<T>): Int { Type<T>.byteSize }; sizeOf(Int)`).
  - Bare **`t: Type;`** (unparameterized) is rejected at runtime by the **exact same existing rule** that rejects bare `x: List;` or `x: Option;` (uniformly rejecting omitted required generic type arguments across `Record` / `Enum` / `Distinct` / `Alias` — even if `Any`/`Unknown` is ever added, omitted type arguments require an explicit declaration-site default like `<T, E = Error>`). Zero hardcoded `Type` exception and zero hidden runtime RTTI.
  - *(If any type ever needs to forbid runtime instantiation later, that belongs on a general attribute such as `#comptimeOnly`, never a hardcoded `Type` check.)*
- **Strict isolation via existing generic `impl` rules (zero special cases):** Just as `impl Vec<Int, 2> as InterfaceZ` and `Vec<Int, 2>.opW := ...` attach strictly to `Vec<Int, 2>` and never leak onto `Int`, **nothing attached to `Type<T>` ever leaks onto `T` or instances `x: T`**:
  - `pub impl T as I` attaches strictly to **`T`** (`Self = T`). Accessible via `T.m` (and `x.m` when sugarable). Satisfies `T: Type<I>` and bare interface values `v: I`.
  - `pub impl Type<T> as C` attaches strictly to **`Type<T>`** (`Self = Type<T>`), **never** to `T`. Accessible via **`Type<T>.m`**.
  - `impl Type<T> as C` is grammatically unambiguous in `impl` target position (blanket impls always use `impl<T: Type<Constraint>> T as I`, never `impl Type<Constraint> as I`).
- **Using `Type<T>` conformances (zero new generic constraint syntax):**
  - Direct member access: `Type<User>.tableName`, `Type<User>.version`.
  - Constrained generic type parameter: `fn<S: Type<Schema>>(): String { S.tableName }` accepts `register<Type<User>>()` directly (`Type<User>` satisfies `Schema`; `register<User>()` is a compile-time error unless `User` itself implements `Schema`).
  - Value passing (unlocks [Topic 015](./015-bare-type-attributes-post-014.md)): `T` evaluates to the 0-byte singleton value of type `Type<T>`, so passing `T` to any slot expecting `C` (e.g. `#Packed` where `pub impl Type<Packed> as Attribute<Record>;`, or `fn(s: Schema)` with sugarable methods) works identically to an empty `record {}` implementing `C`.
  - Compound two-level generic bounds (e.g., `where Type<T>: Schema` or `where List<T>: Serializable`) are intentionally **not** added in Topic 014 and remain cleanly deferrable as an orthogonal future topic; non-sugarable members in `impl T as Schema` already have 0 instance bytes when `fn<T: Type<Serializable, Schema>>(row: T)` is desired.

### 3. Pure `lib/lite/intrinsic/meta.lt` Alignment (Zero Namespace Pollution on `T`)

All type-level metadata reflection — including `Enum.from` — moves strictly onto **`Type<T>`** (matching `FieldOf<T>`, `FieldType<T, F>`, `fieldOffset<T, F>()`, `MapFields<R, W>` already in `meta.lt`), leaving every user type `T`'s namespace 100% collision-free (even if a record has `name`/`byteSize`/`fieldCount` or an enum has a variant named `from`!):

```lite
// Backing-value type helper (Layer-0 pure, works for value-backed enums, future record-backed class-enums, and unbacked plain enums -> RawInt):
pub EnumValue := distinct<E: Type<Enum>> #intrinsic(.Meta.EnumValueType);

// Type-level reflection — strictly on Type<T> (0 leak onto T, no Self param):
pub Type<T: Type>.bitSize             := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaTypeBitSize); };
pub Type<T: Type>.byteSize            := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaTypeByteSize); };
pub Type<T: Type>.byteAlign           := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaTypeByteAlign); };
pub Type<T: Type>.name                := property: RawString { get := fn(): RawString #intrinsic(.MetaTypeName); };
pub Type<E: Type<Enum>>.variantCount  := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaEnumVariantCount); };
pub Type<E: Type<Enum>>.from          := fn(raw: EnumValue<E>): E? #intrinsic(.MetaEnumFrom);
pub Type<R: Type<Record>>.fieldCount  := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaRecordFieldCount); };
pub Type<T: Type<Tuple>>.length       := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaTupleLength); };
pub Type<U: Type<Union>>.variantCount := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaUnionVariantCount); };
pub Type<A: Type<Array>>.length       := property: RawInt    { get := fn(): RawInt    #intrinsic(.MetaArrayLength); };

// Instance-level enum reflection — takes `e: Self`, accessed strictly on enum values (`e.name`, `e.value`):
pub Enum.name  := property: RawString       { get := fn(e: Self): RawString       #intrinsic(.MetaEnumName); };
pub Enum.value := property: EnumValue<Self> { get := fn(e: Self): EnumValue<Self> #intrinsic(.MetaEnumValue); };
```

- **Enum kinds for `EnumValue<E>` and `Type<E>.from`:**
  - Value-backed enums (`enum : Int4` / `Int8` / `String` / `Float32` / `Bool`) and future record-backed "class-enums" (`enum : PlanetInfo`): `EnumValue<E>` resolves to the **exact** declared backing type (never silently widened — e.g. `Int4` for `enum : Int4`).
  - Unbacked plain enums (`enum { Red; Green; }`): `EnumValue<E>` resolves to `RawInt` (ordinal tag), allowing `Type<Color>.from(0)` (retiring the legacy plain-enum restriction in `value-enums.test.lts:180`).
  - Payload / ADT enums (`enum { Click(Int, Int); Quit; }`): `Type<Event>.variantCount` and `e.name` work, while `Type<Event>.from(...)` is a **compile-time error** (cannot synthesize missing payload fields from a tag alone).
- **External attribute reflection lives on `Type<T>` (1-to-1 with `@tag` Scope Meta, zero namespace pollution on `T`):** External queries use **`Type<Foo>.#A`**, `Type<Foo>.#(Type<MyMarker>)`, `Type<Foo>.hasAttr<A>()`, `Type<Foo>.getAttr<A>()`, `Type<Foo>.tryGetAttr<A>()`, `Type<Foo>.listAttrOf<A>()`, and `Type<Foo>.attrs` — exact 1-to-1 equivalent of `@myRec.#A` / `@myRec.hasAttr<A>()` / `.#A` / `.hasAttr<A>()` on Scope Meta (never `Foo.hasAttr<...>()` or `Foo.#A`).
- Legacy direct `T.bitSize`, `T.byteSize`, `T.byteAlign`, `T.name`, `E.variantCount`, `E.from(raw)`, `R.fieldCount`, `Tup.length`, `U.variantCount`, `A.length` are retired and migrated to `Type<T>.*`.

## Examples

### Valid

```lite
Color := enum { Red; Green; from; name; }; // zero collision with reflection names!

bits   := Type<Int>.bitSize;               // 64
bytes  := Type<Color>.byteSize;            // enum storage bytes
tName  := Type<Color>.name;                // "Color"
vCount := Type<Color>.variantCount;        // 4
parsed := Type<Color>.from(0);             // Option.Some(Color.Red)
vName  := Color.Red.name;                  // "Red" (instance property on Enum)
vTag   := Color.Red.value;                 // 0     (instance property on Enum)

pub Schema := interface {
    pub tableName: String;
    pub version: Int;
};
pub User := record { pub id: Int; pub name: String; };
pub impl Type<User> as Schema {
    tableName := "users";
    version   := 1;
};

t := Type<User>.tableName;                 // "users" (0 instance bytes on User)
register := fn<S: Type<Schema>>(): String {
    S.tableName + "@" + S.version.toText()
};
reg := register<Type<User>>();             // "users@1"
// Zero-byte singleton usage (identical to Unit / record {}):
tt: Type<Int>;                             // OK: 0-byte singleton value `Int` (`Type<Type<Int>>.byteSize == 0`)
sizeOf := fn<T: Type>(_: Type<T>): Int { Type<T>.byteSize };
intSz  := sizeOf(Int);                     // OK: infers T = Int, 0 runtime bytes
Phantom := record<T: Type> { marker: Type<T>; }; // OK: 0-byte phantom record
```

### Compile-Time Errors

```lite
t: Type;                     // ERROR: missing generic type argument `<T>` (same rule as bare `x: List;`)
_ := Int.bitSize;            // ERROR: bitSize lives on Type<Int>, not Int
_ := tt.bitSize;             // ERROR: Type<Int>.bitSize has no Self param, not sugarable on values
_ := Color.variantCount;     // ERROR: variantCount lives on Type<Color>, not Color
_ := Color.from(0);          // ERROR: `from` is Color's enum variant, not Type<Color>.from
_ := Color.Red.byteSize;     // ERROR: byteSize lives on Type<Color>, not Color instances
_ := User.tableName;         // ERROR: Schema is implemented on Type<User>, not User
_ := user.tableName;         // ERROR: Schema is implemented on Type<User>, not User instances
_ := register<User>();       // ERROR: User does not implement Schema (only Type<User> does)
_ := (1).parse("2");         // ERROR: Int.parse first param is String (not Int), not sugarable
```

## Verification Gate

- Dot-access sugarability checks strictly canonical 1st parameter type (`T` / `mut T` / `var T`) across functions and property getters/setters; zero checks on parameter name `"self"`.
- `Type<T>` lowers as a 0-byte singleton value type (`Type<Type<T>>.byteSize == 0`, `tt: Type<T>;` zero-inits cleanly, `Phantom<T>` is 0 bytes, bare `t: Type;` fails with the standard missing-type-argument error).
- `pub impl Type<T> as C` compiles via existing generic `impl` machinery, isolates members strictly onto `Type<T>.*` with zero leakage onto `T.*` or instances `x: T`, works with `fn<S: Type<C>>()`, and allows `T` (as the 0-byte singleton value of `Type<T>`) to satisfy `C` (including `#Attr` in [Topic 015](./015-bare-type-attributes-post-014.md)).
- `lib/lite/intrinsic/meta.lt` declares all type-level reflection (`bitSize`, `byteSize`, `byteAlign`, `name`, `variantCount`, `from`, `fieldCount`, `length`) as constrained generic extensions on `Type<...>` and instance-level (`name`, `value`) on `Enum` (`fn(e: Self)`), with all stdlib (`primitives.lt`, `simd.lt`, `list.lt`, `number.lt`, `pure-containers.lt`, `alloc.lt`), tests, and docs migrated and passing across C11, Direct `.wasm`, and LiteVM.
