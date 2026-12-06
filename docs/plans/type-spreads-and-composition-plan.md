# Lite Unified Type & Value Spreads (`...`), Embedded Composition & Language Polish Plan (`Plan 12`)

Status: **Completed, 2026-12-06 (`Plan 12`, `Stages S0–S5`, `Steps S0.1–S5.3`, `Gates S0–S5` — all stages implemented, verified across C11, Direct `.wasm`, and LiteVM with 0 emitter edits in `S1–S4`, and 3-generation bootstrap seeds promoted)**.

This plan specifies **unified compile-time `...` spreads** across Lite's product, sum, and contract types (`record`, `tuple`, `fn` params, `enum`, `interface`), **value-level record & call spreads** (`Dashboard { ...d, btcPrice = price }`, `draw(...pt)`), **named embedded composition** (`...base: Base;` with explicit `impl T as I via base;` delegation), **`Module` metatype & zero-vtable `Module<Contract>` parameters** (extending `Plan 13 Stage K3`'s canonical `lib/lite/intrinsic/meta.lt`), and focused language-ergonomics polish (`defer`, `do <header> { ... }`, unified closure captures, and `try { ... }` panic capture).

Every `...` type spread in `Stages S1–S3` is **100% compile-time sugar** expanded during `LiteDecl` / `LiteCheck`—requiring **0 bytes of runtime metadata** and **0 lines of backend emitter logic** in `emit-c.lt`, `emit-wasm.lt`, or `lvm.lt`.

> [!NOTE]
> **Plan Chain Alignment (Aligned with [`plans-10-to-14-execution-roadmap.md`](lite://repo/docs/plans/plans-10-to-14-execution-roadmap.md)):**
> - **Completed:** Plans 1–9 (`V0–V5`, `M0–M5`, `C0–C5`, `Z0–Z8` + `I0–I7`), [`Plan 10`](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) (`Stages O0–O8`), [`Plan 11`](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) (`Stages D0–D6`), [`Plan 13`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) (`Stages K0–K7`), [`Plan 14`](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) (`Stages Q1–Q6`), Plans 15–16, and repo-wide `fileDoc = .Header` reformat (baseline `89e84113`).
> - **This Plan (`Plan 12`):** **`Stages S0–S5`**, **`Steps S0.1–S5.3`**, **`Gates S0–S5`** (`S` = *Spreads & Ergonomic Composition*, zero ID collision with `R`, `W`, `V`, `M`, `C`, `Z`, `I`, `O`, `D`, `K`, `Q`). Executes in **Wave 5** on modularized `≤ 250`-line passes, `IntrinsicId`-keyed interface checking, and canonical `lib/lite/intrinsic/meta.lt`.
> - **Reuses Existing Foundations:** Directly aligns with Lite's selected three-dot `...` tuple spread ([`docs/tuple-spread-and-rest.md`](lite://repo/docs/tuple-spread-and-rest.md)), `Stage O2` record field privacy, `Stage O4` inline sub-record layouts, `Stage O7` `.lite-cache` / Mode 1–2 package serialization, and existing LiteMIR `DeferCleanup`, `Drop`, and `RecoverBlock`.

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md), [atomic commit rules](lite://repo/.agents/rules/atomic-commits.md), and the [explicit-consent rule](lite://repo/research/investigations/README.md#explicit-consent-for-language-changes).

---

## 1. Core Design Laws (Zero Hidden OOP Inheritance & Zero Silent Ambiguity)

### Law 0 — Standing Language Principle: Zero Silent Ambiguity
- **Any ambiguous scenario is a compile-time error** (never silent precedence guessing or hidden fallback):
  - **Syntax/grouping ambiguities:** bare `try op() else { -1 }` and bare `comptime op() else { -1 }` are parse/compile errors requiring explicit grouping: `(try op()) else { -1 }` / `try { op() } else { -1 }` vs. `try (op() else { -1 })` / `try { op() else { -1 } }`.
  - **Type inference ambiguities:** multi-candidate inference without a unique target is a compile error requiring explicit annotation.
  - **Spread/composition collisions:** duplicate explicit fields, colliding named-embed promoted fields or unqualified enum variants, and ambiguous `via` delegation are compile errors.

### Law 1 — One Uniform `...` Operator & One Colon Distinction
Matching Lite's already-selected tuple syntax (`...Params` vs. `...rest: T` in [`tuple-spread-and-rest.md`](lite://repo/docs/tuple-spread-and-rest.md#type-construction-and-declared-array-tails-selected)):

1. **Flat Schema Spread (`...Base;` — NO colon, NO field name):**
   - **Pure comptime schema copy ONLY.** Copies fields & defaults (records), variants (enums), or method signatures & defaults (interfaces) into the target declaration.
   - **Zero nominal inheritance:** `UserDto := record { ...Base; name: String; }` is **NOT** a `Base`; `ReadWriter := interface { ...Reader; ...Writer; }` is **NOT** nominally a `Reader`; `AppErr := enum { ...IoErr; ...ParseErr; }` is an independent nominal enum.
   - **Slot-replacement rule (identical to tuples):** A later explicit member or later spread replaces an earlier spread slot's type/default in place; duplicate explicit declarations remain compile errors.
   - **`Drop` & methods:** Not inherited (only individual copied fields' own `Drop`s run).
   - **`Stage O2` privacy guard:** Cross-module flat `...other.Base;` requires all fields of `other.Base` to be `pub` (rejecting flat-copying a foreign record's private invariants!).

2. **Named Embedded Spread (`...name: T;` — WITH colon + name, in data types: `record`, `tuple`, `enum`):**
   - **Honest composition with shape-forwarding sugar & conflict protection:** Stores an intact sub-value `name: T` inside the target (reusing `Stage O4` inline sub-records for `record`), preserving `T`'s memory layout, private fields, invariants, and `impl T as Drop`.
   - **`pub`-only shape promotion:**
     - In `record` / `tuple`: `e.id` forwards to `e.base.id` and `mut e.id = 5` forwards to `mut e.base.id = 5` (only for `T`'s visible fields; `T`'s private fields remain encapsulated inside `e.base`).
     - In `enum` (`...io: IoErr; ...parse: ParseErr;`): wraps intact `IoErr`/`ParseErr` payloads; non-colliding variants (`.NotFound`) promote directly to `.io(.NotFound)`, while colliding variants (`.Eof`) require explicit qualification (`.io(.Eof)` vs. `.parse(.Eof)`).
   - **Whole sub-value access:** `e.base` is a real `Base` usable directly with `fn(b: Base)` or `mut e.base.reset()` with **0 copy**.
   - **No field-type clobbering:** Unlike flat `...Base;`, you cannot override `base.id`'s type in `Entity` (preserving `Base`'s layout and invariants); field-name collision between `Entity` and `...base: Base;` or across two embeds (`...a: A; ...b: B;`) is a compile error.
   - **Operations & `impl`s (Locked — Option 1: Shape/Fields Only):**
     - Records in Lite do not own methods (`Type.op` and `impl` are compile-time extensions). Named spread promotes **data shape only**: operations and extensions always require explicit `.name.` access (`e.base.baseOp()`, `mut e.base.baseOp()`), preventing method conflicts and third-party `Alias.op` collisions. (Inherent `Base.op` forwarding is unplanned and noted only as a backwards-compatible future possibility.)
   - **Explicit interface delegation (never silent!):** `impl Base as I` is **never** silently inherited (preventing broken `Equatable`/`Hashable`/`Serializable` that ignore `Entity`'s own fields!). Instead, users opt in with a visible 1-line declaration: `impl Entity as Auditable via base;`.
   - **Interfaces disallow named spread:** Inside `interface { ... }`, unnamed flat `...Reader;` creates an independent interface, unnamed flat + bodyless `impl ReadWriter as Reader;` makes it nominally conformant with zero boilerplate, `reader: Reader;` is an ordinary interface field/property declaration, and named `...reader: Reader;` is **explicitly unsupported (rejected)**.

### Law 2 — Algebraic Cross-Structure Compatibility Matrix

**Product spreads into Product; Sum spreads into Sum; Contract spreads into Contract.** Mixing Product ↔ Sum or synthesizing compile-time schemas from runtime-sized collections is always rejected.

| Spread `...Source` → `Target` | Flat `...Source` | Named `...name: Source` |
|---|---|---|
| **`record` → `record`** | **Yes** — schema copy (`O2` all-`pub` cross-module; later overrides earlier) | **Yes** — intact `e.base: Base` + `pub` field promotion; ops via `e.base.op()` |
| **Named `tuple` → `record`** | **Yes** *(all slots named; rejects unnamed slots)* | **Yes** — intact `e.xy: Pt2` + labeled field promotion |
| **`record` / `tuple` → `tuple` / `fn` params / `enum` payload** | **Yes** — expands declared fields/slots in order (`(...Point, z: Int)`, `draw(...pt, color = .Red)`, `Click(...Point, button: Int)`) | **Yes** — `(...xy: Point, z: Int)`: intact `p.xy: Point` + `p.x`/`p.y` forwarding |
| **`[T; N]` → `tuple`** | **Already selected** — `N` unnamed `T` slots ([`tuple-spread-and-rest.md`](lite://repo/docs/tuple-spread-and-rest.md)) | **Already selected** — `(...payload: Byte; 4)`: intact `p.payload: [Byte; 4]` |
| **`enum` → `enum`** | **Yes** — flat variants (`AppErr := enum { ...IoErr; ...ParseErr; }`); duplicates rejected | **Yes** — `...io: IoErr; ...parse: ParseErr;`: intact sub-variants, promotes unique variants, qualifies collisions (`.io(.Eof)` vs `.parse(.Eof)`) |
| **`interface` → `interface`** | **Yes** — schema copy (`ReadWriter := interface { ...Reader; ...Writer; }`) + optional bodyless `impl ReadWriter as Reader;` | **No (rejected)** — use ordinary field/property `reader: Reader;` or flat spread + bodyless `impl` |
| **`module` → `module`** | **Deferred (`M` V2+)** — `pub ...subMod;` pending shadowing/privacy/cycle review | **No** — use ordinary module binding `pub sub := alias ...;` |
| **`enum` ↔ `record`** | **No (reject)** — Product (AND) ≠ Sum (OR) | **No (reject)** |
| **`List<T>` / runtime array → `record` / `enum`** | **No (reject)** — runtime size cannot synthesize compile-time schemas | **No (reject)** |

---

## 2. Stage Sequencing Overview

```mermaid
flowchart LR
    S0["Stage S0 (S0.1–S0.2)<br/>Contracts, Option 1 Lock & Matrix"] --> S1["Stage S1 (S1.1–S1.3)<br/>Value Record Spread &<br/>Record-to-Tuple / Call Spread"]
    S1 --> S2["Stage S2 (S2.1–S2.3)<br/>Flat Type Spreads (...)<br/>Record, Tuple, Enum, Interface"]
    S2 --> S3["Stage S3 (S3.1–S3.3)<br/>Named Embed (...base: Base)<br/>& impl T as I via base"]
    S3 --> S4["Stage S4 (S4.1–S4.4)<br/>defer, do header, Captures,<br/>try { ... } & meta.lt / Module Params"]
    S4 --> S5["Stage S5 (S5.1–S5.3)<br/>Formatter, LSP, Verifications,<br/>Docs & 3-Gen Seed Promotion"]
```

Atomic commit ordering:
`S0.1 -> S0.2 -> [Gate S0] -> S1.1 -> S1.2 -> S1.3 -> [Gate S1] -> S2.1 -> S2.2 -> S2.3 -> [Gate S2] -> S3.1 -> S3.2 -> S3.3 -> [Gate S3] -> S4.1 -> S4.2 -> S4.3 -> S4.4 -> [Gate S4] -> S5.1 -> S5.2 -> S5.3 -> [Gate S5]`

---

## 3. Detailed Stages, Named Steps & Exit Gates

---

### Stage S0 — Normative Specification Lock & Verification Matrix

#### Step S0.1 — Contract Lock & Owner Decision Checkpoints
- All V1 syntax & semantic contracts locked with owner consent:
  - **Standing Principle (Zero Silent Ambiguity):** Any ambiguous syntax/grouping, type inference, or spread/composition collision is a compile-time error.
  - **`Stage O2` privacy rules:** Cross-module flat spread requires all-`pub`; same-type value spread (`Dashboard { ...d, btcPrice = price }`) preserves private fields intact while foreign-record spread into a different type rejects private fields; named embed promotes `pub`/module-local fields only.
  - **Flat spread (`...Base;`) semantics:** Pure comptime layout/schema copy ONLY (zero extension forwarding, zero nominal subtyping, zero `Drop` inheritance); later explicit fields or later flat spreads override an earlier flat-spread field's type/default in place; duplicate explicit fields remain compile errors.
  - **General bodyless `impl` & interface spread:** `interface { ...Reader; ...Writer; }` performs pure schema copy and rejects named `...reader: Reader;`. ALL `impl` declarations support bodyless `;` termination whenever normal `T.op` type extensions and/or interface defaults already satisfy every required member of `I`.
  - **Locked Option 1 (shape/fields-only forwarding)** for named embeds (`...base: Base;`, `...xy: Point`, `...io: IoErr`): operations/extensions always use explicit `.name.` access, no field-type overriding on named embeds, and explicit 1-line `impl Entity as Iface via base;` (with optional `{ ... }` override block).
  - **Locked 5-rule `try` panic capture + blockless `comptime`/`try`/`defer`:** Fallible functions return `T ! E`; `!` propagates errors; `else` handles Results; panics propagate implicitly; `try { ... }` (and unambiguous `try <expr>`) captures panics into flat `T ! Panic` / `T ! (E | Panic)` (deduplicating `Panic`), superseding `LP-0009` `?`/`?!`. Blockless `comptime <expr>` / `try <expr>` / `defer <expr>` desugar cleanly; bare `try op() else { ... }` / `comptime op() else { ... }` are parse/compile errors.
  - **Plain `interface` + Uniform `Module<...>` everywhere:** Reuse plain `interface` directly (drop `module interface`); blindly reject `Self` value receivers on module contracts for V1 (documenting `Self`-on-module semantics as an explicit open discussion item). Support `Module<...>` intersections across all `<...>` generic headers (`fn`, `module`, `record`, `enum`, `interface`, `alias`) with forward-referenced generic params. `module → module` spreads remain explicitly deferred.
  - **Zero emitter edits (`Stages S1–S4`):** 0 lines changed in `emit-c.lt`, `emit-wasm.lt`, or `lvm.lt`.

#### Step S0.2 — Focused & Combined-Feature Verification Matrix
- Define test coverage across all 3 backends (**C11 `-std=c11 -Wall -Wextra -Werror`**, **Direct `.wasm`**, **LiteVM**):
  - Value record spread: single/multi spread, override order, left-to-right side-effect evaluation, `Drop` of superseded values, `O2` private-field preservation on same-type update, rejection of foreign-private/unknown/duplicate explicit fields.
  - Record-to-tuple & call spread (`(...pt)`, `draw(...pt, color = .Red)`).
  - Flat type spread: `record → record` (override type/default, cross-module private-field rejection), `named tuple → record` (unnamed slot rejection), `record → fn params` & `enum` payload, `enum → enum` (variant flattening, duplicate rejection, non-coercion), `interface → interface` (schema copy vs. bodyless nominal `impl ReadWriter as Reader;`, rejection of named `...reader: Reader;`), algebraic `enum ↔ record` and `List<T>` rejections, cycle detection.
  - Named embed `...base: Base;`: field reads/writes, `mut` path forwarding, `e.base` zero-copy pass-through, intact `Drop` of `Base`, collision rejection, general bodyless `impl T as I;` (satisfied by `T.op` type extensions), and `impl Entity as I via base;` (both bodyless and with `{ ... }` overrides).
  - `defer` suspension rejection (`yield`/`.await` forbidden inside `defer`), bare anonymous & comma-separated multi-header `do [binding :=] expr, ... { ... }` LIFO scoping, unified closure capture rules, `try { ... }` / `try <expr>` panic capture & flattening into `T ! (E | Panic)`, blockless `comptime <expr>` / `try <expr>`, ambiguity rejections on bare `try op() else { ... }` / `comptime op() else { ... }`, and `meta.lt` `Module` + uniform `Module<...>` intersections with forward-referenced generic params (including `.lite-cache` & Mode 1/2 library parity).

#### Gate S0
- `./bin/lite docs --check` passes; all owner checkpoints recorded clearly.

---

### Stage S1 — Value-Level Record Spread & Record-to-Call Unpacking

#### Step S1.1 — Record Functional Update Spread (`Record { ...base, field = val }`)
- Build on existing `ExprKind.Spread` parsing in [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt) (`parser.lt:2001`) and replace the stub spread branch in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) (`check.lt:9208`) + missing spread lowering in `lowerRecordLitExpr` ([`lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt), `lower-expr.lt:2429`) to support `...expr` entries inside both nominal (`Dashboard { ...d, btcPrice = price }`) and inferred (`{ ...d, extra = 1 }`) record literals:
  - Evaluate all entries strictly left-to-right once (preserving side effects and running `Drop` on any superseded values).
  - Follow the exact tuple collision rule: later explicit fields or later spreads replace earlier spread values; duplicate explicit fields remain compile errors.
  - Respect `Stage O2` field privacy: copying private fields intact is allowed when spreading a value of the **same** record type into itself (`User { ...u, name = "Ali" }`), while spreading a foreign record with private fields into a *different* record type is rejected.

#### Step S1.2 — Value `record → tuple` & Named-Argument Call Spread (`(...pt)`, `draw(...pt)`)
- Allow `...recExpr` in tuple construction and function call argument lists, expanding `recExpr`'s visible fields in declaration order as labeled arguments (`x = rec.x, y = rec.y`), composing seamlessly with Lite's existing tuple spread and named-argument routing.

#### Step S1.3 — Stage S1 3-Backend Test Suite
- Add focused positive, evaluation-order, `Drop`-on-override, `O2`-privacy, and rejection tests across **C11, Direct `.wasm`, and LiteVM**.

#### Gate S1
- **0 emitter changes**; all Stage S1 tests pass on C11, Direct `.wasm`, and LiteVM; `./bin/lite test --full` green.

---

### Stage S2 — Flat Compile-Time Type Spreads (`record`, `tuple`, `enum`, `interface`)

#### Step S2.1 — Product Type Spreads (`record` ↔ `tuple` / `fn` Params / `enum` Payloads)
- Support flat `...TypeExpr;` inside `record { ... }`, tuple type expressions `(...Point, z: Int)`, `fn(...Point, color: Color)` parameter schemas, and `enum` variant payloads `Click(...Point, button: Int)`.
- Expand completely during `LiteDecl` / `LiteCheck` (supporting generic instantiations like `...Box<Int>;` and transitive spreads with cycle detection!).
- Enforce `Stage O2` all-`pub` guard for cross-module flat `record` spreads and reject unnamed positional tuples inside `record`.

#### Step S2.2 — Sum & Contract Type Spreads (`enum → enum` and `interface → interface`)
- Support flat `...SourceEnum;` inside `enum { ... }`:
  - Flattens all variants (plain and payload-bearing) into the target enum; rejects duplicate variant names and incompatible backing types.
  - Preserves independent nominal identity (no silent `IoErr` → `AppErr` coercion; explicit conversion helpers or `From` conformances remain explicit).
- Support flat `...SourceInterface;` inside `interface { ... }`:
  - Copies required method signatures, associated types, and default bodies into the target interface (pure schema copy, **never** implying nominal subtyping!).
  - Verifies zero-boilerplate composition with Lite's existing bodyless nominal refinement (`impl ReadWriter as Reader; impl ReadWriter as Writer;`).
  - Explicitly rejects named spread (`...reader: Reader;`) inside `interface { ... }` (directing authors to ordinary property/field declarations or flat spread + bodyless `impl`).
- Explicitly reject `enum ↔ record` and runtime `List<T>` spreads with clear algebraic diagnostics.

#### Step S2.3 — Stage S2 3-Backend Test Suite & Cycle/Rejection Coverage
- Verify generic type spreads, multi-spread overrides, cycle diagnostics, `O2` privacy rejections, and `interface` spread vs. refinement semantics across **C11, Direct `.wasm`, and LiteVM**.

#### Gate S2
- **0 emitter changes**; all Stage S2 positive and negative tests pass across all 3 backends; `./bin/lite test --full` and `./bin/lite bootstrap verify` green.

---

### Stage S3 — Named Embedded Spread (`...base: Base;`) & Explicit Interface Delegation (`via`)

#### Step S3.1 — Named Embedded Spread Across Data Types (`...base: Base;`, `...xy: Point`, `...io: IoErr;`)
- Extend data-type declarations to accept named embedded spreads:
  - **`record { [pub] ...base: Base [= default]; }` & `record { ...xy: Pt2; }`:** Stores `base: Base` (or `xy: Pt2`) as an intact inline sub-record/tuple (`Stage O4`), preserves private fields and `Base`'s `Drop`, promotes visible (`pub`/module-local) fields for reads and `mut` writes (`e.id` → `e.base.id`), keeps extensions explicit (`e.base.baseOp()`), and rejects field-name collisions across embeds.
  - **`tuple` (`(...xy: Point, z: Int)`):** Stores intact `p.xy: Point` alongside `p.x`/`p.y` forwarding (matching Lite's existing named array-tail `(...payload: Byte; 4)`).
  - **`enum { ...io: IoErr; ...parse: ParseErr; }`:** Stores intact `IoErr`/`ParseErr` payloads; promotes non-colliding variants (`.NotFound` → `.io(.NotFound)`) while requiring explicit `.io(.Eof)` vs. `.parse(.Eof)` on colliding variant names.

#### Step S3.2 — General Bodyless `impl` & Explicit 1-Line Interface Delegation (`impl Entity as Iface via base;`)
- Ensure **all `impl` declarations** support bodyless `;` termination whenever normal `T.op` type extensions and/or interface defaults already satisfy every required member of `I` (with regression coverage for `impl T as I;` satisfied by normal `T.op` extensions).
- Add `impl Target as Iface via fieldPath;` syntax (optionally with an override block `impl Target as Iface via base { ... }`):
  - Compiler synthesizes forwarding methods in `LiteCheck` / `LiteMIR` delegating each un-overridden interface method to `self.base.method(...)` (respecting `self: Self` vs `self: mut Self` and associated types).
  - Rejects delegating an interface that `fieldPath`'s type does not conform to, rejects ambiguous delegation, and never delegates silently without the explicit `via` clause.

#### Step S3.3 — Stage S3 3-Backend Test Suite
- Verify zero-copy `e.base` pass-through, `mut` forwarding, `Stage O2` private-field encapsulation inside `e.base`, intact `Drop` of `Base`, collision diagnostics, and `impl ... via base;` across **C11, Direct `.wasm`, and LiteVM**.

#### Gate S3
- **0 emitter changes**; all Stage S3 tests pass on all 3 backends; `./bin/lite test --full` and `./bin/lite bootstrap verify` green.

---

### Stage S4 — Scoped Resources (`defer`, `do` Headers), Captures, `try { ... }` & `meta.lt` / `Module<Contract>`

#### Step S4.1 — `defer` Suspension Guard & Extended `do [binding :=] expr, ... { ... }` Headers
- Note: Core `defer` statement parsing/checking/LIFO `DeferCleanup` lowering (`parser.lt:3099`, `check.lt:6943`, `lower-stmt.lt:545`, verified in `lifecycle-defer.test.lts`) and single named `do [mut] name [: T] := expr { ... } [finally { ... }]` (`parser.lt:1234`) already ship on `main`. Complete the remaining gaps:
  - Enforce in `LiteCheck` that `yield` and `.await` are forbidden inside `defer` blocks (per `Plan 7` `C2.3`; currently unchecked in `check.lt:6943`).
  - Extend `parseDoGuardBlockExpr` (`parser.lt:1234`) to support **anonymous expression headers** (`do sem.acquire().await { ... }` without requiring `_ :=`) and **comma-separated multi-headers** (`do a := openA()!, b := openB()! { ... }` dropping in reverse LIFO order) scoped strictly to the `do` block's lifetime.

#### Step S4.2 — Unified Closure Capture Contracts ([`docs/closures.md`](lite://repo/docs/closures.md))
- Align closure captures with `Plan 7` `Stage C2.3` (`task { ... }` / `gen { ... }`) under one single rule:
  - Explicit value/handle captures (`[x, sem]`) are freely movable and safe to return/escape.
  - Live `mut`/`var` stack captures (`[mut acc]`) are strictly non-escaping (valid in immediate / `#inline(always)` callbacks; rejected if returned or stored).

#### Step S4.3 — `try` Panic Capture & Blockless `comptime`/`try`/`defer` (Superseding `LP-0009` `?` Spelling)
- Implement Lite's unified 5-rule error & panic model using **`try`** (retiring `LP-0009`'s legacy `op()?` / `({ ... })?` and dropping `?!`/`!?` symbol soup):
  1. Fallible functions return `T ! E`.
  2. Postfix `!` propagates errors.
  3. `else` handles Results (`op() else(err) { ... }`).
  4. Panics propagate implicitly by default.
  5. **`try { ... }`** captures panics (and inner Results) into a flat Result value: `op(): T` ⇒ `try { op() } : T ! Panic`, and `op(): T ! E` ⇒ `(T ! E) ! Panic` flattens automatically to **`T ! (E | Panic)`** (deduplicating `Panic`), lowering directly onto LiteMIR's existing `RecoverBlock` and freeing `?` completely.
- Support uniform blockless sugar across `comptime`, `try`, and `defer`:
  - `defer <expr>` (already supported), `comptime <expr>` (`== comptime { <expr> }`, unifying `comptime op()`, `comptime if/loop/do ...`), and `try <expr>` (`== try { <expr> }`).
  - Per Law 0 (Zero Silent Ambiguity), ambiguous bare `try op() else { -1 }` and bare `comptime op() else { -1 }` MUST be parse/compile errors requiring explicit grouping: `(try op()) else { -1 }` / `try { op() } else { -1 }` vs. `try (op() else { -1 })` / `try { op() else { -1 } }`.

#### Step S4.4 — `Module` Metatype on `lib/lite/intrinsic/meta.lt` & Uniform Plain-`interface` `Module<...>` Parameters
- Extend `lib/lite/intrinsic/meta.lt` (already established in [`Plan 13 Stage K3`](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) with `Type`, `Enum`, `Record`, `Tuple`, `Union`, `Distinct<Base>`, `Array`, `Function`, and `Interface`, re-exported via [`lib/type/meta.lt`](lite://repo/lib/type/meta.lt)) with `#sealed #intrinsic(IntrinsicId.MetaModule) Module`.
- **Reuse plain `interface` directly** (no separate `module interface` keyword). For V1, blindly reject `self: Self` value receivers on an interface checked against a `Module` contract (documenting `Self`-on-module semantics as an explicit open discussion item).
- **Uniform Meta `<...>` intersections everywhere:** Support `Module<...>` across all `<...>` generic parameter lists (`fn`, `module`, `record`, `enum`, `interface`, `alias`) where `,` means intersection and each constraint carries its own generic arguments (matching `Type<...>`), including forward-referenced generic params declared later in the same `<...>` header (e.g., `<T: Type<Contract1>, V: Set<Int>, M: Module<Contract3<V>, Contract2<T, V, X>>, X>`). Specialize completely at compile time with **0 vtables, 0 heap allocation, and full inlining** (erased cleanly before LiteMIR).
- `module → module` spreads (`...subMod;` / `...sub: SubMod;`) are explicitly NOT implemented here and remain deferred pending a separate design discussion with the owner.

#### Gate S4
- All Stage S4 tests pass across **C11, Direct `.wasm`, and LiteVM** with zero emitter changes; `./bin/lite test --full` green.

---

### Stage S5 — Ecosystem Consumers, Docs & 3-Generation Bootstrap Promotion

#### Step S5.1 — Formatter, Docgen, LSP, Cache/Packages & Highlighters
- Update [`formatter.lt`](lite://repo/lib/lite/formatter.lt), [`docgen.lt`](lite://repo/lib/lite/docgen.lt), [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) (dot-completion on promoted `...base: Base` fields and hover showing expanded spread schemas), [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) / [`pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt) (ensuring type spreads, `via` delegations, `try { ... }`, and `Module<Contract>` templates round-trip cleanly through `Stage O7`'s persistent `.lite-cache` and Mode 1/2 packages), VS Code grammar, and [`site/highlight.ts`](lite://repo/site/highlight.ts).

#### Step S5.2 — Official Verifications, Docs & Examples
- Register verification manifests under `language/verifications/` and update [`docs/records.md`](lite://repo/docs/records.md), [`docs/enums-and-variants.md`](lite://repo/docs/enums-and-variants.md), [`docs/composition-and-interfaces.md`](lite://repo/docs/composition-and-interfaces.md), [`docs/closures.md`](lite://repo/docs/closures.md), [`docs/deferred-cleanup-and-resources.md`](lite://repo/docs/deferred-cleanup-and-resources.md), and [`docs/compiler/gaps.md`](lite://repo/docs/compiler/gaps.md).

#### Step S5.3 — 3-Generation Bootstrap Seed Promotion
- Run `./bin/lite bootstrap promote` in its own dedicated atomic commit and verify 3-generation fixed points on C11 and Direct `.wasm`.

#### Gate S5
- `./bin/lite bootstrap verify`, `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, and `site/build.test.ts` all pass 100%.

---

## 4. Milestone Summary

| Stage | Steps | Primary Deliverable | Key Outcome | Exit Gate |
|---|---|---|---|---|
| **Stage S0** | `S0.1–S0.2` | Spec lock & verification matrix | Locked `...` flat/named rules, Option 1 shape-only, `try { ... }` 5-rule model | **Gate S0:** `docs --check` green |
| **Stage S1** | `S1.1–S1.3` | Value record spread & call unpacking | `Dashboard { ...d, btcPrice = price }`, `(...pt)`, `draw(...pt)` | **Gate S1:** 3-backend parity + `--full` green |
| **Stage S2** | `S2.1–S2.3` | Flat compile-time type spreads | `record`, `tuple`, `fn` params, `enum`, `interface` pure schema copy (**0 emitter edits**) | **Gate S2:** 3-backend parity + `bootstrap verify` green |
| **Stage S3** | `S3.1–S3.3` | Named embed & `via` delegation | `...base: Base;` / `...xy: Point` / `...io: IoErr` + `impl T as I via base;` | **Gate S3:** 3-backend parity + `bootstrap verify` green |
| **Stage S4** | `S4.1–S4.4` | Cleanup, captures, `try { ... }` & `meta.lt`/`Module` | `defer`, `do` headers, unified captures, `try { ... }`, `meta.lt` + `Module<Contract>` | **Gate S4:** 3-backend parity + `--full` green |
| **Stage S5** | `S5.1–S5.3` | Tooling, docs & seed promotion | Formatter, LSP, docgen, highlighters, verifications, 3-gen promoted seeds | **Gate S5:** 3-gen `bootstrap verify`, `--full`, `docs --check` green |

---

## 5. Explicitly Deferred Horizons & Open Discussion Items

1. **`module → module` spread (`pub ...subMod;` / `...sub: SubMod;`):** Deferred to `Plan 6` (`M` V2+) pending separate design discussion on shadowing, private-symbol filtering, scoped-extension propagation, and cycle rules.
2. **`Self` value receivers on `Module<Interface>` contracts:** V1 blindly rejects `self: Self` value receivers when an ordinary `interface` is checked against a `Module` (only module-level static functions, types, and constants are satisfied); future `Self`-on-module semantics remain an open design discussion item.
3. **Inherent `Base.op` forwarding on `...base: Base;` (Option 2):** Unplanned, backwards-compatible future possibility only; V1 locks Option 1 (shape/fields-only forwarding).
4. **Declarative `machine { ... }` sugar (`Plan 7 Stage C6`):** Cross-linked in [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) (`Stage C6`, evaluating State-First blocks vs. Flat Table syntax alongside Playground Mermaid/DOT export).
