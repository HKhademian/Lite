# Lite Core & Extra Libraries (`lib/`)

`lib/` holds Lite's dual-target (TypeScript + native C11) modules. Every `pub`
declaration carries a `/** ... */` doc comment and is published automatically to
the `/modules/` reference on the site (`./bin/lite docs --modules-json`).

## Built-in Type Modules (`lib/type/`)

Built-in value, container, contract, and numeric owners are exposed as 100% pure-Lite `distinct` wrappers, records, enums, and re-exports (zero `#intrinsic` outside `lib/lite/intrinsic/`) across [unit/never](lite://module/type/unit), [signed integers](lite://module/type/int) (`SignedInt1`..`SignedInt64`, `Int1`..`Int64`, `SignedInt`, `Int`, `SignedInteger`, bounds `MIN`/`MAX`), [unsigned integers](lite://module/type/uint) (`UnsignedInt1`..`UnsignedInt64`, `UnsignedInt`, `Nibble`, `Byte`, `UnsignedInteger`, bounds `MIN`/`MAX`), [floats](lite://module/type/float) (`Float8`/`Float16`/`Float32`/`Float64`/`Float`, `Floating`, `MIN`/`MAX`/`EPSILON`), [numeric grouping interfaces](lite://module/type/number) (`SignedInteger`, `UnsignedInteger`, `Integer`, `Floating`, `SignedNumber`, `Number`, `bitCast`), [operator and grouping contracts](lite://module/type/ops) (`Plus`, `Minus`, `Mul`, `Div`, `FloorDiv`, `Rem`, `FloorRem`, `Pow`, `Neg`, `Ordering`, `Equatable`, `Comparable`, `Comparator`, `IndexGet`, `IndexSet`, `IndexModify`, `Cloneable`, `Defaultable`, `Integer`, `SignedNumber`, `Number`, `Scalar`), [scalar prelude](lite://module/type/scalar) (`Scalar`), [booleans](lite://module/type/bool), [strings](lite://module/type/string), [indexable contracts](lite://module/type/indexable) (`IndexGet`, `IndexSet`, `IndexModify`, `Range`), [equality and ordering contracts](lite://module/type/comparable) (`Ordering`, `Equatable`, `Comparable`, `Comparator`), [hashing contracts](lite://module/type/hashable) (`Hasher`, `FnvHasher`, `Hashable`), [iteration contracts](lite://module/type/iterable) (`Iterator`, `Iterable`), [formatting contracts](lite://module/type/formattable) (`Formattable`, `Debug`), [cloning and default contracts](lite://module/type/cloneable) (`Cloneable`, `Defaultable`), [parsing contracts](lite://module/type/parsable) (`Parsable`), [conversion contracts](lite://module/type/convertible) (`Into`, `TryInto`), [literal protocols](lite://module/type/literal) (`FromBoolLiteral`, `FromIntegerLiteral`, `FromFloatingLiteral`, `FromStringLiteral`, `FromArrayLiteral`, `FromListLiteral`, `FromMapLiteral`, `FromRangeLiteral`, and public `*Literal` aliases), [type-sugar protocols](lite://module/type/sugar) (`ArraySugar`, `SliceSugar`, `OptionSugar`, `ResultSugar`, `GenSugar`, `TaskSugar`), [fixed arrays](lite://module/type/array), [lists](lite://module/type/list), [maps](lite://module/type/map), [sets](lite://module/type/set), [collection prelude](lite://module/type/collection), [optional values](lite://module/type/option), [errors](lite://module/type/error) (`Error`, `Result`, `ToError`, `compileError`), [lifecycle contracts](lite://module/type/lifecycle) (`Init`, `Move`, `Copy`, `Drop`), [resumable contracts](lite://module/type/resumable) (`Step`, `Coro`, `Resumable`, `Awaitable`, `Yieldable`, `Gen`, `Task`, `Flow`), [reflection metadata](lite://module/type/meta) (`Type`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, `Interface`, `FieldOf`, `FieldType`, `fieldOffset`, `MapFields`), zero-copy [borrowed slices](lite://module/type/slice), fixed-width [SIMD vectors](lite://module/type/simd), pure-Lite single-slab parallel-column [structure-of-arrays storage](lite://module/type/soa), and explicit [reference-counted handles](lite://module/type/rc). Compiler-internal `#intrinsic(.X)` backing definitions live exclusively inside the zero-external-import [`lib/lite/intrinsic/`](lite://repo/lib/lite/intrinsic) namespace (governed by `restrictPaths` and `grants` in [`lib/lite.lt`](lite://repo/lib/lite.lt)), while pure-Lite internal helpers live in `lib/core/internal/` and `lib/type/internal/`. All standard scalars, containers, `Option<T>`, `Error`/`Result`/`ToError`, `Formattable`/`Debug`, lifecycle contracts, resumables, meta categories, literal/sugar interfaces, and `pub default ... as ...;` bindings are exposed by [lib/$preload.lt](lite://repo/lib/$preload.lt).

## Core Modules (`lib/core/` — 17 modules)

Core facilities cover [I/O](lite://module/core/io), [reader contracts](lite://module/core/reader) (`Reader`, `BufferedReader`, `Seeker`, `ByteReader`, `IoReader`), [writer contracts](lite://module/core/writer) (`Writer`, `Flusher`, `ByteWriter`, `IoWriter`), [closer contracts](lite://module/core/closer) (`Closer`), [clock contracts](lite://module/core/clock) (`Clock`, `ManualClock`), [allocators](lite://module/core/allocator), [loggers](lite://module/core/logger), [text builders](lite://module/core/text-builder), [paths](lite://module/core/path), [filesystem](lite://module/core/file), [processes](lite://module/core/process), [cryptography](lite://module/core/crypto), [time](lite://module/core/time), [timers](lite://module/core/timer), [sources](lite://module/core/source), [diagnostics](lite://module/core/diag), and [unit testing](lite://module/core/test). Check each generated module page for its environment and operations.

## Math Modules (`lib/math/` — 6 modules)

Use [scalar math](lite://module/math/scalar), [random](lite://module/math/random), [vectors](lite://module/math/vector), [matrices](lite://module/math/matrix), [3D transforms](lite://module/math/transform), and [geometry](lite://module/math/geom).

Use `Vec<T, N>` for any supported numeric component type, or `IVec<N>` and
`FVec<N>` for `Int` and `Float`. The dimension-specific aliases are
`Vec2<T>`, `IVec2`, `FVec2`, `Vec3<T>`, `IVec3`, `FVec3`, `Vec4<T>`,
`IVec4`, and `FVec4`. Construct them with inherited constructors such as
`IVec4.from([1, 2, 3, 4])` or narrowed constructors and basis constants like
`Vec2.of(3.0, 4.0)`, `FVec2.ZERO`, and `FVec3.UNIT_X`.

Matrices follow the same naming scheme with independent row and column
counts. Use `Mat<T, R, C>`, `IMat<R, C>`, or `FMat<R, C>` for a general
shape, and `Mat2<T>` through `Mat4<T>`, `IMat2` through `IMat4`, or
`FMat2` through `FMat4` for square matrices, including narrowed helpers such
as `FMat2.IDENTITY`, `Mat2.rotation`, `Mat3.translation`, and `Mat4.scaling`.

## Data Structures (`lib/ds/` — 11 modules)

See [grids](lite://module/ds/grid), [pools](lite://module/ds/pool), and other data structures in the generated reference.

## Data & Codecs (`lib/data/` — 5 modules)

Use [JSON](lite://module/data/json), [CSV](lite://module/data/csv), [Serializable](lite://module/data/serializable) (`Encoder`, `Decoder`, `Serializable`, `Deserializable`), [Markdown](lite://module/data/markdown), or [Markdown HTML](lite://module/data/markdown-html).

## Graphics Modules (`lib/gfx/` — 6 modules)

Start with [Canvas](lite://module/gfx/canvas) for 2D drawing or [Surface](lite://module/gfx/surface) for portable interactive applications, backed by [Color](lite://module/gfx/color), [Board](lite://module/gfx/board), [3D Camera](lite://module/gfx/camera), and [3D Scene](lite://module/gfx/scene).

## UI, Media & Tooling Modules (`lib/ui/`, `lib/media/`, `lib/lite/`)

Use [Immediate UI](lite://module/ui/im) for HUD panels, buttons, toggles, and sliders on `gfx/surface`, [Audio](lite://module/media/audio) for PCM/WebAudio tones, [Timer](lite://module/core/timer) for fixed-timestep loops and cooldowns, and `lite/*` barrels for reusable lexer, parser, checker, compiler, formatter, docgen, builder, and runner APIs.

## Running Library Tests

All `lib/{core,math,ds,data,gfx,media,ui,lite}/*` suites run under dual-target TS and native C11 (with ASan/UBSan):

```sh
./bin/lite test --unit libraries
./bin/lite test --unit std-contracts
./bin/lite test --unit math-geom
./bin/lite test --unit ds-data-generic
./bin/lite test --unit extra-canvas
./bin/lite test --unit extra-memory
./bin/lite test --unit extra-structures
./bin/lite test --unit extra-app
./bin/lite test --unit gfx-3d-ui
```
