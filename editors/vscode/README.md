# Lite for VS Code

A small syntax highlighter for `.lt`, `.lts` and legacy `.lite` files. The language picker shows
**Lite**. Colors follow your existing editor theme.

Highlights nested block/raw comments, multiline double-quoted strings, basic
escapes, decimal numbers, documented keywords/operators (including `:/`, `:%`,
`:/=` and `:%=`), scalar type names and the approved builtin List name, inferred
`mut`/`var mut` declarations, function declarations/calls, tags, and punctuation. Block-comment toggling and
bracket/quote pairing use existing Lite delimiters. There are no `//` comments.

This is a declarative TextMate extension with no runtime code or dependencies.
It adds no language syntax, snippets, builtins, formatter, runner, or language
server. Coloring is approximate lexical feedback, not parsing, typechecking,
name resolution, or evidence that a feature is selected or implemented by the
Lite compiler. Calls use the same coloring for any identifier; temporary runner helpers receive
no special builtin status. Compact and spaced colon operators are highlighted as
one operator token.

## Install locally

Build from this directory with Node 22 or newer:

```sh
npm ci
npm test
npm run package
```

In VS Code, open Extensions, choose **… → Install from VSIX…**, and select
`lite-0.2.0.vsix`. Open a `.lt`, `.lts` or `.lite` file; if it already has a manual language
association, use **Change Language Mode → Lite**. Nothing is published to the
Marketplace. `lite-local` is only the local package publisher identifier.

To preview from source, open this directory as the VS Code workspace and press
F5. The included launch configuration opens an Extension Development Host with
the existing factorial example. Use **Developer: Inspect Editor Tokens and
Scopes** to inspect highlighting.

## Checks and scope

`npm test` uses VS Code's TextMate tokenizer and Oniguruma engine, including exact
raw-fence counts, nested comments, multiline strings, keyword boundaries and
project samples and the indexed examples. The package ships only the manifest, grammar, language configuration, the
light/dark language icons and this guide; testing/packaging dependencies are
development-only. The language contribution supplies 16×16 light/dark SVG icons
for file icon themes that do not define their own Lite icon. `.lite` is a
highlighting-only legacy association; compiler sources remain `.lts` scripts
and `.lt` modules.

Source contracts in the repository: `docs/lexical-structure.md`,
`docs/comments.md`, `docs/strings.md`, and `docs/operators.md`. Implementation references:
[VS Code syntax highlighting](https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide),
[language configuration](https://code.visualstudio.com/api/language-extensions/language-configuration-guide),
and [local VSIX packaging](https://code.visualstudio.com/api/working-with-extensions/publishing-extension).
