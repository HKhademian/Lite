# Type-library cycle pilot

The `Scalar` contract now lives in the dependency-free
[`type/ops/scalar`](lite://repo/lib/type/ops/scalar.lt) module.
[`type/ops`](lite://repo/lib/type/ops.lt) re-exports it through a public
selective import. [`type/unit`](lite://repo/lib/type/unit.lt) imports the
contract directly.

## Evidence

A temporary entrypoint used one namespace import per `.lt` file under
`lib/type/`. Both generated drivers compiled it with `--trace-json`.
Filtering the traces to edges with both endpoints under `lib/type/`,
deduplicating resolved paths, and computing strongly connected components
gave the same results on TS and C11.

- Before the move, 28 type files had 124 resolved edges. The one cyclic
  component included `bool`, `float`, `formattable`, `int`, `list`, `map`,
  `ops`, `slice`, `string`, `uint`, and `unit`. Unit's only edge to another
  type module was `unit → ops`.
- After the move, 29 type files had 125 resolved edges. `unit → ops/scalar`
  and `ops → ops/scalar` replace `unit → ops`. The cyclic component drops
  to ten modules.

The [grouping interface tests](lite://repo/compiler/tests/codegen/grouping-interfaces-stdlib.test.lts)
exercise `Unit as Scalar` through the `type/ops` and `type/scalar` exports
and the original contract. They also reject an unrelated record. The pilot
uses type-only generic arguments for the `Unit` conformance check. Both
the baseline and the pilot emit a named `void` parameter in C11 when the
test passes `()` as a generic function argument.

## Remaining edges

- `list → map` includes `List.counts`, which returns a `Map`.
- `map → list` includes `Map.keys` and `Map.values`, which return lists.
- `string`, `int`, `uint`, and `float` have text and numeric dependencies.
  `string → list` also supports text encoding and decoding. The `slice`
  and `formattable` modules connect these declarations to container and
  formatting contracts.

The remaining component still uses the compiler's cycle handling. Moving
method APIs across public facades requires preserving scoped extensions and
transitive conformances. Moving bodyless host types requires a verified
binding that follows the declaration to its new module.
