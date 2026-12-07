# Topic 002 — Named & Unnamed `module` Spreads

Status: **Locked & Reported to Coordinator (2026-12-06; amended post-`71c243e1` to restore export-only `pub import "path";` barrels + default-`.Deny` `noSpreadImport` lint rule)**.

> **Post-Topic-020 Hard Purge Notice (2026-12-07):** Per [Topic 020](./020-general-alias-destructuring.md), **all** module-spread statement forms below (`[pub] ...sub;`, `[pub] ...sub := alias other;`, `[pub] ...sub := import "./sub";`, `[pub] ...sub := module { ... };`, `[pub] ...import "./sub";`, `[pub] ...module { ... };`, `[pub] ...comptime if ...;`) are **hard-purged** (zero dual-parsing) and replaced by the single unified `[pub] { ... } := [alias] <Target>;` syntax (preserving the same pure-aliasing, Law 0 collision, diamond-deduplication, cycle-rejection, `pub import "path";` re-barrel, and `noSpreadImport` lint semantics). Historical Topic 002 specification retained below for audit history.

## Origin & Motivation

Deferred out of Plan 12 V1 (`docs/composition-and-interfaces.md:146`), module spreads bring Lite's uniform `...` composition model to compile-time modules — combining the clarity of flat `interface`/`record` spreads and named embedded `record` spreads without hidden inheritance or storage duplication.

## Repo Ground Truth

- Flat `record`/`interface` spreads (`[pub] ...Base;`) and named embedded `record` spreads (`[pub] ...base: Base;`) already exist (`docs/records.md:153-183`, `docs/composition-and-interfaces.md:136`).
- Modules are pure compile-time namespaces (`import`, inline `module { ... }`, parameterized `module<...> { ... }`, `M: Module<Contract>`, and file roots) with zero runtime representation (`docs/modules-and-packages.md:409-416`).
- Previously, bare `pub import "./shapes";` (and bare `import "./file2";`) existed as an ad-hoc wildcard barrel form separate from `...`.

## Options & Opinions Considered

- **Named spread syntax (`S1` vs. `S2`):**
  - Considered `S1` (`pub ...sub := alias subMod;` / `pub ...sub := import "./sub";` / `pub ...sub := module { ... };`) vs. `S2` (`pub ...sub: subMod;`).
  - Owner chose **S1** as far more readable — and spotted the key simplification: **`S1` is pure 1-to-1 desugaring** onto `[pub] sub := <...>; [pub] ...sub;`!
- **Core semantic law:** Owner crystallized the entire feature into one sentence:
  > *"A spread just makes dot-level access one level shallower — that's it. So it is aliasing, not re-instantiating — there is no need to think about private storages."*
- **Barrel re-exports vs. local-scope wildcard pollution (Amendment after `71c243e1`):**
  - During Wave 7 Stage M1b (`71c243e1`), retiring `pub import "type/resumable";` caused `lib/core/coro.lt` (and `lib/type/collection.lt`) to collapse `pub import` + explicit `{ Step } := import` into `pub ...import "type/resumable";`.
  - Owner flagged this as a critical regression: `pub ...import` injects **all** of the imported module's `pub` symbols into the receiving module's **local scope**, hiding local dependencies (`Step`, `List`, `Map`) and causing fragile collisions between local private helpers and future upstream `pub` exports.
  - Owner locked **Solution 1**: restore `pub import "path";` strictly as an **export-only re-barrel** (zero local scope injection; bare non-`pub` `import "path";` stays rejected), keep `[pub] ...target;` / `[pub] ...named := ...;` as valid generalized module spread, and add a **default-`.Deny` lint rule (`noSpreadImport`)** blocking `[pub] ...[named :=] import "..."` unless a project explicitly opts in via `lite.lt` ([Topic 004](./004-formatter-and-linter-policy.md)). Generalizing export-only re-export syntax is queued as [Topic 016](./016-export-only-visibility-and-alias-destructuring.md).
- **Private helper islands:** `[pub] ...module { ... };` falls out of the orthogonal matrix naturally — private helpers stay encapsulated inside the anonymous module block while its `pub` items spread out.
- **Collisions vs. Overrides:** Considered Option A (strict comptime error on every collision) vs. Option B (local explicit decl overrides flat spread). Owner chose **Option A** under Lite's Law 0 (*"collision means comptime error"*).
- **Diamond spreads:** When `A` and `B` both spread `Core.foo` and `C` spreads both `...A; ...B;`, owner confirmed `C.foo` resolves to the exact same canonical `Core.foo` — **no collision** (deduplicates cleanly).
- **Bare non-spread `module<T, U, V> { ... }` at file root:** Separated out as its own topic ([Topic 010](./010-file-level-parameterized-modules.md)) since it is file-root module syntax, not spread.

## Locked Specification

1. **Core Law — Pure Aliasing One Dot-Level Shallower**
   - `[pub] ...sub;` is semantically `[pub] X := alias sub.X;` for every `pub` symbol `X` of `sub` (direct reference to source; zero re-instantiation, zero copied storage/types, never touches `sub`'s private internals).
   - **Named spread (`S1` — superseded/unified by [Topic 020](./020-general-alias-destructuring.md)):**
     Under Topic 020's single universal alias grammar, `[pub] { ... } := alias <Target>;` and two-line `[pub] sub := alias <Target>; [pub] { ... } := alias sub;` unify all alias spreads (modules, imports, enums, types, and runtime places) with zero special `...sub :=` form. Historical `S1` desugaring retained for reference:
     ```lite
     [pub] ...sub := <alias subMod | import "./sub" | module { ... }>;
     // identical to:
     [pub] sub := <alias subMod | import "./sub" | module { ... }>;
     [pub] ...sub;
     ```
   - With `pub`, both `sub` and its spread `pub` symbols/extensions/`impl`s are exported as references to source; without `pub`, both stay private to the enclosing module.

2. **Full Orthogonal Composition Matrix**

   | Origin | Named, Not Spread | Unnamed, Flat Spread | Named + Spread *(pure sugar)* |
   |---|---|---|---|
   | **Import** | `[pub] m := import "./f";` | `[pub] ...import "./f";` | `[pub] ...m := import "./f";` |
   | **Alias / Ref** | `[pub] m := alias other;` | `[pub] ...other;` / `...other<A>;` / `...M;` | `[pub] ...m := alias other;` |
   | **Local `module`** | `[pub] m := module { ... };` | `[pub] ...module { ... };` *(private helper island)* | `[pub] ...m := module { ... };` |
   | **Generic `module<T, U>`** | `[pub] m := module<T, U> { ... };` | **Error** — must supply args (`...m<Int, Float>;`) | **Error** — use `[pub] ...inst := alias m<Int, Float>;` |

   - Works uniformly in inline `module { ... }`, parameterized `module<...> { ... }` (including `M: Module<Contract>` and specialized `subT<...>`), and file-root modules.
   - **Export-only re-barrel vs. spread import (Post-`71c243e1` Amendment):**
     - `pub import "path";` is **restored** strictly as a file-level **export-only re-barrel** (forwards `"path"`'s `pub` symbols, `pub` scoped extensions, and `pub impl`s to downstream consumers with **zero local scope injection**). Bare non-`pub` `import "path";` remains **rejected**.
     - `[pub] ...import "path";` and `[pub] ...named := import "path";` remain valid generalized language syntax (injecting into local scope + re-exporting when `pub`), **gated by a default-`.Deny` lint rule (`noSpreadImport`)** in `LintConfig` so wildcard local-scope pollution is prevented by default unless a project opts in via `lite.lt` ([Topic 004](./004-formatter-and-linter-policy.md)).
     - In-file module spreads (`[pub] ...module { ... };` helper islands, `[pub] ...Storage;` on `M: Module<Contract>`, `[pub] ...subMod;`) remain allowed by default.

3. **Zero Silent Ambiguity (Collisions, Diamonds, & Cycles)**
   - **Every collision** between distinct declarations (spread vs. spread AND local decl vs. spread) is a **comptime error** citing `file:line` of both (zero silent shadowing/overrides).
   - **Diamond deduplication:** When multiple spreads reference the **exact same canonical source symbol** (`C.foo` → `Core.foo` via both `A.foo` and `B.foo`), deduplicate cleanly with no collision.
   - **Cycles:** Direct or transitive module spread cycles (`A` spreads `B`, `B` spreads `A`) are hard comptime errors citing the full `file:line` cycle chain.

4. **Extensions, `impl`s, & `Module<Contract>`**
   - **`pub` from `pub` only (reference to source):** `pub ...sub;` forwards `sub`'s `pub` scoped extensions & `pub impl`s as references to source (matching [Topic 007](./007-universal-alias-transparency.md)); private `...sub;` activates them only locally inside the enclosing module.
   - Spreading `sub` structurally satisfies `Module<Contract>` on the enclosing module; named `MyMod.sub` remains directly passable as `Module<Contract>`.

## Examples

```lite
// 1. Export-only barrel re-export (zero local scope pollution!)
pub import "type/resumable";
{ Step } := import "type/resumable"; // explicit local dependency

// 2. Wildcard spread import (valid syntax, `.Deny` by default via `ws.lint.noSpreadImport`; opt-in via `lite.lt`)
// pub ...import "./shapes";
// pub ...geo := import "./geometry";

// 3. Private helper island (in-file spread — allowed by default; helpers stay hidden, `pub` items spread out)
pub ...module {
    secretFactor := 42;
    pub compute := fn(x: Int): Int { x * secretFactor };
};

// 4. Composing inside a parameterized module (in-file spread — allowed by default)
pub Engine := module<Storage: Module<StoreContract>> {
    pub ...Storage;
    pub run := fn(): Unit { ... };
};

// 5. Diamond dedup vs. distinct collision
// A spreads Core.foo, B spreads Core.foo -> C spreads ...A; ...B;  (OK: same canonical Core.foo)
// X defines pub bar, Y defines pub bar   -> Z spreads ...X; ...Y;  (COMPTIME ERROR with file:line of both)
```

## Follow-Up Topics Spawned

- [Topic 010 — File-Level Bare `module` / `module<T, U, V>`](./010-file-level-parameterized-modules.md).
- [Topic 016 — Export-Only Visibility & `alias` Destructuring](./016-export-only-visibility-and-alias-destructuring.md).
