# Topic 028 — Sealed Enum Classes & Hierarchical ADTs

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during [Topic 005](./005-declarative-machine-sugar.md) review when observing that nested `state` declarations inside `machine` behave like an implicit **sealed class / hierarchical enum** (closed variant hierarchy where parent branches carry shared fields/behavior, child branches refine them, and `match` can match either super-variants or leaf variants).
- Explore first-class sealed enum classes / hierarchical ADTs in Lite (syntax, shared fields/methods, exhaustive nested matching, flat zero-cost tagged representation, and how `machine` states can lower to or unify with it under the First Rule of Thermo-Lite-Dynamics).
- Awaiting owner pick to open and design.
