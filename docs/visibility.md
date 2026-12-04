# Visibility and capability defaults

Status: **implemented across C11, Direct `.wasm`, and LiteVM (`Plan 10 Stage O2`): module declarations and record fields are private to their defining module by default; `pub` explicitly exposes chosen declarations, record fields, and inline record properties**.

## Purpose

Declarations and values should expose less until a programmer explicitly supplies broader abilities. This principle applies to public APIs, record fields, mutable access, dynamic dispatch, and potentially effects.

## Initial visibility direction

A Lite source file is an invisible-brace root module block, and inline `module { ... }` / `module<...> { ... }` blocks enforce the same strict per-module privacy boundary as file modules:

- **Top-level declarations** are private by default; `pub` exports chosen symbols (`fn`, `record`, `enum`, `distinct`, `interface`, `alias`, `module`, `var`, `mut`, and constants).
- **Record fields and inline record properties** are private to their defining module by default; only fields marked `pub` are readable, writable, or matchable outside that module.
- **Record literal construction** (`MyRecord { ... }`) outside the defining module is permitted only when **every** storage field of the record is `pub`. If a record declares any private storage field (even one with a default value), external callers must construct it via a same-module `pub` factory function (e.g., `MyRecord.createFrom(...)`).
- **Tooling alignment:** `lsp` hides private record fields from cross-module completions and displays field visibility (`pub` vs. `private`) on hover; `docgen` publishes only `pub` fields and records `hasPrivateFields`.

## Conceptual template

```text
name := definition;
public_modifier name := definition;
```

The placeholder `public_modifier` is not a keyword proposal. `pub` is used in current compiler/library sources and design discussions while its complete alignment with records, types, and `var`/`mut` exports is finished.

## Established mutability example

```text
limit := 10;
var attempts := 0;
attempts += 1;
```

Bindings are fixed and provide read-only access by default. `var` permits reassignment; `mut` permits held-data updates through the binding; `var mut` permits both. Writable receiver/parameter access requires `mut` on each affected binding, without an additional function-level mutation marker. Full method notation and ownership rules remain open. These capabilities do not make the value type dynamic, override field privacy, or promise global deep immutability. See [mutability, access, and operations](lite://doc/mutability).

## Other candidate explicit capabilities

Mutation through a function parameter, dynamic interface dispatch, unsafe operations, shared ownership, and ambient I/O were discussed as areas where deliberate opt-in may be useful. Their keywords, type effects, and defaults are not settled and must not be inferred from this general principle.

## Open decisions

See [import expansion and re-exports](lite://doc/modules-and-packages#import-expansion-and-re-exports)
for public import forms. Private field access, friend-like access, package visibility,
effect annotations, capability passing, and interaction with generic interfaces remain open.

## Related concepts and references

- [Declarations and assignment](lite://doc/declarations-and-assignment)
- [Composition and interfaces](lite://doc/composition-and-interfaces)
- [Modules and packages](lite://doc/modules-and-packages)
- This document records the project's design principle. External language visibility systems in [references](lite://doc/references) are comparison material, not an adopted modifier set.
