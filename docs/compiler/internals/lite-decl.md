# LiteDecl — Top-Level DeclIndex & Early Cutoff

**Owning sources:** [`lib/lite/compiler/ast.lt`](lite://repo/lib/lite/compiler/ast.lt), [`lib/lite/compiler/parser.lt`](lite://repo/lib/lite/compiler/parser.lt), [`lib/lite/compiler/cache.lt`](lite://repo/lib/lite/compiler/cache.lt)

Immediately as [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt) finishes scanning a file's top-level items, it populates a lightweight declaration index right on `ModuleAst`—giving [`check.lt`](lite://repo/lib/lite/compiler/check.lt) and [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) $O(1)$ export lookup, explicit import edges, and incremental "early cutoff" without ever parsing a file twice.

## What `LiteDecl` Indexes on `ModuleAst`

Four flat fields on `ModuleAst` (defined in [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt)) form the module's declaration index:

| Field | Type | Role |
|---|---|---|
| `topDecls` | `List<AstDeclId>` | All top-level declarations in exact source order |
| `pubIndex` | `Map<String, AstDeclId>` | $O(1)$ lookup from exported symbol name to its `DeclNode` |
| `pubExports` | `List<PubExport>` | Ordered list of `pub` declarations, export-only `pub import` barrels, and `pub { ... } := [alias] ...` spread re-exports |
| `imports` | `List<ImportEdge>` | Every `import "..."`, `{ ... } := [alias] import "..."`, and `pub import "..."` edge |

## Explicit Import Edges & `pub import` Barrel Forwarding

Every module import is recorded as a first-class `ImportEdge` (`modulePath`, binding name, selective names slice, and `isPub` flag):

- **Private imports (`m := import "core/io";` / `{ Int } := import "type/int";`):** Bind names in the importing module's local scope only; never leak into `pubIndex`.
- **Export-only barrel re-exports (`pub import "./sub";` / `pub import "./sub"<...>;`):** Forward `"./sub"`'s `pub` symbols, `pub` scoped extensions, and `pub impl`s to downstream importers with **zero local scope injection** inside the barrel file itself (preventing accidental local-helper collisions and keeping local dependencies explicit).
- **Selective & spread re-exports (`pub { Foo } := import "./sub";` / `pub { ... } := alias sub;`):** Forward selected or spread public symbols while enforcing Zero Silent Ambiguity collision and cycle checks (wildcard file-import spreads `[pub] { [...,] ... } := [alias] import "..."` are gated by the default-`.Deny` `noSpreadImport` lint rule unless explicitly opted into in `lite.lt`).
- **No heuristic source scanning:** Dependency discovery walks `m.imports` directly, eliminating fragile regex/text-scan import visitors.

## Cyclic Imports Without Multi-Pass Parsing

Because every parsed module already carries its complete `pubIndex` before typechecking begins, mutually recursive modules (`A` imports `B` and `B` imports `A`) require **no** pre-pass header parsing:

1. Module `A` and module `B` are each parsed once into `CacheSession.astList`.
2. When checking a declaration in `A` references `B.Foo`, [`check.lt`](lite://repo/lib/lite/compiler/check.lt) looks up `"Foo"` in `B.pubIndex` in $O(1)$ and resolves that single declaration on demand (`Unvisited -> Resolving -> Resolved`).
3. Valid cross-module cycles (mutually recursive functions, indirect references, interfaces) resolve cleanly; illegal infinite cycles (unboxed recursive value records, cyclic `alias` chains, cyclic constants) are caught deterministically by the `Resolving` state guard.

## Layer 2 Public Interface Hash ("Early Cutoff")

[`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) implements a 3-layer incremental cache directly over `LiteDecl`:

1. **Layer 1 (AST cache):** `sourceHash -> ModuleAst` (`astList` + `astIdByHash`). Unchanged files skip lexing and parsing entirely.
2. **Layer 2 (Public Interface Hash):** `computeInterfaceHash(m)` hashes **only** the canonical public surface of `m`:
   - Every `pub` declaration's kind, name, generic parameters, parameter/return/field `TypeNode` trees (serialized canonically via `appendCanonicalType`), and `pub import` / `pub ...` re-export edges.
   - Function bodies, local variables, private helpers, and comments are **excluded**.
   - When a developer edits only a function body inside module `B`, `B`'s `sourceHash` changes, but `B`'s `ifaceHash` remains identical—triggering an **early cutoff** (`CacheSession.earlyCutoffHits`) so dependents of `B` do not need re-checking.
3. **Layer 3 (Module Artifact Key):** `sourceHash + sorted(dep_iface_hashes) -> artifactKey` (`CachedCheckEntry`), cleanly invalidating downstream artifacts if and only if a dependency's public interface actually changed.

## Next Stage

Continue to [LiteCheck (Demand-Driven TypeCheck)](lite://doc/compiler/internals/lite-check) to see how `CheckSession` resolves types, contextual dots, interfaces, and LSP queries on top of `LiteDecl`.
