# Borrowed contiguous slices

Status: **shipped in Wave 17A (Topic 036 `#8` / `P0-A12`, replacing legacy `Slice<T>`): symmetric `#NoEscape` borrowed slices `SliceView<T>` (`[T]`, read-only) and `SliceMut<T>` (`[mut T]`, defaulting to `alias mut SliceMut<T>`, writable) over addressable `List<T>`, byte-aligned and bit-packed `[T; N]` (`Bool`, `Int1..4`, `UnsignedInt1..4`), and nested slices, plus read-only `String.bytes()` (`SliceView<Byte>`), `SliceMut<T>.asView()`, `s.splitAt(mid)` (read-only) and `(mut left, mut right) := mut s.splitAtMut(mid)` (disjoint mutable, including non-byte-aligned bit splits), `.toList()`, and compile-time `#NoEscape` / borrow / exclusivity enforcement**. Provisional `$getSlice` / `$getMutSlice` hooks were retired in Phase 11 in favor of [type/indexable](lite://module/type/indexable) `Index` / `Range`.

## A view, not another element allocation

`SliceView<T>` (`[T]`) and `SliceMut<T>` (`[mut T]`) are symmetric `#NoEscape` borrowed slice records in [`type/slice`](lite://module/type/slice). Bare `Slice<T>` is retired under Lite's symmetric-naming policy.

A slice describes a contiguous region of initialized elements owned elsewhere. The intended representation is an address plus an element count, with ownership/lifetime facts checked separately; exact ABI and alias enforcement are open. Creating or copying a permitted slice view does not copy its elements, allocate a new element buffer, or transfer the source's ownership.

```text
numbers := [10, 20, 30, 40];
middle := numbers[1..3];
print(middle[0]); /* proposed result: 20 */
```

This proposes zero-based indices for each view and a half-open range: include the lower index and exclude the upper. The view contains 20 and 30. It does not freeze the general range grammar. Original-index retention is an alternative, as in Swift ArraySlice, rather than a necessary property of slicing.

Copying a view still refers to the same source region. An independent owning copy requires a separate copy/clone operation. A view's copied references retain their permissions; shallow-copying a read-only view cannot manufacture writable access to its source.

The selected [variadic rest retention rules](lite://doc/tuple-array-shapes#rest-access-storage-and-retention) use the same ownership distinction without selecting Slice as the rest-array type. Rest can use valid borrowed backing storage; keeping it requires a proven lifetime or lasting ownership, and constructing independent owned storage is explicit. This does not finalize slice syntax or general borrow enforcement.

## Inputs that actually require contiguity

```text
upload_pixels := fn (pixels: Contiguous<Pixel>) {
    upload_region(pixels.as_slice());
}
```

This is conceptual capability notation; the helper and view-acquisition method are proposals. An algorithm needing one contiguous region can request a Contiguous capability and obtain a slice from any compatible provider. A boundary specifically requiring the slice representation may accept Slice itself. Read access is the default, and no element copy or new owner is inherently required.

An operation such as summing or rendering that only traverses elements should request the broader Iterable capability. Requiring Slice would otherwise exclude sets, chunked collections, and generators unnecessarily. Exact constraints, view acquisition, conversions, and lifetime rules remain open. See [consumer abstractions](lite://doc/collection-abstractions) and [collection capabilities](lite://doc/collection-capabilities).

## Mut and var describe different effects

Under Wave 17A (Topic 036 `#8`), read-only and mutable slice views are distinct `#NoEscape` types with symmetric sugar: `[T]` (`SliceView<T>`) provides read-only access, while `[mut T]` (an access-qualified contract alias defaulting to `alias mut SliceMut<T>`) permits in-place writes into viewed elements through an explicit `mut` slice formation (`mut seq[a..b]`). Ordinary read-only slicing (`seq[a..b]`) produces `[T]` (`SliceView<T>`) and can never manufacture writable access; convert a mutable slice to a read-only view explicitly via `s.asView()`. Disjoint mutable splitting uses `(mut left, mut right) := mut s.splitAtMut(mid);` (while `s.splitAt(mid)` splits read-only views).

A `var`-qualified slice binding (`var view: [T]`) permits rebinding the local descriptor to another view without mutating viewed elements or resizing the underlying owner. Compile-time borrow exclusivity rejects overlapping mutable/shared aliases such as `f(s, mut s)`.

## Lifetime and invalidation

A usable view needs live backing storage and valid element bounds. It cannot escape an expiring local owner, survive incompatible owner replacement, or continue referring to a deallocated/reallocated list allocation.

```text
mut numbers: List<Int> = [10, 20, 30];
view := numbers[0..2];
append(mut numbers, 40);
print(view[0]);
```

The recommended conservative rule rejects this structural mutation while view remains in use; otherwise append could relocate its source. The compiler must not silently repair it by cloning the slice or heap-promoting the owner. More permissive rules require defined proofs or explicit ownership machinery. Borrow duration, disjoint mutable subranges, and callback/capture behavior remain open.

## Initialized bounds and emptiness

Ordinary slices expose initialized elements only. Spare capacity in a list and reserved-but-unwritten array slots need a construction/output view with a different contract. They must not be passed as readable `SliceView<T>` merely because their storage exists.

Empty slices should be valid values with length zero rather than public null states. Indexing or slicing checks logical bounds through the selected direct positional operations and typed faults; only the precise fault type and scope remain open. A length-zero view must not permit element reads.

The checked-operation page keeps fallible Result indexing as history. The selected direction is direct positional access with typed faults and attached `else` recovery; postfix `!` propagates returned errors, not these faults. Static validity proofs and slicing-range fault rules need their own precise contracts.

## Keep the base view small

Recommend contiguous views only in the initial core. Reverse/step adapters may use iterators or a later strided-view abstraction rather than silently making copies or changing slice layout. A future static-extent view may preserve compile-time length proofs, but is not an owning `Array<T, N>`.

Do not automatically treat `String` as `SliceView<Byte>` or as grapheme-indexable by this decision (`String.bytes()` explicitly yields `SliceView<Byte>`). Element and string indexing have distinct contracts.

Related: [sequence families](lite://doc/sequence-types), [arrays](lite://doc/arrays), [lists](lite://doc/lists), [caller grants](lite://doc/caller-mutation-grants), [reserved storage](lite://doc/reserved-storage), and [reference comparison](lite://doc/sequence-types-comparison).
