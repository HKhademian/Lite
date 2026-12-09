# Public Surface Ledger

Tracks ratified public-surface changes per completed wave alongside baseline amnesty items from Verifications' inaugural built-in/preloaded type surface audit (pairs with `docs/discussions/031-public-surface-anti-drift-and-type-amnesty.md`).

## Baseline Audit Findings — Pending Owner Amnesty Disposition (Topic 031)

| # | Surface Item | Finding | Code References | Disposition |
|---|---|---|---|---|
| 1 | `Any` | Unauthorized compiler-hardcoded escape hatch | `check.lt:11166,2514`, `lower-types.lt:839` | Pending Owner ruling (Topic 031) |
| 2 | `Unknown` | Silent unresolved-type fallback leak | `check.lt:11246,2513`, `lsp.lt:1596` | Pending Owner ruling (Topic 031) |
| 3 | `pub Never` | Premature export via `lib/$preload.lt` vs. `docs/never-and-unreachable-flow.md` | `lib/$preload.lt` | Pending Owner ruling (Topic 031) |
| 4 | Ghost hardcoded names | Bypass `$preload.lt`: `CompilerInt`/`CompilerBool`, `RawString`, `UInt`/`UInt8..64`, `Type` → `TY_ANY` | `check.lt:11166` | Pending Owner ruling (Topic 031) |

---

## Ratified Per-Wave Public Surface Diffs

### Wave 14.5 — Topic 026 Track 1 (`172434de`, Verifications APPROVED)
- **Added:**
  - `InlineMode.Required`
  - `Inline.Required`
- **Retired / Purged:** None.

### Wave 15 — Unified 11D + 014 + 015 + bodyless `impl T as I;` (`0f5ff79e`, Verifications APPROVED)
- **Added:**
  - `Type<T>` 0-byte singleton & 10 `Type<T>.*` static reflection members
  - `EnumValue<E>` and `Type<E>.from` in Layer-1 `lib/type/meta.lt`
  - `PanicSugar` default
  - `#Packed`, `#Overlap`, `#Sealed`, `#NoNiche`, `#Pure` via `impl Type<Attr> as Attribute<...>`
  - `Coro.rawResume`, `Coro.resume`
  - `Option.unwrap`
  - `ToError` impls
  - `.MIN` / `.MAX` numeric bounds
- **Retired / Purged:**
  - Instance `Tuple.length`
  - `TyKind.{Option,Fallible}` and `LmirTypeKind.{Option,Fallible}`
  - `isStdTypeOrInternalPath`, `isBareTypeAttrExpr`, `hasAttrSpanName`
  - 34 `Meta` switches

### Wave 15.5 — Topic 023 Amendment #2 (`33247af5`, Manager APPROVED; Verifications Audit Requested)
- **Added:**
  - `FlowSugar<Y, R>` default
  - `AwaitOutput<T>`, `AwaitCarrier<T>`
  - `Syncable<R>` alias
  - `lib/type/syncable.lt` (`Tuple`, `[Task<T>; N]`, `List<Task<T>>`)
  - Contextual `async` / `sync` / `gen` / `flow`
- **Retired / Purged / Encapsulated:**
  - Retired `pub runSync` and `task { ... }`
  - `syncParkWait` strictly private
