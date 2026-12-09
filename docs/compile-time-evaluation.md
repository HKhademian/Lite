# Compile-time evaluation

Status: **Phase 16 implemented (portable compiler-embedded evaluator across TS and C11; network builtins remain future work)**.

See [phase16-comptime-eval.test.lts](lite://repo/lib/tests/compiler/codegen/phase16-comptime-eval.test.lts) and [modules and packages](lite://doc/modules-and-packages#compile-time-known-initial-definitions) for the verified implementation contract:

- **Stage-1 `.lt` pure module initializers:** Bare top-level `.lt` initializers (`:=`, `: T =`, `var`, `mut`, `var mut`) are statically checked for direct/transitive effects and mutable-global reads before evaluation, then evaluated and materialized identically into TS and C11 owned literals/constructors.
- **Explicit `comptime { ... }` blocks:** Reserve `comptime` as a keyword, permit build-host `core/io`, `core/file`, `core/process`, `core/time`, `core/crypto`, and `core/diag` operations during compilation (rerouting stdout when compiling artifacts to stdout), record accessed paths into `--trace-json` (`"comptime":true` with SHA-256 hashing), reject escaping runtime locals/controls/unmaterializable handles (`Reader`, `Writer`, `Slice`, `Rc`, `dyn`, `SoA`, `fn`), and enforce step (`100,000`), cell allocation (`65,536`), and recursion depth (`128`) limits.
- **Dual-stage functions & speculative propagation:** Ordinary functions execute identically at compile time or runtime, and pure `.lts` / local immutable bindings propagate known scalar/compound values into `[T; N]` extents and `fn<N>()` value arguments.

## General direction

Lite should support evaluating ordinary functions during compilation. A
function does not need a separate compile-time-only declaration merely to be
eligible: the same function can be called in a compile-time context or in a
runtime context. When an expression is explicitly evaluated during compilation,
its resulting supported value can be used by the compiled program without
repeating that evaluation at runtime. This is a stage choice, not a requirement
that all ordinary calls run during compilation.

A value can be known to the compiler without an explicit compile-time block.
In the example below, the literal initializer makes `x` known as `1`. An
immutable binding alone does not prove that every initializer is known during
compilation; a runtime input remains runtime-dependent.

```text
x := 1;  /* the value 1 is compile-time known */
```

The user's proposed explicit spelling uses a `comptime` block:

```text
/* Illustrative APIs and syntax; not a supported Lite program. */
y := comptime { readGameBoard(io.readFile("gamemap.raw")) }
```

The intended use includes calling ordinary user functions, reading a file,
reading a line of input, or fetching a resource during compilation. The
resulting supported value is available to the compiled program. The user
intends normal calls to be eligible broadly, including calls with effects; this
must not be reduced to a pure-only constant-folding feature. The compiler runs
the compile-time code as the execution environment for that stage: effects
actually happen during compilation, and supported results can be used to
generate the program. This describes semantics without choosing an interpreter,
native execution engine, host API or representation.

```text
/* Illustrative API names and syntax, not supported programs. */
name := comptime { io.readLine() }     /* read while compiling */
asset := comptime { fetch(resourceLink) } /* fetch while compiling */
```

The names `io.readFile`, `io.readLine`, and `fetch` here illustrate behavior;
they do not select particular library APIs. Actual evaluation requires the
needed inputs and operations to be available at compilation. How host services
are provided, how external inputs are tracked, and what value representations
can be preserved remain open. The compiler need not already know an external
input before executing an explicit compile-time operation: its result becomes
known after the operation successfully completes.

## Pure calls with known inputs

Selected 2026-11-14: a pure, side-effect-free computation with
compile-time-known inputs is itself compile-time known. In particular,
`f(known)` is known when `f` and everything its result depends on are known
and the computation is pure. The same inputs lead to the same result regardless
of how many times the computation is called. This is a language direction, not
an optional optimization or an assertion that the current compiler supports it.

```text
square := fn (x: Int): Int { x * x }
a := 4 * 4;     /* compile-time known: 16 */
b := square(a); /* compile-time known: 256 */
```

The callable's ordinary declaration need not acquire a new `pure` or
`comptime` marker for this direction. A pure function called with a
runtime-dependent argument does not thereby produce a known value. Purity and
known inputs must account for transitive calls and other dependencies, including
captured state; an external or changing input is not made known merely by
wrapping it in a function. A known result is distinct from a guarantee that a
particular machine instruction must or must not execute at runtime.

This direction does not decide the complete purity/effect system, how the
compiler establishes these facts, incomplete proofs, materializable result
types, exact evaluation limits, or their diagnostics. It does
not require rejecting ordinary runtime calls just because their inputs are not
known. The proposed explicit runtime counterpart and its interaction with a
known pure result remain open.

The user's example `a := 4 * 4; b := square(a);` and the selected first-stage
direction for module-level initial values are analyzed in the [implicit-known values and module
initialization investigation](lite://repo/research/investigations/INV-062-implicit-known-values-and-module-initialization.md).
That investigation records the selected pure-call direction and compares
remaining alternatives.
It also investigates an [explicit runtime counterpart](lite://repo/research/investigations/INV-062-implicit-known-values-and-module-initialization.md#possible-explicit-runtime-counterpart)
for expressing the opposite stage intent. Its syntax and exact guarantees are open.

For first-stage `.lt` module initialization, build-time effects require an
explicit `comptime { ... }` block. The rule covers direct and transitive
effects. A bare `seed := io.readInt();` is rejected before reading input.
`seed := comptime { io.readInt() };` reads during compilation and makes the
result available to the program. Pure calls on known inputs can still supply
known values implicitly. Build input tracking and repeat-build behavior remain
open. See [module initialization](lite://doc/modules-and-packages#compile-time-known-initial-definitions).

## Compile-time-required inputs

When a parameter or other context requires a compile-time-known value, the
supplied expression must be known at compilation. Literal or otherwise proven
known values can satisfy it without an explicit `comptime` block; the result
of a successful explicit compile-time evaluation can also satisfy it. A value
that depends on runtime input cannot satisfy the requirement merely because its
binding is immutable. Runtime computation does not become a fixed array extent
by being observed once.

The following uses **candidate generic and call syntax**, not a selected
compile-time parameter grammar:

```text
makeArray := fn <size: Int>(): [Int; size] {
    values: [Int; size];
    values
}

x := 3;
a := makeArray<x>();       /* intended: x is known, result [Int; 3] */
b := makeArray<3>();       /* intended: result [Int; 3] */
runtimeSize := readSize(); /* assume this reads runtime input */
c := makeArray<runtimeSize>(); /* reject: size is not compile-time known */
```

The example uses the selected fixed-array `[T; N]` concept. It does not yet
select `<size: Int>`, `makeArray<3>()`, how explicit generic arguments are
parsed, which constant types are allowed, or how size validity and overflow are
diagnosed. Whether compile-time values and type parameters share the angle
brackets is a separate design decision.

## Failure and evaluation limits

Selected 2026-11-14: when code runs during compilation, failures happen at that
stage and follow Lite's ordinary error and panic channels. A failed token read,
parse, or other fallible operation remains the kind of failure specified by
that operation; compile-time execution does not automatically turn every error
into a panic. Applicable language-level handling and propagation remain in
effect during evaluation. If evaluation cannot produce the required value and
its failure is not successfully handled, compilation fails rather than
fabricating a value or silently deferring the required work to runtime.

An evaluation that runs indefinitely, or exceeds the compiler's evaluation
limits, is intended to fail with a **panic** during compilation. In general a
compiler cannot determine in advance whether every arbitrary computation will
terminate. A practical execution limit can stop an evaluation once that limit
is reached, but exceeding a limit does not prove that the computation would
never have terminated. Limit kinds, defaults, configuration, the panic's type,
recovery boundaries and exact diagnostics remain open. Nothing here selects a
specific limit or says that an unbounded evaluator can detect every infinite
loop.

Ordinary failure timing and branch execution still matter: do not execute an
untaken branch to discover a fault. A reached failing operation is not a
successful compile-time-known value simply because its inputs were known.
Explicit runtime staging and its interaction with known pure expressions remain
future investigation.

## Pending cases

These are contract examples to develop; they are not executable passes:

- **known literal:** a binding initialized with `1` can supply an otherwise
  compatible compile-time-required input without an explicit block.
- **pure call with known input:** `square(4)` and `square(a)` in the example
  are known as `16` and `256` respectively without an explicit block; both can
  feed an otherwise compatible compile-time-required input.
- **runtime argument:** `square(runtimeValue)` is not known merely because
  `square` is pure; it remains an ordinary runtime call where permitted.
- **transitive dependencies:** a function wrapping a read or depending on
  mutable runtime state is not proven pure and known merely by its name or by
  an immutable local binding. Nested pure calls with known inputs follow the
  selected pure-call direction.
- **runtime dependency:** an immutable binding initialized from runtime input
  cannot supply that input; the source is rejected rather than checked at
  runtime as if it had a static extent.
- **same function, two stages:** an ordinary function can be called with known
  data in an explicit compile-time context and with runtime data in an ordinary
  runtime context; both calls preserve the function's applicable semantics.
- **computed value:** a successful explicit compile-time computation produces
  a known result usable as a compatible compile-time-required input.
- **external input:** a compile-time block can call an ordinary parser on file
  contents when the necessary compile-time file access is available; its
  result can be incorporated into the compiled program where supported.
- **interactive input:** a reached explicit compile-time read obtains its line
  during compilation, and a program using its incorporated result does not
  repeat that read just to recover the value.
- **network input:** a reached explicit compile-time fetch requests the
  resource during compilation, and its successful result can be incorporated
  where supported; repeat-build and dependency rules remain open.
- **no duplicate execution:** the explicitly compiled computation is not
  repeated by the generated program merely to recover its result; effects
  occur at the stage at which the computation actually runs.
- **handled failure:** a compile-time parser or read that reports an ordinary
  error can use applicable language handling at that stage and yield a valid
  fallback; an ordinary error is not automatically converted to panic.
- **unhandled failure:** a reached failing operation that is not successfully
  handled cannot produce the required value; compilation fails, with exact
  diagnostics and reporting still to design.
- **evaluation limit:** a computation that exceeds an applicable evaluation
  limit raises a compile-time panic. An infinite loop is a case to stop by a
  suitable limit; a finite but costly computation can also reach that limit.
- **untaken failure:** an unreachable branch containing a fault or nonterminating
  loop is not executed merely to infer a value.

Examples combining known arguments, runtime-dependent arguments, nonnegative
and invalid array extents, user-defined functions, and explicit file input need
independent executable cases when implementation is authorized.

## Compile-time expressions returning modules

Implemented across all backends (`C11`, Direct `.wasm`, `LiteVM`), LSP, linter,
and CLI (`--exhaustive-comptime`, `--target`). Compile-time expressions may evaluate
to compile-time `Module` values via `comptime if`, `comptime match`, and
`comptime { ... }` blocks:

- **Explicit `comptime`:** Conditional selection over modules requires an explicit
  `comptime` prefix (`comptime if`, `comptime match`, `comptime { ... }`). Plain
  `if`/`match` returning a `Module` is rejected.
- **Explicit `alias` / `distinct`:** Binding a `comptime` module expression requires
  `alias` (shared module identity and static state) or `distinct` (fresh generative
  clone). Optional `: Module<Contract>` annotation validates the selected module
  against `Contract` and narrows member access to `Contract`'s public surface.
- **Lazy evaluation & `--exhaustive-comptime`:** Normal builds evaluate only the
  taken branch and omit untaken conditional `import` targets from codegen and
  dependency output. `lite check --exhaustive-comptime` checks all conditional
  branches across call sites, and `--target <profile>` selects `core/target`
  predicates (`target.OS`, `target.ARCH`, `target.PTR_BITS`, `target.WORD_BITS`,
  `target.SIMD_BITS`, `target.FREESTANDING`).
- **Semi-static computed `import`:** Inside `comptime`, `import expr` accepts a
  compile-time-known `String` expression while still enforcing manifest
  `restrictPaths` and package grants. Runtime `String` paths are rejected.
- **All composition positions:** Supported in module bindings (`alias`/`distinct`),
  destructuring (`{ a, b } := comptime ...;`), wildcard module spreads
  (`pub { ... } := comptime ...;`), export-only barrels (`pub import comptime ...;`),
  and generic module arguments (`Engine<comptime ...>`). See
  [Modules and packages](lite://doc/modules-and-packages) for full syntax and examples.

## Open questions

The exact `comptime` syntax and block result rules; the complete rules for
proving purity and automatically known values; eligible value types and materialization; calls
whose operations are unavailable to a compilation host; host versus target
semantics; effects and their ordering; file/environment dependency tracking,
caching and rebuilds; exact execution limits and panic recovery; permission and
isolation policies; diagnostics; and target-dependent results remain open. These
questions do not negate the intended ability to request compile-time execution
of ordinary functions, including file, interactive-input, and network use cases.

Compile-time execution, compile-time-required arguments, and optional compiler
optimization are related but distinct. The selection does not imply that an
optimizer may move arbitrary side effects to compile time, or that a function
with an immutable result is necessarily compile-time evaluated. See
[INV-062](lite://repo/research/investigations/TOPICS.md#inv-062) and
[generic notation](lite://doc/generic-notation).
