# Topic 011 — Full Compiler Zero-Special-Cases Audit

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Requested by owner during [Topic 003](./003-self-semantics-and-module-contracts.md) to systematically audit all compiler source code (`lib/lite/compiler/`) for any remaining ad-hoc special-case support or hidden magic.
- Mandate: core types, built-in attributes, `#intrinsic`, Meta structures, `self`/`Self`, `alias`, optional-scope `.sym`, and module spreads must all have defined shapes and uniform automatic resolution — purge all special cases.
