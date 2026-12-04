# Site, Academy, Live Playground & Persistent LSP

This guide documents LiteScript's static documentation site, canonical `lite://` URI system, browser WASM Playground Pipeline Inspector, and persistent JSON-RPC 2.0 Language Server (`lite lsp`).

## 1. Canonical `lite://` URI Namespaces & Offline Verification

Repository Markdown documents never rely on brittle raw relative links. Instead, every internal cross-reference uses a canonical `lite://` URI verified offline by [`site/lite-uri.ts`](lite://repo/site/lite-uri.ts) and `./bin/lite docs --check`:

| Namespace | Example | Resolves To |
|---|---|---|
| `lite://doc/<slug>` | `lite://doc/litemir-and-litecode` | Indexed documentation page under `docs/` |
| `lite://handbook/<slug>` | `lite://handbook/overview-and-setup` | Shipped Handbook chapter under `language/learn/handbook/` |
| `lite://module/<mod>` | `lite://module/core/io` | Standard library module documentation (`lib/<mod>.lt`) |
| `lite://tool/<cmd>` | `lite://tool/build` | CLI command reference |
| `lite://learn` · `lite://gym` · `lite://play` | `lite://gym` | Interactive Academy tracks, Gym katas, Play gallery, and Playground |
| `lite://repo/<path>` | `lite://repo/lib/lite/compiler/opt.lt` | Verified file inside the repository (with optional `#fragment`) |

[`site/build.ts`](lite://repo/site/build.ts) runs an offline reference validator (`site-validate`) across every generated HTML page, local link (`91,900+`), anchor fragment (`19,100+`), search entry, and bidirectional link graph edge — failing the build immediately on any broken link.

## 2. Browser WASM Compiler Worker & 7-Stage Pipeline Inspector

The web Playground ([`site/playground-worker.ts`](lite://repo/site/playground-worker.ts), [`site/compile.ts`](lite://repo/site/compile.ts), [`site/playground-client.ts`](lite://repo/site/playground-client.ts)) runs the self-hosted [`compiler.wasm`](lite://repo/bootstrap/compiler.wasm) directly inside a browser Web Worker with zero server round-trips:

- **Lazy 7-Stage Pipeline Inspector:** Switching tabs in the `Generated` panel compiles on demand and displays syntax-highlighted output with line numbers, byte/line counts, and compiler timing badges:
  - **Tokens** (`--dump-tokens`)
  - **AST** (`--dump-ast`)
  - **LiteMIR** (`--dump-lmir` with **Pre-Opt / Post-Opt** toggle showing optimization pass stats)
  - **LiteVM** (`--dump-lvm` disassembly + `.ltbc` binary byte size + **Download `.ltbc`** button for running locally on `litevm`)
  - **WAT** · **C11** · **C Header (`.h`)**
- **Dual Execution Engine (Direct `.wasm` & LiteVM):** Users can run any Playground buffer on **Direct `.wasm`** or switch to the portable **LiteVM** interpreter inside the same worker to compare outputs and step/gas counts side by side.
- **In-Browser Formatter (`Shift+Alt+F`):** The toolbar **Format** action invokes Lite's pure lexer-guided formatter ([`lib/lite/compiler/format.lt`](lite://repo/lib/lite/compiler/format.lt)) inside `compiler.wasm`, formatting the editor buffer in-place while preserving cursor/scroll position.

## 3. Dual-Mode Compressed `#code=` Share Codec

[`site/editor-client.ts`](lite://repo/site/editor-client.ts) encodes Playground share URLs using a dual-mode prefix scheme:

- **`v1r.<base64url>`:** Raw UTF-8 payload (emitted synchronously for instant UI updates and short snippets).
- **`v1z.<base64url>`:** `deflate-raw` compressed payload via Web `CompressionStream("deflate-raw")` (upgraded automatically whenever compressed output is shorter — typically **40–65% shorter** for canvas/game sketches).
- **Legacy compatibility:** Unprefixed `#code=<base64url>` links continue to decode losslessly.
- **Inspector & Engine state:** Share payloads optionally preserve active `view` (e.g. opening directly on the **LiteMIR** or **LiteVM** tab) and `engine` (`wasm` / `lvm`).

## 4. Persistent JSON-RPC 2.0 `lite lsp` & VS Code Integration

[`tools/src/lsp.lts`](lite://repo/tools/src/lsp.lts) (`./bin/lite lsp` / `./bin/lite-lsp`) wraps [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) in a persistent stdio JSON-RPC 2.0 language server powered by the 3-layer incremental cache in [`lib/lite/compiler/cache.lt`](lite://repo/lib/lite/compiler/cache.lt):

- **Incremental open-buffer checking:** `didOpen`, `didChange`, `didSave`, and `didClose` keep unsaved documents in virtual memory while reusing Layer-1 ASTs and Layer-2 interface hashes for unchanged imports (warm `didChange` diagnostics run in **< 20 ms**).
- **Full IDE capabilities:** Live `publishDiagnostics`, `definition`, `hover`, `completion` (including contextual `.Case` enum variants and `recv.` members), hierarchical `documentSymbol` (records/fields, enums/variants, methods), whole-document `formatting`, and scope-aware `rename`.
- **Automatic `lite://` → `file://` hover rewriting:** `textDocument/hover` rewrites canonical `lite://doc/...`, `lite://handbook/...`, `lite://module/...`, and `lite://repo/...` links inside doc comments into real workspace `file://...` URIs (preserving `#fragments` and skipping code spans/fences) so Cmd+Click opens documentation and stdlib source directly in the editor.
- **VS Code Extension ([`editors/vscode/`](lite://repo/editors/vscode/README.md)):** Connects via the zero-dependency [`LiteLspClient`](lite://repo/editors/vscode/src/lsp-client.ts) over stdio by default (`lite.useLsp: true`), with an optional subprocess fallback when disabled.
