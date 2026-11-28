# Arithmetic methods and the selected division family

Status: **/, :/, %, and :% selected 2026-10-25; colon-prefixed spellings selected 2026-10-31; ordinary arithmetic methods requested in addition; compact/spaced equivalence required**. The user retained this family after reviewing boundary and punctuation-only alternatives. This is a language-design selection; the igniter implements the colon forms, while compiler lowering and the full numeric API remain open.

## Selected operations

For Int operands without a different expected division result:

```text
b: Int = -7;
c: Int = 2;

b / c;  /* truncating quotient: -3 */
b :/ c; /* floor quotient: -4 */
b % c;  /* remainder: -1 */
b :% c; /* modulo: 1 */
```

With an Int quotient, the truncating pair is / and %; the floor pair is :/ and :%. Their integer identities are a == b * (a / b) + (a % b) and a == b * (a :/ b) + (a :% b), for successful admitted operations. Nonzero remainder follows the dividend; nonzero modulo follows the divisor. A floating operand supplies floating arithmetic; Int storage applies / truncation or :/ floor to the quotient. Nonintegral floating literals and established floating values are admitted in this rule. Expected Float/Float64 results retain fractional /, including integer-spelled literal division. Without a result context, floating operands give fractional /. Exact precision/width compatibility, general conversions, numeric representation, and faults remain separate.

The old always-fractional Int division rule, the subsequent operand-only rule, // floor symbol, and %% modulo symbol are superseded. The new family is recorded in [division](lite://doc/division) and the updated [signed table](lite://doc/signed-division-table). Foreign-language spellings and observed probe results are unchanged.

## Ordinary named operations in addition

The user's requested surface remains ordinary dot calls, including a.plus(b), a.div(b), and a.floorDiv(b). Working operation names correspond to the selected meanings:

```text
a.plus(b)     /* actual binary addition */
a.div(b)      /* corresponding division; exact method typing remains open */
a.floorDiv(b) /* floor quotient */
a.rem(b)      /* truncating remainder */
a.mod(b)      /* floor modulo */
```

Minus/times are coherent additional names, while exact complete method names, signatures, numeric coverage, lookup, and general operator-to-method dispatch still require specification. A method form must preserve its corresponding operation's result, result type, evaluation count/order, and defined failure behavior. Built-in arithmetic returns a value without implicitly replacing the receiver; later assignment retains ordinary var/mut authority requirements.

The method spelling need not force a runtime function call: admitted built-in operations may lower to the same arithmetic as the symbolic form. This is an implementation direction, not a fixed CPU instruction-count guarantee or a completed custom-overload facility. Kotlin-style infix methods remain an explicitly future topic.

The optional identity-leading + remains a no-op entry prefix. It must not invoke plus/unaryPlus, supply an implicit zero, or acquire an extra conversion or failure through this method surface. Actual binary addition is a separate operation.

## Expected result types guide division

Floating operands select floating arithmetic; the destination determines what must be stored. For division stored in Int, / truncates the quotient toward zero and :/ floors it. The source operands retain their values throughout the division. An expected Float/Float64 result retains the fraction for / and can request fractional arithmetic for integer-spelled literals:

```text
fraction: Float = 2 / 7;   /* approximately 0.285714... */
precise: Float64 = 2 / 7;  /* approximately 0.285714... */
whole: Int = 2 / 7;        /* 0 */
whole: Int = 2.0 / 7;      /* 0: floating calculation, integer storage */
whole: Int = 2 / 7.0;      /* 0: floating calculation, integer storage */
positive: Int = 7.5 / 2;   /* 3 */
negative: Int = -7.5 / 2;  /* -3 */
floored: Int = -7.5 :/ 2;  /* -4 */
small: Int = 2 / 0.5;      /* 4 */

left := 2.0 / 7;           /* fractional without an integer destination */
right := 2 / 7.0;          /* fractional without an integer destination */
```

This clarifies the earlier result-directed wording: an Int destination accepts the appropriately rounded quotient of a floating calculation; it does not turn the floating operands into integers. The rule includes established floating values, not just whole-valued decimal literals. Without floating evidence or a fractional expected result, integer-only division retains its integer default. No mandatory floating intermediate follows for that integer-only case.

The result contract does not settle general Float-to-Int assignment casts, mixed floating widths/precision, out-of-range or non-finite storage, or complete expected-type propagation through unresolved subexpressions/calls/returns. The user separately selected preservation of floating intermediates until the full value reaches Int storage; see [storage boundaries](lite://doc/division#floating-intermediates-and-storage-boundaries). Numeric methods remain an additional requested surface; exact signatures and context flow for div/floorDiv must preserve corresponding admitted arithmetic behavior and still need specification. See [calculation and storage](lite://doc/division#floating-calculation-and-integer-storage).

## Explicit truncating division proposal

The user asks whether :/ is sufficient for pure Int calculations or whether explicit truncation is needed. Existing / already truncates in an integer-only calculation with an Int destination, while :/ floors; neither requires floating arithmetic. A typed Int intermediate is sufficient to establish that integer result before using it in a later expression.

Recommendation, not selected: add a.truncDiv(b) as an ordinary numeric method for an explicitly truncating integer quotient whose meaning/result contract does not change with a surrounding Float/Float64 expectation. This complements the requested floorDiv method without requiring another symbolic operator. It would be useful when the programmer wants to choose a quotient inline rather than introduce an Int temporary. Ordinary div remains the requested counterpart of context-sensitive /.

```text
/* Proposed API, not selected or implemented. */
whole: Int = numerator.truncDiv(denominator);
```

For admitted Int operands, such a method should compute integer division directly, not require floating division followed by a generic trunc conversion. Integer and floating operand coverage, exact result types/widths, signatures, lookup, and faults must be specified before adoption. A generic trunc operation on an already computed floating quotient is a separate conversion facility and does not by itself promise a pure integer calculation. This proposal neither changes / defaults nor silently introduces a new builtin or operator.

## Compact and spaced forms must agree

The user requires compact/spaced equivalence for these operators, including
`a:%b` and `a :% b`. The colon-prefixed spellings also avoid the earlier
underscore/identifier boundary concern:

```text
a:/b;   /* a, :/, b */
a :/ b; /* a, :/, b */

a:%b;   /* a, :%, b */
a :% b; /* a, :%, b */
```

This also settles the old `a_/b` ambiguity. The retired underscore spelling had
two competing readings, `a_ / b` (identifier `a_` then division) and `a _/ b`
(value `a` then floor division). The colon form has exactly one reading:
`a:/b` and `a :/ b` both mean `a`, `:/`, `b`. `a_b` and `a_ b` retain their
ordinary identifier meanings, and standalone `_` remains an ordinary readable
name under its existing contract.

The corresponding update family is `/=`, `:/=`, `%=`, and `:%=`. Once the
operator boundary is established, recognize a complete longer update token
before its shorter prefix. Precedence remains the shared multiplicative level
with left association. No redundant prefix floor operator, missing left operand,
or implicit seed follows from the symbol choice.

## Comments and earlier alternatives

The earlier R-style %/% and %% recommendation was not chosen. R remains a reference for floor arithmetic, not the selected LiteScript spelling or a source of general percent-delimited infix operators. The earlier ~/ candidate is likewise unselected; Dart uses it for truncation, not floor division. ASCII tilde and the user's earlier small-tilde glyph are not implicit aliases.

Retiring // as an arithmetic spelling does not itself adopt // line comments. Current nested/raw block comments remain selected. The proposed future spacing-dependent line comment still requires its own lexical decision; no formatter whitespace rule introduces it.

## Separate open contracts

- Complete numeric width/precision compatibility, expected-type propagation through unresolved subexpressions/calls/returns, general conversions, representability faults, and fixed-width/fractional representations.
- Specify exact typed arithmetic panic cases and payloads, including zero divisors and minimum-integer/-1 cases; preserve the existing failure channels.
- Specify exact numeric method signatures and general lookup/overloading/extension behavior.
- Complete floating floor result typing beyond the selected Int-storage cases, floating remainder/modulo, optional combined quotient/remainder APIs, power methods, and any future infix syntax independently.

## Primary comparisons

- [Kotlin operator methods](https://kotlinlang.org/docs/operator-overloading.html) and [numeric division](https://kotlinlang.org/docs/numbers.html#integer-division) inform the additional named surface. LiteScript separately selects contextual division results; these references do not establish that rule or import their wider inference, conversion, and overflow rules.
- [Kotlin floorDiv](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/floor-div.html) and [mod](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/mod.html) provide named floor operations.
- [Dart ~/](https://api.dart.dev/dart-core/num/operator_truncate_divide.html) is truncating division; [R arithmetic](https://stat.ethz.ch/R-manual/R-devel/library/base/html/Arithmetic.html) uses %/% and %% for a floor pair. These earlier spelling alternatives remain comparative history.

## Related documents

- [Division](lite://doc/division)
- [Operators](lite://doc/operators)
- [Identifiers](lite://doc/identifiers)
- [Lexical structure](lite://doc/lexical-structure)
- [Evaluation order](lite://doc/evaluation-order)
- [Decision ledger](lite://doc/decisions-and-open-questions)
