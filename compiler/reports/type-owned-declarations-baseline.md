# Type-owned declarations implementation baseline

Stage 1.1 of the [implementation plan](lite://repo/compiler/type-owned-declarations-plan.md)
was measured against compiler and bootstrap revision `c787fb5e`. This
revision includes the explicit imports and empty root preload work that
landed on main after the plan branched.

## Declarations and compiler paths

- **Bodyless functions and operations.** The library has 204 public
  bodyless `#host;` declarations: 107 in `type/`, 50 in `core/`, 34 in
  `gfx/`, 7 in `ds/arena`, and 6 in `external/`. Their full signature
  inventory is the marked declarations in those directories. The [ABI
  matcher](lite://repo/lib/lite/compiler/builtins-abi.lt) matches verified
  module identity, original qualified name, parameter labels and types,
  and result. The [frontend](lite://repo/lib/lite/compiler/frontend.lt)
  publishes the matching runtime key. The [expression
  lowerer](lite://repo/lib/lite/compiler/frontend-expr.lt) handles container,
  indexing, SIMD, and other type operations. The [TS
  emitter](lite://repo/lib/lite/compiler/emit-ts.lt) and [C
  emitter](lite://repo/lib/lite/compiler/emit-c.lt) lower registered runtime
  keys and select the runtime helpers each artifact needs.
- **Bodyless types.** There are 31 marked `distinct` declarations. These
  comprise Unit, Never, Bool, String, four floating-point widths, seven
  signed widths, seven unsigned widths, and Array, List, Map, Set, Rc,
  Slice, Simd, SimdNative, and SoA. The [type
  resolver](lite://repo/lib/lite/compiler/frontend-types.lt) maps each verified
  module and declaration name to a scalar kind or generic family. Both
  emitters consume these canonical kinds for representation and layout.
  The [module visitor](lite://repo/lib/lite/compiler/modules.lt) also extracts
  host types from in-progress type-library modules to resolve cycles.
- **Bodyless conformances.** There are 39 marked `impl` declarations in
  `type/`: 13 in ops, 4 each in array, list, map and string, 3 in bool,
  2 each in set, slice and soa, and 1 in simd. The frontend validates
  the interface and target, expands unions or grouping targets where
  applicable, and binds methods to `$hostimpl:` keys. The expression
  lowerer emits the operation for the target kind. The marker belongs
  to the conformance. It does not mark the implementing type.
- **Soft function overrides.** The ABI table recognizes 61 qualified
  names with ordinary Lite definitions. It verifies the same signature
  facts as hard bindings and records a `SoftBuiltin` item for a match.
  Both emitters consult project, module, and function mode rules before
  replacing the body. The frontend can skip an overridden body on the
  selective TS path. The compile-time evaluator can interpret ordinary
  function bodies and also has direct host operation paths.

The 61 soft entries are:

- `core/crypto` — sha256Bytes, sha512Bytes, sha256Text, sha512Text,
  sha256File, hmacSha256Bytes, isValidBase64, isValidHex, base64Encode,
  hexEncode, base64Decode, hexDecode.
- `core/file` — readBytes, readText, writeBytes, appendBytes, writeText,
  appendText.
- `core/io` — Reader.fromText, Reader.readAll, Reader.readAllText,
  Reader.readLine, Writer.writeText, Writer.writeLine.
- `type/int` — SignedInt64.toText.
- `type/uint` — UnsignedInt32 and UnsignedInt64 each provide clz, ctz,
  popcnt, and bswap. UnsignedInt64 also provides mulWide, addWithCarry,
  and subWithBorrow.
- `type/list` — List.join, List.fillBytes, List.copyBytes, List.indexOfByte.
- `type/string` — String.skipSpaces, String.skipName, String.indexOf,
  String.startsWithAt, String.wordAt, String.toInt, String.trimStart,
  String.trimEnd, String.trim, String.toLowerAscii, String.endsWith,
  String.repeat, String.contains, String.isDigit, String.isAsciiLetter,
  String.isNameStart, String.isNameContinue, String.isWhitespace,
  String.utf8Encode, String.fromUtf8Strict, String.fromUtf8Lossy.

## Recognition outside the ABI table

- **Numeric operations without declarations.** The expression lowerer
  checks canonical integer and float kinds and recognizes method names
  directly in `isNumericHardBuiltin`. This covers bit operations,
  shifts and rotates, wrapping and saturating arithmetic, unchecked
  arithmetic and conversions, bit counts, byte swaps, widening multiply,
  floating-point fused multiply-add, and float bit conversions. The
  `targetNumericBuiltinCode` adapter in [frontend
  IR](lite://repo/lib/lite/compiler/frontend-ir.lt) chooses the [TS
  lowering](lite://repo/lib/lite/compiler/ts-literals.lt) or [C
  lowering](lite://repo/lib/lite/compiler/c-literals.lt). Phase 1.3 needs
  declaration sites for these operations before a marker can gate them.
- **Type and interface contracts.** The type resolver canonicalizes the
  ordinary `type/error.Error` record by name and module. The expression
  lowerer recognizes the operator, comparison, and index interfaces in
  `type/ops`, and uses `Ordering` for the host comparison result. It
  also has direct literal and collection fast paths. Reader, Writer,
  surface, and arena value shapes appear in host ABI signatures.
- **Compile-time calls.** The [evaluator](lite://repo/lib/lite/compiler/comptime-eval.lt)
  registers bodyless host functions with an intrinsic flag. It also
  recognizes host effects in `isEffectfulHostBuiltin`, maps scalar
  kinds back to owning modules in `builtinScalarOwnerInfo`, and uses
  module and operation names in `evalHostBuiltinCall`. Its module-call
  fast path can invoke file, I/O, process, time, and diagnostic handlers
  before ordinary function lookup. Its scalar member fallback can
  invoke a handler when declaration lookup yields no candidate. Audit
  both paths when enforcing the marker.
- **Syntax and access exceptions.** The frontend recognizes a verified
  module and name for generic container headers and certain Slice
  return declarations. The module visitor and [package
  lookup](lite://repo/lib/lite/compiler/package-lookup.lt) also use host
  provenance in scope and preload decisions. These affect which
  declarations enter or survive checking. Preserve their behavior
  until the corresponding import and borrow changes are verified.

## Measured TS and C11 behavior

The representative program imported `Int`, `String`, and
`core/io.outputLine` explicitly, then called `s.trim()` and `x.toText()`
before writing their results for `s = "  lite  "` and `x = 42`.
Both targets printed `lite 42` in builtin and pure modes. The emitted
TS builtin bodies call `lite$textTrim` and `String`. The emitted C11
builtin bodies also use the trim and integer formatting helpers. Pure
mode emits the corresponding Lite bodies on each target.

| Input | Source files (TS/C11) | Import edges (TS/C11) | Public check elapsed |
| --- | ---: | ---: | ---: |
| `tools/src/checker.lts` with the repository empty preload | 30 / 30 | 190 / 190 | 2.27 s |
| Representative project with local empty preload | 14 / 14 | 56 / 56 | 1.58 s |
| Representative project with distribution fallback | 22 / 22 | 97 / 97 | 1.70 s |

Counts come from the selected generated drivers' `--trace-json` output
and include each distinct source path once. The local-empty probe traces
its own preload and the bundled workspace root preload. In the fallback
probe both drivers trace `lib/$preload.lt` for the probe entrypoint and
the repository's empty root preload for some library modules. The Phase 2
provenance audit can use these edges to check bundled library scope.

Times are medians of five elapsed `./bin/lite check` invocations for the
representative project and one invocation for the tooling entrypoint
on the same machine. The public command includes TS emission and strict
TypeScript checking. Runtime probes separately compiled the emitted C
with `cc -std=c11 -Wall -Wextra -Werror` and checked the TS artifacts with
`tsc --strict --noEmit --target ES2022`.

Given an explicit `Int` import on line 1, both selected compilers reject
the following user declarations with exit status 2:

- `pub f := fn(): Int #host;` and `pub f := fn(): Int #host { 1 };`
  report `#host declarations are only allowed in core/type/external/gfx
  host modules` at line 2, column 20.
- `pub f := fn(): Int;` reports that bodyless functions require
  `#host;` at line 2, column 19.

Stage 1.2 changes the marked body case. The bodyless diagnostics remain
baseline coverage for the existing external binding boundary.

## Stage 2.2 preload provenance audit

The TS and C11 compilers at `4aa74dc4` compiled the same external project
with source under both `lib/core/` and `lib/type/`. Without a project
preload, both user modules received the distribution fallback and the
program printed `[42]`. A local preload that explicitly exported
`Int` and `String` produced the same output. An empty local preload
overrode the fallback and both targets rejected the omitted `Int`
import in the user module. The traces contained no preload self-edge.
The [preload suite](lite://repo/compiler/tests/modules/preload.test.lts)
covers these lookup rules on both targets.

The compiler's dependency trace lists imported source files without the
entrypoint. Temporary instrumentation counted first checks and selective
core rechecks and timed graph loading and checking before emission.
Times are medians of three local compilations and exclude process startup.

- The fallback project traced 25 dependency files and 101 edges. Both
  targets checked 26 modules once. TS took 348 ms with no core rechecks.
  C11 took 140 ms with two core rechecks.
- The empty-preload tooling entrypoint `tools/src/check.lts` traced 32
  dependency files and 204 edges. Both targets checked 33 modules once.
  TS took 1,088 ms with one core recheck. C11 took 559 ms with 13 core
  rechecks.
- The same external project with its explicit two-type preload traced
  17 dependency files and 62 edges on both targets.

Verified distribution host modules still bypass automatic preload and
context injection in the [module loader](lite://repo/lib/lite/compiler/modules.lt).
The [preload finder](lite://repo/lib/lite/compiler/package-lookup.lt) also
suppresses the distribution fallback for sources beneath the bundled
`lib/` when there is no enclosing package preload. Ordinary user modules
with similarly named directories use the regular search. Replacing the
host-identity bypass requires preserving the bundled library's explicit
import environment and handling cycles when the fallback itself loads
library modules. This audit leaves those loader changes open.

The lexical default helpers are
[`defaultIntKind` and `defaultFloatKind`](lite://repo/lib/lite/compiler/frontend-types.lt).
Each consults the visible aliases and otherwise uses the builtin literal
kind. Expression checking and compile-time evaluation each have two call
sites. In [the integer module](lite://repo/lib/type/int.lt), `Int` aliases
`SignedInt`, which aliases `SignedInt64`. `Int64` independently aliases
`SignedInt64`. In [the float module](lite://repo/lib/type/float.lt),
`Float` aliases `Float64`. Moving default selection away from lexical
aliases remains part of Phase 5.

## Phase 4 type-member baseline

The TS and C11 compilers at `0d91f0de` passed the
[type-operation](lite://repo/compiler/tests/codegen/type-operations.test.lts),
[generic type-operation](lite://repo/compiler/tests/codegen/type-operations-generics.test.lts),
[core type-operation](lite://repo/compiler/tests/codegen/core-type-operations.test.lts),
[owner-dependent property](lite://repo/compiler/tests/codegen/phase21-owner-comptime-props.test.lts),
and [associated-type](lite://repo/compiler/tests/codegen/phase18-hardening.test.lts)
suites.

One additional probe defined a `Read` conformance with `Item := Int`.
A bounded generic function returned `T.Item` and its result was assigned
to `Owner.Item`. Both targets emitted a program that printed `42`.
Directly declaring `Owner.Item := alias Int` or
`Owner.Item := record { value: Int; }` and using that type failed at
the member reference with `type Owner has no associated type Item`.
A namespace-qualified `owner.Owner.Item` produced the same diagnostic
when the imported record had no such member. A generic operation on
`Box<T, N>` using `Self<T, N>` in its receiver failed with the historical
receiver-generic diagnostic, even though its owner pattern already
declared both binders.

A lexical scan for a first parameter repeating the attached owner
found no matches in `lib/`, `tools/`, `samples/`, or `language/`.
The maintained [type-operation fixtures](lite://repo/compiler/tests/codegen/type-operations.test.lts)
contain five matches. They cover `P.createFrom` and `Box<T>.createFrom`
as type-qualified functions and `P.$getIndex` as a rejected hook
signature. The receiver-classification change must preserve the
type-qualified calls and recheck the hook diagnostic. The scan covers
direct owner spellings and leaves equivalent transparent aliases for
semantic testing.

### Stage 3 library spelling audit

An audit across `lib/`, `tools/src/`, `samples/`, `site/`, and `language/`
confirmed that `lib/type/string.lt` (`String.toText`), `lib/type/list.lt`
(`List<T>.map`, `List<T>.filter`), `lib/type/array.lt` (`Array<T, N>.map`),
and `lib/math/matrix.lt` (`Mat<T, R, K>.mul`, `Mat<T, R, C>.transpose`) were
the remaining attached definitions repeating their owning type spelling.
`String.toText` now returns `Self`; `List<T>.filter` uses `Self` locally;
and `List<T>.map`, `Array<T, N>.map`, `Mat<T, R, K>.mul`, and
`Mat<T, R, C>.transpose` now use `Self<...>` in their signatures (and
local container annotations where applicable). Static constructors like
`Mat<T, R, C> { rows = out }` inside `Mat.mul` and `Mat.transpose` retain
explicit record construction spellings until Stage 6 extends `Self<...>`
construction; `error: String` fields on `String` fallible results and
cross-family conversions (`Array<T, N>.toList` returning `List<T>`) keep
explicit names because they denote different types. TS and C11 match in
default and pure mode across the generic type-operation, core
type-operation, and matrix suites.
