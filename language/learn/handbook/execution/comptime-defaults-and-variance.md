# Comptime, Defaults & Variance

Lite evaluates ordinary functions at compile time with `comptime { ... }`, unifies symbol/function re-exports under `:= alias`, supports inferred parameter defaults (`?:` omission), and checks callable conversions with full variance.

## Compile-Time Evaluation (`comptime { ... }`) & Pure Modules

Native C11, Direct `.wasm`, and Portable LiteVM builds embed the same portable compile-time evaluator (`comptime { ... }`). Ordinary functions run identically at compile time or runtime, Stage-1 `.lt` module initializers evaluate pure constants automatically, and compile-time values flow straight into fixed array sizes `[T; N]` and owned constants:

```lite
io := import "core/io";

fib := fn(n: Int): Int {
    if n <= 1 { n } else { fib(n - 1) + fib(n - 2) }
};

TABLE_LEN := comptime { fib(6) };
lookup: List<Int> = comptime {
    mut xs: List<Int> = [];
    loop 0..8 as i {
        mut xs.pushBack(fib(i));
    }
    xs
};
zeroGrid: [Int; TABLE_LEN] = [0; TABLE_LEN];
io.outputLine(TABLE_LEN, lookup[7], zeroGrid.length);
```

## Unified `:= alias`, Parameter Defaults & `?:`

`alias` uniformly aliases types, values, modules, overloaded function sets, and partial generic specializations (`ivec2 := alias vecN<Int, 2>`). Function implementations may omit parameter types when a default expression determines the type (`count = 3`) and read earlier prepared parameters in declaration order (`end = start + count`); function *types* record omission permission via `?:`:

```lite
io := import "core/io";

makeSpan := fn(start = 0, count = 3, end = start + count): (start: Int, end: Int, count: Int) {
    (start = start, end = end, count = count)
};

mk := alias makeSpan;
a := mk();
b := mk(start = 10, count = 5);
io.outputLine(a.start, a.end, b.start, b.end);
```

## Callable Value Variance, `#NoEscape` / `#Escaping` & `#AutoWrap`

Typed callable variables (`fn(Param): Ret`) check compatibility structurally—contravariantly in value parameters, covariantly in return types and both channels of `Result<T, E>`, and invariantly in `mut`/`var` slots—with strict concrete numeric widths/signs and preserved implementation defaults. Callable parameters default to `#NoEscape` (use `#Escaping` when storing or returning a closure).

For expected-type lifting without compiler magic, mark an enum or a single-payload variant with strict PascalCase `#AutoWrap` (as `Option<T>` does on `Some(T)` and `Result<T, E>` does on `ok(T)`): single-step, non-transitive wrapping applies automatically whenever an expected type uniquely matches one `#AutoWrap` variant, and overlapping candidates fail with a Law 0 ambiguity error:

```lite
describeAny := fn(v: Int | String, pad: Int = 1): Int {
    (if v: Int { v } else { v.length }) + pad
};

useInt: fn(n: Int, pad?: Int): (Int | String) = describeAny;
res := useInt(41);

Boxed := enum #AutoWrap {
    Num(Int);
    Text(String);
};
wrapped: Boxed = 7;
val := match wrapped { .Num(n) { n } .Text(s) { s.length } };
io.outputLine(match res { v: Int { v.toText() } s: String { s } }, val);

io := import "core/io";
{ AutoWrap } := import "type/attrs";
{ Int } := import "type/int";
{ String } := import "type/string";
```

See [Compile-Time Evaluation](lite://doc/compile-time-evaluation), [Type Aliases](lite://doc/type-aliases), [Callable Default Contracts](lite://doc/callable-default-contracts), and [Callable Value Variance](lite://doc/callable-value-variance).

Try [Comptime & Structural Records](lite://play/comptime-and-records) and the [verified Comptime & Structural Records showcase](lite://play/example/showcase-comptime-and-structural-records).

## Next Chapter

Continue to [Inline, Parameterized & Comptime Modules](lite://handbook/inline-parameterized-and-comptime-modules).
