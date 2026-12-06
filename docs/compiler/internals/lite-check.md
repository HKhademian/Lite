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

- **Contextual dot resolution:** `.Variant` enum literals, `.Some(v)` / `.None` options, `.ok`/`.err` fallibles, and `.staticMethod(...)` calls resolve against the expected `CheckTypeId` flowing from annotations, return types, record fields, call parameters, and `match` subjects.
- **Unified `0..N` comptime & default type parameters:** Records, aliases, distinct types, enums, interfaces, and parameterized modules share one `0..N` comptime parameter model with trailing/dependent default type arguments (`Gen<Y, R = Unit>`, `Pair<T, U = T>`) and memoized specialization caching.
- **Type-owned operations & computed properties:** Methods attached via `T.method := fn(...)` and computed `property` declarations (`get` / `set`) resolve through the canonical owner type without global namespace pollution; `Type.bitSize` / `byteSize` / `byteAlign` and `Enum.name` / `value` are declared in [`lib/internal/meta.lt`](lite://repo/lib/lite/intrinsic/meta.lt) (re-exported by [`lib/type/meta.lt`](lite://repo/lib/type/meta.lt)) and computed from resolved `TyDesc` layouts.
- **Transitive interface graph & unified `impl` monomorphization:** Directed `impl` edges (`source -> target`) are traversed via bounded BFS (`implGraphReaches`) for all `Type<Iface>` generic bounds, operator desugaring, and user `Iterable`/`Iterator` `loop expr as x` iteration.
- **Zero-exception `lib/internal/` `#intrinsic` boundary & canonical identity:** All `#intrinsic` and `#intrinsic #protected` declarations are strictly confined to `lib/internal/` (verified against `isKnownIntrinsicDecl`), `import "internal/..."` is restricted to `lib/internal/`, `lib/type/`, and `lib/core/`, and intrinsic layout resolution keys on canonical stdlib/internal declaration identity so shadowed user names under empty `$preload` never collide.

## Direct LSP Integration

[`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) runs directly on top of `CheckSession` and `CacheSession` with zero duplicate parser or typechecker logic:

- Virtual in-memory editor buffers override disk files via `check.setVirtualFile(mut sess, path, text)`.
- `--hover LINE:COL`, `--definition LINE:COL`, `--complete LINE:COL`, and `--rename LINE:COL:NEWNAME` query the exact same `ModuleAst` token offsets and `CheckSession` symbol tables used by compilation.

## Next Stage

Continue to [LiteMIR (Typed IR)](lite://doc/compiler/internals/lite-mir) to see how checked modules lower into strict structured LiteMIR, Selective ANF, and Lite-aware semantic optimization passes.
