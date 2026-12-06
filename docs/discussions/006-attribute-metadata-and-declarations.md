# Topic 006 — Attribute Metadata & Declaration Model

Status: **Locked & Reported to Coordinator (2026-12-06)**.

## Origin & Motivation

Spawned during [Topic 001](./001-optional-scope-dot-syntax.md) upon discovering that all 10 built-in attributes (`intrinsic`, `extern`, `export`, `packed`, `overlap`, `align`, `sealed`, `no_niche`, `inline`, `pure`) were hardcoded string constants in `lib/lite/compiler/ast.lt:17-27` with ad-hoc checks scattered across `check.lt`.

Owner mandate (**First Rule of Thermo-Lite-Dynamics**): **zero per-attribute special support** — built-in and user-defined attributes alike have defined Lite shapes, obey standard visibility/scoping/aliasing rules, and operate via one uniform compile-time rule.

## Repo Ground Truth & Flaws Found

1. **Hardcoded attribute names (`ast.lt:17-27`):** All 10 built-ins existed only as string constants in the compiler rather than declared Lite types/values with typed parameter schemas.
2. **Ad-hoc per-attribute validation (`check.lt`):** Target eligibility (`fn`, `record`, `interface`, `field`, …), duplicate detection, and argument shapes were manually coded per attribute instead of checked against a uniform `Attribute` contract.
3. **No user-defined attributes or uniform metadata query:** User code could not define typed attributes, reuse pre-configured comptime attribute values, or query attached attributes via Scope Meta / `@tag`.

## Options & Opinions Considered

- **Dedicated `attribute` keyword (Shape A) vs. `distinct` tuple/record + `Attribute` interface (Shape C) vs. Universal `#expr` (P1):**
  - Owner chose **P1 (pure single-rule `#expr` for V1)**: `#expr` evaluates a `comptime` **value** whose type implements the `#intrinsic` `Attribute<Target>` interface — unifying constants, enums, tuples, functions, static factories, reusable comptime instances (`#myRoute`), and parenthesized record literals (`#(Route { ... })`) with zero type-to-value magic and clean value-vs-type separation.
  - Bare `Type` attachment (P2 — e.g. `#AttrType` as sugar for `#(AttrType {})`) is explicitly deferred to [Topic 015](./015-bare-type-attributes-post-014.md), pending [Topic 014 (Type-Level vs. Instance-Level Interface Contracts)](./014-type-vs-instance-interface-contracts.md).
- **No implicit function auto-calling:** Bare function symbols evaluate to function values (`fn(...): Route`), which do not implement `Attribute`, so calling a function/factory always requires explicit `(...)` (`#makeRoute()`, `#Route.get("/users")`).
- **Brace disambiguation after `#`:** Just like `if x { ... }` and `loop x { ... }`, a `{ ... }` after `#` starts the attached declaration's body (`record #packed { ... }`, `fn() #pure { ... }`), never an unparenthesized record literal. Inline record literals wrap in parens: `#(Route { ... })`.
- **Direct return (`R2`) vs. `Option` (`R1`) for `.#Attr`:** Owner chose **R2** (direct `Attr` value when attached, comptime error when absent) because attributes are static compile-time metadata on code; `Option` everywhere is too dynamic. Generic reflection uses `.tryGetAttr<Attr>()` / `.hasAttr<Attr>()` / `.listAttrOf<Attr>()` / `.attrs`.
- **Attachment vs. Query syntax:**
  - Attachment (`#expr`): dot chains (`#mod.http`, `#mod.http.route`, `#mod.http.route.path`, `#Route.get("/users")`) require **no** parens.
  - Query (`[scope].#...`): unqualified `[scope].#Route.path` needs no parens; qualified paths use `[scope].#(mod.Route).path` so the parser cleanly distinguishes where the attribute type path ends and field access begins.
- **Placement:** Allow both **leading `#...`** before declarations and Lite's existing **declaration-attached `#...`**, with linter and formatter placement rules (`.Preserve` / `.Leading` / `.Inline`) matching `imports`, `fileDoc`, and `module<...>;`.
- **V1 vs. future effects:** V1 is pure `comptime` metadata + validation + Meta/`@tag`/`.#(...)` inspection; user-defined attribute alterations, decorators, and runtime effects are queued as [Topic 013](./013-attribute-alterations-decorators-and-effects.md).

## Locked Specification

1. **Universal `#expr` Rule (P1 — Pure Single Rule, Zero Special Cases)**
   - **Attachment (`#expr`):** Evaluates a `comptime` expression whose resulting **value** has type `A` implementing the `#intrinsic` `Attribute<Target>` interface (validated against the attached declaration's target kind).
   - Works identically for every Lite expression producing an `Attribute` value:
     - Comptime constants / marker values: `pub packed := Packed {};` → `record #packed { ... }`; `myRoute: Route = { ... };` → `fn(...) #myRoute { ... }`
     - Enum variants: `#modA.enumB.selectC`, `#Inline.Always`
     - Function / static factory / tuple constructor calls: `#inline(.Always)`, `#inline()`, `#Route.get("/users")`, `#align(16)`, `#extern("lite_host", "...")`, `#intrinsic(.TypeRawString)`
     - Parenthesized inline record literals / complex expressions: `#(Route { method = .Get, path = "/users" })`
   - **No hidden function auto-calling and no bare `Type`-to-value magic in V1:** Bare `#fnName` evaluates to a function value and bare `#Route` evaluates to a `Type` — neither implements `Attribute`, so both are rejected cleanly at compile time. *(Bare `Type` attachment is revisited in [Topic 015](./015-bare-type-attributes-post-014.md) after [Topic 014](./014-type-vs-instance-interface-contracts.md).)*
   - **Brace disambiguation:** A `{ ... }` after `#` starts the declaration's own body (`record #packed { ... }`, `fn() #pure { ... }`), matching `if` / `loop` / `match`. Dot chains (`#mod.http.route`, `#Route.get("/users")`) require no parens; parens `#(...)` are needed only when disambiguating an inline brace literal or complex expression.

2. **All Built-In Attributes Declared in Stdlib (Zero Hardcoded Compiler Magic)**
   - All 10 built-in compiler attributes (`intrinsic`, `inline`, `packed`, `overlap`, `align`, `extern`, `export`, `sealed`, `no_niche`, `pure`) are declared with explicit typed shapes in `lib/lite/intrinsic/attrs.lt` using `#intrinsic(.AttrX)` and `impl ... as Attribute<Target>`, exposed via `$preload.lt` (`#intrinsic` gated by `Capability.IntrinsicDecl`).
   - Marker attributes (`packed`, `overlap`, `sealed`, `no_niche`, `pure`) are ordinary `comptime` values (`pub packed := Packed {};`), so bare `#packed` works with zero special rules.
   - Parameterized built-ins (`align`, `extern`, `export`, `intrinsic`, `inline`) are ordinary `comptime` constructors / values (note: in `lib/lite/intrinsic/meta.lt`, `InlineMode` can list `Hint;` first or use `mode: InlineMode = .Hint` on `inline(mode: InlineMode = .Hint)`; bare `#inline` works if `inline` is a `comptime` value `Inline.Hint` or via `#inline()`).
   - **First Rule of Thermo-Lite-Dynamics:** Visibility, lexical/module resolution, and `alias` behave identically on attributes as on every other symbol in Lite.

3. **Multiplicity & Placement**
   - **Multiplicity:** Unique per declaration by default (attaching the same attribute type `A` twice → comptime error). Attributes opt into repeatability via `RepeatableAttribute` (queried via `.listAttrOf<A>()`).
   - **Placement:** Both **leading `#...`** (before a declaration) and Lite's existing **declaration-attached `#...`** (`fn(...) #... { ... }`, `record #... { ... }`, `@tag module<T> #...;`) are allowed, with linter & formatter placement rules (`.Preserve` / `.Leading` / `.Inline`).

4. **Universal `@tag` + Scope Meta `.#(...)` Query Sugar**
   - Every construct in Lite (`module` including file-level `@myMod module<T> #...;`, `fn`, `record`, `enum`, `union`, `interface`, `distinct`, `loop`, `if`, `{ ... }`) is prefix `@tag`-gable and exposes compile-time Scope Meta.
   - **Direct query sugar:**
     - `[scope].#AttrType` ≡ `@resolvedScope.getAttr<AttrType>()`
     - `[scope].#(mod.AttrType)` ≡ `@resolvedScope.getAttr<mod.AttrType>()` *(parens disambiguate qualified/generic attribute type paths from trailing field access `.field`)*
     - Where `[scope]` is optional (current construct's Meta), `@tag` (enclosing tagged construct's Meta), or any named compile-time entity (`MyMod`, `MyRec`, `myFn`, …).
     - Returns the `comptime` `AttrType` value directly when attached (`myFn.#Route.path`), or a **comptime error** when absent.
   - **Full Scope Meta attribute API (for generic/advanced reflection):**
     - `.getAttr<A>()` — direct `A` (or comptime error if absent)
     - `.tryGetAttr<A>()` / `.hasAttr<A>()` — optional / presence checks on generic `T: Type`
     - `.listAttrOf<A>()` — all instances of a repeatable attribute `A`
     - `.attrs` — compile-time collection of all attached attributes on that scope/declaration

5. **V1 Scope (Pure Comptime Metadata)**
   - All attribute expressions evaluate strictly at `comptime` with zero runtime footprint, providing typed metadata, target/multiplicity validation, and Meta/`@tag`/`.#(...)`/tooling (`docgen`, `lsp`) visibility.

## Examples

```lite
// 1. User-defined record attribute + factory + reusable comptime instance
pub Route := record {
    pub method: HttpMethod = .Get;
    pub path: String;
};
pub impl Route as Attribute<Function>;
pub Route.get := fn(path: String): Self { Route { method = .Get, =path } };

usersRoute: Route = { method = .Get, path = "/users" };

// Attachment forms (all evaluate to a comptime value implementing Attribute<Function>):
getUsers   := fn(req: Req): Resp #usersRoute { ... };
createUser := fn(req: Req): Resp #(Route { method = .Post, path = "/users" }) { ... };
health     := fn(req: Req): Resp #Route.get("/health") { ... };

// Leading placement also allowed (governed by fmt/lint rules):
#Route.get("/ping")
ping := fn(req: Req): Resp { ... };

// 2. Tagged file-level module with attribute & current-scope `.#` query
@apiMod module<T: Type> #version("1.0") #http.tag(.Public);

ver := .#Version.text;              // current-scope Meta query (by attribute Type)
pubFlag := @apiMod.#(http.Tag);     // qualified attribute type query
path := getUsers.#Route.path;       // external Meta query -> "/users"

// 3. Built-in marker & parameterized attributes in lib/lite/intrinsic/attrs.lt
pub Packed := record {} #intrinsic(.AttrPacked);
pub impl Packed as Attribute<Record>;
pub packed := Packed {};            // comptime value -> `record #packed { ... }` works with zero magic!
```

## Follow-Up Topics Spawned

- [Topic 013 — Attribute Alterations, Decorators & Runtime Effects](./013-attribute-alterations-decorators-and-effects.md).
- [Topic 014 — Type-Level vs. Instance-Level Interface Contracts](./014-type-vs-instance-interface-contracts.md).
- [Topic 015 — Bare `Type` Attributes (Post-Topic-014)](./015-bare-type-attributes-post-014.md).
