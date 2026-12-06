# Topic 015 — Bare `Type` Attributes (Post-Topic-014)

Status: **Queued (blocked on Topic 014 — awaiting owner pick)**.

## Initial Queue Scope
- Spawned during [Topic 006](./006-attribute-metadata-and-declarations.md) after locking P1 (`#expr` takes a `comptime` value implementing `Attribute<Target>`).
- Revisit whether `#AttrType` (a bare `Type` implementing `Attribute` rather than an instance value) should also be supported (P2), once [Topic 014 (Type-Level vs. Instance-Level Interface Contracts)](./014-type-vs-instance-interface-contracts.md) settles the exact boundary between `Type` and `Instance` contracts.
