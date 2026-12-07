# Topic 009 — `SoA<R>` Support for Records, Tuples & Fixed Arrays `[T; N]`

Status: **Implemented (2026-12-07 — Wave 10, `26ab83be`)**.

## Origin & Motivation

Brought in from prior reference thread **SoA Support for Tuples** (`5dc716d4-0074-46d8-8204-907734d9082e`) to unify `SoA<R>` across records, tuples, and fixed arrays — and redesigned under the **First Rule of Thermo-Lite-Dynamics** so `SoA<R>` requires **zero** compiler `SoA` special-casing (`RawSoA`, 14 `OpSoa*` intrinsics, and `tryLowerSoaAndSimdMethod` are all retired in favor of general Meta reflection + pure-Lite library code).

## Cross-Language Survey Lessons

- **Jai:** Originally had built-in `SOA` syntax, then **removed it** because one hardcoded compiler layout cannot cover `SoA`, `AoSoA`, or GPU-chunked layouts — layout belongs in library code.
- **Zig (`std.MultiArrayList`):** Proved a **24-byte single-slab layout** (`data, len, cap`) + `comptime` `FieldEnum` (`.items(.field)`) needs zero `SoA` compiler magic.
- **Odin (`#soa`) & Rust (`soa_derive`):** Showed the value of disjoint multi-column mutable borrows via a mapped view struct (`{ x: Slice<Float32>, y: Slice<Float32> }`).

## Options & Opinions Considered

- **Library layout vs. compiler `#soa`:** Owner confirmed Jai + Zig's division of responsibility: *"compiler must provide the means (like Meta access), stdlib provides the impl, user lib could cover niche targets."*
- **Field exposure (`FieldOf<T>` + `.column(...)` + `.columns()` vs. `#intrinsic` `FieldProject` sugar):** Owner chose **Path 1** (`FieldOf<T>` + `FieldType<T, F>` + `.column(...)` + `MapFields<R, Slice>` `.columns()` view) — noting shape-altering attributes (for direct `swarm.x`) can wait for [Topic 013](./013-attribute-alterations-decorators-and-effects.md), and Path 1 is cleaner with zero `SoA` special support.
- **Fixed arrays `[T; N]`:** Owner noted that with `.column(...)`, a fixed-size array is identical to an unnamed tuple where each column is the array index — no reason to drop `[T; N]`.
- **Empty products (`record {}`, `()`, `[T; 0]`):** Owner caught that artificially rejecting empty types is an unnecessary special case — `FieldOf<R>` simply has 0 variants (so `.column(...)` has no valid option) and 0-byte row stride allocates 0 heap bytes while tracking `len`.
- **Runtime-tailed tuples `(a: Int, ...rest: Int)`:** Owner caught that `...rest` is simply **one** column slot under shallow 1-level transposition — no special-case ban needed either!

## Locked Specification

1. **General Meta Reflection Primitives (`lib/lite/intrinsic/meta.lt` — Not `SoA`-Specific)**
   - `FieldOf<T>` — compiler-synthesized `comptime` enum of `T`'s visible fields/slots for any `T: Type<Record | Tuple | Array>`:
     - `Record`: visible fields respecting `Stage O2` `pub` field visibility (0 variants for `record {}`).
     - `Tuple` (unnamed, named, mixed, singleton, empty, or runtime-tailed): positional `.0`, `.1`, … plus `.label` aliasing the same slot index (0 variants for `()`; `...rest` is one column slot).
     - Fixed `Array` `[T; N]`: column indices `0..<N` (0 variants for `[T; 0]`).
   - `FieldType<T, comptime F: FieldOf<T>>` — exact type of field/slot `F` on `T`.
   - `fieldOffset<T, comptime F: FieldOf<T>>()` (alongside existing `byteSize`, `byteAlign`, `fieldCount`, `length`).
   - `MapFields<R, Wrapper>` — general compile-time mapped product type mapping every visible field/slot of `R` through `Wrapper<ColTy>` (used by `SoA<R>.columns()` and reusable for `Partial<T>`, `Observable<T>`, codecs, etc.).

2. **Pure-Lite Single-Slab `SoA<R>` (`lib/type/soa.lt` — Retires `RawSoA` & 14 `OpSoa*` Intrinsics)**
   - **Signature:** `R: Type<Record | Tuple | Array>` (all records, tuples, and fixed arrays — empty or non-empty, fixed or runtime-tailed; **zero** `SoA`-specific rejection rules: non-products and `distinct` wrappers fail `Type<Record | Tuple | Array>` automatically, and rows containing borrowed `Slice<T>` fail Lite's normal non-escaping borrow rule automatically).
   - **Backing layout:** Single-slab **24-byte header** (`data: RawPtr<Byte>, len: Int, cap: Int`) + **1 aligned allocation** (column `k` at `alignUp(colOffset(k, cap), alignof(Col_k))`; 0 bytes allocated when row stride is `0`).
   - **Row operations (uniform whole-row `R`):** `create`, `withCapacity`, `length`, `isEmpty`, `reserve`, `clear`, `pushBack`, `popBack`, `swapRemove`, `get`, `set`, `uncheckedGet`, `uncheckedSet`, `s[row]` (`IndexGet`/`IndexSet`), `Drop`, `Copy`, `Iterable`.
   - **Column access (shallow 1-level transposition, using Topic 001 Optional-Scope `.sym`):**
     - `swarm.column(.x)` / `mut swarm.column(.x)` → `Slice<FieldType<R, .x>>` / `mut Slice<...>`
     - `edges.column(.0)` / `scores.column(.id)` / `scores.column(.0)` → `Slice<SlotTy>`
     - `verts.column(0)` **and** dynamic `verts.column(axis)` (`0 <= axis < N`, runtime bounds-checked) on `SoA<[T; N]>` → `Slice<T>`
   - **Disjoint multi-column mutable borrows (zero special `FieldProject` hook):**
     - `mut cols := mut swarm.columns();` returns `MapFields<R, Slice>` (precomputed column slices), enabling ordinary Lite field-disjoint borrows `integrate(mut cols.x, mut cols.y, cols.vx, cols.vy)` without recomputing column pointer offsets per access.

3. **Migration Note**
   - Existing direct `swarm.x` calls in `samples/programs/math/soa-simd-particles.lts` and `SoA` codegen tests migrate to `swarm.column(.x)` / `cols := swarm.columns(); cols.x` as `RawSoA` and the 14 `OpSoa*` intrinsics are retired.

## Examples

```lite
// 1. Record SoA (pure Lite, zero compiler SoA magic)
Particle := record { pub x: Float32; pub y: Float32; pub vx: Float32; pub vy: Float32; };
mut swarm: SoA<Particle> = SoA.withCapacity(64);
mut swarm.pushBack(Particle { x = 1.0, y = 2.0, vx = 0.5, vy = -0.5 });

xs := swarm.column(.x);                  // Topic 001 `.x` against FieldOf<Particle> -> Slice<Float32>
mut cols := mut swarm.columns();         // MapFields<Particle, Slice> -> precomputed disjoint slices
integrate(mut cols.x, mut cols.y, cols.vx, cols.vy, 0.016);

// 2. Mixed tuple SoA (`.id` and `.0` select the same column slot)
mut scores: SoA<(id: Int, score: Float32, Bool)> = SoA.create();
ids   := scores.column(.id);             // Slice<Int>
flags := scores.column(.2);              // Slice<Bool>

// 3. Fixed array SoA (static & dynamic column access)
mut verts: SoA<[Float32; 3]> = SoA.withCapacity(1024);
loop 0..3 as axis {
    mut col := mut verts.column(axis);   // mut Slice<Float32>, bounds-checked 0..<3
    normalizeColumn(mut col);
}

// 4. Empty product & runtime-tailed tuple (zero special rejections!)
mut marks: SoA<record {}> = SoA.create();         // 0-byte stride, tracks length cleanly
mut logs:  SoA<(tag: Int, ...rest: Int)> = SoA.create(); // 2 columns: .tag and .rest
```
