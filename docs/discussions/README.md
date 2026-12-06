# Lite Design Discussions

Status: **active owner design log (2026-12-06)**.

This folder records every Lite language and toolchain design topic discussed with the project owner — including repo ground-truth flaws discovered during audits, alternatives and opinions considered, locked decisions, valid and compile-time-error examples, and pending queued topics.

> **Policy:** Queued topics are tracked here with their initial scope notes only and are **not** expanded until picked by the owner.

## Standing Architectural Invariants

The following cross-cutting invariants were reaffirmed across Topics 001, 002, 003, 007, and 010 and apply everywhere in Lite:

1. **Zero Silent Ambiguity (Law 0 — No Priority Rules):** Whenever two interpretations or bindings collide (union arms, context metadata vs. expected-type `.sym`, module spreads vs. spreads or local declarations), the compiler **never** applies a silent precedence rule or picks a meaning "just because it type-checks." Every ambiguity is a hard compile-time error citing `file:line` for every conflicting candidate or enclosing construct.
2. **Pure `alias` Transparency:** An `alias` introduces only a lexical name (with its own scope and `pub`/private visibility) resolving identically to its canonical target — zero new type identity, zero new storage, zero new permissions, undetectable at compile time or runtime.
3. **Zero Hidden Magic / Purge All Special Cases:** Even for core types, `#intrinsic` is explicit. Attributes, `#intrinsic`, Meta structures, `Self`, `alias`, optional-scope `.sym`, and module spreads must all operate via uniform, general, automatic rules — any per-use-case or hardcoded special support in the compiler is a bug to be purged.
4. **Zero Special Meaning for `self`:** Lowercase `self` is an ordinary identifier with no implicit or enforced meaning anywhere in Lite. Only `Self` (the contextual target alias) has language-defined meaning.

## Topic Index

| ID | Topic | Status | Document |
|---|---|---|---|
| **001** | Optional-Scope Dot Syntax (`[Scope].symbol`) | **Locked & Reported** | [001-optional-scope-dot-syntax.md](./001-optional-scope-dot-syntax.md) |
| **002** | Named & Unnamed `module` Spreads | **Locked & Reported** | [002-module-spreads.md](./002-module-spreads.md) |
| **003** | `Self` Semantics on Plain `interface` Used as `Module<Contract>` | **Locked & Reported** | [003-self-semantics-and-module-contracts.md](./003-self-semantics-and-module-contracts.md) |
| **004** | Standing Formatter & Linter Policy (`lite.lt` / `doctor` / CI) | **Locked & Reported** | [004-formatter-and-linter-policy.md](./004-formatter-and-linter-policy.md) |
| **005** | Declarative `machine { ... }` Sugar (`Plan 7 Stage C6`) | **Queued** | [005-declarative-machine-sugar.md](./005-declarative-machine-sugar.md) |
| **006** | Attribute Metadata & Declaration Model | **In Discussion** | [006-attribute-metadata-and-declarations.md](./006-attribute-metadata-and-declarations.md) |
| **007** | Universal `alias` Transparency Audit | **Locked & Reported** | [007-universal-alias-transparency.md](./007-universal-alias-transparency.md) |
| **008** | Exhaustive `match` | **Queued** | [008-exhaustive-match.md](./008-exhaustive-match.md) |
| **009** | `SoA` Support for Tuples | **Queued** | [009-soa-support-for-tuples.md](./009-soa-support-for-tuples.md) |
| **010** | File-Level Bare `module` / `module<T, U, V>` | **Locked & Reported** | [010-file-level-parameterized-modules.md](./010-file-level-parameterized-modules.md) |
| **011** | Full Compiler Zero-Special-Cases Audit | **Queued** | [011-zero-special-cases-compiler-audit.md](./011-zero-special-cases-compiler-audit.md) |
| **012** | Generative Module Re-Instantiation (`distinct module`) | **Queued** | [012-distinct-generative-modules.md](./012-distinct-generative-modules.md) |

## Coordinator Priority Order (Next Up)

1. **006** (Attribute Metadata & Declaration Model) — **active now**; aligns with Wave 6 typed `#intrinsic` / `#inline`.
2. **008** (Exhaustive `match`).
3. **011** (Full Compiler Zero-Special-Cases Audit), **012** (`distinct module`), **005**, **009**.
