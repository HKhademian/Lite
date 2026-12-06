# Topic 006 — Attribute Metadata & Declaration Model

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during [Topic 001](./001-optional-scope-dot-syntax.md) upon discovering that built-in attributes (`#intrinsic`, `#inline`, etc.) currently bypass normal typed checking via ad-hoc AST branches in `check.lt` and `intrinsics.lt`.
- Define a uniform typed declaration & metadata model for all attributes (built-in and user-defined), with zero per-attribute special cases.
- **Owner note captured during Topic 001:** Omitting `(...)` on an attribute (e.g. `#inline`) should automatically use its parameter tuple's default values whenever all tuple fields have defaults defined.
