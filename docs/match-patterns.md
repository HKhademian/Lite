# Match pattern capabilities

Status: **implemented across Native C11, Direct `.wasm`, and Portable LiteVM (`Wave 17A Stage 17A.3` / `Topic 008`) — equality/comparison & open-ended range patterns, plain and payload enums, recursive destructuring, typed/type-only/`: Type`/uniform `is Type` matching, and Maranget exhaustiveness with `empty-match-range`/`unreachable-match-arm` warnings**.

## Purpose and template

The [all-type finalization review](lite://doc/pattern-type-review) extends this capability checklist to records, lists/arrays/slices, sets, tuples/pairs, enums, strings, range values and membership, numbers, maps, Unit, and stored Results. Confirmed primitives are retained; new collection and named-record forms are explicitly marked as proposals.

One match construct must cover ordinary value selection and structured pattern matching. A separate switch construct is unnecessary for these capabilities. The selected [subjectless form](lite://doc/match#subjectless-boolean-selection-selected) additionally handles Boolean expression headers with no pattern subject; the pattern capabilities below describe subject-based matching.

```text
match subject {
    pattern { body }
    pattern { body }
}
```

The five capabilities below are selected requirements. Where a spelling extends the selected constructor, tuple, or typed-binding examples, it is an illustrative surface candidate rather than a completed grammar. A separate else fallback spelling remains a proposal; if-introduced arm guards with and-chained conditions and additional matches are selected. Each subject-based match evaluates its subject once and uses the same action/value body form.

## 1. Equality

Match by equality with a value: numbers, strings, Booleans, named constants, and compatible values computed or obtained at runtime. Equality is one specialization of the selected comparison-pattern family: all ten comparison operators may prefix a right operand, compare it with the supplied subject/component, and introduce no binding. Runtime bounds evaluate once when reached; false is mismatch and failures remain failures. See [comparison patterns](lite://doc/comparison-patterns). This is more than an integer-only jump-table switch.

Literal value-match arms:

```text
match answer {
    42 { celebrate() }
    /* Remaining arms or fallback go here. */
}
```

Require compatible operand types and a defined equality contract; do not add implicit truthiness or unrelated coercions. Match an existing runtime value with `== expected { ... }`. The explicit value-match marker prevents silently creating a binding named expected. A literal such as 42 can be written directly as a concise value-match pattern.

The selected base operations are bind (`name`), type match (`: Type` and uniform binding-free `is Type`), and value match (`== expected`). Typed binding `name: Type` composes binding with type matching. The [binding-versus-testing reference review](lite://doc/pattern-bindings-and-tests) explains their distinctions and remaining semantic contracts. Bare identifiers and `.None` keep their selected roles; no prelude constant or type name silently changes a bare binding into a test.

**Range patterns (including open-ended ranges):** Subject-based `match` supports bounded exclusive (`a..b`), bounded inclusive (`a..=b`), upper-bounded (`..b`, `..=b`), lower-bounded (`a..`), and unbounded (`..`) range patterns uniformly across C11, Direct `.wasm`, and LiteVM. Constant empty ranges such as `10..5` emit an `empty-match-range` warning.

A computed comparison RHS evaluates once when its test is reached; skipped tests do not evaluate it. Prefixes use ordinary comparison meanings and preserve failures rather than converting them into mismatch. Complete generic/custom comparison applicability, extraction effects, and ownership commitment remain open. Custom equality must not silently swallow recoverable errors or force every structural pattern to call user-defined equality.

## 2. Plain enums

Support conventional payload-free enum cases:

```text
match status {
    .Ready { start() }
    .Busy { wait() }
    .Stopped { finish() }
}
```

Assume these are the enum's complete cases and the called operations produce Unit. The subject supplies the enum owner for these contextual case names. Complete enum declarations, raw representations, conversion, aliases, and invalid foreign values require separate contracts. Plain enum support does not automatically adopt implicit C-style integer conversion. See [enums and variants](lite://doc/enums-and-variants).

## 3. Enums with payloads

Select a case and extract its associated data:

```text
match event {
    Event.Click(x, y) { handle_click(x, y) }
    Event.Key(key) { handle_key(key) }
    Event.Quit { close_window() }
}
```

Assume these are the complete cases, handlers produce Unit, and each case exposes the illustrated payload. Parenthesized case payloads are a constructor-pattern candidate consistent with existing `Some(value)` examples; this does not finalize enum declaration or construction syntax.

This is a variant-tag test followed by payload matching. It is not an ordinary call to `Event.Click`, and it does not require an equality implementation for the entire Event value. Payload ownership and visibility still apply.

## 4. Destructuring

Extract components while matching their structure:

```text
match point {
    (x, y) { use_coordinates(x, y) }
}
```

Assume point has a compatible two-element tuple type. This pattern receives the whole point and destructures that same value. It does not switch to unrelated metadata because a tuple pattern was written.

Tuple, record/field (including `field as pat`, bare `field`, `field: Type`, and comparison subpatterns like `field as >= 10`), and nested patterns belong to this capability. Positional tuples and named tuple/record patterns have selected forms. The selected recursive grammar is outlined in the [grammar sketch](lite://doc/grammar-sketch#match); sequence/rest extensions remain open. Ordinary record destructuring uses names, not tuple positions; see [records and labeled tuples](lite://doc/records#records-and-labeled-tuples). Literal or type constraints compose with extraction. This does not imply heap allocation or automatic calls to arbitrary user getters.

Newly bound component names are branch-local and may shadow outer names. A name in a binding position inside a constructor pattern, such as `Event.Key(key)`, binds its payload; an outer variable with the same spelling must not silently change it into an equality test. Repeated binding names within a pattern shadow in recursive written order, without asserting equality. `_` follows the same rule as every other binding name and explicitly permits nonuse. Typed underscore bindings can constrain components and remain readable; see [pattern shadowing](lite://doc/pattern-shadowing) and [underscore bindings and skips](lite://doc/wildcards-and-skips).

## 5. Type checking and matching

Select an active union alternative and use its narrower static type:

```text
match person {
    user: User { greet_user(user) }
    guest: Guest { greet_guest(guest) }
}
```

Assume `person` has type `User | Guest`. Both explicit typed-binding arms (`user: User`) and binding-free type-only arms — written with either uniform `is Type` (`match person { is User { ... } is Guest { ... } }`) or `: Type` (`: User { ... }`) — are implemented across Native C11, Direct `.wasm`, and Portable LiteVM. Binding-free type patterns narrow a stable local subject without introducing a new name, while bare `User` remains an ordinary variable binding under the bare-name rule. See [type tests and narrowing](lite://doc/type-tests-and-narrowing).

**Narrowing hygiene (`Wave 17A`):** Narrowing invalidates automatically when a `var` binding is reassigned inside a narrowed block, module globals and mutable fields must be bound to a local before narrowing, and testing a concrete value against a disjoint concrete type (for example `n is String` when `n: Int`) emits a `disjoint-is-check` warning and narrows the impossible branch to `Never`.

A type test is different from an enum-case test. `Event.Click` and `Event.Key` can share the same declared type Event; `event: Event` cannot distinguish them. Similarly, testing a payload type cannot distinguish an intact Result's success from failure when the two payload types overlap.

## Typed destructuring: selected composition rule

Type patterns can occur inside destructuring patterns, not only as top-level arms. Check the structure and its component types together; bind the narrowed components only on a successful whole-pattern match. No nested conditional or match is required merely to narrow extracted values.

Assume pair is either an Int/String tuple or a String/Int tuple:

```text
match pair {
    (x: Int, y: String) { handle_number_text(x, y) }
    (x: String, y: Int) { handle_text_number(x, y) }
}
```

In the first arm x is Int and y is String; the second arm reverses those types. The annotations are matching constraints, not requests to convert incompatible components. Failure of any required component makes the whole pattern fail. Branch bindings do not become accessible to later arms or outside the matching branch; this does not promise rollback of arbitrary user side effects. Borrow/move/copy commitment during partial matching still needs ownership rules.

The same composition applies to constructor payload patterns. With an Event.Data case carrying a pair whose components admit several types, this arm can constrain its nested payload directly:

```text
Event.Data((x: Int, y: String)) { handle_number_text(x, y) }
```

This assumes the illustrated case schema and is an arm fragment requiring other coverage as appropriate. Qualified case spelling remains illustrative, and contextual `.Data(...)` uses the selected enum shorthand when its owner and payload schema are known.

Conditional matching shares these component patterns:

```text
if (x: Int, y: String) := pair {
    handle_number_text(x, y)
}
```

The capability and typed tuple shape are selected. Complete tuple/record productions, generic/subtype tests, field visibility, evaluation effects, and ownership remain to formalize. A typed pattern whose component type is already statically known may need no runtime test; an impossible type constraint cannot be made valid by an implicit cast. In an ordinary declaration, the same destructuring must be irrefutable for its input type or use an explicitly defined failure contract.

Unannotated components still receive precise inferred types. Apply the whole pattern's constraints to the possible input alternatives, then infer each binding as its corresponding concrete type or union across compatible portions. A constraint on b can therefore exclude an alternative from every other binding's inference too. Composite bindings preserve complete alternative shapes. See [pattern binding inference](lite://doc/pattern-binding-inference); this rule does not change how arm result expressions are checked.

Nested tuple destructuring uses `(x, (a, b: str, c), ...rest)`, with str denoting a known type. The second outer component is collected by its nested pattern; it does not also introduce a whole-value name y. A variable binding in that position instead collects the whole component. This [collector choice](lite://doc/tuples-and-patterns#nested-tuple-patterns-and-rest-selected) is selected; complete recursive parsing and ownership remain separate.

## Sixth capability: arm condition chains

After a structural pattern succeeds, Boolean conditions and additional pattern bindings can refine selection:

```text
Event.Click(x, y) if x >= 0 and y >= 0 { handle_click(x, y) }
```

If the complete guard fails, selection continues to later arms; a failed and chain first permits any remaining or alternative in that guard. Binding-producing or alternatives expose the union of introduced names with the first successful alternative's values and Unit for absent names, including success through a Boolean-only alternative. Earlier bindings are available to later operands and the successful body, with left-to-right short-circuiting. Nested destructuring can appear in these additional matches. Mutation, recursive extraction effects, and ownership commitment need further rules. A guarded arm does not establish full coverage of its structural pattern. See [match arm chains](lite://doc/match-guards).

Initial alternatives in one arm are now selected: `.Email(address) or .Sms(address)` binds address with the normalized union of the cases' payload types, with Unit contributed for any name absent from an initial alternative. Different names such as email/phone produce String | Unit and PhoneNumber | Unit; same-name address needs no Unit when every alternative binds it. See [alternative arm patterns](lite://doc/match#alternative-arm-patterns-selected). Initial alternatives short-circuit at first success before the shared if guard; complete guard failure tries the next arm without retrying initial alternatives. Any finite number of initial alternatives is permitted. Nested or alternatives in constructor payloads and tuple components are now selected with the same first-success and payload-or-Unit rules. The enclosing pattern must succeed before its bindings escape, and later failure never retries an earlier successful local choice. Logical and/not subpatterns remain open. Range patterns and a separate else fallback remain separate decisions rather than additional requirements inferred from the numbered list. Combined whole-value-plus-payload binding is rejected; choose a variable collector or a nested pattern for the supplied component.

## Optional leading pattern separators

Selected 2026-10-24: complete initial arm-pattern lists and supported nested constructor-payload/tuple-component alternative lists may begin with one optional or. Patterns with payload bindings and payload-free patterns can share one arm body; the optional if guard follows the entire initial list. Removing the leader preserves matching order, binding inference, payload-or-Unit joins, guard-once/no-retry behavior, and exhaustive checking. This does not add logical and/not subpatterns. See [leading pattern alternatives](lite://doc/leading-separators#pattern-alternatives-with-one-shared-body).

## Common contracts still to settle

- Complete expression operand boundaries for the selected binding, type-match, and value-match primitives, together with constructor and enum-case selection schemas. The recursive pattern productions are in the grammar sketch. No interpretation may rely on capitalization or whitespace.
- Every match must be exhaustive, including `Unit` actions and loop tails (`_ {}` handles remaining values with an empty `Unit` body, and `_` binds the subject as an ordinary readable name). Maranget pattern-matrix exhaustiveness, concrete missing-case witnesses, inhabited checking (`Never`), and `unreachable-match-arm`/`empty-match-range` warnings are shipped (`Wave 17A Stage 17A.3`); non-exhaustive public/open variant evolution remains open.
- Define borrow/copy/move behavior and field access permissions, especially after a nested match fails.
- Formalize custom comparison applicability/effects, extraction, and ownership without sacrificing the selected once-evaluated subject and RHS-once-when-reached contracts.
- Share the applicable patterns with conditional matching; do not create an unrelated `if` pattern language.

Some fragments intentionally omit remaining arms to isolate a pattern category. They are not claims of exhaustive or executable examples. These capabilities do not establish a parser, representation, or benchmark result.

## References and related concepts

- [Rust patterns](https://doc.rust-lang.org/reference/patterns.html): literals, constant paths, variants, tuples, records, and name-resolution distinctions; its complete grammar and ownership rules are not adopted automatically.
- [Dart pattern types](https://dart.dev/language/pattern-types): constant, variable, typed, object, and record patterns.
- [Swift enumerations](https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/Enumerations.md): payload-free and associated-value enum cases.
- [Match](lite://doc/match), [tuples and patterns](lite://doc/tuples-and-patterns), and [reference comparison](lite://doc/pattern-syntax-comparison).


## Result failure occurrence inspection

[LP-0017 r1](lite://doc/proposals/LP-0017-result-failure-occurrence-patterns) selects .err(e) for the first stored failure and .err(...es) for every occurrence in order. For T ! F, the bindings are F and [F]. Scalar subpatterns test the first occurrence without searching; a failed test does not change the source. Tag-only .err binds nothing, and .ok(value) preserves the complete successful T. This Result-specific collection does not flatten occurrence internals, mutate the stored outcome, or change structural tuple-rest/other constructor schemas. See [the normative examples](lite://doc/result-and-errors#failure-occurrence-patterns).
