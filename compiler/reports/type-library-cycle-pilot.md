# Type-library cycle pilot and Stage 5.4 DAG completion

`lib/type/` now forms a strict directed acyclic graph with zero import cycles
and no split `*/decl.lt` files. Pure type operations stay in their declaring
module alongside the type, while cross-type operations and conformances live in
higher-order modules (`type/ops`, `type/formattable`, and `type/collection`).

## Layer stack

- **Layer 0**
  - [`type/ops/scalar`](lite://repo/lib/type/ops/scalar.lt) — `Scalar` interface.
  - [`type/unit`](lite://repo/lib/type/unit.lt) — `Unit`, `Never`, `impl Unit as Scalar`.
  - [`type/bool`](lite://repo/lib/type/bool.lt) — `Bool` + `impl Bool as Scalar` (with [`builtin/lib/type/bool`](lite://repo/builtin/lib/type/bool.lt)).
  - [`type/float`](lite://repo/lib/type/float.lt) — `Float8`..`Float64`, `Float`, `Floating`, bounds (`MIN`/`MAX`/`EPSILON`) (with [`builtin/lib/type/float`](lite://repo/builtin/lib/type/float.lt)).
- **Layer 1**
  - [`type/ops`](lite://repo/lib/type/ops.lt) — operator/comparison/container/number interfaces plus `Bool` and `Floating` `ops` conformances (with [`builtin/lib/type/ops`](lite://repo/builtin/lib/type/ops.lt)).
- **Layer 2**
  - [`type/int`](lite://repo/lib/type/int.lt) — `SignedInt1`..`SignedInt64`, `Int*`, bounds, checked/bitwise ops (no `String` or `Formattable` imports).
  - [`type/uint`](lite://repo/lib/type/uint.lt) — `UnsignedInt1`..`UnsignedInt64`, `Nibble`, `Byte`, bounds, bit/wide arithmetic ops (no `String` or `Formattable` imports).
- **Layer 3**
  - [`type/list`](lite://repo/lib/type/list.lt) — `List<T>` core operations and `ops` conformances (no `String` or `Map` imports).
- **Layer 4**
  - [`type/map`](lite://repo/lib/type/map.lt) — `Map<K, V>`.
  - [`type/slice`](lite://repo/lib/type/slice.lt) — `Slice<T>`.
  - [`type/string`](lite://repo/lib/type/string.lt) — `String` core/UTF/parsing operations, `String.toText`, and `ops` conformances (no `Formattable` import).
- **Layer 5**
  - [`type/formattable`](lite://repo/lib/type/formattable.lt) — `Formattable`, `Debug`, `format`, `debug`, `.toText()` for `Bool`/`Float*`/`SignedInt64`/`UnsignedInt64`, `List<String>.join`, and scalar/`String` `Formattable`/`Debug` conformances (with [`builtin/lib/type/formattable`](lite://repo/builtin/lib/type/formattable.lt)).
  - [`type/collection`](lite://repo/lib/type/collection.lt) — collection barrel plus `List<T>.counts` (`Map<T, Int>`).
  - [`$preload`](lite://repo/lib/$preload.lt) — exports `type/formattable` alongside `type/scalar`, `type/collection`, `type/option`, and `type/error` for default-preload projects.

## Verification

- [Host relocation and DAG tests](lite://repo/compiler/tests/codegen/host-relocation.test.lts) verify zero cycles across all `.lt` files under `lib/type/` on both TS and C11, and verify relocating a `#host` type and its mirrored `builtin/` provider into a nested module behind a public facade.
- [Builtin provider tests](lite://repo/compiler/tests/codegen/builtin-providers.test.lts) and [builtin selection tests](lite://repo/compiler/tests/codegen/builtin-selection.test.lts) verify mode selection, `--builtin-replace`, comptime evaluation, and trace provenance across the refactored modules.

## Stage 5.5 Loading & Cache Verification

- [Loading and cache regression suite](lite://repo/compiler/tests/codegen/builtin-loading-cache.test.lts) verifies empty-preload zero provider opens, Lite-only `#host` zero provider opens, dual default vs `--builtin-mode pure` (including when the mirrored provider file is deleted), single-open sharing across multiple bindings in a module, cross-package isolation through barrel aliases/renames, provider edit SHA-256 invalidation, and selection flag transitions on TS and C11.
- [Ignite provenance](lite://repo/tools/src/ignite.lts) now includes `ITEM_KIND_PROVIDER_LOADED` (`builtin/*.lt`) hashes alongside ordinary module sources so tool rebuilds invalidate whenever a mirrored provider changes.
- Measured on TS trace:
  - Empty `$preload.lt` pure program: `1` module loaded, `0` provider files loaded, `341 ms` check+compile.
  - Default-preload dual-provider program: `24` modules loaded, `15` provider files loaded (`builtin/custom/dual.lt` opened once with `reads=1`), `1685 ms` across dual-target run.
