# Project code file types

Owner direction (updated for Lite v2 self-hosting): project-owned compiler,
standard library, and CLI tooling code is written in Lite (`.lt`, `.lts`), with
JSON for schemas/manifests and minimal host/site glue where required. Tracked
bootstrap seeds (`bootstrap/compiler.c` and `bootstrap/compiler.wasm`) remain
checked in for deterministic zero-dependency C11 and WebAssembly builds.
Documentation, fixture data, workflow configuration, and editor assets keep
their normal formats. Installed third-party packages are dependencies rather
than project-owned source.

`lite` is a command router: it maps subcommands to standalone entries in `bin/`
and forwards arguments, streams, and exit status. For example, `lite compile`
routes to `lite-compile`, which selects a target backend (`lite-compile-c`,
`lite-compile-wasm`, or `lite-compile-lvm`); `lite verify`, `lite fmt`, and
`lite doctor` route to `lite-verify`, `lite-fmt`, and `lite-doctor`. Operation
implementations live in their owning `tools/src/` and `lib/lite/compiler/`
modules. `bin/` contains executable entries; `config/versions.json` owns
component metadata. Compiler and tooling implementation remains in Lite.

## Checks

Run `./bin/lite test --fast` during development and `./bin/lite test --full` at
the gate, plus `./bin/lite fmt --check` and `./bin/lite doctor`. Both lanes
enforce repository source-file policy and tooling boundary checks. Tracked
generated compiler seeds live strictly under `bootstrap/`.

The challenge tools run directly with Node, for example:

```sh
node benchmark/challenges/tools/query.ts --stats
node benchmark/challenges/tools/validate.ts
node benchmark/challenges/tools/validate_benchmark.ts
```

## Historical migration evidence (2026-11-02)

Historical record: the original pre-self-hosted reference tooling is preserved
in Git at `7a55c8c`. Its measurements below document that dated milestone; the
active compiler and CLI have since moved to self-hosted Lite v2 (`lib/lite/compiler/`
and `tools/src/`).

- All 1,811 rebuilt data/schema/benchmark files agree: JSON and JSONL were
  compared as parsed values; CSV, statement and answer files matched exact bytes.
  The only normalized text was the two renamed generator/download tool paths.
- This covers 7,085 challenge records, 43 lists, 101 topics, 7,085 test records
  and all 500 benchmark items. Both corpus validators pass.
- Documented query filters, roadmap ordering, grouping, search, premium filtering,
  sorting and JSON results match the reference. Full text and CSV queries over
  all 7,085 records match byte for byte. JSON output uses compact whitespace.
- HTML entity decoding, binary64 decimal rounding, complete cache publication,
  cache reuse, rate-limit retries, optional missing pages and failed downloads
  have focused checks. HTTP transport is mocked; live upstream refreshes were
  not used as migration evidence.
- Compiler build, inventory, artifact execution, and benchmark runners were
  verified at that milestone before the later move to self-hosted v2 C11 and
  Direct `.wasm` bootstrap seeds (`bootstrap/compiler.c`, `bootstrap/compiler.wasm`).
- At that milestone, the suite passed all 246 groups (fast lane 237) and all 9
  editor grammar groups.

This historical record documents the 2026-11-02 tooling migration; see
[Compiler Overview](lite://doc/compiler/overview) for the current self-hosted
v2 C11, Direct `.wasm`, and LiteVM pipeline.
