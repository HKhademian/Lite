# Lite Zero-Exception `lib/internal/`-Only `#intrinsic` Architecture Plan

Status: **Planned (`Plan 9`, `Stages I0–I7`, `Steps I0.1–I7.3`, `Gates I0–I7`)**. This document specifies the complete, dependency-ordered execution plan to establish a **zero-exception `#intrinsic` boundary** across LiteScript: **every `#intrinsic` and `#intrinsic #protected` declaration in the entire repository lives exclusively inside [`lib/internal/`](lite://repo/lib/internal)**, public stdlib surfaces in [`lib/type/`](lite://repo/lib/type) expose them strictly through clean `distinct` wrappers or explicit re-exports, host bindings in [`lib/core/`](lite://repo/lib/core) / [`lib/ds/`](lite://repo/lib/ds) / [`lib/gfx/`](lite://repo/lib/gfx) use `#extern` exclusively, and `LiteCheck` enforces both the strict `lib/internal/*` declaration boundary and explicit `#intrinsic` registry validation.

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 5. **Completed:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — `Stages V0–V5`.
> 6. **Completed:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — `Stages M0–M5`.
> 7. **Completed (`C0–C5`; `C6–C7` deferred):** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — `Stages C0–C5`.
> 8. **Planned — Zero-Magic Stdlib & Unified Interfaces Track:** [`zero-magic-stdlib-and-interfaces-plan.md`](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md) — `Stages Z0–Z8`, `Steps Z0.1–Z8.3`, `Gates Z0–Z8` (`Z` = *Zero-Magic*).
> 9. **Planned — Zero-Exception `lib/internal/`-Only `#intrinsic` Track (this plan):** [`internal-only-intrinsics-plan.md`](lite://repo/docs/plans/internal-only-intrinsics-plan.md) — **`Stages I0–I7`**, **`Steps I0.1–I7.3`**, **`Gates I0–I7`** (`I` = *Intrinsics*).
>
> **Canonical Interleaved Execution Order (`Waves 1–7`) with Plan 8 (`Z0–Z8` ↔ `I0–I7`):**
> Follow the unified interleaved master schedule in [`zero-magic-and-internal-intrinsics-roadmap.md`](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md) (`Z0 -> I0 -> Z1 -> Z2 -> I1 -> I2.1+Z3 -> I2.2–I2.3 -> Z4+I6.1 -> Z5.1 -> I3+Z5.2–Z5.4 -> I4 -> Z6+I6.2 -> Z7 -> I5 -> Z8+I7`):
> - **Wave 1 (`Z0 -> I0`):** Runs immediately on today's shipped bootstrap seed (`ds/arena.lt` `#extern`, 0-import `primitives.lt`, `target.lt`, `internal/lifecycle.lt`).
> - **Wave 2 (`Z1 -> Z2`) before `I2–I3`:** Lands unified `0..N` generics, default type args everywhere, and generic `impl<T>` monomorphization so `I2.2` (`type/ops.lt`) and `I3.2` (containers) go straight to pure-Lite `#inline(always)` `impl`s with zero temporary shims.
> - **Wave 3 (`I1 -> I2.1+Z3 -> I2.2–I2.3`):** Merges `I2.1` (`internal/coro.lt`) with `Z3` (zero-magic resumables) so `type/resumable.lt` is migrated once.
> - **Wave 4 (`Z4+I6.1 -> Z5.1 -> I3+Z5.2–Z5.4`):** Places `internal/meta.lt` in `lib/internal/` from Day 1 and lands post-inline LMIR function DCE (`Z5.1`) immediately before `I3` container wrappers and `Z5.2` pure-Lite collections.
> - **Waves 5–7 (`I4 -> Z6+I6.2 -> Z7 -> I5 -> Z8+I7`):** Locks the zero-exception `lib/internal/*` boundary (`I4`) before declaration-keyed identity (`Z6`), migrates `core/*` to `#extern` (`Z7`) before docgen badges (`I5`), and finishes with unified audit guards + one dedicated 3-gen bootstrap promotion (`Z8+I7`).

Follow Lite's [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md) and [atomic commits](lite://repo/.agents/rules/atomic-commits.md). Land steps in atomic commit order:
`I0.1 -> I0.2 -> I0.3 -> [Gate I0] -> I1.1 -> I1.2 -> I1.3 -> [Gate I1] -> I2.1 -> I2.2 -> I2.3 -> [Gate I2] -> I3.1 -> I3.2 -> I3.3 -> I3.4 -> [Gate I3] -> I4.1 -> I4.2 -> I4.3 -> [Gate I4] -> I5.1 -> I5.2 -> I5.3 -> [Gate I5] -> I6.1 -> I6.2 -> [Gate I6] -> I7.1 -> I7.2 -> I7.3 -> [Gate I7]`.

---

## 1. Baseline Audit (234 `#intrinsic` Declarations Across 15 Stdlib Files)

Today, `lib/core/` already has **`0`** `#intrinsic` declarations (all OS/host bindings in `lib/core/*`, `lib/gfx/surface.lt`, and `lib/external/*` use `#extern`). However, during Step `V0.1` (`fc251bc0`), `#host` declarations across `lib/type/*` and `lib/ds/arena.lt` were migrated directly to `#intrinsic`, widening [`check.lt:1752-1764`](lite://repo/lib/lite/compiler/check.lt#L1752-L1764) (`isTrustedIntrinsicDeclPath`) beyond the original `lib/internal/`-only design documented in [`docs/compiler/internals/lite-check.md`](lite://repo/docs/compiler/internals/lite-check.md) (line 49).

| Current File | Count | Current `#intrinsic` Declarations | Target Module & Disposition | Stage |
|---|---:|---|---|---|
| [`lib/ds/arena.lt`](lite://repo/lib/ds/arena.lt) | 7 | `vmArenaCreate`, `vmArenaWriteByte`, `vmArenaReadByte`, `vmArenaWriteInt32`, `vmArenaReadInt32`, `vmArenaReset`, `vmArenaDestroy` | Convert to `#extern` (already lowered via `mkHostCall("$host_vm_arena_*")`); delete `ds/arena.lt` carve-out in `check.lt:1754-1760` | `I0.1` |
| [`lib/internal/primitives.lt`](lite://repo/lib/internal/primitives.lt) | 65 | `CompilerInt`, `IntegerBits`, `FloatBits`, `SimdBus`, `RawPtr`, `TARGET_WORD_BITS`, `TARGET_SIMD_BITS`, int/float/simd ops, `trap` | Stays in `lib/internal/primitives.lt`; absorb `Never` so `primitives.lt` has **0 imports** | `I0.2` |
| [`lib/type/unit.lt`](lite://repo/lib/type/unit.lt) | 1 | `Never := distinct #intrinsic;` | Move to `lib/internal/primitives.lt`; re-export `pub { Never } := import "internal/primitives";` in `lib/type/unit.lt` | `I0.2` |
| [`lib/internal/mem.lt`](lite://repo/lib/internal/mem.lt) | 13 | `TARGET_OS`, `TARGET_ARCH`, `ptr*`, `addrOf`, `mem*` | Move `TARGET_OS`/`TARGET_ARCH` into `lib/internal/target.lt` so `mem.lt` drops its `type/string` dependency | `I0.2` |
| [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt) (lifecycle) | 4 | `Init`, `Move` (`interface #intrinsic #protected`), `Copy.copy`, `Drop.drop` (`#intrinsic #protected`) | Move to `lib/internal/lifecycle.lt`; re-export from both `lib/type/lifecycle.lt` and `lib/type/ops.lt` | `I0.3` |
| [`lib/type/float.lt`](lite://repo/lib/type/float.lt) | 2 | `Float64.toText`, `Float32.toText` | Move raw `float64ToText`/`float32ToText` to `lib/internal/format.lt`; `#inline(always)` wrappers in `lib/type/float.lt` | `I1.1` |
| [`lib/type/simd.lt`](lite://repo/lib/type/simd.lt) | 33 | 32 `Simd<T, N>` methods + `impl Simd as Index` (`Simd` type already wraps `prim.SimdBus`) | Implement in pure Lite (`#inline(always)`) over `lib/internal/primitives.lt` `simd*` ops + pure-Lite `Index` `impl` | `I1.2` |
| [`lib/type/resumable.lt`](lite://repo/lib/type/resumable.lt) | 6 | `Coro`, `Coro.resume`, 4 `impl Coro as ...` | Move `Coro`, `Coro.resume`, `impl Coro as Drop` to `lib/internal/coro.lt`; re-export `Coro` in `lib/type/resumable.lt`; pure-Lite `Resumable`/`Awaitable`/`Yieldable` `impl`s | `I2.1` |
| [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt) (scalar `impl`s) | 16 | `impl Number as ...` (8), `impl Integer as ...` (4), `impl SignedNumber as Neg` (1), `impl Bool as ...` (3) | Pure-Lite `Cloneable`/`Defaultable`/`Bool as Equatable` in `type/ops.lt`; consolidate compiler-lowered numeric operator `#intrinsic` `impl`s in `lib/internal/ops.lt` (pure-Lite upgrade after `Z2.2`) | `I2.2` |
| [`lib/type/string.lt`](lite://repo/lib/type/string.lt) | 11 | `String`, 6 methods, 4 `impl`s | Move `RawString` + raw ops to `lib/internal/containers.lt`; `pub String := distinct raw.RawString;` + `#inline(always)` wrappers & pure-Lite `impl`s | `I3.1–I3.2` |
| [`lib/type/array.lt`](lite://repo/lib/type/array.lt) | 8 | `Array`, 3 methods, 4 `impl`s | Move `RawArray<T, N>` + raw ops to `lib/internal/containers.lt`; `pub Array := distinct<T, N> raw.RawArray<T, N>;` + wrappers | `I3.1–I3.2` |
| [`lib/type/slice.lt`](lite://repo/lib/type/slice.lt) | 8 | `Slice`, 5 methods, 2 `impl`s | Move `RawSlice<T>` + raw ops to `lib/internal/containers.lt`; `pub Slice := distinct<T> raw.RawSlice<T>;` + wrappers | `I3.1–I3.2` |
| [`lib/type/list.lt`](lite://repo/lib/type/list.lt) | 16 | `List`, 11 methods, 4 `impl`s | Move `RawList<T>` + raw ops to `lib/internal/containers.lt`; `pub List := distinct<T> raw.RawList<T>;` + wrappers | `I3.1–I3.2` |
| [`lib/type/map.lt`](lite://repo/lib/type/map.lt) | 14 | `Map`, 9 methods, 4 `impl`s | Move `RawMap<K, V>` + raw ops to `lib/internal/containers.lt`; `pub Map := distinct<K, V> raw.RawMap<K, V>;` + wrappers | `I3.1–I3.2` |
| [`lib/type/set.lt`](lite://repo/lib/type/set.lt) | 9 | `Set`, 6 methods, 2 `impl`s | Move `RawSet<T>` + raw ops to `lib/internal/containers.lt`; `pub Set := distinct<T> raw.RawSet<T>;` + wrappers | `I3.1–I3.2` |
| [`lib/type/rc.lt`](lite://repo/lib/type/rc.lt) | 10 | `Rc`, 9 methods | Move `RawRc<T>` + raw ops to `lib/internal/containers.lt`; `pub Rc := distinct<T> raw.RawRc<T>;` + wrappers | `I3.1–I3.2` |
| [`lib/type/soa.lt`](lite://repo/lib/type/soa.lt) | 16 | `SoA`, 13 methods, 2 `impl`s | Move `RawSoA<R>` + raw ops to `lib/internal/containers.lt`; `pub SoA := distinct<R> raw.RawSoA<R>;` + wrappers | `I3.1–I3.2` |
| **Total outside `lib/internal/`** | **156 → 0** | **Every `#intrinsic` outside `lib/internal/` eliminated** | **100% confined to `lib/internal/*`** | **`I0–I4`** |

---

## 2. Target Architecture & Acyclic Module Graph

### Six Non-Negotiable Architectural Invariants

1. **Zero-Exception Declaration Boundary:** ONLY modules matching `isInternalModulePath(sess, modPath)` (`lib/internal/*`) may declare `#intrinsic` or `#intrinsic #protected` (on top-level types, functions, values, `impl`s, or interface/record fields). No carve-outs for `lib/type/*`, `lib/core/*`, `lib/ds/*`, or user code.
2. **Strict Consumer Boundary:** ONLY trusted stdlib modules (`lib/internal/*`, `lib/type/*`, `lib/core/*` via `isTrustedStdlibCaller`) may `import "internal/..."` or re-export symbols from `lib/internal/*`. User modules and non-trusted libraries (`lib/ds/*`, `lib/gfx/*`, `lib/data/*`, `lib/math/*`, etc.) cannot import `internal/*` directly; they consume public APIs from `lib/type/*` and `lib/core/*`.
3. **Acyclic Layering (`lib/internal/primitives.lt` Has 0 Imports):**
   - `lib/internal/primitives.lt` imports **nothing** (declares `IntegerBits`, `FloatBits`, `SimdBus`, `RawPtr`, `Never`, `TARGET_PTR_BITS`/`WORD_BITS`/`SIMD_BITS`, CPU/SIMD ops, `trap`).
   - `lib/internal/mem.lt` imports only `internal/primitives` and `type/unit` — **never `type/string`**, so `lib/type/string.lt` and containers can freely build on `internal/mem.lt` without circular imports.
4. **Two Clear Public Exposure Patterns in `lib/type/*`:**
   - **Pattern A — `distinct` wrapper over raw `internal/*` handle** (for types that attach pure-Lite methods in `lib/type/*.lt`): already proven by `SignedInt*`/`UnsignedInt*`/`Bool`/`Float*`/`Simd`, extended uniformly to `String`, `Array`, `Slice`, `List`, `Map`, `Set`, `Rc`, `SoA`. Keeps `TyDesc.modulePath` on `lib/type/*.lt` so `lookupTypeOwnedMember` ([`check.lt:3110-3140`](lite://repo/lib/lite/compiler/check.lt#L3110-L3140)) resolves all pure-Lite methods in `O(1)` and lets containers swap from `distinct raw.Raw*` to pure-Lite `record`s over `RawPtr<T>` with zero public API churn.
   - **Pattern B — Direct `pub { ... } := import "internal/...";` re-export** (for marker/hook interfaces & primitives that do not attach external methods in `lib/type/*.lt`): `Never` (`type/unit.lt`), `Init`/`Move`/`Copy`/`Drop` (`type/lifecycle.lt` & `type/ops.lt`), `Coro` (`type/resumable.lt`), and `Type`/`Enum` metadata (`type/meta.lt` in Plan 8 `Z4`). `lookupExportedDecl` ([`check.lt:2072-2092`](lite://repo/lib/lite/compiler/check.lt#L2072-L2092)) already follows `DestructureImport` re-exports transitively and runs `storeModule` on the `lib/internal/*` target.
5. **Explicit `#intrinsic` Registry Validation (Zero Silent Stubs):** Every `#intrinsic` declaration inside `lib/internal/*` must match a registered compiler/LMIR intrinsic op, compiler-recognized primitive type/interface, or registered runtime hook. Unknown `#intrinsic` declarations fail fast in `LiteCheck` / `LiteMIR` validation instead of silently compiling to broken/empty stubs.
6. **Clean 3-Way Attribute Semantics (`#intrinsic` ≠ `#intrinsic #protected` ≠ `#extern`):**
   - `#intrinsic` (`lib/internal/*` only): compiler/LMIR-provided freestanding primitive (works on C11, Direct `.wasm`, LiteVM with zero host imports).
   - `#intrinsic #protected` (`lib/internal/*` only, re-exported publicly): compiler-satisfied interface (`Init`, `Move`) or compiler-invoked hook (`Copy.copy`, `Drop.drop`) — never user-implemented (for interfaces) or directly user-called (for methods/fns).
   - `#extern` (any trusted host/FFI binding in `lib/core/*`, `lib/ds/arena.lt`, `lib/gfx/surface.lt`, `lib/external/*`, or user FFI): external OS/WASM/host runtime symbol.

### Target `lib/internal/` Layout & Dependency DAG

```mermaid
flowchart TB
    subgraph L0["Layer 0 — Zero-Import Root (lib/internal/)"]
        PRIM["lib/internal/primitives.lt<br/>IntegerBits · FloatBits · SimdBus · RawPtr · Never<br/>TARGET_PTR/WORD/SIMD_BITS · CPU/Float/SIMD ops · trap"]
    end

    subgraph L1["Layer 1 — Specialized Intrinsics (lib/internal/)"]
        MEM["lib/internal/mem.lt<br/>ptr* · addrOf · memCopy/Move/Zero/Cmp"]
        LIFE["lib/internal/lifecycle.lt<br/>Init · Move · Copy.copy · Drop.drop (#intrinsic #protected)"]
        CONT["lib/internal/containers.lt<br/>RawString · RawArray · RawSlice · RawList<br/>RawMap · RawSet · RawRc · RawSoA + raw ops"]
        CORO["lib/internal/coro.lt<br/>Coro&lt;Y,In,R&gt; · Coro.resume · impl Coro as Drop"]
        IOPS["lib/internal/ops.lt<br/>Built-in scalar operator #intrinsic impls<br/>(pure-Lite upgrade after Plan 8 Z2.2)"]
        TGT["lib/internal/target.lt<br/>TARGET_OS · TARGET_ARCH"]
        FMT["lib/internal/format.lt<br/>decimalDigitChar · float32ToText · float64ToText"]
        META["lib/internal/meta.lt (Plan 8 Z4)<br/>Type.bitSize/byteSize/byteAlign · Enum.name/value"]
    end

    subgraph PUB["Public Stdlib Surface — ZERO #intrinsic Declarations"]
        UNIT["lib/type/unit.lt (Unit, pub { Never })"]
        SCAL["lib/type/{bool,int,uint,float,simd}.lt (distinct wrappers)"]
        TYLIFE["lib/type/{lifecycle,ops}.lt (pub { Init, Move, Copy, Drop })"]
        TYCONT["lib/type/{string,array,slice,list,map,set,rc,soa}.lt (distinct wrappers)"]
        TYRES["lib/type/resumable.lt (pub { Coro }, Gen/Task/Flow)"]
        TYMETA["lib/type/meta.lt (pub import internal/meta)"]
        CORE["lib/core/* & lib/ds/arena.lt (#extern only)"]
    end

    PRIM --> UNIT
    PRIM --> MEM
    UNIT --> MEM
    UNIT --> LIFE
    PRIM --> CONT
    UNIT --> CONT
    PRIM --> SCAL
    UNIT --> CORO
    LIFE --> CORO
    LIFE --> TYLIFE
    IOPS --> TYLIFE
    CONT --> TYCONT
    TYCONT --> TGT
    TYCONT --> FMT
    FMT --> SCAL
    CORO --> TYRES
    META --> TYMETA
```

*(Note: [`tools/src/bootstrap.lts:220`](lite://repo/tools/src/bootstrap.lts#L220) already recursively bundles the entire `lib/internal/` tree via `addTree('lib/internal')`, so every new `lib/internal/*.lt` module is automatically included in the compiler VFS and `compiler.wasm`.)*

---

## 3. Staged Execution Plan (`Stages I0–I7`)

### Stage I0 — Baseline Hygiene, `lib/ds/arena.lt` `#extern` Fix, Acyclic `lib/internal/` & `lib/internal/lifecycle.lt` (`Steps I0.1–I0.3`, `Gate I0`)

Clean out the single non-`type/` leak (`ds/arena.lt`), remove the circular `lib/internal/` ↔ `lib/type/` imports, and move the four `#intrinsic #protected` lifecycle interfaces into `lib/internal/lifecycle.lt` with backwards-compatible re-exports. **100% compatible with today's bootstrap seed.**

#### Step I0.1 — Migrate `vmArena*` in `lib/ds/arena.lt` from `#intrinsic` to `#extern`
- Change lines `83–95` of [`lib/ds/arena.lt`](lite://repo/lib/ds/arena.lt#L83-L95) (`vmArenaCreate`, `vmArenaWriteByte`, `vmArenaReadByte`, `vmArenaWriteInt32`, `vmArenaReadInt32`, `vmArenaReset`, `vmArenaDestroy`) from `#intrinsic` to `#extern` (matching `lib/gfx/surface.lt` and `lib/core/*`, and already lowered via `mkHostCall("$host_vm_arena_*", ...)` in [`lower-call.lt:1366-1388`](lite://repo/lib/lite/compiler/lower-call.lt#L1366-L1388) & [`3138-3158`](lite://repo/lib/lite/compiler/lower-call.lt#L3138-L3158)).
- Delete the hardcoded `lib/ds/arena.lt` carve-out from `isTrustedIntrinsicDeclPath` in [`lib/lite/compiler/check.lt:1754-1760`](lite://repo/lib/lite/compiler/check.lt#L1754-L1760).
- Verify `lib/tests/ds-arena.test.lts` (and any arena tests in `lib/tests/`) across C11, Direct `.wasm`, and LiteVM.

#### Step I0.2 — Break `lib/internal/` ↔ `lib/type/` Circular Imports (`Never` & `target.lt`)
- Move `pub Never := distinct #intrinsic;` from [`lib/type/unit.lt:10`](lite://repo/lib/type/unit.lt#L10) into [`lib/internal/primitives.lt`](lite://repo/lib/internal/primitives.lt), deleting `{ Never } := import "type/unit";` from [`primitives.lt:4`](lite://repo/lib/internal/primitives.lt#L4) so `lib/internal/primitives.lt` has **zero imports**.
- In [`lib/type/unit.lt`](lite://repo/lib/type/unit.lt), re-export `pub { Never } := import "internal/primitives";` alongside `pub Unit := distinct prim.IntegerBits<0>;`.
- Create `lib/internal/target.lt` owning `pub TARGET_OS: String #intrinsic;` and `pub TARGET_ARCH: String #intrinsic;` (plus re-exporting `TARGET_PTR_BITS`, `TARGET_WORD_BITS`, `TARGET_SIMD_BITS` from `./primitives`).
- Remove `TARGET_OS`, `TARGET_ARCH`, and `{ String } := import "type/string";` from [`lib/internal/mem.lt`](lite://repo/lib/internal/mem.lt), leaving `mem.lt` dependent only on `./primitives` and `type/unit`.
- Verify `litemir.test.lts` (`lib/internal/primitives.lt`, `lib/internal/mem.lt`, and `lib/internal/target.lt` all lower cleanly) and `TARGET_OS`/`TARGET_ARCH` resolution tests.

#### Step I0.3 — Move `Init`, `Move`, `Copy`, `Drop` to `lib/internal/lifecycle.lt` with Public Re-Exports
- Create `lib/internal/lifecycle.lt` (importing only `{ Unit } := import "type/unit";`):
  ```lite
  pub Init := interface #intrinsic #protected {};
  pub Move := interface #intrinsic #protected {};
  pub Copy := interface {
      copy: fn(self: Self): Self #intrinsic #protected;
  };
  pub Drop := interface {
      drop: fn(self: mut Self): Unit #intrinsic #protected;
  };
  ```
- Re-export `pub { Init, Move, Copy, Drop } := import "internal/lifecycle";` in both [`lib/type/lifecycle.lt`](lite://repo/lib/type/lifecycle.lt) and [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt) (preserving 100% compatibility for `$preload.lt`, `import "type/lifecycle"`, and `import "type/ops"`).
- Audit [`check.lt:983-1007`](lite://repo/lib/lite/compiler/check.lt#L983-L1007) (`storeModule`) and [`check.lt:2072-2092`](lite://repo/lib/lite/compiler/check.lt#L2072-L2092) (`lookupExportedDecl`): verify that resolving `Init`/`Move`/`Copy`/`Drop` through `lib/$preload.lt` → `lib/type/lifecycle.lt` → `lib/internal/lifecycle.lt` loads `lib/internal/lifecycle.lt` and populates `sess.intrinsicProtectedIfaces` and `sess.ifaceIntrinsicProtectedMethods` identically.
- Verify `lib/tests/compiler/codegen/lifecycle-defer.test.lts` and `lib/tests/core-drop-audit.test.lts` across C11, Direct `.wasm`, and LiteVM.

#### `Gate I0`
- Zero `#intrinsic` in `lib/ds/*` and `lib/type/unit.lt`; `lib/internal/primitives.lt` has 0 imports; `lib/internal/mem.lt` does not import `type/string`; `Init`/`Move`/`Copy`/`Drop` live in `lib/internal/lifecycle.lt` and enforce all `#intrinsic #protected` rules identically.
- All arena, lifecycle/defer, drop-audit, and `litemir` tests pass across C11 (`-std=c11 -O3 -Wall -Wextra -Werror`), Direct `.wasm`, and LiteVM.

---

### Stage I1 — Pure-Lite `lib/type/float.lt` & `lib/type/simd.lt` Over `lib/internal/` (`Steps I1.1–I1.3`, `Gate I1`)

Eliminate **35** `#intrinsic` declarations in `lib/type/float.lt` (2) and `lib/type/simd.lt` (33) by routing them through `lib/internal/format.lt` and `lib/internal/primitives.lt`.

#### Step I1.1 — Move Float Formatting Hooks to `lib/internal/format.lt`
- Add `pub float64ToText := fn(value: Float64): String #intrinsic;` and `pub float32ToText := fn(value: Float32): String #intrinsic;` to [`lib/internal/format.lt`](lite://repo/lib/internal/format.lt) (alongside existing `decimalDigitChar`).
- Wire `float64ToText` / `float32ToText` lowering in [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) (alongside existing `$host_float_to_text` at line `1552`) so direct calls lower identically across C11, Direct `.wasm`, and LiteVM.
- Replace the two `#intrinsic` methods in [`lib/type/float.lt:59-62`](lite://repo/lib/type/float.lt#L59-L62) with `#inline(always)` pure-Lite wrappers delegating to `fmt.float64ToText` / `fmt.float32ToText`.
- Result: **`0` `#intrinsic` declarations in `lib/type/float.lt`**.

#### Step I1.2 — Implement `lib/type/simd.lt` Over `lib/internal/primitives.lt`
- Audit the 32 `#intrinsic` methods in [`lib/type/simd.lt:44-137`](lite://repo/lib/type/simd.lt#L44-L137) against [`lib/internal/primitives.lt:86-104`](lite://repo/lib/internal/primitives.lt#L86-L104) and `LmirIntrinsicOp` in [`lib/lite/compiler/lmir.lt:350-376`](lite://repo/lib/lite/compiler/lmir.lt#L350-L376):
  - Already backed directly by `prim.simd*`: `splat` (`simdSplat`), `get` (`simdExtractLane`), `withLane` (`simdReplaceLane`), `bitAnd`/`bitOr`/`bitXor`/`bitNot`/`select` (`simdBit*`), `add`/`sub`/`mul`/`div`/`min`/`max`/`fma`/`sqrt` (`simdLane*`), `nativeLanes` (`prim.TARGET_SIMD_BITS / T.bitSize`), `lanes` (`N`).
  - Add any missing low-level SIMD primitives strictly to `lib/internal/primitives.lt` + `lmir.lt` (`simdLoad`, `simdStore`, `simdFromArray`, `simdToArray`, `simdWrappingAdd/Sub/Mul`, `simdNeg`, `simdAbs`, `simdReduceAdd/Min/Max` or pure-Lite lane reductions where zero-overhead).
- Replace all 32 `#intrinsic` method stubs in [`lib/type/simd.lt`](lite://repo/lib/type/simd.lt) with `#inline(always)` pure-Lite wrappers calling `prim.simd*`, and replace `pub impl<T: Type, N: Int> Simd<T, N> as Index<Int, T> #intrinsic;` (line `139`) with a pure-Lite `impl` delegating to `self.get(index)`.
- Ensure [`lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) and [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt) inline `#inline(always)` `Simd` wrappers directly into `LmirIntrinsicOp` calls with zero extra stack frames or runtime calls.
- Result: **`0` `#intrinsic` declarations in `lib/type/simd.lt`**.

#### Step I1.3 — 3-Backend SIMD & Float Formatting Verification
- Verify `lib/tests/compiler/codegen/wasm.test.lts` (SIMD128 validation & execution), `alias-and-distinct.test.lts` (`Float.toText` / `Float64.toText` / `comptime`), and all SIMD tests across C11 (`-O3 -Werror`), Direct `.wasm`, and LiteVM.
- Inspect `--dump-lmir` on a hot `Simd` expression to confirm `#inline(always)` wrappers fold directly to `#intrinsic.simd*` nodes.

#### `Gate I1`
- Zero `#intrinsic` in `lib/type/{int,uint,bool,unit,float,simd}.lt` (all scalar and SIMD public modules 100% `#intrinsic`-free).
- All float, SIMD, WASM SIMD128, and `comptime` tests pass across C11, Direct `.wasm`, and LiteVM.

---

### Stage I2 — `lib/internal/coro.lt` & `lib/internal/ops.lt` Consolidation (`Steps I2.1–I2.3`, `Gate I2`)

Move the remaining language-level `#intrinsic` declarations (`Coro` and built-in numeric operator `impl`s) into `lib/internal/coro.lt` and `lib/internal/ops.lt`.

#### Step I2.1 — Move `Coro` Primitive to `lib/internal/coro.lt`
- Create `lib/internal/coro.lt` declaring:
  - `pub Coro := distinct<Y: Type, In: Type, R: Type> #intrinsic;`
  - `pub Coro<Y, In, R>.resume := fn(self: mut Self, input: In): Step<Y, R> #intrinsic;` *(note: `Step<Y, R>` either moves to a tiny shared zero-intrinsic module `lib/type/step.lt` imported by both `internal/coro.lt` and `type/resumable.lt` — avoiding any cycle between `internal/coro.lt` and `type/resumable.lt`!)*
  - `pub impl<Y: Type, In: Type, R: Type> Coro<Y, In, R> as Drop #intrinsic;`
- In [`lib/type/resumable.lt`](lite://repo/lib/type/resumable.lt):
  - Re-export `pub { Coro } := import "internal/coro";` (and `pub { Step } := import "./step";` if extracted).
  - Replace the 3 remaining `#intrinsic` `impl`s (`Resumable`, `Awaitable`, `Yieldable` at lines `73–79`) with pure-Lite `impl`s:
    - `Resumable`: `resume := fn(self: mut Self, input: In): Step<Y, R> #inline(always) { mut self.resume(input) };`
    - `Awaitable`: `await := fn(self: Self): Coro<Y, In, R> #inline(always) { self };`
    - `Yieldable`: `yieldAll := fn(self: Self): Coro<Y, In, R> #inline(always) { self };`
- Audit [`check.lt`](lite://repo/lib/lite/compiler/check.lt) and [`lower-coro.lt`](lite://repo/lib/lite/compiler/lower-coro.lt) so `Coro` resolution, move-only `Drop` checking, and `.resume` lowering work identically whether `Coro` is defined in `lib/internal/coro.lt` and re-exported by `lib/type/resumable.lt`.
- Result: **`0` `#intrinsic` declarations in `lib/type/resumable.lt`**.

#### Step I2.2 — Eliminate `#intrinsic` from `lib/type/ops.lt` via `lib/internal/ops.lt`
- Convert trivial scalar `impl`s in [`lib/type/ops.lt:175-176, 226, 234-235`](lite://repo/lib/type/ops.lt#L175-L235) directly to pure Lite (no `#intrinsic` needed):
  - `impl Number as Cloneable` (`clone := fn(self: Self): Self { self };`)
  - `impl Number as Defaultable` (`default := fn(): Self { z: Self; z };`)
  - `impl Bool as Equatable` (`eq := fn(self: Self, other: Self): Bool #inline(always) { prim.intEq(self, other) };`)
  - `impl Bool as Cloneable` (`self`) and `impl Bool as Defaultable` (`false`)
- Move the remaining 11 compiler-lowered numeric operator `impl ... #intrinsic;` declarations (`Number as Equatable/Plus/Minus/Mul/Div/Pow`, `Integer as Comparable/FloorDiv/Rem/FloorRem`, `SignedNumber as Neg`) into `lib/internal/ops.lt`.
- **Critical `DemandOnly` loading detail:** In `lib/type/ops.lt`, ensure `lib/internal/ops.lt` is eagerly loaded whenever `lib/type/ops.lt` is loaded (e.g., via `pub import "internal/ops";` or eager import-chain loading of `internal/ops.lt` in `check.lt`'s `storeModule`) so `sess.implPairs` and `sess.implDeclList` always register the built-in numeric operator `impl`s in `DemandOnly` mode! *(And once Plan 8 `Z2.2` generic/interface `impl` monomorphization lands, these 11 `impl`s can optionally upgrade to pure-Lite `#inline(always)` bodies calling `lib/internal/primitives.lt` directly, retiring `lib/internal/ops.lt` altogether.)*
- Result: **`0` `#intrinsic` declarations in `lib/type/ops.lt`**.

#### Step I2.3 — Resumable, Operator & Lifecycle Verification
- Run all 8 Plan 7 resumable/concurrency suites (`resumable-frontend`, `resumables`, `core-machine`, `core-streams-sync`, `core-concurrency`, `core-drop-audit`, plus resumable tooling & verification contracts) and operator/trait suites across C11, Direct `.wasm`, and LiteVM.

#### `Gate I2`
- Zero `#intrinsic` in `lib/type/resumable.lt` and `lib/type/ops.lt`.
- All resumable, operator, trait, and lifecycle suites pass across all 3 backends.

---

### Stage I3 — `lib/internal/containers.lt` & Pure `distinct`-Wrapper Public Containers (`Steps I3.1–I3.4`, `Gate I3`)

Move all remaining **87** `#intrinsic` declarations across the 8 built-in container/string types (`String`, `Array`, `Slice`, `List`, `Map`, `Set`, `Rc`, `SoA`) into `lib/internal/containers.lt`, adopting the exact same `distinct` wrapper pattern already proven by `Int`/`UInt`/`Bool`/`Float`/`Simd`.

#### Step I3.1 — Create `lib/internal/containers.lt`
- Declare the 8 raw runtime-backed primitive handles and their raw `#intrinsic` functions in `lib/internal/containers.lt`:
  - `RawString := distinct #intrinsic;` + `strLength`, `strAt`, `strSlice`, `strToCodePoints`, `strFromCodePoints`, `strBytes`, `strConcat`, `strEq`
  - `RawArray := distinct<T: Type, N: Int> #intrinsic;` + `arrayLength`, `arrayUncheckedGet`, `arrayUncheckedSet`, `arrayGet`, `arraySet`
  - `RawSlice := distinct<T: Type> #intrinsic;` + `sliceLength`, `sliceUncheckedGet`, `sliceUncheckedSet`, `sliceGet`, `sliceSet`, `sliceSplitAt`, `sliceToList`
  - `RawList := distinct<T: Type> #intrinsic;` + `listPushBack`, `listPopBack`, `listPushFront`, `listPopFront`, `listLength`, `listSetAt`, `listSlice`, `listReverse`, `listClear`, `listUncheckedGet`, `listUncheckedSet`, `listGet`, `listClone`, `listEmpty`
  - `RawMap := distinct<K: Type, V: Type> #intrinsic;` + `mapSet`, `mapGet`, `mapGetOr`, `mapHas`, `mapRemove`, `mapSize`, `mapClear`, `mapKeys`, `mapValues`, `mapIndexGet`, `mapClone`, `mapEmpty`
  - `RawSet := distinct<T: Type> #intrinsic;` + `setAdd`, `setHas`, `setRemove`, `setSize`, `setClear`, `setValues`, `setClone`, `setEmpty`
  - `RawRc := distinct<T: Type> #intrinsic;` + `rcCreate`, `rcGet`, `rcShare`, `rcIsEmpty`, `rcStrongCount`, `rcPtrEqual`, `rcMakeUnique`, `rcReplace`, `rcReset`
  - `RawSoA := distinct<R: Type> #intrinsic;` + `soaCreate`, `soaWithCapacity`, `soaLength`, `soaIsEmpty`, `soaReserve`, `soaClear`, `soaPushBack`, `soaPopBack`, `soaSwapRemove`, `soaGet`, `soaSet`, `soaUncheckedGet`, `soaUncheckedSet`
- Keep `lib/internal/containers.lt` strictly acyclic: imports only `./primitives`, `type/unit`, `type/bool`, `type/int`, `type/uint` (none of which import `containers.lt` — wait: note `type/int.lt`, `type/uint.lt`, `type/bool.lt` import `type/string.lt` for `.toText()`! To guarantee **zero cycle**, either:
  - Use `prim.IntegerBits<64>` / `prim.IntegerBits<8>` / `prim.IntegerBits<1>` / `prim.IntegerBits<0>` inside `lib/internal/containers.lt` — **making `lib/internal/containers.lt` import ONLY `./primitives` (100% cycle-free!)**, OR
  - Split `lib/internal/string.lt` (imports ONLY `./primitives`, declares `RawString` + raw string ops) from `lib/internal/containers.lt`!
  - **Preferred choice:** Have `lib/internal/containers.lt` import **only `./primitives`** (using `CompilerInt`, `CompilerBool`, `CompilerUnit`, `RawByte := alias IntegerBits<8>`), matching `primitives.lt` and guaranteeing a 100% cycle-free DAG regardless of future `lib/type/*` refactors!)

#### Step I3.2 — Migrate `lib/type/{string,array,slice,list,map,set,rc,soa}.lt` to `distinct` Wrappers
- Update each of the 8 files in `lib/type/` so the public type wraps its `lib/internal/containers.lt` backing type with **zero `#intrinsic` declarations**:
  - `pub String := distinct raw.RawString;`
  - `pub Array := distinct<T: Type, N: Int> raw.RawArray<T, N>;`
  - `pub Slice := distinct<T: Type> raw.RawSlice<T>;`
  - `pub List := distinct<T: Type> raw.RawList<T>;`
  - `pub Map := distinct<K: Type, V: Type> raw.RawMap<K, V>;`
  - `pub Set := distinct<T: Type> raw.RawSet<T>;`
  - `pub Rc := distinct<T: Type> raw.RawRc<T>;`
  - `pub SoA := distinct<R: Type> raw.RawSoA<R>;`
- Replace all 55 `#intrinsic` container/string methods with `#inline(always)` wrappers delegating to `raw.*`.
- Replace all 24 `#intrinsic` container/string `impl`s (`Index`, `IndexMut`, `Cloneable`, `Defaultable`, `Plus`, `Equatable`) with pure-Lite `#inline(always)` `impl` bodies delegating to `raw.*` (or keep any compiler-intercepted `impl`s cleanly in `lib/internal/containers.lt` until Plan 8 `Z2.2` generic `impl` monomorphization lands — in either case, **`0` `#intrinsic` declarations remain in `lib/type/*`**).

#### Step I3.3 — Compiler Lowering & Wrapper-Transparency Verification
- Audit [`check.lt`](lite://repo/lib/lite/compiler/check.lt), [`lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt), and [`lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt) to verify:
  - Literal syntax (`"abc"`, `[1, 2]`, `[0; 4]`, `["k": v]`), slice coercions, and `String.bytes()` resolve seamlessly through the `distinct` wrappers with identical LMIR types (`LmirTypeKind.String`, `.List`, `.Map`, `.Set`, `.Array`, `.Slice`, `.Rc`, `.SoA`).
  - `lookupTypeOwnedMember` resolves every pure-Lite method (`String.contains`, `List.map`, `Rc.isUnique`, `Array.filled`, etc.) on `lib/type/*.lt` with zero regressions.
  - Direct calls to `raw.*` inside `#inline(always)` wrappers lower cleanly without leaving orphaned wrapper functions (and pair with Plan 8 `Z5.1` post-inline LMIR DCE).

#### Step I3.4 — Full Container & Showcase 3-Backend Parity
- Run all collection, string, slice, SoA, Rc, array, index-consolidation, and site showcase suites across C11 (`-O3 -Werror`), Direct `.wasm`, and LiteVM.

#### `Gate I3`
- **`git grep "#intrinsic" -- lib/ ':!lib/internal/**' ':!lib/tests/**' ':!lib/lite/compiler/**'` returns `0` matches!**
- Every stdlib test, compiler test, verification contract, and showcase passes across C11, Direct `.wasm`, and LiteVM with zero codegen regressions.

---

### Stage I4 — Zero-Exception Compiler Boundary Lock & Explicit `#intrinsic` Registry Validation (`Steps I4.1–I4.3`, `Gate I4`)

Now that **zero** `#intrinsic` declarations exist outside `lib/internal/`, lock the compiler permanently to the zero-exception rule and validate every `#intrinsic` declaration against an explicit compiler registry.

#### Step I4.1 — Delete `isTrustedIntrinsicDeclPath` & Enforce Strict `lib/internal/*` Boundary in `check.lt`
- Remove `isTrustedIntrinsicDeclPath` ([`check.lt:1752-1764`](lite://repo/lib/lite/compiler/check.lt#L1752-L1764)).
- Update both declaration check sites ([`check.lt:3614-3624`](lite://repo/lib/lite/compiler/check.lt#L3614-L3624) for top-level declarations/`impl`s, and [`check.lt:3735-3746`](lite://repo/lib/lite/compiler/check.lt#L3735-L3746) for interface/record fields) to enforce ONE uniform rule with zero exceptions:
  ```lite
  if declHasAttr(m, d, ast.ATTR_INTRINSIC) {
      if not isInternalModulePath(sess, modPath) {
          msg := if declHasAttr(m, d, ast.ATTR_PROTECTED) {
              "#intrinsic #protected declarations are restricted strictly to lib/internal/*"
          } else {
              "#intrinsic declarations are restricted strictly to lib/internal/*"
          };
          setError(mut sess, modPath, loc.line, loc.column, msg);
          return TY_ERROR;
      }
  }
  ```
- Keep `isTrustedStdlibCaller(sess, modPath)` ([`check.lt:1767-1776`](lite://repo/lib/lite/compiler/check.lt#L1767-L1776)) restricting `import "internal/..."` strictly to `lib/internal/*`, `lib/type/*`, and `lib/core/*`.

#### Step I4.2 — Explicit `#intrinsic` Symbol Registry Validation (`check.lt` + `validate.lt`)
- Add a centralized compiler registry `isKnownIntrinsicDecl(declKind, name)` (covering:
  - `LmirIntrinsicOp` names from [`lmir.lt:300-379`](lite://repo/lib/lite/compiler/lmir.lt#L300-L379),
  - Known `#intrinsic` primitive types (`CompilerInt`, `IntegerBits`, `FloatBits`, `SimdBus`, `RawPtr`, `Never`, `Coro`, `RawString`, `RawArray`, `RawSlice`, `RawList`, `RawMap`, `RawSet`, `RawRc`, `RawSoA`),
  - Known `#intrinsic` target constants (`TARGET_WORD_BITS`, `TARGET_SIMD_BITS`, `TARGET_OS`, `TARGET_ARCH`),
  - Known `#intrinsic #protected` lifecycle hooks (`Init`, `Move`, `Copy.copy`, `Drop.drop`),
  - Known runtime container/format/coro/meta intrinsic functions and `impl`s).
- Reject unknown `#intrinsic` declarations in `lib/internal/*` with a precise compile-time diagnostic (`"unknown #intrinsic declaration <name>"`) instead of silently compiling to broken stubs. *(Preserve an explicit test-only escape hatch or test known `#intrinsic #protected` forms cleanly — see `I4.3`.)*

#### Step I4.3 — Update Lifecycle Tests & Add Dedicated `intrinsic-boundary.test.lts` Suite
- Update [`lib/tests/compiler/codegen/lifecycle-defer.test.lts:49-83`](lite://repo/lib/tests/compiler/codegen/lifecycle-defer.test.lts#L49-L83) so its virtual custom `#intrinsic #protected` declarations live in `lib/internal/custom_sealed.lt` and are re-exported by `lib/type/custom_sealed.lt` (directly exercising the re-export enforcement path!).
- Add `lib/tests/compiler/codegen/intrinsic-boundary.test.lts` testing every positive & negative boundary case:
  - **Accepted:** `#intrinsic` and `#intrinsic #protected` inside `lib/internal/*`; `lib/type/*` and `lib/core/*` importing & re-exporting from `lib/internal/*`; user code importing public re-exports from `lib/type/*`.
  - **Rejected:** `#intrinsic` in `lib/type/*`, `lib/core/*`, `lib/ds/*`, and user modules; `#intrinsic #protected` in `lib/type/*`, `lib/core/*`, and user modules; direct user or `lib/ds/*` imports of `internal/*`; direct user calls to re-exported `#intrinsic #protected` hooks (`Drop.drop`, `Copy.copy`) or `impl` of `Init`/`Move`; unknown `#intrinsic` function name in `lib/internal/*`.

#### `Gate I4`
- `check.lt` contains zero `lib/type/*` or `lib/ds/*` carve-outs for `#intrinsic`.
- `intrinsic-boundary.test.lts`, `lifecycle-defer.test.lts`, and `litemir.test.lts` pass 100%, and the self-hosted compiler builds cleanly with the tightened checker.

---

### Stage I5 — Docgen, Site & LSP Clarity (`#intrinsic` vs. `#intrinsic #protected` vs. `#extern`) (`Steps I5.1–I5.3`, `Gate I5`)

Surface the clean 3-way distinction in API docs, Playground, and IDE hover/completions while keeping `lib/internal/*` invisible to user-facing autocomplete.

#### Step I5.1 — Split `isHost` in `lib/lite/docgen.lt` & Site Badges
- Replace the collapsed `isHost := declHasAttr(..., ATTR_EXTERN) or declHasAttr(..., ATTR_INTRINSIC) ...` in [`lib/lite/docgen.lt:276`](lite://repo/lib/lite/docgen.lt#L276) with a typed value-enum `DeclOriginKind := enum { PureLite; Intrinsic; IntrinsicProtected; Extern; };`.
- Emit distinct metadata and badges in docgen/site output:
  - **Pure Lite** (normal stdlib implementations & `distinct` wrappers),
  - **Compiler Hook (`#intrinsic #protected`)** (e.g., `Init`, `Move`, `Copy.copy`, `Drop.drop` — clearly marked compiler-invoked/non-callable),
  - **Extern Host (`#extern`)** (host/OS environment required, e.g., `core/file`, `core/io`, `core/process`, `gfx/surface`, `ds/arena`).
- Ensure `docgen` follows public re-exports (`pub { Init, Move, Copy, Drop } := import "internal/lifecycle";`, `pub { Never }`, `pub { Coro }`) so `lib/type/*` API pages document them under their public `type/*` home without leaking `internal/*` import paths.

#### Step I5.2 — LSP Hover, Completion & Go-To-Definition Hygiene (`lib/lite/compiler/lsp.lt`)
- Exclude `internal/*` modules and unexported `Raw*` symbols from user-code import/symbol completions in [`lib/lite/compiler/lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt).
- Enrich hover cards on re-exported `#intrinsic #protected` interfaces/methods (`Init`, `Move`, `Copy.copy`, `Drop.drop`) with their compiler enforcement note (`"Compiler-managed lifecycle contract (#intrinsic #protected)"`).
- Confirm go-to-definition on `List`, `String`, `Map`, `Simd`, `Int`, `Float` lands directly on `lib/type/*.lt` (thanks to the `distinct` wrapper pattern!).

#### Step I5.3 — Tooling & Site Verification
- Run `site/build.test.ts`, LSP tests (`lib/tests/compiler/lsp*.test.lts`), and `./bin/lite docs --check`.

#### `Gate I5`
- `docgen.lt` has zero legacy `isHost` conflation; site docs build cleanly with accurate badges; LSP hides `internal/*` from user completions and hovers public `lib/type/*` contracts accurately.

---

### Stage I6 — Plan 8 Cross-Track Alignment (`Z4` `internal/meta.lt`, `Z6` Declaration-Keyed Identity & Pure-Lite Container Horizon) (`Steps I6.1–I6.2`, `Gate I6`)

Ensure Plan 8 (`Stages Z0–Z8`) and future freestanding container upgrades plug cleanly into the zero-exception `lib/internal/` architecture.

#### Step I6.1 — Coordinate Reflection Metadata (`lib/internal/meta.lt` → `lib/type/meta.lt`)
- For Plan 8 `Stage Z4`, declare compiler-evaluated reflection properties (`Type.bitSize`, `Type.byteSize`, `Type.byteAlign`, `Enum.name`, `Enum.value`) with `#intrinsic` strictly in `lib/internal/meta.lt`, and re-export them from `lib/type/meta.lt` (exported by `lib/$preload.lt`).
- Register them in `I4.2`'s explicit `#intrinsic` registry so zero unvalidated reflection stubs exist.

#### Step I6.2 — Coordinate Declaration-Keyed `#intrinsic` Identity (`Z6.1`) & Pure-Lite Container Upgrade Path
- Align Plan 8 `Z6.1` so `check.lt` and `lower-types.lt` identify built-in primitives & containers strictly by their resolved `lib/internal/*` `#intrinsic` backing declaration (never bare string names).
- Document and preserve the clean incremental migration path inside `lib/type/*` for retiring `lib/internal/containers.lt` entries one by one into pure Lite over `lib/internal/mem.lt` (`RawPtr<T>` + `Drop`/`Copy`) without touching public signatures:
  1. `Slice<T>` → `record { ptr: RawPtr<T>; len: Int; }` (easiest first candidate — removes `RawSlice`)
  2. `Rc<T>` → `record { cell: RawPtr<RcCell<T>>; }` with `Drop` & `Copy` (removes `RawRc`)
  3. `List<T>`, `Map<K, V>`, `Set<T>`, `String` → pure-Lite CoW/SSO records over `internal/mem.lt` + `core/allocator.lt` (eventually shrinking `lib/internal/` down to just `primitives.lt`, `mem.lt`, `lifecycle.lt`, `target.lt`, `coro.lt`, `meta.lt`!)

#### `Gate I6`
- Plan 8 and Plan 9 invariants are 100% consistent with zero conflicting module ownership; reflection and declaration-keyed identity tests pass across all 3 backends.

---

### Stage I7 — Permanent Cleanliness Audit Guard, Living Docs & 3-Gen Bootstrap Promotion (`Steps I7.1–I7.3`, `Gate I7`)

Lock the invariant permanently in CI/tests, bring every doc in sync, and promote verified 3-generation bootstrap seeds.

#### Step I7.1 — Permanent Repo-Wide `#intrinsic` Audit Test
- Add `lib/tests/compiler/codegen/intrinsic-audit.test.lts` that walks every `.lt` and `.lts` file under `lib/` (excluding `lib/internal/` and `lib/tests/` and `lib/lite/compiler/`) and asserts:
  1. **Zero `#intrinsic` tokens/declarations** exist anywhere outside `lib/internal/*`.
  2. **`lib/internal/primitives.lt`** has **zero `import` statements**.
  3. **`lib/internal/mem.lt`** does not import `type/string`.
  4. **`lib/lite/compiler/check.lt`** contains no `isTrustedIntrinsicDeclPath` or `ds/arena.lt` `#intrinsic` carve-out.

#### Step I7.2 — Living Documentation Sync
- Update all affected docs (using strictly `lite://` links):
  - [`docs/compiler/internals/lite-check.md`](lite://repo/docs/compiler/internals/lite-check.md) (confirm zero-exception `lib/internal/*` declaration rule + `lib/type/*`/`lib/core/*` import boundary + explicit registry validation),
  - [`docs/composition-and-interfaces.md`](lite://repo/docs/composition-and-interfaces.md) (note `Init`/`Move`/`Copy`/`Drop` declared in `lib/internal/lifecycle.lt` and re-exported by `type/lifecycle` & `type/ops`),
  - [`docs/decisions-and-open-questions.md`](lite://repo/docs/decisions-and-open-questions.md) (record the zero-exception `lib/internal/`-only `#intrinsic` decision),
  - [`docs/memory-and-performance.md`](lite://repo/docs/memory-and-performance.md), [`lib/README.md`](lite://repo/lib/README.md), and [`docs/compiler/README.md`](lite://repo/docs/compiler/README.md).
- Run `./bin/lite docs --check` and confirm 100% link validity.

#### Step I7.3 — Dedicated Atomic 3-Gen Bootstrap Seed Promotion
- Run `./bin/lite bootstrap promote` and commit updated `bootstrap/compiler.c` and `bootstrap/compiler.wasm` in their own dedicated atomic commit (never mixed with compiler/stdlib edits).
- Run full cross-target verification: `./bin/lite bootstrap verify`, `./bin/lite test --full`, `host.test.ts`, `contracts.test.ts`, `grammar.test.ts`, and `site/build.test.ts`.

#### `Gate I7`
- 3-generation fixed point verified across C11 (`-std=c11 -O3 -Wall -Wextra -Werror`), Direct `.wasm`, and cross-bootstrap.
- `intrinsic-audit.test.lts`, `intrinsic-boundary.test.lts`, all Plan 5–9 suites, and `./bin/lite docs --check` are 100% green.

---

## 4. Verification & Touch Matrix

| Stage | Primary Target Files | Verification Gate |
|---|---|---|
| `I0` | `lib/ds/arena.lt`, `lib/internal/{primitives,mem,target,lifecycle}.lt`, `lib/type/{unit,lifecycle,ops}.lt`, `check.lt` | `ds-arena`, `lifecycle-defer`, `core-drop-audit`, `litemir` (C11/WASM/LVM); `primitives.lt` 0 imports |
| `I1` | `lib/internal/{format,primitives}.lt`, `lib/type/{float,simd}.lt`, `lmir.lt`, `lower-call.lt` | `wasm.test.lts` (SIMD128), `alias-and-distinct`, float/SIMD suites (C11/WASM/LVM); 0 `#intrinsic` in scalars/SIMD |
| `I2` | `lib/internal/{coro,ops}.lt`, `lib/type/{resumable,ops}.lt`, `check.lt`, `lower-coro.lt` | All 8 Plan 7 resumable suites + 3 contracts + operator/trait suites (C11/WASM/LVM); 0 `#intrinsic` in `resumable.lt`/`ops.lt` |
| `I3` | `lib/internal/containers.lt`, `lib/type/{string,array,slice,list,map,set,rc,soa}.lt`, `check.lt`, `lower*.lt` | All collection/string/slice/SoA/Rc/showcase suites (C11/WASM/LVM); **0 `#intrinsic` outside `lib/internal/`** |
| `I4` | `lib/lite/compiler/{check,lower,validate}.lt`, `lifecycle-defer.test.lts`, `intrinsic-boundary.test.lts` | Zero-exception boundary + registry validation + negative rejection suite across all disallowed paths |
| `I5` | `lib/lite/docgen.lt`, `lib/lite/compiler/lsp.lt`, `site/` | Distinct `PureLite`/`Intrinsic`/`IntrinsicProtected`/`Extern` badges; `site/build.test.ts`; LSP tests |
| `I6` | `lib/internal/meta.lt`, `lib/type/meta.lt`, `check.lt`, `lower-types.lt` | Plan 8 `Z4`/`Z6` alignment; declaration-keyed identity & reflection suites (C11/WASM/LVM) |
| `I7` | `intrinsic-audit.test.lts`, `docs/*`, `lib/README.md`, `bootstrap/*` | Repo-wide 0-leak audit + `./bin/lite docs --check` + `./bin/lite bootstrap promote` 3-gen fixed point |
