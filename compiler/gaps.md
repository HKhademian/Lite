# Compiler status and remaining post-Phase-18 backlog

As of **Phase 18**, the Lite compiler reaches a three-generation self-hosting fixed point on **both TS and native C11** and ships Phases 1–18 across both targets (numeric ladder, ARC/VmArena/`SlotPool`/`Rc<T>`, `Slice<T>` & `splitAt` & bit-packed slices, `Option<T>` with niche & float-qNaN packing, `Simd<T, N>`/`SoA<R>`, `interface`/`impl`/assoc types/defaults/`dyn`, lexical `context(...)`/`$context.lt` + FFI default shims, overloading & `Index`/`Range`, prefix `mut`, `loop mut`, `.static()`, `do { ... }`, `if` pattern bindings, dependent record defaults, definite init + C11 init guards, runtime `A | B` unions & `T!`/`!`/`else(err)`, portable `comptime { ... }` + Stage-1 `.lt` evaluation, `{ ... }` structural records, unified `alias`, parameter defaults & `?:`, and callable variance). See [implementation status](lite://doc/implementation-status) and [memory and performance](lite://doc/memory-and-performance).

## Open post-Phase-18 items

- **Transitive context overrides across third-party wrappers:** signatures omitting an ambient `context` currently preserve C/FFI default shims, while propagating nested `context(...)` overrides across third-party wrappers that hide the context remains deferred ([deferred contexts](lite://doc/deferred-contexts)).
- **Flat panic capture (`({ ... })?`):** `LP-0009` flat panic capture alongside returned errors remains open (`docs/fallible-types-and-error-composition.md`), while ordinary `T ! E` / `T!` / `!` / `else(err)` shipped in Phase 15.
- **C11 `match` on flow-narrowed union bindings:** passing a union variable narrowed by an earlier guard (for example, `v: Int | String | Bool` after `if v: Int { return ... }`) directly into `match v { ... }` hits a C11 codegen missing-typedef error (`lt_s_*`) for the residual sub-union. Workaround: `match` the full un-narrowed union directly (or use chained `if v: Member` guards), which compiles cleanly on both TS and C11.
- **Standalone CLI / C11 refinements:** optional `core/set` C11 parity if needed beyond `Map`/`List`/slice collections, fixed-point decimal numerics, and supplementary-character diagnostic column alignment (code-point vs UTF-16 offset edge case).
- **Language-level design items:** general record field-by-field/spread partial initialization (`docs/record-initialization.md`).

