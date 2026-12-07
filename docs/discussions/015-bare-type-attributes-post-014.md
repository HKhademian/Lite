# Topic 015 — Bare `Type` Attributes (Post-Topic-014)

Status: **Locked & Reported (2026-12-07)**.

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
4. **Canonical builtin attribute migration:**
   - Zero-argument marker attributes in `lib/lite/intrinsic/attributes.lt` (and `lib/type/attributes.lt`) may declare `pub impl Type<Attr> as Attribute<Target>;` so both bare `#Packed` (type-singleton marker) and `#packed` (comptime alias/value if exported) operate through one uniform mechanism with zero hardcoded parser or checker special cases.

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
