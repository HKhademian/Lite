# Drill: Disjoint Mutable `[mut T]` (`SliceMut<T>`) via `splitAtMut(mid)`

Read `n`, `n` integers into `mut xs: List<Int>`, then read `leftDelta` and `rightDelta`.

Borrow a mutable slice `mut view := mut xs[0..n];` (`[mut Int]` / `SliceMut<Int>`) inside a `do { ... }` block, split it at `mid := n :/ 2;` via `(mut left, mut right) := mut view.splitAtMut(mid);`, and add `leftDelta` to every element in `left` and `rightDelta` to every element in `right` using `loop mut`.
