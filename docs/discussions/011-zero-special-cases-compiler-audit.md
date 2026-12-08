# Topic 011 — Full Compiler & Stdlib Zero-Special-Cases Audit

Status: **Locked & Reported (2026-12-07 — paired compiler + stdlib audit completed and locked across Sub-Waves 11A–11D)**.

## Origin & Motivation

Requested by the owner during [Topic 003](./003-self-semantics-and-module-contracts.md) to enforce the **First Rule of Thermo-Lite-Dynamics** across the entire compiler (`lib/lite/compiler/`) and standard library (`lib/type/`, `lib/core/`): purge **every** hidden compiler bypass, special-case shortcut, circular/hollow stdlib `impl`, duplicated C/WASM host helper, and monolithic string-switch registry so **all** language constructs — operators, indexing, iteration, literals, formatting, error propagation, coroutines, lifecycle, type sugar, Meta reflection, `#intrinsic`, attributes, `Self`, `alias`, and modules — resolve uniformly through declared `#intrinsic` contracts and atomic hardware primitives.

## Paired Audit Ground Truth (Compiler + Stdlib)

### Already Purged & Clean (Verified 0 Hits at `2f4fce16`)
- **Built-in Attributes & `#intrinsic` (Wave 8 `fe449fe3`):** `0` `ATTR_*` constants, `0` `hasAttrName`/`declHasAttr`, `0` hardcoded `attr.name == "..."`, `0` `lsp.lt` hardcoded `Init`/`Move`/`Copy`/`Drop`/`Raw*` lists.
- **`alias` & Optional-Scope `.sym` (Wave 6 `77a9cb90`):** `0` split alias maps in `check.lt`; unified `deriveDotScopeSet` + `checkDotNameExpr` with zero silent priority rules.
- **Modules (`...` spreads, `distinct`, `Module<Contract>`):** Spec-driven & clean (Wave 7 + Priority Patch `07047f64`/`b51685a1` + Wave 9 `bfde7e98`/`2f4fce16`).

### Systemic Leaks Uncovered Across `lib/lite/compiler/` & `lib/type/`

1. **Unused Atomic Intrinsics:**
   - **0 of 38** hardware scalar ALU & conversion `#intrinsic` functions in `lib/lite/intrinsic/primitives.lt:48-94` are called anywhere in `lib/type/` or `lib/core/`.
   - **0 of 5** `RawString` intrinsics in `lib/lite/intrinsic/containers.lt:13-17` are called anywhere in `lib/type/` or `lib/core/`.
2. **20+ Declared `#intrinsic` Contracts 100% Unwired (0 Refs Outside `intrinsics.lt`):**
   - `SugarNeg`, `SugarEquatable`, `SugarComparable`, `SugarRawComparable` (`rawCmp`)
   - `SugarRawIterator` (`rawNext`)
   - `SugarFormattable`, `SugarToError`
   - `SugarRawResumable` (`rawResume`), `ImplCoroDrop`
   - All 8 `LitFromRaw*Fn` hooks (`fromRawBool`..`fromRawRange`), `LitFromRawArray`, `LitRecord`
   - `LifecycleCopyFn`, `LifecycleDropFn`, `SugarGenType`
3. **Massive Compiler Bypass Surface:**
   - **49** stdlib-path bypass sites (`isStdTypeOrInternalPath`, `isExternalStdlibPath`, `isStdlibOrIntrinsicPath`) + hardcoded module/decl skip-lists in `lower.lt:4298-4332` (`isHostSkipMod`, `isStaticGfx`, `registerBuiltinTypeMods`, `isIncludedModuleAll`, `isDemandedCodecModule`, `isIntCoreDecl`, `shouldLowerNonEntryDecl`, Play WASM export renames).
   - **48+** hardcoded `$host_*` runtime injections across **15** duplicated C (`emit-c.lt:3142-3391`) & WASM (`emit-wasm-rt.lt:937-1333`) runtime helpers (`floor_div`, `floor_rem`, `int_pow`, `float_pow`, `str_*`, `*_to_text`).
   - **6** `tryLower*` method interceptors (~700 lines in `lower-call.lt:1474-2168`) hijacking calls *before* normal method/impl dispatch.
   - **Monolithic 225-variant `CompilerIntrinsicKind` enum + 6 linear `keyTo*Kind` string-switch chains** (`lib/lite/compiler/intrinsics.lt:5-522`) duplicating `lib/lite/intrinsic/id.lt`.
4. **Silent Correctness Bugs Masked by Bypasses:**
   - Dynamic `[T; N]` index read (`lower-expr.lt:5023`) has **no bounds check** — out-of-bounds silently returns the last element.
   - `Option.unwrap()` / `.expect()` (`lower-call.lt:2107-2139`) emit raw `__val` reads with **no panic check on `.None`**.
   - `lowerBinaryExpr` (`lower-expr.lt:3919`) emits `IntAddWrap`/`SubWrap`/`MulWrap` directly for `+`/`-`/`*`, **silently skipping checked overflow**.
   - `Array` drop/copy (`lower-types.lt:4212, 4368`) emits legacy LMIR `.IndexGet`, which `emit-c.lt` does not implement (falls through to `"0"` at `emit-c.lt:1364`).
   - Compound assignment (`+=`, `-=`, etc. in `lower-stmt.lt:628-639`) and coroutines (`lower-coro.lt:2101-2120`) **never dispatch `Sugar*` even for user types**.
   - `Array.uncheckedSet` (`lib/type/array.lt:17-20`) and all mutating `SoA` wrappers (`lib/type/soa.lt:27-76`) mutate a discarded local value-copy (`var mut raw := cast<...>(values)`).
   - `Simd.wrappingAdd/Sub/Mul` (`lib/type/simd.lt:149-161`) call the exact same intrinsic as checked `add/sub/mul`, and `wrappingReduceAdd` (`:206-208`) calls checked `reduceAdd()`.

### Leak Map Across All 10 Contract Families

| Family | Compiler Bypass (`lib/lite/compiler/`) | Stdlib Leak (`lib/type/`) |
|---|---|---|
| **1. Operators** | `check.lt:14272-14396`, `lower-expr.lt:3599-3932`, `lower-stmt.lt:628-639`, `lower-coro.lt:2101-2120` bypass `Sugar*` for scalars, `String`, `Simd`, `List`, `Slice`; emit `$host_floor_div`/`rem`/`*_pow`/`str_*`; `Comparable.cmp` hardcodes `Ordering.Equal == 1`; implicit `Int`→`Float` coercion hidden in `lower-expr.lt:3878-3887`. | **13 circular impls** in `lib/type/ops.lt:51-166` (`self + rhs`, `self == other`, `self < other`, `-self`, etc.); `0/38` `primitives.lt` scalar ops used. |
| **2. Indexing & Slicing** | `check.lt:13090, 13459-13481, 18146-18194`, `lower-expr.lt:4886-5115`, `lower-stmt.lt:953-1079` bypass `SugarIndex*` for `Array`/`List`/`Slice`/`Map`/`SoA`/`String`. | **5 circular impls** (`array.lt:149-161`, `list.lt:644-646`, `slice.lt:154-156`); `IndexGet<Range, Slice<T>>` missing on `List`/`Array`/`Slice`. |
| **3. Iteration** | `check.lt:16444-16490`, `lower-expr.lt:1865-2374`, `lower-coro.lt:1761-1896` bypass `SugarIterable`/`Iterator`/`RawIterator` for `Range`/`Array`/`List`/`Slice`/`Map`/`Set`; dispatch by raw `"iter"`/`"next"` + `__some`/`__val`. | `RawIterator<T>` bridge documented in `lib/lite/intrinsic/iter.lt:14-17` does not exist in `lib/type/iterable.lt`. |
| **4. Literals** | All 8 `LitFromRaw*Fn` + `LitFromRawArray` + `LitRecord` unused; 7 `isExternalStdlibPath` backdoors in `check.lt`; `lower-expr.lt:5471-5657, 6183-6257` hardcode `"create"`/`"pushBack"`/`"set"` & mangled `"$FromIntegerLiteral.fromInt"`; `-42` skips protocol; no `.Range` expr lowering. | Hollow `List`/`Set`/`Slice`/`Map` stubs (`literal.lt:136-162`) discard `len`; `From{Array,List,Map,Range}Literal` have zero bridges to `FromRaw*`; magic `cast<Self>(raw)` on opaque payloads; no `a..=b` contract. |
| **5. Formatting** | `SugarFormattable` 0 refs; `check.lt:15025` hardcodes `"toText"` in `isBuiltInMem`; `lower-call.lt:1480-1524` hijacks every `.toText()`/`.toDebug()` to `$host_*_to_text` & `lowerValueToString`. | `Floating as Formattable` (`float.lt:75-81`) lossily casts all widths to `Float64`; variadic `output(...)` (`core/io.lt`) relies on compiler magic stringify. |
| **6. Error / `try` / `!`** | `SugarToError` 0 refs; hardcoded `$Fallible<T, E>` (`__isOk`/`__ok`/`__err`), hardcoded `"Panic"` in `/type/error.lt`, hardcoded mangled `"$ToError.toError"` (missing in `lower-coro.lt:1346`). | `Error`/`Panic` lack `ToError` impls; no value-level `Option`/`Result` propagation contract. |
| **7. Coroutines** | `SugarRawResumable` & `ImplCoroDrop` 0 refs; `lower-coro.lt` hardcodes `"await"`/`"yieldAll"`/`"resume"`, `"Step"` (`isDone`/`yielded`/`done`), `"TaskWait"`, `"Coro"`. | `RawResumable` bridge documented in `lib/lite/intrinsic/coro.lt:24-29` does not exist in `lib/type/resumable.lt`. |
| **8. Lifecycle** | `Init`/`Move` return `true` unconditionally; `Copy`/`Drop` dispatch via hardcoded mangled `"$Copy.copy"`/`"$Drop.drop"` (breaks aliases); `.Coro` hardcoded instead of `ImplCoroDrop`. | `String` & `SoA` lack `Copy`/`Drop` impls; `Array`/`SoA` mutators mutate discarded local copies. |
| **9. Type Sugar** | `check.lt:9331, 9441-9497` & `lower-types.lt:2708, 3663-3815` skip defaults for stdlib `Array`/`Slice`/`Result`, never query `SugarOptionType` or `SugarGenType`, and hardcode `Option`/`Fallible`/`Array`/`Coro`. | `sugar.lt` markers are bypassed for stdlib types. |
| **10. Methods, Registry & Backends** | 6 `tryLower*` interceptors (`lower-call.lt:1474-2168`), `lower.lt:4298-4332` hardcoded path skip-lists, 225-variant `CompilerIntrinsicKind` + 6 `keyTo*Kind` chains (`intrinsics.lt`), dual `.Binary`/`.Unary` vs `.IntrinsicCall`, split-brain legacy `.IndexGet`/`.IndexSet`, duplicated C + WASM `$host_*` helpers, dead `emit-wasm-rt-coll.lt`. | Hollow `String.bytes()` (`string.lt:142-146`) + 9 `#extern("lite_host", "str_*")` calls; `.bit*`/`.shift*`/`.rotate*`/`.wrapping*` not declared on `Int`/`UInt`; fake `Simd.wrapping*`. |

## Locked Decisions

1. **Zero Hidden Compiler Sugar / Operator / Method Support (Hard Invariant):**
   - Every syntax sugar (operators, indexing, range slicing, iteration, literals, formatting, error conversion, coroutines, lifecycle, type sugar) MUST type-check and lower **uniformly** through its declared `#intrinsic` contract for **every** type (`SignedInt*`, `UnsignedInt*`, `Float*`, `Bool`, `String`, `Array`, `List`, `Slice`, `Map`, `Set`, `Option`, `Result`, `Range`, `Simd`, `SoA`, `Coro`, and user types alike).
   - For every built-in/stdlib interface or type, `impl`s MUST be genuine implementations calling real atomic `#intrinsic` operations (with `#inline(.Always)` for zero runtime overhead) — **zero** circular self-calls, **zero** hollow stubs, **zero** compiler-side `isPrim` / `TY_STRING` / `isStdTypeOrInternalPath` bypasses.
   - Only true short-circuiting control-flow operators (`and`, `or`) remain compiler control-flow forms.
2. **Intrinsic Registry Single Source of Truth (`IntrinsicId`):**
   - Delete the monolithic 225-variant `CompilerIntrinsicKind` enum and all 6 linear `keyTo*Kind` string-switch functions in `lib/lite/compiler/intrinsics.lt:5-522`.
   - Keep `IntrinsicId` as an open `distinct` string-backed token with domain-grouped static dot-access constants (e.g., `IntrinsicId.Type.*`, `IntrinsicId.Op.*`, `IntrinsicId.Sugar.*`, `IntrinsicId.Attr.*`, `IntrinsicId.Meta.*`, `IntrinsicId.Lit.*`).
   - Import `lib/lite/intrinsic/id` directly in the compiler (zero duplicated `"lite.*"` string literals anywhere in `lib/lite/compiler/`). Where a compiler pass needs a tight closed set for exhaustive `match`, use a small **domain-scoped `enum<String>`** (automatic `.from(key)` / `.value`) or a **`Map<IntrinsicId, ...>`** — never a 225-variant kitchen-sink enum or linear `if key == "..."` chains.
3. **Host / FFI Bridge Boundary (`#host` Retirement):**
   - Retire legacy `#host` and all direct `$host_*` compiler injections completely. Route `core/io.lt` and host FFI strictly through explicit `#extern("lite_host", ...)` / `#intrinsic(...)` declarations.
   - A `host` attribute may exist in the future *only* if it earns a distinct, non-legacy semantic role declared normally via [Topic 006](./006-attribute-metadata-and-declarations.md).
   - Standard Abstract IO Operations are queued separately as [Topic 018](./018-standard-abstract-io.md).
4. **Type-Level Meta Members, `.MAX`/`.MIN`, and `Enum.from`:**
   - Move `.MAX` and `.MIN` to ordinary stdlib constants (`pub Int.MAX := ...`, etc.) with zero compiler special support.
   - Declare all structural Meta properties (`.bitSize`, `.byteSize`, `.byteAlign`, `.variantCount`, `.fieldCount`, `.name`, etc.) and `Enum.from` uniformly via `#intrinsic` declarations in `lib/lite/intrinsic/meta.lt`, deleting all 34 Meta string switches, `isBuiltInMem`, and synthetic `Step` fallback.
5. **Legacy & Structural Cleanups:**
   - **Unbound `Self` (`check.lt:13957`):** Hard compile-time error whenever `Self` appears outside a `Self`-bound scope (never fall back to `TY_ANY`).
   - **Lowercase `"self"`:** Delete all 3 remaining checks (`lower-coro.lt:2336, 2622-2623`, `opt.lt:2103`) — zero tolerance for even one.
   - **Bare `TARGET_*` globals (`check.lt:13954`):** Retire compiler-injected globals in favor of explicit `lib/lite/intrinsic/target.lt` / stdlib `target` exports.
   - **Structural value-cycle detection (`check.lt:10011`):** Replace `typeBreaksValueCycle`'s hardcoded container name list (`List`/`Map`/`Set`/`Option`/`Slice`/`Rc`) with structural `RawPtr`/indirection inspection.

## Minimal Atomic Intrinsics Required to Delete All Bypasses

| Category | Minimal Atomic `#intrinsic` Addition | Unblocks |
|---|---|---|
| **Float ALU / Cast** | `OpFloatExtend` / `OpFloatTruncate` (or `OpFloatConvert`), `OpFloatNeg`, `OpFloatPow` (unless pure-Lite) | Genuine `ops.lt` `Neg`/`Pow` on `Floating`; removes magic `cast<Float*>` in `convertible.lt`/`parsable.lt`/`float.lt` |
| **Mutable Slot Projection** | `OpPtrDerefMut<T>` (`intrinsic/mem.lt`) & `OpArrayUncheckedMutRef<T, N>` (or `OpArrayDataPtr`) | Non-circular `IndexModify` on `Array`, `List`, `Slice`, `Map` |
| **Mutable `distinct` Unwrap** | Built-in mutable `distinct` unwrap/project intrinsic | Fixes discarded-local-copy mutations in `Array.uncheckedSet` & all mutating `SoA` methods |
| **Opaque Literal Extractors** | Comptime extractors on `RawBoolLiteral`, `RawIntLiteral` (signed/unsigned with fits flag), `RawFloatLiteral`, `RawStringBytes` | Deletes all magic `cast<Self>(raw)` in `lib/type/literal.lt` |
| **Collection Literal Protocol** | Fix `FromRawListLiteral`/`FromRawMapLiteral` signatures (`intrinsic/literal.lt`) to accept elements/builder + add `FromRawInclusiveRangeLiteral` + wire or remove orphaned `LitRecord` | Replaces hollow stubs in `literal.lt:136-162`; enables user collection literals & `a..=b` |
| **RawString Bytes View** | `OpStrBytesPtr` + `OpStrByteLen` (or migrate `String` to pure-Lite `SsoString` with `Copy`/`Drop`) | Replaces hollow `String.bytes()` (`string.lt:142-146`) and deletes `#extern("lite_host", "str_*")` |
| **SIMD Wrapping vs. Checked** | Distinct raw/wrapping vs. checked SIMD lane ops | Fixes `simd.lt:149-161` & `wrappingReduceAdd` |

*(No new intrinsics are required for `.bitAnd/Or/Xor/Not`, `.shiftLeft/Right`, `.rotateLeft/Right`, `.wrappingAdd/Sub/Mul`, `.checked*`, `.floorDiv/Mod`, `RawIterator` bridge, `RawResumable` bridge, or `IndexGet<Range, Slice<T>>` — they build directly on existing `primitives.lt` / `mem.lt` / `iter.lt` / `coro.lt` intrinsics.)*

## Execution Plan: 4 Sequential Sub-Waves (`11A`–`11D`)

### Sub-Wave 11A — Intrinsic Registry, Path Bypasses & Legacy Retirements *(Shipped `4a69be19`)*
- Replace monolithic `CompilerIntrinsicKind` + 6 `keyTo*Kind` chains (`lib/lite/compiler/intrinsics.lt`) with direct `IntrinsicId` (`distinct` string-backed with domain-grouped dot constants) + small domain-scoped `enum<String>` / `Map` dispatch; zero duplicated `"lite.*"` literals in `lib/lite/compiler/`.
- Delete all **49** stdlib path bypass predicates (`isStdTypeOrInternalPath`, `isExternalStdlibPath`, `isStdlibOrIntrinsicPath`) + hardcoded module/decl skip-lists in `lower.lt` (`isHostSkipMod`, `isStaticGfx`, `registerBuiltinTypeMods`, `isIncludedModuleAll`, `isDemandedCodecModule`, `isIntCoreDecl`, `shouldLowerNonEntryDecl`, Play WASM renames) → true call/type-graph reachability + `#export("...")`.
- Delete all **3** residual lowercase `"self"` checks (`lower-coro.lt:2336, 2622-2623`, `opt.lt:2103`).
- Make unbound `Self` (`check.lt:13957`) a hard compile-time error; retire bare compiler-injected `TARGET_*` globals (`check.lt:13954`); retire legacy `#host` privilege on `core/io.lt`; delete dead `emit-wasm-rt-coll.lt`.

### Sub-Wave 11B — Zero-Bypass Operators, Scalar Methods & SIMD *(Shipped `eb3a3901`)*
- Wire **all** `Sugar*` operator contracts (`Plus`, `Minus`, `Mul`, `Div`, `FloorDiv`, `Rem`, `FloorRem`, `Pow`, `Neg`, `Equatable`, `Comparable`/`RawComparable`, compound `+=`/`-=`/etc., and coroutine expressions) uniformly in `check.lt`, `lower-expr.lt`, `lower-stmt.lt`, and `lower-coro.lt` — deleting `check.lt:14272-14396` & `lower-expr.lt:3599-3932` bypasses (including sneaky implicit `Int`→`Float` promotion and hardcoded `Ordering.Equal == 1`). Mixed `Int`/`Float` operations (`Int + Float`, `Float == Int`, and `Float ** Int`) are all rejected for now — require explicit `cast<Float>(...)` (no `impl Float64 as Pow<Int, Float64>` overload added yet).
- Replace all **13 circular operator `impl`s** in `lib/type/ops.lt:51-166` with genuine concrete/family `impl`s (`SignedInteger`/`SignedInt*`, `UnsignedInteger`/`UnsignedInt*`, `Floating`/`Float*`, `Bool`, `String`) calling real `primitives.lt` `#intrinsic` ops + `#inline(.Always)`, with explicit pure-Lite overflow / divide-by-zero / floor-div / floor-rem / pow logic.
- Declare and implement missing scalar `.bitAnd/Or/Xor/Not`, `.shiftLeft/Right`, `.rotateLeft/Right`, `.wrappingAdd/Sub/Mul`, `countOnes`, `saturatingAdd/Sub`, `wideningMul`, `fma` in `lib/type/int.lt`, `uint.lt`, `float.lt` on top of `primitives.lt`; fix `Simd.wrapping*` and `wrappingReduceAdd` in `lib/type/simd.lt`.
- Delete `tryLowerScalarMethod`, `tryLowerStaticScalarSoaSimd`, `tryLowerSoaAndSimdMethod`, legacy dual `.Binary`/`.Unary` backend paths (beyond short-circuit `and`/`or`), and duplicated C/WASM `$host_floor_div`/`floor_rem`/`int_pow`/`float_pow` helpers.

### Sub-Wave 11C — Zero-Bypass Indexing, Iteration, Literals, Formatting & Strings *(Shipped `076994fa`)*
- Wire `SugarIndexGet`/`SugarIndexSet`/`SugarIndexModify` (including `IndexGet<Range, Slice<T>>`), `SugarIterable`/`SugarIterator`/`SugarRawIterator`, all 8 `LitFromRaw*` + `LitFromRaw*Fn` + `LitFromRawArray` + inclusive range `..=`, and `SugarFormattable` uniformly for **every** type.
- Add the minimal atomic intrinsics (`OpPtrDerefMut`, `OpArrayUncheckedMutRef`, mutable `distinct` unwrap, comptime raw literal extractors, real collection literal protocol, `OpStrBytesPtr`/`OpStrByteLen` or pure-Lite `SsoString` with `Copy`/`Drop`).
- Replace the **5 circular indexing `impl`s** (`array.lt:149-161`, `list.lt:644`, `slice.lt:154`), broken local-copy `Array`/`SoA` mutators (`array.lt:17-20`, `soa.lt:27-76`), hollow `String.bytes()` (`string.lt:142-146`), hollow `literal.lt:136-162` stubs, missing `RawIterator` bridge in `iterable.lt`, missing `From{Array,List,Map,Range}Literal` bridges, lossy `Floating as Formattable`, and missing `IndexGet<Range, Slice<T>>` impls; ensure `[T; N]` dynamic indexing enforces bounds checks.
- Delete `tryLowerCoreMethodFastPaths`, `tryLowerStringArrayOptionDynMethod`, `tryLowerIndexRangeSlice`, `lowerValueToString` compiler hijacks, legacy LMIR `.IndexGet`/`.IndexSet` (including the broken `emit-c.lt` gap), and duplicated C/WASM `$host_str_*` / `$host_*_to_text` helpers.

### Sub-Wave 11D — Zero-Bypass Type Sugar, Errors, Coroutines, Lifecycle & Meta
- Wire `Sugar{Array,Slice,Option,Result,Gen,Task}Type`, `SugarToError`, `SugarResumable`/`SugarRawResumable`/`SugarAwaitable`/`SugarYieldable`, `ImplCoroDrop`, and `Lifecycle{Init,Move,Copy,Drop}` strictly by intrinsic identity — deleting all hardcoded mangled `"$Drop.drop"`/`"$Copy.copy"`/`"$ToError.toError"` lookups, all 33 raw `"Sugar*"` strings, all 43 hardcoded container type-name checks (`isStdListRecordTy`, `isStdSliceRecordTy`, `Option`, `Result`, `Array`, `Map`, `Set`, `Range`, `Simd`, `SoA`, `Coro`, `Step`, `TaskWait`, `Rc`), and synthetic `$Fallible`/`Step`/`Option` bypasses; add `RawResumable` bridge in `resumable.lt` and ensure `Option.unwrap()`/`.expect()` execute real stdlib panic checks.
- Replace `typeBreaksValueCycle` (`check.lt:10011`) with structural `RawPtr`/indirection inspection.
- Move `.MAX`/`.MIN` to ordinary stdlib constants; declare all structural Meta properties + `Enum.from` via `#intrinsic` in `lib/lite/intrinsic/meta.lt`, deleting all 34 Meta string switches, `isBuiltInMem`, and synthetic `Step` fallback.

## Verification & Regression Gate (Zero-Bypass Proof)

Each sub-wave (`11A`–`11D`) must leave:
- **0** matches for the purged compiler bypass predicates/functions/strings in `lib/lite/compiler/`.
- **0** circular or hollow `impl`s in `lib/type/` and `lib/core/`.
- **Real contract-dispatch tests** proving that every built-in scalar, `String`, `Array`, `List`, `Slice`, `Map`, `Set`, `Option`, `Result`, `Range`, `Simd`, `SoA`, and `Coro` exercises its actual `lib/type/` `impl` (including overflow checks, `[T; N]` OOB traps, `Option.unwrap` `.None` traps, aliased `Drop`/`Copy`/`ToError`/`Sugar*` contracts, compound `+=` on user types, and operators inside coroutines) across both C and WASM backends.
