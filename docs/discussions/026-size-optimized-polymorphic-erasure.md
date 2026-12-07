# Topic 026 — Ultra-Compact Optimization Mode (`-O0`..`-Oz`, Codegen Size/Speed Fixes & Polymorphic Erasure)

Status: **In Discussion (Draft — NOT locked; awaiting owner final evaluation)**.

## Measured Repo Ground Truth (2026-12-07)

Profiling the live bootstrap artifacts (`bootstrap/compiler.c` = **`33.52 MB`**, `546,106` lines; `bootstrap/compiler.wasm` = **`4.72 MB`**, `2,582` functions) exposed **five concrete root causes** driving both output size bloat and slow bootstrap/dev iteration loops:

| # | Root Cause | Measured Cost (Live Repo) | Affects C11? | Affects Direct `.wasm`? | Affects Future `.ll`/`.clif`? |
|---|---|---|---|---|---|
| **1** | **C11 text noise** (`else {\n  if (` nesting up to **544 spaces** indent, **110,564** redundant `(void)lt_v_*;` lines, empty `{}`) | **`17.71 MB` (`51.3%`)** of `compiler.c` (`11.52 MB` spaces + `6.19 MB` `(void)`) | Yes (massive `clang` parse time!) | No | No |
| **2** | **Zero `switch` / `br_table` in LiteMIR** (`0` `switch (` vs **`55,887`** `if (` statements!) | `WasmOpcode.byte` = **`227.5 KB`** of nested `else { if }`; huge WASM `if/else` ladders | Yes | Yes | Yes |
| **3** | **Fixed `[T; N]` array indexing lowered as `N`-way `if` chains** | `sha256Compress` = **`387.7 KB`** (**`532` `if`s** for `w[i]` on `[UInt4; 64]`!) | Yes | Yes | Yes |
| **4** | **Unbounded inlining in `opt.lt`** (`inlineSmallWrappers` + `inlineStatementCalls` with no fanout/size budget) | **`10.37 MB` (`30.9%`)** `_d_inl` lines in C; **`275` WASM functions `>= 5 KB`** = **`2.59 MB` (`55%`)** of `compiler.wasm`! | Yes | Yes | Yes |
| **5** | **Monomorphization duplication + zero Identical-Code Folding (ICF)** | **`760` generic fns (`3.11 MB` C)**: `List<T>` stamps **`582` fns (`2.49 MB`)** including **`88` copies** of `ensureUnique` (`1.22 MB`), **`88`** of `release`, **`81`** of `retain` (which doesn't even touch `T`!), plus generic `listTrap<T>`; **`350` WASM bodies (`136.7 KB`)** are already **100% byte-identical**! | Yes | Yes | Yes |

> **Key insight:** Fixing these at the **LiteMIR + `opt.lt` + `emit-c.lt` + stdlib container core** level immediately slashes both `compiler.c` (`33.5 MB` → `~6–9 MB`) and `compiler.wasm` (`4.72 MB` → `~1.5–2.2 MB`), accelerates bootstrap/dev iteration dramatically, AND automatically feeds clean, compact IR to future `.ll` (LLVM) / `.clif` (Cranelift) backends!

---

## Draft Specification (Two-Track Architecture)

### Track 1 — Immediate Universal Size & Iteration-Speed Fixes *(Benefits ALL Profiles `-O0`..`-Oz`)*

#### 1.1 Clean, Compact C11 Emission (`lib/lite/compiler/emit-c.lt`)
- Emit flat `else if (...)` instead of nested `else {\n    if (...)` (eliminates 544-space runaway indentation).
- Use compact indentation (2 spaces default, capped max indent, 0 spaces under `-Os`/`-Oz`).
- Eliminate the `110,564` redundant `(void)lt_v_*;` lines (mark params/locals with `LT_UNUSED` or emit `(void)` only when genuinely unreferenced).
- Elide empty `{}` statement blocks and unused temporary declarations.
- **Standalone impact:** Immediately cuts `bootstrap/compiler.c` by **~50%** (`33.5 MB` → `~15 MB`) with zero semantic change.

#### 1.2 Real `StmtKind.Switch` in LiteMIR (`lmir.lt`, `lower.lt`, `opt.lt`, `emit-c.lt`, `emit-wasm.lt`, `lvm.lt`)
- Lower dense integer / enum-tag `match` expressions (threshold e.g. `>= 3` arms on constant scalar/enum discriminants) into a structured `StmtKind.Switch` node in LiteMIR:
  - **C11 (`emit-c.lt`):** emits native C `switch (scrutinee) { case K: ... break; default: ... }`.
  - **Direct `.wasm` (`emit-wasm.lt`):** emits native WASM `br_table` over dense case ranges (falling back to compact binary search for sparse values).
  - **LiteVM (`lvm.lt`):** emits jump-table dispatch.
  - **Future `.ll` / `.clif`:** maps 1-to-1 to native `switch` IR.

#### 1.3 Real Indexed Fixed-Array `[T; N]` Loads & Stores in LiteMIR
- Replace `N`-branch `if (idx == 0) ... else if (idx == 1) ...` chains for fixed-array dynamic indexing (`arr[i]` and `arr[i] = v`) with direct bounds-checked indexed memory access:
  - **C11:** `arr.data[idx]` (emit `[T; N]` backed by a real C array `T data[N];` inside the wrapper struct instead of `._0, ._1, ..., ._63` named fields!).
  - **Direct `.wasm` / LiteVM:** `base + idx * sizeof(T)` with single bounds check.
  - **Impact:** Shrinks `sha256Compress` from `387.7 KB` / `532` `if`s down to ~`5 KB` and speeds up crypto/codec loops dramatically!

#### 1.4 Pure-Lite Non-Generic Byte-Level Core for Containers (`lib/type/list.lt`, `map.lt`, `set.lt`) — Zero Boxing!
- Factor type-independent memory/capacity/refcount logic into **single non-generic functions**:
  - `list.lt`: `rawListRetain`, `rawListRelease(elemBytes, dropElemFn?)`, `rawListEnsureUnique(hdrBytes, elemBytes, copyElemFn?)`, `rawListWithCapacity(hdrBytes, elemBytes)`, and make `listTrap(msg: String): Never` non-generic!
  - `map.lt` / `set.lt`: factor `rawMapAllocHeader`, `rawMapDetachHeader`, `rawMapRehash` similarly.
- Generic `List<T>` / `Map<K, V>` / `Set<T>` methods remain **100% unboxed** on hot `at` / `setAt` / `pushBack` fast paths, delegating slow growth/CoW/release paths to the 1 shared core (`88` copies of `ensureUnique` → **`1` copy**!).

#### 1.5 Fanout-Capped Inlining & Exact Identical-Code Folding (`ICF`) in `lib/lite/compiler/opt.lt`
- **Call-site fanout & caller-growth budget:** Heuristic inlining (`#inline(.Hint)` / unannotated) is gated by `(calleeStmts * callSiteCount <= budget)` and a per-caller statement cap, stopping single helpers from inflating 275 functions past `5 KB`. (`#inline(.Always)` remains unconditional for semantic transparent HOFs / `Coro`.)
- **Exact Identical-Code Folding (`ICF`):** Canonical structural hashing of lowered LiteMIR function bodies (and WASM code bodies) folds byte/IR-identical functions into one canonical target and rewrites calls/table entries (immediately deletes **350+ duplicate WASM bodies** = `137 KB+`, plus identical `Drop`/`Copy`/thunks).

---

### Track 2 — Optimization Profiles (`-O0`..`-Oz`), Composable Flags & `-Oz` Polymorphic Erasure

#### 2.1 CLI & `lite.lt` Profiles + Orthogonal Override Flags

Presets bundle clean defaults, and individual knobs can be overridden on any profile:

| Profile | Intended Use | `--inline` | `--generics` | `--icf` | `--compact-c` |
|---|---|---|---|---|---|
| **`-O0`** | Ultra-fast dev & test iteration | `always-only` | `mono` | `off` | `clean` |
| **`-O1`** | Balanced default (native C11) | `small` *(fanout-capped)* | `mono` | `on` | `clean` |
| **`-O2`** | Peak runtime speed | `full` | `mono` | `on` | `clean` |
| **`-Os`** | Size-balanced *(default for Playground/bootstrap `.wasm`)* | `always-only` *(or tiny 1-expr wrappers)* | `mono` *(with Track 1 shared container cores)* | `on` | `terse` |
| **`-Oz`** | Ultra-compact minimum binary size | `always-only` | `erased` | `on` | `terse` *(0 indent, short IDs)* |

**Individual override flags (usable with any `-O*` profile or in `lite.lt`):**
- `--inline=always-only|small|full` *(lets users turn heuristic inlining off on any profile while preserving `#inline(.Always)` semantics!)*
- `--generics=mono|erased` *(switches generic compilation between monomorphized and polymorphic erasure!)*
- `--icf=on|off`
- `--compact-c=clean|terse`

#### 2.2 `-Oz` / `--generics=erased`: Hybrid Stack-Unboxed `TypeDesc` Polymorphic Erasure
Instead of heap-boxing every `Int` or `Record`:
- Emit one static `const LtTypeDesc` in `.rodata` per concrete type `T`:
  ```c
  typedef struct {
      uint32_t byteSize;
      uint32_t byteAlign;
      void (*copyFn)(void *dst, const void *src);   // NULL if trivially copyable (memcpy!)
      void (*dropFn)(void *ptr);                    // NULL if trivial drop (no-op!)
      const char *typeName;
  } LtTypeDesc;
  ```
- **Shared erased body for eligible generic functions (`fn<T: Type>(...)`):**
  - Compiled **once** taking `const LtTypeDesc *tDesc` (+ interface vtable pointers for constrained `T: Type<I>`).
  - **Hybrid value passing (0 heap boxing!):**
    - Trivially copyable values `<= 8 bytes` pass in a raw 64-bit word (`uint64_t` / `i64`) — zero stack addressing!
    - Larger or non-trivial `Copy`/`Drop` values pass via stack-slot pointer (`void *` in C11 / linear-memory `i32` ptr in WASM) — zero heap allocation!
  - **Always kept specialized (never erased):** `#inline(.Always)` functions, `comptime`-value-parameterized generics (`Simd<T, N>`, `[T; N]`), and `SoA` layouts.
- **Zero semantic divergence invariant:** Every test in the verification corpus MUST produce bit-identical results under `-O0`, `-O1`, `-O2`, `-Os`, and `-Oz` across C11, Direct `.wasm`, and LiteVM!

---

## Expected Size & Iteration Impact

| Artifact | Current (Measured) | After Track 1 | After Track 2 (`-Os` / `-Oz`) |
|---|---|---|---|
| `bootstrap/compiler.c` | **`33.52 MB`** (`546K` lines) | **`~6–9 MB`** (~4× smaller) | **`~4–6 MB`** (`-Oz` terse) |
| `bootstrap/compiler.wasm` | **`4.72 MB`** (`2,582` fns) | **`~1.8–2.5 MB`** (~2–2.5× smaller) | **`~1.2–1.7 MB`** (`-Oz`) |
| Bootstrap / `clang` iteration | Baseline | **Much faster** (4× less C to lex/parse + no 544-deep nesting) | `-O0` gives fastest inner dev loop |

---

## Open Questions for Owner Review (Before Locking)

1. **Bootstrap & Playground default profiles:** Should `bootstrap/compiler.wasm` & Playground `.wasm` default to **`-Os`** (or **`-Oz`**), native compiler builds to **`-O1`** (or **`-Os`**), and `lite test` / dev loops to **`-O0`**?
2. **Track 1 priority:** Confirm Track 1 (C11 cleanup + `Switch`/`br_table` + `[T; N]` indexing + `rawList`/`rawMap` core + inliner fanout cap + ICF) should land **as early as possible** (immediate relief on `33.5 MB` C, `4.72 MB` WASM, and iteration speed) ahead of Track 2's full `-Oz` `TypeDesc` erasure!
3. **`--generics=erased` implementation choice:** Confirm **hybrid stack-unboxed `TypeDesc`** (word-passed `<= 8B` trivial types, stack-pointer-passed larger structs, 0 heap boxing) vs. adding a separate heap-boxed `tagged-box` mode.
