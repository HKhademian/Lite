# Topic 024 — Full Compiler Source Code Smell Audit Wave (`Wave 17`)

Status: **Scheduled (`Wave 17` — Post-Wave-16, Pre-Plan-17)**.

## Origin & Motivation

Requested by the project owner to perform a comprehensive, no-mercy forensic audit and cleanup across all of `lib/lite/compiler/**` and related `lib/` boundary layers once Waves 12–16 (`Topic 011: 11A–11D`, `Topic 014`, `Topic 015`, `Topic 018`) land, ensuring the post-demagic compiler is clean, minimal, and free of hidden coverups before **Plan 17 (Docs Overhaul)** and release.

## Mandatory 5-Axis Audit Checklist

1. **Duplicate support & parallel code paths:** legacy fallback paths, duplicate parsing/checking/lowering/codegen handlers, half-migrated old-vs-new branches.
2. **Hidden coverups & hardcoded magic:** remaining hardcoded symbol/type/attribute/method string comparisons, ad-hoc bypasses, synthetic fallbacks, and implicit special cases violating the **First Rule of Thermo-Lite-Dynamics** or **Law 0 (Zero Silent Ambiguity)**.
3. **Cyclic dependencies & layering violations:** circular imports/workarounds, Layer-0 (`lib/lite/intrinsic/`) upward leaks, frontend/sema/lowering/backend boundary leaks.
4. **Redundant / ad-hoc reimplementations:** copy-pasted utilities or local reimplementations of canonical compiler/stdlib helpers (maps, string builders, type formatters, AST walkers, etc.).
5. **General code smells:** dead code, unreachable branches, swallowed errors, fragile magic indices/offsets, inconsistent invariants across `C11` / Direct `.wasm` / `LiteVM` backends, and oversized functions (`> 250` lines).

## Scheduled Two-Phase Execution Protocol (`Wave 17`)

- **Trigger:** Begins **only after Wave 16 (`Topic 018`) closes** (do not audit prematurely before Waves 12–16 delete the known bypasses).
- **Phase 17A — Parallel Read-Only Forensic Audit (5 targeted auditors, killed immediately on report):**
  1. *Frontend & Tooling:* `ast.lt`, `lexer.lt`, `parser.lt`, `format.lt`, `lint.lt`, `cache.lt`, `access.lt`
  2. *Sema & LSP:* `check.lt`, `lsp.lt`, `intrinsics.lt`, `driver.lt`
  3. *Lowering, Coro & Opt:* `lower.lt`, `lower-types.lt`, `lower-expr.lt`, `lower-stmt.lt`, `lower-call.lt`, `lower-coro.lt`, `opt.lt`, `validate.lt`, `lmir.lt`
  4. *3-Backend Parity:* `emit-c.lt`, `emit-wasm.lt`, `emit-wasm-frame.lt`, `emit-wasm-rt.lt`, `lvm.lt`, `lvm-rt.lt`
  5. *Layering & `lib/` Boundaries:* `lib/lite/intrinsic/**`, `lib/type/**`, `lib/core/**`, `tools/src/**`
- **Phase 17B — Prioritized Cleanup, Audit Guards & Bootstrap Promote:**
  - Synthesize one file-and-symbol cleanup plan (escalate any subtle semantic/policy findings to Planner → Discussion first).
  - Execute atomic cleanup stages on `main`, codify permanent regression guards in `zero-magic-audit.test.lts` & `compiler-hygiene-audit.test.lts`, and close with a 3-gen C11 + Direct `.wasm` cross-bootstrap promote + Before vs. After LOC / binary size / compile-time telemetry ahead of **Plan 17 (Docs Overhaul)**.
