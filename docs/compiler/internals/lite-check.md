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

- Scalars & primitives: `Unit`, `Bool`, `Int`, `UInt` (internal tag for `UnsignedInt*`), `Float`, `String`, `Never` (plus internal unresolved-error sentinel)
- Containers & views: `List`, `Slice`, `Map`, `Set`, `Tuple`, `Array`
- Algebraic & nominal types: `Union`, `Fn`, `Record`, `Enum` (covering `Option<T>` and `Result<T, E>` via `RawOption` / `RawResult` with zero compiler-special `TyKind`), `Interface`, `Distinct`, `Module`, `Property`, `TypeParam`

Compound types store their member/field spans in flat parallel lists on `CheckSession` (`childStart`/`childCount`, `fieldNamesStart`/`fieldTypesStart`/`fieldCount`), mirroring the zero-pointer arena design of [LiteAST](lite://doc/compiler/internals/lite-ast).

## Key Semantic Resolutions

- **Generalized optional-scope `[Scope].symbol` & typed `#inline`/`#intrinsic`:** Leading-dot `.Variant` enum literals, `.Some(v)` / `.None` options, `.ok`/`.err` fallibles, static constants, static factories, scoped extensions, and active context-metadata scopes (`.fn`, `.value`, `.result`, `.count`, `.index`, `.item`, `.collected`) resolve over the unified scope set derived from the expected `CheckTypeId` (transparent `alias`, nominal `distinct` boundary, flattened unions, no-import-needed when expected type sets scope) with `file:line` ambiguity diagnostics and zero silent fallthrough. Both `#inline(mode: InlineMode = .Hint)` and `#intrinsic(id: IntrinsicId)` resolve through standard typed expression checking (`#inline(.Always/.Never/.Hint)`, `#intrinsic(.X)`), and bare-type marker attributes (`#Packed`, `#Overlap`, `#Sealed`, `#NoNiche`, `#Pure`, or custom `#MyMarker`) typecheck uniformly via `impl Type<Attr> as Attribute<...>`.
- **Unified `0..N` comptime & default type parameters:** Records, aliases, distinct types, enums, interfaces, and parameterized modules share one `0..N` comptime parameter model with trailing/dependent default type arguments (`Gen<Y, R = Unit>`, `Pair<T, U = T>`), memoized specialization caching, and strict rejection of omitted required generic arguments (`x: List;`, `t: Type;`).
- **Universal sugarability, `Type<T>` singletons & computed properties:** Methods attached via `T.method := fn(...)` and computed `property` declarations (`get` / `set` / `modify`) are sugarable on instance values strictly when their first parameter is canonical `T`/`mut T`/`var T`; non-sugarable static members, `#Sealed` meta category contracts (`Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, `Interface`), exact `EnumValue<E>`, `Type<T>.*` layout/count reflection (`Type<T>.{bitSize,byteSize,byteAlign,name}`, `Type<E>.{variantCount,from}`, `Type<R>.fieldCount`, `Type<Tup>.length`, `Type<U>.variantCount`, `Type<Arr>.length`), and external attribute queries (`Type<Foo>.#A`, `Type<Foo>.hasAttr<Type<Marker>>()`) resolve through `Type<T>` in [`lib/lite/intrinsic/meta.lt`](lite://repo/lib/lite/intrinsic/meta.lt) / [`lib/type/meta.lt`](lite://repo/lib/type/meta.lt) with zero legacy string switches. Instance `Enum.{name, value}` remain available on enum values.
- **Transitive interface graph, uniform visibility & unified `impl` monomorphization:** Directed `impl` edges (`source -> target`) are traversed via bounded BFS (`implGraphReaches`) for all `Type<Iface>` generic bounds, operator desugaring, and user `Iterable`/`Iterator` `loop expr as x` iteration. Interface members use uniform `pub` vs non-`pub` visibility plus `#Sealed` interfaces, and every compiler-recognized lifecycle/sugar/literal hook dispatches strictly on canonical `IntrinsicId` (`lib/lite/intrinsic/id.lt`) rather than bare interface names.
- **Manifest capability grants, zero-external-import `lib/lite/intrinsic/`, value `comptime` & `default` sugar bindings:** All `#intrinsic(.X)` declarations live exclusively inside [`lib/lite/intrinsic/`](lite://repo/lib/lite/intrinsic) (`0` external imports), governed symmetrically by manifest `restrictPaths` and `grants` in [`lib/lite.lt`](lite://repo/lib/lite.lt) (`lib/lite/compiler/access.lt`). Value-level `fn(comptime x: T)` parameters evaluate at call sites with `Unit` comptime-block evaporation and pure-Lite `compileError`, double-staged `From*Literal` contracts (`lib/type/literal.lt`) enable compile-time domain parsing (`Email`, `Byte` bounds, `Distinct<Base>` propagation), and parameterized `pub default [<...>] Concrete as Interface;` bindings in [`lib/$preload.lt`](lite://repo/lib/$preload.lt) or module scope govern all unconstrained literals and type-position sugars (`[T; N]`, `[T]`, `T?`, `T!`, `gen`, `task`) with zero hardcoded `lib/type/*` fallbacks.

## Direct LSP Integration

[`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) runs directly on top of `CheckSession` and `CacheSession` with zero duplicate parser or typechecker logic:

- Virtual in-memory editor buffers override disk files via `check.setVirtualFile(mut sess, path, text)`.
- `--hover LINE:COL`, `--definition LINE:COL`, `--complete LINE:COL`, and `--rename LINE:COL:NEWNAME` query the exact same `ModuleAst` token offsets and `CheckSession` symbol tables used by compilation.

## Next Stage

Continue to [LiteMIR (Typed IR)](lite://doc/compiler/internals/lite-mir) to see how checked modules lower into strict structured LiteMIR, Selective ANF, and Lite-aware semantic optimization passes.
