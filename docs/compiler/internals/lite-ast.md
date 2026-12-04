# LiteAST — Untyped Flat Arena AST

**Owning sources:** [`lib/lite/compiler/ast.lt`](lite://repo/lib/lite/compiler/ast.lt), [`lib/lite/compiler/parser.lt`](lite://repo/lib/lite/compiler/parser.lt), [`lib/lite/compiler/cache.lt`](lite://repo/lib/lite/compiler/cache.lt)  
**CLI inspection:** `--dump-ast` (via `./bin/lite check --dump-ast <file>` or standalone [`driver.lt`](lite://repo/lib/lite/compiler/driver.lt))

`LiteAST` represents a parsed module as a single flat value record (`ModuleAst`) whose syntax nodes live in contiguous `List<T>` arenas indexed by integer IDs.

## Flat Arena Layout

Every module parsed by `parser.parseSource(path, text)` produces one `ModuleAst` containing:

| Arena Field | Element Type | Index Alias | Purpose |
|---|---|---|---|
| `tokens` | `lexer.Token` | `TokenId` | Source token stream from [LiteToken](lite://doc/compiler/internals/lite-token) |
| `comments` | `lexer.Comment` | `Int` | Attached line, block, doc, and raw comments |
| `types` | `TypeNode` | `AstTypeId` | Type expressions (`Name`, `Generic`, `Tuple`, `Array`, `Union`, `Fallible`, `Fn`, `Slice`, `Dyn`, ...) |
| `exprs` | `ExprNode` | `AstExprId` | Value expressions (`IntLit`, `Call`, `Binary`, `RecordLit`, `If`, `Match`, `Loop`, `FnLit`, `Try`, ...) |
| `stmts` | `StmtNode` | `AstStmtId` | Statements (`Decl`, `Expr`, `Assign`, `Return`, `Break`, `Continue`, `Defer`, `Finally`) |
| `decls` | `DeclNode` | `AstDeclId` | Top-level and local declarations (`Fn`, `Value`, `Record`, `Enum`, `Interface`, `Impl`, `Alias`, `Distinct`, `Import`, `Property`, ...) |
| `params` | `ParamNode` | `Int` | Function, generic, and type parameter lists |
| `fields` | `FieldNode` | `Int` | Record/interface fields, enum variants, and record literal entries |
| `arms` | `MatchArmNode` | `Int` | `match` pattern arms and guards |
| `attrs` | `AttrNode` | `Int` | Compiler directives (`#packed`, `#align`, `#no_niche`, `#host`, `#intrinsic`, ...) |
| `childIds` | `Int` | `Int` | Shared flat pool of child node IDs referenced by `(childStart, childCount)` |
| `namePool` | `String` | `Int` | Shared flat pool of identifier slices (selective import lists, qualified segments) |

### Typed ID & Span Invariants

- Absent optional children always use the `-1` sentinel (`NO_AST_TYPE_ID`, `NO_AST_EXPR_ID`, `NO_AST_STMT_ID`, `NO_AST_DECL_ID`).
- Variable-length child lists never allocate per-node `List<Int>`s; instead `ast.pushChildren` appends a contiguous slice into `m.childIds` and stores `(childStart, childCount)` on the parent node.
- Because `childIds` is shared across `TypeNode`, `ExprNode`, and `StmtNode`, consumers read slices through typed helpers (`typeChildId`, `exprChildId`, `stmtChildId`, `declAt`) defined in [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt).

## Why `LiteAST` Remains Strictly Syntactic & Untyped

`ModuleAst` deliberately carries **zero** resolved types, inferred generics, or desugared operator calls:

1. **Multi-consumer sharing:** The exact same `ModuleAst` serves the typechecker ([`check.lt`](lite://repo/lib/lite/compiler/check.lt)), LSP queries ([`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt)), formatter, and documentation extractor without cloning or re-parsing.
2. **Exact source fidelity:** Every node retains its originating `tokenId`, allowing diagnostics, rename edits, hover ranges, and doc extraction to map straight back to byte offsets and attached comments.
3. **Pure content-addressed caching:** Because parsing depends solely on a file's source bytes (never on imported modules or target profiles), Layer 1 of [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) caches `sourceHash -> ModuleAst` (`astList` + `astIdByHash`). Editing file A never re-lexes or re-parses unchanged dependencies.

## `--dump-ast` Walkthrough

Running `./bin/lite check --dump-ast pipeline_demo.lts` on the example from [LiteToken](lite://doc/compiler/internals/lite-token) prints the module header and every top-level declaration in `topDecls`:

```text
Module pipeline_demo.lts decls=6 pubExports=0 imports=2 tokens=84 comments=1
  Decl#0 DestructureImport from "type/int" @2:1
  Decl#1 Import io from "core/io" @3:1
  Decl#2 Record Point @5:1
  Decl#3 Fn dot @7:1
  Decl#4 Value p @11:1
  Decl#5 TopStmt @12:1
```

Each line reports the arena `AstDeclId`, `DeclKind`, declared name (or import target), and `line:col` derived from `DeclNode.tokenId`.

## Next Stage

Continue to [LiteDecl (DeclIndex)](lite://doc/compiler/internals/lite-decl) to see how top-level declarations, imports, and interface hashes are indexed right out of `ModuleAst`.
