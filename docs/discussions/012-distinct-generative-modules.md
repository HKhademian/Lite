# Topic 012 — Generative Module Re-Instantiation (`distinct module`)

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during [Topic 010](./010-file-level-parameterized-modules.md) from the clean `alias` vs. `distinct` duality on modules:
  - `alias` / `alias<...>` = applicative reuse (same module identity, shared static storage, identical nominal types).
  - `distinct` / `distinct<...>` = generative re-instantiation (`mod3 := distinct mod1;`, `mod4 := distinct mod2<String>;`, `mod8 := distinct import "modPath";`, `mod9 := distinct<T> import "modPath"<MyType, T, MyVal>;`, including phantom type parameters like `Cache := distinct<Domain: Type> import "./cache";`).
- Awaiting owner pick to specify exact semantics (fresh nominal type identities, separate static storage, `cast` / `Module<Contract>` interaction, and lowering).
