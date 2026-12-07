# Topic 015 — Bare `Type` Attributes (Post-Topic-014)

Status: **Locked & Amended (2026-12-07)**.

## Origin & Motivation

Spawned during [Topic 006](./006-attribute-metadata-and-declarations.md) after locking P1 (`#expr` takes a `comptime` value implementing `Attribute<Target>`), deferred until [Topic 014](./014-type-vs-instance-interface-contracts.md) settled the exact boundary between `Type<T>` and instance `T` interface contracts.

## Locked Specification

**Solved with zero special cases directly by [Topic 014](./014-type-vs-instance-interface-contracts.md) + [Topic 006](./006-attribute-metadata-and-declarations.md):**

1. **No special bare-type attribute rule in the compiler:**
   - [Topic 006](./006-attribute-metadata-and-declarations.md) P1 remains the sole rule: `#expr` evaluates `expr` in a `comptime` context and checks that `expr`'s type implements `Attribute<Target>` (or `Attribute<Any>`).
   - Under [Topic 014](./014-type-vs-instance-interface-contracts.md), a type name `Attr` evaluates to the 0-byte singleton value of type `Type<Attr>`.
2. **Marker attributes (`#Packed`, `#Overlap`, `#Sealed`, etc.) use `impl Type<Attr> as Attribute<Target>`:**
   - Declaring `pub impl Type<Packed> as Attribute<Record>;` makes bare `#Packed` a valid `comptime` value of type `Type<Packed>` implementing `Attribute<Record>`.
   - Because `Packed` itself (instance type) does **not** implement `Attribute<Record>`, `#Packed {}` is automatically rejected at compile time (no redundant `{}` instantiation needed or allowed unless explicitly implemented).
3. **Parameterized attributes (`#Align { bytes = 16 }`, `#Inline { mode = .Always }`, etc.) use `impl Attr as Attribute<Target>`:**
   - Declaring `pub impl Align as Attribute<Record>;` makes instances (`#Align { bytes = 16 }`, or helper values like `#align(16)`) valid `Attribute<Record>` values.
   - Because `Type<Align>` does **not** implement `Attribute<Record>`, bare `#Align` (forgetting required parameters) is automatically rejected at compile time.
4. **Two-step builtin marker attribute migration (`#packed` → `#Packed`):**
   - **Step 1 (Wave 15):** Declare `pub impl Type<Packed> as Attribute<Record>;` (and similarly for `Overlap`, `Sealed`, `NoNiche`, `Pure`) in `lib/lite/intrinsic/attrs.lt`, and keep lowercase comptime bindings (`pub packed: Type<Packed> = Packed;`) alongside `#Packed` while migrating canonical docs and stdlib to `#Packed` / `#Overlap` / `#Sealed` / `#NoNiche` / `#Pure`.
   - **Step 2 (optional follow-up):** Retire the lowercase marker bindings once migration is complete if desired.
5. **Exact value-type attribute queries (zero special cases, 1-to-1 `Type<Foo>` ↔ `@myRec`):**
   - Because `#MyMarker` evaluates to a value of type `Type<MyMarker>`, attribute reflection queries match exact value types:
     - External type reflection: **`Type<Foo>.#(Type<MyMarker>)`** / **`Type<Foo>.hasAttr<Type<MyMarker>>()`** / **`Type<Foo>.getAttr<Type<MyMarker>>()`** (1-to-1 equivalent of `@myRec.#(Type<MyMarker>)`; never `Foo.hasAttr<...>()` or `Foo.#...`).
     - Scope Meta (implicit or `@tag`): `.#(Type<MyMarker>)` / `@tag.#(Type<MyMarker>)` / `.hasAttr<Type<MyMarker>>()` / `@tag.hasAttr<Type<MyMarker>>()`.
   - Parameterized attributes (`impl Align as Attribute<Record>`) continue matching `Align` directly (`Type<Foo>.#Align.bytes`, `Type<Foo>.hasAttr<Align>()`, `@myRec.#Align.bytes`, `.#Align.bytes`).

## Examples

```lite
// Marker attribute: Type<Packed> itself implements Attribute<Record>
pub Packed := record #intrinsic(.AttrPacked) {};
pub impl Type<Packed> as Attribute<Record>;

// Parameterized attribute: instances of Align implement Attribute<Record>
pub Align := record #intrinsic(.AttrAlign) { pub bytes: RawInt; };
pub impl Align as Attribute<Record>;

// Valid
Vec3    := record #Packed { x: Float32; y: Float32; z: Float32; };
Aligned := record #Align { bytes = 16 } { x: Float32; y: Float32; };

// Compile-time errors
Bad1 := record #Packed {} { x: Float32; };  // ERROR: Packed does not implement Attribute<Record> (use #Packed)
Bad2 := record #Align { x: Float32; };      // ERROR: Type<Align> does not implement Attribute<Record> (missing bytes)
```

## Verification Gate

- `#Packed` passes typechecking purely through `Type<Packed>` implementing `Attribute<Record>` (zero special-case attribute name handling in parser/sema).
- `#Packed {}` and bare `#Align` produce clear compile-time diagnostics citing missing `Attribute<Record>` conformance on `Packed` and `Type<Align>` respectively.
- User-defined marker attributes (`pub MyMarker := record {}; pub impl Type<MyMarker> as Attribute<Record>;`) work identically to built-in `#Packed` across all targets.
