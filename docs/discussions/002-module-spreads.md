# Topic 002 — Named & Unnamed `module` Spreads

Status: **Locked & Reported to Coordinator (2026-12-06, scheduled for Wave 7)**.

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
- **Unaliased imports retired:** Owner noted that `[pub] ...import "./file2";` becomes the explicit (and sole) way to perform wildcard import / barrel re-export, retiring bare `[pub] import "./file2";`.
- **Private helper islands:** `[pub] ...module { ... };` falls out of the orthogonal matrix naturally — private helpers stay encapsulated inside the anonymous module block while its `pub` items spread out.
- **Collisions vs. Overrides:** Considered Option A (strict comptime error on every collision) vs. Option B (local explicit decl overrides flat spread). Owner chose **Option A** under Lite's Law 0 (*"collision means comptime error"*).
- **Diamond spreads:** When `A` and `B` both spread `Core.foo` and `C` spreads both `...A; ...B;`, owner confirmed `C.foo` resolves to the exact same canonical `Core.foo` — **no collision** (deduplicates cleanly).
- **Bare non-spread `module<T, U, V> { ... }` at file root:** Separated out as its own topic ([Topic 010](./010-file-level-parameterized-modules.md)) since it is file-root module syntax, not spread.

## Locked Specification

1. **Core Law — Pure Aliasing One Dot-Level Shallower**
   - `[pub] ...sub;` is semantically `[pub] X := alias sub.X;` for every `pub` symbol `X` of `sub` (direct reference to source; zero re-instantiation, zero copied storage/types, never touches `sub`'s private internals).
   - **Named spread (`S1`)** is pure 1-to-1 desugaring:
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
   - Bare `import "./f";` and `pub import "./f";` (without `...`, binding, or `{ ... }`) are retired in favor of `[pub] ...import "./f";`.

3. **Zero Silent Ambiguity (Collisions, Diamonds, & Cycles)**
   - **Every collision** between distinct declarations (spread vs. spread AND local decl vs. spread) is a **comptime error** citing `file:line` of both (zero silent shadowing/overrides).
   - **Diamond deduplication:** When multiple spreads reference the **exact same canonical source symbol** (`C.foo` → `Core.foo` via both `A.foo` and `B.foo`), deduplicate cleanly with no collision.
   - **Cycles:** Direct or transitive module spread cycles (`A` spreads `B`, `B` spreads `A`) are hard comptime errors citing the full `file:line` cycle chain.

4. **Extensions, `impl`s, & `Module<Contract>`**
   - **`pub` from `pub` only (reference to source):** `pub ...sub;` forwards `sub`'s `pub` scoped extensions & `pub impl`s as references to source (matching [Topic 007](./007-universal-alias-transparency.md)); private `...sub;` activates them only locally inside the enclosing module.
   - Spreading `sub` structurally satisfies `Module<Contract>` on the enclosing module; named `MyMod.sub` remains directly passable as `Module<Contract>`.

## Examples

```lite
// 1. Barrel re-export (replaces legacy `pub import`)
pub ...import "./shapes";

// 2. Named + spread (exposes both `geo.Circle` and `Circle`)
pub ...geo := import "./geometry";

// 3. Private helper island (helpers stay hidden, `pub` items spread out)
pub ...module {
    secretFactor := 42;
    pub compute := fn(x: Int): Int { x * secretFactor };
};

// 4. Composing inside a parameterized module
pub Engine := module<Storage: Module<StoreContract>> {
    pub ...Storage;
    pub run := fn(): Unit { ... };
};

// 5. Diamond dedup vs. distinct collision
// A spreads Core.foo, B spreads Core.foo -> C spreads ...A; ...B;  (OK: same canonical Core.foo)
// X defines pub bar, Y defines pub bar   -> Z spreads ...X; ...Y;  (COMPTIME ERROR with file:line of both)
```

## Follow-Up Topic Spawned

- [Topic 010 — File-Level Bare `module` / `module<T, U, V>`](./010-file-level-parameterized-modules.md).
