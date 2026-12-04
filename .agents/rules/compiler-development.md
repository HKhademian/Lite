# Compiler development guidelines

Owner direction, **2026-11-02**: develop and support LiteLang in Lite. Language
features, syntax support, semantic checks, bug fixes, edge cases and target
lowering belong in the Lite compiler source. Every change needs multiple
focused test cases and coverage of combined feature usage.

This is the ongoing development policy. The [compiler overview](../../docs/compiler/README.md)
and [compiler gaps](../../docs/compiler/gaps.md) track the active self-hosted TS and C11
compiler architecture and remaining post-Phase-18 items.
The [language evolution guide](../../docs/evolving-language.md) defines the
verified feature and breaking-source migration sequence.
This policy does not itself select new language syntax or mark pending support
complete.

## Atomic commits for all project changes

Follow the project-wide [atomic commit rules](atomic-commits.md) for all work.
Keep feature support and subsequent compiler-source adoption separately
reviewable, with a working bootstrap at each step.

## Lite source and generated igniters

Maintain the compiler implementation in `compiler/src/` and shared Lite support
in `lib/core/`. Generate the readable TypeScript igniter/bootstrap from those
sources, with C as the later native bootstrap target. Do not hand-edit generated
seeds or flattened emitter bundles to implement language behavior. TypeScript
host adapters, test harnesses and platform glue may remain TypeScript under the
[source-file policy](../../docs/tooling-source-policy.md); they must not become a parallel
language implementation.

The generated TS and C11 compilers both rebuild the full compiler source graph
(3-generation fixed point verified on both targets). Public compile/check,
default tests, and `lite verify` enforce **mandatory dual-target parity**:
every new language feature, stdlib builtin, verification case, sample, and
showcase MUST support **both** the TypeScript (`ts`) and C11 (`c`) emitters and
pass both targets (under strict `tsc` and `cc -std=c11 -Wall -Wextra -Werror`)
in `./bin/lite verify` and `./bin/lite test`. Do not land TS-only feature
implementations or leave C11 parity deferred. New compiler work belongs in
Lite, with TypeScript limited to host, test and platform adapters.

Distinguish the language the compiler **accepts** from the language used to
**write** it. A feature can be implemented in Lite using already supported
constructs before the compiler source itself uses that feature.

## Define the contract and coverage first

For every feature, syntax change, bug fix or semantic change:

1. Identify the owning specification, selected decision or bounded investigation.
   State the behavior being added or corrected and the targets affected. For a
   specification-only change, include concrete source/input/expected-result
   cases even while executable support is pending; do not count them as passes.
2. List the aspects to verify and link each to named cases. Separate accepted
   forms, rejected forms, runtime behavior, diagnostics and feature interactions.
   Mark unresolved behavior explicitly rather than inheriting a host default.
3. Add multiple focused cases. For a bug, retain the smallest reproducer and
   add nearby boundaries and variants that could fail for the same reason.
   Establish the pre-fix failure when practical.
4. Implement the behavior in Lite, then run the same contract against each
   supported generated target. Record an unsupported target as a gap and verify
   its explicit rejection where applicable.
5. Update the owning docs and affected consumers, record verification evidence,
   and keep the implementation, tests and documentation in one atomic change.

One demonstration program or one successful input is insufficient. Case count
alone is not coverage: use distinct cases for distinct rules and failure modes.

## Focused test cases

Choose the relevant dimensions for the topic and record why any material
dimension is inapplicable:

- Valid syntax variants, precedence, associativity, grouping, nesting and
  relevant whitespace/separator forms; incomplete or malformed counterparts.
- Type inference and explicit annotations, compatible and incompatible types,
  name lookup, scope, shadowing, initialization and mutation permissions.
- Ordinary values and boundaries: zero, signs, empty/single/multiple elements,
  numeric limits, Unicode and end-of-input where relevant.
- Multiple input/output scenarios for input-sensitive behavior, including
  arguments, empty input, malformed input and boundary inputs where applicable.
  Use separate source fixtures when changing input cannot exercise the rule.
- Constant and runtime expressions, evaluation order, side effects,
  short-circuiting, untaken branches and unreachable paths where relevant.
- Rejections and runtime faults, including source positions, diagnostic text,
  exit status and output produced before a fault. Rejected source must not
  produce a partial executable artifact or execute program effects.

Expectations come from the intended contract, not merely from whatever the
current implementation prints. Review generated expectation changes against
that contract; a reference interpreter can contain the same bug or lack the
new feature. Keep valid and invalid cases independently observable so an early
failure cannot hide the remaining assertions.

## Combined feature coverage

Alongside isolated cases, add multiple combinations with existing features.
Choose combinations that share compiler machinery or have semantic boundaries:
for example, a value flowing through an alias, local binding, function argument
and return; nested loops and conditionals; or indexing inside a call whose
arguments have visible effects.

Cover both valid combinations and invalid or failing combinations. Include
ordering, scope, mutation and fault interactions when relevant. Grow these
combinations as features are added; use an aspect-to-case list to keep the
matrix reviewable rather than requiring every possible combination. Existing
examples and samples provide additional integration evidence, but do not replace
the focused feature tests. A self-build likewise proves only the paths exercised
by the compiler source.

## Where tests and evidence belong

Use the existing harnesses and schemas:

- [Feature verifications](../../language/verifications/README.md) carry semantic contracts,
  feature IDs and named input/output scenarios. Extend `cases` for multiple
  inputs to the same source, and add focused sources for different forms.
- [Compiler fixtures](../../igniter/tests/README.md) cover admitted programs and
  compile-time rejections with exact expected streams/status.
- `compiler/tests/lexer/`, `parser/` and `checker/` hold focused phase fixtures.
  Targeted harness tests can cover CLI options, raw bytes, artifact structure or
  other behavior the manifest schemas cannot represent.
- Generated-target execution and shared corpus comparisons check behavior
  across supported backends; host tests check source/seed integrity and rebuilds.

Register or wire language coverage into the maintained runner so the generated
compiler actually runs it. Verification executes generated TS. Historical
targets metadata does not establish a C pass or permit fallback. A test present on disk, a coverage
registry entry or a skipped backend is not evidence of generated support.

During implementation run the focused cases and `./bin/lite test --fast`. Before
declaring an implementation complete, run `./bin/lite test --full` (the minimal
non-overlapping default completion gate: Node suites, all Lite unit tests,
`verify --coverage`, `verify --all`, and `docs --check` once each), plus any
affected editor grammar checks. When changing compiler source or seeds, also
run `./bin/lite bootstrap verify` and `./bin/lite corpus-parity`. Record commands,
case names, results, skips and target gaps; the
[bootstrap seed guide](../../bootstrap/README.md) describes the current
build and recorded-contract paths. Documentation-only edits need link and
consistency review rather than a compiler rebuild.

## Syntax investigations and feature flags

Syntax or semantic alternatives may be investigated with explicitly flagged
support in the **Lite compiler**, within the stated investigation scope. Keep
the candidate contract, alternatives and open questions in an
[investigation](../../research/investigations/README.md) or proposal. A bounded experiment
does not make its syntax part of the selected language; normal design acceptance
still follows the project's explicit-consent process.

Experimental support must be opt-in and off by default. Test the flag enabled
and disabled: enabled cases cover the candidate's valid forms, invalid forms,
input variations and feature combinations; disabled cases preserve the selected
language and reject experimental-only forms. Record affected targets and test
interacting flags if an experiment supports their combination. Isolate the
experimental path so revising or removing it does not change default behavior.

These are requirements for future experiments, not a claim that a feature-flag
CLI or configuration mechanism already exists. Define and review that mechanism
when an experiment needs it; do not document invented switches as usable commands.
Never require an experimental flag to build the normal compiler or regenerate
the accepted igniter.

## Accept support before using it in compiler source

Using an accepted new feature in the compiler source is encouraged when it
improves clarity or maintenance. It is optional, and follows support acceptance:

1. Accept the language contract and verify the implementation with focused,
   boundary, rejection and combined-feature cases on the intended bootstrap
   target. Resolve or explicitly scope remaining gaps; passing one self-build
   does not establish full feature support.
2. Using the previous accepted seed and previously supported source constructs,
   generate and verify an igniter that supports the feature. Preserve the exact
   source/builder identities and hashes and establish reproducible rebuilds and
   the applicable fixed point before selecting it.
3. Only then migrate compiler source to use the feature. Update the documented
   compiler-source subset L, manifests and minimum seed requirements as needed.
   Rebuild and rerun the gates from the selected seed in a clean checkout so the
   bootstrap does not require the very feature it is still trying to acquire.

Keep the support increment and source-adoption increment separately reviewable.
TS-first adoption need not wait for all C support, but it must preserve the
documented bootstrap routes and explicitly track C gaps. Native C seed adoption
requires its own compilation, execution, corpus and fixed-point evidence; a
TS-hosted C emitter is not that evidence.

## Complete consumers with each increment

Follow the [development workflow](../../docs/development-workflow.md). Define cases
with proposals and implement approved increments before accumulating more design.
When a language feature is implemented and promoted in the bootstrap seed, also
adopt it where idiomatic across repository consumers rather than leaving it
isolated in compiler tests:

- **Compiler & core sources:** adopt clear improvements in `compiler/src/` and
  `lib/core/` in a separate self-hosted source-adoption commit with its own
  seed promotion and fixed-point check.
- **Tools, site & editor support:** update repository tools, formatters,
  playground highlighters and TypeScript strippers (`tools/`, `site/`), public
  showcase pages (`site/groups.ts`), and `editors/vscode/` grammar/packaging
  when new syntax, types, operators, or standalone showcase examples become
  supported.
- **Examples, samples & documentation:** update runnable `language/examples/`,
  `language/samples/` (refreshing verification hashes without changing intended
  behavior), reference docs under `docs/`, `compiler/README.md`, and
  `language/examples/README.md`.

Proposed pending cases never count as passes; accepted-language migration
failures remain failures. Supporting tools may move to LiteLang when generated
support and shared case comparisons establish their requirements. Internal
kind/type centralization remains an investigation.
