# Topic 007 — Universal `alias` Transparency Audit

Status: **Locked & Reported to Coordinator (2026-12-06)**.

## Origin & Motivation

Spawned from [Topic 001](./001-optional-scope-dot-syntax.md) when the owner emphasized that `alias` must be **completely transparent everywhere** — indistinguishable from its target, never detected or handled via per-use-case branches — while preserving its natural benefits (publicly re-exporting private symbols under a new name, and attaching specialized operations like `IVec2.myOp` directly onto `Vec<Int, 2>`).

## Repo Ground Truth & Flaws Found

Auditing `lib/lite/compiler/` and `docs/type-aliases.md` revealed substantial per-use-case fragmentation and real transparency leaks:

1. **Five split alias tables/pipelines instead of one canonical layer:**
   - **Checker** (`lib/lite/compiler/check.lt:6790-6855`): branches separately per target kind (module alias → module-template alias → type alias) across `localAliasTypes`, `localModAliases`, and `aliasInstCache`.
   - **Lowering** (`lib/lite/compiler/lower-types.lt:124-203`, `lib/lite/compiler/lower.lt:2711-2787`): maintains four separate maps (`typeAliases`, `fnAliasTarget`, `modImportAlias` with a 16-round fixed-point loop, and `symAliasModByKey`/`symAliasDeclByKey`) plus bespoke owner-expansion helpers (`collectGenericAliasOwners`, `expandAliasOwnerArgs`).
2. **`Coro` name-cloning leak (`check.lt:6186-6190`):** Instantiating a type `alias` to a `Coro` cloned its `TyDesc` and overwrote `aliasedCoro.name = d.name`, making the alias detectable instead of identical to its target.
3. **`Module` / `ModuleTemplate` name-wrapper leak (`check.lt:6813`, `check.lt:6845`):** Wrapped module aliases in a fresh `TyDesc { name = d.name, ... }` instead of resolving straight to the canonical module.
4. **Special-case "non-transitive `Alias.op`" rule (`docs/type-aliases.md:69-88`, `check.lt:5472-5539`):** Checked members attached to the *alias name* before unwrapping aliases, making `FVec2.x` behave differently from `Vec<Float, 2>.x` even inside `Vec`'s own defining module, and creating inconsistency with `myLib.TheirRec.extra` restrictions (`docs/type-operations.md:187-190`).

## Options & Opinions Considered

- **Extension scoping via aliases (`IVec2.myOp` vs. `MyVec.myOp`):**
  Owner walked through the exact two module-boundary cases:
  - In module `m` importing `{ IVec2, Vec } := import "math/vector"`: `IVec2.myOp := fn ...` and `Vec<Int, 2>.myOp := fn ...` are **identical** and both provide local `ivec2.myOp(...)` inside `m`.
  - When `m` declares `pub MyVec := alias IVec2;` and `pub MyVec.myOp := fn ...`: inside `m`, `myOp` works on `Vec<Int, 2>`, `IVec2`, and `MyVec`; outside `m`, `myOp` is invisible until a caller imports `m` or `{ MyVec } := import "m"`, at which point **all** `Vec<Int, 2>`, `IVec2`, and `MyVec` values in that caller gain `myOp`.
  - **Key insight:** This requires **zero** special-case `Alias.op` identity! Inherent vs. scoped extension depends **solely on the declaring module** (defining module of canonical type vs. external module `m`), and `{ MyVec } := import "m"` simply activates `m`'s `pub` extensions whose canonical target type matches `MyVec`'s canonical target (`Vec<Int, 2>`).
- **Private-target re-export (`pub U := alias T`):** Owner highlighted this as a first-class feature of transparent aliases — visibility checks the accessed binding `U`, never re-blocking because `T` is private (while `T`'s own private fields remain private).
- **Computed expressions & place aliases:** Owner firmly kept computed expressions (`alias (a + b)`) rejected ("locked in the dungeon") and place aliases (`alias s.field`, `alias arr[i]`) deferred.

## Locked Specification

1. **Single Transparency Law**
   - `alias` introduces only a lexical name (with its own scope and `pub`/private visibility) resolving identically to its canonical target — zero new type identity, zero new storage, zero new permissions, undetectable at compile time or runtime.
   - **Compiler unification:** Remove the `Coro` name-cloning leak (`check.lt:6186-6190`) and `Module`/`ModuleTemplate` wrapper-name `TyDesc` leaks (`check.lt:6813`, `check.lt:6845`); collapse the 5 split alias maps (`typeAliases`, `fnAliasTarget`, `modImportAlias`, `symAlias*`, `localAliasTypes`) into one unified canonical alias-resolution layer (preserving cycle detection for all alias chains).

2. **Type-Attached Operations & Extensions (`Alias.op` ≡ `Target.op`)**
   - Drop the special-case "non-transitive `Alias.op`" rule (`docs/type-aliases.md:87`, `check.lt:5472`).
   - `IVec2.myOp`, `Vec<Int, 2>.myOp`, and `MyVec.myOp` all attach to canonical target `Vec<Int, 2>`.
   - Inherent vs. scoped extension depends **only** on whether the declaration is in the canonical type's defining module vs. an external module `m`:
     - In defining module (`"math/vector"`) → inherent op (travels with `Vec<Int, 2>`).
     - In external module `m` → scoped extension owned by `m`; requires `pub` on `myOp` to export; invisible outside `m` until the caller imports `m` or selectively imports a `pub` symbol from `m` whose canonical type matches (e.g. `{ MyVec } := import "m"`), activating `m`'s matching `pub` extensions across all aliases and the underlying type (comptime error on collision).

3. **Private-Target Re-Export (`pub U := alias T`)**
   - Visibility checks the accessed binding `U` (so `pub U := alias T` intentionally re-exports private `T` under `U`).
   - Internal fields/members of `T` keep their own `pub`/private visibility; `var`/`mut` permissions are never upgraded.

4. **Target Boundaries**
   - **Included:** Any type expression, any named symbol (value/var/const, fn/generic fn, type, interface, module/parameterized module, qualified static symbol, chained aliases).
   - **Rejected:** Computed runtime expressions (`alias (a + b)`).
   - **Deferred:** Place aliases (`alias s.field`, `alias arr[i]`).

## Examples

```lite
// 1. Re-exporting a private symbol under a public name
// module m:
InternalHandle := record { pub id: Int; secret: Int; };
pub Handle := alias InternalHandle; // callers can use m.Handle and `.id`, NOT `.secret`

// 2. Specialized attachment via transparent alias (module `m`, external to `math/vector`)
{ IVec2, Vec } := import "math/vector"; // IVec2 := alias Vec<Int, 2>

IVec2.localHelper := fn(v: Self): Int { ... };         // private to m; identical to Vec<Int, 2>.localHelper
pub MyVec := alias IVec2;
pub MyVec.myOp := fn(v: Self): Int { ... };            // exported scoped extension in m

// Caller module `c`:
// Without importing `m`: vec.myOp() is NOT visible.
// With `{ MyVec } := import "m";`: myOp works on Vec<Int, 2>, IVec2, AND MyVec!
```
