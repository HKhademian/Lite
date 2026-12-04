# Lite compiler (Phases 1–18, dual-target TS + C11)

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
| 8 | [Zero-Magic Stdlib, Unified Generics, Transitive Interfaces & Declarative `#extern` Plan](lite://repo/docs/plans/zero-magic-stdlib-and-interfaces-plan.md) | `Stages Z0–Z8` (`Z0.1–Z8.3`) | Planned (interleaved in [Waves 1–7](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md)) |
| 9 | [Zero-Exception `lib/internal/`-Only `#intrinsic` Architecture Plan](lite://repo/docs/plans/internal-only-intrinsics-plan.md) | `Stages I0–I7` (`I0.1–I7.3`) | Planned (interleaved in [Waves 1–7](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md)) |
| 8+9 | [Combined Delivery Roadmap: Zero-Magic Stdlib & `lib/internal/`-Only `#intrinsic`s](lite://repo/docs/plans/zero-magic-and-internal-intrinsics-roadmap.md) | `Waves 1–7` (`Z0–Z8` ↔ `I0–I7`) | Active Master Schedule |
| 9 | [Zero-Exception `lib/internal/`-Only `#intrinsic` Architecture Plan](lite://repo/docs/plans/internal-only-intrinsics-plan.md) | `Stages I0–I7` (`I0.1–I7.3`) | Planned |

This directory contains the self-hosted Lite-written compiler (`compiler/src/`) and its TypeScript and native C11 bootstrap hosts. Both the TypeScript (`ts`) and standalone C11 (`c`, compiled with `-std=c11 -Wall -Wextra -Werror`) emitters are first-class, self-hosting targets backed by tracked generated bootstrap sources in [`bootstrap/`](lite://doc/compiler/bootstrap-readme) (`source=9f3dd522`, `ts=c040ebca`, `igniter=079c75ff`, `c=0acd8d04` at Phase 18).

Public `./bin/lite run` compiles to a temporary artifact and executes it through `entry.ts` (or a native binary when `--target c` is selected); `./bin/lite build` builds a native binary or standalone HTML5 app; `./bin/lite-compile-c` emits standalone C11; and `./bin/lite-compile-ts` emits TypeScript. Every language feature, stdlib builtin, verification case, sample, and showcase supports **both `ts` and `c`** and passes both targets in `./bin/lite verify` and `./bin/lite test`.

The handwritten T00 compiler and numbered generated compiler chain are retired (see [bootstrap guide](lite://doc/compiler/bootstrap-readme)). Across **Phases 1–18**, the shipped compiler now supports the full core language and native runtime stack across both TS and C11:

- **Tier-0 values & full numeric ladder:** Inline `[T; N]` (including bit-packed `Bool` and `Int1..4`/`UnsignedInt1..4`), `SignedInt1`..`SignedInt64`/`SignedInt` (`Int1`..`Int64`/`Int`), `UnsignedInt1`..`UnsignedInt64`/`UnsignedInt` (`Nibble`/`Byte`), `Float8`/`Float16`/`Float32`/`Float64`/`Float`, `distinct #host` host-declared built-in types (`lib/type/*`), wrapping arithmetic (`+%`, `-%`, `*%`), bitwise operators, 16-byte immutable SSO/external/jumbo `String`s, compact 16 B `List<T>` and 24 B `Map<K, V>`/`Set<T>`, `TextBuilder`, and deterministic ownership/ARC drop cleanup.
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

## Builtin declaration markers

Place `#host` after a top-level function or type operation's complete
signature. A function with a Lite body follows ordinary checking and
evaluation. The bodyless `#host;` form requires a matching binding in a
verified host module.

For a record, enum, or interface, place the marker after the type parameters
and any enum backing type, before the body. A distinct type places it before
its representation, as in `distinct<T: Type> #host T`. An inline conformance
places it before the block, as in `impl T as I #host { … }`. That marker
belongs to the conformance. Bodyless `distinct #host;` and `impl T as I #host;`
retain their existing binding checks. The marker takes no arguments and can
appear once per declaration.

The compiler records marker status on the original declaration, which
remains the same through a selective rename or re-export. The legacy soft
builtin adapter checks the marker before matching a public declaration's
ABI. Direct numeric methods still use the resolved numeric kind, including
on literals in projects with an empty preload. The
[builtin inventory](lite://repo/docs/reports/compiler/type-owned-declarations-baseline.md) records the
dispatch paths that still need to move to explicit declaration selection.

The [type-library cycle pilot](lite://repo/docs/reports/compiler/type-library-cycle-pilot.md)
records the Scalar dependency cut. The
[associated-type usage audit](lite://repo/docs/reports/compiler/associated-type-usage.md)
compares conformance projections with explicit generic interfaces.

Selective imports introduce local transparent type bindings. An operation
or property attached through one of these bindings is scoped to the
extension's module. The selected `SimdNative` binding currently supplies
its one type parameter before resolving the canonical owner. The host-type
metadata migration will supply the parameter list from the declaration.

## Bootstrap source subset

Follow the [compiler development guidelines](lite://repo/.agents/rules/compiler-development.md)
for all feature support, syntax changes, bug fixes and edge cases: implement in
Lite, add multiple focused and combined-feature cases, and verify generated
targets. New features may be used in compiler source after their contracts and
generated-igniter support have been accepted and checked. Flagged investigations
remain opt-in experiments, separate from accepted support.

