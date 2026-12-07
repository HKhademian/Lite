# Topic 024 — Full Compiler Source Code Smell Audit Wave (`Wave 17`)

Status: **Scheduled (`Wave 17` — Post-Wave-16, Pre-Plan-17)**.

## Origin & Motivation

Requested by the project owner to perform a comprehensive, no-mercy forensic audit and cleanup across all of `lib/lite/compiler/**` and related `lib/` boundary layers once Waves 12–16 (`Topic 011: 11A–11D`, `Topic 014`, `Topic 015`, `Topic 018`) land, ensuring the post-demagic compiler is clean, minimal, and free of hidden coverups before **Plan 17 (Docs Overhaul)** and release.

## Owner Baseline Observation (`58b45511` → `deedb066`)

Across Waves 5–11, despite removing hardcoded special cases and shifting constructs to general rules/sugar, compiler source size and generated binaries grew monotonically on every single promote:
- `lib/lite/compiler/*.lt`: `63,839` → **`79,153` LOC (`+24.0%`)** — led by `check.lt` (`21,327` LOC) and `lower*.lt` (`25,789` LOC).
- `bootstrap/compiler.wasm`: `3,327,376` B → **`4,050,376` B (`+21.7%`)**.
- `bootstrap/compiler.c`: `22,484,235` B → **`27,247,885` B (`+21.2%`)**, pushing 3-gen C11 promote to `~65s` and Direct `.wasm` to `~22s`.

Therefore, **Wave 17 is not just a stylistic refactor — it has an explicit net-shrinkage and speed target** across compiler source LOC, generated `compiler.wasm` / `compiler.c` size, and compile/bootstrap time.

## Mandatory 6-Axis Audit Checklist

1. **Duplicate support & parallel code paths:** legacy fallback paths, duplicate parsing/checking/lowering/codegen handlers, half-migrated old-vs-new branches.
2. **Hidden coverups & hardcoded magic:** remaining hardcoded symbol/type/attribute/method string comparisons, ad-hoc bypasses, synthetic fallbacks, and implicit special cases violating the **First Rule of Thermo-Lite-Dynamics** or **Law 0 (Zero Silent Ambiguity)**.
3. **Cyclic dependencies & layering violations:** circular imports/workarounds, Layer-0 (`lib/lite/intrinsic/`) upward leaks, frontend/sema/lowering/backend boundary leaks.
4. **Redundant / ad-hoc reimplementations:** copy-pasted utilities or local reimplementations of canonical compiler/stdlib helpers (maps, string builders, type formatters, AST walkers, etc.).
5. **General code smells:** dead code, unreachable branches, swallowed errors, fragile magic indices/offsets, inconsistent invariants across `C11` / Direct `.wasm` / `LiteVM` backends, and oversized functions (`> 250` lines).
6. **Binary size, source LOC & compile-time bloat (net shrinkage target):**
   - Profile the top contributors to `compiler.wasm` and `compiler.c` size (largest emitted functions, duplicated generic monomorphizations, unreachable stdlib/compiler functions still lowered/emitted, redundant drop/copy/bounds/frame-spill codegen, missing `opt.lt` DCE / copy-prop / helper factoring).
   - Profile `--timings` hot passes to eliminate quadratic scans and redundant AST/type walks driving long compile/bootstrap times.
   - Measure net **Before vs. After** shrinkage in `lib/lite/compiler/*.lt` LOC, `bootstrap/compiler.wasm` bytes, `bootstrap/compiler.c` bytes, and 3-gen promote wall-clock time.

## Scheduled Two-Phase Execution Protocol (`Wave 17`)

- **Standing Pre-Wave-17 Tracking (Waves 12–16):** Every wave closeout (`11A`, `11B`, `11C`, `Wave 15`, `Wave 16`) must report net `lib/lite/compiler/*.lt` LOC delta alongside `compiler.wasm` / `compiler.c` byte deltas and 3-gen times — flagging any unexpected growth on deletion waves (`11A–11D`).
- **Trigger:** Begins **only after Wave 16 (`Topic 018`) closes** (do not audit prematurely before Waves 12–16 delete the known bypasses).
- **Phase 17A — Parallel Read-Only Forensic Audit (6 targeted auditors, killed immediately on report):**
  1. *Frontend & Tooling:* `ast.lt`, `lexer.lt`, `parser.lt`, `format.lt`, `lint.lt`, `cache.lt`, `access.lt`
  2. *Sema & LSP:* `check.lt` (`21.3k` LOC), `lsp.lt`, `intrinsics.lt`, `driver.lt`
  3. *Lowering, Coro & Opt:* `lower.lt`, `lower-types.lt`, `lower-expr.lt`, `lower-stmt.lt`, `lower-call.lt`, `lower-coro.lt`, `opt.lt`, `validate.lt`, `lmir.lt`
  4. *3-Backend Parity:* `emit-c.lt`, `emit-wasm.lt`, `emit-wasm-frame.lt`, `emit-wasm-rt.lt`, `lvm.lt`, `lvm-rt.lt`
  5. *Layering & `lib/` Boundaries:* `lib/lite/intrinsic/**`, `lib/type/**`, `lib/core/**`, `tools/src/**`
  6. *Binary Size & Compile-Time Profiler:* inspect `compiler.wasm` / `compiler.c` section & per-function size breakdown, monomorphization bloat, unreachable lowered decls, and `--timings` bottlenecks.
- **Phase 17B — Prioritized Cleanup, Shrinkage, Audit Guards & Bootstrap Promote:**
  - Synthesize one file-and-symbol cleanup & size-reduction plan (escalate any subtle semantic/policy findings to Planner → Discussion first).
  - Execute atomic cleanup & optimization stages on `main`, codify permanent regression guards in `zero-magic-audit.test.lts` & `compiler-hygiene-audit.test.lts`, and close with a 3-gen C11 + Direct `.wasm` cross-bootstrap promote + verified net-shrinkage Before vs. After telemetry ahead of **Plan 17 (Docs Overhaul)**.
