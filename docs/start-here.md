# Start with LiteLang

Lite is a small, statically typed language with a self-hosted compiler targeting
native **C11**, **Direct `.wasm`** (Browser Playground, `--platform web`, and
standalone **WASI**), **Portable LiteVM**, and **Freestanding** environments.
Imports, output, and changes to bindings are visible in the source—so you can
start writing clean programs in minutes and scale all the way down to zero-magic
systems code without switching languages.

## Run a first program

Open [Hello Lite](lite://learn/hello-lite) and click **Run**. The lesson feeds in
`7` and `5` on separate lines. The program displays two prompts and prints
`24`. Change the multiplier from `2` to `3` and run it again to get `36`.

```lite
io := import "core/io";

first := io.inputInt("First integer: ");
second := io.inputInt("Second integer: ");
var total := first + second;
total = total * 2;
io.outputLine(total);
```

- `io := import "core/io";` imports the [I/O module](lite://module/core/io)
  under the local name `io`. Calls such as `io.inputInt` use that name.
- `:=` introduces a binding and infers its type from the value. `var total`
  allows a later assignment with `=`. See
  [Bindings & Mutability](lite://handbook/bindings-and-mutability).
- `io.inputInt` prints the prompt before reading, and `io.outputLine` prints
  the result followed by a newline. See
  [Imports, Visibility & Core I/O](lite://handbook/imports-visibility-and-io).

You can also open [double-sum in the Playground](lite://play/double-sum) to edit
it and inspect the generated C11, Direct `.wasm` / WAT, or LiteVM output. The
[verification case](lite://repo/language/verifications/artifacts/examples/foundations/io/double-sum.json)
records the program's input, output, and exit code.

## Choose your path (`Start → Build → Master`)

Lite keeps one coherent language across three progressive tiers:

- **Start (Beginners — Simple First, Zero Scare):** Learn `:=` bindings, `var`
  reassignment and `mut` data updates, records and enums, exhaustive `match`,
  `Option` / `Result`, `List` / `String`, `async` / `gen`, and `FileSystem` via
  `context`—without pointers, lifetimes, or compiler internals on day one.
  Begin with [Learn](lite://learn), [Gym](lite://gym), and the
  [Language Tour](lite://doc/tour).
- **Build (Developers):** Organize real projects with `.lt` modules and
  bottom-of-file imports, `interface` / `impl` composition, `T!` fallible
  handling, cooperative `async` / `gen` / `flow` pipelines, lexical
  `context(...)` injection, [`lite fmt`](lite://tool/fmt), and LSP editor
  support (`lite lsp`). Continue through the
  [Handbook](lite://handbook/overview-and-setup),
  [Module Reference](lite://module), and
  [Runnable Examples](lite://repo/language/examples/README.md).
- **Master (Systems Experts — Zero Magic, Zero `'a`):** Explore Lite's pure-Lite
  standard library (`List`, `Map`, `Set`, `SoA` built over `lib/lite/intrinsic/`
  with zero hidden compiler runtime), Zero-`'a` systems safety (`SliceView<T>` / `SliceMut<T>`,
  `= ?` definite initialization, and three parameter modes—read-only, `mut`, and
  `var`, with no `out` keyword per Topic 037), layout control (`#Packed`,
  `#align(N)`, `#Overlap`, `Simd<T, N>`, `SoA<R>`), `--freestanding` builds,
  and embeddable LiteVM (`liblitevm.h`). Dive into the
  [Compiler Overview](lite://doc/compiler/overview),
  [Portable LiteVM & Freestanding](lite://doc/portable-vm-and-embedding), and
  [LiteMIR & LiteCode](lite://doc/litemir-and-litecode).

## Prepare the checkout

Use Git and a C11 compiler (`cc`/`clang`/`gcc`) on your path. Run these commands in a terminal.

```sh
git clone https://github.com/HKhademian/Lite.git
cd Lite
./bin/lite run language/examples/foundations/io/double-sum.lts
```

Enter `7`, press Enter, then enter `5` and press Enter again. `./bin/lite run`
compiles and executes the program via native C11 by default (or pass
`--target lvm` to run on Portable LiteVM). The checkout already contains the
tracked self-hosted bootstrap seeds needed for this step.

To start editing your own script, copy the code above into `hello.lts` at the
root of the checkout and run `./bin/lite run hello.lts`. If the shell cannot
find `./bin/lite`, check that your terminal is in the repository root.
For syntax highlighting, see [VS Code support](lite://repo/editors/vscode/README.md).

## Compile, build, and target matrix

Check or format a script without executing it:

```sh
./bin/lite check hello.lts
./bin/lite fmt --check hello.lts
```

`check` parses, strictly typechecks, and lints the script without executing it.
Compile and build across every shipped target from the same source:

```sh
# Native C11 (hosted or freestanding)
./bin/lite run hello.lts
./bin/lite build hello.lts -o hello
./bin/lite compile --target c hello.lts > hello.c
./bin/lite compile --target c --freestanding hello.lts > hello-freestanding.c

# Direct WebAssembly (.wasm / Browser / Standalone WASI)
./bin/lite compile --target wasm hello.lts -o hello.wasm
./bin/lite build --platform web hello.lts -o dist/hello-web
./bin/lite build --platform wasi hello.lts -o hello-wasi.wasm

# Portable LiteVM (.ltbc bytecode)
./bin/lite run --target lvm hello.lts
./bin/lite compile --target lvm hello.lts -o hello.ltbc
```

[`compile`](lite://tool/compile) emits target artifacts directly. Native
[`run`](lite://tool/run) and [`build`](lite://tool/build) need a C compiler
on your path. See the [native build guide](lite://handbook/native-c11-and-optimization)
for compiler options and [`play`](lite://tool/play) for native graphics and audio.
See the [CLI reference](lite://tool) for arguments, help, and formatting.

## What you can build today (and roadmap preview)

- **Shipped today:** Apps & CLI tools · Games & Interactive WASM/3D
  ([Samples](lite://repo/samples/README.md)) · Reusable Libraries & Packages
  (`.lmir` & native libraries) · Systems & Low-Level Memory (`--freestanding`,
  `Simd`, `SoA<R>`, `ByteArena`, `HandlePool<T>`) · Networking & Cooperative Async I/O (`async`,
  `gen`, `flow`, `poll(2)`).
- **`Planned / Roadmap Preview` (not yet shipped):** Multi-core Parallelism &
  Threads (`Topic 029`) · GPU Compute Kernels & Dispatch (`Topic 034`) ·
  Clustering, RPC & Distributed Actors (`Topic 035`). See
  [Implementation Status](lite://doc/implementation-status) for the full
  shipped vs. planned matrix.

## Explore

- Read a [short syntax tour](lite://doc/tour), or continue through the
  [Handbook](lite://handbook/overview-and-setup) for language features you can use today.
- Follow the [Learn course](lite://learn) or [practice in Gym](lite://gym).
- Look up an import in the [module reference](lite://module), or find a
  [runnable example](lite://repo/language/examples/README.md) to adapt.
- Check [implementation status](lite://doc/implementation-status) before using
  syntax from the [language design](lite://spec).
- To work on Lite itself, follow the [contributor setup](lite://doc/contributing).
