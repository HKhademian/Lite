# Topic 014 — Type-Level vs. Instance-Level Interface Contracts

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during [Topic 006](./006-attribute-metadata-and-declarations.md):
  - `Module` can implement/satisfy an interface contract (`Module<Contract>`), and `Type` can too as its own contract (not its instance).
  - How should Lite differentiate — or unify — contracts on compile-time `Module`/`Type` entities vs. runtime memory-map instances (where instances are pure memory maps while logic is pure code stored and accessible directly or via instance dot-access sugar)?
- Awaiting owner pick to open and design.
