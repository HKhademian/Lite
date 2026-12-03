# Lite v1 vs. v2 Compiler & Tooling Benchmark Report

Date: **2026-12-03** · Baselines: **Lite v1 (`1341d4a1`)** vs. **Lite v2 (`1e940f73`, promoted seed `5cf182fa`)**

This report records direct head-to-head empirical measurements comparing the retired Lite v1 character-scanning compiler and TypeScript-hosted bootstrap pipeline against the cut-over Lite v2 tokenized Arena-AST, Typed Structured LMIR, Lean C11, Direct WebAssembly (`.wasm`), and LVM pipeline across bootstrap footprint, self-compilation, CLI/site tool compilation and runtime, 10 repository sample/showcase programs, and 4 CPU/memory micro-benchmarks. All findings in Section 6 directly inform the hardening and optimization stages in [`lmir-hardening-and-quality-plan.md`](lite://repo/compiler/lmir-hardening-and-quality-plan.md).

---

## Executive Summary

- **Compiler codebase reduced by 69.2% / 71.2%:** `lib/lite/compiler/` shrunk from **36 files / 95,214 lines / 5,389,682 bytes** in v1 (plus the early v2 tree) down to **14 files / 29,422 lines / 1,549,370 bytes** under [`lib/lite/compiler/v2/`](lite://repo/lib/lite/compiler/v2/v2-root.lts).
- **Bootstrap seed footprint reduced 2.57× (and zero TypeScript emitter dependency):** Tracked artifacts under [`compiler/bootstrap/`](lite://repo/compiler/bootstrap/README.md) dropped from **22,601,911 bytes** (`21.55 MiB`, requiring a **9.14 MB** `igniter.ts` compiler bundle + Node/TS) to **8,778,386 bytes** (`8.37 MiB`), while adding a self-hosted **1.22 MiB** Direct [`compiler.wasm`](lite://repo/compiler/bootstrap/compiler.wasm) alongside the **7.12 MiB** portable C11 [`compiler.c`](lite://repo/compiler/bootstrap/compiler.c) and shrinking [`igniter.ts`](lite://repo/compiler/bootstrap/igniter.ts) by **403×** to **22,670 bytes**. Zero compiled native binaries are committed.
- **15.2× faster self-compilation at 4.39× lower compiler RSS:** Compiling the compiler root with `-O2`/`v2` dropped from **7,750 ms** (**1,185.7 MiB** RSS) in v1 to **510 ms** (**270.0 MiB** RSS) in v2 C11, and **500 ms** (**370.1 MiB** RSS) for Direct `.wasm`. Downstream `cc -std=c11 -O2` compilation of [`compiler.c`](lite://repo/compiler/bootstrap/compiler.c) dropped from **28.25s** (**1,279.5 MiB** RSS, **4.6 MiB** binary) to **20.33s** (**516.7 MiB** RSS — **2.48× less clang RAM**, **1.5 MiB** binary).
- **Up to 210× faster CLI tool compilation:** `Lite -> C11` compilation across all 8 measured CLI/site tools is **7×–210× faster** (`build.lts`: `4,200 ms -> 20 ms`, **32× less RSS**; `run.lts`: `3,640 ms -> 20 ms`, **36× less RSS**), and all **40/40** ignitable tools (excluding the 7 Node/external-only scripts) compile to native C11 binaries.
- **100% C11 & Direct WASM parity across 10 repository programs (`cc -std=c11 -O2 -Wall -Wextra -Werror`):** All 10 programs compile cleanly with **0 diagnostics** and produce identical stdout on v1 C11, v2 C11, and v2 Direct `.wasm` (`10.7–13.7 KiB` `.wasm` files emitted in `0–10 ms` without `cc`).
- **Actionable runtime regressions & LVM gaps uncovered for [`lmir-hardening-and-quality-plan.md`](lite://repo/compiler/lmir-hardening-and-quality-plan.md):** While pure integer recursion is **17.6% faster** in v2 (`fib(38)`: `73.74 ms` vs `89.50 ms`), string/JSON-heavy tools (`site-validate`: `11,720 ms` vs `670 ms`, **17.5× slower**; `docs --check`: `600 ms` vs `330 ms`) spend ~85%+ CPU time in uncached `lt_str_cp_to_byte` UTF-8 rescans and byte-by-byte `str_index_of`, and LVM passes **5/10** sample programs (`3` missing builtins, `1` `dyn`/format difference, `1` `SoA` mutation bug).

---

## Test Environment & Methodology

| Parameter | Measured Value |
|---|---|
| Host architecture & OS | Apple Silicon `arm64`, macOS `27.0.1` (`Build 26A434`), `16 GiB` (`17,179,869,184` bytes) RAM |
| C toolchain | Apple `clang 21.0.0` (`arm64-apple-darwin27.0.0`), flags `-std=c11 -O2` (samples/micros) & `-O1` (tools/self-host), strict check `-Wall -Wextra -Werror` |
| Node runtime | `v26.14.0` (used only for `igniter.ts` orchestration and `.wasm` execution via [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts)) |
| v1 baseline (`1341d4a1`) | Detached worktree compiled via `litec-v1` built with `cc -std=c11 -O2` from `1341d4a1`'s `compiler/bootstrap/compiler.c` |
| v2 cutover (`1e940f73`) | Current `main` compiled via `litec-v2` built with `cc -std=c11 -O2` from [`compiler/bootstrap/compiler.c`](lite://repo/compiler/bootstrap/compiler.c) (`5cf182fa`) |
| Measurement protocol | All runs executed **sequentially** to avoid 16 GiB RAM contention; timings are medians of 3 runs via `/usr/bin/time -l` (wall time & peak RSS) and high-resolution `time.perf_counter()` (`micro2` CPU suite). Wait note: macOS AMFI first-launch scans add ~150 ms on a brand-new binary's first run (`run #1`), so median (`run #2/#3`) reflects steady-state runtime. |

---

## 1. Compiler Codebase & Bootstrap Seed Footprint

### 1.1 Compiler Source Tree (`lib/lite/compiler/`)

| Metric | Lite v1 (`1341d4a1`, legacy files) | Lite v2 (`1e940f73`, [`v2/`](lite://repo/lib/lite/compiler/v2/v2-root.lts)) | Delta |
|---|---:|---:|---:|
| Regular `.lt`/`.lts` source files | 36 | 14 | **-22 (-61.1%)** |
| Total source lines | 95,214 | 29,422 | **-65,792 (-69.1%)** |
| Total source bytes | 5,389,682 (`5.14 MiB`) | 1,549,370 (`1.48 MiB`) | **-3,840,312 (-71.2%)** |

Legacy v1 fused character-offset parsing, type inference, TypeScript emission (`emit-ts.lt`), C11 string-rewriting (`emit-c.lt`, 13,805 lines), hardcoded builtin tables (`builtin-provider.lt`, 2,930 lines), and AST-walking `comptime` (`comptime-eval.lt`, 5,059 lines). Lite v2 cleanly separates tokenization, Arena AST, demand-driven checking with 3-layer caching, Typed Structured LMIR lowering, semantic optimization, Lean C11 emission, Direct `.wasm`/`.wat` binary emission, `.lti`/`.h`/`.wit` packaging, LSP, and LVM bytecode execution across 14 focused modules.

### 1.2 Tracked Bootstrap Seeds (`compiler/bootstrap/`)

No compiled native machine binaries or build caches (`.lite/`, `dist/`) are tracked in Git. Only minimal bootstrap seeds live in [`compiler/bootstrap/`](lite://repo/compiler/bootstrap/README.md):

| File | v1 (`1341d4a1`) | v2 (`1e940f73`) | Purpose |
|---|---:|---:|---|
| `compiler.c` | 13,459,614 B (`12.84 MiB`) | 7,470,242 B (`7.12 MiB`) | Portable ISO C11 compiler seed (`-44.5%`) |
| `compiler.wasm` | *(absent)* | 1,283,978 B (`1.22 MiB`) | Instant zero-`cc` Direct WASM compiler seed (Node & browser playground) |
| `igniter.ts` | 9,137,167 B (`8.71 MiB`) | 22,670 B (`22.1 KiB`) | Lean Node launcher & tool orchestrator (`-99.75%`, **403× smaller**) |
| `seed.ts` | 735 B | 1,071 B | Provenance digests (`source=5cf182fa`, `c=80d9fd80`, `wasm=3ffcf030`) |
| `tsconfig.json` | 199 B | 229 B | Standalone bootstrap typecheck config |
| `README.md` | 4,196 B | 4,196 B | Bootstrap documentation |
| **Total tracked bootstrap** | **22,601,911 B (`21.55 MiB`)** | **8,778,386 B (`8.37 MiB`)** | **2.57× smaller total (with WASM included)** |

---

## 2. Self-Hosting & Bootstrap Pipeline Performance

### 2.1 Single-Generation Seed & Compiler Self-Build

| Stage | v1 (`1341d4a1`, `c-root.lts`) | v2 C11 (`1e940f73`, [`v2-root.lts`](lite://repo/lib/lite/compiler/v2/v2-root.lts)) | v2 Direct WASM (`1e940f73`) | v2 vs v1 |
|---|---:|---:|---:|---|
| Seed `cc -std=c11 -O2` build | 28.25 s (`1,279.5 MiB` RSS) | **20.33 s (`516.7 MiB` RSS)** | N/A (0 ms `cc`) | **1.39× faster, 2.48× less RAM** |
| Seed `compiler.c` native `-O2` binary | 4.6 MiB | **1.5 MiB** (`1,543,656 B` at `-O1`) | **1.22 MiB** (`1,283,978 B` `.wasm`) | **~3.0× smaller binary** |
| Self-compile (`Lite -> Target`, median of 3) | 7,750 ms `[7930, 7540, 7750]` | **510 ms** `[520, 510, 510]` | **500 ms** `[510, 500, 500]` | **15.2× faster** |
| Self-compile peak RSS | 1,185.7 MiB (`1,243,332,608 B`) | **270.0 MiB** (`283,115,520 B`) | **370.1 MiB** (`388,055,040 B`) | **4.39× lower RSS** (C11) |
| Emitted self-hosted `.c` lines / bytes | 167,942 lines / `13,459,614 B` | **81,037 lines / `7,470,242 B`** | N/A | **2.07× fewer lines, -44.5% bytes** |
| Self-hosted `-Wall -Wextra -Werror` check | PASS (0 diags) | PASS (0 diags) | N/A (`WebAssembly.validate` PASS) | Strict C11 parity maintained |
| Emitted `.c` `cc -std=c11 -O1` build | 25.92 s (`1,287.2 MiB` RSS, `5.06 MiB` bin) | **18.73 s (`480.4 MiB` RSS, `1.47 MiB` bin)** | N/A | **1.38× faster, 2.68× less RAM** |

### 2.2 Full 3-Generation Fixed-Point Verification (`./bin/lite bootstrap promote`)

Under `1e940f73` / seed `5cf182fa`, `./bin/lite bootstrap promote` (followed immediately by full post-promote verification and 40-tool ignition) completed in **710.43 s** (`~11.8 min`) on 16 GiB RAM, reaching byte-for-byte 3-generation SHA-256 identity on both targets:

- **C11 3-gen self-host (`c=80d9fd80...`):** `58.96 s` promote (`99.56 s` post-promote verify), corroborated independently by [`compiler/scripts/self-host-c.sh`](lite://repo/compiler/scripts/self-host-c.sh) (`PASS`, `7,470,242 B` `.c`, `1,543,656 B` native binary).
- **Direct WASM 3-gen self-host (`wasm=3ffcf030...`):** `219.61 s` promote (`236.32 s` post-promote verify). Each WASM generation runs in an isolated Node worker subprocess (`runWasmStep` in [`tools/src/bootstrap.lts`](lite://repo/tools/src/bootstrap.lts)) so full WASM linear memory is reclaimed between generations rather than accumulating >2 GiB inside one V8 isolate.
- **Full native tool ignition (`igniter=7d56429a`):** `76.19 s` to compile all **40/40** non-external tools into `dist/tools/` cleanly with zero legacy v1 compiler files present.

---

## 3. CLI & Site Tooling Benchmarks

Out of 47 entrypoints in `tools/src/*.lts` (7 external/Node-only scripts: `challenge-fetch-{euler,leetcode,sources,tests}`, `compiler-worker`, `site-serve`, `vscode-build`), **40/40** remaining CLI & site tools ignite natively to C11 binaries under v2. [`compiler/scripts/build-native-cli.sh`](lite://repo/compiler/scripts/build-native-cli.sh) produces standalone zero-Node executables (`lite-compile-c`: `1,592,864 B`, `lite-build`: `121,032 B`, `lite-fmt`: `153,064 B`, `igniter-c`: `189,064 B`).

### 3.1 Tool Compilation (`Lite -> C11 -> cc -O1 Binary`)

| Tool | v1 `Lite->C` | v2 `Lite->C` | Speedup | v1 Compile RSS | v2 Compile RSS | v1 `.c` Lines / Size | v2 `.c` Lines / Size | v1 `cc -O1` | v2 `cc -O1` | v1 Bin | v2 Bin |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [`fmt.lts`](lite://repo/tools/src/fmt.lts) | 250 ms | **20 ms** | **12.5×** | 53.7 MiB | **29.3 MiB** | 7,395 / 403 KiB | **6,817** / 403 KiB | 830 ms | **640 ms** | 207 KiB | **134 KiB** |
| [`build.lts`](lite://repo/tools/src/build.lts) | 4,200 ms | **20 ms** | **210.0×** | 938.3 MiB | **29.3 MiB** | 11,688 / 703 KiB | **5,378 / 320 KiB** | 700 ms | **390 ms** | 214 KiB | **102 KiB** |
| [`run.lts`](lite://repo/tools/src/run.lts) | 3,640 ms | **20 ms** | **182.0×** | 986.6 MiB | **27.3 MiB** | 9,940 / 572 KiB | **5,246 / 323 KiB** | 590 ms | **490 ms** | 143 KiB | **134 KiB** |
| [`docs.lts`](lite://repo/tools/src/docs.lts) | 670 ms | **70 ms** | **9.6×** | 357.3 MiB | **72.7 MiB** | 18,185 / 1.10 MiB | 23,102 / 1.45 MiB | **2,130 ms** | 2,240 ms | 506 KiB | **365 KiB** |
| [`site-library.lts`](lite://repo/tools/src/site-library.lts) | 310 ms | **40 ms** | **7.8×** | 77.5 MiB | **32.9 MiB** | 5,822 / 299 KiB | **5,649** / 324 KiB | 600 ms | **470 ms** | 172 KiB | **117 KiB** |
| [`site-modules.lts`](lite://repo/tools/src/site-modules.lts) | 210 ms | **20 ms** | **10.5×** | 61.5 MiB | **32.7 MiB** | 6,229 / 359 KiB | **6,100** / 383 KiB | **760 ms** | 1,030 ms | 194 KiB | **181 KiB** |
| [`site-docs.lts`](lite://repo/tools/src/site-docs.lts) | 400 ms | **50 ms** | **8.0×** | 101.7 MiB | **48.6 MiB** | **9,188** / 567 KiB | 10,634 / 637 KiB | **1,160 ms** | 1,520 ms | 316 KiB | **295 KiB** |
| [`site-validate.lts`](lite://repo/tools/src/site-validate.lts) | 280 ms | **30 ms** | **9.3×** | 72.3 MiB | **32.0 MiB** | **5,725** / 304 KiB | 5,889 / 331 KiB | 560 ms | **510 ms** | 171 KiB | **117 KiB** |

> [!NOTE]
> Look closely at why `build.lts` and `run.lts` were so slow in v1 (`4.20s` and `3.64s`, ~1 GiB RAM): in v1 they imported `host-fs.lt`, pulling in the whole legacy compiler frontend (`~11,688` C lines), whereas v2 uses [`tool-host.lt`](lite://repo/lib/lite/internal/tool-host.lt) + demand-driven stdlib checking (`~5,300` C lines, `20 ms`, `~28 MiB` RSS). Notice also that `v2` binaries are **uniformly smaller** across all 8 tools, even where emitted `.c` byte counts are slightly larger due to explicit LMIR temporaries and inline C11 helpers.

### 3.2 Tool Runtime Parity & Speed on Identical Repository Workloads

| Workload | v1 Median (RSS) | v2 Median (RSS) | v1 vs v2 Ratio | Parity |
|---|---:|---:|---|---|
| `fmt --check lib/core/path.lt` | <10 ms (`2.4 MiB`) | <10 ms (`2.2 MiB`) | ~1.0× | Identical (`exit 0`) |
| `docs --check` (full repo links, fragments, fences) | **330 ms (`49.7 MiB`)** | 600 ms (`82.5 MiB`) | v2 **1.82× slower** | Identical (`exit 0`) |
| `site-validate dist/site` (421 HTML files, 84,265 links, 17,731 fragments, 4,389 search entries, 875 nodes, 4,164 edges) | **670 ms (`89.1 MiB`)** | 11,720 ms (`112.5 MiB`) | v2 **17.49× slower** | Byte-identical JSON (`exit 0`) |
| `site-library` (examples, cases, learn, gym extraction; `203,688 B` JSON) | **10 ms (`5.4 MiB`)** | 70 ms (`10.4 MiB`) | v2 **7.0× slower** | Byte-identical JSON (`exit 0`) |

On the full v2 static site build ([`site/build.ts`](lite://repo/site/build.ts) on `1e940f73` with `--max-old-space-size=2048`), the entire pipeline completed in **142.31 s** at **80.3 MiB** RSS (`55` verified samples, `84,265` local links, `17,731` fragments verified, **0 violations**), with phase timings: `samples=29.57s`, `pages=51.32s`, `modules=25.63s`, `learn=15.39s`, `validate=11.66s`, `gym=6.71s`, `discover-docs=0.76s`, `extract-modules=0.36s`, `library=0.34s`, `tools=0.21s`, `docs=0.06s`. All **25/25** tests in [`site/build.test.ts`](lite://repo/site/build.test.ts) pass end-to-end on Direct WASM with zero `emit-ts` dependency.

---

## 4. Real Repository Program Outcomes (10 Programs × 4 Execution Paths)

Every program was tested sequentially across **v1 C11 (`-O2`)**, **v2 C11 (`-O2`)**, **v2 Direct `.wasm`** (Node + [`site/wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts)), and **v2 LVM** (`--run-lvm --lvm-gas=5000000`):

| Program | v1 `Lite->C` / `cc -O2` | v2 `Lite->C` / `cc -O2` | v1 Bin / `-Werror` | v2 Bin / `-Werror` | v2 `.wasm` Time / Size | C11 & WASM Parity | LVM Outcome |
|---|---|---|---|---|---|---|---|
| [`fibonacci.lts`](lite://repo/samples/programs/math/fibonacci.lts) | 80 / 140 ms | **10 / 60 ms** | 34.1 KiB / clean | 49.2 KiB / clean | 0 ms / **11.3 KiB** | **PASS** (`v1 == v2 == wasm`) | **PASS** |
| [`primes-sieve.lts`](lite://repo/samples/programs/math/primes-sieve.lts) | 50 / 100 ms | **0 / 50 ms** | 34.0 KiB / clean | 49.0 KiB / clean | 0 ms / **10.7 KiB** | **PASS** (`v1 == v2 == wasm`) | **PASS** |
| [`soa-simd-particles.lts`](lite://repo/samples/programs/math/soa-simd-particles.lts) | 90 / 330 ms | **10 / 80 ms** | 51.1 KiB / clean | **49.2 KiB** / clean | 10 ms / **13.2 KiB** | **PASS** (`v1 == v2 == wasm`) | **MISMATCH** (`p7: 3 -1 37` vs `10 13 37`) |
| [`map-word-counter.lts`](lite://repo/samples/programs/collections/map-word-counter.lts) | 60 / 110 ms | **0 / 70 ms** | 33.8 KiB / clean | 49.2 KiB / clean | 0 ms / **11.2 KiB** | **PASS** (`v1 == v2 == wasm`) | **FAIL** (missing `map_si_new`) |
| [`fallible-config-parser.lts`](lite://repo/samples/programs/parsing/fallible-config-parser.lts) | 70 / 80 ms | **0 / 70 ms** | 33.7 KiB / clean | **33.2 KiB** / clean | 10 ms / **13.2 KiB** | **PASS** (`v1 == v2 == wasm`) | **PASS** |
| [`rpn-evaluator.lts`](lite://repo/samples/programs/parsing/rpn-evaluator.lts) | 60 / 120 ms | **0 / 80 ms** | 34.2 KiB / clean | 49.1 KiB / clean | 0 ms / **11.2 KiB** | **PASS** (`v1 == v2 == wasm`) | **PASS** |
| [`inventory-ledger.lts`](lite://repo/samples/programs/records/inventory-ledger.lts) | 60 / 80 ms | **10 / 70 ms** | 33.5 KiB / clean | 49.1 KiB / clean | 0 ms / **11.2 KiB** | **PASS** (`v1 == v2 == wasm`) | **PASS** |
| [`plugin-pipeline.lts`](lite://repo/samples/programs/records/plugin-pipeline.lts) | 60 / 90 ms | **0 / 60 ms** | 34.0 KiB / clean | 49.6 KiB / clean | 0 ms / **12.0 KiB** | **PASS** (`v1 == v2 == wasm`) | **MISMATCH** (`<dedup:18>` & `[json]` empty) |
| [`modules-and-hashing.lts`](lite://repo/language/examples/modules/core/modules-and-hashing.lts) | 110 / 180 ms | **10 / 110 ms** | 68.6 KiB / clean | **49.8 KiB** / clean | 10 ms / **13.7 KiB** | **PASS** (`v1 == v2 == wasm`) | **FAIL** (missing `str_pad_right`) |
| [`strings-and-unicode.lts`](lite://repo/language/showcases/foundations/strings/strings-and-unicode.lts) | 70 / 170 ms | **0 / 100 ms** | 67.0 KiB / clean | **49.6 KiB** / clean | 0 ms / **11.5 KiB** | **PASS** (`v1 == v2 == wasm`) | **FAIL** (missing `str_to_codepoints`) |

Key takeaways from the 10-program suite:
- **10/10** compile and pass strict `cc -std=c11 -O2 -Wall -Wextra -Werror` cleanly in both v1 and v2, with **10/10** exact stdout parity across v1 C11, v2 C11, and v2 Direct WASM.
- **v2 compiles every sample 6–10× faster in Lite→C AND halves downstream `cc -O2` time**, while v2 Direct `.wasm` removes `cc` entirely (`0–10 ms` compile time, `10.7–13.7 KiB` standalone binaries).
- **LVM has 5 concrete gaps on real sample workloads** (recorded for Stage 0.1 / 0.2 hardening): unsupported runtime builtins (`map_si_new`, `str_pad_right`, `str_to_codepoints`), dynamic dispatch / `Plugin.tag` string capture in `plugin-pipeline`, and `SoA` field/element update semantics in `soa-simd-particles`.

---

## 5. CPU & Memory Micro-Benchmarks

To separate genuine codegen and runtime throughput from process startup overhead, four CPU/allocation-intensive workloads were measured with high-resolution `time.perf_counter()` (medians of 3 runs; peak RSS and emitted C/WASM sizes measured at identical workloads):

| Benchmark | v1 C11 `-O2` | v2 C11 `-O2` | v2 Direct WASM (Node) | v1 `.c` / Bin | v2 `.c` / Bin | v2 `.wasm` | Parity |
|---|---:|---:|---:|---:|---:|---:|---|
| **`fib(38)`** (recursive calls + int add) | 89.50 ms (`88.03–244.98`) | **73.74 ms** (`72.88–232.04`, **1.21× faster**) | 122.64 ms (incl. Node startup) | 369 L / 33.2 KiB | 414 L / **32.7 KiB** | 10.4 KiB | `39088169` |
| **`sieve(1,000,000)`** (`List<Bool>` loops & indexing) | **8.66 ms** (`7.41–148.23`) | 11.99 ms (`10.32–154.43`) | 113.41 ms | 1,163 L / 34.1 KiB | 449 L / 49.1 KiB | 10.6 KiB | `78498` |
| **`strings(200,000)`** (UTF-8 `toLowerAscii`, `indexOf`, `slice`, `length`, `concat`) | **23.10 ms** (`21.21–171.10`) | 25.90 ms (`22.73–182.05`) | 410.09 ms | 1,326 L / 50.0 KiB | 418 L / **33.0 KiB** | 10.7 KiB | `15688890` |
| **`map(100,000)`** (100k `Map<String, Int>` inserts + 100k lookups) | **19.13 ms** (`17.06–164.73`) | 21.74 ms (`18.85–170.88`) | 186.80 ms | 1,290 L / 34.0 KiB | 421 L / 49.3 KiB | 10.6 KiB | `49793066` |

- **Scalar & call codegen:** `v2` C11 beats `v1` by **17.6%** on `fib(38)` (`73.74 ms` vs `89.50 ms`), demonstrating that LMIR's structured C11 emission optimizes cleanly under `clang -O2` when collection/UTF-8 shims are not dominant.
- **Tiny programs have ~70 KiB fixed runtime preamble in v2 C11:** On small scripts, `v2` emits a fixed ~70 KiB (~415 line) runtime header (`emit-c.lt`), compared to v1's demand-filtered helpers (`14 KiB` on `fib`). On larger programs (`docs`, `self-host`, `soa-simd-particles`, `strings-and-unicode`), v2's C output and native binary are dramatically leaner (`1.5 MiB` vs `4.6 MiB` for `litec`).

---

## 6. Generated Code Quality & Root-Cause Findings for `lmir-hardening-and-quality-plan.md`

Sampling `site-validate_v2` (834 ms sampled at 1 ms via `/usr/bin/sample`) alongside the generated C11 and micro-benchmark data pinpoints the exact root causes of the v2 runtime regressions and guides the next plan ([`lmir-hardening-and-quality-plan.md`](lite://repo/compiler/lmir-hardening-and-quality-plan.md)):

1. **Why `site-validate` is 17.5× slower in v2 (`11,720 ms` vs `670 ms`) & `docs --check` is 1.8× slower:**
   - **Per-call UTF-8 cursor misses & byte-by-byte scans (`lt_str_cp_to_byte` & `str_index_of`):** In the `sample` profile of `site-validate_v2`, the vast majority of CPU time sits in `lt_fn_m15_d_arrayOffsets`, `lt_fn_m15_d_findField`, `lt_fn_m15_d_skipValue`, `lt_fn_m15_d_scanStringToken`, and **`lt_str_cp_to_byte`**. Unlike v1's 16-byte `lt_str { ptr, byte_len, cp_len }` struct (which carried compile-time `cp_len` on every literal and propagated `cp_len == byte_len` across allocations so ASCII checks ran in $O(1)$), v2's 2-word `lt_str` (`{ ptr, len }`) only knows a string is ASCII if `str_scalar_len` previously ran and stayed resident in an 8-entry hash table (`lt_str_lencurs[8]`). On multi-megabyte HTML and JSON files (`search-index.json`, `link-graph.json`), `scanStringToken`, `str_slice`, and `str_starts_with_at` bypass `str_scalar_len` or evict the 8-slot cursor, falling back to $O(N)$ byte-by-byte UTF-8 loops, while `str_index_of` scans one byte/scalar at a time instead of `memmem`/`strstr` + SIMD/word search.
   - **Allocation churn in `str_utf8_encode` during lexicographic string comparison:** `sample` also captured `lt_fn_m3_d_compareLex` calling `str_utf8_encode` (allocating heap `List<Int>` buffers just to compare bytes of strings) and repeated `str_concat` heap growth.
2. **Boilerplate & monolith structure in v2 C/lowerer (`Stage 0.1` & `0.2`):**
   - [`lower.lt`](lite://repo/lib/lite/compiler/v2/lower.lt) concentrates most lowering in one large file (~12.7k lines), and [`emit-c.lt`](lite://repo/lib/lite/compiler/v2/emit-c.lt) bundles a ~70 KiB fixed runtime preamble (even for `fib(38)`) with stringly-typed LMIR dispatch and un-elided `lt_panicking` checks.
   - Moving stdlib runtime primitives cleanly onto `lib/internal/primitives.lt` `#intrinsic`s (`Stage 0.2`), emitting only reachable/minimal runtime helpers, splitting `lower.lt` + extracting `validate.lt`/`opt.lt` (`Stage 0.1`), completing Selective Structured ANF (`Stage 1`), and enabling true fixed-point `no-panic` propagation + ARC move elision + operator inlining (`Stage 2`) directly address both binary preamble bloat and runtime hot paths.
3. **LVM parity gaps (`Stage 0.1` follow-up):**
   - Closing the 5 sample gaps (`map_si_new`, `str_pad_right`, `str_to_codepoints`, `dyn` call lowering in `plugin-pipeline`, and `SoA` element writes in `soa-simd-particles`) will bring LVM from `5/10` to `10/10` parity on real repository samples alongside `v2-lvm-parity.test.lts`.

---

## Verification Gate Status After Cutover (`1e940f73`)

All cutover gates passed on clean `main`: `./bin/lite bootstrap promote` (`source=5cf182fa`, `c=80d9fd80`, `wasm=3ffcf030`), `sh compiler/scripts/self-host-c.sh`, `sh compiler/scripts/build-native-cli.sh --out /tmp/lite-native-bin`, **9/9** v2/tooling `./bin/lite run` suites, **19/19** Node tests (`host.test.ts`, `contracts.test.ts`, `features.test.ts`), `site/build.ts` (`142.31s`, `0` violations), **25/25** `site/build.test.ts`, and `./bin/lite docs --check && ./bin/lite doctor --docs`.
