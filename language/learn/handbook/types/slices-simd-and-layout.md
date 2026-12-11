# Slices, SIMD, SoA & Layout

Lite pairs memory safety with zero-copy native layouts: borrowed non-escaping slice views (`[T]` / `SliceView<T>` and `[mut T]` / `SliceMut<T>`), disjoint `splitAt` / `splitAtMut`, bit-packed sub-byte slices, explicit record layout attributes, portable `Simd<T, N>`, and cache-friendly `SoA<R>` containers.

## Borrowed `[T]` / `[mut T]` Views & Disjoint `splitAtMut(mid)`

Slice a `List<T>`, `[T; N]` array, or another slice with half-open `a..b` or inclusive `a..=b` ranges (`String.bytes()` returns a read-only `[Byte]` / `SliceView<Byte>`). Mutating through a writable slice requires `mut` (`mut seq[a..b]`). `mut s.splitAtMut(mid)` produces two disjoint mutable slices and suspends parent access until both halves go out of scope:

```lite
io := import "core/io";

addBias := fn(s: [mut Int], delta: Int): Unit {
    loop mut s { .item += delta; }
};

mut vals: List<Int> = [10, 20, 30, 40];
do {
    mut view := mut vals[0..4];
    (mut left, mut right) := mut view.splitAtMut(2);
    addBias(mut left, 1);
    addBias(mut right, 100);
}
io.outputLine(vals);
```

Bit-packed fixed arrays `[Bool; N]`, `[Int1..4; N]`, and `[UnsignedInt1..4; N]` also support `[T]` / `[mut T]`, non-byte-aligned `splitAtMut`, and `loop mut` element writes without copying.

## Layout Attributes (`#packed`, `#align`) & Niche Packing

Control C11 binary layout directly with `#packed`, `#align(N)`, and `#no_niche` right after `record` or `enum` (after any `<T>` or `: BackingType`). By default, `Option<T>` (`type/option`, preloaded via `lib/$preload.lt`) automatically uses sentinel niches (including `Bool`, small enums, non-null heap handles, and finite-checked `Float` NaN niches) so `Option<Bool>` or `Option<rc.Rc<T>>` (`type/rc`) adds zero tag bytes!

```lite
io := import "core/io";
opt := import "type/option";

PacketHeader := record #packed {
    kind: Nibble;
    flags: UnsignedInt4;
    length: UnsignedInt16;
};

h := PacketHeader { kind = 3, flags = 1, length = 64 };
maybeH: opt.Option<PacketHeader> = .Some(h);
io.outputLine(h.kind, h.length, maybeH.isSome());
```

## Portable `Simd<T, N>` & Data-Oriented `SoA<R>`

Import [type/simd](lite://module/type/simd) for explicit fixed-width vector math (`Simd<Float32, 4>` / `Float32x4`, canonical signed aliases `SignedInt8x16`..`SignedInt64x2` such as `SignedInt32x4` alongside `Int32x4` shorthands, `fma`, lane reductions) and [type/soa](lite://module/type/soa) for pure-Lite single-slab `SoA<R>` (over records, tuples, or fixed arrays `[T; N]`), accessing contiguous column slices via `.column(.field)` / `.column(axis)` or disjoint multi-column views via `.columns()` (`MapFields<R, SliceView>`) and `mut .columnsMut()` (`MapFields<R, SliceMut>`) for zero-stride SIMD kernels:

```lite
io := import "core/io";
simd := import "type/simd";

xs: [Float32; 4] = [1.0, 2.0, 3.0, 4.0];
ys: [Float32; 4] = [10.0, 20.0, 30.0, 40.0];
vx := simd.Float32x4.load(xs[0..4], 0);
vy := simd.Float32x4.load(ys[0..4], 0);
sumVec := vx.trappingAdd(vy);
io.outputLine(sumVec.trappingReduceAdd());
```

For manual lifetime and shared-ownership building blocks alongside value types, combine `Rc<T>` ([type/rc](lite://module/type/rc)), `ByteArena` / `TypedArena<T>` (`ByteSpan`, `TypedSpan` in [ds/arena](lite://module/ds/arena)), and `HandlePool<T>` / `SlotPool` ([ds/pool](lite://module/ds/pool)).

See [Borrowed Slices](lite://doc/slices), [Memory and Performance](lite://doc/memory-and-performance), [type/simd](lite://module/type/simd), and [type/soa](lite://module/type/soa).

Try the interactive [Slices & Split-Borrow example](lite://play/slice-split-and-pack), [Option, SIMD & SoA example](lite://play/option-simd-soa), and [verified Slices/SIMD/SoA showcase](lite://play/example/showcase-slices-simd-and-soa).

## Next Chapter

Continue to [Comptime, Defaults & Variance](lite://handbook/comptime-defaults-and-variance).
