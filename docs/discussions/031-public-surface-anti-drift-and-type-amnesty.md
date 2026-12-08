# Topic 031 — Public Surface Anti-Drift Guardrails & Baseline Type Amnesty

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Spawned per Owner review of Verifications' inaugural built-in/preloaded type surface audit and Manager's coordination recommendations.
- Three coupled language/compiler guardrail decisions (initial stub only — NOT scheduled for execution):
  1. **Baseline Type & Ghost Built-in Amnesty Disposition:** Explicit Owner Keep / Ratify / Rename / Purge decision on the 4 inaugural audit findings:
     - `Any` unauthorized compiler-hardcoded escape hatch (`check.lt:11166,2514`, `lower-types.lt:839`);
     - `Unknown` silent unresolved-type fallback leak (`check.lt:11246,2513`, `lsp.lt:1596`);
     - premature `pub Never` via `lib/$preload.lt` vs. `docs/never-and-unreachable-flow.md`;
     - ghost hardcoded names bypassing `$preload.lt` (`CompilerInt`/`CompilerBool`, `RawString`, `UInt`/`UInt8..64`, `Type` → `TY_ANY` at `check.lt:11166`);
     - plus target wave slot (**Wave 16.5 Hard Purge** vs. **Wave 17 `Topic 024`** vs. standalone).
  2. **Executable "Public Surface Snapshot" CI Gate:** Deterministic audit test (within `zero-magic-audit` / `compiler-hygiene-audit`) snapshotting all preloaded/built-in public types (`$preload.lt`, `lib/$preload.lt`, compiler-known type names), keywords, pragmas/attributes, and `#intrinsic` keys — failing CI on any unapproved surface change until ratified by Verifications + Owner.
  3. **Formal Mid-Wave "Scope-Deviation Ticket" Rule:** When a worker discovers an unforeseen requirement mid-wave (new intrinsic, ABI tweak, or extra type), pause that item and route a 5-line Deviation Ticket to Planner + Verifications before implementing (eliminating silent ad-hoc workarounds).
- Awaiting owner pick to open and design.
