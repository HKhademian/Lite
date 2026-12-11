# Math, Vectors, Matrices & Grids

Lite provides pure, portable math across C11, Direct `.wasm`, and LiteVM—covering deterministic random generation, 2D/3D/4D vector algebra, 2×2/3×3/4×4 matrix transforms, and flat-backed 2D grids with identical numeric behavior across all backends.

## Core Math & Deterministic Randomness (`math/scalar`, `math/random`)

[math/scalar](lite://module/math/scalar) uses [type/number](lite://module/type/number) constraints (`Number`, `Floating`) to provide generic scalar helpers (`abs`, `min`, `max`, `clamp`, `sign`), constants (`PI`, `TAU`, `HALF_PI`, `E`, `EPSILON`), tolerance helpers (`isNearZero`, `safeDiv`, `approxEq`), `floor`/`ceil`/`round`/`trunc`/`fract`, trigonometry (`sin`, `cos`, `tan`, `atan`, `atan2`), `sqrt`, `gcd`, and `lcm`.

[math/random](lite://module/math/random) provides a seedable Lehmer PRNG `Rng` (`Rng.create`, `mut r.reseed(...)`, `mut r.nextInt()`, `mut r.rangeInt(...)`, `mut r.nextBool()`) plus module-level convenience functions backed by a private default instance (`seed`, `nextInt`, `rangeInt`, `nextBool`):

```lite
io := import "core/io";
math := import "math/scalar";
random := import "math/random";

mut r: random.Rng = random.Rng.create(42);
a := mut r.rangeInt(1, 7);
b := mut r.rangeInt(1, 7);
io.outputLine(a, b, math.clamp(a + b, 2, 12));
```

## 2D, 3D & Generic N-D Vector Math (`math/vector`)

[math/vector](lite://module/math/vector) provides one unified generic constrained vector `Vec<T: Type<Number>, N: Int>` (`Vec2<T>`, `Vec3<T>`, `Vec4<T>`, `FVec2`, `FVec3`, `FVec4`, `IVec2`, `IVec3`) with static constructors inherited by all aliases (`Vec.from`, `Vec.splat`, `Vec.zeroed`, e.g. `IVec2.zeroed()`, `Vec2.splat(1.0)`), narrowed constructors and basis constants (`Vec2.of`, `Vec3.of`, `Vec4.of`, `FVec2.ZERO`–`FVec4.ZERO`, `FVec2.UNIT_X`/`UNIT_Y`, `FVec3.UNIT_X`–`UNIT_Z`), `Index`/`IndexMut` element access (`v[i]`), dimension-narrowed accessors/mutators (`Vec2.x`/`y`/`setX`/`setY`/`cross2`/`rotate`, `Vec3.x`/`y`/`z`/`cross`/`reflect`, `Vec4.x`/`y`/`z`/`w`), `dot`, `length`, `isNearZero`, `tryNormalize`, `normalizeOr`, `normalize`, and `lerp`:

```lite
io := import "core/io";
vec := import "math/vector";

a := vec.Vec2.of(3.0, 4.0);
b := vec.FVec2.splat(1.0);
sum := a.add(b);
io.outputLine(a.length, a.dot(b), sum.x, sum.y);
```

## N×M, 2×2, 3×3 & 4×4 Matrix Transforms (`math/matrix`)

[math/matrix](lite://module/math/matrix) defines the row-major record `Mat<T, R, C>` backed by `[Vec<T, C>; R]` with `Index` row indexing (`m[r][c]`). Use `IMat<R, C>` for `Int` or `FMat<R, C>` for `Float`. For square matrices, use `Mat2<T>`, `Mat3<T>`, or `Mat4<T>`, with corresponding `IMat2`–`IMat4` and `FMat2`–`FMat4` aliases.

Construct matrices from rows with `Mat.from` or zero-initialize them with `Mat.zeroed`. Matrix operations include `.mul()`, `.mulVec()`, and `.transpose()`. Floating-point square matrices also support `identity`, `FMat2.IDENTITY`–`FMat4.IDENTITY`, `.det`, and shape-narrowed transforms (`Mat2.rotation`, `Mat3.translation`/`scaling`/`rotation`, `FMat3.transformPoint2`, `Mat4.translation`/`scaling`/`rotateX`..`Z`/`perspective`/`ortho`/`lookAt`, `FMat4.transformPoint3`/`transformDir3`/`inverse`).

```lite
io := import "core/io";
vec := import "math/vector";
mat := import "math/matrix";

move := mat.Mat3.translation(10.0, 20.0);
scale := mat.Mat3.scaling(2.0, 3.0);
xform := move.mul(scale);
pt := xform.transformPoint2(vec.Vec2.of(4.0, 5.0));
io.outputLine(pt.x, pt.y, xform.det);
```

## Flat-Backed 2D Grids (`ds/grid`)

[ds/grid](lite://module/ds/grid) stores dense 2D `Grid<T>` (`IntGrid` and `FloatGrid`) tilemaps, heightfields, and cellular automata in contiguous flat storage with bounds-checked reads/writes (`inBounds`, `getOr`, `set`), rectangle fills (`fillRect`), value counting (`countValue`), and bulk copies (`copyFrom`):

```lite
io := import "core/io";
grid := import "ds/grid";

mut g := grid.IntGrid.create(6, 4, 0);
mut g.fillRect(1, 1, 3, 2, 1);
io.outputLine(g.getOr(2, 2, -1), g.countValue(1));
```

Explore the module references: [math/scalar](lite://module/math/scalar), [math/random](lite://module/math/random), [math/vector](lite://module/math/vector), [math/matrix](lite://module/math/matrix), [math/geom](lite://module/math/geom), [type/simd](lite://module/type/simd), and [ds/grid](lite://module/ds/grid).

For wide data-parallel lane kernels beyond 2D–4D geometric vectors, [type/simd](lite://module/type/simd) exposes `Simd<T, N>` and `SimdNative<T>` with canonical fixed-width vector aliases: signed `SignedInt8x16`, `SignedInt16x8`, `SignedInt32x4`, `SignedInt64x2` (with `Int8x16`..`Int64x2` shorthands), unsigned `UnsignedInt8x16`..`UnsignedInt64x2`, and floating-point `Float32x4`/`Float32x8`/`Float64x2`/`Float64x4` — see [Slices, SIMD, SoA & Layout](lite://handbook/slices-simd-and-layout).

## Geometry Primitives (`math/geom`)

[math/geom](lite://module/math/geom) builds on `math/scalar` and `math/vector` with generic N-dimensional `Box<T, N>`, `Ray<T, N>`, `Segment<T, N>`, and `Ball<T, N>` (aliasing `Circle = Ball<Float, 2>` and `Sphere = Ball<Float, 3>` alongside concrete `Rect` shared with `gfx/surface`), static constructors (`Box.fromMinMax`, `Ray.create`, `Segment.create`, `Rect.of`, `Ball.create`/`Circle.create`/`Sphere.create`), `Option<Float>` ray hits (`r.hitBox(...)`, `r.hitBall(...)`), narrowed circle helpers (`Circle.area`, `Circle.intersectsRect`), and intersection queries (`containsPoint`, `intersects`).

## Next Chapter

Continue to [Data Structures & Memory Pools](lite://handbook/data-structures-and-memory).
