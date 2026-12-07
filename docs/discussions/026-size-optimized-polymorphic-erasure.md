# Topic 026 — Ultra-Compact Optimization Mode (`-O0`..`-Oz`, Codegen Size/Speed Fixes & Polymorphic Erasure)

Status: **Locked & Reported (2026-12-08)**.

## Measured Repo Ground Truth (2026-12-07)

Profiling the live bootstrap artifacts (`bootstrap/compiler.c` = **`33.52 MB`**, `546,106` lines; `bootstrap/compiler.wasm` = **`4.72 MB`**, `2,582` functions) exposed **five concrete root causes** driving both output size bloat and slow bootstrap/dev iteration loops:

| # | Root Cause | Measured Cost (Live Repo) | Affects C11? | Affects Direct `.wasm`? | Affects Future `.ll`/`.clif`? |
|---|---|---|---|---|---|
| **1** | **C11 text noise** (`else {\n  if (` nesting up to **544 spaces** indent, **110,564** redundant `(void)lt_v_*;` lines, empty `{}`) | **`17.71 MB` (`51.3%`)** of `compiler.c` (`11.52 MB` spaces + `6.19 MB` `(void)`) | Yes (massive `clang` parse time!) | No | No |
| **2** | **Zero `switch` / `br_table` in LiteMIR** (`0` `switch (` vs **`55,887`** `if (` statements!) | `WasmOpcode.byte` = **`227.5 KB`** of nested `else { if }`; huge WASM `if/else` ladders | Yes | Yes | Yes |
| **3** | **Fixed `[T; N]` array indexing lowered as `N`-way `if` chains** | `sha256Compress` = **`387.7 KB`** (**`532` `if`s** for `w[i]` on `[UInt4; 64]`!) | Yes | Yes | Yes |
| **4** | **Unbounded inlining in `opt.lt` + `505` `#inline(...)` sites across `lib/` (incl. Wave 13 `11B` checked `OvfTuple` ops!)** (`64` in `scalar-ops.lt`, `52` in `int.lt`, `52` in `uint.lt`, `43` in `simd.lt`, `31` in `gfx/surface.lt`, `24` in `io.lt`, `14` in `string.lt`, `11` in `list.lt`; `02a35b27` proved inline `OvfTuple` overflow checks alone added **`+829 KB` WASM / `+7.49 MB` C**!) | **`10.37 MB` (`30.9%`)** `_d_inl` lines in C; **`275` WASM functions `>= 5 KB`** = **`2.59 MB` (`55%`)** of `compiler.wasm`! | Yes | Yes | Yes |
| **5** | **Monomorphization duplication + zero Identical-Code Folding (ICF)** | **`760` generic fns (`3.11 MB` C)**: `List<T>` stamps **`582` fns (`2.49 MB`)** including **`88` copies** of `ensureUnique` (`1.22 MB`), **`88`** of `release`, **`81`** of `retain` (which doesn't even touch `T`!), plus generic `listTrap<T>`; **`350` WASM bodies (`136.7 KB`)** are already **100% byte-identical**! | Yes | Yes | Yes |

> **Key insight:** Fixing these at the **LiteMIR + `opt.lt` + `emit-c.lt` + stdlib container core** level immediately slashes both `compiler.c` (`33.5 MB` → `~6–9 MB`) and `compiler.wasm` (`4.72 MB` → `~1.5–2.2 MB`), accelerates bootstrap/dev iteration dramatically, AND automatically feeds clean, compact IR to future `.ll` (LLVM) / `.clif` (Cranelift) backends!

---

## Locked Specification (Two-Track Architecture)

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

#### 1.4.5 Automatic Generic Parameter Pruning / Polymorphization (Zero-Cost General Rule!)
- **First Rule of Thermo-Lite-Dynamics — works automatically on *every* generic type/function, not just `List`:**
  - Before monomorphizing any generic function or method `MyType<T, U, V, N: Int>.foo(...)`, compute the **used generic parameter mask** (which type/`comptime` params actually affect `foo`'s ABI signature, field offsets, `Copy`/`Drop`, or `Type<P>.*` queries):
    - If `foo` only uses `<T, V>` (never `U` or `N`), drop unused axes from its instantiation cache key (`MyType<T, *, V, *>.foo`)!
    - If `foo` uses **none** of its generic params (e.g., `List<T>.retain`, `List<T>.isEmpty`, `listTrap<T>`, `Map<K, V>.length`) or only uniform pointer/word fields, compile it **once** instead of `N` times!
  - **Layout/ABI equivalence keys (`--generics=shared-abi` / `-Os`):** Functions whose body only depends on `(byteSize, byteAlign, isTrivialCopy, isTrivialDrop)` share one instantiation across all ABI-identical types (e.g., `Int` / `UInt` / `Float8` / pointers)!
  - **Double win:** Shrinks emitted C/WASM **AND** slashes compiler iteration time (the compiler never lowers, optimizes, or emits the pruned copies in the first place — 0 boxing, 0 runtime cost!).

#### 1.5 `#inline(.Required)`, Fanout-Capped Inlining & Exact Identical-Code Folding (`ICF`) in `lib/lite/compiler/opt.lt`
- **4-tier `InlineMode` (`lib/lite/intrinsic/attrs.lt`):**
  - `.Never` — never inline.
  - `.Hint` — heuristic inline (subject to profile/fanout budget).
  - `.Always` — strong performance hint (inlined in `-O1`/`-O2`, **overridable / disableable** in `-Odev`/`-O0` & `-Oz` via `--inline=required-only`!).
  - `.Required` *(NEW!)* — **semantically required** inline (only for transparent HOFs carrying `yield`/`.await` across closures or intrinsic wrappers required for correctness — never disabled even in `-Odev`/`-O0`/`-Oz`).
  - Audit the `505` existing `#inline(...)` sites across `lib/`: downgrade performance-only multi-stmt helpers (including checked `OvfTuple` arithmetic in `scalar-ops.lt`/`int.lt`/`uint.lt`) to `.Hint` / unannotated + outline shared overflow trap paths & range-eliminate proven-safe ops, reserving `.Required` strictly for semantic-mandatory sites.
- **Required — Call-site fanout & caller-growth budget:** Heuristic inlining is gated by `(calleeStmts * callSiteCount <= budget)` and a per-caller statement cap (`OptConfig.inlineFanoutCap`, `OptConfig.inlineMaxCallerStmts`), stopping single helpers from inflating `275` functions past `5 KB`.
- **Required — Exact Identical-Code Folding (`ICF`):** Canonical structural hashing of lowered LiteMIR function bodies (and WASM code bodies) folds byte/IR-identical functions into one canonical target and rewrites calls/table entries (immediately deletes **350+ duplicate WASM bodies** = `137 KB+`, plus identical `Drop`/`Copy`/thunks).

---

### Track 2 — Pure Overwritable `OptConfig` Presets (`-O0`..`-Oz`) & `-Oz` Polymorphic Erasure

#### 2.1 Optimization Ladders Are Pure Overwritable `OptConfig` Presets (Zero Hardcoded Profile Magic!)

All `-O*` ladders (`-O0`, `-O1`, `-O2`, `-Os`, `-Oz`) are **pure-Lite `OptConfig` preset values** — never hardcoded special branches in the compiler! Any field can be customized per target (`c11`, `wasm`, `lvm`), per custom named profile in `lite.lt` (e.g. `-O wasmTiny`), or via CLI override flags:

```lite
pub OptConfig := record {
    pub inline: InlineLevel = .Small;          // .RequiredOnly | .AlwaysOnly | .Small | .Full
    pub inlineFanoutCap: Int = 8;
    pub inlineMaxCallerStmts: Int = 200;
    pub generics: GenericStrategy = .Mono;     // .Mono | .AbiShare | .StackErased | .BoxedErased
    pub switchLowering: Bool = true;           // LiteMIR Switch -> C switch / WASM br_table
    pub indexedArrays: Bool = true;            // [T; N] direct indexed load/store
    pub icf: Bool = true;                      // Identical-Code Folding
    pub constantFold: Bool = true;
    pub dce: Bool = true;
    pub noSuspendElision: Bool = true;
    pub compactC: CFormatMode = .Clean;        // .Readable | .Clean | .Terse
    pub wasmLocalCoalesce: Bool = false;
    pub preserveNames: Bool = false;           // keep source-mapped names & debug metadata (`-Odev` / `-O0`)
    pub debugAssertions: Bool = false;         // dev-mode checks & diagnostics (`-Odev` / `-O0`)
};
```

| Preset | Intended Use | `inline` | `generics` | `icf` | `compactC` | `preserveNames` | `wasmLocalCoalesce` |
|---|---|---|---|---|---|---|---|
| **`-Odev` / `-O0`** | Fast dev/test loop, direct debugging, source reasoning & analysis | `.RequiredOnly` | `.Mono` | `false` | `.Clean` | `true` | `false` |
| **`-O1`** | Balanced default (fast native builds) | `.Small` *(fanout-capped)* | `.Mono` | `true` | `.Clean` | `false` | `false` |
| **`-O2`** | Peak runtime speed (native CLI / production compiler) | `.Full` | `.Mono` | `true` | `.Clean` | `false` | `false` |
| **`-Os`** | Size-balanced fast binaries (installed native toolchain / Playground) | `.AlwaysOnly` *(or `.RequiredOnly`)* | `.AbiShare` | `true` | `.Terse` | `false` | `true` |
| **`-Oz`** | Ultra-compact minimum binary size (distributed bootstrap seed / tiny WASM) | `.RequiredOnly` | `.StackErased` | `true` | `.Terse` *(0 indent, short IDs)* | `false` | `true` |

#### 2.1.1 Custom Project / Workspace Presets & Toolchain Distribution Strategy
- **User / project / workspace presets in `lite.lt`:** Any project or workspace can define custom named presets — either **inheriting/overriding** any Lite built-in preset (`OptConfig.O1`, `OptConfig.Oz`, etc.) or another user preset, **or** defining a preset from scratch with no parent default (`lite build -O myPreset`):
  ```lite
  // Example in `lite.lt` (all built-in `-O*` presets are ordinary `OptConfig` values too):
  pub optPresets := {
      wasmFast = { ...OptConfig.O1, generics = .AbiShare, wasmLocalCoalesce = true },
      tinySeed = { ...OptConfig.Oz, inline = .RequiredOnly, generics = .StackErased },
      custom   = OptConfig { /* explicit fields from scratch, no default parent */ ... },
  };
  ```
- **Every `GenericStrategy` mode (`.Mono` | `.AbiShare` | `.StackErased` | `.BoxedErased`) is configurable in any built-in/custom preset or via CLI `--generics=...`.**
- **Toolchain & distribution defaults:**
  - **Distributed bootstrap seed (`bootstrap/compiler.wasm`, `bootstrap/compiler.c`):** compiled with **`-Oz`** (maximum compactness — one-time seed whose sole job is compiling the fast native toolchain!).
  - **Installed native compiler binary (produced by the seed):** compiled with **`-Os` / `-O2`** for maximum everyday compilation throughput.
  - **Browser Playground `.wasm`:** compiled with **`-O1` / `-O2`** for snappy in-browser execution (with `-Os` / `-Oz` selectable in preset/UI).
  - **Development, debugging & `lite test`:** **`-Odev` / `-O0`** (1-to-1 source reasoning, preserved names, `.RequiredOnly` inlining, fastest iteration loop).

**CLI overrides (composable on top of ANY `-O*` preset or custom `lite.lt` profile):**
- `--inline=required-only|always-only|small|full`
- `--generics=mono|abi-share|stack-erased|boxed-erased`
- `--icf=on|off`, `--switch=on|off`, `--compact-c=readable|clean|terse`, `--wasm-coalesce=on|off`

#### 2.2 Selectable `GenericStrategy` Tiers (`.Mono` / `.AbiShare` / `.StackErased` / `.BoxedErased`)
- **`.Mono`** *(default in `-Odev`/`-O0`, `-O1`, `-O2`)*: Unboxed specialization per distinct used type (with Track 1 unused-axis pruning + `rawList`/`rawMap` cores!).
- **`.AbiShare`** *(default in `-Os`)*: Unboxed specialization per `(byteSize, byteAlign, copyKind, dropKind)` layout class (`Int`/`UInt`/`Float8`/pointers share 1 body; 0 heap, 0 indirection!).
- **`.StackErased`** *(default in `-Oz`)*: Uniform stack-slot pointer `TypeDesc` erasure (1 shared body for all `T`; 0 heap boxing — details below).
- **`.BoxedErased`** *(selectable tier for research, benchmarking & extreme uniform-word erasure)*: Uniform 1-word tagged/heap-boxed erasure (`LtBox { desc, payload }`, inline small scalars in tag bits, heap-alloc larger structs), selectable in any `OptConfig` preset or via `--generics=boxed-erased` without penalizing `-Oz`'s `.StackErased` default.

#### 2.3 `-Oz` / `--generics=stack-erased`: Uniform Stack-Slot `TypeDesc` Polymorphic Erasure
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
  - **Uniform stack-slot pointer value passing (0 heap boxing, 0 runtime `isInlineWord` branch!):**
    - Every erased `T` value passes via a uniform caller stack-slot pointer (`void *` in C11 / linear-memory `i32` ptr in WASM; returns use a hidden out-ptr param) — 1 single uniform signature across all `T`, 0 heap allocation (`T <= 8B` unboxed scalar/pointer sharing is already covered by `.AbiShare` in `-Os`!).
    - `Type<T>.byteSize`, `Type<T>.byteAlign`, and `Type<T>.name` read directly off `tDesc` without forcing `.Mono` fallback.
  - **Always kept specialized (never erased):** `#inline(.Required)` functions, `comptime`-value-parameterized generics (`Simd<T, N>`, `[T; N]`), and `SoA` layouts.
- **Zero semantic divergence invariant:** Every test in the verification corpus MUST produce bit-identical results under `-O0`, `-O1`, `-O2`, `-Os`, and `-Oz` across C11, Direct `.wasm`, and LiteVM!

---

## Expected Size & Iteration Impact

| Artifact | Current (Measured) | After Track 1 | After Track 2 (`-Os` / `-Oz`) |
|---|---|---|---|
| `bootstrap/compiler.c` | **`33.52 MB`** (`546K` lines) | **`~6–9 MB`** (~4× smaller) | **`~4–6 MB`** (`-Oz` terse) |
| `bootstrap/compiler.wasm` | **`4.72 MB`** (`2,582` fns) | **`~1.8–2.5 MB`** (~2–2.5× smaller) | **`~1.2–1.7 MB`** (`-Oz`) |
| Bootstrap / `clang` iteration | Baseline | **Much faster** (4× less C to lex/parse + no 544-deep nesting) | `-O0` gives fastest inner dev loop |

---

## Locked Decisions Summary (Owner Accepted 2026-12-08)

- **Track 1 (High-Priority Immediate Relief — prioritize ASAP):**
  1. Clean C11 emission (`else if`, capped/compact indent, drop `110K` redundant `(void)` lines & empty `{}`).
  2. Real LiteMIR `StmtKind.Switch` (`C11 switch`, `WASM br_table`, `LiteVM` jump table).
  3. Real bounds-checked `[T; N]` indexed load/store (zero safety lost — 1 unsigned bounds check + indexed access).
  4. Pure-Lite non-generic byte-level cores (`rawList`/`rawMap`/`rawSet`, flat unboxed elements — zero `Box`, plus non-generic `listTrap`).
  5. Automatic unused-generic-axis pruning / polymorphization (Section 1.4.5).
  6. `#inline(.Required)` tier + `505`-site `#inline` audit (including Wave 13 `OvfTuple` checked-op downgrade, range elimination & cold trap outlining), **required** inliner fanout cap, and **required** Identical-Code Folding (`ICF`).
- **Track 2 (Pure Overwritable `OptConfig` Presets & Polymorphic Erasure):**
  1. All `-O*` ladders (`-Odev`/`-O0`, `-O1`, `-O2`, `-Os`, `-Oz`) are pure overwritable `OptConfig` presets; projects/workspaces define custom named presets in `lite.lt` (inheriting any preset or defined from scratch) and CLI flags override any individual knob.
  2. 4-tier selectable `GenericStrategy` (`.Mono` | `.AbiShare` | `.StackErased` | `.BoxedErased`), defaulting `-Oz` to `.StackErased` (uniform stack-slot pointer + `LtTypeDesc`, 0 heap boxing) with `.BoxedErased` selectable for research/benchmarking/extreme dynamic erasure.
  3. Toolchain distribution defaults: distributed bootstrap seed (`bootstrap/compiler.wasm`/`.c`) compiled at **`-Oz`** → compiles the installed native toolchain at **`-Os`/`-O2`**; Playground `.wasm` defaults to **`-O1`/`-O2`**; dev/test/debug defaults to **`-Odev`/`-O0`**.
- **Handed to Planner** to draft the full stage-by-stage technical implementation plan for owner review & sign-off before execution.
