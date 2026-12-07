# Documentation maintenance

Status: selected project process, 2026-11-03.

Documentation is part of every language and tooling increment. A reader should
be able to start with a small runnable example, find its explanation, follow
the owning rule, inspect its cases and discover related topics.

## Reading and navigation

- Use [start here](lite://doc/start-here) for installation and the first working program.
- Use [the language tour](lite://doc/tour) for short examples and links into the reference.
- Use [the documentation index](lite://doc/overview) for topic browsing and reading paths.
- Use [the site architecture guide](lite://doc/site-architecture) for the static site pipeline, browser worker protocol, and portable Learn/Gym schemas.
- Use [the normative map](lite://doc/normative-pages) to locate the owner of each rule.
- Use [the current compiler guide](lite://doc/compiler/overview) and
  [implementation status](lite://doc/implementation-status) for implementation status.
- Use [proposals](lite://doc/proposals/README) and [investigations](lite://repo/research/investigations/README.md)
  for unfinished design. Keep historical alternatives clearly identified.

Each new guide needs a descriptive title, purpose, status, prerequisites where
needed, concrete examples, related-topic links and a way back to the index.
Reference pages link to the owning rules rather than copying them. Preserve
stable headings and links; provide a replacement link when a page moves.

## Truth and freshness

Distinguish selected design, generated-TS support, historical T00 support,
experimental proposals and deferred C/native work. Acceptance, case registration,
successful compilation, runtime conformance and self-hosting are separate claims.
Attach measurable claims to named commands, scenarios and dated evidence.

Use current guides for current behavior and dated ledgers for history. Do not
leave current commands hidden below obsolete introductions. Never infer that a
design-reference fragment runs merely because it is valid selected syntax.
Link historical implementation files to an exact preserved Git revision, so
those links remain useful in archives that omit the handwritten reference.

When changing a contract, search for affected explanations, snippets, examples,
samples, manifests, editor grammar and CLI help. Update them with the change.
Provisional diagnostics and unresolved semantics must remain explicitly marked.

## Public API comments and runnable examples

Put the caller contract in the public `/** ... */` comment. Describe
effects, result fields, and failure behavior where they matter. Keep
implementation rationale in internal comments. The generated module reference
takes the declaration and comment from source. Module summary comments
(`/* ... */` or detached `/** ... */`) are supported in both **header** position
(top of file, separated from declarations — the canonical workspace layout configured in root
`lite.lt` with `imports = .Bottom, fileDoc = .Header`) and **footer** position (after
bottom-of-file imports); `docgen`, `lsp`, and
`lite fmt` handle both positions without detaching declaration comments. `./bin/lite doctor`
gates formatting across `lite.lt`, `$preload.lt`, `lib`, `tools`, `samples`, and `site` via
`./bin/lite fmt --check` (skipped under `--docs`). Intentional layout opt-outs use
`ws.format.exclude` (supporting individual file and relative path entries) or inline
`lite-fmt: off` / `lite-fmt: on`, `lite-fmt: ignore`, and `lite-fmt: ignore-file` directives
(`//` or `/* ... */`). File-level brace-free `module<...>;` headers/footers support
`moduleHeader` placement (`.Preserve` / `.Top` / `.Bottom`) in both `lite fmt` and `lite check`,
and `ws.lint.rules` supports selective per-rule `.Off` / `.Warn` / `.Deny` severities (with
`sorted-imports = .Deny`, default-`.Deny` `noSpreadImport` / `no-spread-import` gating wildcard
file-import spreads while allowing export-only `pub import "...";` barrels and in-file module
spreads, and advisory defaults in root `lite.lt`, plus advisory `warnUndocumented = true` in `lib/lite.lt`).

The [UTF-8 round trip](lite://handbook/numbers-operators-and-strings#utf-8-round-trip)
uses one canonical showcase source. Its Handbook fence is registered in
[documentation configuration](lite://repo/config/documentation.json), its
manifest records expected output, and the lesson and exercise link back to it.

## Support evidence

Add a `verifiedExamples` entry in
[documentation configuration](lite://repo/config/documentation.json) only
after executing the named manifest. Record the result and targets on the
[implementation status page](lite://doc/implementation-status).
The site badge identifies a verified example, and CLI Status opens the same
support page.

## Accessibility

Write in plain English with short explanations and concrete examples. Use a
logical heading hierarchy, descriptive links, text alternatives for meaningful
images and fenced code with a stated purpose. Convey status with words, not
color alone. Keep source Markdown useful offline and readable on narrow screens.
Avoid requiring JavaScript, hover, animation or a diagram to understand a rule.
The generated static website retains keyboard navigation, visible focus, readable
contrast, and a responsive layout across `/learn/`, `/gym/`, `/docs/`, `/modules/`,
`/tools/`, `/gallery/`, and `/playground/`; see [site architecture](lite://doc/site-architecture).

## Checks

Run `./bin/lite doctor --docs` for local Markdown links/fragments, fences, public-doc
`lite://`-only link enforcement, and editor version consistency. `./bin/lite doctor`
also runs formatting checks, both strict TS configurations, `igniter --check`, and the
tracked `bootstrap/compiler.wasm` vs. live stdlib compatibility smoke check
(`node site/compile.ts --check-seed-compat`).
Cross-document links across all public documentation directories (`brand/`, public
`docs/`, `bootstrap/`, `language/`, `igniter/`, and repository guides `samples/README.md`,
`lib/README.md`, `editors/vscode/README.md`, `CONTRIBUTING.md`) must use canonical
`lite://` URIs (same-file `#fragment` anchors remain allowed), enforced identically by
`./bin/lite docs --check`, `./bin/lite doctor --docs`, and `site/build.test.ts`, and
validated post-build by `validateBuiltSiteReferences`.
Internal design logs under `docs/discussions/` (and `research/` notes) are exempted from
public-site emission and from the public `lite://`-only rule so GitHub-clickable relative
links (`./0xx-*.md`) remain valid, while broken relative targets and missing heading
fragments inside those directories are still rejected by `./bin/lite docs --check`.
The [documentation configuration](lite://repo/config/documentation.json) owns landing
destinations and source-backed snippet registrations. Registered fences are
compared with their separate source files, so entry-guide examples cannot drift
silently. Register additional runnable snippets as their cases become available.
Use `./bin/lite docs QUERY` to search titles/headings/paths offline, or
`./bin/lite docs --json QUERY` for structured discovery. The same entry points live
under `bin/`; `lite check FILE` retains its source-checking meaning.

Check local links and fragments, heading/fence structure, document discovery,
version consistency and sample coverage. Run the exact generated compiler cases
referenced by runnable documentation. Documentation-only changes need these
checks, not an unrelated compiler rebuild. Keep failed accepted-language cases
visible rather than excluding them from status reports.

The [documentation research](lite://doc/research/documentation-patterns) records the
external patterns behind these choices. Continue with the [workflow](lite://doc/development-workflow).
