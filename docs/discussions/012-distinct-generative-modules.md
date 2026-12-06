# Topic 012 — Generative Module Re-Instantiation (`distinct module`)

Status: **Locked & Reported to Coordinator (2026-12-06)**.

## Origin & Motivation

Spawned during [Topic 010](./010-file-level-parameterized-modules.md) from the clean `alias` vs. `distinct` duality already established on types:

| Declaration | Types | Modules |
|---|---|---|
| **Same identity (applicative reuse)** | `T2 := alias T1;` | `mod2 := alias mod1;` |
| **Fresh identity (generative clone)** | `T3 := distinct T1;` | `mod3 := distinct mod1;` |
| **Bare `:=` (ambiguous)** | `T4 := T1;` *(rejected)* | `mod4 := mod1;` *(rejected)* |

## Repo Ground Truth

Parameterized module instantiation (`instantiateModuleTemplate` in `lib/lite/compiler/check.lt:6184`) already synthesizes independent module instances (fresh nominal types, comptime constants, and static `var`/`mut` globals) keyed applicatively by `(templateDefId, canonicalComptimeArgs)`. `distinct` on modules reuses that exact instantiation machinery with a fresh generative identity key `(distinctSiteId, sourceDefId, canonicalComptimeArgs)`.

## Options & Opinions Considered

- **Core mental model (Copy-Paste Law):** Owner confirmed that `modB := distinct modA;` behaves **identically to manually copy-pasting `modA.lt` to a fresh file `modB.lt`** — shallow to `modA`'s own body and non-transitive across external `import`s (if `modA` wants a per-instance fresh copy of a dependency, `modA` writes `pool := distinct import "ds/pool";` explicitly inside itself, supporting recursive `distinct` inside `distinct`).
- **Cross-instance nominal types:** Strictly incompatible (`modB.State != modA.State`), with no implicit conversion or magic `cast` — aligned with `distinct` types and preventing accidental handle mix-ups across module instances.
- **Zero special treatment for `#intrinsic` or `#extern`:** Initially considered banning `distinct` on modules containing `#intrinsic`, then owner rejected any attribute-specific special-casing (First Rule of Thermo-Lite-Dynamics) — `#intrinsic` and `#extern` inside a `distinct` module simply follow their normal attribute/FFI rules.
- **Generic `M: Module<Contract>` specialization:** Confirmed that inside a generic `module<M: Module<C>>` or `fn<M: Module<C>>`, `fn<mod1> != fn<mod2>` and multiple `distinct M` sites inside each specialization mint independent compile-time static module instances (keyed per `(enclosingSpecialization, distinctSiteId)` — never runtime heap allocations per call).

## Locked Specification

1. **Copy-Paste Generative Law**
   - `distinct` / `distinct<...>` on a module mints a fresh compile-time module identity keyed by `(enclosingSpecialization, distinctSiteId, sourceDefId, canonicalComptimeArgs)`.
   - **Fresh per `distinct` instance:**
     1. Static `var`/`mut` globals declared directly in `modA` (independent storage).
     2. Nominal types declared directly in `modA` (`modB.State != modA.State`, strictly incompatible, zero magic `cast`).
     3. Inline submodules declared directly inside `modA`'s body (and any nested `distinct` declarations inside `modA`, composing recursively).
     4. Functions, type-attached operations, and `impl`s declared in `modA` (re-bound to `modB`'s fresh types and storage).
   - **Shared (non-transitive across external `import`s):** External `import` dependencies of `modA` (e.g. `Int`, `String`, `core/io`, `ds/pool`) stay shared unless `modA` itself explicitly writes `distinct import "..."`.

2. **Full `alias` / `distinct` Symmetry**
   - Concrete clones: `modA := distinct mod1;`, `modB := distinct import "./counter";`, `modC := distinct mod2<String>;`, `modD := distinct import "./solver"<MyType, String, MyVal>;` (with `import "p"<...>` ≡ `(import "p")<...>` per [Topic 010](./010-file-level-parameterized-modules.md)).
   - Generative parameterized templates & phantom parameters:
     - `Cache := distinct<Domain: Type> import "./cache";` defines a fresh generative template family where `alias Cache<Users>` reuses the same `Cache<Users>` instance across files, `Cache<Users> != Cache<Orders>`, and `distinct Cache<Users>` mints a fresh one-off clone.
   - Generic `M: Module<Contract>`: `distinct M` inside `module<M: Module<C>>` or `fn<M: Module<C>>` mints a fresh compile-time module per `(enclosingSpecialization, distinctSiteId)` (`fn<mod1> != fn<mod2>`, multiple `distinct M` declarations inside the same body are distinct from each other and from `M`).
   - Bare `mod := mod1;` / `mod := mod2<Int>;` without `alias` or `distinct` stays **rejected**.

3. **Zero Special Cases (`#intrinsic`, `#extern`, Access Policies, Contracts, Spreads)**
   - `#intrinsic` and `#extern` inside a `distinct` module follow their exact normal attribute/FFI rules (no special-case ban).
   - Access/capability policies (`restrictPaths`, `grants` in `lite.lt`) follow normal rules: cloning an allowed module never leaks its path-scoped capabilities to the caller, and callers cannot `distinct import` a restricted path they cannot already `import`.
   - `Module<Contract>`: `modB` satisfies every `Module<Contract>` that `modA` satisfies (with `Self` = `modB`, per [Topic 003](./003-self-semantics-and-module-contracts.md)).
   - Spreads: `pub ...sub := distinct import "./counter";` desugars normally to `pub sub := distinct import "./counter"; pub ...sub;` (with `noSpreadImport` lint applying uniformly to file-import spreads per [Topics 002 & 004](./002-module-spreads.md)).

## Examples

```lite
// 1. Independent counter instances & phantom-parameterized Cache family
c1 := distinct import "./counter";
c2 := distinct import "./counter";
// c1 and c2 have completely separate static storage and nominal types (c1.Handle != c2.Handle)

pub Cache := distinct<Domain: Type> import "./cache";
UserCache  := alias Cache<Users>;    // applicative reuse of Cache<Users>
OrderCache := alias Cache<Orders>;   // distinct from UserCache!
TempCache  := distinct Cache<Users>; // fresh one-off clone

// 2. Multiple independent clones inside a generic Module<Contract>
DualCounter := module<M: Module<CounterContract>> {
    left  := distinct M;
    right := distinct M;
    pub nextLeft  := fn(): Int { left.next() };
    pub nextRight := fn(): Int { right.next() };
};

// 3. Per-specialization generative clone inside a generic function
runIsolated := fn<M: Module<CounterContract>>(): Int {
    local := distinct M; // compile-time fresh per (specialization, site); fn<mod1> != fn<mod2>
    local.next() + local.next()
};
```
