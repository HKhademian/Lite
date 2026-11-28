# Lite compiler (Phases 1–18, dual-target TS + C11)

This directory contains the self-hosted Lite-written compiler (`compiler/src/`) and its TypeScript and native C11 bootstrap hosts. Both the TypeScript (`ts`) and standalone C11 (`c`, compiled with `-std=c11 -Wall -Wextra -Werror`) emitters are first-class, self-hosting targets backed by tracked generated bootstrap sources in [`bootstrap/`](lite://doc/compiler/bootstrap-readme) (`source=9f3dd522`, `ts=c040ebca`, `igniter=079c75ff`, `c=0acd8d04` at Phase 18).

Public `./bin/lite run` compiles to a temporary artifact and executes it through `entry.ts` (or a native binary when `--target c` is selected); `./bin/lite build` builds a native binary or standalone HTML5 app; `./bin/lite-compile-c` emits standalone C11; and `./bin/lite-compile-ts` emits TypeScript. Every language feature, stdlib builtin, verification case, sample, and showcase supports **both `ts` and `c`** and passes both targets in `./bin/lite verify` and `./bin/lite test`.

The handwritten T00 compiler and numbered generated compiler chain are retired (see [transition plan](lite://doc/compiler/transition-plan)). Across **Phases 1–18**, the shipped compiler now supports the full core language and native runtime stack across both TS and C11:

- **Tier-0 values & full numeric ladder:** Inline `[T; N]` (including bit-packed `Bool` and `Int1..4`/`UnsignedInt1..4`), `SignedInt1`..`SignedInt64`/`SignedInt` (`Int1`..`Int64`/`Int`), `UnsignedInt1`..`UnsignedInt64`/`UnsignedInt` (`Nibble`/`Byte`), `Float8`/`Float16`/`Float32`/`Float64`/`Float`, `distinct #host` host-declared built-in types (`lib/type/*`), wrapping arithmetic (`+%`, `-%`, `*%`), bitwise operators, 16-byte immutable SSO/external/jumbo `String`s, compact 16 B `List<T>` and 24 B `Map<K, V>`/`Set<T>`, `TextBuilder`, and deterministic ownership/ARC drop cleanup.
- **Borrowed slices & zero-overhead layout:** Non-escaping `Slice<T>` (over lists, byte-aligned & bit-packed arrays, and `String.bytes()`), disjoint `mut s.splitAt(mid)`, `.toList()`, `Option<T>` with niche packing (including float qNaN niches and `@no_niche`), `@packed`/`@align(N)`, `Simd<T, N>`/`SimdNative<T>`, `SoA<R>`, `Rc<T>`, `VmArena`, and `SlotPool`.
- **Interfaces, contexts & overloading:** Nominal `interface`/`impl` blocks, associated types, default method bodies, bounded generics, object-safe `dyn`/`mut dyn` dispatch, lexical `context(...)` with package-isolated `$context.lt`, and static specificity-ranked function/method overloading (`Index`/`Range` slice hooks).
- **Syntax, initialization, unions, fallibles & comptime:** Prefix `mut name: T`/`var mut name: T`, contextual `.static(...)`, `loop mut`, standalone `do { ... }` blocks, `if` pattern bindings, dependent record defaults, definite initialization with immutable `Bool` correlation and 1-byte C11 init/drop guards, normalized `A | B` unions, `T ! E`/`T!` fallibles with `!` and `else(err)`, portable `comptime { ... }` evaluation + Stage-1 `.lt` module evaluation, `{ ... }` structural inferred records, unified `:= alias`, parameter defaults with `?:` omission markers, and callable value variance.

The archived [T00/selected-compiler support inventory](lite://repo/compiler/reports/current-t00-t11-inventory.md) lists
measured missing forms, behavior/diagnostic differences, every maintained example
and sample, and source-file coverage. It includes exact-source boundary probes
and a reproducible audit script; it is an inventory, not a priority list or a new
language decision.

[`compiler-build.lt`](lite://repo/tools/src/internal/compiler-build.lt) checks the one seed's SHA-256 and reads only each manifest's
root source. The generated Lite import visitor discovers and opens dependencies;
its trace supplies source hashes and import edges for cache validation. Changed
graphs are compiled by the selected seed and strictly typechecked before
publication under `dist/compiler-cache/`. Corrupt seeds/caches and rejected
rebuilds fail explicitly; there is no silent fallback. `node
compiler/scripts/build.ts` selects or rebuilds both target compilers and prints
their provenance. The
[text-cache optimization](lite://repo/benchmark/reports/2026-11-02-text-cache.md) records
a 668 ms median self-compilation for its source snapshot on the recorded machine,
excluding strict checking. The [report-order refresh](lite://doc/compiler/parity#report-order-seed-refresh)
preserves nested report effects and records the current generated seeds.
Language implementation belongs in `src/` and `lib/core/`, not in the generated
seed or host glue.

The staged path from this prototype to runnable TS/C bootstrap compilers is the
[bootstrap and self-hosting plan](lite://doc/bootstrap-plan). It is an
implementation plan; it does not change the restricted compiler's current
contract or select new language syntax. For the shipped migration of built-in dot access (`List`, `Array`, `Map`, `Set`, `String`, `Int`) and single-element indexing (`$getIndex`/`$setIndex`) to hard/soft/pure declarations in `lib/core/*.lts`, see
[type-operations and builtin dot-access migration](lite://doc/compiler/type-operations-migration-plan).
For the compiler data-structure, C11 string runtime, and v2 tokenized/typed-IR
pipeline roadmap, see
[compiler architecture and performance roadmap](lite://repo/compiler/architecture-roadmap.md).

## Bootstrap source subset

Follow the [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md)
for all feature support, syntax changes, bug fixes and edge cases: implement in
Lite, add multiple focused and combined-feature cases, and verify generated
targets. New features may be used in compiler source after their contracts and
generated-igniter support have been accepted and checked. Flagged investigations
remain opt-in experiments, separate from accepted support.

> [!NOTE]
> The entries below this point are preserved **historical November 2026 milestones** from the early T00-retirement and pre-Phase-1 TS/C parity campaign; see the introduction above and [implementation status](lite://doc/implementation-status) for current Phases 1–18 support.

These historical Lite compiler notes also track earlier bootstrap subset gates:
When editing compiler sources under `compiler/src/` directly, follow the [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and always run `./bin/lite bootstrap verify` to confirm TS and C11 3-generation fixed-point parity.

Compiler sources under `src/` and `lib/core/` use Lite namespace imports. Each
manifest names one root; active build, CLI, self-host, release and verification
routes do not flatten source or depend on an ordered file list. The loader's
flattening support remains for isolated legacy phase fixtures. Current module
status and the manifest schema are recorded in:

- [`manifests/README.md`](lite://doc/compiler/manifests-readme) — source-root manifest contract.
- [`baseline.md`](lite://doc/compiler/baseline) — P0 counts, source hashes, reference artifacts
  and test evidence.
- [`parity.md`](lite://doc/compiler/parity) — stage-0 versus generated-compiler burndown; the
  current TS/C parity target and difference log.
- [`tests/references/generated/current-artifacts.json`](lite://repo/compiler/tests/references/generated/current-artifacts.json) —
  current emitted-artifact hashes for all 69 program cases; the P0 hashes remain
  in `tests/references/generated/baseline-artifacts.json`.

`lite-compile-ts` selects the generated TS compiler via [`compiler-build.lt`](lite://repo/tools/src/internal/compiler-build.lt) and invokes it directly; Lite reads imported source units via `core/file` in [`src/host-fs.lts`](lite://repo/lib/lite/compiler/host-fs.lt). The handwritten interpreter, source bridge, and bundle CLI are retired. P2 adds the provisional
L0 helpers under [`../lib/core/`](lite://repo/lib/README.md): checked Int, text, source
positions, diagnostics, formatting and list search. P3 adds the Lite lexer and
P4 the parser under `src/`; `runtime/ts/` contains the P6 runtime support.

The self-host ladder compiles the TS source root through three strictly checked
generated compilers and records whether their bytes reach a fixed point:

```sh
node compiler/scripts/self-host.ts --out /tmp/lite-ladder
```

Stage 0 is feature-frozen during bootstrap (B8/B11). Do not add igniter-only
features to make compiler work easier; new capability belongs in L/S and the
compiler slice first. The remaining stage-0 versus generated gap is tracked in
[`parity.md`](lite://doc/compiler/parity).

## Historical implementation checkpoints

The entries in this section retain their original coverage counts and limitations.
Use the introduction, [bootstrap guide](lite://doc/compiler/bootstrap-readme) and
[transition](lite://doc/compiler/transition-plan) for current commands and support. In particular,
old run/check and native-first statements below do not describe the current CLI.

Comparison chains now retain middle operands once and skip later operands on both
generated targets over their admitted scalar types. All 260 full tests pass with
zero skips (49.4 s); inventory is 79/164 matching cases, 85 remaining. The new
canonical chain feature executes on all three targets. See the [chain ledger](lite://doc/compiler/parity#comparison-chain-lowering)
for fixed-point, sanitizer and paired speed evidence. Broader types, Never-valued
exit typing, native C and run/check migration remain pending.


Empty and comment-only scripts now compile silently on generated TS/C, with
malformed comments still rejected before effects. The corpus is 63 programs and
30 rejections; existing 61 artifact pairs are unchanged. The parser skips alias
scanning and remaining state allocation for empty scripts. See the [empty-script
ledger](lite://doc/compiler/parity#empty-script-support) for generated bootstrap and paired timing evidence.


Simple statement separators now follow EOF, closing scopes and directly closed
block initializers on generated targets. Adjacent output calls still require a
separator and reject before effects. The corpus is 64 programs/29 rejections;
all 63 older artifact pairs stay identical. See the [statement-boundary ledger](lite://doc/compiler/parity#statement-boundaries)
for coverage, generated bootstrap and paired timing evidence.


Adjacent admitted String literals now join across whitespace/comments on generated
TS/C and both standalone parser drivers, with malformed later tokens still
rejected before effects. Corpus: 65 programs/28 rejections; all 64 earlier
artifact pairs stay identical. See the [adjacent-literal ledger](lite://doc/compiler/parity#adjacent-string-literals)
for focused coverage, generated bootstrap and paired timing evidence.


Nonempty calls now admit one trailing comma on generated targets while empty
comma-only lists, doubled commas and arity/type errors still reject before effects.
Corpus: 66 programs/27 rejections; all 65 earlier artifact pairs stay identical.
See the [trailing-comma ledger](lite://doc/compiler/parity#trailing-call-commas) for generated bootstrap,
focused combinations and paired timing evidence.


Generated TS/C now support statement scopes and preserve outer values while
shadowed initializers run. The canonical scope feature executes on all three
targets, yielding 100 verifier executions. All 66 earlier program artifact pairs
remain identical. See the [scope ledger](lite://doc/compiler/parity#statement-scopes) for focused combinations,
generated fixed-point evidence, native sanitizer cases and paired timing data.


Generated function completion now joins all conditional arms and validates dead
source while omitting proved unreachable instructions. Strict target checks stay
enabled. See the [completion assessment and evidence](lite://doc/compiler/parity#function-completion).

## Layout

| Path | Role |
|---|---|
| [`baseline.md`](lite://doc/compiler/baseline) | P0 baseline counts, source hashes, reference artifacts and test evidence |
| [`parity.md`](lite://doc/compiler/parity) | Stage-0 versus generated-compiler burndown and difference log |
| [`manifests/`](lite://doc/compiler/manifests-readme) | Manifest schema, line-map contract and current TS/C manifests; P1 loader and driver implemented |
| [`src/numeric-literals.lts`](lite://repo/lib/lite/compiler/numeric-literals.lt) | Shared Int/Float token scanning and finite Float literal checks |
| [`src/frontend.lts`](lite://repo/lib/lite/compiler/frontend.lt) | Shared parser, checked Int evaluation, String/Int locals, report statement stream |
| [`src/ts-literals.lts`](lite://repo/lib/lite/compiler/ts-literals.lt) | TypeScript literal encoding |
| [`src/emit-ts.lts`](lite://repo/lib/lite/compiler/emit-ts.lt) | TypeScript report formatting and program emission |
| [`src/driver-ts.lts`](lite://repo/lib/lite/compiler/driver-ts.lt) | TypeScript driver entry |
| [`src/c-literals.lts`](lite://repo/lib/lite/compiler/c-literals.lt) | C literal encoding |
| [`src/emit-c.lts`](lite://repo/lib/lite/compiler/emit-c.lt) | C `printf` report formatting and program emission |
| [`src/driver-c.lts`](lite://repo/lib/lite/compiler/driver-c.lt) | C driver entry |
| [`src/lexer.lts`](lite://repo/lib/lite/compiler/lexer.lt) | P3 Lite-written lexer |
| [`src/parser.lts`](lite://repo/lib/lite/compiler/parser.lt) | P4 parser: types, declarations, expressions, statements and functions |
| [`src/check.lts`](lite://repo/lib/lite/compiler/check.lt) | P5 checker: symbols, scopes, types, arity, conditions and mutation grants |
| [`tests/lexer/`](lite://repo/compiler/tests/lexer) | Focused lexer fixtures, dump driver and expected tokens |
| [`tests/parser/`](lite://repo/compiler/tests/parser) | Focused parser fixtures, dump drivers and expected nodes |
| [`tests/checker/`](lite://repo/compiler/tests/checker) | Checker fixtures, dump driver and expected symbols |
| [`src/emit-ts.lts`](lite://repo/lib/lite/compiler/emit-ts.lt) | Self-contained TS emitter and inline Int64/text/list/host runtime helpers |
| [`tests/references/generated/report-42.ts`](lite://repo/compiler/tests/references/generated/report-42.ts) | Checked-in TS reference for `outputLine(42);` |
| [`tests/references/generated/report-42.c`](lite://repo/compiler/tests/references/generated/report-42.c) | Checked-in C reference for `outputLine(42);` |
| [`tests/references/generated/run-report.ts`](lite://repo/compiler/tests/references/generated/run-report.ts) | Visible Node adapter for the TS reference |
| [`tests/references/generated/baseline-artifacts.json`](lite://repo/compiler/tests/references/generated/baseline-artifacts.json) | P0 emitted-artifact hashes for the 50 program cases |
| [`scripts/run-ts-artifact.ts`](lite://repo/compiler/scripts/run-ts-artifact.ts) | Strict-typechecks and runs one emitted TS artifact with fixed stdin and no harness timeout |
| [`scripts/self-host.ts`](lite://repo/compiler/scripts/self-host.ts) | Builds three strictly checked generated TS generations |
| [`scripts/corpus-parity.ts`](lite://repo/compiler/scripts/corpus-parity.ts) | Checks compiler bytes, rejections and TS execution against recorded contracts |

Backend source is split by role and connected with Lite namespace aliases.

## Documentation style

Every type alias and function in this directory carries a `/** ... */` doc
comment describing its contract, checked-value meaning, and failure behavior
(especially diagnostics/status 2). Comments explain intent and invariants; the
executable contract remains the verification cases under
[`../igniter/tests/compiler/`](lite://repo/igniter/tests/compiler).

## Source graph

Each manifest selects one root. The Lite compiler follows namespace imports
such as `frontend := import "frontend.lts";`; each source unit remains separate
through parsing and checking. Both target roots share the frontend while their
drivers select the TS or C emitter. Only the host's `readSource` callback opens
files and reports canonical identities to the build cache.

Compiler and phase-test source is compiled through Lite's import graph. The
TypeScript host only validates manifest metadata and supplies source reads;
there is no source concatenation path.

## Run the compiler

```sh
./bin/lite-compile program.lts > /tmp/program.ts
node compiler/entry.ts /tmp/program.ts
./bin/lite check program.lts
```

Equivalent forms:

```sh
./bin/lite compile --target ts program.lts
./bin/lite-compile ts program.lts
```

The component/package is `lite-compiler`. `./bin/lite-compile` routes to
`./bin/lite-compile-ts` by default or to `./bin/lite-compile-c` (`--target c`); `./bin/lite compile` uses the same router. Both TS and C11 are active self-hosting production targets across Phases 1–18.

Generated TS/C also lower the existing right-associative, Float-default `**`
semantics with explicit negative-base grouping and zero and negative exponents. C power
uses the math library; link emitted C with `-lm` where required. See the
[power ledger](lite://doc/compiler/parity#power-checkpoint) for current validation and limits.

The compiler source is still restricted, but the accepted surface now includes
Int/Float/String/Bool expressions, immutable and mutable locals (`:=`, `var`,
assignment), `outputLine(...)`, action `if`/`else if`/`else`, Boolean or unconditional `loop`,
transparent top-level type aliases (`Name := alias Type;`), top-level
functions with Int/Float/String/Bool/Unit, flat named-tuple or `List<T>` parameters and
results, positional calls, recursion/`self` and `return`. Aliases resolve to
Int/Float/String/Bool/Unit, a flat named tuple, `List<T>`, or another alias and may
appear in local, parameter and result annotations. Flat named tuples use
`(label: Type, ...)` types, `(label = value, ...)` construction and `.label`
reads with Int/Float/String/Bool components. `List<T>` accepts scalar or flat
named-tuple elements, `[value, ...]` construction, contextual `[]`, and checked
`values[index]` reads with an Int index. `loop sequence as item { ... }`
traverses a List value once, binding a read-only item local of the element kind
that is scoped to the loop body and may shadow an outer name; tuple elements
support `.label` reads. Total value
`if condition { expression } else if condition { expression } else { expression }`
expressions are accepted in initializers, assignments, arguments, returns and
function-tail positions; every branch must produce one expression of the same
kind and a final `else` is required. Unnamed tuples, nested tuples, nested lists,
destructuring, spread, list equality and arrays remain rejected. Valid constant expressions retain compile-time folding. Arithmetic panics,
including constant ones, execute only when reached; invalid literals/types
still reject before effects. Other runtime
expressions lower to target control flow and a runtime report accumulator for TS
or direct `printf` calls for C. Dynamic `/ % :/ :%` and dynamic String
concatenation lower to checked helpers; TS emits ordinary left-to-right `+`
concatenation, while C calls a byte-copying helper whose per-concatenation
allocations are intentionally leaked by this bootstrap slice. Bare `break` and
`continue` inside Boolean and unconditional loops lower directly to target loop
exits with nearest-loop semantics; list-traversal loops emit the same TS exits
while the C path still rejects traversal. Payloads, labels and use outside a
loop are rejected. Dynamic Int64 addition, subtraction, multiplication and
negation now check overflow in both targets and preserve exact positioned
ArithmeticPanic diagnostics, prior output and status. Portable C11 guards reject
overflow before evaluating signed arithmetic; operand temporaries preserve
left-to-right nested faults. Constant folding and division-family behavior are
unchanged by that [refresh](lite://doc/compiler/parity#checked-int64-arithmetic). The subsequent
[division-family slice](lite://doc/compiler/parity#positioned-integer-division-family) matches
positioned runtime faults and makes MIN%-1 a valid zero result. C checks both
division overflow and zero before evaluating the operation; all integer helper
operands evaluate once from left to right. C multi-value output also evaluates
every argument before writing, so a later argument fault leaves no partial call.
Single-value calls retain their exact emitted C. Function syntax,
tuple values, list values and total value `if` expressions are
emitted as runnable TS; the C path rejects them with a clear status-2
diagnostic. List values lower to TS arrays and a checked `lite$listAt` helper;
list traversal lowers to a TS `for...of` loop and the C path rejects it clearly.
List copies are emitted on declaration, assignment, argument passing and return,
so list mutation cannot share state.
`match` and native C input remain outside this admitted surface. Current TS
self-rebuild and temporary input helpers are described above. Reserved
features outside the subset are rejected by name with status 2.

A shared equals-token check keeps parenthesized inequality and bare function
tails distinct from assignment and named tuple fields. The
[inequality ledger](lite://doc/compiler/parity#inequality-token-discrimination) records coverage
and unchanged existing artifacts; comparison chains remain separate work.

Diagnostics are source-positioned as `name:line:column: message` (or
`line:column: message` when no logical source name is supplied). Columns are
1-based source characters, computed from immutable offsets. Generated TS text/list
bounds faults now use shared location metadata and preserve prior output. The
T00 UTF-16 versus Lite code-point column difference for same-line supplementary
characters is separately tracked in [the gap list](lite://doc/compiler/gaps). Unsupported
reserved features name the feature, point to its documentation, and repeat the
accepted subset, for example:

```text
language/verifications/features/loop-metadata.lts:1:6: unsupported feature "loop": see docs/loops.md; the restricted compiler accepts Int/String/Bool expressions, locals, output/outputLine, if/else and loop only
```

The frontend still scans offsets directly; a separate reusable token stream is
future lexer work, not part of this checkpoint.

The current accepted surface is separate from the small language used to write
the compiler itself; see the [bootstrap plan](lite://doc/bootstrap-plan). Range faults, division by zero and mixed-type operations are
compile-time rejections. Generated TS uses BigInt; generated C uses
`int64_t`/`INT64_C` and `printf` with `PRId64`.

Verification cases and expected streams live in
[`../igniter/tests/compiler/`](lite://repo/igniter/tests/compiler); the schema is in
[`../igniter/tests/README.md`](lite://doc/compiler/igniter-tests). Run the suite with
`./bin/lite test --fast` or `./bin/lite test --full` from the repository root.
Recent generated-program groups batch strict TS module checking, then execute
each program in a fresh process with exact stream/status assertions. See the
[validation-harness ledger](lite://doc/compiler/parity#batched-ts-artifact-validation).

See [INV-061](lite://repo/research/investigations/INV-061-string-and-multi-value-reports.md) for
the current evidence and limits.

Sequential ordinary value declarations now create fresh bindings on generated
TS/C; initializers retain the previous value and later uses obey the new type
and mutation permissions. Corpus: 67 programs/26 rejections; all 66 older
artifact pairs remain identical. Inventory: 88/164 match, 76 remain, with no
regressions. See the [shadowing evidence](lite://doc/compiler/parity#sequential-value-bindings).

Generated expression items now evaluate silently, empty separators are accepted,
and trailing separators retain checked function results. Unit tails preserve
effects and reject incompatible results before artifact output. Inventory:
89/164 match, 75 remain; all 67 program artifact pairs stay unchanged. See the
[expression-item evidence](lite://doc/compiler/parity#ordinary-expression-items).
