# Compiler status and remaining backlog

The self-hosted Lite v2 compiler (`lib/lite/compiler/`) reaches a 3-generation self-hosting fixed point on **native C11** and **Direct `.wasm`**, with **LiteVM** (`.ltbc`) parity across the core language, inline/parameterized modules (`Plan 6`), stackless resumables & cooperative concurrency (`Plan 7 Stages C0–C5`), and zero-magic `lib/internal/`-only intrinsics (`Plans 8–9`). See [implementation status](lite://doc/implementation-status), [Plan 10](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md), and [memory and performance](lite://doc/memory-and-performance).

## Open tracked items

- **Active recovery work (`Plan 10 Stages O2–O7`):** Default-private record fields (`Stage O2`), complete computed `property` & zero-overhead inliner (`Stage O3`), `record #overlap` & LiteVM linear memory (`Stage O4`), dual-mode hosted/freestanding runtime & pure-Lite containers (`Stage O5`), REPL / `eval` / debugger (`Stage O6`), and public WASM ABI / WASI / incremental disk cache / Plan 7 gaps (`Stage O7`). (`Stage O0` and `Stage O1` — type-owned declarations, multi-segment owners, `T.Item` associated-type projections, general non-type `alias`, borrowed `Slice<T>` escape enforcement, canonical union ABI, flow-narrowed residual sub-union `match`, and union field reads/writes — are shipped across C11, Direct `.wasm`, and LiteVM.)
- **Deferred language & tooling backlog (`Plan 10 Stage O8.3`):**
  - Transitive `context(...)` overrides across third-party wrappers ([deferred contexts](lite://doc/deferred-contexts)).
  - Flat panic capture `({ ... })?` (`LP-0009`, `docs/fallible-types-and-error-composition.md`), while ordinary `T ! E` / `T!` / `!` / `else(err)` is shipped.
  - Bare interface parameters/locals, interface-level operations, adaptive dispatch, closed-union owner extensions, per-`impl` compile-time facts, and explicit imported extensions (`using`).
  - General record field-by-field/spread partial initialization (`docs/record-initialization.md`).
  - Supplementary-character diagnostic column alignment (code-point vs. UTF-16 offset edge case) and optional pure-Lite fixed-point decimal numerics.
