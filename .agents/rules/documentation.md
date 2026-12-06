# Documentation

Owner direction, 2026-11-03: keep language documentation current, easy to enter,
explore, understand and cross-link. Follow [documentation maintenance](../../docs/documentation.md).

- Keep a first-program path, a short example-led tour and a searchable reference.
- Link examples to explanations, owning rules, cases and implementation status.
- Distinguish selected design, executable support, proposals and dated history.
- Update consumers, CLI help and editor support with each relevant change.
- Use descriptive links, logical headings, plain English and accessible text.
- Check local links/fragments, navigation, versions and referenced executable cases.
- Module-level doc comments (`/* ... */` or `/** ... */`) may appear as a leading file header or a trailing footer after bottom-of-file imports (`FormatConfig { imports = .Bottom, fileDoc = .Footer }` in root `lite.lt`); `docgen` and `lsp` recognize both positions while keeping declaration-attached `/** ... */` comments on their declarations.
- Study presentation from relevant languages such as C3 and V; this adopts no syntax.
