# Match coverage and catch-all handlers

Status: **implemented (`Wave 17A Stage 17A.3` / `Topic 008`) across Native C11, Direct `.wasm`, and Portable LiteVM — lazy-`or` Maranget pattern-matrix exhaustiveness (`8192`-step dampening) with concrete missing-case witnesses, uniform `Unit`/statement & loop-tail exhaustiveness, inhabited checking (`Never`), `empty-match-range`/`unreachable-match-arm` warnings, and `comptime match` + `--exhaustive-comptime`**.

## One coverage rule

For a subject-based match, every possible input admitted by the subject's contract must be handled by some arm. For a subjectless match, every possible outcome of the Boolean tests must lead to an arm, including the all-false path when reachable. This applies whether the selected body supplies useful data or only Unit. If the compiler cannot establish completeness from the arms, require an explicit catch-all. Do not synthesize None, Unit, an error, or a panic for an omitted case.

Use if for an intentionally partial condition. A complete match may handle remaining cases with an explicit empty-body arm, but that choice must appear in an arm.

## Subjectless fallback

The selected subjectless form tests existing Boolean expressions in source order:

```text
match {
    val1 == val2 { report_equal() }
    isUserSigned { show_account() }
    _            {}
}
```

Assume valid equality/Bool inputs and Unit-producing handlers. The whole `_` header is the unconditional fallback and introduces no binding; it explicitly handles the all-false path with Unit. Without `_` (or an unconditional `true` arm), a subjectless `match` fails with a non-exhaustive error (`non-exhaustive subjectless match`), while arms after `_`/`true` or with a constant `false` condition emit an `unreachable-match-arm` warning. Later conditions and bodies do not run after an arm is selected, and failures do not count as false. An empty fallback in a value match must still satisfy that match's result contract. Subject-based `_` remains an ordinary binding, as described below.

## Explicit catch-all handler

```text
match status {
    .Ready { start() }
    _ {}
}
```

The existing _ is an unconstrained readable binding that accepts the remaining whole subject. Its unused-name permission makes nonuse intentional. The empty body returns Unit by the ordinary block rule. Writing _ { Unit } is equivalent; the explicit Unit is optional, not required syntax.

These braces are an executable arm body. They are distinct from an empty record initializer such as user: User = {}, which constructs record data using its defaults. A match expected to return a record does not turn its empty arm bodies into default record values.

A specific remaining case can likewise have an empty body:

```text
match attempt {
    .ok(value) { use_value(value) }
    .err {}
}
```

The lowercase .err is a tag-only case pattern, introducing no error-payload binding. Both outcome sides are explicitly handled. This is ordinary Result matching, not implicit propagation or panic recovery.

## Value matches still need compatible results

An empty branch produces Unit; it does not supply an arbitrary missing String or integer:

```text
/* Rejected: the catch-all cannot supply the required String. */
label: String = match status {
    .Ready { "Ready" }
    _ {}
}
```

Provide a compatible fallback or an explicit exit:

```text
label: String = match status {
    .Ready { "Ready" }
    _ { "Other status" }
}
```

An expected result contract must admit Unit to accept an empty result branch. Without an expected result contract, a genuine Unit arm participates in the normalized result union under selected [branch-result inference](lite://doc/branch-result-inference). A return/propagation exit provides no local continuation value and is checked against its exit target instead.

## Remaining subjects and coverage

For a closed union of distinct members, an unguarded whole-type arm handles that member and later arms see the remainder. With a stable initialized String | Float | Int subject, : String followed by _ gives the fallback binding Float | Int; the original stable subject name is narrowed to the same remainder there. Failed bindings never enter that scope. A guarded type arm or payload/literal/comparison restriction does not remove the full type unless its entire region is proved handled. This selected negative information does not claim a complete arbitrary-pattern coverage algorithm; see [remaining subject narrowing](lite://doc/type-tests-and-narrowing#remaining-subject-types-across-match-arms-selected).

## Coverage boundaries & Maranget algorithm (`Wave 17A Stage 17A.3`)

The checker verifies every subject-based `match` with a **lazy-`or` Maranget pattern-matrix algorithm** (`8192`-step complexity dampening) uniformly across Native C11, Direct `.wasm`, and Portable LiteVM, emitting concrete missing-case witnesses (for example `missing .None`, `missing .Some(_)`, `missing false`, or `User { active = false, ... }`):

- **Uniform `Unit` & loop-tail exhaustiveness:** Every `match` — including `Unit` action statements and loop tails — requires exhaustiveness. Use `_ {}` for an intentional no-op fallback (LSP quick-fix inserts missing arms automatically).
- **Finite domains need no `_`:** Closed enums (a tag-only arm covers every payload of its case), `Bool` (`true` and `false`), closed plain unions, and irrefutable tuple/record products are exhaustive once every inhabited case/member is covered.
- **Inhabited checking:** Uninhabited variants and `Never` payloads are excluded from required coverage automatically — for example, `match r` on `r: Result<Int, Never>` is exhaustive with only `.ok(v)`.
- **Infinite / open domains require `_`:** Integers, strings, named runtime constants, comparison patterns, range patterns (including open-ended ranges `..0`, `0..=9`, `10..`), and open interfaces require a catch-all `_` arm.
- **Guarded arms do not prove coverage:** An arm with an `if` guard (`Bool`-typed) is excluded from the unguarded exhaustiveness matrix because the guard can evaluate to `false` at runtime.
- **Reachability & empty-range diagnostics:** Constant empty ranges (such as `10..5`) emit an `empty-match-range` `lint.Diagnostic` warning, and shadowed or constant-`false` arms emit an `unreachable-match-arm` warning.
- **`comptime match` & `--exhaustive-comptime`:** A `comptime match` fails with a hard compile error if no arm matches the evaluated value (`comptime match has no matching arm`). Running `lite check --exhaustive-comptime` additionally enforces full Maranget exhaustiveness over all arms of every `comptime match` (rejecting partial matches even when the active compile-time input happens to hit an arm).
- **Evolution signal:** Adding a new case to a closed enum invalidates explicit enumerations cleanly; a broad `_` catch-all intentionally absorbs future cases.

## Related concepts

- [Match](lite://doc/match), [guards](lite://doc/match-guards), [blocks and results](lite://doc/blocks-and-results), and [Unit](lite://doc/unit).
- [Enum patterns](lite://doc/enums-and-variants), [Result](lite://doc/result-and-errors), and [pattern contexts](lite://doc/pattern-contexts).
