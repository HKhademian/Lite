# Enums and variants

Status: **plain/payload enum matching, contextual `.Case` shorthand, tag-only patterns, explicit enum backing-type headers, assigned case values, `EnumValue<E>` reflection, and general `#AutoWrap` (Wave 17A `Stage 17A.2`, Topic 036 `#7`) shipped across C11, Direct `.wasm`, and LiteVM**.

## Purpose

Represent a choice between named cases. A plain enum has payload-free cases. A payload-bearing enum also permits cases with associated values of declared types. One match construct must handle both forms.

## Backing types and assigned values

The selected explicit form introduces the backing type with a colon after enum and assigns each illustrated case its value with `=`:

```text
Status := enum : Float {
    Ready = 1.1;
    Busy = 2.2;
    Stopped = 3.3
}
```

Here Status is the enum type, Float is its declared backing-value type, and Ready has the declared backing value 1.1. Status.Ready remains an enum value; this declaration does not make every Float a valid Status or select implicit conversion between them. Matching still uses Status.Ready or contextual .Ready.

The same explicit spelling can describe integer-valued cases:

```text
ExitCode := enum : Int {
    Success = 0;
    Failure = 1
}
```

The backing-type clause and each assigned case value are independently optional. Their omission is allowed, not an open syntax question. The complete set of admissible backing types, constant-expression/representability rules, inferred/default backing type, and automatic value assignment still need semantic rules. Float support is required; it must not be silently restricted to integer backing values.

### Independently optional type and values

```text
Plain := enum { Ready; Busy; Stopped; }
Typed := enum : Int { Ready; Busy; Stopped; }
Coded := enum { Ready = 10; Busy = 20; Stopped = 30; }
Mixed := enum : Int { Ready = 10; Busy; Stopped = 30; }
```

These illustrate the selected combinations, including per-case omission among explicit values. An omitted backing type must use the eventual inference/default contract; an omitted value must use the eventual automatic-assignment contract. These examples do not choose zero-based numbering, increment-after-explicit behavior, collision handling, or Float automatic values.

Backing values must be distinguished from payload fields. Whether and how payload-bearing cases also receive an explicit backing value requires a separate declaration rule. Physical storage and ABI guarantees, especially for payload enums, are not settled solely by this header.

### Colon introduces the backing type

The colon is selected whenever a backing type is written, reusing the type-annotation role of fields and function results. Here it means backing-value type, not inheritance or interface implementation. The earlier colonless typed header is superseded and is not an alternate spelling. Omitting the complete colon/type clause is allowed; the inferred/default backing type remains to define.

## Plain cases

Assume a Status enum with Ready, Busy, and Stopped cases:

```text
match status {
    .Ready { start() }
    .Busy { wait() }
    .Stopped { finish() }
}
```

These cases use the established contextual shorthand; qualification remains available when needed. The selected backing-type declaration above does not yet define the complete enum grammar. The term conventional or legacy enum describes the payload-free use case, not an automatic promise of integer conversions, duplicate numeric cases, bit flags, or C ABI compatibility.

## Inferred case names

When a single enum type is established by the subject or expected type, `.case` is the selected shorthand for `Enum.case`. Keep the leading dot; do not implicitly resolve an unqualified bare name as an enum case merely because its spelling fits. Qualified access remains available.

Assume progress has the enum type Progress, with started and completed cases:

```text
match progress {
    .Started { show_started() }
    .Completed { show_completed() }
}

if progress == .Completed {
    show_completed()
}
```

The match subject supplies Progress to its case patterns. In the comparison, the known type of progress can supply the enum type to the right operand. This is contextual type inference, not a search through all enums for a matching name. If the owning enum cannot be determined uniquely, require qualification. Do not assume a Float subject identifies Progress merely because its raw value agrees with one case.

The same contextual case form can select payload cases, such as `.Click(x, y)`, when the owning enum and payload schema are established. Type-directed resolution for other call/initialization contexts still needs complete inference rules; no arbitrary static-member feature is selected here. In patterns, unmarked bare identifiers bind; they do not become enum cases through ordinary name lookup. In particular, use `.None` to test the absent Option case. Explicit payload heads such as Some(value) retain their constructor-pattern role. Expression construction through prelude Some/None still uses ordinary name resolution; this does not make every bare expression name an inferred enum case.

Option pattern examples use `.Some(value)` alongside `.None` for consistent presentation of this already selected shorthand. The earlier explicitly named Some(value) pattern remains an admitted constructor-head form; the examples do not create a new requirement that every constructor or aggregate head begin with a dot. A top-level `_` is instead an ordinary whole-subject binding, not a case selector; see [cases and bindings](lite://doc/pattern-bindings-and-tests#selected-constructor-distinction).

### Interaction with current-context metadata: policy still open

Leading `.field` already denotes current-context metadata. Enum shorthand must not silently reinterpret an existing metadata access, search outer construct contexts, or choose a meaning solely because it happens to type-check.

Recommended disambiguation: enum-pattern positions use the expected enum case; expression positions require an unambiguous enum-member or current-context interpretation. If both interpretations apply, report ambiguity and require `Progress.Completed` or an explicit `@tag.Completed`. The exact collision rule is still under review; the .case surface itself is selected. Context metadata continues to resolve only against the current construct; expected enum lookup is a separate, type-directed role, not outward context fallback.

### Float backing values and conversion policy

The declaration shape `Progress := enum : Float { started = 0.0; completed = 1.0 }` is now selected for an explicit backing type and assigned case values. This does not establish whether those values are physical storage discriminants or an explicit conversion mapping; complete declaration and numeric conversion rules remain open.

Recommend keeping case identity distinct from raw-value equality: a two-case Progress enum has two named cases, not every intermediate Float value. Decide raw-value uniqueness, invalid conversions, NaN and signed-zero treatment, and equality before selecting a float-backed representation. No approximate float comparison is implied by `.Completed`.

Swift supports floating-point raw enum values and inferred member expressions. Zig, Odin, and V also offer leading-dot enum shorthand, with their own type and representation rules. These are independent precedents, not a claim that each supports floating raw enums. See [Swift raw values](https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/Enumerations.md), [Swift implicit members](https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/ReferenceManual/Expressions.md#implicit-member-expression), [Zig enum literals](https://ziglang.org/documentation/master/#Enum-Literals), [Odin implicit selectors](https://odin-lang.org/docs/overview/#implicit-selector-expression), and [V enums](https://docs.vlang.io/type-declarations.html#enums).

### Reference comparison: keep the dot

Swift implicit members, Zig enum literals, Odin implicit selectors, and V enum examples all provide a leading-dot form when the owning type is known. Kotlin's when documentation describes context-sensitive resolution that can omit the enum type and leave a bare entry name, currently marked preview. LiteScript selects the dot-bearing shorthand and does not adopt bare-case contextual lookup. See the primary references above and [Kotlin when/context-sensitive resolution](https://kotlinlang.org/docs/control-flow.html#when-expressions-and-statements).

## Associated-value cases & `#AutoWrap` (`Wave 17A Stage 17A.2`)

A payload-bearing enum or individual single-payload variant may opt into single-step expected-type wrapping using strict PascalCase `#AutoWrap` (`lib/lite/intrinsic/attrs.lt`, Topic 036 `#7`):

```text
/* Per-variant opt-in (used by stdlib Option<T> and Result<T, E>): */
pub Option := enum<T: Type> {
    None;
    #AutoWrap
    Some(T);
};

/* Whole-enum opt-in (enables wrapping for every single-payload variant): */
Value := enum #AutoWrap {
    Num(Int);
    Text(String);
};
v: Value = 42;      /* wraps as Value.Num(42) */
```

- **Single-step & non-transitive:** `#AutoWrap` performs at most one wrapping step toward an expected enum type; nested `Option<Option<Int>>` or chained multi-hop wrapping is never synthesized implicitly.
- **Zero Silent Ambiguity (Law 0):** If two or more `#AutoWrap` variants on the same enum accept the supplied expression's type, compilation fails with an ambiguity error requiring explicit `.Variant(expr)`.
- **Zero compiler special cases:** Standard `Option<T>` (`#AutoWrap Some(T)`) and `Result<T, E>` (`#AutoWrap ok(T)`) use the exact same `#AutoWrap` mechanism available to user enums.

## Associated-value cases

Assume Event has Click with two coordinate values, Key with a key value, and Quit without a payload:

```text
match event {
    Event.Click(x, y) { handle_click(x, y) }
    Event.Key(key) { handle_key(key) }
    Event.Quit { close_window() }
}
```

The case tag selects the active variant. Its pattern can then bind or constrain that variant's payload. This is not a function invocation. Payload-free and payload-bearing cases may coexist.

Selected on **2026-10-25**: where valid value/payload copy contracts exist, ordinary enum arguments and their corresponding fixed temporaries preserve the evaluated active case identity and payload after the source is replaced. Copying Email(payload) does not become Sms when the source changes; Items(3) and Retries(3) remain different copied cases. Inactive alternatives are not constructed, and already-copyable reference payloads retain their target/permissions under the shallow rule. This selects no tag encoding, physical copy instruction, implicit unwrap, new constructor syntax, or universal copyability. Reference syntax, memory safety, resource eligibility, ownership/lifetimes, and aliases remain deferred; see [copyable union and enum values](lite://doc/parameter-values-and-slots#copyable-union-and-enum-values-selected).

All variants can belong to the same declared Event type. Matching the type Event alone does not determine which case is active. Variant cases and the separate union of existing types, such as `User | Guest`, are related selection capabilities but are not assumed to have identical type identity or declaration syntax.

## Tag-only patterns

A case pattern may omit its entire payload-pattern list to test only the case tag and introduce no payload bindings. This is selected for payload-bearing cases as well as payload-free cases, and has the same meaning in if, match, and nested case patterns.

```text
if .Some := find_user_age(id) {
    report_found()
}

match event {
    .Click { report_click() }
    .Key { report_key() }
    .Quit { close_window() }
}
```

Assume Event has the Click, Key, and Quit cases introduced above. The Click and Key arms accept every payload of their respective case; they need neither payload equality nor an invented payload name. The match subject still supplies the enum owner, and explicit qualification remains available.

`.Some(age)` binds its payload, `.Some(== expected)` compares its payload, `.Some(_)` binds readable unused-allowed _, and `.Some` introduces no payload binding. An unguarded tag-only arm covers the whole case, so a later more specific pattern for that case cannot be selected under the existing first-success rule; exact diagnostics remain open.

This is pattern syntax, not construction of a payload-bearing enum value without its required data. It selects omission of the complete payload-pattern list, not partial argument lists or empty-parentheses behavior. Construction, payload-list arity, access/ownership effects, and recursive grammar retain their separate contracts. It does not add filtering or selective dispatch to receiver contexts whose mismatch policy remains open.

## Coverage and access

Every match over a closed enum must handle every possible case or use an explicit catch-all, including action-only matches. `_ {}` handles remaining inputs with an empty Unit body; `_` binds the subject and may be read. No extra Unit token is needed. Adding a case should make a previously enumerated closed match incomplete; a broad fallback deliberately handles remaining cases instead.

Payload extraction follows normal visibility and mutation permissions. Private payload details are not made public merely because match syntax exists. Decide explicitly how modules expose public cases while hiding representations, and whether non-exhaustive public enums are supported.

## Design direction after the category review

Status: **working proposal dated 2026-10-18; the backing-type/assigned-value declaration surface above is selected, while full grammar, case-specific types, and representation remain open**.

The [twelve-language comparison](lite://doc/type-categories-comparison) distinguishes several contracts that should not be bundled into one keyword. The [type-category vocabulary](lite://doc/type-categories) explains products, sums, domain types, generated operations, and storage independently.

### One enum family for plain and payload cases

Recommend one nominal enum concept: named alternatives, each with zero or more payload fields. A plain enum is the zero-payload case, not a separate weaker feature. This is closer to Rust/Swift than to requiring a sealed subclass declaration for every event case.

```text
/* Conceptual type equations, not selected declaration grammar. */
Status = Ready | Busy | Stopped
Event  = Click(Point) | Key(String) | Quit
Count  = Items(Int) | Retries(Int)
```

Items(3) and Retries(3) must preserve different case identities even though both carry Int. A union of existing types serves another role: `User | Guest` chooses between independently usable types. It cannot distinguish two differently named Int cases merely from the payload's type.

Recommend keeping an enum case a constructor/value of the enclosing enum, without automatically creating an independently annotatable subtype for every case. Under that proposal, a Click case can carry an independently declared Point; `.Click(point)` identifies the case and exposes that payload. A whole-subject `: Point` does not unwrap Event. Whether separately annotatable case types are desirable remains an explicit design decision.

An enum may implement behavior through an interface without requiring every case to inherit a common class. Conversely, an ordinary empty interface is not enough to establish a closed set of alternatives; any sealed-family facility would need a separate closedness contract.

### Raw value mapping (`.value` and `Enum.from`)

Value-backed enums (`enum : T { ... }` over `Int*`/`SignedInt*`, `UnsignedInt*`, `Float*`, `String`, `Bool`) expose both `.value` on an enum instance and static `Enum.from(raw: T): Option<Self>` for validated conversion from external values:

- Returns `.Some(case)` when a declared backing value matches `raw`, or `.None` when absent.
- When duplicate backing values exist across cases, cases are matched in declaration order (first declared case wins).
- `.from` is reserved alongside `.value` on value-backed enums and supports constant folding, compile-time evaluation, TypeScript, and C11 (preserving `Option<Self>` niche packing via lexical `Option`).

```lite
HttpStatus := enum : Int { Ok = 200; DupOk = 200; NotFound = 404; };
hit := HttpStatus.from(200);   // .Some(HttpStatus.Ok)
miss := HttpStatus.from(500);  // .None
```

### Built-in read-only `.name` variant-name property

Every nominal enum (plain, value-backed, or payload-bearing) exposes a compiler-owned, protected **read-only property** `.name: String` returning the active variant's exact source identifier:

```lite
Color := enum { Red; Green; Blue; };
c := Color.Green;
label := c.name;          // "Green"
direct := Color.Red.name; // folded at compile time to "Red"
```

- **Protected & read-only:** Assigning to `e.name` or redefining `EnumType.name` as a user member/property is a compile-time error. For custom display strings (such as camelCase or localized text), define an ordinary method (for example `toReadableText` or `Formattable`).
- **Zero-cost when unused:** Variant-name lookup tables are emitted lazily in LiteMIR only when `.name` is read dynamically on that enum type (lowering to a static O(1) `const lt_str` table in C11 and compact balanced inline-SSO lookup in Direct `.wasm` and LiteVM). Known variant literals (`Color.Red.name`) fold directly to string constants without emitting any table.

### Enum spreads and named enum embeds (`Plan 12`)

Status: **implemented across C11, Direct `.wasm`, and LiteVM (`Stages S2–S3`)**.

- **Payload spreads:** Payload-bearing variants may spread a product schema directly (`Click(...Point, button: Int)`).
- **Flat enum spreads (`...IoErr;` — no colon):** Copies all variants (plain or payload-bearing) at compile time into an independent nominal enum (`AppErr := enum { ...IoErr; ...ParseErr; }`). Duplicate variant names and incompatible backing types are compile errors; no implicit coercion exists between `IoErr` and `AppErr`.
- **Named enum embeds (`...io: IoErr;` — with colon):** Stores intact sub-enum payloads inside the outer enum:
  ```lite
  AppErr := enum {
      ...io: IoErr;
      ...parse: ParseErr;
      Custom(String);
  };
  ```
  - **Unique variant promotion:** Non-colliding variants promote directly (`.NotFound` constructs/matches `.io(.NotFound)`).
  - **Law 0 qualified disambiguation:** Colliding variants across embeds (e.g. `.Eof` in both `IoErr` and `ParseErr`) are never resolved silently; callers must qualify `.io(.Eof)` vs `.parse(.Eof)`.
  - **Exhaustive matching:** Matching every embedded variant (promoted or qualified) satisfies exhaustiveness without a wildcard arm.

Raw Float/string/integer codes need not determine the physical tag representation. Flags, reflection names, explicit ABI layout, and compile-time constant substitution each require their own justification. TypeScript const enum is primarily an emission facility, not another sum-type category.

Compact native representation is a goal. The enum concept should not mandate a heap object or virtual dispatch for every case. Recursive payloads, explicit references, generic layout, ownership, and ABI constraints still need rules; neither a universal zero-allocation claim nor a C performance claim follows from this proposal.

### Keep related data features independent

- **Products:** record combines fields, using the selected `Name := record { field: Type; }` surface. Construction and complete field contracts remain open; see [records](lite://doc/records).
- **Domain wrappers:** a distinct UserId can reject accidental OrderId interchange while retaining an appropriate representation. Alias identity, wrapper syntax, conversions, and layout require separate contracts.
- **Generated operations:** equality, hashing, formatting, copying, and destructuring can be requested or derived subject to field capabilities and visibility. A data-class keyword is not required merely to bundle convenient operations.
- **Identity and access:** reference identity, ownership, allocation, and read/write access are separate choices. Existing var/mut permissions do not decide those semantics.

This direction does not add class, data class, value class, sealed, or distinct declaration syntax. The subsequent explicit enum backing-type and case-value surface is recorded above. Each extra construct should provide a contract not already expressible through products, named alternatives, unions, interfaces, or explicit representation.

### Next enum decisions

1. Confirm one enclosing nominal enum type versus independently usable case types.
2. Complete the selected declaration with inference/default rules for omitted backing types/values, case payload schemas, and construction syntax.
3. Define closure/exhaustiveness across modules, including any non-exhaustive public enums.
4. Specify raw mappings, checked conversions, equality, and flags separately from layout.
5. Set representation, recursive storage, ownership, and generated-operation guarantees with the broader type model.

## Open decisions

- Complete enum declaration rules beyond the selected optional backing-type/value surface: backing-type inference/defaults, automatic case values, payload names/types, and construction.
- Closed versus extensible cases, nominal identity, and any variant-specific types.
- Raw numeric values, storage widths, duplicate-value aliases, flags, explicit conversions, and FFI validity checks.
- Contextual case-owner inference in generic/union situations, nested case patterns, and disambiguation from leading-dot context access.
- Borrowing, moves, copying, partial matching, payload access, layout, and optimization guarantees.

No representation is selected by writing these examples. Plain enums can have compact numeric representations and payload enums can use tagged representations, but their actual ABI and costs need a specification and implementation.

## Current compiler support and examples

Both the TypeScript and C11 backends (as well as `comptime` evaluation) implement nominal plain and scalar-backed value enums (`Int*`/`SignedInt*`, `UnsignedInt*`, `Float*`, `String`, `Bool`), auto-incremented integer cases, inferred backing types, zero-initialization to the first case, qualified `Enum.Case` and contextual `.Case` shorthand, `.value` reads, static `Enum.from(value: T): Option<Self>`, equality (`==` / `=!=`), and exhaustive `match`.

- Interactive example: [value enums](lite://play/example/value-enums)
- Guided lesson: [Nominal Plain & Value Enums](lite://learn/types/value-enums)
- Gym practice: [Exhaustive Enum match](lite://gym/drills/enum-exhaustive-match) and [Traffic Signal Cycle](lite://gym/workouts/traffic-signal-cycle)
- Verification & cases: [value-enums feature](lite://repo/language/verifications/features/types/enums/value-enums.json), [run-value-enum-match](lite://repo/language/cases/types/enums/run-value-enum-match.case.json), [reject-non-exhaustive-enum-match](lite://repo/language/cases/types/enums/reject-non-exhaustive-enum-match.case.json)

## References and related concepts

- [Swift enumerations](https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/Enumerations.md): distinguishes associated values and raw values; those mechanisms should not be conflated.
- [V enums](https://docs.vlang.io/type-declarations.html#enums): an example of conventional enum matching.
- [Rust enum patterns](https://doc.rust-lang.org/reference/patterns.html): tag selection and payload destructuring.
- [Match pattern capabilities](lite://doc/match-patterns), [composition and interfaces](lite://doc/composition-and-interfaces), and [visibility](lite://doc/visibility).
