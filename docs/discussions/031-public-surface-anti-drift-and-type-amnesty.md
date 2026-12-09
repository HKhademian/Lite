# Topic 031 — Public Surface Anti-Drift Guardrails, Baseline Type Amnesty & Soundness Audit

Status: **Locked & Reported (2026-12-09 — Owner Accepted & Handed Over to Planner, Verifications, QA Auditor & Ledger)**.

## Background
Spawned from Verifications' inaugural built-in/preloaded type surface audit (2026-12-08) and live verification against `lib/lite/compiler/check.lt`, `lib/lite/compiler/lower-types.lt`, and `lib/$preload.lt`. *(Note: bare `Type` → `TY_ANY` was already fixed in Wave 15 at `check.lt:11986-11990`.)*

---

## Pillar 1 — Baseline Type & Ghost Built-In Amnesty Disposition (**LOCKED**)

1. **`Any` — HARD PURGE (Zero Unsound Escape Hatch):**
   - Delete hardcoded `"Any"` from `resolveAstNamedType` (`check.lt:11985`), `check.lt`, and `lower-types.lt` (`934, 994, 1446`). TypeScript-style unsound bidirectional `any` is strictly forbidden in Lite.
   - Neither `Any` nor `Unknown` exists in `lib/$preload.lt`.
   - *(Future note: If Lite ever adds an opt-in sound open tagged union `(typeId, payload)` later, it will live outside `$preload.lt` with zero RTTI cost if unused, narrowing-only via `if x: T` / `match`, and named `Any` — with descriptive `Dynamic` alias — never unsound `any`, and `Unknown` stays undefined.)*
2. **`Unknown` / Undefined Type Names — HARD SOUNDNESS FIX (Preserving Order-Independent Scope Visibility!):**
   - `resolveAstNamedType` (`check.lt:12080`) MUST emit a hard compile error (`unknown type '<name>'`) and return `TY_ERROR` — never silently returning `TY_UNKNOWN` (which currently allows `x: Unknown = 42` or any misspelled type name to compile silently!).
   - **Order-independent ("parallel-like") comptime scope invariant:** All compile-time declarations in a scope (module-level AND local block declarations) share equal visibility at any point in that scope (neither top-down nor bottom-up). `resolveAstNamedType` MUST only emit `unknown type '<name>'` after checking all pre-registered declarations in enclosing/module/imported scopes so forward and mutually recursive declarations in the same scope continue to resolve cleanly.
   - Internal checker sentinel `TY_UNKNOWN` must never be reachable as a user type name (and may be renamed `TY_UNINFERRED` for clarity).
3. **Ghost Hardcoded Names (`CompilerInt`, `CompilerBool`, `RawString`, `UInt`/`UInt8..64`) — HARD PURGE:**
   - Delete non-existent/legacy ghost names (`CompilerInt`, `CompilerBool`, `UInt`, `UInt8`, `UInt16`, `UInt32`, `UInt64`) completely from `check.lt` and `lower-types.lt`.
   - The minimal Layer 0 compiler types (`RawBool`, `RawInt`, `RawUnit`, `RawPtr<T>`, `RawString`, `IntegerBits<N>`, `UnsignedIntegerBits<N>`, `FloatBits<N>`, `Coro<Y, In, R>`, `Never`) MUST live strictly inside `lib/lite/intrinsic/` (gated by `Capability.IntrinsicImport`) and be resolved through normal declarations/imports — **never** hardcoded as magic global keywords in `resolveAstNamedType`.
4. **Public `Never` — FORMALLY RATIFIED (Minimal 4-Rule Contract):**
   - Officially ratified as Lite's preloaded uninhabited bottom type (distinct from 1-value `Unit`), declared **once** via `#intrinsic(.Type.Never)` in `lib/lite/intrinsic/primitives.lt` and re-exported cleanly through `lib/$preload.lt` — **removing** the hardcoded `"Never"` string branch in `resolveAstNamedType` (`check.lt:11991`).
   - **Ratified Minimal Contract (aligned in `docs/never-and-unreachable-flow.md`):**
     1. **1-way bottom coercion (`Never -> T`):** Any `Never`-typed expression satisfies any expected value type `T` (`x: Int = if bad { fatal("...") } else { n }`). Reverse `T -> Never` (including implicit `Unit` return) is always a compile error (`fn(): Never` is a compile-time proof that no path returns normally).
     2. **Union identity:** `Never | T` and `T | Never` normalize to `T` (meaning either control reaches the point with `T` or never arrives).
     3. **Uninhabited & non-constructible:** `0` possible values, `byteSize == 0`, does NOT implement `Init` (`zeroInit<Never>()` is rejected), and statements following a `Never` expression are unreachable (dead-code warning / omitted in codegen).
     4. **Valid public uses:** Diverging helpers (`trap()`, `compileError()`, `fatal()`, `todo()`), infinite daemon loops (`fn(): Never { loop true { ... } }`), infallible generic/associated error contracts (`T ! Never` with 0-byte niche), and non-terminating streams (`Gen<Int, Never>`). Broader algebra (e.g. `&` intersection) remains deferred.

---

## Pillar 2 — Executable "Public Surface Snapshot" CI Gate (**LOCKED**)

Add a deterministic audit test inside `zero-magic-audit` / `compiler-hygiene-audit` enforcing:
1. **Exact Golden Snapshot:**
   - Every `pub` symbol & `pub default` transitively exposed by `lib/$preload.lt`.
   - Every keyword / contextual keyword recognized by `parser.lt`.
   - Every built-in attribute / pragma in `lib/lite/intrinsic/attrs.lt`.
2. **`IntrinsicId` Ratchet & Mandatory Documentation:**
   - Every `IntrinsicId` variant in `lib/lite/intrinsic/id.lt` MUST carry a doc comment.
   - A hard ratchet counter alarms / fails CI on **any increase** in total `IntrinsicId` count until intentionally updated and ratified by Verifications + Owner.
3. **No Ghost Hardcoded Names Guard:**
   - Fail CI if any unapproved hardcoded type name (`"Any"`, `"CompilerInt"`, `"CompilerBool"`, `"RawString"`, `"UInt"`, `"UInt8..64"`, etc.) appears in `resolveAstNamedType` or `lower-types.lt`.
- Any intentional change to the snapshotted public surfaces requires updating the golden snapshot AND recording ratification in `.agents/ledger/surface-ledger.md`.

---

## Pillar 3 — Formal Mid-Wave "Scope-Deviation Ticket" Rule (**LOCKED**)

Whenever a worker discovers an unforeseen requirement mid-wave (new `#intrinsic`, new public type, syntax tweak, or ABI change not in the approved plan):
- **Hard Rule:** Workers MUST NEVER invent ad-hoc workarounds or add unapproved public symbols/intrinsics.
- **Process:** Pause that stage item and route a **5-line Deviation Ticket** (`Wave/Stage`, `Need`, `Why uncovered`, `Minimal proposed change`, `Public surface / ABI impact`) to **Planner + Verifications** (and escalate to **Owner** whenever public surface or language philosophy is touched) before implementing.

---

## Pillar 4 — Owner-Mandated Full Compiler Soundness Scan (**DISPATCHED**)

- Per Owner directive (2026-12-09), **QA Auditor** is tasked with a comprehensive adversarial soundness audit across `lib/lite/compiler/` (`check.lt`, `lower*.lt`, `emit-*.lt`, `lmir.lt`) to uncover **any other grave unsoundness holes** — not just `"Any"` / `TY_UNKNOWN`, including silent permissive fallbacks in `typesCompatible`, unresolved-member/method silent passes, unchecked casts/coercions, missing `mut`/`var` enforcement, or unsound lowering/codegen assumptions.
- **Target Wave Slot:** Recommended for **Wave 16.5 (`020 + 002 Hard Purge`)** (or split cleanly with Wave 17 `Topic 024` for any broader QA Auditor findings).
