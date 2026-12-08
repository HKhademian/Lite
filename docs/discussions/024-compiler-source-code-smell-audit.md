# Topic 024 — Full Compiler Source Code Smell Audit Wave (`Wave 17`)

Status: **Scheduled (`Wave 17` — Post-Wave-16, Pre-Plan-17)**.

## Origin & Motivation

Requested by the project owner to perform a comprehensive, no-mercy forensic audit and cleanup across all of `lib/lite/compiler/**` and related `lib/` boundary layers once Waves 12–16 (`Topic 011: 11A–11D`, `Topic 014`, `Topic 015`, `Topic 018`) land, ensuring the post-demagic compiler is clean, minimal, and free of hidden coverups before **Plan 17 (Docs Overhaul)** and release.

## Owner Baseline Observation (`54c44dc0` V0.6 → `deedb066` 11A.1)

Pulling all 45 historical bootstrap promotes exposed **two distinct multipliers** (`1.90× LOC × 1.63× codegen density = 3.09×` WASM growth):
- **`lib/lite/compiler/*.lt`:** `41,736` (`V0.6`) → `63,839` (`K7`) → **`79,153` LOC (`+89.7%` total)** — led by `check.lt` (`21,327` LOC) and `lower*.lt` (`25,789` LOC).
- **`bootstrap/compiler.wasm`:** `1.31 MB` (`31.4 B/LOC`) → `1.74 MB` (`O2.3`, `31.4 B/LOC`) → `2.37 MB` (`O6`, **`40.7 B/LOC`**) → `2.89 MB` (`Migration Seed #4`, LOC dropped `-646` while WASM jumped `+515 KB` to **`50.1 B/LOC`**) → `3.16 MB` (`Shadow Stack`, **`52.2 B/LOC`**) → **`4.05 MB` (`deedb066`, `94.8%` Code across `2,334` functions; `62` functions `>= 10 KB` take `937 KB`)**.
- **`bootstrap/compiler.c`:** `9.57 MB` → **`27.25 MB` (`411.6k` lines)**, pushing 3-gen C11 promote to `~65s` and Direct `.wasm` to `~22s`.
- **Concrete forensic hotspots already confirmed at `deedb066`:**
  1. **Unrolled field-by-field struct zero/drop/copy bloat:** plain init/reset routines like `resetTransientState` (`2,369` C lines) and `newMultiRootCheckSession` (`2,324` C lines) explode because every field is unrolled inline instead of bulk `memset`/shared helper calls.
  2. **Per-type generic collection monomorphization (`+515 KB` jump at `Migration Seed #4`):** `List<T>` / `Map<K, V>` / `Set<T>` duplicate full push/grow/hash/rehash bodies across every concrete compiler AST/sema type.
  3. **Inlined/unrolled hot kernels & shadow-stack frame overhead:** e.g., `sha256Compress` (`2,237` C lines), `encodeRtCpToByte` (`2,177` C lines), plus linear-memory frame prologues/epilogues (`+272 KB` at Plan 15).
  4. **Wave 12 (`11A`, `4a69be19`) deletion-wave flag:** net `+571` LOC (`79,609`), `+24.9 KB` WASM (`4,070,823` B, `51.14 B/LOC`), `+160 KB` C (`27.38 MB`), and **3-gen `.wasm` `+4.58s` (`22.14s → 26.72s`, `+20.7%`) / C11 `+6.17s` (`64.41s → 70.58s`)** — profile `computeReachableDecls` AST traversal overhead in Phase 17A Auditor #6.
  5. **19 hand-written Enum↔Tag switch tables (~400+ LOC + 9 bespoke `Tag*` wrapper structs) in `lib/lite/vm/lvm-codec.lt` & `lib/lite/compiler/lmir.lt`:** `valKindToTag`/`tagToValKind`, `opKindToTag`/`tagToOpKind`, `simdLaneFromTag`, `lmirTypeKindToTag`/`tagToLmirTypeKind`, `lmirExprKindToTag`/`tagToLmirExprKind`, `lmirBinaryOpToTag`/`tagToLmirBinaryOp`, `lmirUnaryOpToTag`/`tagToLmirUnaryOp`, `lmirStmtKindToTag`/`tagToLmirStmtKind`, `inlinePolicyToTag`/`tagToInlinePolicy`, `lmirEffectToTag`/`tagToLmirEffect` — delete all 19 post-Wave-15 in favor of `e.value` / `Type<E>.from(tag)` (with explicit `enum : Int` values for `.ltbc`/`.lmir` wire stability), plus audit all manual `Enum → String` (`*ToName`/`*ToString`) switches across `lib/lite/` replaceable by `e.name`.
  6. **Wave 13 (`11B`, `eb3a3901`) & Wave 13.5 (`2c30f6cb`) checked-op inline proof:** `11B` pushed `compiler.wasm` `4.07 → 4.90 MB` (`+829 KB`, `60.88 B/LOC`, down from `8.25 MB` peak), `compiler.c` `27.38 → 34.87 MB`, 3-gen C11 `70.6s → 79.0s` / `.wasm` `26.7s → 31.1s`; Wave 13.5 slashed `lib/type/{int,uint,float,ops,simd}.lt` **`-1,294` LOC (`-44.2%`)** while `compiler.wasm` stayed `4.94 MB` (`59.69 B/LOC`, `82,843` LOC after 56-file multi-line fmt), proving the `+829 KB` WASM / `+7.5 MB` C jump is almost entirely inline `OvfTuple` overflow checks — prime target for Topic 026 Track 1 (`26A.4`) and Wave 17 Auditor #6 (`opt.lt` range elimination + shared trap outlining).
  7. **Wave 13.5 Manager Audit Follow-Ups (Owner-Confirmed for Wave 17):** (a) Add proper non-block expression/signature line-wrapping & same-line `if ... { ... } else { ... }` handling to `format.lt` (cleaning up remaining `5,258` >120-char lines across `lib/`); (b) enforce net binary & 3-gen compile-time shrinkage as a **hard blocking exit gate** in Wave 17.
  8. **Wave 14 (`11C`, `076994fa`) pure-Lite `String` & zero-magic indexing/iteration/literals/formatting telemetry (`2c30f6cb → 076994fa`):** `lib/lite/compiler/*.lt`: `82,843 → 82,857` LOC (`+14`), `compiler.wasm`: `4.94 → 5.27 MB` (`+328 KB`, `63.64 B/LOC`), `compiler.c`: `35.15 → 36.83 MB` (`+1.68 MB`), 3-gen C11 `80.8s → 92.0s`, Direct `.wasm` `32.7s → 36.9s` — immediately targeted by Wave 14.5 (`Topic 026 Track 1`, hard gate `compiler.c <= 12 MB`, `compiler.wasm <= 2.8 MB`).

### Cumulative Shrinkage Targets (Post-Waves 12–15 + Wave 17)
- **Compiler source LOC:** `79.2k` → **`~62k–68k` LOC** (`-15%` to `-22%`).
- **`bootstrap/compiler.wasm`:** `4.05 MB` (`51.2 B/LOC`) → **`~2.4–2.9 MB`** (`~36–41 B/LOC`, `-28%` to `-40%`).
- **`bootstrap/compiler.c`:** `27.25 MB` → **`~16–19 MB`** (`-30%` to `-41%`).
- **3-gen bootstrap time:** **`-25%` to `-40%`** (`~65s → ~38–48s` C11; `~22s → ~13–16s` Direct `.wasm`).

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
  6. *Binary Size & Compile-Time Profiler:* inspect `compiler.wasm` / `compiler.c` section & per-function size breakdown, **specifically auditing** (a) field-by-field unrolled struct zero/drop/copy codegen (`resetTransientState` `2,369` C lines, `newMultiRootCheckSession` `2,324` C lines), (b) per-type `List`/`Map`/`Set` monomorphization duplication vs. pointer-erased shared cores, (c) unreachable lowered decls & shadow-stack frame spills (`opt.lt` post-inline DCE/copy-prop/drop-stub merging), and (d) `--timings` bottlenecks.
- **Phase 17B — Prioritized Cleanup, Shrinkage, Audit Guards & Bootstrap Promote:**
  - Synthesize one file-and-symbol cleanup & size-reduction plan (escalate any subtle semantic/policy findings to Planner → Discussion first).
  - Execute atomic cleanup & optimization stages on `main`, codify permanent regression guards in `zero-magic-audit.test.lts` & `compiler-hygiene-audit.test.lts`, and close with a 3-gen C11 + Direct `.wasm` cross-bootstrap promote + verified net-shrinkage Before vs. After telemetry ahead of **Plan 17 (Docs Overhaul)**.
