# LiteCheck — Demand-Driven TypeChecker & LSP Engine

**Owning sources:** [`lib/lite/compiler/check.lt`](lite://repo/lib/lite/compiler/check.lt), [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt)  
**CLI entrypoints:** `./bin/lite check <file>`, `./bin/lite check --lsp`, `--hover`, `--definition`, `--complete`, `--rename`

`LiteCheck` performs semantic analysis over parsed `ModuleAst` arenas using a single flat `CheckSession` that supports both full project checking and fast demand-driven stdlib checking.

## Active vs. Demand-Driven Checking (`CheckMode`)

[`check.lt`](lite://repo/lib/lite/compiler/check.lt) distinguishes active user code from library/dependency modules via `CheckMode`:

```lite
pub CheckMode := enum {
    ActiveAll;
    DemandOnly;
};
```

- **`ActiveAll` (entry module & active project files):** Checks every declaration and top-level statement in the module so unused helpers, dead branches, and private typos still report diagnostics.
- **`DemandOnly` (`lib/*` standard library & external dependencies):** Only parses the module's `LiteDecl` index up front and typechecks the exact declarations actually referenced by the active project. Importing `type/string` or `core/file` pays only for the operations the program uses rather than checking the entire stdlib on every compile.

## Per-Declaration Demand Cycle Resolution

Every top-level declaration transitions through three explicit states during resolution:

```text
Unvisited  ──▶  Resolving  ──▶  Resolved
```

- Entering a declaration sets it to `Resolving`, registers its nominal shell (`TyDesc` in `CheckSession.types`), resolves its signature/fields, and marks it `Resolved`.
- Re-entering a `Resolving` nominal type for a valid recursive reference (e.g., `List<Node>`, function recursion, interface method signature) succeeds immediately using the registered `CheckTypeId`.
- Re-entering a `Resolving` value alias, constant initializer, or unboxed inline value record reports a precise cycle diagnostic instead of overflowing the stack.

## Flat Semantic Type Arena (`TyKind` & `TyDesc`)

All semantic types live in `CheckSession.types: List<TyDesc>`, addressed by `CheckTypeId := alias Int`:

- Scalars & primitives: `Unit`, `Bool`, `Int`, `UInt`, `Float`, `String`, `Never`, `Any`
- Containers & views: `List`, `Slice`, `Map`, `Set`, `Option`, `Tuple`, `Array`
- Algebraic & nominal types: `Union`, `Fallible` (`T ! E`), `Fn`, `Record`, `Enum`, `Interface`, `Distinct`, `Module`, `Property`, `TypeParam`

Compound types store their member/field spans in flat parallel lists on `CheckSession` (`childStart`/`childCount`, `fieldNamesStart`/`fieldTypesStart`/`fieldCount`), mirroring the zero-pointer arena design of [LiteAST](lite://doc/compiler/internals/lite-ast).

## Key Semantic Resolutions

- **Contextual dot resolution:** `.Variant` enum literals, `.Some(v)` / `.None` options, and `.staticMethod(...)` calls resolve against the expected `CheckTypeId` flowing from annotations, return types, record fields, call parameters, and `match` subjects.
- **Type-owned operations & computed properties:** Methods attached via `T.method := fn(...)` and computed `property` declarations (`get` / `set`) resolve through the canonical owner type without global namespace pollution.
- **Interface conformance & operator desugaring:** `impl T as Plus<R, O>`, `Index<K, V>`, `IndexMut<K, V>`, `Equatable`, `Comparable`, `Copy`, `Drop`, and user-defined interfaces are checked structurally against interface method signatures and recorded for lowering into [LiteMIR](lite://doc/compiler/internals/lite-mir).
- **Visibility & `#intrinsic` boundary:** `#intrinsic` declarations are enforced strictly inside `lib/internal/` (`lib/type/*` and `lib/core/*` consumers only) and rejected in user modules.

## Direct LSP Integration

[`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) runs directly on top of `CheckSession` and `CacheSession` with zero duplicate parser or typechecker logic:

- Virtual in-memory editor buffers override disk files via `check.setVirtualFile(mut sess, path, text)`.
- `--hover LINE:COL`, `--definition LINE:COL`, `--complete LINE:COL`, and `--rename LINE:COL:NEWNAME` query the exact same `ModuleAst` token offsets and `CheckSession` symbol tables used by compilation.

## Next Stage

Continue to [LiteMIR (Typed IR)](lite://doc/compiler/internals/lite-mir) to see how checked modules lower into strict structured LiteMIR, Selective ANF, and Lite-aware semantic optimization passes.
