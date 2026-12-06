# Topic 001 — Optional-Scope Dot Syntax (`[Scope].symbol`)

Status: **Locked & Reported to Coordinator (2026-12-06)**.

## Origin & Motivation

Started from the ergonomics of writing:

```lite
pub RawString := distinct #intrinsic(.TypeRawString);
```

instead of repeating `IntrinsicId.TypeRawString` and importing `{ IntrinsicId } := import "./id";` in every intrinsic definition file whenever the expected type is already known from context.

Owner direction generalized this immediately: **do not build per-attribute or per-use-case hacks** — define one abstract **Optional-Scope Dot Syntax (`[Scope].symbol`)** that works uniformly everywhere an expected type exists.

## Repo Ground Truth & Flaws Found

Audit of the compiler prior to this spec revealed several ad-hoc paths and bugs:

1. **Ad-hoc `#intrinsic` special-casing** (`lib/lite/compiler/intrinsics.lt:568-605`): `resolveIntrinsicAttrArg` bypassed normal expression typechecking and manually checked `.DotName`, bare `Name`, `IntrinsicId.X`, and raw `"lite...."` strings against a scraped string map (`collectIntrinsicIdConsts`).
2. **Ad-hoc `#inline` bare identifiers** (`lib/lite/compiler/check.lt:6585-6599`): `#inline(always)` checked bare identifier/string text (`"always"`, `"hint"`, `"never"`) instead of a typed `InlineMode` enum parameter.
3. **Incomplete lowering for static members** (`lib/lite/compiler/lower-expr.lt:3069-3083`): `checkDotNameExpr` had a partial lookup hook for `Type.Member`, but `lowerDotNameExpr` only lowered context metadata and enum cases — not static constants or static factory calls.
4. **Silent context-metadata shadowing** (`lib/lite/compiler/check.lt:8918-8932`): `.fn`, `.value`, `.result`, `.count`, `.index`, and `.item` were checked *before* `expectedTy`, silently shadowing an enum variant or static member of the same name instead of reporting ambiguity.
5. **Silent fallthrough on unmatched `.Foo`** (`lib/lite/compiler/check.lt:8970`): unmatched `.DotName` expressions silently returned `expectedTy` instead of emitting a compile-time error.

## Options & Opinions Considered

- **Scope restriction (`enum`-only vs. nominal-only vs. any type):** Owner chose **any type** (`enum`, `record`, `distinct`, `interface`, `module`, primitives/built-ins) via one completely abstract rule.
- **`alias` vs. `distinct`:**
  - `alias` is completely transparent (not detectable or special-cased; `.sym` on an alias is identical to `.sym` on its target).
  - `distinct` creates a hard nominal boundary — `.sym` only sees members declared or explicitly aliased on the `distinct` type itself, never forwarding to its underlying base type.
- **Static functions / factories (`x: TypeWithFactory = .makeFrom(...)`):** Initially considered deferring static functions to keep V1 limited to enum variants + static constants, then owner decided **we want static factories included too** — unifying plain enum variants, payload enum constructors (`.Some(v)`, `.Err(...)`), static constants, and static factory functions under one rule.
- **Private type `T` in a `pub` API ("Voldemort types"):**
  - Considered Option A (require both `T` and `T.sym` to be `pub`) vs. Option B (require `pub` on `.sym` itself, not on `T`).
  - Owner chose **Option B** with a crisp rationale: if module `m` exports `pub op(): T` and `pub myOp(t: T)` where `T` is private, callers can already hold `x := m.op(); m.myOp(x)`; therefore `m.myOp(.symT1)` for any `pub` symbol on `T` is equally valid. Private members on `T` remain strictly inaccessible.
- **Union expected types (`X | Y`):** Rejected blanket banning of unions in favor of the **unique-member rule**: if `X` has `{a, b}` and `Y` has `{c, b}`, `.a` resolves to `X.a`, `.c` resolves to `Y.c`, and `.b` is a compile-time ambiguity error.
- **Ambiguity precedence:** Rejected all priority rules. Owner mandate: *"any ambiguity requires explicit untangling — no priority rule will wash or cover it."*
- **Legacy `#intrinsic` forms:** Rejected special-case bare `#intrinsic(TypeRawString)` and special-case raw string fallback. Pure typing law: raw strings are allowed *only if* `IntrinsicId` accepts them by normal typing rules, otherwise rejected.

## Locked Specification

1. **One Generalized Rule Everywhere**
   - Applies uniformly in every expected-type position: variable/const/field annotations, function parameters, returns, record initializers, `==`/`=!=`, `match`, and all `#attr(...)` arguments.
   - Pure sugar: `.sym` / `.sym(...)` has identical semantics to explicit `Ti.sym` / `Ti.sym(...)`. Zero per-attribute or per-use-case special cases.

2. **Scope Set Derivation from Expected Type `E`**
   - `alias`: completely transparent (indistinguishable from target).
   - Single type `T` (`enum`, `record`, `distinct`, `interface`, `module`, built-ins, …): candidate scope set `{T}`.
   - `distinct`: nominal boundary — never forwards `.sym` to its underlying base type.
   - Union `X | Y | ...`: flattened candidate scope set `{X, Y, ...}`.

3. **Resolution & Zero Silent Ambiguity**
   - Look up visible member `sym` across every `Ti` in the scope set **and** any active context-metadata name in scope (`.fn`, `.value`, `.result`, `.count`, `.index`, `.item`):
     - **Exactly 1 match** → resolves to `Ti.sym` (then typechecked normally against `E`).
     - **2+ matches** (across union arms OR colliding with active context metadata) → **comptime ambiguity error** — never silent precedence, never picking one because it type-checks.
     - **0 matches**, or **no expected type** → **comptime error** (fixes `check.lt:8970` silent fallthrough; no ambient search or untyped special-case fallback).
   - **Mandatory diagnostic quality:** Every `.sym` ambiguity error **must** cite explicit `file:line` references to **all** conflicting candidate declarations / enclosing constructs (e.g., enclosing `loop` at `file:line` vs. `Tag.value` at `file:line`, or `X.b` vs. `Y.b`).

4. **Supported Member Kinds (Unified in Check & Lowering)**
   - Enum variants: plain (`.None`, `.Bottom`) and payload constructors (`.Some(v)`, `.err(e)`).
   - Static type-owned constants (`IntrinsicId.TypeRawString` → `.TypeRawString`).
   - Static type-owned functions / factories (`x: TypeWithFactory = .makeFrom(...)`), checked and lowered uniformly across `check.lt` and `lower-expr.lt`.

5. **Imports & Visibility**
   - When `E` establishes scope `Ti`, callers do **not** need to import `Ti` to write `.sym`.
   - Standard `pub` visibility applies strictly to **`.sym` itself** (private members never leak cross-module), **not** to `Ti` itself (Voldemort types: a `pub` API accepting a private `T` still lets callers pass `T`'s `pub` symbols/variants via `.sym`).

6. **Attributes Aligned to Typed Parameters (Zero Special Cases)**
   - `#intrinsic(id: IntrinsicId)` uses pure normal expression typing against `IntrinsicId` (`#intrinsic(.TypeRawString)`, `#intrinsic(IntrinsicId.TypeRawString)`, custom/plugin `IntrinsicId` values); legacy ad-hoc bare `TypeRawString` and special-case raw string fallbacks are dropped. Eliminates `IntrinsicId` imports across `lib/lite/intrinsic/*.lt`.
   - `#inline(mode: InlineMode = .Hint)` migrates from bare `#inline(always)` to typed enum (`.Always`, `.Hint`, `.Never` matching `InlinePolicy` in `lib/lite/compiler/lmir.lt:678-683`; bare `#inline` uses its default parameter tuple).

## Examples

```lite
// 1. Typed attributes without importing IntrinsicId or InlineMode
pub RawString := distinct #intrinsic(.TypeRawString);
pub fastAdd := fn(a: Int, b: Int): Int #inline(.Always) { a + b };
pub hintAdd := fn(a: Int, b: Int): Int #inline { a + b };

// 2. Static constants & factories on any type
x: TypeWithFactory = .makeFrom(42);

// 3. Option / Result returns (just ordinary uses of the generalized rule)
parse := fn(ok: Bool): Result<String, Error> {
    if ok { "hello" } else { .err(Error.new("Parse", "bad")) }
};

// 4. Union scope disambiguation
X := enum { a; b; };
Y := enum { c; b; };
v: X | Y = .a;      // OK -> X.a
w: X | Y = .c;      // OK -> Y.c
bad: X | Y = .b;    // COMPTIME ERROR: ambiguous between X.b (file:line) and Y.b (file:line)

// 5. Context metadata vs. expected-type collision
Tag := enum { value; other; };
loop items {
    t: Tag = .value; // COMPTIME ERROR: ambiguous between loop .value (file:line) and Tag.value (file:line)
}

// 6. Voldemort type (private T in module m, pub symT1 on T, pub m.myOp(t: T))
m.myOp(.symT1); // OK: symT1 is pub and scope T comes from m.myOp's parameter
```

## Follow-Up Topics Spawned

- [Topic 006 — Attribute Metadata & Declaration Model](./006-attribute-metadata-and-declarations.md) (uniform typed attribute declarations + default parameter tuple rule for bare `#attr`).
- [Topic 007 — Universal `alias` Transparency Audit](./007-universal-alias-transparency.md).
