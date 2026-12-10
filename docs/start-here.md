# Start with LiteLang

Lite is a small, statically typed language with a self-hosted compiler targeting
native C11, Direct `.wasm` (including WASI and browser execution), and Portable
LiteVM. Imports, output, and changes to bindings are visible in the source.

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

## Compile, build natively, play, and check

Check a script without executing it:

```sh
./bin/lite check hello.lts
```

`check` parses and strictly typechecks the script without executing it.
Compile to native C11, Direct WebAssembly, or LiteVM bytecode, or build an executable:

```sh
./bin/lite compile --target c hello.lts > hello.c
./bin/lite compile --target wasm hello.lts -o hello.wasm
./bin/lite compile --target lvm hello.lts -o hello.ltbc
./bin/lite run hello.lts
./bin/lite build hello.lts -o hello
./hello
```

[`compile`](lite://tool/compile) writes generated code. Native
[`run`](lite://tool/run) and [`build`](lite://tool/build) need a C compiler
on your path. See the [native build guide](lite://handbook/native-c11-and-optimization)
for compiler options and [`play`](lite://tool/play) for native graphics and audio.
See the [CLI reference](lite://tool) for arguments, help, and formatting.

## Explore

- Read a [short syntax tour](lite://doc/tour), or continue through the
  [Handbook](lite://handbook/overview-and-setup) for language features you can use today.
- Follow the [Learn course](lite://learn) or [practice in Gym](lite://gym).
- Look up an import in the [module reference](lite://module), or find a
  [runnable example](lite://repo/language/examples/README.md) to adapt.
- Check [implementation status](lite://doc/implementation-status) before using
  syntax from the [language design](lite://spec).
- To work on Lite itself, follow the [contributor setup](lite://doc/contributing).
