# Drill: Nominal `interface`, `impl` Defaults & Bare Interface Dispatch

Implement `Show` for `MetricBox { tag: String; val: Int; }` (`impl MetricBox as Show`) so `renderDyn(box: Show)` works cleanly and uses `Show`'s default `banner` method (`"[" + self.label() + "]"`).
