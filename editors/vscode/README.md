# Lite for VS Code

Syntax highlighting, persistent LSP support, formatting, snippets, and check/run commands for `.lt` and `.lts` files (plus deprecated `.lite` highlighting-only legacy association). The language picker shows **Lite**. Colors follow your existing editor theme.

Highlights nested block/raw comments, multiline double-quoted strings, basic
escapes, decimal numbers, documented keywords/operators (including `:/`, `:%`,
`:/=` and `:%=`), scalar type names and the approved builtin List name, inferred
`mut`/`var mut` declarations, function declarations/calls, tags, and punctuation. Block-comment toggling and
bracket/quote pairing use existing Lite delimiters. There are no `//` comments.

The extension pairs a TextMate grammar and code snippets (`snippets/lite.code-snippets`)
with the persistent `lite lsp` JSON-RPC language server (`lite.useLsp`, enabled by
default) for live diagnostics, hover, document outline, formatting, completion,
go-to-definition, and rename, plus `lite.checkOnSave`, configurable
`lite.executablePath`, and the `Lite: Check Current File` (`lite.checkFile`) and
`Lite: Run Current File` (`lite.runFile`) commands. Lexical coloring alone is
approximate feedback—semantic validation and completions come from `lite lsp` and
the Lite compiler. Compact and spaced colon operators are highlighted as one
operator token.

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

`npm test` builds the extension and runs grammar (`test/grammar.test.ts`),
extension (`test/extension.test.ts`), and persistent `lite lsp` session
(`test/lsp-session.test.ts`) tests using VS Code's TextMate tokenizer and
Oniguruma engine—including exact raw-fence counts, nested comments, multiline
strings, keyword boundaries, project samples, and indexed examples. The package
ships the manifest, compiled extension entry, grammar, snippets, language
configuration, light/dark 16×16 SVG language icons, and this guide;
testing/packaging dependencies are development-only. `.lite` is a **deprecated**
highlighting-only legacy association; compiler sources remain `.lts` scripts
and `.lt` modules.

Source contracts in the repository: `docs/lexical-structure.md`,
`docs/comments.md`, `docs/strings.md`, and `docs/operators.md`. Implementation references:
[VS Code syntax highlighting](https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide),
[language configuration](https://code.visualstudio.com/api/language-extensions/language-configuration-guide),
and [local VSIX packaging](https://code.visualstudio.com/api/working-with-extensions/publishing-extension).
