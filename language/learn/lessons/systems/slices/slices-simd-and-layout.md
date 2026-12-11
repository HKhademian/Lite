# Slices, `splitAtMut`, `#Packed` Option, SIMD & SoA

Use zero-copy `SliceView<T>` (`[T]`) and `SliceMut<T>` (`[mut T]`) views, disjoint `splitAtMut(mid)` borrows, `#Packed` binary layouts, niche-packed `Option<T>`, portable `Simd<T, N>` vector math, and column-oriented `SoA<R>` containers across C11, Direct `.wasm`, and LiteVM.

## Walkthrough

1. `FrameHeader` uses `#packed` with exact sub-byte `UnsignedInt4` (`Nibble`) and `UnsignedInt16` fields; `opt.Option<Int>` expresses optional values without null pointers (`if .Some(v) := optLen`).
2. `mut view := mut vals[0..4];` borrows `vals` mutably (`[mut Int]` / `SliceMut<Int>`); `(mut left, mut right) := mut view.splitAtMut(2);` splits it into two disjoint mutable slices so both halves mutate safely in place.
3. `soa.SoA<Particle>` ([type/soa](lite://module/type/soa)) packs `x`, `y`, `vx`, `vy` as contiguous columns in a single aligned slab, exposing disjoint mutable column slices via `mut cols := mut swarm.columnsMut()` (and read-only views via `.asView()` or `swarm.columns()`) for direct `Float32x4.load` / `.fma` / `.store` SIMD vector kernels.
4. `rc.Rc.create(77)` ([type/rc](lite://module/type/rc)) and `.share()` demonstrate reference-counted shared handles alongside stack/inline data.

## Try Modifying This

1. Increase `swarm` from 4 particles to 8 and loop `i += 4` to process two SIMD chunks.
2. Add a bit-packed `[Bool; 4]` active mask slice and flip elements with `loop mut`.

See [Handbook: Slices, SIMD, SoA & Layout](lite://handbook/slices-simd-and-layout), [Borrowed Slices](lite://doc/slices), and [Memory and Performance](lite://doc/memory-and-performance).
