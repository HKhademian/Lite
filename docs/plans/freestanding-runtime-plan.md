# Lite Freestanding Runtime, SSO String & Native Container Restoration Plan

Status: **Completed (`Gates R0–R4` passed, 2026-12-03 — see [`2026-12-03-freestanding-runtime-report.md`](lite://repo/docs/reports/compiler/2026-12-03-freestanding-runtime-report.md))**. This document specifies the staged freestanding runtime restoration plan (`Stages R0–R4`, `Steps R0.1–R4.2`, `Gates R0–R4`) running **immediately after `Stage 0` (`Gate 0`)** of the active [LiteMIR Hardening, Code Quality, and Internals Documentation Plan](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) and **before `Stages 1–4`** and the follow-up [Workspace, Project Config, Toolchain Manager, and Lib-First Tooling Plan](lite://repo/docs/plans/workspace-and-tooling-plan.md) (`Stages W1–W5`).

> [!NOTE]
> **Plan Chain & Recognizable Stage/Step IDs:**
> 1. **Completed:** [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md) — `Steps 0–5` (v2 self-hosting + v1 retirement complete).
> 2. **Completed:** [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md) — `Stage 0` (`0.1–0.6`, `Gate 0`), then `Stages 1–4` (`1.1–4.2`, `Gates 1–4`).
> 3. **Completed (inserted after `Gate 0`, this plan):** [`freestanding-runtime-plan.md`](lite://repo/docs/plans/freestanding-runtime-plan.md) — **`Stages R0–R4`**, **`Steps R0.1–R4.2`**, **`Gates R0–R4`** (`R` prefix = *Runtime*, preventing ID collisions with `Stages 0–4` and `W1–W5`).
> 4. **Completed:** [`workspace-and-tooling-plan.md`](lite://repo/docs/plans/workspace-and-tooling-plan.md) — `Stages W1–W5`, `Steps W1.1–W5.2`, `Gates W1–W5`.
> 5. **Active Next:** [`portable-vm-inspector-and-dx-plan.md`](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) — `Stages V0–V5`, `Steps V0.1–V5.2`, `Gates V0–V5`.
> 6. **Queued Next:** [`inline-and-parameterized-modules-plan.md`](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) — `Stages M0–M5`, `Steps M0.1–M5.2`, `Gates M0–M5`.
> 7. **Queued Next:** [`state-machines-and-resumables-plan.md`](lite://repo/docs/plans/state-machines-and-resumables-plan.md) — `Stages C0–C7`, `Steps C0.1–C7.3`, `Gates C0–C7` (`Stage C1` is independent).

Follow the **Execution Reporting & Plan-Deviation Protocol** in [`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md#execution-reporting--plan-deviation-protocol) and land each step in atomic commit order (`R0.1 -> R0.2 -> R1.1 -> R1.2 -> R1.3 -> R1.4 -> R2.1 -> R2.2 -> R2.3 -> R3.1 -> R3.2 -> R4.1 -> R4.2`).

---

## 1. Empirical Diagnosis: Why This Plan Runs Before `Stage 1`

Empirical benchmarking in [`2026-12-03-v1-vs-v2-tooling-report.md`](lite://repo/docs/reports/compiler/2026-12-03-v1-vs-v2-tooling-report.md) and the Pages CI timeout audit exposed four runtime regressions introduced when [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) and [`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt) were written as quick bootstrap shims instead of porting Step 0's freestanding runtime from [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md):

1. **String representation (`lt_str`) regressed from 16-byte SSO + embedded `cp_len` to bare `{ ptr, len }`:**
   - Dropped zero-allocation 14-byte Small String Optimization (SSO) for single scalars (`at()`), short slices, tokens, and keys; dropped O(1) 2-word `str_eq`, O(1) SWAR ASCII checks, and compile-time/slice-time `cp_len` propagation.
2. **UTF-8 metadata/cursor cache regressed from 256-entry 4-way size-protected cache + MRU to 8-entry 1-way direct-mapped tables:**
   - Short 5–40 byte slices in [`lib/data/json.lt`](lite://repo/lib/data/json.lt) and site HTML tools evict 1–2 MB documents every ~8 tokens, causing **$O(N^2)$ byte-0 rescans** (`site-validate` 17.5× slower; `site-docs`/`site-pages`/`site-modules` taking 50–113 s).
   - `str_index_of` dropped `lt_memchr` / `lt_strstr` and miss short-circuiting, scanning UTF-8 scalar-by-scalar with `memcmp` at every position.
3. **`libc` and `libm` crept back into C11 core runtime (`Step 0` regression):**
   - [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) currently emits `malloc`, `calloc`, `realloc`, `free`, `printf`, `snprintf`, `qsort`, `scanf`, `memcmp`, `memcpy`, and `strlen` in core helpers (and tool builders link `-lm`) instead of Step 0's freestanding `lt_mem*`, freestanding allocator, freestanding `libm`, and deterministic `lt_i64_to_str` / `lt_f64_to_str` / `lt_sort`.
4. **Global handle pools replaced direct `{ data, len, cap }` containers (C11 & Direct `.wasm`):**
   - C11 uses global `lt_li_pool[]`, `lt_ls_pool[]`, `lt_msi_pool[]` returning `uint32_t` handles that never reclaim slots (leaking every temporary list/map) and aliases `List<Bool>` / `List<Int32>` onto `int64_t` (8× memory waste).
   - Direct `.wasm` delegates every `String`, `List`, `Map`, and `Set` call across the WASM→JS FFI boundary into [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts), making `strings(200k)` 18× slower (`410 ms` vs `23 ms`) and preventing standalone WASI/Wasmtime execution without JS host shims.

Running `Stages R0–R4` immediately after `Gate 0` (before `Stage 1` Selective ANF and `Stage 2` Semantic Opts) yields three compounding benefits:
- Flattening leftover `v2` paths/symbols and standardizing `Lite*` code identifiers first (`Stage R0`) guarantees all runtime work, `Stages 1–4`, and `Stage 3` online internals docs use final clean paths with zero later churn.
- Promoting the freestanding SSO `lt_str` seed at `Gate R1` makes every tool, test, site build, and 3-generation bootstrap verification across `R2–R4` and `Stages 1–4` **10–30× faster**.
- Landing `#intrinsic #protected` `Init`/`Move`/`Copy`/`Drop` (`Step R2.2`) **before** direct value-struct containers (`Step R2.3`) lets containers wire directly into the final lifecycle machinery once, giving `Stage 1` (ANF temporary cleanup) and `Stage 2` (move elision, zero-init elision) real owned value structs instead of leaking handle pools.

---

## 2. Architecture & Sequencing Overview

```mermaid
flowchart LR
    S0["Stage 0 (0.1-0.6 + Gate 0)"] --> R0["Stage R0: Flatten v2 Paths/Symbols + Lite* Naming + Seed"]
    R0 --> R1["Stage R1: Freestanding lt_mem* + 16-Byte SSO lt_str + SWAR (C11) + Seed"]
    R1 --> R2["Stage R2: Zero-libc/libm Core + #intrinsic #protected Lifecycle + Direct Containers (C11)"]
    R2 --> R3["Stage R3: Native Linear-Memory 2xi64 SSO String & Containers (WASM)"]
    R3 --> R4["Stage R4: Remaining Canonical-Op Cleanups + 3-Gen Seed Promotion + Benchmark Gate"]
    R4 --> S1["Stage 1 (ANF + Lifecycle Cleanup) & Stage 2 (Semantic Opts)"]
    S1 --> S3["Stage 3 (Docs) & Stage 4 (Enum .name)"]
    S3 --> W["workspace-and-tooling-plan (W1-W5) + record #overlap -> Pure-Lite String"]
```

---

## 3. Stage R0 — Flatten `v2` Migration Paths/Symbols & Adopt `Lite*` Code Identifiers

Now that legacy v1 is retired, remove all leftover `v2` directory/file/symbol scaffolding and align compiler code identifiers with the canonical readable `Lite*` terminology (`LiteToken`, `LiteAST`, `LiteDecl`, `LiteCheck`, `LiteIR`/`LiteMIR`, `LiteVM`) in atomic commit order (`R0.1 -> R0.2`):

### Step R0.1 — Flatten Compiler Tree & Rename `v2` Files
- Move `lib/lite/compiler/v2/*` directly into `lib/lite/compiler/` and rename `v2-root.lts` → `lib/lite/compiler/root.lts`.
- Rename `site/v2-compile.ts` → `site/compile.ts` (updating all `site/` imports).
- Rename the 9 `compiler/tests/codegen/v2-*.test.lts` suites to clean canonical names (`frontend.test.lts`, `lsp.test.lts`, `litemir.test.lts`, `litevm.test.lts`, `litevm-parity.test.lts`, `wasm.test.lts`, `site-wasm.test.lts`, `compiler-wasm.test.lts`, `c-pkg.test.lts`).
- Update `compiler/bootstrap/seed.ts` (`entry`), `tools/src/bootstrap.lts`, `compiler/scripts/self-host*.sh`, `compiler/scripts/build-native-cli.sh`, and cross-links across `compiler/*.md` (preserving dated historical reports such as `compiler/reports/2026-12-03-v1-vs-v2-tooling-report.md` untouched).

### Step R0.2 — Purge `v2*` Aliases/Symbols, Align `Lite*` Code Identifiers & Promote Flattened Seed
- Replace `lite/compiler/v2/*` imports and `v2Lex` / `v2Ast` / `v2Chk` / `v2Lt` / `v2Lmir` / `v2Lvm` aliases (~1,346 sites across `lib/`, `tools/`, `site/`, `compiler/tests/`) with clean canonical names (`lexer`, `ast`, `check`, `lowerTypes`, `litemir`, `litevm`).
- Align public compiler types/modules cleanly with `LiteToken` / `LiteAST` / `LiteDecl` / `LiteCheck` / `LiteMIR` / `LiteVM` (keeping `--dump-lmir` and `--run-lvm` CLI flags supported as short forms).
- Run `./bin/lite bootstrap promote` so `compiler/bootstrap/{seed.ts,compiler.c,compiler.wasm}` record `entry = "lib/lite/compiler/root.lts"` with matching `sourceSha256` and 3-generation fixed points.

### Gate R0
- Zero remaining non-historical `v2` paths, `lite/compiler/v2` imports, or `v2*` compiler aliases.
- `./bin/lite bootstrap verify` confirms 3-generation fixed points on the flattened `lib/lite/compiler/root.lts` entry.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, and `site/build.test.ts` pass cleanly.

---

## 4. Stage R1 — Freestanding Memory Primitives & 16-Byte SSO `lt_str` in `emit-c.lt`

Recover and upgrade v1's Step 0 freestanding string core (`1341d4a1:lib/lite/compiler/emit-c.lt`) inside `lib/lite/compiler/emit-c.lt`, combined with portable 64-bit SWAR UTF-8 acceleration, in atomic commit order (`R1.1 -> R1.2 -> R1.3 -> R1.4`):

### Step R1.1 — Freestanding Memory Primitives (Zero `libc`)
- Emit freestanding `lt_memcpy`, `lt_memmove`, `lt_memset`, `lt_memcmp`, `lt_memchr`, `lt_strlen`, `lt_strcmp`, and `lt_memmem` in `lib/lite/compiler/emit-c.lt`.
- Use `__builtin_memcpy` / `__builtin_memset` / `__builtin_memmove` when `#if defined(__GNUC__) || defined(__clang__)` (compiling to vector/SIMD instructions with zero `libc` symbols), with clean 64-bit word-at-a-time ISO C11 fallbacks (including word-at-a-time `lt_memchr` via `0x0101010101010101ULL` / `0x8080808080808080ULL` byte-match detection).
- Replace all `memcpy`, `memcmp`, `memset`, `strlen`, and byte-loop `lt_mem_copy` calls in core C11 runtime helpers with `lt_memcpy` / `lt_memcmp` / `lt_memset` / `lt_memchr`.

### Step R1.2 — 16-Byte Tagged-Union `lt_str` (14-Byte SSO + Embedded 31-bit `cp_len` + Jumbo Header)
- Restore v1's exact 16-byte / 2-register layout (`sizeof(lt_str) == 16`, little-endian byte 15 bit 7 = `w1` bit 63 discriminator):
  - `sso`: `char buf[15]; uint8_t tag;` (`tag` bit 7 = `0`, low 4 bits = byte length `0..14`, `buf[len] = '\0'`).
  - `ext`: `const char *data; uint32_t byte_len; uint32_t meta;` (`meta` bit 31 = `1`, bits `0..30` = known `cp_len`, `0x7FFFFFFF` = unknown; `byte_len == UINT32_MAX` uses a preceding `lt_str_jumbo_hdr { size_t byte_len; int64_t cp_len; }`).
  - `raw`: `uint64_t w0; uint64_t w1;` (for 2-word SSO equality and 1-instruction SWAR ASCII check `((w0 | w1) & 0x8080808080808080ULL) == 0`).
- Route every `lt_str` construction and inspection site in `lib/lite/compiler/emit-c.lt` through clean inline accessors (`lt_str_is_ext`, `lt_str_data`, `lt_str_byte_len`, `lt_str_cp_len_known`, `lt_str_from_sso`, `lt_str_make`, `LT_ASTR`, `lt_ascii_char`).
- Stamp compile-time `cp_len` onto every `StringConst` (both ASCII and multi-byte UTF-8 literals) so literals never scan at runtime.
- Propagate `cp_len` across every string constructor (`str_slice` → `end - start`, `str_concat` → `lcp + rcp` with empty-string fast path & ≤ 14 B SSO packing, `list_str_join`, `str_to_lower`/`str_to_upper`, `str_repeat`, `str_pad_*`, `int_to_text`/`float_to_text`/`bool_to_text`).

### Step R1.3 — 64-Bit SWAR UTF-8 Engine & 256-Entry 4-Way Size-Protected `lt_utf8_cache`
- Implement portable ISO C11 64-bit SWAR `lt_utf8_count_cps(const char *p, int64_t n)` (skipping pure-ASCII 8-byte chunks in 1 branch, counting continuation bytes branchlessly in 1 multiply + shift on non-ASCII chunks) and `lt_str_advance_cps` / backward SWAR stepping.
- Restore v1's **256-entry, 4-way set-associative** `lt_utf8_cache[256]` + MRU pointer `lt_utf8_last` + size-aware eviction (`byte_len >= 4096` protected from small-string eviction) + `< 64 B` short-string bypass (SSO strings ≤ 14 B automatically skip the cache).
- Upgrade hot string operations:
  - `str_eq`: 2-word compare for SSO; pointer equality short-circuit + `lt_memcmp` for external.
  - `str_cmp`: `lt_memcmp` over `min(al, bl)` bytes (exact UTF-8 / Unicode scalar ordering).
  - `str_at`: O(1) `lt_ascii_char` (zero-alloc SSO) for known-ASCII / SSO; single-pass cached lookup for non-ASCII.
  - `str_slice`: O(1) byte slice when `known == byte_len`; otherwise single-pass `b1` advance from `(start, b0)` stamping `cp_len = end - start`.
  - `str_index_of` / `str_contains`: freestanding word-fast `lt_memchr` / `lt_memmem`; immediate `-1` return on miss with **zero UTF-8 counting**; direct byte offset return when known-ASCII; SWAR `lt_utf8_count_cps` only on hit in non-ASCII strings (updating the cursor cache so an immediately following `slice` is O(1)).
  - `str_skip_spaces` / `str_skip_name`: O(1) on known-ASCII, cursor-updating on large non-ASCII strings (`>= 64 B`).

### Step R1.4 — Focused String/SSO/UTF-8 Regression Suite & Early Seed Promotion
- Add focused tests covering SSO boundaries (`0, 1, 13, 14, 15, 16, 63, 64` bytes), multi-byte UTF-8 (2-, 3-, 4-byte scalars, Persian, CJK, emoji) straddling 8-byte SWAR boundaries, `indexOf` hits/misses/offsets/empty needles/repeated first bytes, forward & backward cursor walks, `slice` clamping & `cp_len` propagation, `str_cmp` ordering, and a **large-document + 10,000 tiny-slice interleaving test** proving zero $O(N^2)$ thrashing.
- Run `./bin/lite bootstrap promote` (separate atomic seed-promotion commit) so `igniter.ts` immediately re-ignites all CLI & site tools with the fast SSO C11 string runtime for `Stages R2–R4`.

### Gate R1
- All focused string/UTF-8 tests pass under strict `cc -std=c11 -O2 -Wall -Wextra -Werror` with parity across C11, `.wasm`, and LiteVM.
- `./bin/lite bootstrap verify` passes on the promoted R1 seed.
- Re-ignited `site-validate` and `docs --check` drop below v1 baseline times (`< 0.67 s` and `< 0.33 s`).

---

## 5. Stage R2 — Zero-`libc`/`libm` Core, `#intrinsic #protected` Lifecycle Interfaces & Direct Containers

Complete the restoration of Step 0 of [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md) in `lib/lite/compiler/emit-c.lt`, establish the unified `#intrinsic #protected` lifecycle model first, and then wire direct value-struct containers onto it once (`R2.1 -> R2.2 -> R2.3`):

### Step R2.1 — Deterministic Freestanding Allocator, Zero-`libc` Core, Freestanding `libm` & Demand-Filtered Runtime
- Port v1's Step 0 freestanding bump/TLSF-freelist allocator (`lt_alloc`, `lt_realloc`, `lt_free`, `lt_arena_gen()`) backed by a thin OS edge (`mmap`/`VirtualAlloc` or thin native heap hook; `__builtin_wasm_memory_grow` on `wasm32`).
- Replace `snprintf`, `strtod`, `strtoll`, `qsort`, and `printf`/`scanf` in core runtime helpers with Step 0's freestanding `lt_i64_to_str`, `lt_u64_to_str`, `lt_f64_to_str`, `lt_str_to_i64`, `lt_str_to_f64`, `lt_sort`, and the 6-hook platform edge (`lt_host_write`, `lt_host_read`, `lt_host_exit`, `lt_host_panic`, `lt_host_clock_ns`, `lt_host_mem_grow`).
- Port Step 0's freestanding `libm` subset (`sin`, `cos`, `tan`, `pow`, `sqrt`, `floor`, `ceil`, `fabs`, `round`, `fmod`, `exp`, `log`) so core math is bit-identical across Native C11 and WASM and remove `-lm` from `igniter.ts` / `builder.lt` / `runner.lt`.
- Keep POSIX/Win32 file, process, and GUI adapters isolated under `#if !defined(__wasm__)`.
- Re-enable demand-filtered C11 helper emission so small programs (`fib(38)`) do not carry ~70 KiB of unused runtime preamble.

### Step R2.2 — Unified `#intrinsic #protected` Lifecycle Interfaces (`Init`, `Move`, `Copy`, `Drop`) & First-Class `defer { ... }`
- Replace compiler-magic `$drop` / `$copy` method names (the last remaining `$`-prefixed hooks after retiring `$getIndex`/`$setIndex`) with **four** unified compiler-recognized lifecycle interfaces in [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt) built on two orthogonal attributes — **`#intrinsic`** (compiler-owned/provided) + **`#protected`** (restricted to its owner: no external `impl` on an `interface`, no external direct call on a method) — so **`#intrinsic #protected` together** means **compiler-only**:
  - `pub Init := interface #intrinsic #protected {};` *(compiler-owned universal zero-init / field defaults; no user `impl`, usable as a `T: Type<Init>` bound)*
  - `pub Move := interface #intrinsic #protected {};` *(compiler-owned trivial bitwise relocation; no user `impl`, usable as a `T: Type<Move>` bound — cleanly future-proofing `#pinned` / non-movable primitives)*
  - `pub Copy := interface { copy: fn(self: Self): Self #intrinsic #protected; };` *(user-implementable, compiler-called only; usable as `T: Type<Copy>` to reject move-only `Drop` types)*
  - `pub Drop := interface { drop: fn(self: mut Self): Unit #intrinsic #protected; };` *(user-implementable, compiler-called only)*
- **Explicit lifecycle matrix:**
  1. **Implicit `Drop`, implicit `Copy`** (plain POD / structural aggregates): compiler `Init` & `Move`, bitwise or field-wise `Copy` (unless any field is move-only), no-op or reverse field-wise `Drop`.
  2. **Explicit `Drop`, no `Copy`** (`File`, `Socket`, `Texture`, `MutexGuard`, and any aggregate containing them): compiler `Init` & `Move`, **no `Copy` (move-only — statically rejects accidental copies)**, custom `Drop`.
  3. **Explicit `Drop`, explicit `Copy`** (`String`, `List<T>`, `Map<K, V>`, `Rc<T>`): compiler `Init` & `Move`, custom `Copy`, custom `Drop` (with `Stage 2` eliding last-use `Copy` + `Drop` into a zero-cost bitwise `Move`).
  4. **Implicit `Drop`, explicit `Copy`** (e.g., types assigning a fresh ID on copy without needing cleanup): compiler `Init` & `Move`, custom `Copy`, default/field-wise `Drop`.
- **First-class `defer { ... }` / `defer expr;` unified on the same LIFO scope stack:**
  - Formalize, typecheck, and document first-class `defer { ... }` / `defer expr;` (already parsed in `parser.lt` and lowered on the same lexical scope cleanup stack as `Drop` in `lower-types.lt`), compiling inline with **zero** heap closure allocation and exact interleaved LIFO execution order alongside `Drop.drop` and `finally` on normal exit, `return`, `break`, `continue`, `!` error propagation, and panic unwinding (eliminating any need for user-written `defer(callback)` `Drop` wrappers).
- **General `#intrinsic #protected` enforcement rule (not hardcoded to lifecycle names):**
  - On any **`interface #intrinsic #protected`**: `LiteCheck` rejects any user `impl T as I` (compiler-satisfied only; still valid as a `T: Type<I>` generic constraint).
  - On any **method/function `#intrinsic #protected`**: `LiteCheck` rejects any direct user call (`x.m(...)` / `f(...)`); invocable only by compiler lowering. *(Plain `#intrinsic` without `#protected` retains its existing `lib/internal/*` declaration rule while remaining callable by `lib/type/*` & `lib/core/*`; plain `#protected` without `#intrinsic`, if used on user declarations, restricts `impl`/calls to the defining owner/module.)*
- **Mandatory compiler enforcement (`check.lt`, `lower*.lt`, `C11`, `.wasm`, `LiteVM`):**
  - Enforce the general `#intrinsic #protected` interface-`impl` and method-call restrictions uniformly (covering `Init`/`Move`, `.drop()`/`.copy()`, and any other `#intrinsic #protected` interface or method).
  - Reject implicit copy of any `Drop`-without-`Copy` type — and any `record`, `tuple`, `enum`, or `[T; N]` containing one (statically enforcing move-only unique ownership).
  - Automatically synthesize structural `Copy` and reverse-field-order `Drop` on aggregates, and emit deterministic LIFO `Drop.drop` + `defer` cleanup on all exit paths across all 3 backends (`C11`, Direct `.wasm`, `LiteVM`).
  - Resolve `T: Type<Init>`, `T: Type<Move>`, `T: Type<Copy>`, and `T: Type<Drop>` generic bounds.
- Keep public `Cloneable` (explicit `.clone()`) and `Defaultable` (explicit `T.default()`) as ordinary non-magic user-callable interfaces in [`lib/type/ops.lt`](lite://repo/lib/type/ops.lt).
- **Mandatory language spec, handbook & verification updates:** Document `#intrinsic #protected`, `Init`/`Move`/`Copy`/`Drop`, the 4-case lifecycle matrix, and `defer { ... }` in owning reference/handbook docs (`docs/interfaces.md`, `docs/memory-and-performance.md`, `docs/control-flow.md`, `docs/decisions-and-open-questions.md`, handbook memory/control-flow chapters, and `language/verifications/`), and update `litemir.test.lts` (renamed in `R0.1`).

### Step R2.3 — Direct Value-Struct `List<T>`, `Map<K, V>`, `Set<T>` (Retire Global Handle Pools)
- Replace global `lt_li_pool[]`, `lt_ls_pool[]`, `lt_lf_pool[]`, `lt_lt_*_pool[]`, and `lt_m*_pool[]` `uint32_t` handle pools with direct owned value structs wired straight into Step R2.2's `Drop`/`Copy` lifecycle machinery:
  - `typedef struct { T *data; uint32_t len; uint32_t cap; } lt_list_<tag>;`
  - `typedef struct { lt_kv_<tag> *items; uint32_t *bkts; uint32_t len; uint32_t cap; uint32_t bcap; uint32_t count; } lt_map_<tag>;`
- Keep unpacked `List<Bool>` / `List<Int32>` on uniform `int64_t` slots, and use `bitSize`-driven compact storage only when `#packed` (propagated through `alias`/`distinct` chains: 1/2/4-bit bit-packed `uint8_t *data` for sub-byte elements like `Bool`/`Nibble`/`Int4`, and exact `byteSize` storage for byte-sized elements like `Int32`/`Float32`).
- Emit deterministic `Drop` / `Copy` helpers on container value structs so `Stage 1` ANF cleanup and `Stage 2` move elision reclaim memory with zero handle leaks.

### Gate R2
- Zero stray `libc` or `libm` calls in core emitted C11 outside `#if !defined(__wasm__)` OS edge hooks (and zero `-lm` required for core builds).
- Memory/leak test on repeated temporary `List<T>` / `Map<K, V>` allocations confirms bounded RSS (no unbounded global pool growth).
- Compile-time rejection suite verifies the general `#intrinsic #protected` rules (rejecting `impl` of any `#intrinsic #protected` interface including `Init`/`Move`, rejecting direct calls to any `#intrinsic #protected` method including `.drop()`/`.copy()`, and rejecting copies of move-only `Drop` types both directly and wrapped in records/tuples/enums/arrays).
- Cross-backend differential runtime suite (`C11`, Direct `.wasm`, `LiteVM`) verifies all 4 rows of the lifecycle matrix and exact interleaved LIFO `Drop.drop` + `defer { ... }` + `finally` ordering on normal exits, early returns, `!` propagation, and panic unwinding.
- `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite docs --check`, and `./bin/lite verify --all` pass cleanly with updated spec/handbook docs.

---

## 6. Stage R3 — Native Linear-Memory SSO `String` & Containers in Direct `.wasm` (`emit-wasm.lt`)

Eliminate per-operation WASM→JS FFI round-trips in [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts) so Direct `.wasm` gets the same SSO strings and direct containers as C11 (`R3.1 -> R3.2`):

### Step R3.1 — Linear-Memory Allocator & 2×`i64` Inline SSO `String` in Direct `.wasm`
- Represent internal WASM `String` as `(w0: i64, w1: i64)` (16 bytes via WASM `multi-value`, zero shadow-stack spills) with **bit 63 of `w1` (byte 15 bit 7)** as the SSO/external discriminator (matching little-endian C11 `lt_str` bit-for-bit):
  - **`(w1 >> 63) == 0` (SSO, 0..14 bytes):** bytes `0..7` in `w0`, bytes `8..14` in low 56 bits of `w1`, byte length `0..14` in bits `56..59` of `w1` → zero linear-memory allocations, 2-instruction `i64.eq` + `i64.eq` equality, 1-instruction SWAR ASCII check (`((w0 | w1) & 0x8080808080808080ULL) == 0`).
  - **`(w1 >> 63) != 0` (External linear-memory string):** `w0 = ((uint64_t)byte_len << 32) | (uint64_t)ptr` (`u32` linear-memory ptr + `u32` byte length), `w1 = (1ULL << 63) | (cp_len & 0x7FFFFFFF)` (`0x7FFFFFFF` = unknown `cp_len`).
- Keep the **external `#export` / `#extern` / WIT ABI** strictly `(ptr, byte_len)` (materializing SSO into a scratch linear-memory slice only when crossing out to JS/WIT, and passing `ext.ptr` directly with zero copy).
- Emit a compact linear-memory freestanding allocator over `memory.grow` and in-WASM `str_eq`, `str_cmp`, `str_concat`, `str_scalar_len`, `str_at`, `str_slice`, `str_index_of`, `str_contains`, `str_starts_with`, and `str_ends_with` using WASM `memory.copy`, `i64` SWAR, and a linear-memory UTF-8 cursor cache.

### Step R3.2 — Native Linear-Memory `List<T>`, `Map<K, V>`, `Set<T>` in Direct `.wasm`
- Move `List<T>`, `Map<K, V>`, and `Set<T>` out of [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts) JS handle tables into linear-memory structs (`{ ptr: i32, len: i32, cap: i32 }`) managed by the WASM freestanding allocator and Step R2.2 `Drop`/`Copy` lifecycle lowering.
- Shrink [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts) to pure host edge hooks (I/O, clock, panic, canvas, audio, virtual FS), enabling standalone Direct `.wasm` binaries to execute in Wasmtime/WASI with zero JS string/container shims.

### Gate R3
- All showcase, Play, Learn, Gym, and playground WASM tests pass with zero JS string/list/map FFI shims.
- Direct `.wasm` micro-benchmarks (`strings(200k)`, `sieve(1M)`, `map(100k)`) improve by **5–15×** over the JS-FFI baseline.

---

## 7. Stage R4 — Remaining Canonical-Op Cleanups, 3-Gen Seed Promotion & Benchmark Gate

Complete remaining repo-wide canonical-op cleanups and lock in the final promoted freestanding bootstrap seeds (`R4.1 -> R4.2`):

### Step R4.1 — Remaining Canonical-Op Cleanups in `tools/src/` and `lib/`
Replace the remaining hand-rolled helpers audited alongside the `site/src/` cleanup (already landed in `b1cb7e9f`):
- `replaceAll` → `.replaceAll(...)` in [`tools/src/vscode-build.lts`](lite://repo/tools/src/vscode-build.lts)
- `isAsciiAlpha` → `.isAsciiLetter()` in [`tools/src/internal/compiler-build.lt`](lite://repo/tools/src/internal/compiler-build.lt)
- `padRight` → `.padRight(width)` in [`tools/src/internal/verify.lt`](lite://repo/tools/src/internal/verify.lt)
- `padFixed` → `value.toText().padLeftWith(width, "0")` in [`lib/core/time.lt`](lite://repo/lib/core/time.lt)
- $O(n^2)$ `sortInts` / `sortNumbersAsc` → `.sort()` in [`tools/src/bench.lts`](lite://repo/tools/src/bench.lts) and [`tools/src/challenge-fetch-euler.lts`](lite://repo/tools/src/challenge-fetch-euler.lts)
- `"0123456789".indexOf(ch, 0) < 0` → `not ch.isDigit()` in [`tools/src/internal/unit-tests.lt`](lite://repo/tools/src/internal/unit-tests.lt)
- `.startsWithAt(0, ...)` → `.startsWith(...)` and `.indexOf(..., 0) >= 0 / < 0` → `.contains(...)` across `tools/src/` and `lib/` (excluding `String.startsWith`'s own pure-Lite fallback definition in [`lib/type/string.lt`](lite://repo/lib/type/string.lt)).

### Step R4.2 — 3-Generation Bootstrap Seed Promotion & Empirical Benchmark Report
- Run `./bin/lite bootstrap promote` (confirming 3-generation byte-identical fixed points for both `compiler.c` and `compiler.wasm`).
- Publish updated measurements against [`2026-12-03-v1-vs-v2-tooling-report.md`](lite://repo/docs/reports/compiler/2026-12-03-v1-vs-v2-tooling-report.md).

### Gate R4
- `./bin/lite test --full`, `./bin/lite corpus-parity`, `./bin/lite bootstrap verify`, `./site/build.ts --verbose`, `site/features.test.ts`, and `site/build.test.ts` all pass 100%.
- Empirical targets verified on promoted seeds:
  - `site-validate dist/site`: **≤ 0.50 s** (beating v1's `0.67 s`, >20× faster than pre-fix v2).
  - `docs --check`: **≤ 0.30 s** (beating v1's `0.33 s`).
  - Full warm `site/build.ts`: **≤ 15 s** (down from `164–185 s`).
  - `fib(38)`, `sieve(1M)`, `strings(200k)`, `map(100k)`: **v2 C11 ≤ v1 C11** on all 4 micro-benchmarks, and **5–15× speedup** on Direct `.wasm`.
  - Zero stray `libc`/`libm` calls in core emitted C11 outside `#if !defined(__wasm__)` OS edge hooks.

---

## 8. Milestone Summary

| Stage | Steps | Primary Deliverable | Key Outcome | Exit Gate |
|---|---|---|---|---|
| **Stage R0** | `R0.1–R0.2` | Flatten `v2` paths/symbols + `Lite*` code naming + seed promote | Clean `lib/lite/compiler/root.lts` tree and canonical `LiteToken`/`LiteAST`/`LiteMIR`/`LiteVM` naming | **Gate R0:** Zero non-historical `v2` paths, 3-gen `bootstrap verify`, `--full`, `site/build.test.ts` green |
| **Stage R1** | `R1.1–R1.4` | Freestanding `lt_mem*` + 16-byte SSO `lt_str` + SWAR + 256-slot cache + seed promote | Eliminates $O(N^2)$ UTF-8 thrashing and `libc` string ops; 15–30× faster tools immediately | **Gate R1:** SSO/UTF-8 suite green, `site-validate < 0.67 s`, `docs --check < 0.33 s` |
| **Stage R2** | `R2.1–R2.3` | Zero-`libc`/`libm` core + `#intrinsic #protected` `Init`/`Move`/`Copy`/`Drop` + `defer` + direct containers | Zero `libc`/`libm` core, move-only `Drop` safety, zero global handle-pool leaks, updated spec/handbook | **Gate R2:** Zero stray `libc`/`libm`, bounded RSS, `#intrinsic #protected` rejections, cross-backend LIFO parity |
| **Stage R3** | `R3.1–R3.2` | Native linear-memory 2×`i64` SSO `String` & containers in Direct `.wasm` | Removes JS FFI string/container shims; standalone WASI/Wasmtime execution | **Gate R3:** All web/WASM suites green with zero JS string/container shims, 5–15× WASM speedup |
| **Stage R4** | `R4.1–R4.2` | Remaining `tools/src/` + `lib/` canonical-op cleanups + 3-gen seed promote | Final promoted freestanding C11 + Direct `.wasm` seeds beating v1 across all workloads | **Gate R4:** `--full`, `corpus-parity`, `bootstrap verify`, `site` green; all benchmark targets met |

---

## 9. Future Pure-Lite Migration Note (`record #overlap`)

Once `Stages 1–2` ([`lmir-hardening-and-quality-plan.md`](lite://repo/docs/plans/lmir-hardening-and-quality-plan.md)) and `record #overlap` (tracked in Section 10 of [`wasm-mir-plan.md`](lite://repo/docs/plans/wasm-mir-plan.md) — supporting named anonymous inline sub-records like `sso: record { ... }` under `#packed`-equivalent POD safety rules, with `RawPtr<T>` governed purely by its existing `lib/internal/*` restriction) land, the exact 16-byte SSO `String` layout and direct `List<T>` / `Map<K, V>` / `Set<T>` containers can migrate into pure Lite (`lib/type/*`) with zero ABI or performance regression.
