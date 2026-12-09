# Records

Status: **implemented across C11, Direct `.wasm`, and LiteVM**: nominal records (`:= record { ... }`), private-by-default fields with explicit `pub` visibility (`Plan 10 Stage O2`), value record spreads (`Record { ...base, field = val }`, `{ ...base, extra = 1 }`, `(...pt)`, `draw(...pt)`), flat compile-time type spreads (`...Base;`), named embedded spreads (`...base: Base;`), declared and dependent field defaults, `= name` shorthand, destructuring patterns, `record #overlap`, and distinct identity per declaration.

## Purpose

Combine named fields in one value. A record contains all its fields together; an enum instead selects one case. Record fields are **private to their defining module by default**; mark externally accessible data fields with `pub` (see [visibility](lite://doc/visibility)).

## Template

```text
pub Name := record {
    internalState: Int;
    pub field: Type;
}
```

The uniform binding names the record type. The declaration body lists fields; it is not an executable block with a final-expression result. Ordinary field separators follow the lexical rules: a final separator inside the body and a trailing semicolon after the complete declaration are optional and allowed.

## Example

```text
Student := record {
    name: String;
    grade: Int;
}
```

Student names the record type, name is a String field, and grade is an Int field. This replaces the earlier `Student := type { ... }` record sketch. To give an existing type another name, use the selected `Alias := alias TypeExpression` form. See [aliases and distinct type declarations](lite://doc/type-aliases).

## Field values and named patterns

Declared fields use field: Type. Supplying their initial values uses field = expression. An explicit construction type is allowed, but can be omitted when the expected record type is uniquely known:

```text
student: Student = { name = "Ali", grade = 12, }
other := Student { name = "Sam", grade = 10, }
```

The complete record construction ends the declaration item without a semicolon. Omit the optional trailing semicolon at every nesting depth; this also applies to field declarations with block/record default initializers. Commas between supplied value fields remain required. The grammar still permits a trailing semicolon; see [record literal boundaries](lite://doc/record-initialization) and the [shared semicolon rule](lite://doc/lexical-structure#semicolon-style-after-closing-braces).

The same contextual rule applies to nested record fields. If Registration declares a Student-valued student field, `Registration { student = { ... }, ... }` need not repeat Student. Initialization does not require var merely because it uses =. No search through unrelated record types by field names is implied.

Deconstruction uses unified `field as local` / bare `field` clauses (`=` is reserved exclusively for construction and assignment):

```text
{ name as studentName, grade as studentGrade, } := student;
{ grade: Int, name as studentName, } := student;
```

The second pattern binds grade with an Int constraint. General clauses are destinationPattern = sourceField. Type-only testing uses { : Int = grade, }, equality can use { == expectedGrade = grade, } or the retained compact { grade == expectedGrade, }. A record-pattern clause is not an executable assignment statement, so `_ = grade` there introduces an unused-allowed binding rather than requiring an existing var _.

Named pattern braces get their shape from the source contract; they do not instantiate a type or alter nominal identity. There is no type-name prefix in the selected named-record pattern grammar. To distinguish a particular nominal type, use an explicit type test before deconstruction. See [aggregate clauses](lite://doc/aggregate-patterns#named-field-clauses).

### No construction-shaped record patterns

Keep `TypeName { ... }` for construction expressions, not as an alternative named-record deconstruction form. The same rule applies recursively to nested records. Known source types do not need to be written again, and field extraction must not silently add a nominal type test. Explicit tests keep the existing `: Type` spelling:

```text
/* Known source contract: extract its fields. */
{ name as studentName, grade as studentGrade, } := student;

/* Broader input: test the type before extracting. */
if person: Student and {
    name as studentName,
    grade as studentGrade,
} := person {
    show_student(studentName, studentGrade)
}

/* Nominal record pattern in match (supports union narrowing). */
match person {
    Student { name as studentName, grade as studentGrade, } { show_student(studentName, studentGrade) }
}
```

This restriction concerns record-pattern productions. It cannot ban every identifier followed by braces: in `match person { Student {} }`, bare Student is an ordinary binding name and the following braces are its empty arm body. That is not a Student type test or record deconstruction. Do not use capitalization or lookup of an outer type to change that binding meaning. Enum-case selectors such as `.Some(...)` still test a case and are unaffected; positional constructor-family patterns remain separate schema/type-test proposals.

### Copy-on-write field updates

In the generated-TS compiler, a `var` record binding supports direct 1- and 2-level field assignment and compound updates (`=`, `+=`, `-=`, `*=`, `/=`, `%=`) using value-preserving copy-on-write:

```text
var player := Player { pos = Vec2 { x = 0, y = 0 }, hp = 100 };
snapshot := player;
player.hp -= 10;
player.pos.x += 5;
// snapshot.hp is still 100 and snapshot.pos.x is still 0
```

### Same-name field shorthand

Bare `{ name }` same-name binding and `field as local` / `field as <pattern>` / `field as _` are the unified forms in record patterns (`{ label as a, other } := rec;`, `{ label, other: Int } := rec;`, and inside `match` record arms such as `{ name, age as >= 65 }`). Record construction keeps explicit `User { = name, = age }` / `field = expr`. Bare `{ _ } := rec` remains rejected; write `age as _` to explicitly discard or skip a field.

Removing record from the declaration is a separate proposal. `User := { name: String; age: Int; }` would make braces introduce a type as well as executable blocks and contextual data. Nonempty type-only field entries could potentially distinguish that form syntactically, but empty `{}` already means a Unit-valued block, and future field defaults can resemble ordinary typed declarations. Retain `User := record { ... }` until an explicit grammar settles those cases; do not choose by capitalization or whichever interpretation type-checks.

An explicit type position is a narrower case: the proposed `stats: { points: Int; level: Int = 1; }` can omit record because colon already requires a type. This is an unnamed record type, unlike braces in a record-value initializer or executable body. Distinct identity per inline declaration is selected; its shorthand and full type grammar remain proposals. See [inline record types](lite://doc/record-initialization#6-unnamed-record-type-inside-a-record-proposal).

### Reference comparison and tradeoff

- Rust's struct-pattern grammar includes a path before its field braces. LiteScript deliberately keeps that type/constructor selection separate from its selected named-field extraction. Source: [Rust struct patterns](https://doc.rust-lang.org/reference/patterns.html#struct-patterns).
- Dart object patterns include a named type and test it before extracting properties. This is useful for nominal selection; LiteScript already has explicit colon type tests for that job. Source: [Dart object patterns](https://dart.dev/language/pattern-types#object).
- Kotlin demonstrates destructuring without repeating the source type name, using component operations. That supports the usability direction, but does not supply LiteScript's named-field syntax or matching contract. Source: [Kotlin destructuring](https://kotlinlang.org/docs/destructuring-declarations.html).

Omitting the type name shortens known-type and deeply nested extraction. The cost is an extra explicit type test when nominal discrimination is intended. Field shape alone must not establish nominal identity, expose private fields, or introduce arbitrary runtime reflection. Broader-input field compatibility and missing-field behavior still need the shared pattern contract.

### Context and brace boundaries

Record shorthand requires a known expected record type, as in an annotated initializer or predefined nested field. A field initializer's right-hand side is an expression, while a deconstruction clause's right-hand side is a source-field selector. Their syntactic contexts decide these roles; moving data is always toward the left, with copy/move/borrow details left to the memory model.

Function/if/loop/match bodies remain executable blocks even when their expected result is a record; do not reinterpret a body as initialization. Empty contextual initialization is selected: `user: User = {}` creates a record using its declared-default construction policy, while an empty executable body still produces Unit. Full expression grammar must express these distinct roles, including single-field cases. Do not resolve ambiguous syntax by choosing whichever interpretation happens to type-check. Construction in other expected-type positions, exact inference propagation, omitted/default fields, and diagnostics still need a full contract.

## Access and composition

Separately declared record types are distinct even when their fields are identical, including unnamed inline types. Convert by explicitly reconstructing the destination through its exposed construction contract; equal fields alone do not permit assignment. Type-head omission in construction and deconstruction does not change that identity. See [record type identity](lite://doc/record-type-identity).

### Records and labeled tuples

Selected 2026-11-15: records are field-oriented values, distinct from ordered
labeled tuples. Record construction, field access, and record deconstruction
use field names, not positional component selection. Declaration order does not
make a record field accessible by a tuple position. This is a source-level
rule and does not determine physical field layout.

```text
User := record { name: String; age: Int; }
user := User { name = "Ali", age = 10, }
user.name;                         /* valid field access */
{ name as person_name, age as years, } := user; /* named field pattern */
User { "Ali", 10, };               /* rejected: positional field construction */
user.0;                            /* rejected: record positional access */
(name, age) := user;               /* rejected: tuple positional pattern */
```

These are specification cases, not claims of compiler support. Named-pattern
coverage and omission rules remain open. Record construction supplies fields by
name and still follows the separate rules for omitted fields and defaults. Tuple positions and labels
keep their own rules; equal fields do not imply record/tuple compatibility.

The design also selects `UserID := distinct String` and
`UserData := distinct (name: String, age: Int)`. Each declaration has a fresh
identity and an underlying type. See [aliases and distinct type declarations](lite://doc/type-aliases)
for the implementation status and open conversion and operation rules.

The [record creation and initialization overview](lite://doc/record-initialization) separates zero initialization, selected by an omitted simple typed initializer, from declared-default construction with = {}. A general explicit zero-value expression is under design. Zero initialization bypasses declared field defaults. Every type, including all record fields, must map all-zero storage to a valid language value; there is no zeroability eligibility restriction. Empty contextual record initialization is selected. Field-default resolution and inline-type grammar still need formalization; they do not silently complete this document's other initialization/type-system contracts.

Records support the composition-first direction: fields can contain other data types, and interfaces describe behavior. Declaration and field visibility follow the minimal-exposure goal; their modifier syntax remains open. Binding reassignment and writable held-data access remain independent var/mut capabilities.

## Inline nested values and copying

An ordinary record-valued field contributes its value storage to the containing record. A named type such as User does not implicitly turn that field into a reference. If P has u: Int and Q has u: User, both u fields are copied as part of their containing record values; Q includes the entire inline User and all its nested inline record fields.

Reference-valued fields instead copy their reference representation, retaining targets and existing permissions without cloning separately stored data. The selected mutable-copy declaration mut copy := original follows this shallow value-copy rule. ABI details, padding bytes, copy eligibility for resources, and general transfer/cleanup contracts remain open; see [local shadowing and copies](lite://doc/local-shadowing-and-copies).

## Record spreads and named embedded composition (`Plan 12`)

Status: **implemented across C11, Direct `.wasm`, and LiteVM (`Stages S1–S3`, 0 runtime metadata)**.

Lite uses one uniform `...` operator with a single colon distinction matching [tuple spreads](lite://doc/tuple-spread-and-rest):

### Value-level record spreads and call unpacking

- **Record functional updates (`Record { ...base, field = val }` and inferred `{ ...base, extra = 1 }`):** Evaluates all entries strictly left-to-right once, running `Drop` on any superseded values. Later explicit fields or later spreads replace earlier spread values; duplicate explicit fields remain compile errors.
- **`Stage O2` privacy preservation:** Same-type functional update (`User { ...u, name = "Ali" }`) preserves private fields intact even from outside the defining module; spreading a foreign record with private fields into a *different* target record type is rejected at compile time.
- **Record-to-tuple and call unpacking (`(...pt)`, `draw(...pt, color = .Red)`):** Expands a record's visible fields in declaration order as labeled tuple slots or named call arguments.

### Flat compile-time type spreads (`...Base;` — no colon)

- Pure compile-time schema copy of fields and defaults into a `record`, tuple type `(...Point, z: Int)`, function parameter list `fn(...Point, color: Color)`, or enum payload `Click(...Point, button: Int)`.
- **Zero nominal inheritance:** `UserDto := record { ...Base; name: String; }` is an independent nominal record (not a `Base`); `Drop` and methods are not inherited.
- **Override & privacy rules:** A later explicit field or later flat spread replaces an earlier spread slot's type/default in place; cross-module flat spread requires every field of the source record to be `pub` (`Stage O2` privacy guard). Named tuples may spread into records (all slots must be named); unnamed tuples, enums, and runtime `List<T>` are rejected.

### Named embedded spreads (`...base: Base;` — with colon)

```lite
Entity := record {
    pub ...base: Base;
    pub label: String;
};
```

- Stores an intact inline `base: Base` sub-value preserving `Base`'s memory layout, private fields, invariants, and `impl Base as Drop`.
- **Option 1 — Shape/fields-only forwarding:** Visible (`pub`/module-local) fields of `Base` are promoted for reads and `mut` writes (`e.id` → `e.base.id`, `mut e.id = 5` → `mut e.base.id = 5`), while `Base`'s private fields remain encapsulated inside `e.base`. Whole sub-value pass-through (`useBase(e.base)`) is zero-copy.
- **Explicit operations & delegation:** Type extensions always stay explicit (`e.base.baseOp()`), field-name collisions across embeds or with outer fields are compile errors (Law 0), and interface conformance is never inherited silently—opt in with 1-line `impl Entity as Iface via base;` (see [composition and interfaces](lite://doc/composition-and-interfaces)).

## Overlapping layout records (`record #Overlap`)

Status: **implemented across C11, Direct `.wasm`, and LiteVM**.

A `record #Overlap` places every top-level field (arm) at `byteOffset = 0`, sizing the record to `alignUp(max(Type<Arm>.byteSize), byteAlign)` where `byteAlign = max(Type<Arm>.byteAlign)` (composable with bare-type `#Packed` and parameterized `#align(N)`). Arms may use named anonymous inline sub-records (`sso: record { ... }`) for compact bit-punning and systems/ABI layouts:

```lite
SsoLayout := record #Overlap {
    sso: record { buf: [Byte; 15]; tag: Byte; };
    raw: record { w0: UnsignedInt64; w1: UnsignedInt64; };
};

var u := SsoLayout { raw = { w0 = 1, w1 = 0 } };
firstByte := u.sso.buf[0]; /* 1 (little-endian) */
```

- **Bare-type marker attributes (`#Packed`, `#Overlap`, `#NoNiche`):** Marker attributes implement `Attribute<...>` on `Type<Attr>` (`pub impl Type<Packed> as Attribute<Record>;`) so bare type names like `#Packed` and `#Overlap` evaluate directly to zero-byte `Type<Packed>` / `Type<Overlap>` singletons and can be queried via `Type<MyRec>.hasAttr<Type<Packed>>()`. Legacy lowercase comptime aliases (`#packed`, `#overlap`, `#no_niche`) remain accepted during transition.
- **POD safety (V1):** Every arm must be a plain-old-data type (scalars, fixed arrays `[T; N]`, nested POD `record`/`record #Overlap`/tuples, `Simd`, or `RawPtr<T>` inside `lib/lite/intrinsic/`). Heap-owning types (`String`, `List`, `Map`, `Set`, `Slice`, `Rc`, `SoA`) and `Drop` types are rejected at compile time.
- **Initialization:** Record literals of a `record #Overlap` initialize **zero** arms (`Layout {}`, zero-filling all bytes) or **exactly one** named arm (`Layout { raw = { w0 = 1, w1 = 0 } }`). Multi-arm initializers and unknown arm names are rejected at compile time.
- **Backend parity:** Lowers to ISO C11 `typedef union` (with `_Static_assert(sizeof(...) == expected)`), inline-byte linear memory in Direct `.wasm`, and linear byte memory in LiteVM with identical little-endian byte order and value-copy isolation.

## Open decisions

- [Record type identity](lite://doc/record-type-identity) records selected nominal identity for all record type declarations; alias scope/generics, inferred standalone literals, and additional conversion facilities remain open.
- Complete contextual construction grammar/inference, defaults, required fields, and initialization order.
- Inferred standalone record literals and generic declarations/instantiation.
- Field visibility/accessor syntax and any per-field mutation rules.
- Public matching schemas and the remaining named-pattern coverage rules.
- Generated equality, hashing, formatting, and additional copy operations beyond the selected shallow record-copy rule.
- Ownership, borrowing, reference identity, resource copy eligibility, and precise layout/ABI beyond inline record-value semantics.

Selecting record does not independently choose those contracts.

## Related concepts and references

- [Type categories](lite://doc/type-categories): product shape versus generated operations and storage semantics.
- [Reference-language comparison](lite://doc/type-categories-comparison): structs, records, and data/case classes.
- [Composition and interfaces](lite://doc/composition-and-interfaces), [mutability](lite://doc/mutability), and [aggregate patterns](lite://doc/aggregate-patterns).
