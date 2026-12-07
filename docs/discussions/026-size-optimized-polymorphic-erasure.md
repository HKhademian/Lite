# Topic 026 — Ultra-Compact Optimization Mode (`-Oz` / Polymorphic `dyn`-Boxed Generic Erasure)

Status: **Queued (not yet opened — awaiting owner pick in Discussion)**.

## Initial Queue Scope
- Explore an ultra-compact output optimization mode / target profile (e.g., `-Oz` / super-compressed size mode) that compiles generic functions and containers via **shared type-erased / `dyn`-boxed / layout-descriptor bodies** instead of full per-type monomorphized re-implementations.
- Key angles to design when opened:
  - Optimization flag / CLI & `lite.lt` surface (e.g., `-O0`/`-O1`/`-O2`/`-Os`/`-Oz` or size-first profile, per-target defaults for browser/playground `.wasm` vs. native C11).
  - Exact erasure/boxing strategy: dictionary/witness-table passing (`size`, `align`, `copy`, `drop`, interface vtables) vs. `dyn`-boxed generic bodies vs. hybrid polymorphization (sharing identical pointer/word-shaped instantiations while keeping `#inline(.Always)` / `comptime`-parameterized / `Simd` / `SoA` specialized).
  - Interaction with `Type<T>`, `FieldOf<R>`, `#inline(.Always)`, `List<T>` / `Map<K, V>` / `Set<T>` monomorphization footprint (measured `+515 KB` jump at `Migration Seed #4` in [Topic 024](./024-compiler-source-code-smell-audit.md)), and zero semantic divergence between monomorphized and size-compressed builds.
- Awaiting owner pick in Discussion to open and design.
