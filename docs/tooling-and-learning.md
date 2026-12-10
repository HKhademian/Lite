# Tooling and learning

Status: **official formatter (`lite fmt`, `--check`), native C11 / Direct `.wasm` / Portable LiteVM compiler (`lib/lite/compiler/`), persistent language server (`lite lsp`), and verification suites implemented; historical early-FVP checkpoints retained below for provenance**.

## Temporary input and output helpers, selected 2026-11-02

Historical transition selection for early scripts (superseded by explicit `core/io`
module imports in Lite v2). These descriptive signatures do not introduce source-level
optional/variadic parameter syntax:

- `inputAll(prompt?) -> String`: remaining stdin as strict UTF-8 text, preserving line endings and whitespace; immediate EOF returns empty text.
- `inputLine(prompt?) -> String`: one line without its newline; CRLF loses its final CR. An empty supplied line is valid; immediate EOF faults.
- `inputInt(prompt?) -> Int`: one signed decimal token, checked to the signed 64-bit range.
- `inputFloat(prompt?) -> Float`: one finite decimal/exponent token, using the existing numeric-input grammar.
- `output(...values) -> Unit`: zero or more ordinary display values, separated by one space, with no added newline.
- `outputLine(...values) -> Unit`: the same display plus exactly one final newline, including when no values are supplied.

Each input takes zero arguments or one positional String prompt. Evaluate the
prompt once and write its exact stdout text, without padding or a newline,
before reading. Invalid input or EOF before a requested value faults once,
without retry or a default value. The four helpers share input lookahead, so a
line/all read retains the delimiter left by a numeric token read. The compiler
uses buffered byte reads and strict incremental UTF-8 decoding, preserving the
read at which a malformed sequence faults and its positioned InputFault.

Output has no special prompt parameter: a leading String is an ordinary value.
Evaluate arguments once in source order and display them using their static
value types. Zero or one argument adds no separating space. Scalars and Unit
keep their existing display; tuples retain source order and labels, including a
singleton comma. Arrays and lists display with square brackets and comma-space
separators, including tuple elements. Function values remain unprintable. This
is ordinary multiple-argument calling, not call spread or a formatting language.
Normal generated process adapters supply a streaming output callback, retaining
output before later faults; the zero-argument main() return-text adapter remains
compatible for existing callers.

The `report` builtin is removed, with no compatibility alias. All maintained
Lite calls are migrated to `outputLine`; ordinary lexical bindings may still
use any otherwise valid name. The source-level `reportError`, `inputWord` and
`inputArgs` helpers retain their existing separate contracts. The host IO
callback named `report` is internal plumbing, not a source builtin.

The self-hosted Lite v2 compiler (`C11`, Direct `.wasm`, and `LiteVM`) implements
this `core/io` display and input contract across scalar, tuple, array, list, and
`Formattable` types.

The [canonical I/O case](lite://repo/language/verifications/features/io/reporting/prompt-and-output-helpers.lts) runs through
the verification suite. Focused host tests cover EOF, numeric range/grammar,
prompt order, mixed reads, zero arguments, aggregate display, Unicode buffer
boundaries, exact real-CLI UTF-8 diagnostics and removal of the old builtin.

## Purpose

Students should spend their early effort understanding programs rather than choosing build tools or interpreting parser jargon.

## Small VS Code highlighter

Requested and implemented **2026-10-31**: a local declarative
[Lite extension](lite://repo/editors/vscode/README.md) recognizes .lt/.lts files and colors
existing lexical forms using the editor's theme. It includes nested/raw comments,
multiline strings, basic numbers, keywords/operators, type names and ordinary calls.
It has no extension runtime, formatter, runner or language server. Colorization is
approximate and does not validate code, choose open grammar rules, or approve
experimental builtins. See [INV-072 evidence](lite://repo/research/investigations/INV-072-vscode-highlighter.md).

## FVP direction

> **Historical archive (v1 retired):** The early bring-up checkpoints below record the 2026-10-30/31 FVP milestones. The active compiler is self-hosted Lite v2 (`lib/lite/compiler/`) targeting native C11, Direct `.wasm`, and Portable LiteVM.

## FVP interpreter

### Root run launcher

The root `./bin/lite` CLI router (originally introduced 2026-10-31 for early scripts) now dispatches to the self-hosted v2 CLI tools (`./bin/lite run`, `./bin/lite build`, `./bin/lite check`, `./bin/lite compile`, `./bin/lite fmt`, `./bin/lite test`, `./bin/lite verify`, `./bin/lite docs`, `./bin/lite doctor`).

### Interpreter direction

Historical 2026-10-30 milestone: the project began with a small bounded interpreter for the first viable product before graduating to self-hosted compilation. Native C11, Direct `.wasm`, and Portable LiteVM are now the shipped v2 execution targets.

### First executable checkpoint

Historical 2026-10-30/31 milestone: the first runnable slice verified arithmetic, bindings (`:=`, `var`, `=`), conditionals, loops, typed functions, strings, tuples, arrays, lists, and early prototype emitters before moving compiler development permanently into Lite (`lib/lite/compiler/`). Historical investigation notes are preserved under `research/investigations/`.

## Current CLI entry points (Lite v2)

Current CLI entry points are `./bin/lite check`, `./bin/lite lsp`, `./bin/lite compile`,
`./bin/lite run`, `./bin/lite build`, `./bin/lite fmt`, `./bin/lite verify`,
`./bin/lite test`, `./bin/lite docs`, `./bin/lite doctor`, and `./bin/lite help`;
compiler aliases are `./bin/lite-compile`, `./bin/lite-compile-c`,
`./bin/lite-compile-wasm`, and `./bin/lite-compile-lvm`. `./bin/lite run source.lts [-- argument ...]`
compiles and executes the script via native C11 by default (or `--target lvm` on
Portable LiteVM), forwards arguments, streams, and exit status, and cleans up
temporary artifacts. Check-only (`./bin/lite check`) parses, typechecks, and
lints directly in the self-hosted Lite v2 compiler without executing program
effects; `./bin/lite lsp` serves the persistent JSON-RPC language server.
Formatting (`./bin/lite fmt` and `./bin/lite fmt --check`) is implemented.
See [tool naming](lite://doc/versioning-and-naming#1-canonical-names).

Feature and artifact verification lives in `language/verifications/`. `./bin/lite verify`
selects changed cases; `--all` selects everything. Verification compiles and
executes programs across the shipped v2 backends against reviewed expected streams.
`--update`, `--coverage`, `--filter`, `--shard i/n`, `--no-cache`,
and `--quiet` remain available. See the [verification guide](lite://repo/language/verifications/README.md).

The self-hosted v2 compiler implementation lives in
[`lib/lite/compiler/`](lite://repo/lib/lite/compiler/root.lts), backed by tracked
bootstrap seeds (`bootstrap/compiler.c` and `bootstrap/compiler.wasm`). Access is
`./bin/lite-compile [--target c|wasm|lvm] file.lts` or `./bin/lite compile ...`.

## Refreshing artifacts after a language change

When a language feature lands, audit the existing examples and samples before
calling the increment complete:

- Search for workarounds the new feature replaces, such as manual encodings,
  type-annotation-only constructions, or extra helper code.
- Rewrite an artifact only when the new form is clearer and still teaches the
  same lesson.
- Do **not** rewrite an artifact whose purpose is to demonstrate the replaced
  construct. For example, the decisions example intentionally shows `if`/`else`,
  and the calculator intentionally shows a hand-written parser.
- Refresh manifest source hashes and expected streams with `--update`, then run
  the full verification and coverage gates.
- Keep feature contracts separate: examples and samples are verified consumers,
  not the feature contract.

Audit 2026-11-01: the current examples and samples were checked for workarounds
superseded by subjectless `match`, power, floor/compound operators and inferred
`mut`. No artifact needed rewriting; the affected examples either explicitly
demonstrate the old construct or use annotations that remain necessary for
empty/typed list construction.

## TypeScript igniter and early self-hosting

> **Historical record (v1 retired):** The early v1 bootstrap interpreter and
> legacy TypeScript codegen target described in this dated history have been
> retired. The self-hosted Lite v2 compiler lives in
> [`lib/lite/compiler/`](lite://repo/lib/lite/compiler/root.lts) and bootstraps
> directly through tracked C11 (`bootstrap/compiler.c`) and Direct `.wasm`
> (`bootstrap/compiler.wasm`) seeds; see [Compiler Overview](lite://doc/compiler/overview)
> and [Bootstrap Seeds](lite://doc/compiler/bootstrap-readme).

Historical direction **2026-10-30 / 2026-10-31**: the project originally used a
minimal disposable bootstrap path to bring up early Lite-written compiler
experiments before graduating to full native C11 and Direct WebAssembly
self-hosting. The [bootstrap version-control rule](lite://doc/versioning-and-naming#bootstrap-source-continuity)
continues to govern tagged compiler snapshots and reproducible fixed-point seed
verification.

## Explicit output and tracing

The user-approved [INV-067 increment](lite://repo/research/investigations/INV-067-fvp-script-arguments.md)
adds inputArgs(): List<String> and the invocation
./bin/lite run [--check] file.lts [-- argument ...]. Preserve ordered host argument
Strings after the separator, excluding runner metadata. The helper produces no
output/prompt, consumes no stdin and returns ordinary copied values. Strict
checking and 145 interpreter groups plus 9 editor groups pass. Compiler use of
source identity remains a separate application step; no file/process API is added.

The approved compiler-input [INV-004 increment](lite://repo/research/investigations/INV-004-fvp-whole-input.md)
adds inputAll() or inputAll(String prompt) for remaining stdin text through EOF,
with empty text at immediate EOF. The optional prompt follows inputInt: stdout,
no added newline, once before reading. Preserve lookahead, CR/LF and whitespace;
other helper EOF rules are unchanged. Strict checking and 138 interpreter groups
pass, plus 9 editor groups. This addresses source ingestion, not full compiler
syntax, files or processes.

Selected 2026-10-28: program output, value display, and execution tracing require
an explicit request. Evaluating an expression or completing a source file does
not automatically print its value. A final declaration or assignment does not
automatically display the initialized or assigned value either.

This applies to ordinary scripts, the tiny demonstrator, and playgrounds.
Observation can be requested through an explicit source operation or a
deliberately enabled inspection/tracing facility. Merely running in a playground
does not enable automatic display. Once explicitly enabled, a facility may report
the values or operations within its defined scope without a separate request for
every event. It must preserve the program's evaluation and execute it only as
specified, not evaluate expressions again merely to display them.

The user's tracing analogy motivates explicit activation; it does not select a
command name, flag, module, output API, formatting rule, or failure contract.
Compiler/runtime diagnostics and unused-value warnings retain their separate
policies. This selects observation intent, not a new checked effect system.

## Temporary FVP input and reporting

Selected **2026-10-30** for the tiny FVP: provide a minimal temporary/fake helper
surface named inputInt, inputFloat, inputLine, inputWord, outputLine(...), and
reportError(...). These are demonstrator scaffolding to try language features,
not a settled standard-library API or a requirement to implement modules first.
The names may be supplied directly by the demonstrator for now; their eventual
module ownership, public API, and migration remain later work. This does not
introduce implicit imports into the deferred .lt module design.

Reaffirmed **2026-10-30**: this FVP scaffolding is to be cleaned up later.
The temporary input/report helpers, exit surface, and any experimental teaching
flags/marks may be removed or replaced as real facilities take shape. Do not
treat their names, fake implementations, or provisional behavior as a permanent
public API or require compatibility shims solely to preserve the scaffolding.
Teaching inspection remains a proposal; this clarification does not implement it.

The intended roles are integer input, floating input, a line of text, a word of
text, explicit ordinary reporting, and explicit error reporting. The trailing
ellipsis in the user's suggestion leaves room for later helpers; it does not
select a complete I/O library. That earlier notation alone did not choose a
variadic callable contract or a formatting language. The later bounded
prompt/report selection below now supplies concrete helper behavior.

Illustrative FVP use, not a complete executable contract:

```text
first := inputInt();
second := inputInt();
outputLine(first + second);
```

Only the explicit calls request input/reporting. Ordinary bindings and file
completion remain silent; block results are unchanged. The temporary report
name replaces the earlier illustrative show name for FVP output. A separate
all/last-binding inspector is not required for this path.

Keep the remaining choices small and explicit before implementation: real
console input versus scripted/fixed test input; token/line consumption, numeric
parsing details; complete input/output signatures, supported
reported values, formatting/newlines and destinations. A successful reportError
call is now selected to report only, as specified below. The word fake selects temporary
scaffolding, not any particular mock-input values or transport. No stdout/stderr,
prompt, exception, or panic policy is selected by these names alone.
The [module reference](lite://module/core/io) documents the shipped `core/io` operations.

### Optional integer-input prompt and multiple report values

Explicitly requested and clarified **2026-10-31** before the pending named-tuple
increment: inputInt accepts zero arguments or one String prompt. When supplied,
evaluate it once, write its exact text to stdout without an added newline, then
read the integer. Invalid input or EOF still faults with no retry or repeated
prompt. This is an explicit output request, including when stdin is redirected.

report accepts one or more ordinary scalar/Unit values and flat fixed tuples.
Evaluate each once in written order before writing the report; join displayed
values with one space and append one newline. A first String is an ordinary
value, so an optional label needs no special recognition. No template
placeholders or formatting language are selected. Single-value reporting
retains its previous behavior.

Selected 2026-11-01: a tuple argument is displayed source-like from its static
type. A one-component tuple keeps its comma, `(1,)`; longer tuples separate
components with a comma and one space, `(1, 2)`. A named component is written
`label=value`, as in `(1, left=2, right=3, 4)`; an unnamed component has no
label. Unit remains `Unit`, so `()` in value position still displays as `Unit`.
No quoting, sorting, padding or nested formatting is introduced by this rule.

The user explicitly chooses ordinary multiple arguments only: ...values in the
request describes the helper's argument count, not source-level tuple call spread.
outputLine() and call spread stay unsupported. Arrays, lists and callables remain
unreportable, and reportError keeps its single ordinary-value contract. This is
temporary FVP scaffolding, not a general variadic function implementation or a
permanent standard-library API.

The [007 example](lite://play/example/prompts-and-report) runs through ./bin/lite run.
Strict checking and all 170 interpreter test groups pass, including effect order,
prompt/output failure, invalid input, pre-effect rejection and real CLI output.
See [INV-004 evidence](lite://repo/research/investigations/INV-004-fvp-prompt-and-report-values.md).

### Temporary input failures

Selected **2026-10-30**: invalid input or EOF before a requested value is
available raises an input fault. If unhandled, report a clear diagnostic and
finish the run with nonzero status. Do not silently return 0/empty text or
automatically retry. An intentionally supplied empty line is a valid empty
string for inputLine(); EOF without a line is a failed read.

The policy applies to the temporary inputInt, inputFloat, inputLine, and inputWord
helpers. Their exact numeric grammar/ranges, whitespace/token/line consumption,
concrete fault category/transport, recovery support, and diagnostic/status code
remain open. Preserve selected recovery/cleanup semantics for any supported
features; no host exception, raw abort, or cleanup bypass is selected here. This
is disposable FVP scaffolding, not a permanent standard-library I/O contract.

## FVP completion and explicit exit

Selected **2026-10-30**:

- A successful reportError(...) call only reports its supplied values. It does
  not request termination or mark the run failed; execution may continue.
  Failures while performing the report retain their separate open I/O contract.
- Normal FVP completion maps to host success status 0. A rejected program or
  unhandled fatal execution failure maps to nonzero; exact failure codes and
  the complete unhandled-fault policy remain open. This host mapping is distinct
  from the script block's Unit result.
- exit(errCode?) is the explicit operation to end the current program run with
  an optional code. exit() and exit(1) illustrate omission and supplying a code;
  the question mark describes optionality, not a new call-site token. This is
  program termination, not a return from the nearest block/function. Ordinary
  continuation after a successfully reached termination does not execute.

For example, assuming successful reporting:

```text
reportError("Cannot continue");
exit(1);
outputLine("Not reached");
```

The default code for exit(), code type/range and host conversion, cleanup/finally
and unwinding, buffering/flush behavior, argument-evaluation failures, embedded
host behavior, and interception by recovery remain open. The exit selection
does not choose hard-abort semantics or silently bypass selected cleanup rules.
Neither exit(0) as a default nor any special syntax/ABI is implied by omission.
Owner of the investigation: [INV-005](lite://repo/research/investigations/INV-005-fvp-completion-and-reporting.md#report-only-and-explicit-exit-selection-2026-10-30).

## Optional teaching inspection

**Proposal, 2026-10-30:** the user suggests an explicitly enabled run flag that
reveals identifier bindings' final values, and marked inspection points in a
debugger style so students can examine their programs. These complement explicit
report/reportError calls; they do not change the file's result or enable an
automatic dump during ordinary execution. A full debugger is not an FVP gate.

- **Final binding view:** request a summary of bindings and their final values.
  Define whether all means user bindings, hidden/compiler-generated identifiers,
  module names, or some subset. Distinguish shadowed bindings and repeated
  function/loop activations. For scopes already exited, define whether to record
  a value when the scope ends rather than assume its storage still exists.
- **Marked points:** explicitly mark places to observe values visible there.
  Define whether a mark captures a snapshot or pauses execution, which bindings
  it includes, and how repeated visits appear. Stepping/breakpoints can be later
  extensions; none is required by the temporary input/reporting helpers.

Flag/mark spelling, source versus external marks, snapshot timing, failures,
value formatting, state retention and lifetime costs, and diagnostic destinations
remain open. Observation must not reevaluate the program's earlier expressions.
Keep inspection distinguishable from deliberate program reports; no particular
output stream or UI is selected. Inventory: [INV-072.05](lite://repo/research/investigations/SUBTOPICS.md#inv-072-05).

## Formatter

```text
lite fmt
```

An official formatter is an established requirement. The command lite fmt and its read-only --check mode are selected; remaining argument syntax and file/configuration discovery rules remain open. It should choose one presentation and preserve meaning.

The formatter must not infer missing semicolons from line breaks, change final-expression results by adding separators, or modify literal string data. Repeated separators may be normalized because their count has no semantic role.

Its selected presentation omits optional semicolons after complete block/record items at every nesting depth, including function/lambda definitions and declarations with braced initializers. Keep necessary ordinary-item separators and enclosing call/list/tuple punctuation. Recognize complete syntax rather than deleting every semicolon after a brace character; import-list braces and proposed special delimiters have different roles. See the [semicolon style rule](lite://doc/lexical-structure#semicolon-style-after-closing-braces). This is a formatter requirement, not an implemented tool claim.

### Compact and multiline chains

Selected 2026-10-25: for chains with at least two real entries, the formatter omits the optional leader in a compact layout and includes a separator before every entry in a multiline layout. This applies to Boolean expressions/conditions, initial/nested pattern alternatives, and plain unions. It may add or remove the first separator as it expands or compacts a chain; source validity remains independent of this presentation choice.

Use the outer chain's operator under existing grouping: multiline a and b or c uses leading or and still means (a and b) or c. Pattern alternatives use or and union members use |. Only admitted complete-chain/group boundaries can receive a leader; an interior operator is not another prefix position. Surrounding multiline bodies or multiline content inside one entry do not alone trigger an outer leader. A singleton receives no automatic leader; explicit-singleton normalization, exact wrap width, and comment-aware line breaking remain open.

Preserve grouping, Bool requirements, evaluation/effects, binding flow, matching/guard behavior, type identity, comments, and required delimiters. Existing syntactic alternatives remain legal; malformed/type-invalid inputs must not be silently repaired by removing punctuation. See the [formatter presentation rule](lite://doc/leading-separators#formatter-presentation-selected) for examples and remaining boundaries. No formatter implementation is claimed.

## Comment neutrality and formatting selected

Comments are neutral to code parsing, so a commented-out entry does not count toward a chain's arity or choose its operator. Ali's ready := /* and authenticated */ and connected; remains a valid singleton initializer, as does the form with the comment deleted. This establishes source validity; it does not automatically pin the initializer to a vertical formatter layout.

Selected 2026-10-25: preserve ordinary/raw comment contents as opaque text and retain their attachment to the same nearby code. Indentation at a comment's source position and surrounding line breaks may change; do not parse or reflow the body as code or prose. Only real operands/patterns/members count when formatting chains. An apparent disabled condition is neither a phantom entry nor an implicit keep-multiline directive. See the [selected comment-formatting contract](lite://doc/comments#selected-formatting-contract).

The [formatter comparison](lite://doc/comment-formatting-research) covers Deno, Bun, Rustfmt, Dart/Flutter, and Prettier. Its versioned local probes and documentation findings remain comparison evidence, not an adoption of another tool's directives. Exact attachment/line-placement algorithms, explicit-singleton normalization, documentation-comment syntax, and any future formatting escape mechanism remain open. No LiteScript formatter implementation is claimed.

## Formatter stability and idempotence

Selected 2026-10-25: after a successful format, formatting the output again with the same formatter version and effective configuration must succeed and produce byte-for-byte identical source:

```text
fmt(fmt(source)) == fmt(source)
```

This is an equation describing the tool's output, not new LiteScript source syntax. Hold the formatter version and effective settings fixed for both passes. Changing the formatter version or settings may choose a different stable presentation; this rule does not freeze formatting across upgrades or configuration changes.

Leading separators, compact/multiline choices, indentation, line wrapping, comment placement/attachment, ordinary item separators, and final whitespace must not oscillate between layouts on successive passes. Preserve opaque comment contents and the other selected meaning-preservation contracts. Exact width, singleton-leader normalization, and attachment algorithms remain open, but their eventual rules must satisfy this requirement.

Idempotence is a required formatter conformance check: for each successful-format fixture, capture the first output, format it again under the same version/settings, require both passes to succeed, and compare the complete outputs. Cover compact/multiline and mixed chains, grouped/nested expressions, pattern alternatives/shared guards, plain unions, singletons, ordinary/raw comments, and semicolon boundaries. A failed or skipped second pass is not evidence of idempotence. This does not require full type checking before formatting; it is distinct from the separately selected --check mode, which compares source against verified formatted output without requiring an extra runtime formatting pass.

Malformed input retains the separate unchanged-file/failure contract below; it is not a successful formatting fixture. This selects a future conformance requirement, not an implemented formatter, an executed LiteScript check, or proof that all inputs satisfy it.

## Native build and footprint investigations

The selected [lightweight execution priorities](lite://doc/memory-and-performance#lightweight-native-execution-priority)
call for small runtime support and final executables alongside fast execution,
startup, and low memory overhead. Investigate tooling that explains retained
runtime facilities, dependency/section sizes, allocation sources, specialization,
and eliminated or remaining checks. Build reports should identify target,
optimization, linking, stripping, debug data, and optional services. Distinguish
executable bytes, required support bytes, and loaded memory; cached launch and
cold compilation need separate timings.

These are tooling investigation requirements, not selected command-line flags or
implemented reports. C and LLVM backends should eventually share behavioral
conformance cases if both are implemented. See [investigation points](lite://repo/research/investigations/lightweight-native-execution.md).

## Verification before writing

Selected 2026-10-25: generate a file's proposed formatted output in memory, parse it again, and verify it against the original before writing the file or applying formatter edits to an editor buffer. Successful output parsing alone is not the complete check; require preservation of executable structure, source-imposed typing requirements, and the separate comment contract.

The verifier may account only for explicitly approved formatting differences, such as optional leading separators at admitted boundaries and redundant separators under their selected rules. Preserve grouping, item/body boundaries and tail results, operation order, binding scopes, and declared constraints. Do not erase a typing requirement during normalization: ready := and connected; requires Bool even for one operand, so dropping its leader cannot be accepted merely because an unprefixed connected parses as an expression. This does not select singleton-leader removal or a type-check-dependent formatter rewrite.

Check ordinary/raw comment contents and attachment to the same nearby code separately from executable structure. Parsing that structure without comments cannot establish preservation of opaque comment text or attachment. Permit the selected indentation/surrounding line-break changes while rejecting dropped or changed comment contents and attachment to unrelated code. The verifier must not parse a comment body as code to perform this check.

Write/apply the proposed output only after verification succeeds. If the generated output cannot parse, its checked structure or requirements differ, comment checks fail, or equivalence cannot be established, discard that proposed output and leave the entire affected file/buffer unchanged. Report a formatter-verification error rather than presenting a generated-output defect as an error in the user's original source. Continue processing other valid requested files, but return overall failure if any file fails verification; exact numeric exit codes remain open. This uses the same per-file preservation scope as malformed input, without rolling back other successfully formatted files.

No full compilation, name resolution, type checking, or execution is required by this check. The comparison must retain syntactically imposed constraints even when symbol types are unavailable. Exact comparison normal forms, attachment identity, approved-normalization implementation, diagnostic rendering, and write/editor protocols remain open. Do not claim a successful verification when the implementation cannot establish the required preservation.

Future formatter conformance must cover accepted approved rewrites and rejected generated-output changes, including lost singleton Bool requirements, regrouped/reordered operations, changed binding/item boundaries, and dropped/altered/reassociated comments. The separately selected idempotence check remains required as well. This is a formatter contract and future verification requirement, not an implemented checker or an executed LiteScript conformance result.

## Incomplete or malformed source

Selected 2026-10-25: when a file has a lexical or syntax error, lite fmt reports the problem and leaves that entire file unchanged. It does not partially rewrite valid-looking regions, drop unfinished tokens, or invent missing operands. This preserves unfinished work during ordinary editing.

Ali may temporarily have:

```text
ready :=
    and connected
    and
;
```

The formatter leaves the file as supplied and reports a focused diagnostic at the dangling operator/missing operand:

```text
Expected an operand after 'and'.
```

For a request containing several files, continue formatting the other valid files. At completion, report an overall failure status if any requested file failed to parse, even when other files were formatted successfully. Exact numeric exit codes remain open. This is per-file preservation, not an all-files rollback.

Format-on-save follows the same rule: apply no formatter text edits to an invalid buffer and surface its diagnostic. Normal editing/saving remains an editor operation; this formatter rule does not discard or repair the user's unfinished buffer.

This contract covers incomplete/malformed lexical syntax, including missing operands/braces or unterminated comments. It does not require full compilation, name resolution, or type checking before formatting syntactically valid source. The existing obligation to preserve meaning and not silently repair type-invalid code through punctuation changes remains. Diagnostic rendering, parser recovery internals, and precise editor protocol remain open; no formatter implementation is claimed.

## Read-only check mode for CI

Selected 2026-10-25:

```text
lite fmt --check
```

Check mode writes no files and applies no editor-buffer edits. It generates the same proposed output as normal formatting, in memory, using the same formatter version, effective configuration, presentation rules, parsing, and preservation verification. It does not substitute a weaker whitespace-only check or skip the separate comment/typing-requirement checks.

For each requested source file, compare the original bytes with the successfully verified formatted bytes. A matching file passes. A difference is reported as requiring formatting, identifying the affected file, while leaving it unchanged. Malformed source produces its source diagnostic; failed or unestablished output verification produces a formatter-verification error. Both failure kinds identify the affected file and preserve it.

Continue checking other requested valid files. Report overall success only when every requested file parses, verifies, and already matches the formatted output. Report overall failure if any file would change, cannot parse, or fails verification. Ordinary formatting may still rewrite other successfully verified files; --check never writes any files. This lets local formatting and CI enforcement share the same decisions and configuration.

The existing future two-pass idempotence conformance requirement remains independent; --check does not require a second format pass on every invocation. It adds no full-compilation or name/type-check prerequisite. Exact numeric exit codes, diagnostic/diff presentation, file/configuration discovery, and empty-selection behavior remain open. This is a selected command contract, not an implemented CLI or an executed CI result.

## Run and build commands

`./bin/lite run` compiles a script to native C11 by default (or runs via
`--target lvm` on Portable LiteVM), executes it, forwards arguments, streams,
and exit status, and cleans up temporary build outputs. `./bin/lite build`
builds a standalone native executable, WebAssembly module (`--platform wasm|wasi`),
or browser bundle (`--platform web`).

```text
lite run lesson.lts [-- argument ...]
lite build lesson.lts
```

One command runs a `.lts` script without requiring a package manifest. `.lt` source
retains its distinct module shape and explicit dependency names regardless of
which tool loads it. See [source kinds](lite://doc/modules-and-packages#distinct-script-and-module-files).

The user proposes a script-running mode such as lite run script.lts that could
introduce selected short aliases for module-owned facilities, with warning/log
disclosure. The convenience set, exact activation, diagnostic class/frequency/
channel, and build-mode behavior remain open. This is separate from program
output or result echo, which remain explicit. Imported .lt modules receive no
such implicit imports. Whether a .lts build has a matching explicit convenience
mode or requires explicit names remains an INV-004 parity question.

## Diagnostics

Prefer a concrete cause and action:

```text
Assignment cannot be used as a condition.
Use '==' to compare values.
```

```text
This binding is immutable.
Declare it with 'var' if reassignment is intended.
```

```text
The current conditional context has no field 'count'.
Use an explicitly named loop context such as '@users.count'.
```

Diagnostics should point to declaration and use sites when relevant. Recovery should avoid reporting a long chain of unrelated errors after one missing brace or separator.

## Explicit unused-name intent

Names such as _user and _left are ordinary readable names that opt out of unused-name warnings for that binding, parameter, receiver, or declared field. Later use is legal too; the convention means unused is allowed, not that use is prohibited. `_` alone is included: it binds normally, may be read, and permits nonuse. Repeated names within a pattern shadow in order, including repeated underscores. This naming intent does not suppress required-use/error-handling checks or unrelated diagnostics. Full warning severities and configuration remain open; see [explicitly allowed unused names](lite://doc/unused-name-intent).

## Gradual learning

Begin with literals, inferred bindings, calls, braces, separators, conditions, and simple loops. Then introduce binding reassignment through `var`, held-data updates through `mut`, functions, annotations, tuple patterns, optional values, explicit errors, loop values, tags, and packaging as needed. Teach the two permissions separately before combining them in inferred `var mut user := expression`; neither requires a type annotation. When typed variable annotations are introduced, teach `mut user: User` and `var mut user: User`, reserving `user: mut User` for typed parameter and `context(...)` access contracts.

There should be one language rather than different semantics for a beginner mode. Full type and ownership contracts still need to work for advanced users.

Creating, passing, and traversing collections should precede vocabulary such as Iterable and Collection. The [collection-inference proposal](lite://doc/collection-inference) explores contextual element construction and omitted parameter annotations for simple functions, while [the reference review](lite://doc/collection-ergonomics-comparison) distinguishes these mechanisms from explicit generic declarations. Tooling should explain the required operation and element type before presenting advanced protocol details.

Indexed scripts should be equally direct: values[index] can establish the required operation for an inferred parameter, and local else recovery can avoid an escaping-error annotation. Report an unsupported argument as "This value does not support positional indexing" before explaining an advanced interface name. Inference must not hide materialization or caller mutation, or silently add undeclared escaping errors. See [inferred indexing](lite://doc/collection-inference#inferred-indexing-for-small-scripts).

The [access-ergonomics goal](lite://doc/slot-ergonomics) keeps mathematical summaries inferred. Teach var as storage replacement: local var creates a reassignable binding, while type-side var receives writable caller storage through an explicit var call grant. Mut separately permits data updates through an explicit mut grant. Local-only rebinding belongs inside the body rather than in public function headers. Describe rejected writes in terms of the actual field and replacement types; advanced summaries need not become mandatory beginner annotations.

## Explicit names versus editor convenience

The language should not silently inject `it`, `count`, or `acc`. An editor may suggest explicit receiver bindings or generate a snippet, leaving names visible and editable in source.

## Familiar-language source and an English bridge

The [multilingual source proposal](lite://doc/multilingual-source-and-learning) addresses
learning programming without first understanding English vocabulary. Investigate
localized lessons, names, teaching APIs, diagnostics, editor help/completions,
and source presentation together. Simple English remains the shared reference;
one language's semantics must hold across presentations. No source locale,
translation command, vocabulary pack, or translated keyword is selected.

Compare localized files with editor-only views. A syntax/symbol-aware conversion
would need source maps, reviewed changes, collision handling, stable public and
named-label identities, and behavior checks. Preserve comments and string data
unless separately requested; keyword mapping does not automatically translate
student names or arbitrary text. Ordinary formatting preserves the chosen source
vocabulary; conversion is a separate proposed operation and must preserve the
selected [comment contract](lite://doc/comments#selected-formatting-contract).

Investigate mixed-direction selection, punctuation, debugger positions, fonts,
normalization, and visible confusable/control-character handling without silently
rejecting a whole script. Localization catalogs should remain in tooling unless
program features require them at runtime. The [question map](lite://repo/research/investigations/multilingual-source-and-learning.md)
records lexical, tooling, conversion, learning, and footprint checks.

## Beginner validation

Braces were chosen as a promising consistent rule, not as an empirically proven universal advantage over keywords. Future usability work should compare tracing execution, identifying branch ownership, repairing delimiters, and interpreting type errors. Small tasks can reveal problems before freezing the grammar.

## Related concepts and references

- [Lexical structure](lite://doc/lexical-structure)
- Loop receivers
- [2013 syntax experiments](https://www.vidarholen.net/~vidar/An_Empirical_Investigation_into_Programming_Language_Syntax.pdf)
- [2023 syntax-intuitiveness replication](https://link.springer.com/article/10.1007/s11219-023-09631-7)

These studies motivate evaluating novice experience; they do not isolate LiteScript's brace syntax as already validated.

## Warning suppression

Selected [LP-0016 r1](lite://doc/proposals/LP-0016-recapture-and-warning-policy): every warning is suppressible. Suppression changes diagnostics, not source typing, evaluation, or failure behavior. Exact syntax/configuration/scope and warning defaults remain open. This does not make invalid code valid or downgrade required errors.

Recapture is legal. Do not warn solely because the output type is unchanged or its failure side already includes Panic. An optional redundancy warning requires proof that the boundary is redundant; a call returning stored T ! (E | Panic) can still produce a new live panic before returning. Intentional boundaries kept for code evolution must remain usable with suppression. There is no blanket warning or rejection for already-captured values.

## Capture and recovery presentation

The selected [capture/extraction reference](lite://doc/failure-capture-and-unwrapping) distinguishes exp? (capture before operand evaluation), outcome! (one-layer extraction or outward forwarding), and else (ordered consumption and recovery). Teach ordinary stored Results before mixed panic capture, then show T ! Panic and T ! (E | Panic), ...fails: Failure with [Failure], and exhaustive recovery yielding T. Do not teach the provisional Captured/FailureGroup wrapper as source syntax. Keep handler-local tags on their explicit block, and untangle confusing chains into temporary outcome layers without promising retroactive panic recovery across eager statements. LP-0012 now selects raise expression and eligible omitted-output escaping-error inference; custom category grammar and unmatched-remainder/provenance policy remain open. LP-0013 selects typed scalar first-match/discard, and LP-0014 selects scalar/group raise plus explicit block targets.

Future formatter/parser fixtures must distinguish postfix capture from the standalone ? storage initializer and the rejected ? propagation spelling, retain grouping in `({ work() })?`, and preserve written else order and block-tag targets. Existing semicolon rules apply: omit optional semicolons after complete braced items; retain separators for continued expressions such as parenthesized block capture. This is a documentation contract, not evidence of implemented parsing, formatting, or execution.


For [manual failures](lite://doc/manual-failures-and-inference), teach assumed explicit Error/Panic category membership before raise expression. Show the inferred authenticateUser error union, then show a Panic raise excluded from E and included only by explicit capture. Distinguish omitted-output inference from checking explicit/expected contracts. Future fixtures should cover normal-return/error-raise/panic-raise paths, ! and outward-tail error contributions, handled/local stored errors, nested callable boundaries, and local panic capture. Custom category source syntax remains open. Directed raise fixtures should now include function defaults for both channels, scalar/group operands, explicit block targets, skipped inner recovery, eligible target-level recovery, and unchanged cleanup; true unmatched-remainder exits still need their policy. The [shortfalls queue](lite://doc/failure-handling-shortfalls) records the next decisions; this remains a design-only specification.


For LP-0013, distinguish err: Error (first match exposed, other Error matches intentionally discarded) from ...errs: Error (all Error payloads exposed), with other categories untouched. For LP-0014, teach return/raise function defaults together, then tagged block completion and scalar/group operands. A bare manually raised Panic is now function-directed; local recovery requires an explicitly targeted block or caller-side capture. Future conformance fixtures should retain operand-evaluation order, skipped inner handlers, eligible recovery surrounding the completed target, cleanup obligations, and occurrence order. Untyped binding, aggregate .err inspection, and nonlocal exits with other pending categories remain in [the shortfalls list](lite://doc/failure-handling-shortfalls).


LP-0015 teaching/conformance direction: contrast ordinary guard return, catch-all early return, partial typed catch returning from the function, and handler-local tagged return. The partial handler's return 1 does not add Int to the recovery expression type; it exits before the result binding is initialized, even if other captured Error/Panic categories coexist. Only continuing paths have the residual type. Reject a return value that violates an explicit function success contract, not merely because abandoned captured failures remain. New payload/cleanup failures retain their usual behavior. Broader exit policies and general ignored-result diagnostics are separate; documentation checks are not implemented language execution.


Also contrast handler-local raise: tmp1 := op()? is T ! Panic; a receiverless else @bl2 { raise @bl2 err2 } consumes all original panics and gives tmp2: T ! Err2; tmp2! supplies T or forwards Err2. Keep this separate from an early function return that prevents its recovery binding from being initialized. See [the local-raise example](lite://doc/manual-failures-and-inference#handler-local-raise-changes-the-stored-outcome).


## Current captured-outcome teaching order

Teach plain array/arithmetic values with implicit panics before explicit capture. LP-0018 prohibits checked panic-effect signature lists: distinguish a literal first-class outcome return from a live-effect annotation, and do not teach the withdrawn fn(): T ! SpecialPanic1/plain-T-call interpretation. Documentary known-fault metadata is non-exhaustive and still exploratory. Capture exposes broad Panic while patterns reveal concrete categories.

Then teach LP-0016 recapture as a legal boundary supporting code evolution, followed by LP-0017 .err(e) versus .err(...es). Future conformance fixtures should preserve occurrences despite duplicate type normalization, distinguish unchanged types from redundant boundaries, keep nested successful Results intact, test scalar subpatterns against the first occurrence only, and verify source outcome preservation. All warnings are suppressible; no warning-control syntax is selected. Indexed collector capabilities, ownership, and runtime costs require separate verification. These documentation checks are not parser/typechecker/runtime execution.

## Optimization presets and toolchain distribution defaults

The CLI (`lite build`, `lite run`, `lite test`, `lite compile`) and Browser Playground expose the pure-Lite `OptConfig` preset ladder (`-Odev`, `-O0`, `-O1`, `-O2`, `-Os`, `-Oz`, `-O <name>` / `--opt=<name>`) and individual knob overrides (`--generics=mono|abi-share|stack-erased|boxed-erased`, `--inline=`, `--icf=on|off`, `--compact-c=`, `--wasm-coalesce=`):

- **Dev & `lite test`:** defaults to `-Odev` (fast compile loop, `#inline(.Required)` only, ICF off, source names preserved).
- **Browser Playground:** defaults to `-O1` with `-Odev`, `-O0`, `-O1`, `-O2`, `-Os`, and `-Oz` selectable directly in the UI.
- **Installed native toolchain (`./bin/lite` / `./bin/lite-compile`):** emits native CLI tools at `-Os` (`.AbiShare`) and compiles C11 with `-O2` for fast native throughput.
- **Distributed bootstrap seeds (`bootstrap/compiler.c`, `bootstrap/compiler.wasm`):** promoted via 3-generation self-hosting at `-Oz` (`.StackErased`, `.Terse` C11, WASM local coalescing, two-layer exact ICF) for minimal tracked seed footprint. See [Memory and performance](lite://doc/memory-and-performance) and [opt-presets-and-generics.lts](lite://repo/language/examples/opt-presets-and-generics.lts).
