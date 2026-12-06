# Topic 011 — Full Compiler Zero-Special-Cases Audit

Status: **In Discussion (2026-12-07 — live 28-module audit completed at `HEAD = 2f4fce16`)**.

## Origin & Motivation

Requested by the owner during [Topic 003](./003-self-semantics-and-module-contracts.md) to enforce the **First Rule of Thermo-Lite-Dynamics** across the entire compiler (`lib/lite/compiler/`): purge all ad-hoc special-case support and hidden magic so core types, built-in attributes, `#intrinsic`, Meta structures, `self`/`Self`, `alias`, optional-scope `.sym`, and modules all obey uniform, automatic resolution from declared Lite shapes.

## Live Audit Inventory (28 Compiler Modules at `2f4fce16`)

### Already Purged & Clean (Verified 0 Hits)
- **Built-in Attributes & `#intrinsic` (Wave 8 `fe449fe3`):** `0` `ATTR_*` constants, `0` `hasAttrName`/`declHasAttr`, `0` hardcoded `attr.name == "..."`, `0` `lsp.lt` hardcoded `Init`/`Move`/`Copy`/`Drop`/`Raw*` lists.
- **`alias` & Optional-Scope `.sym` (Wave 6 `77a9cb90`):** `0` split alias maps in `check.lt`; unified `deriveDotScopeSet` + `checkDotNameExpr` with zero silent priority rules.
- **Modules (`...` spreads, `distinct`, `Module<Contract>`):** Spec-driven & clean (Wave 7 + Priority Patch `07047f64`/`b51685a1` + Wave 9 `bfde7e98`/`2f4fce16`).
- **Backends:** `emit-c.lt`, `emit-wasm.lt`, `emit-wasm-rt.lt`, `pkg.lt`, `validate.lt`, `lvm.lt` have zero stdlib path whitelists, zero non-intrinsic type-name hacks, and zero method-name dispatch.

### Remaining Ad-Hoc Special Cases (3 Remediation Sub-Waves)

#### Sub-Wave 11A — Path Whitelists & Residual `self`/`Self` Cleanup
- **`43` hardcoded stdlib file-path checks** (`lower.lt`, `check.lt`, `driver.lt`, `access.lt`) + **`18` `isExternalStdlibPath` hits**:
  - `lower.lt` demand/reachability & global-init whitelists (`isHostSkipMod`, `isStaticGfx`, `registerBuiltinTypeMods`, `isIncludedModuleAll`, `isDemandedCodecModule` for `toml`/`yaml`/`xml`, `isIntCoreDecl`, `shouldLowerNonEntryDecl`, `keepRaw` on `type/error.lt`, hardcoded Play WASM export renames for `gfx/canvas.lt` & `media/audio.lt` → replace with true call-graph/type-graph reachability + `#export("...")`).
  - `core/io.lt` implicit `#host` privilege (`check.lt:11752, 17008, 17022`, `lower.lt`).
  - Point path probes (`type/error.lt`, `type/hashable.lt`, `type/resumable.lt`, `type/array.lt`, `type/soa.lt`, `lite/intrinsic/primitives.lt`).
- **`3` residual lowercase `"self"` checks** surviving Wave 7 M0:
  - `lib/lite/compiler/lower-coro.lt:2336` (`fl.name =!= "self"`) and `2622-2623` (`prm.name == "self"`)
  - `lib/lite/compiler/opt.lt:2103` (`a0.strVal == "self"`)
- **Unbound `Self` fallback (`check.lt:13957`):** Bare `Self` outside a `Self`-bound scope still falls back to `TY_ANY` instead of a compile-time error.

#### Sub-Wave 11B — Method Interceptors, `$host_*` Injections & Target/Numeric Magic
- **`6` `tryLower*` string-matching method interceptors** in `lower-call.lt` (`tryLowerCoreMethodFastPaths`, `tryLowerStaticScalarSoaSimd`, `tryLowerSoaAndSimdMethod`, `tryLowerScalarMethod`, `tryLowerStringArrayOptionDynMethod`, `tryLowerLifecycleBuiltinCall`, plus hardcoded `resume`, `diag.fail`, `compileError`).
- **`55` direct `$host_*` injections** across `lower*.lt` bypassing stdlib `#extern` / `#intrinsic` wrappers.
- **`28` raw `TARGET_*` / `.MAX` / `.MIN` string checks** (`check.lt:13954-13956`, `lower-expr.lt:3467+`) instead of `#intrinsic(.ConstTarget*)` and ordinary stdlib `pub Type.MAX`/`MIN` constants.

#### Sub-Wave 11C — Core Type Names, Raw `"Sugar*"` Strings & Meta Switches
- **`31` `isStdTypeOrInternalPath` / `isStdlibOrIntrinsicPath` hits** granting blanket exemptions to `lib/type/*` instead of capability-granted `lib/lite/intrinsic/*`.
- **`43` hardcoded non-intrinsic type-name checks** (`isStdListRecordTy`, `isStdSliceRecordTy`, `Option`, `Result`, `$DotResult`, `Array`, `RawArray`, `Map`, `Set`, `Range`, `Simd`, `SoA`, `Int32x4`, `Coro`, `Step`, `Rc`).
- **`typeBreaksValueCycle` (`check.lt:10011`):** Hardcodes container names (`List`/`Map`/`Set`/`Option`/`Slice`/`Rc`) instead of structurally inspecting pointer/`RawPtr` indirection.
- **`buildCoroResumeFnTy` (`check.lt:14390`), `buildEnumFromFnTy` (`check.lt:14374`), `isBuiltInMem`:** Synthesizes fallback `Step` record and exempts hardcoded member names from missing-member checks.
- **`33` raw `"Sugar*"` string tags** in `check.lt` → replace with typed enum / `CompilerIntrinsicKind`.
- **`34` hardcoded Meta property switches** (`check.lt:5573, 6682-6745`, `lower-expr.lt`: `.bitSize`, `.byteSize`, `.byteAlign`, `.variantCount`, `.fieldCount`, `.name`, `.isSome`, `.isNone`, `.__some`, `.lanes`) → unify under `lib/lite/intrinsic/meta.lt` `#intrinsic` declarations.

## Open Owner Design Calls (To Lock Topic 011)

1. **Host/FFI bridge boundary (`core/io.lt` & `$host_*`):** Retire `#host` completely and route `core/io.lt` + all `$host_*` calls through explicit `#extern("lite_host", ...)` / `#intrinsic` declarations — or declare a formal `host` attribute in `lib/lite/intrinsic/attrs.lt`?
2. **Type-level Meta members (`.bitSize`, `.byteSize`, `.byteAlign`, `.variantCount`, `.fieldCount`, `.name`, `Enum.from`, `.MAX`/`.MIN`):** Confirm moving `.MAX`/`.MIN` to ordinary stdlib constants (`pub Int.MAX := ...`) and declaring all structural Meta properties + `Enum.from` cleanly as `#intrinsic` members on `lib/lite/intrinsic/meta.lt` interfaces (`Type`, `Enum`, `Record`, …) — tying cleanly into [Topic 014](./014-type-vs-instance-interface-contracts.md) where needed.
3. **Legacy retirements:** Confirm making unbound `Self` (`check.lt:13957`) a hard compile-time error, and retiring bare compiler-injected `TARGET_*` globals in favor of explicit `lib/lite/intrinsic/target.lt` / stdlib `target` exports.
