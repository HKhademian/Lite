# Lite compiler (v2 self-hosted: C11, Direct `.wasm`, and LiteVM)

> **v2 Compiler Internals:** For the current self-hosted v2 compiler pipeline (`lib/lite/compiler/`), see the [Compiler Internals & Pipeline Overview](lite://doc/compiler/internals) and stage guides: [LiteToken](lite://doc/compiler/internals/lite-token), [LiteAST](lite://doc/compiler/internals/lite-ast), [LiteDecl](lite://doc/compiler/internals/lite-decl), [LiteCheck](lite://doc/compiler/internals/lite-check), [LiteMIR](lite://doc/compiler/internals/lite-mir), and [Backends](lite://doc/compiler/internals/backends).

## Compiler & language execution plans

Completed plans (`wasm-mir-plan`, `lmir-hardening-and-quality-plan`, `freestanding-runtime-plan`, `workspace-and-tooling-plan`, and `type-owned-declarations-plan`) have been consolidated into permanent living guides:

- [LiteMIR, Binary `.lmir` Packages & LiteCode (`LTBC` v1)](lite://doc/litemir-and-litecode)
- [Portable LiteVM & Freestanding Embedding](lite://doc/portable-vm-and-embedding)
- [Site, Academy, Live Playground & Persistent LSP](lite://doc/site-and-playground)
- [Compiler & Runtime Benchmarks](lite://doc/benchmarks)

| Order | Plan | Stage / Step IDs | Status |
|---|---|---|---|
| 5 | [Portable Binary VM, Live Pipeline Inspector, LSP & DX Plan](lite://repo/docs/plans/portable-vm-inspector-and-dx-plan.md) | `Stages V0–V5` (`V0.1–V5.2`) | Completed |
| 6 | [Inline Modules, Parameterized Modules & Block-Scoped Imports Plan](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) | `Stages M0–M5` (`M0.1–M5.2`) | Completed |
| 7 | [State Machines, Stackless Resumables, Streams & Cooperative Concurrency Plan](lite://repo/docs/plans/state-machines-and-resumables-plan.md) | `Stages C0–C7` (`C0.1–C7.3`) | Completed (`C0–C5`; `C6–C7` deferred) |
| 8 | [Zero-Magic Stdlib, Unified Generics, Transitive Interfaces & Declarative `#extern` Plan](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md) | `Stages Z0–Z8` (`Z0.1–Z8.3`) | Completed (via [Waves 1–7](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md)) |
| 9 | [Zero-Exception `lib/internal/`-Only `#intrinsic` Architecture Plan](lite://repo/docs/plans/internal-only-intrinsics-plan.md) | `Stages I0–I7` (`I0.1–I7.3`) | Completed (via [Waves 1–7](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md)) |
| 8+9 | [Combined Delivery Roadmap: Zero-Magic Stdlib & `lib/internal/`-Only `#intrinsic`s](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md) | `Waves 1–7` (`Z0–Z8` ↔ `I0–I7`) | Completed |
| 10 | [Orphan Recovery, Encapsulation, `record #overlap`, Pure-Lite Containers & Language Completion Plan](lite://repo/docs/plans/orphan-recovery-and-language-completion-plan.md) | `Stages O0–O8` (`O0.1–O8.3`) | Completed (`O0–O7` shipped; `O8` closed; `O5`/`O3.5` cutover in `Plan 11`) |
| 11 | [Compiler Correctness, Zero-Dark-Magic Lowering, Typed LMIR Effects & Mega-Function Modularization Plan](lite://repo/docs/plans/compiler-demagic-correctness-and-modularization-plan.md) | `Stages D0–D6` (`D0.1–D6.4`) | Completed (`D0–D6` + `D4.1e` Tier B properties shipped) |
| 12 | [Unified Type & Value Spreads (`...`), Embedded Composition & Language Polish Plan](lite://repo/docs/plans/type-spreads-and-composition-plan.md) | `Stages S0–S5` (`S0.1–S5.3`) | Draft (Queued in Wave 5 after `Plans 11, 14, 15 & 13`) |
| 13 | [Canonical `lib/lite/intrinsic/` Architecture, First-Class `IntrinsicId`, Capability Grants & Zero-Magic Sugar Protocols Plan](lite://repo/docs/plans/canonical-intrinsic-architecture-plan.md) | `Stages K0–K7` (`K0.1–K7.3`) | Completed (`Wave 4`: `K0–K7` shipped; `lib/internal/` retired, `#protected` retired for non-`pub` + `#sealed`, `IntrinsicId`, `fn(comptime x: T)`, `From*Literal`, `default ... as ...`) |
| 14 | [Code Quality Linter, Configurable Formatter, Footer Module Docs & Constant-Global Optimization Plan](lite://repo/docs/plans/code-quality-formatter-footer-docs-and-const-globals-plan.md) | `Stages Q1–Q6` (`Q1.1–Q6.3`) | Completed (`Wave 1B + Wave 2`: `Q1–Q6` shipped) |
| 15 | [Direct `.wasm` Linear-Memory Shadow Stack, `sret` ABI & True Inline Value Layout Plan](lite://repo/docs/plans/wasm-shadow-stack-and-sret-plan.md) | `Stages W0–W7` (`W0.1–W7.4`) | Completed (`Wave 3`: `W0–W7` shipped; `-59.4%` peak Wasm memory, `2.75×` faster `.wasm` self-host) |
| 16 | [Lite Pages CI Hardening, WASM Runtime Diagnostics & README CI Badges Plan](lite://repo/docs/plans/pages-ci-hardening-and-badges-plan.md) | `Stages P1–P3` (`P1.1–P3.2`) | Completed (`Wave 1C`: `P1–P3` shipped) |
| 10–16 | [Combined Execution Roadmap: `Plans 10 (O8)` & `11–16`](lite://repo/docs/plans/plans-10-to-14-execution-roadmap.md) | `Waves 0–5` (`O8`, `D4–D6`, `P1–P3`, `Q1–Q6`, `W0–W7`, `K0–K7`, `S0–S5`) | Active (`Waves 0–4` completed; `Wave 5` ready) |

For explicitly deferred future tracks beyond `Plans 11–14`, see the [Permanent Deferred-Horizons Registry](lite://doc/implementation-status#permanent-deferred-horizons-registry-plan-10-stage-o83).

The self-hosted Lite v2 compiler lives in [`lib/lite/compiler/`](lite://repo/lib/lite/compiler/root.lts) and targets **native C11** (`-std=c11 -Wall -Wextra -Werror`), **Direct `.wasm`** (+ `--emit wat`), and **Portable LiteVM** (`.ltbc` bytecode), backed by tracked bootstrap seeds in [`bootstrap/`](lite://doc/compiler/bootstrap-readme) (`compiler.c` and `compiler.wasm`). The legacy v1 TypeScript target (`emit-ts` / `lite-compile-ts`) has been retired.

Public `./bin/lite run` compiles to native C11 (or runs via `--target lvm`); `./bin/lite build` builds a native binary, WebAssembly module (`--platform wasm|wasi`), or standalone HTML5 app (`--platform web`); and `./bin/lite compile` routes to `lite-compile-c`, `lite-compile-wasm`, or `lite-compile-lvm`.

Across **Phases 1–18** and **Plans 1–11**, the shipped v2 compiler supports the core language and runtime stack across C11, Direct `.wasm`, and LiteVM:

- **Tier-0 values, pure-Lite containers & full numeric ladder:** Inline `[T; N]` (including bit-packed `Bool` and `Int1..4`/`UnsignedInt1..4`), `SignedInt1`..`SignedInt64`/`SignedInt` (`Int1`..`Int64`/`Int`), `UnsignedInt1`..`UnsignedInt64`/`UnsignedInt` (`Nibble`/`Byte`), `Float8`/`Float16`/`Float32`/`Float64`/`Float`, `#intrinsic`-backed primitives strictly inside `lib/lite/intrinsic/` wrapped cleanly in `lib/type/*`, wrapping arithmetic (`+%`, `-%`, `*%`), bitwise operators, 16-byte immutable SSO/external/jumbo `String`s, 100% pure-Lite `record` implementations of `List<T>`, `Slice<T>`, `Map<K, V>`, `Set<T>`, `Rc<T>`, and single-slab `SoA<R>` (over records, tuples, and fixed arrays `[T; N]` via general `FieldOf`/`FieldType`/`fieldOffset`/`MapFields` reflection, with zero baked backend collection runtimes or `SoA` compiler magic), `#inline(.Always)` Tier B `.length`/`.size`/`.isEmpty` computed properties across `String`/`Array`/`Slice`/`List`/`Map`/`Set`/`SoA`, `TextBuilder`, and deterministic ownership/ARC drop cleanup.
- **Borrowed slices & zero-overhead layout:** Non-escaping `Slice<T>` (over lists, byte-aligned & bit-packed arrays, and `String.bytes()`), disjoint `mut s.splitAt(mid)`, `.toList()`, `Option<T>` with niche packing (including float qNaN niches and `@no_niche`), `@packed`/`@align(N)`, `Simd<T, N>`/`SimdNative<T>`, `SoA<R>`, `Rc<T>`, `VmArena`, and `SlotPool`.
- **Interfaces, contexts & overloading:** Nominal `interface`/`impl` blocks, associated types, default method bodies, bounded generics, object-safe `dyn`/`mut dyn` dispatch, lexical `context(...)` with package-isolated `$context.lt`, and static specificity-ranked function/method overloading (`Index`/`Range` slice hooks).
- **Syntax, initialization, unions, fallibles & comptime:** Prefix `mut name: T`/`var mut name: T`, contextual `.static(...)`, `loop mut`, standalone `do { ... }` blocks, `if` pattern bindings, dependent record defaults, definite initialization with immutable `Bool` correlation and 1-byte C11 init/drop guards, normalized `A | B` unions, `T ! E`/`T!` fallibles with `!` and `else(err)`, portable `comptime { ... }` evaluation + Stage-1 `.lt` module evaluation, `{ ... }` structural inferred records, unified `:= alias`, parameter defaults with `?:` omission markers, and callable value variance.

The archived [T00/selected-compiler support inventory](lite://repo/docs/reports/compiler/current-t00-t11-inventory.md) lists
measured missing forms, behavior/diagnostic differences, every maintained example
and sample, and source-file coverage. It includes exact-source boundary probes
and a reproducible audit script; it is an inventory, not a priority list or a new
language decision.

[`compiler-build.lt`](lite://repo/tools/src/internal/compiler-build.lt) checks the one seed's SHA-256 and reads only each manifest's
root source. The generated Lite import visitor discovers and opens dependencies;
its trace supplies source hashes and import edges for cache validation. Changed
graphs are compiled by the selected seed and strictly typechecked before
publication under `dist/compiler-cache/`. Corrupt seeds/caches and rejected
rebuilds fail explicitly; there is no silent fallback. `node
compiler/scripts/build.ts` selects or rebuilds both target compilers and prints
their provenance. The
[text-cache optimization](lite://repo/benchmark/reports/2026-11-02-text-cache.md) records
a 668 ms median self-compilation for its source snapshot on the recorded machine,
excluding strict checking. The self-hosted bootstrap
preserves nested report effects and records the current generated seeds.
Language implementation belongs in `src/` and `lib/core/`, not in the generated
seed or host glue.

The staged path from this prototype to runnable TS/C bootstrap compilers is the
[bootstrap guide](lite://doc/compiler/bootstrap-readme). It is an
implementation plan; it does not change the restricted compiler's current
contract or select new language syntax. For the shipped migration of built-in dot access (`List`, `Array`, `Map`, `Set`, `String`, `Int`) and single-element indexing (`$getIndex`/`$setIndex`) to hard/soft/pure declarations in `lib/core/*.lts`, see
[type-attached operations](lite://doc/type-operations).
For the shipped LiteMIR/LTBC wire formats, freestanding runtime, 3-tier LiteVM embedding, and verified benchmarks, see
[LiteMIR & LiteCode](lite://doc/litemir-and-litecode),
[Portable LiteVM & Freestanding Embedding](lite://doc/portable-vm-and-embedding), and
[Benchmarks](lite://doc/benchmarks).

## `#intrinsic(.X)`, `#sealed`, non-`pub` interface members, and `#extern` boundaries

Compiler-primitive declarations use typed `#intrinsic(.<Variant>)` (or `#intrinsic(IntrinsicId.<Variant>)`, backed by the open string-keyed `distinct IntrinsicId` in [`lib/lite/intrinsic/id.lt`](lite://repo/lib/lite/intrinsic/id.lt) via optional-scope dot syntax) strictly inside [`lib/lite/intrinsic/`](lite://repo/lib/lite/intrinsic) — both legacy `#host` and legacy `#protected` as well as `lib/internal/` have been retired. Visibility and sealing are governed by uniform `pub`/non-`pub` interface members plus `#sealed` interfaces, and manifest access rules (`restrictPaths` and `grants` in [`lib/lite.lt`](lite://repo/lib/lite.lt)) enforce `Capability.IntrinsicDecl`, `Capability.IntrinsicImport`, and `Capability.ExternFfi` symmetrically across stdlib and user packages. Public stdlib types in [`lib/type/`](lite://repo/lib/type) wrap or re-export those primitives cleanly, [`lib/$preload.lt`](lite://repo/lib/$preload.lt) binds all default literals and type sugars via `pub default Concrete as Interface;`, and host/runtime bindings in [`lib/core/`](lite://repo/lib/core), [`lib/ds/`](lite://repo/lib/ds), and [`lib/gfx/`](lite://repo/lib/gfx) use declarative `#extern("lite_host", "...")`.

For the shipped compiler internals, LiteMIR/LTBC wire formats, freestanding runtime, 3-tier LiteVM embedding, and verified benchmarks, see
[LiteMIR & LiteCode](lite://doc/litemir-and-litecode),
[Portable LiteVM & Freestanding Embedding](lite://doc/portable-vm-and-embedding), and
[Benchmarks](lite://doc/benchmarks).

## Bootstrap source subset

Follow the [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md)
for all feature support, syntax changes, bug fixes and edge cases: implement in
Lite, add multiple focused and combined-feature cases, and verify generated
targets. New features may be used in compiler source after their contracts and
generated-igniter support have been accepted and checked. Flagged investigations
remain opt-in experiments, separate from accepted support.

