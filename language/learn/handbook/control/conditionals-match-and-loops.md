# Conditionals, Match & Loops

Lite unifies control flow around expressions, explicit Boolean conditions, sequence metadata, labeled `@tag` transfers, and guaranteed `finally` cleanup.

## Conditionals (`if` / `else`)

Both statement `if` and value-producing `if ... else ...` are built in. Condition expressions must have type `Bool`, without mandatory outer parentheses:

```lite
io := import "core/io";

score := 84;
label := if score >= 90 { "honors" } else if score >= 60 { "pass" } else { "retry" };

var note := "none";
if score >= 80 {
    note = "merit";
}
io.outputLine(label, note);
```

When used as a value expression, an `if` chain must end in an `else` arm with compatible branch types.

## Subjectless Boolean `match`

`match { ... }` evaluates a sequence of Boolean condition arms top-to-bottom until the first `true` arm, ending with a mandatory fallback `_` arm:

```lite
io := import "core/io";

score := 84;
grade := match {
    score >= 90 { "A" }
    score >= 80 { "B" }
    score >= 70 { "C" }
    _ { "D" }
};
io.outputLine(grade);
```

## Subject-Based `match`, Ranges & Exhaustiveness

Supply a subject (`match value { ... }`) to evaluate it once and match arms with literals, all ten comparison patterns (`==`, `=!=`, `<`, `<=`, `>`, `>=`, `<!`, `<!=`, `>!`, `>!=`), bounded and open-ended range patterns (`0..=9`, `..0`, `10..`, `..`), enum/variant patterns, uniform `is Type` / `x: Type` union tests, `or` alternatives, `if` guards, and recursive record/tuple/fixed-array patterns:

```lite
User := record { name: String; age: Int = 18; };

classify := fn(u: User): String {
    match u {
        { age as >= 65, name } { name + ":senior" }
        { name, age } if 18 <= age < 65 { name + ":adult" }
        { name } { name + ":minor" }
    }
};

bucket := fn(n: Int): String {
    match n {
        ..0 { "neg" }
        0..=9 { "small" }
        10.. { "big" }
        _ { "other" }
    }
};

io.outputLine(
    classify(User { name = "Ada", age = 30 }),
    classify(User { name = "Bob", age = 70 }),
    bucket(-3),
    bucket(5),
    bucket(12)
);

io := import "core/io";
```

Every `match` — including `Unit` action statements and loop tails — is checked across Native C11, Direct `.wasm`, and LiteVM by a **Maranget pattern-matrix exhaustiveness checker** that reports concrete missing-case witnesses (such as `missing .None`, `missing false`, or `User { active = false, ... }`):

- **Finite domains (`Bool`, closed enums, closed unions):** exhaustive once every inhabited case is handled without needing `_`. Uninhabited variants like `Result<Int, Never>` require only `.ok(v)`.
- **Infinite domains (`Int`, `String`, open ranges, guarded arms):** require a catch-all `_` (or `_ {}` for a no-op `Unit` fallback).
- **Diagnostics & `comptime match`:** Constant empty ranges (like `10..5`) emit `empty-match-range`, shadowed arms emit `unreachable-match-arm`, `comptime match` errors at compile time when no arm matches, and `lite check --exhaustive-comptime` enforces full Maranget exhaustiveness over every `comptime match`.

## Loops, Sequence Traversal & Completion (`then`)

Lite uses a single `loop` keyword for all iteration forms:

1. **Unconditional loop**: `loop { ... break; }`
2. **Conditional loop**: `loop condition { ... }`
3. **Sequence loop**: `loop items as item { ... }` (or `loop items { ... }` reading `.item`)

Inside sequence and conditional loops, dot-prefixed metadata tracks state without extra counter boilerplate:

- `.item` — current element in an unnamed sequence loop (also readable inside `if`/`match` conditionals).
- `.index` — zero-based iteration index (also readable inside `if`/`match` conditionals).
- `.count` — entered iteration count (readable in header, body, `if`/`match`, `then`, or as a `.count` suffix).
- `.value` — last committed body result (tail expression, `continue expr;`, or `break expr;`).
- `.collected` — ordered `List<T>` of every committed body contribution, readable in `then` or directly as a `.collected` suffix (zero-cost when unused). Partial `if` loop tails commit only when their branch matches:

```lite
io := import "core/io";

xs := [-2, 3, 0, 5];
posDoubled := loop xs { if .item > 0 { .item * 2 } }.collected;
io.outputLine(posDoubled, posDoubled.length);
```

Attach a `then { ... }` clause to compute a result after the loop completes (either normally or via `break value`):

```lite
io := import "core/io";

firstOverFive := loop [2, 4, 6, 8] as n {
    if n > 5 { break n * 10; }
} then {
    .value + .count
};
io.outputLine(firstOverFive);
```

## Labeled `@tag` Exits & LIFO `finally`

Prefix any block, `if`, or `loop` with `@tag` to target it with `return @tag value;`, `break @tag value;`, or `continue @tag;`. On every exit—normal completion, `break`, `return @tag`, or panic unwinding—attached `finally { ... }` handlers run in strict inner-before-outer (LIFO) order:

```lite
io := import "core/io";

result := @outer {
    @grid loop [1, 2] as r {
        loop [10, 20] as c {
            if r == 2 { return @outer r * c; }
        }
    }
    0
} finally {
    io.outputLine("cleanup complete");
};
io.outputLine(result);
```

See [Conditionals](lite://doc/conditionals), [Match](lite://doc/match), [Loops](lite://doc/loops), and [Finally](lite://doc/finally).

## Writable Iteration (`loop mut`), Contextual `.static()`, & Standalone `do` Blocks

Use `loop mut seq` to modify mutable elements in place through `.item` (or a named `as` binding), contextual `.static(...)` constructors when a binding's nominal type is already known, and explicit `do { ... }` when evaluating a scoped multi-statement expression:

```lite
io := import "core/io";
rnd := import "math/random";

mut rng: rnd.Rng = .create(42);
roll := do {
    a := mut rng.rangeInt(0, 100);
    b := mut rng.rangeInt(0, 100);
    a + b
};

mut nums := [1, 2, 3, 4];
loop mut nums {
    .item *= 10;
}
io.outputLine(roll, nums);
```

## Next Chapter

Continue to [Tuples, Arrays, Lists & Aliases](lite://handbook/tuples-arrays-lists-and-aliases).
