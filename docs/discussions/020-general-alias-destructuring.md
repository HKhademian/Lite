# Topic 020 — General `alias` Destructuring

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Split out from Topic 016 so export-only visibility and `alias` destructuring are tracked independently.
- Explore uniform compile-time `alias` destructuring (`[pub] { A, B as C } := alias <target>;`) across module expressions (`import "./f"`, `import "./f"<Int>`, local `m`, `M: Module<Contract>`, `m.sub`, inline `module { ... }`) — and whether it should also apply to static type/enum scopes (`{ Red, Green } := alias Color;`).
- Awaiting owner pick to open and design.
