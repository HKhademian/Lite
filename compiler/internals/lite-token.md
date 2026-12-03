# LiteToken — Single-Pass Lexer

**Owning source:** [`lib/lite/compiler/lexer.lt`](lite://repo/lib/lite/compiler/lexer.lt)  
**CLI inspection:** `--dump-tokens` (via `./bin/lite check --dump-tokens <file>` or standalone [`driver.lt`](lite://repo/lib/lite/compiler/driver.lt))

`LiteToken` converts raw UTF-8 source text into two flat, immutable arenas—`tokens: List<Token>` and `comments: List<Comment>`—in a single $O(N)$ pass with pre-matched bracket pairs and attached trivia.

## Core Data Structures

Every position and arena reference uses typed aliases defined at the top of [`lexer.lt`](lite://repo/lib/lite/compiler/lexer.lt):

- `TokenId := alias Int` (`NO_TOKEN_ID = -1`)
- `ByteOffset := alias Int`
- `SourcePos { offset, line, column }` (0-based offset, 1-based line and column)
- `SourceSpan { start, end }`

Each `Token` record carries its classification, decoded and raw text, source coordinates, matched delimiter partner, and leading-comment slice:

```lite
pub TokenKind := enum {
    Name; Keyword; Int; Float; String; Bool; Symbol; EOF;
};

pub Token := record {
    kind: TokenKind;
    text: String;
    rawText: String;
    offset: ByteOffset;
    endOffset: ByteOffset;
    line: Int;
    column: Int;
    matchTokenId: TokenId;
    firstComment: Int;
    commentCount: Int;
};
```

## Pre-Matched Bracket Spans

During the single lex pass, `tokenize` maintains a lightweight stack of open-delimiter `TokenId`s for `(`, `{`, and `[`. Whenever a matching `)`, `}`, or `]` is scanned, the lexer links both partners symmetrically (`open.matchTokenId = closeId` and `close.matchTokenId = openId`).

This gives downstream passes $O(1)$ skipping across balanced groups:

- **Parser recovery & lookahead:** [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt) distinguishes lambdas, tuples, generic type argument lists, and block expressions in constant time by jumping directly to `matchTokenId` instead of backtracking token-by-token.
- **LSP & structural tools:** Bracket matching and enclosing-scope lookup require zero re-scanning.

## Comment Kinds & Token Attachment

Lite supports four comment forms, all preserved verbatim in `LexResult.comments` (`CommentKind`):

| Kind | Syntax | Notes |
|---|---|---|
| `Line` | `// ...` | Runs to newline |
| `Block` | `/* ... */` | Supports arbitrary nesting (`/* outer /* inner */ */`) |
| `Doc` | `/** ... */` | Attached to declarations for doc extraction and LSP hover |
| `Raw` | `/*# ... #*/` | Fenced raw comment that ignores inner `/*` / `*/` markers |

Instead of discarding comments, each comment records `attachedToken: TokenId` pointing to the next non-trivia token, and that token records `(firstComment, commentCount)` into `comments`. Both formatter and documentation tools read comments directly from the token stream without re-lexing.

## `--dump-tokens` Walkthrough

Given a small program (`pipeline_demo.lts`):

```lite
/* Pipeline walkthrough example */
{ Int } := import "type/int";
io := import "core/io";

Point := record { x: Int; y: Int; };

dot := fn(a: Point, b: Point): Int {
    a.x * b.x + a.y * b.y
};

p := Point { x = 3, y = 4 };
io.outputLine(dot(p, p));
```

Running `./bin/lite check --dump-tokens pipeline_demo.lts` (or passing `--dump-tokens` to standalone `driver.lt`) prints each token's arena index, `TokenKind`, `line:col`, text, matched bracket partner, and attached comment count:

```text
0 Symbol 2:1 { match=2 comments=1
1 Name 2:3 Int
2 Symbol 2:7 } match=0
3 Symbol 2:9 :=
4 Keyword 2:12 import
5 String 2:19 type/int
6 Symbol 2:29 ;
...
12 Name 5:1 Point
13 Symbol 5:7 :=
14 Keyword 5:10 record
15 Symbol 5:17 { match=24
16 Name 5:19 x
17 Symbol 5:20 :
18 Name 5:22 Int
19 Symbol 5:25 ;
20 Name 5:27 y
21 Symbol 5:28 :
22 Name 5:30 Int
23 Symbol 5:33 ;
24 Symbol 5:35 } match=15
25 Symbol 5:36 ;
...
83 EOF 13:1
```

Notice token `0` (`{`): `match=2` points straight to token `2` (`}`), and `comments=1` attaches the leading `/* Pipeline walkthrough example */` comment to token `0`.

## Next Stage

Continue to [LiteAST (Arena AST)](lite://doc/compiler/internals/lite-ast) to see how [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt) turns this token arena into a flat, untyped syntax arena.
