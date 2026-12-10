# Portable LiteVM & Freestanding Embedding

LiteScript's runtime stack is engineered to run identically from full desktop CLI tools down to freestanding C11/WebAssembly sandboxes and Lua-like game-companion hosts — with zero `libc`/`libm` dependencies in core execution.

## 1. Dual-Mode Hosted vs. Freestanding Runtime (`emit-c.lt`, `emit-wasm.lt`, `core/runtime`)

Lite compiles to **hosted native C11 by default** and supports an explicit **freestanding mode** (`--freestanding`, `runtime = "freestanding"` in `lite.lt`/`lite.json`, or `-ffreestanding -DLITE_FREESTANDING`; always active on `wasm32`/`wasi`). Programs can inspect the active mode at compile time via `TARGET_FREESTANDING` (`core/runtime.isFreestanding()`):

- **Default Hosted Mode (`!LITE_FREESTANDING`):** Delegates memory primitives to compiler builtins / hardware-tuned platform paths and routes `lt_alloc`/`lt_calloc`/`lt_realloc`/`lt_free` directly to system `malloc`/`calloc`/`realloc`/`free` for native C-FFI, ASan/UBSan, Valgrind, and allocator compatibility.
- **Explicit Freestanding Mode (`--freestanding` / `-ffreestanding -DLITE_FREESTANDING` / `wasm32`):** Includes **zero `libc`/`libm` headers** (only ISO C11 compiler headers `<stddef.h>`, `<stdint.h>`, `<stdbool.h>`, `<stdalign.h>`, `<limits.h>`, `<float.h>`), runs 64-bit word-fast memory loops and a deterministic segregated free-list + resettable arena (`lite_arena_reset()` / `core/runtime.arenaReset()`), supports custom host edge hooks (`-DLT_CUSTOM_HOST_HOOKS`), and supports zero-mutable-global library builds via `-DLITE_MULTI_INSTANCE`.
- **16-byte immutable SSO `String` + Pure-Lite `SsoString`:** Strings `<= 14 B` live inline in 16 bytes with zero heap allocation; longer literals (`> 14 B`) deduplicate into `.rodata`; UTF-8 code-point slicing uses 64-bit SWAR ASCII fast paths plus a **256-slot 4-way cursor cache** on both C11 and Direct `.wasm`, and UTF-8/UTF-16 codecs (`String.fromUtf8Strict`, `String.fromUtf8Lossy`, `String.fromUtf16Strict`) run in pure Lite across all backends with zero JS codec imports.
- **Pure-Lite containers & compact CoW storage:** [`lib/type/internal/pure-containers.lt`](lite://repo/lib/type/internal/pure-containers.lt) and [`lib/core/runtime.lt`](lite://repo/lib/core/runtime.lt) provide pure-Lite `PureSlice`, `PureList`, `PureRc`, `PureSoA2`, `PureIntMap`, and `PureIntSet` directly over `RawPtr<T>`, `core/internal/mem`, `core/internal/alloc`, and `Copy`/`Drop` alongside compact CoW built-in containers.
- **Freestanding math & formatting (`lt_math_*`):** IEEE-754 `lt_math_fabs`, `lt_math_floor`, `lt_math_ceil`, `lt_math_round`, `lt_math_fmod`, `lt_math_frexp`, `lt_math_ldexp`, `lt_math_fma`, `lt_math_sqrt`, `lt_math_exp`, `lt_math_log`, `lt_math_pow`, `lt_math_sin`, `lt_math_cos`, and `lt_math_tan` eliminate `-lm` entirely.

## 2. Zero-Compiler-Dependency LiteVM Split (`lib/lite/vm/`)

LiteVM is completely decoupled from the compiler frontend (`lib/lite/compiler/`):

| Module | Responsibility | Imports Compiler? |
|---|---|---|
| [`lib/lite/vm/bin-codec.lt`](lite://repo/lib/lite/vm/bin-codec.lt) | `uvarint`, `svarint`, bit-exact IEEE-754 `f64`, FNV-1a checksum, string/float pools | No |
| [`lib/lite/vm/lvm-types.lt`](lite://repo/lib/lite/vm/lvm-types.lt) | `LvmOp`, `LvmInstr`, `LvmVal`, `LvmProgram`, `LvmResult`, `LvmStatus` | No |
| [`lib/lite/vm/lvm-codec.lt`](lite://repo/lib/lite/vm/lvm-codec.lt) | `LTBC` v1 binary encode/decode, CFG/bounds validation, `lvmRequiredExterns` | No |
| [`lib/lite/vm/lvm-rt.lt`](lite://repo/lib/lite/vm/lvm-rt.lt) | Stack-frame interpreter, gas metering, breakpoints, pause/resume `stepLvmWithHosts`, frame reset | No |
| [`lib/lite/vm/embed.lt`](lite://repo/lib/lite/vm/embed.lt) | Pure-scalar `#export` C11 ABI (`--library`) | No |
| [`lib/lite/compiler/lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt) | Compiler adapter lowering `LmirModule` → `LvmProgram` | Yes (compiler side only) |

## 3. Three Deployment Tiers

Because the runtime has zero compiler imports, deployments choose the exact footprint they need:

| Tier | Entrypoint | Capabilities | Measured Native Size (`-O3` macOS arm64) |
|---|---|---|---|
| **Tier 3 — Bytecode VM** | [`tools/src/litevm.lts`](lite://repo/tools/src/litevm.lts) | Runs precompiled `.ltbc` files only; zero parser/checker/emitter symbols | **~187 KB** |
| **Tier 2 — Portable IR Runner** | [`tools/src/liteir-run.lts`](lite://repo/tools/src/liteir-run.lts) | Loads `.lmir`, runs optional `opt.lt`, lowers & runs on LiteVM | **~305 KB** |
| **Tier 1 — Full Source Runner** | [`tools/src/lite-eval.lts`](lite://repo/tools/src/lite-eval.lts) | Full lex/parse/check/lower/opt/LiteVM source scripting | **~1.6 MB** |

## 4. C11 Embedding API (`liblitevm.h` + `--library`)

[`lib/lite/vm/embed.lt`](lite://repo/lib/lite/vm/embed.lt) compiles via `--emit=c --library` into a single `liblitevm.c` object (`~243 KB` hosted `.o`, `~231 KB` `-ffreestanding` `.o`) paired with the public header [`lib/lite/vm/liblitevm.h`](lite://repo/lib/lite/vm/liblitevm.h).

Every `#export` symbol uses **pure `int64_t` and `double` scalars** (zero internal `lt_str` struct leakage across FFI boundaries):

- **Load & lifecycle:** `lite_vm_load_ltbc(buf, len)` loads and validates `.ltbc` bytecode into a handle (`int64_t`), preserving persistent globals across calls.
- **Host callbacks (pause/resume protocol):** Scripts call `#extern` host functions (`get_player_pos`, `spawn_particle`, audio/physics/ECS queries, or non-blocking async I/O handles). When LiteVM hits a host call, it yields `LITE_VM_HOST_CALL`; the C host reads scalar arguments, performs native work, supplies the return value, and resumes cleanly.
- **Deterministic gas budgeting:** Every `lite_vm_call(...)` takes an explicit `gas_limit`. Runaway guest loops preempt cleanly with `LITE_VM_GAS_EXHAUSTED` instead of hanging the host frame loop.
- **Per-frame scratch reset:** `lite_vm_reset_frame(vm)` resets per-frame scratch state between game ticks while keeping persistent global script variables intact (flat RSS over 10,000+ frames).
- **Live step debugging:** `lite_vm_set_breakpoint(vm, pc)` and `lite_vm_step(vm)` support live hot-reload and interactive stepping in host editors.

## 5. Game-Companion Sample

See [`samples/embedding/game-companion/`](lite://repo/samples/embedding/game-companion/README.md) for a complete, CI-verified C11 host example:

1. [`ai.lts`](lite://repo/samples/embedding/game-companion/ai.lts) is compiled ahead of time to `ai.ltbc`.
2. [`host.c`](lite://repo/samples/embedding/game-companion/host.c) links against `liblitevm.c` under `cc -std=c11 -O3 -Wall -Wextra -Werror`.
3. The host drives `on_tick(dt)` for **10,000 simulated game frames** with native host callbacks, per-frame `lite_vm_reset_frame()`, gas-limit preemption verification, and step/breakpoint verification.

For binary format details, see [LiteMIR, Binary `.lmir` Packages & LiteCode](lite://doc/litemir-and-litecode). For measured sizes and timings across all tiers, see [Benchmarks](lite://doc/benchmarks).
