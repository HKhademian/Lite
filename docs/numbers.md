# Numbers and ranges

Status: **full exact-width integer and float ladder (`SignedInt1`..`SignedInt64`/`Int1`..`Int64`/`SignedInt`/`Int`, `UnsignedInt1`..`UnsignedInt64`/`UnsignedInt`/`Nibble`/`Byte`, `Float8`/`Float16`/`Float32`/`Float64`/`Float`), category unions (`SignedInteger`, `UnsignedInteger`, `Integer`, `Floating`, `Number`), `distinct #host` type ownership in `type/int`, `type/uint`, `type/float`, and `type/number`, static `MIN`/`MAX`/`EPSILON` bounds, package-scoped lexical `Int`/`Float` defaulting via `$preload.lt`, bitwise operators, wrapping arithmetic (`+%`, `-%`, `*%`), overflow/division bounds panics, and arithmetic fault contracts implemented across TS and C11 (Phases 2–6, Phase A); fixed-point decimal remains open**.

## Purpose

Allow an initial `x := 2` without requiring representation knowledge, while providing explicit control for performance-sensitive code.

## Templates

```text
x := 2;
x: Int = 2;
var total := 0;
```

The examples assume the same inferred integer family as an explicit `Int`. Capitalization and the full primitive type naming convention have not been frozen.

## Identity leading plus

Selected 2026-10-25: a complete additive-chain entry may start with one optional +. With compatible numeric inputs, total := + rent + groceries; denotes the same expression as total := rent + groceries;. A singleton + amount preserves the admitted operand's value and type, without numeric promotion/conversion or an implicit 0 + amount operation. The prefix has no separate overflow/failure or evaluation step. Minus retains negation; leading * and / are not redundant alternatives and gain no implicit initial operand. Complete numeric and unary-operator contracts remain open. See [leading plus](lite://doc/leading-separators#additive-chains-with-leading-plus).

## Leading zero in fractional literals

Fractional literals require a digit before the decimal point. Write `0.5`; `.5` is rejected.

```text
ratio := 0.5;
```

This keeps leading-dot context access distinct from fractional-literal spelling:

```text
@attempts loop .count < 10 {
    work()
}
```

Requiring a leading zero settles spelling only. Floating-point representation, decimal types, exponent notation, and the complete numeric token grammar remain open.

## Representation proposal

A signed 64-bit default `Int` was suggested, with explicit sized types and an optional arbitrary-precision library; the permanent language-wide representation is not selected. The bounded FVP profile below now selects temporary representations. When a basic arithmetic operation has a defined fault, it uses the typed panic channel rather than returning `Result`. Overflow must not silently wrap, become undefined, or change meaning between build modes. Recover a matching panic locally with target-level `else` and a typed filter; exact category names remain open. See [arithmetic fault boundaries](lite://doc/arithmetic-faults).

Implementation checkpoint, 2026-11-01 (updated Phase A): the compiler declares sized signed integer primitives `SignedInt1`..`SignedInt64` (aliases `Int1`..`Int64`, default `SignedInt`/`Int` = `SignedInt64`), unsigned primitives `UnsignedInt1`..`UnsignedInt64` (aliases `Nibble` = `UnsignedInt4`, `Byte` = `UnsignedInt8`, default `UnsignedInt` = `UnsignedInt64`), and floating types `Float8`, `Float16`, `Float32`, `Float64` (default `Float` = `Float64`). Unannotated integer literals default to the lexical `Int` alias in scope and
fractional literals default to `Float`; they do not become minimal-width.
The Lite-generated TS/C targets, standalone parser, and standalone checker
implement `Int64`/`Float64` alongside the
narrow fixed-width scalar types (`Int8`, `Int16`, `Int32`, `Float32`) across
annotations, transparent aliases, aggregate/function contracts, contextual
literal bounds, same-family and mixed promotion, lossless scalar widening,
checked narrow integer overflow panics, and binary32 rounding (`Float32`).
Established `Int64` values and `Int`-only binary results do not acquire storage
widening. See the [numeric-synonym ledger](lite://doc/compiler/parity#numeric-type-synonyms).
A literal constant may initialize a narrow annotated type only when it fits:
integer literals must be inside that width's range (and exactly representable
for a floating destination), while a fractional literal stored as `Float32`
rounds to binary32. Arithmetic promotes to the wider width inside one family. A mixed
`Int`/`Float` operation converts the integer operand to the floating operand's
width and yields that floating type, including comparisons; the conversion goes
through the floating representation, so large `Int64` values can lose precision.
Assignment, argument and return admission still requires the lossless widenings
below rather than this arithmetic conversion.
Assignments, arguments and returns admit lossless widening only: integer widths
widen within the integer family, `Float32` widens to `Float`, and
`Int8`/`Int16` widen to `Float32` while `Int8`/`Int16`/`Int32` widen to
`Float`. Narrowing, including `Int64` to `Float64` and `Int32` to `Float32`, is
rejected. Narrow integer arithmetic checks its result width and raises an
arithmetic panic on overflow; `Float32` rounds each result to binary32 and
rejects non-finite results. Unsigned widths, explicit narrowing/casts,
component-wise numeric widening of stored tuples/arrays, and minimal-width
literal typing remain unimplemented.

Generated FVP coverage, 2026-11-02: finite decimal/exponent Float literals,
ordinary Float values, unary signs and same-family comparisons now compile on
TS and C. The frontend and standalone literal phases share digit scanning and
finite-range checks. C display searches shortest round-trip binary64 digits and
uses the temporary TS display's decimal/exponent thresholds. Unsigned widths,
explicit narrowing/casts, component-wise numeric widening of stored tuples or
fixed arrays, and minimal-width literal typing remain queued; fixed-width scalar
promotion, lossless widening, checked narrow arithmetic, `Float32` rounding,
mixed arithmetic/comparisons, width aliases, and power lowering are implemented.
Permanent formatting and native ABI choices remain open. See the
[literal/value ledger](lite://doc/compiler/parity#float-literals-and-display).

## Temporary FVP numeric profile

Selected **2026-10-30**, for the first experimental interpreter only:

- Integer values use the signed 64-bit range -2^63 through 2^63 - 1.
  Check +, -, *, unary negation, and / for representable results. Overflow,
  including negating the minimum value or dividing it by -1, raises a typed
  arithmetic panic; never silently wrap.
- Floating values use one 64-bit binary floating representation for literals,
  arithmetic, and inputFloat success values. This does not permanently assign
  widths to the public Float/Float64 names or select a native ABI.
- Accept finite floating values only in this profile. Reject non-finite source
  literals/input; an arithmetic result that is non-finite raises a typed panic.
  Integer or floating division by zero also raises a typed arithmetic panic.
- Preserve division: integer-only 7 / 2 gives 3 and -7 / 2 gives -3, while
  7.0 / 2 gives 3.5. Compute integer division exactly within the integer range,
  rather than use rounded floating intermediates. Existing typed-storage rules
  apply when those forms become supported.
- Out-of-range source literals receive diagnostics; invalid/out-of-range input
  uses the temporary input-fault policy. Unhandled fatal execution faults map to
  nonzero status. Reporting I/O behavior remains separate.

Exact floating rounding/underflow/subnormals, mixed promotions beyond selected
division, numeric literal grammar and signed-boundary parsing, concrete fault
categories/payloads, and formatting remain open. The profile is provisional FVP
scaffolding, not a permanent numeric API, native layout, or measured performance
result. The [igniter](lite://repo/igniter/README.md) implements this bounded profile with documented
limits; it is not evidence for the complete numeric design. See
[INV-014.01](lite://repo/research/investigations/INV-014-01-fvp-numeric-profile.md#selected-bounded-profile)
and the [decision ledger](lite://doc/decisions-and-open-questions#temporary-fvp-numeric-profile-2026-10-30).

## Arithmetic grouping

Within the selected set, prefix negation binds above multiplicative * / :/ % :%, then binary + -. Binary operations at each of those levels associate left to right; parentheses override grouping, and operands retain left-to-right evaluation. Identity leading + does not alter that grouping or introduce promotion. See [operators](lite://doc/operators#basic-arithmetic-grouping-selected). Power uses `**`, associates right to left, returns Float by default, and requires explicit negative-base or outer-negation grouping: -2 `**` 2 and -2 `**` 3 are invalid. Zero exponents yield 1, including `0 ** 0`; negative exponents produce reciprocal powers for nonzero bases and panic for zero bases. See [power and negation](lite://doc/power-and-negation). [The language comparison](lite://doc/arithmetic-operators-comparison) records alternatives.

## Division

Selected 2026-10-25: distinguish division calculation from storage. A floating operand supplies floating arithmetic even for an Int destination; / then truncates the quotient for integer storage, while :/ floors it. An expected Float/Float64 result keeps / fractional, including 2 / 7. Without either source of floating arithmetic, integer-only division retains its integer default:

```text
fraction: Float = 2 / 7;   /* approximately 0.285714... */
as_f64: Float64 = 2 / 7;   /* approximately 0.285714... */
whole: Int = 2 / 7;        /* 0 */
whole: Int = 2.0 / 7;      /* 0 */
whole: Int = 2 / 7.0;      /* 0 */
left := 2.0 / 7;           /* fractional */
right := 2 / 7.0;          /* fractional */
floored := -7 :/ 2;        /* -4 */
positive: Int = 7.5 / 2;   /* 3: floating calculation, truncated storage */
negative: Int = -7.5 / 2;  /* -3 */
floored: Int = -7.5 :/ 2;  /* -4 */
small: Int = 2 / 0.5;      /* 4: divisor stays 0.5 */
```

Nonintegral floating literals and established floating operands are admitted for division into Int. Preserve operand values during the calculation, then round the quotient as the operator requires; do not truncate operands or compute integer zero and widen it for Float/Float64. Concrete floating precision, mixed widths, representability/non-finite faults, general assignment conversions, and complete expected-type propagation through unresolved subexpressions/calls/returns remain open. Floating intermediates now stay untruncated until the full value reaches Int storage: (7.5 / 2) * 2.0 stores 7, while half: Int = 7.5 / 2 stores 3 before half * 2 produces 6. Parentheses alone introduce no storage boundary; see [the selected rule](lite://doc/division#floating-intermediates-and-storage-boundaries). See [calculation and storage](lite://doc/division#floating-calculation-and-integer-storage).

Remainder % pairs with Int-result truncating / and follows the dividend when nonzero. Modulo :% pairs with floor :/ and follows the divisor when nonzero: -7 % 2 is -1, -7 :% 2 is 1, and 7 :% -2 is -1. The corresponding updates are /=, :/=, %=, and :%=.

This replaces the operand-only division rule and the earlier // / %% floor spellings. The [selected family](lite://doc/arithmetic-methods-and-division-revision) records ordinary numeric-method direction and the colon-prefixed floor spellings; [division](lite://doc/division#contextual-division-selected) owns the contextual cases and their limits.

## Ranges

```text
loop 1..=10 as number { process(number) }
loop 10..=1 as number { process(number) }
loop (10..=1).step(3) as number { process(number) }
```

The unstepped descending range `10..=1` visits `10, 9, 8, 7, 6, 5, 4, 3, 2, 1`. The stepped range `(10..=1).step(3)` visits `10, 7, 4, 1`. A positive step magnitude follows the direction chosen by bounds. Zero step requires rejection. Equal bounds, exclusive ranges, overflow near numeric limits, and dynamic invalid steps need precise contracts.

## Matching numbers and ranges

Numeric literals and == expected use the shared value-match contract, without implicit numeric-string conversion or approximate Float matching. Float representation, NaN/signed-zero equality, and literal representability remain numeric contracts rather than a separate pattern-equality system.

Matching a range object by equality differs from testing scalar membership. Comparison-chain guards already express an ascending interval; a strided descending range requires its own membership semantics. A bare range pattern or in-prefix pattern is not selected. See the [all-type pattern review](lite://doc/pattern-type-review#9-ranges-values-versus-membership) for examples and pending choices.

## Counter versus range value

```text
loop (10..=1).step(3) as value {
    process(value, .count)
}
```

The proposed body counts are `1, 2, 3, 4`, independent of range values. Reverse traversal must not turn the iteration count into a descending index.

## Open decisions

Integer widths, floating-point defaults, exact decimal support, arithmetic promotions, literal polymorphism, casts, noninteger remainder/modulo, combined quotient/remainder APIs, exact arithmetic fault triggers and payloads, wrapping operations, and range bounds all remain open.

Arithmetic must support local recovery of an individual operation, including addition overflow, without requiring verbose named checked-arithmetic helpers as its ordinary interface. Basic arithmetic faults use typed panics, not returned `Result` errors. The selected local surface is target-level `else` with typed filters; exact fault cases remain open. See [arithmetic fault boundaries](lite://doc/arithmetic-faults).

## Related concepts and references

- [Types and inference](lite://doc/types-and-inference)
- [Operators](lite://doc/operators)
- [Collections and iterators](lite://doc/collections-and-iterators)
- [Zig reference](https://ziglang.org/documentation/master/) is relevant comparison material for explicit numeric representations and safety policies; its build-mode semantics are not adopted.
