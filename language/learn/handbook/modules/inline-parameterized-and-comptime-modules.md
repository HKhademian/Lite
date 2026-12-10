# Inline, Parameterized & Comptime Modules

Lite treats every module—whether imported from a file, written inline with `module { ... }`, specialized with `module<...>`, cloned with `distinct`, or chosen by `comptime if`—as a **zero-overhead compile-time namespace** (`0` bytes, `0` pointers, `0` vtables at runtime).

## Start: Inline Modules & `{ ... } := alias` Delegation

Start by grouping related constants, types, and helpers inside an inline `module { ... }` block. Members stay private by default; only `pub` declarations are visible outside the module.

To re-bind a module or bring its public exports into local scope, use explicit `alias` or `{ ... } := alias` (and `field as local` / `secret as _` to rename or exclude):

```lite
math := module {
    factor := 2;
    pub bump := fn(x: Int): Int { x * factor };
    pub offset := 10;
    pub hidden := 999;
};

m := alias math;
{ bump, offset as base, hidden as _ } := alias m;
io.outputLine(bump(5), base);

io := import "core/io";
{ Int } := import "type/int";
```

To expose every public member of an inline module at once, write `{ ... } := alias helpers;` (or `pub { ... } := alias helpers;` to re-export). For file-level re-export barrels without polluting local scope, use export-only `pub import "./other";`.

See [Embedded record spreads, `via` delegation & module spreads](lite://repo/language/examples/module-spreads-and-delegation.lts) and [Place & spread aliasing](lite://repo/language/examples/place-and-spread-aliasing.lts).

## Build: Parameterized `module<...>`, File-Level Modules & `Module<Contract>`

### Parameterized `module<...>` & File-Level `module<...>;`

Parameterize a module with compile-time type, module, or value arguments (`Type`, `Type<Constraint>`, `Module`, `Module<Contract>`, `Int`, `Bool`, `String`, `enum`). Instantiations are **applicatively memoized**: two sites specializing the same template with identical arguments share the exact same nominal types and module identity.

```lite
Buffer := module<T: Type, N: Int> {
    pub Slot := record {
        pub first: T;
        pub items: [T; N];
    };
    pub make := fn(v: T): Slot { Slot { first = v, items = [v; N] } };
};

bufA := alias Buffer<Int, 3>;
bufB := alias Buffer<Int, 3>;
slot: bufA.Slot = bufB.make(7);
io.outputLine(slot.first, slot.items.length);

io := import "core/io";
{ Int } := import "type/int";
{ Type } := import "type/meta";
```

A `.lt` file can also declare itself a brace-free parameterized module with `module<T: Type, Scale: Int>;` as its first (or last) declaration, then specialize directly at the import site:

```text
box3 := alias import "./helpers/scaled-box"<Int, 3>;
```

See the verified two-file example [file-level-parameterized-module.lts](lite://repo/language/examples/file-level-parameterized-module.lts) and [scaled-box.lt](lite://repo/language/examples/helpers/scaled-box.lt).

### Plain-Interface `Module<Contract>` & Universal Contextual `Self`

Any ordinary `interface` declaring static types, constants, and functions works directly as a `Module<Contract>` constraint. Inside both interfaces and modules, `Self` is a transparent contextual alias to the implementing module (`Self.Token`, `Self.STEP`), and static default methods on the interface specialize with zero runtime overhead:

```lite
Codec := interface {
    pub Token: Type;
    pub STEP: Int;
    pub encode: fn(v: Int): Self.Token;
    pub read: fn(t: Self.Token): Int;
    pub doubleStep := fn(): Int { Self.STEP * 2 };
};

OffsetCodec := module {
    pub Token := record { pub raw: Int; };
    pub STEP := 4;
    pub encode := fn(v: Int): Self.Token { Self.Token { raw = v + Self.STEP } };
    pub read := fn(tok: Self.Token): Int { tok.raw };
};

roundTrip := fn<M: Module<Codec>>(v: Int): Int {
    M.read(M.encode(v)) + M.doubleStep()
};

io.outputLine(roundTrip<OffsetCodec>(10));

io := import "core/io";
{ Int } := import "type/int";
{ Module, Type } := import "type/meta";
```

See [self-and-module-contracts.lts](lite://repo/language/examples/self-and-module-contracts.lts).

## Master: Generative `distinct` Modules & `comptime if` Selection

### Generative Module Cloning (`distinct`)

Where `alias Counter` shares static state and nominal types, `distinct Counter` creates an independent compile-time clone under the **Copy-Paste Law**—each clone gets its own persistent static `var`/`mut` globals and incompatible nominal types (`c1.Handle != c2.Handle`):

```lite
Counter := module {
    var mut count := 0;
    pub next := fn(): Int {
        count += 1;
        count
    };
};

sharedA := alias Counter;
sharedB := alias Counter;
fresh1 := distinct Counter;
fresh2 := distinct Counter;

io.outputLine(sharedA.next(), sharedB.next(), fresh1.next(), fresh1.next(), fresh2.next());

io := import "core/io";
{ Int } := import "type/int";
```

See [generative-distinct-modules.lts](lite://repo/language/examples/generative-distinct-modules.lts).

### Compile-Time Module Selection (`alias comptime if` / `comptime match`)

Select platform- or config-specific module implementations at compile time with `alias comptime if` (or `distinct comptime if` / `comptime match`). Untaken branches are never imported or emitted into the target dependency graph. Adding `: Module<Contract>` narrows the resulting binding strictly to the contract's public API so branch-specific helpers cannot leak accidentally:

```lite
Hasher := interface {
    pub mix: fn(x: Int): Int;
};

USE_FAST := true;

selected: Module<Hasher> = alias comptime if USE_FAST {
    module {
        pub mix := fn(x: Int): Int { x * 3 + 1 };
        pub fastOnly := fn(): Int { 99 };
    }
} else {
    module {
        pub mix := fn(x: Int): Int { x + 1 };
    }
};

io.outputLine(selected.mix(10), target.PTR_BITS >= 32);

io := import "core/io";
target := import "core/target";
{ Int } := import "type/int";
{ Module } := import "type/meta";
```

Use `./bin/lite check --exhaustive-comptime` in CI to verify every reachable branch combination against call sites.

See [comptime-if-modules.lts](lite://repo/language/examples/comptime-if-modules.lts), [Modules & Packages](lite://doc/modules-and-packages), and [Composition & Interfaces](lite://doc/composition-and-interfaces).

## Next Chapter

Continue to [Resumables, Async & Flows](lite://repo/language/learn/handbook/execution/resumables-async-and-flows.md).
