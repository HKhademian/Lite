# Compiler status and remaining backlog

The self-hosted Lite v2 compiler (`lib/lite/compiler/`) reaches a 3-generation self-hosting fixed point on **native C11** and **Direct `.wasm`**, with **LiteVM** (`.ltbc`) parity across the core language, inline/parameterized modules (`Plan 6`), stackless resumables & cooperative concurrency (`Plan 7 Stages C0–C5`), zero-magic `lib/lite/intrinsic/`-only intrinsics (`Plans 8–9`, `Plan 13`), full language/runtime completion (`Plan 10 Stages O0–O8`, `Plan 11`, `Plan 14`), and **unified value/type spreads (`...`), named embeds (`...base: Base;`), explicit `via` delegation, `defer`/`do` multi-headers, unified closure captures, 5-rule `try { ... }` panic capture, and `Module<...>` contracts (`Plan 12 Stages S0–S5`)**. See [implementation status](lite://doc/implementation-status), [Plan 12](lite://repo/docs/plans/type-spreads-and-composition-plan.md), and [memory and performance](lite://doc/memory-and-performance).

## Open tracked items & deferred horizons

- **Deferred composition & module horizons (`Plan 12` §5):**
  - `module → module` spreads (`pub ...subMod;` / `...sub: SubMod;`) — deferred pending shadowing, privacy, scoped-extension, and cycle review.
  - `Self` value receivers on `Module<Interface>` contracts — rejected in V1; `Self`-on-module semantics remain an open design discussion item.
  - Inherent `Base.op` forwarding on named embeds (`...base: Base;`) — unplanned future possibility only (V1 locks Option 1 shape/fields-only forwarding).
- **Deferred language & tooling backlog:**
  - Declarative `machine { ... }` sugar (`Plan 7 Stage C6`, [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md)).
  - Transitive `context(...)` overrides across third-party wrappers ([deferred contexts](lite://doc/deferred-contexts)).
  - Escaping/owning interface values (`fn(...): Stage`, `List<Stage>`) and open dynamic-linking ABI boundaries ([composition and interfaces](lite://doc/composition-and-interfaces)).
  - Supplementary-character diagnostic column alignment (code-point vs. UTF-16 offset edge case) and optional pure-Lite fixed-point decimal numerics.
