# LiteScript Compiler & Runtime Benchmarks

This consolidated reference tracks verified empirical performance across LiteScript's major milestones: **Lite v1 (`1341d4a1`)**, **Pre-Fix Lite v2 (`1e940f73`)**, **Freestanding Gate R4 (`f7fdda82`)**, and **Portable VM / `-O3` Gate V4 (`e430cc76`)**.

All native C11 timings were measured on Apple Silicon (macOS arm64) with strict `-std=c11 -Wall -Wextra -Werror` and zero `-lm`; all Direct `.wasm` timings were measured with zero JS string/container shims via [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts).

## 1. Self-Hosting & Bootstrap Pipeline

| Metric | Lite v1 (`1341d4a1`) | Pre-Fix v2 (`1e940f73`) | Gate R4 (`f7fdda82`) | Gate V4 (`e430cc76`) |
|---|---:|---:|---:|---:|
| [`bootstrap/compiler.c`](lite://repo/bootstrap/compiler.c) seed size | 12.84 MiB | 7.12 MiB | 8.57 MiB | **9.61 MiB** *(incl. LiteVM, LTBC/LMIR binary codecs, LSP, formatter, literal pool)* |
| [`bootstrap/compiler.wasm`](lite://repo/bootstrap/compiler.wasm) seed size | *(absent)* | 1.22 MiB | 1.08 MiB | **1.30 MiB** *(incl. Pipeline Inspector, LiteVM, formatter)* |
| 3-gen C11 self-host (`bootstrap verify`) | — | 99.56 s | 38.38 s | **40.92 s** *(strict `-O3 -Wall -Wextra -Werror`)* |
| 3-gen Direct `.wasm` self-host (`bootstrap verify`) | *(absent)* | 236.32 s | 2.95 s | **3.75 s** *(bit-identical gen2 == gen3)* |
| Single self-host compile (`litec` emitting `root.lts`) | 668 ms *(excl. check)* | — | 521.9 ms (`-O2`) | **435.2 ms** (`-O3`, **-16.6%**) |

## 2. `-O2` vs. `-O3` Native C11 Micro-Benchmarks (Gate V4)

Medians of 3 runs under strict `cc -std=c11 -Wall -Wextra -Werror` (zero warnings, zero `-lm`), with static non-SSO (`> 14 B`) string literal pooling (`lt_slit_N`):

| Workload | C11 `-O2` Time | C11 `-O3` Time | `-O3` Speedup | `-O3` Binary Size |
|---|---:|---:|---:|---:|
| **Compiler self-host (`root.lts`)** | 521.9 ms | **435.2 ms** | **-16.6%** | 2.77 MB |
| **`fib(38)`** (recursive integer) | 65.15 ms | **60.93 ms** | **-6.5%** | 34.2 KB |
| **`sieve(200,000)`** (`List<Int>`) | 7.98 ms | **5.36 ms** | **-32.8%** | 50.9 KB |
| **`strings(100,000)`** (`TextBuilder`) | 8.74 ms | **5.77 ms** | **-34.0%** | 51.0 KB |
| **`map(50,000)`** (`Map<String, Int>`) | 13.89 ms | **10.08 ms** | **-27.4%** | 34.5 KB |

Historical Gate R4 progression vs. Lite v1 & Pre-Fix v2 (at `-O2` on larger `1M`/`200k`/`100k` inputs):

| Workload | Lite v1 C11 | Pre-Fix v2 C11 | Gate R4 C11 | Pre-Fix v2 WASM | Gate R4 Direct `.wasm` |
|---|---:|---:|---:|---:|---:|
| **`fib(38)`** | 89.50 ms | 73.74 ms | **68.71 ms** | 122.64 ms | 183.88 ms (`11.8 KiB`) |
| **`sieve(1,000,000)`** (`List<Bool>`) | 8.66 ms | 11.99 ms | **10.47 ms** | 113.41 ms | **13.65 ms** (`8.3×` faster) |
| **`strings(200,000)`** | 23.10 ms | 25.90 ms | **17.15 ms** | 410.09 ms | **57.41 ms** (`7.1×` faster) |
| **`map(100,000)`** | 19.13 ms | 21.74 ms | **10.07 ms** | 186.80 ms | **6.94 ms** (`26.9×` faster) |

## 3. CLI, Static Site & Persistent LSP Performance

| Workload | Lite v1 | Pre-Fix v2 | Gate R4 / V4 | Notes |
|---|---:|---:|---:|---|
| Warm [`site/build.ts`](lite://repo/site/build.ts) (`55` samples, `91,938` links, `19,169` fragments) | — | 142–185 s | **1.60–1.68 s** | **85×–110× faster** (`6.74 s` full cold build) |
| `site-validate dist/site` | 670 ms | 11,720 ms | **169.5 ms** | **69.1× faster** than pre-fix v2, **3.95× faster** than v1 |
| `./bin/lite docs --check` | 330 ms | 600 ms | **237.2 ms** | **2.53× faster** than pre-fix v2, **1.39× faster** than v1 |
| Persistent `lite lsp` warm `didChange` | *(n/a)* | *(n/a)* | **< 20 ms** | Reuses Layer-1 AST cache for unchanged imports |
| VS Code full 10-step live LSP session | *(n/a)* | *(n/a)* | **186 ms total** | Open, error edit, fix, hover rewrite, def, comp, symbols, fmt, rename, close |

## 4. Portable LiteVM Tiers & Freestanding Embedding Footprints

| Artifact | Target / Mode | Footprint | Notes |
|---|---|---:|---|
| **Tier 3 — `litevm`** ([`tools/src/litevm.lts`](lite://repo/tools/src/litevm.lts)) | Native C11 `-O3` | **187 KB** | Bytecode-only runner; **0 compiler symbols** |
| **Tier 2 — `liteir-run`** ([`tools/src/liteir-run.lts`](lite://repo/tools/src/liteir-run.lts)) | Native C11 `-O3` | **305 KB** | Portable `.lmir` loader + optimizer + LiteVM |
| **Tier 1 — `lite-eval`** ([`tools/src/lite-eval.lts`](lite://repo/tools/src/lite-eval.lts)) | Native C11 `-O3` | **1.6 MB** | Full source frontend + LiteVM |
| **`liblitevm.o`** ([`lib/lite/vm/embed.lt`](lite://repo/lib/lite/vm/embed.lt)) | Hosted C11 `-O3` | **243 KB** | Pure-scalar C11 embedding API |
| **`liblitevm.o`** (`-ffreestanding -D_LITE_FREESTANDING`) | Freestanding `-Werror` | **231 KB** | Static bump arena, zero `<stdlib.h>`/`malloc` |
| **Game-companion host loop** ([`samples/embedding/game-companion/`](lite://repo/samples/embedding/game-companion/README.md)) | 10,000 frames | **Flat RSS** | Host callbacks + `lite_vm_reset_frame()` + gas preemption + step breakpoints |

For architectural details, see [LiteMIR, Binary `.lmir` Packages & LiteCode](lite://doc/litemir-and-litecode) and [Portable LiteVM & Freestanding Embedding](lite://doc/portable-vm-and-embedding). Historical milestone reports are preserved under [`docs/reports/compiler/`](lite://repo/docs/reports/compiler/2026-12-03-freestanding-runtime-report.md).
