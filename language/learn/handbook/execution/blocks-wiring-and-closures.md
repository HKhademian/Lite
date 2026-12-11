# Blocks, Wiring & Closures

A core strength of Lite is its **unified block model**: every file, function body, branch, loop body, and `{ ... }` scope follows the exact same evaluation, pruning, symbol wiring, and trace-safety rules.

## Value Blocks vs Statement Blocks

In any `{ ... }` block, statements (declarations and assignments ending in `;`) execute for their effects and bindings; ending a block with a declaration/assignment or `{ ...; () }` yields `Unit`, whereas a trailing value expression becomes the block's result value:

```lite
io := import "core/io";

hypotSq := do {
    a := 3;
    b := 4;
    a * a + b * b
};
io.outputLine(hypotSq);
```

Pure unused local declarations and pure discarded expressions are pruned cleanly at compile time, while side-effecting expressions are preserved in execution order.

## Parallel Symbol Wiring & Shadowing

Inside every block—root script or nested scope—function bodies bind in **parallel**: two functions can call each other recursively (mutual recursion) or read variables initialized later in the same block, while eager initializer expressions execute sequentially and see outer bindings before shadowing them:

```lite
io := import "core/io";

isEven := fn(n: Int): Bool { if n == 0 { true } else { isOdd(n - 1) } };
isOdd := fn(n: Int): Bool { if n == 0 { false } else { isEven(n - 1) } };

depth := 1;
shadowRead := do {
    depth := depth + 40;
    depth
};
io.outputLine("even(6):", isEven(6), "shadowRead:", shadowRead);
```

## Scoped Cleanup with `defer`

Use `defer { ... }` or `defer expr;` to register cleanup actions on the current lexical block. Deferred actions run in strict LIFO order—interleaved with `Drop` values declared in the same scope—on normal exit, `return`, `break`, `continue`, `!` error propagation, and panic unwinding, compiled inline with zero closure allocation.

## Execution-Trace Safety

The self-hosted Lite v2 compiler (C11, Direct `.wasm`, and LiteVM) traces forward and conditional initialization across eager code and function calls: reading an uninitialized `= ?` binding along any reachable execution trace is rejected at compile time.

## Functions, Named Routing, `.fn(...)`, and Closures

Functions are first-class values (`fn(Param: Type): ReturnType { ... }`):

- Call arguments by position, by label (`scale(factor = 3, base = 5)`), or with shorthand `=arg`.
- Use `.fn(...)` for anonymous or refactored recursion.
- Omit parameter/return types on inline lambdas when contextual type info exists (`mapList(nums, fn(n) { n * 2 })`).
- **Default `#NoEscape` vs. explicit `#Escaping` closures (`Wave 17A`):** Callable parameters (`fn(...)`) default to `#NoEscape`, and closures capturing live `var`/`mut` bindings stay automatically `#NoEscape` on the stack with zero heap allocation (16-byte SBO, zero hidden heap boxing). Closures that escape their defining scope—such as returned closures or stored callbacks—opt in explicitly with strict PascalCase `#Escaping` (32-byte SBO with refcounted `Drop` spill for large captures) and capture immutable values cleanly across function boundaries:

```lite
applyTwice := fn(x: Int, step: fn(Int): Int): Int {
    step(step(x))
};

var cur := 10;
tick := fn(): Int {
    cur += 1;
    cur
};

makeAdder := fn(base: Int): #Escaping fn(Int): Int {
    fn(delta: Int): Int { base + delta }
};

addTen := makeAdder(10);
io.outputLine(tick(), tick(), applyTwice(3, fn(n: Int): Int { n + cur }), addTen(5));

io := import "core/io";
{ Int } := import "type/int";
```

See [Blocks & Results](lite://doc/blocks-and-results), [Functions](lite://doc/functions), and [Closures](lite://doc/closures).

## Next Chapter

Continue to [Imports, Visibility & Core I/O](lite://handbook/imports-visibility-and-io).
