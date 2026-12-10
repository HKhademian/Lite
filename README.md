# Lite

[![Test](https://github.com/HKhademian/Lite/actions/workflows/test.yml/badge.svg)](https://github.com/HKhademian/Lite/actions/workflows/test.yml)
[![Pages](https://github.com/HKhademian/Lite/actions/workflows/pages.yml/badge.svg)](https://github.com/HKhademian/Lite/actions/workflows/pages.yml)
[![Release](https://github.com/HKhademian/Lite/actions/workflows/release.yml/badge.svg)](https://github.com/HKhademian/Lite/actions/workflows/release.yml)

**Lite is light.**

**Lite** is a small, explicit, statically typed language and self-hosted compiler built for clarity, low runtime weight, and predictable behavior. Everything consequential—imports, mutation, I/O, and control flow—is visible right in the source, scaling cleanly from a five-line beginner script to freestanding native C11, Direct WebAssembly, and embedded LiteVM systems.

## Choose Your Path (`Start → Build → Master`)

Lite is **one language** with three progressive mastery tiers—no separate "beginner dialect" and no systems jargon forced on day one:

| Tier | Audience | What You Use | Entry Points |
|---|---|---|---|
| **Start** | Beginners & first-time visitors | Simple first, zero scare: `:=`, `var` / `mut`, records & enums, exhaustive `match`, `Option` / `Result`, `List` / `String`, `async` / `gen`, and `FileSystem` via `context` | [Hello Lite (Browser)](https://hkhademian.github.io/Lite/learn/getting-started/hello-lite.html) · [Start Here](docs/start-here.md) · [Learn](https://hkhademian.github.io/Lite/learn/) · [Gym](https://hkhademian.github.io/Lite/gym/) |
| **Build** | Everyday developers | Modules & bottom-of-file imports, `interface` / `impl` composition, `T!` fallibles, cooperative `async` / `gen` / `flow`, lexical `context(...)`, `lite fmt`, `lite lsp`, and packages | [Handbook](https://hkhademian.github.io/Lite/docs/handbook/overview-and-setup.html) · [Language Tour](docs/tour.md) · [Modules](https://hkhademian.github.io/Lite/modules/) · [Examples](language/examples/README.md) |
| **Master** | Systems & compiler experts | **Zero Magic** pure-Lite stdlib (`List`/`Map`/`Set`/`SoA` over `lib/lite/intrinsic/`), **Zero-`'a`** memory safety (`Slice<T>`, `= ?` definite init, 3 parameter modes—read-only, `mut`, `var`, with no `out` keyword), `#Packed` / `#Overlap` / `Simd` / `SoA<R>`, `--freestanding` C11/WASM, and embeddable `LiteVM` (`liblitevm.h`) | [Compiler Reference](docs/compiler/README.md) · [Portable LiteVM & Freestanding](docs/portable-vm-and-embedding.md) · [LiteMIR & LiteCode](docs/litemir-and-litecode.md) · [Benchmarks](docs/benchmarks.md) |

## Multi-Target Execution & Domains

### Shipped Compilation Targets

| Target | Command | Best For |
|---|---|---|
| **Native C11 (Hosted)** | `./bin/lite run` / `./bin/lite build` / `--target c` | Fast standalone native binaries (`-std=c11 -O3 -Wall -Wextra -Werror`) and C library/FFI integration |
| **Direct `.wasm` & Browser** | `./bin/lite compile --target wasm` / `./bin/lite build --platform web` | Interactive browser apps, 2D/3D canvas/WebGL demos, WIT/`wasm-bindgen` modules, and the zero-install Playground |
| **Standalone WASI** | `./bin/lite build --platform wasi` | Portable `wasm32-wasi` CLI and server workloads with zero custom host imports |
| **Portable LiteVM (`.ltbc`)** | `./bin/lite run --target lvm` / `./bin/lite compile --target lvm` | Sandboxed, gas-metered bytecode scripting & C11 host embedding (`liblitevm.h`, ~187 KB native VM) |
| **Freestanding C11 / WASM** | `--freestanding` | Zero `libc` / `libm` builds with deterministic arena memory and custom host hooks |

### Domains: Shipped Today vs. Planned Roadmap

| Domain | Status | Highlights |
|---|---|---|
| **Apps & CLI** | **Shipped** | Single-file `.lts` scripts, structured CLI tools, `FileSystem` via `context`, JSON codecs, `lite fmt`, `lite test`, `lite repl` |
| **Games & Interactive WASM / 3D** | **Shipped** | 2D/3D arcade & polyhedra demos ([Samples](samples/README.md)), `lite play`, `--platform web`, and C11 game-companion `LiteVM` embedding |
| **Libraries & Packages** | **Shipped** | `.lt` modules, parameterized `module<...>`, `distinct` generative modules, `.lmir` generic packages, and native `.a`/`.dylib`/`.so` builds |
| **Systems & Low-Level Memory** | **Shipped** | Pure-Lite containers, `#Packed` / `#align(N)` / `#Overlap`, `Simd<T, N>`, single-slab `SoA<R>`, `VmArena`, `SlotPool`, `--freestanding` |
| **Networking & Async I/O** | **Shipped** | Stackless `async fn` / `gen fn` / `flow fn`, unified `sync` / `.await`, `join`/`race`/`timeout`, C11 `poll(2)` & Submit/Park host I/O |
| **Parallelism & Multi-Core Threads** | **`Planned / Roadmap Preview`** | Multi-core `ThreadPool`, `Sendable`, `Arc`, `RwLock`, sync/async channels (`Topic 029` — not yet shipped) |
| **GPU Compute Kernels & Dispatch** | **`Planned / Roadmap Preview`** | Portable GPU kernel dispatch and compute buffers (`Topic 034` — not yet shipped) |
| **Clustering, RPC & Distributed Actors** | **`Planned / Roadmap Preview`** | Location-transparent workers, RPC, and cluster actors (`Topic 035` — not yet shipped) |

## Quickstart

Open [Hello Lite](https://hkhademian.github.io/Lite/learn/getting-started/hello-lite.html) and click **Run** to execute Lite directly in your browser (compiled via Direct `.wasm` with zero local setup).

To run locally, use Git and a C11 compiler (`cc`, `clang`, or `gcc`) on your path:

```sh
git clone https://github.com/HKhademian/Lite.git
cd Lite
./bin/lite run language/examples/foundations/io/double-sum.lts
```

Enter `7` and `5` on separate lines to get `24`. Build a native binary, compile directly to WebAssembly, or run on Portable LiteVM:

```sh
./bin/lite build language/examples/foundations/io/double-sum.lts -o double-sum
./bin/lite compile --target wasm language/examples/foundations/io/double-sum.lts -o double-sum.wasm
./bin/lite run --target lvm language/examples/foundations/io/double-sum.lts
```

The [Start Here guide](docs/start-here.md) walks through your first program, the three mastery tiers, and every shipped target command.

## Learn & Explore

- [Handbook](https://hkhademian.github.io/Lite/docs/handbook/overview-and-setup.html) — progressive guide to supported syntax and everyday programming in Lite.
- [Learn](https://hkhademian.github.io/Lite/learn/) — interactive browser lessons and guided projects.
- [Gym](https://hkhademian.github.io/Lite/gym/) — hands-on drills and katas with instant verification.
- [Language tour](https://hkhademian.github.io/Lite/docs/design/tour.html) — skim the syntax through short runnable examples.
- [Modules](https://hkhademian.github.io/Lite/modules/) and [CLI tools](https://hkhademian.github.io/Lite/tools/) — look up imports, library functions, and commands.
- [Examples](language/examples/README.md) & [Samples](samples/README.md) — focused micro-examples and full interactive programs.
- [White paper](docs/white-paper.md) — philosophy and design criteria.
- [Implementation status](docs/implementation-status.md) and [design index](docs/README.md) — shipped coverage vs. planned roadmap tracks.
- [VS Code support](editors/vscode/README.md) — syntax highlighting for `.lt` and `.lts`.

## Internals & Contributing

Lite is alpha software; the compiler currently supports a growing subset of the language design.

- [Compiler reference](docs/compiler/README.md) — compiler architecture, targets, and current coverage.
- [LiteMIR & LiteCode](docs/litemir-and-litecode.md) · [Portable LiteVM & Embedding](docs/portable-vm-and-embedding.md) · [Site, Playground & LSP](docs/site-and-playground.md) · [Benchmarks](docs/benchmarks.md) — living technical guides.
- [Bootstrap guide](bootstrap/README.md) — self-rebuilding seed and verification.
- [Build and preview the docs site](docs/site-architecture.md#build-and-preview-locally) — local workflow for documentation contributors.
- [Releases](docs/release-automation.md) & [Changelog](CHANGELOG.md) — versioning, gates, and milestones.
- [Contributing](CONTRIBUTING.md) — development workflow and tests.

Licensed under [Apache-2.0](LICENSE).
