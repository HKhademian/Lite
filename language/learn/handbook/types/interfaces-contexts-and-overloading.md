# Interfaces, Contexts & Overloading

Lite separates data declarations from behavior contracts (`interface` / `impl`), threads implicit dependencies explicitly through lexical `context(...)`, and resolves overloaded functions statically.

## Nominal `interface`, `impl`, Associated Types, & Defaults

Declare a contract with `interface { ... }`—including method signatures, associated types (`Item: Type`), and optional default method bodies—then opt concrete types in explicitly with target-first `impl Type as Interface`. Use bounded generics (`fn<T: Type<Iface>>(x: T)`) or bare interface parameters (`fn(x: Interface)` / `fn(x: mut Interface)`), where the compiler specializes concrete calls directly and uses tagged or implementation-table dispatch only when runtime selection is needed:

```lite
io := import "core/io";

Show := interface {
    unitName: fn(self: Self): String;
    describe := fn(self: Self): String { "unit=" + self.unitName() };
};

Source := interface {
    Item: Type;
    nextVal: fn(self: Self): Self.Item;
};

Meter := record { scale: Int = 1; };
impl Meter as Show {
    unitName := fn(self: Meter): String { "m*" + self.scale.toText() };
};
impl Meter as Source {
    Item := Int;
    nextVal := fn(self: Meter): Int { self.scale * 10 };
};

Pixel := record { dpi: Int = 96; };
impl Pixel as Show {
    unitName := fn(self: Pixel): String { "px@" + self.dpi.toText() };
    describe := fn(self: Pixel): String { "screen:" + self.unitName() };
};

readFirst := fn<T: Type<Source>>(src: T): T.Item { src.nextVal() };
printShow := fn(x: Show): String { x.describe() };

m := Meter { scale = 10 };
p := Pixel { dpi = 144 };
io.outputLine(readFirst(m), m.describe(), printShow(p));
```

## Lexical Contexts (`context(...)`) & `$context.lt`

Functions declare ambient dependencies with `context(name: Type)` (or `mut Type`). Callers provide package defaults in `$context.lt` (or module-level `context name := value`), or establish scoped overrides with `context (name = value) { ... }`:

```lite
io := import "core/io";

context prefix := "[app]";
context mut counter: Int = 0;

emitEvent := fn(msg: String) context(prefix: String, counter: mut Int): String {
    counter += 1;
    prefix + "#" + counter.toText() + ":" + msg
};

a := emitEvent("boot");
b := context (prefix = "[auth]") { emitEvent("login") };
c := emitEvent("ready");
io.outputLine(a, b, c);
```

## Lifecycle Interfaces (`Init`, `Move`, `Copy`, `Drop`)

Standard value lifecycles use four interfaces from [`type/ops`](lite://module/type/ops) backed by `#intrinsic`, `#Sealed`, and non-`pub` compiler-only hooks:

- `Init` and `Move` are `#Sealed #intrinsic(...)` interfaces: compiler-satisfied only (usable as `T: Type<Init>` / `T: Type<Move>` bounds, never user-implemented).
- `Drop` and `Copy` are user-implementable via `impl T as Drop` / `impl T as Copy`, while their non-`pub` `#intrinsic(...)` `drop` and `copy` methods are invoked only by compiler lowering.
- Implementing `Drop` without `Copy` makes a type **move-only** (accidental copies are rejected at compile time). Aggregates automatically synthesize structural `Copy` and reverse-field-order `Drop`.

## Function Overloading & `Index` / `Range`

Multiple free functions or type operations can share one name when their parameter arities or concrete/bound parameter types differ. The compiler ranks candidates statically (`concrete > multi-bound > single-bound > interface > generic`). Standard [type/indexable](lite://module/type/indexable) `Index` / `Range` hooks unify indexing and slicing uniformly:

```lite
io := import "core/io";

fmtVal := fn(n: Int): String { "int=" + n.toText() };
fmtVal := fn(s: String): String { "str=" + s };
fmtVal := fn(a: Int, b: Int): String { (a + b).toText() };

io.outputLine(fmtVal(7), fmtVal("ok"), fmtVal(10, 20));
```

See [Composition & Interfaces](lite://doc/composition-and-interfaces), [Tags & Contexts](lite://doc/tags-and-contexts), [type/indexable](lite://module/type/indexable), [core/allocator](lite://module/core/allocator), and [core/logger](lite://module/core/logger).

Try [Interfaces & Dyn Dispatch](lite://play/interfaces-and-dyn), [Lexical Contexts & Overloads](lite://play/lexical-context-and-overloads), and the [verified Interfaces, Contexts & Overloads showcase](lite://play/example/showcase-interfaces-contexts-and-overloads).

## Next Chapter

Continue to [Slices, SIMD, SoA & Layout](lite://handbook/slices-simd-and-layout).
