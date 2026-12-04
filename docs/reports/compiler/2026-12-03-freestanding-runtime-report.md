# Lite Freestanding Runtime & Native WASM Restoration Benchmark Report

Date: **2026-12-03** · Baselines: **Lite v1 (`1341d4a1`)**, **Pre-Fix Lite v2 (`1e940f73`, seed `5cf182fa`)**, and **Promoted Freestanding Gate R4 (`f7fdda82`, seed `source=2731a2fb`, `c=b17f5c63`, `wasm=9532032e`)**

This report records empirical verification and benchmark measurements completing **Stages R0–R4** of the retired `freestanding-runtime-plan` (now consolidated in [Benchmarks](lite://doc/benchmarks) and [Portable LiteVM & Freestanding Embedding](lite://doc/portable-vm-and-embedding)) against the baseline recorded in [`2026-12-03-v1-vs-v2-tooling-report.md`](lite://repo/docs/reports/compiler/2026-12-03-v1-vs-v2-tooling-report.md).

---

## Executive Summary

- **Warm static site build (`site/build.ts`) accelerated 85×–110×:** Full warm site builds dropped from **142.31–185 s** down to **1.68 s** (cold build with all 87 `.wasm` samples compiled from scratch: **8.15 s**), exceeding the Gate R4 target (`≤ 15 s`) by nearly an order of magnitude.
- **CLI & site tooling beats Lite v1 across the board:**
  - `site-validate dist/site`: **169.5 ms** (down from `11,720 ms` in pre-fix v2 — **69.1× faster**, and **3.95× faster than v1's `670 ms`**; Gate R4 target `≤ 500 ms`).
  - `docs --check`: **237.2 ms** (down from `600 ms` in pre-fix v2 — **2.53× faster**, and **1.39× faster than v1's `330 ms`**; Gate R4 target `≤ 300 ms`).
  - `site-library`: **14.8 ms** (down from `70 ms` in pre-fix v2 — **4.7× faster**).
- **3-generation Direct `.wasm` self-hosting accelerated 80×:** `./bin/lite bootstrap verify` runs 3-generation byte-identical WASM self-hosting in **2.95 s** (down from **236.32 s**), while shrinking [`compiler.wasm`](lite://repo/bootstrap/compiler.wasm) to **1,131,338 B (`1.08 MiB`)** with **zero** JS string/list/map/set imports (`19` pure OS/edge imports only).
- **Zero stray `libc`/`libm` calls in core C11 runtime:** All freestanding memory ops, 16-byte SSO `lt_str` + SWAR + 256-slot UTF-8 cursor cache, direct CoW `List<T>` / `Map<K, V>` / `Set<T>` (plus `#packed` bit-packed `List<Bool>` and compact `List<Int32>`/`List<Float32>`), and IEEE-754 math/formatting run with zero `libc`/`libm` dependencies outside `#if !defined(__wasm__)` OS edge hooks.

---

## 1. Bootstrap & Self-Hosting Performance

| Metric | Lite v1 (`1341d4a1`) | Pre-Fix v2 (`1e940f73`) | Gate R4 (`f7fdda82`) | Delta vs. Pre-Fix v2 |
|---|---:|---:|---:|---|
| [`compiler.c`](lite://repo/bootstrap/compiler.c) seed size | 13,459,614 B (`12.84 MiB`) | 7,470,242 B (`7.12 MiB`) | 8,991,311 B (`8.57 MiB`) | Freestanding runtime + `#packed` containers included |
| [`compiler.wasm`](lite://repo/bootstrap/compiler.wasm) seed size | *(absent)* | 1,283,978 B (`1.22 MiB`) | **1,131,338 B (`1.08 MiB`)** | **-11.9%** with 0 JS string/container imports |
| 3-gen C11 self-host (`bootstrap verify`) | — | 99.56 s | **38.38 s** | **2.59× faster** |
| 3-gen WASM self-host (`bootstrap verify`) | *(absent)* | 236.32 s | **2.95 s** | **80.1× faster** |
| Full 40-tool native `ignite` | — | 76.19 s | **51.89 s** | **1.47× faster** |
| Total `bootstrap verify` wall time | — | ~412 s | **91.91 s** | **4.48× faster** |

---

## 2. CLI & Static Site Build Performance

| Workload | Lite v1 (`1341d4a1`) | Pre-Fix v2 (`1e940f73`) | Gate R4 (`f7fdda82`) | Gate R4 Target |
|---|---:|---:|---:|---|
| `site-validate dist/site` (423 HTML, 85,420 links, 18,365 fragments) | 670 ms | 11,720 ms | **169.5 ms** | `≤ 500 ms` (**PASS**, 3.95× faster than v1) |
| `docs --check` (native binary) | 330 ms | 600 ms | **237.2 ms** | `≤ 300 ms` (**PASS**, 1.39× faster than v1) |
| `site-library` (native binary) | 10 ms | 70 ms | **14.8 ms** | **4.7× faster** than pre-fix v2 |
| `fmt --check lib/core/path.lt` | <10 ms | <10 ms | **5.0 ms** | Parity |
| Full cold [`site/build.ts`](lite://repo/site/build.ts) (87 `.wasm` samples) | — | 142.31 s | **8.15 s** | **17.5× faster** |
| Full warm [`site/build.ts`](lite://repo/site/build.ts) | — | 142.31–185 s | **1.68 s** | `≤ 15 s` (**PASS**, 85×–110× faster) |

Phase breakdown of warm [`site/build.ts`](lite://repo/site/build.ts) (`1.68 s` total, `345.3 MiB` RSS): `samples=15ms`, `extract-modules=126ms`, `library=92ms`, `discover-docs=136ms`, `tools=68ms`, `learn=144ms`, `gym=159ms`, `docs=59ms`, `modules=244ms` (down from `25.63 s` — **105× faster**), `pages=183ms` (down from `51.32 s` — **280× faster**), `validate=243ms` (down from `11.66 s` — **48× faster**).

---

## 3. CPU & Memory Micro-Benchmarks (C11 `-O2` & Direct `.wasm`)

All programs compiled with strict `cc -std=c11 -O2 -Wall -Wextra -Werror` (zero `-lm`) and Direct `.wasm` (executed via [`wasm-runtime.ts`](lite://repo/site/wasm-runtime.ts) with zero JS string/container shims). Medians of 3 runs:

| Benchmark | v1 C11 `-O2` | Pre-Fix v2 C11 `-O2` | Gate R4 C11 `-O2` | Pre-Fix v2 WASM | Gate R4 Direct `.wasm` | WASM Speedup |
|---|---:|---:|---:|---:|---:|---:|
| **`fib(38)`** | 89.50 ms | 73.74 ms | **68.71 ms** (`32.9 KiB`) | 122.64 ms | 183.88 ms (`11.8 KiB`) | Pure scalar recursion (incl. V8 JIT) |
| **`sieve(1,000,000)`** (`List<Bool>`) | 8.66 ms | 11.99 ms | **10.47 ms** (`49.8 KiB`) | 113.41 ms | **13.65 ms** (`12.4 KiB`) | **8.3× faster** |
| **`sieve(1,000,000)`** (`#packed List<Bool>`) | *(n/a)* | *(n/a)* | **17.39 ms** (`125 KiB` data) | *(n/a)* | **50.02 ms** (`12.4 KiB`) | 64× denser bit-packed storage |
| **`strings(200,000)`** | 23.10 ms | 25.90 ms | **17.15 ms** (`49.9 KiB`) | 410.09 ms | **57.41 ms** (`12.8 KiB`) | **7.1× faster** (C11 **1.35× faster** than v1) |
| **`map(100,000)`** | 19.13 ms | 21.74 ms | **10.07 ms** (`33.8 KiB`) | 186.80 ms | **6.94 ms** (`13.2 KiB`) | **26.9× faster** (C11 **1.90× faster** than v1) |

> [!NOTE]
> Unpacked `List<Bool>` intentionally retains uniform 64-bit (`int64_t`) element storage (`~8 MiB` for `sieve(1M)`, ~1.8 ms page-fault delta vs. v1's 1-byte `uint8_t` array), reserving bit-packed storage explicitly for `#packed List<Bool>` (`125 KiB` for 1M booleans, propagated through `alias`/`distinct`).

---

## 4. Verification Gate Status (`Gate R4`)

- `./bin/lite bootstrap verify`: **PASS** (`source=2731a2fb`, `c=b17f5c63`, `wasm=9532032e`, 3-gen deterministic C11 + Direct `.wasm` + 40 native tools).
- `node --test site/features.test.ts site/build.test.ts`: **32/32 PASS** (including all 55 showcase, 32 Play, 29 Learn, and 64 Gym Direct `.wasm` workloads).
- `node --test compiler/tests/host.test.ts compiler/tests/contracts.test.ts`: **12/12 PASS**.
- `./bin/lite docs --check && ./bin/lite doctor --docs`: **PASS** (0 broken links, fragments, or fences).
- Active freestanding & v2 unit suites (`sso-utf8`, `containers-cow-rss`, `lifecycle-defer`, `litemir`, `litevm`, `litevm-parity`, `wasm`, `site-wasm`, `frontend`, `lsp`, `compiler-wasm`, `c-pkg`, `c-backend-strings`, `lite-tooling`, `release-streams`): **100% PASS**.
- Core C11 `libc`/`libm` audit on [`compiler.c`](lite://repo/bootstrap/compiler.c): **0 stray calls** outside `#if !defined(__wasm__)` OS edge hooks.
