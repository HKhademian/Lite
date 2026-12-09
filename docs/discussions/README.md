# Lite Design Discussions

Status: **active owner design log (2026-12-06)**.

This folder records every Lite language and toolchain design topic discussed with the project owner — including repo ground-truth flaws discovered during audits, alternatives and opinions considered, locked decisions, valid and compile-time-error examples, and pending queued topics.

> **Policy:** Queued topics are tracked here with their initial scope notes only and are **not** expanded until picked by the owner.

## Standing Architectural Invariants

The following cross-cutting invariants were reaffirmed across Topics 001, 002, 003, 006, 007, 010, 011, and 017 and apply everywhere in Lite:

1. **First Rule of Thermo-Lite-Dynamics (Zero Special Support / Zero Hidden Magic):** Every construct in Lite — core types, built-in attributes, `#intrinsic`, Meta structures, `Self`, `alias`, optional-scope `.sym`, and module spreads — must have a defined shape and operate via uniform, general, automatic rules (same visibility, scoping, aliasing, and typechecking everywhere). Even for core types, `#intrinsic` is explicit; any per-use-case or hardcoded compiler special support is a bug to be purged.
2. **Zero Silent Ambiguity (Law 0 — No Priority Rules):** Whenever two interpretations or bindings collide (union arms, context metadata vs. expected-type `.sym`, module spreads vs. spreads or local declarations), the compiler **never** applies a silent precedence rule or picks a meaning "just because it type-checks." Every ambiguity is a hard compile-time error citing `file:line` for every conflicting candidate or enclosing construct.
3. **Pure `alias` Transparency:** An `alias` introduces only a lexical name (with its own scope and `pub`/private visibility) resolving identically to its canonical target — zero new type identity, zero new storage, zero new permissions, undetectable at compile time or runtime.
4. **Zero Special Meaning for `self`:** Lowercase `self` is an ordinary identifier with no implicit or enforced meaning anywhere in Lite. Only `Self` (the contextual target alias) has language-defined meaning.
5. **Explicit `comptime` Context for Metaprogramming:** Compile-time metaprogramming (such as module selection, `comptime if`/`match`/`loop`, `comptime { ... }`, `comptime op()`, and future `comptime fn`/`comptime module`) always requires an explicit active `comptime` context — never silently upgraded in ordinary runtime control flow.

## Topic Index

| ID | Topic | Status | Document |
|---|---|---|---|
| **001** | Optional-Scope Dot Syntax (`[Scope].symbol`) | **Locked & Reported** | [001-optional-scope-dot-syntax.md](./001-optional-scope-dot-syntax.md) |
| **002** | Named & Unnamed `module` Spreads | **Locked & Amended** | [002-module-spreads.md](./002-module-spreads.md) |
| **003** | `Self` Semantics on Plain `interface` Used as `Module<Contract>` | **Locked & Reported** | [003-self-semantics-and-module-contracts.md](./003-self-semantics-and-module-contracts.md) |
| **004** | Standing Formatter & Linter Policy (`lite.lt` / `doctor` / CI) | **Locked & Amended** | [004-formatter-and-linter-policy.md](./004-formatter-and-linter-policy.md) |
| **005** | Declarative `machine { ... }` Sugar (`Plan 7 Stage C6`) | **Paused (Draft v2)** | [005-declarative-machine-sugar.md](./005-declarative-machine-sugar.md) |
| **006** | Attribute Metadata & Declaration Model | **Locked & Reported** | [006-attribute-metadata-and-declarations.md](./006-attribute-metadata-and-declarations.md) |
| **007** | Universal `alias` Transparency Audit | **Locked & Reported** | [007-universal-alias-transparency.md](./007-universal-alias-transparency.md) |
| **008** | Exhaustive `match` | **Paused** | [008-exhaustive-match.md](./008-exhaustive-match.md) |
| **009** | `SoA` Support for Tuples | **Implemented (`26ab83be`)** | [009-soa-support-for-tuples.md](./009-soa-support-for-tuples.md) |
| **010** | File-Level Bare `module` / `module<T, U, V>` | **Locked & Reported** | [010-file-level-parameterized-modules.md](./010-file-level-parameterized-modules.md) |
| **011** | Full Compiler & Stdlib Zero-Special-Cases Audit | **Implemented (`0f5ff79e`)** | [011-zero-special-cases-compiler-audit.md](./011-zero-special-cases-compiler-audit.md) |
| **012** | Generative Module Re-Instantiation (`distinct module`) | **Locked & Reported** | [012-distinct-generative-modules.md](./012-distinct-generative-modules.md) |
| **013** | Attribute Alterations, Decorators & Runtime Effects | **Queued** | [013-attribute-alterations-decorators-and-effects.md](./013-attribute-alterations-decorators-and-effects.md) |
| **014** | Type-Level vs. Instance-Level Interface Contracts | **Implemented (`0f5ff79e`)** | [014-type-vs-instance-interface-contracts.md](./014-type-vs-instance-interface-contracts.md) |
| **015** | Bare `Type` Attributes (Post-Topic-014) | **Implemented (`0f5ff79e`)** | [015-bare-type-attributes-post-014.md](./015-bare-type-attributes-post-014.md) |
| **016** | Export-Only Visibility | **Canceled** | [016-export-only-visibility-and-alias-destructuring.md](./016-export-only-visibility-and-alias-destructuring.md) |
| **017** | `comptime` Expressions Returning Modules (`Plan 6 V2+`) | **Implemented (`e1238468`)** | [017-comptime-if-returning-modules.md](./017-comptime-if-returning-modules.md) |
| **018** | Standard Abstract IO Operations | **Locked & Amended** | [018-standard-abstract-io.md](./018-standard-abstract-io.md) |
| **019** | GitHub Pages Failures, Link Policy & Frequent Publishing | **Implemented (`fc7c93cc`)** | [019-github-pages-failures-and-publishing.md](./019-github-pages-failures-and-publishing.md) |
| **020** | General `alias` Destructuring, Place Aliasing & Unified `as` | **Locked & Amended** | [020-general-alias-destructuring.md](./020-general-alias-destructuring.md) |
| **021** | `comptime fn` & Compile-Time Functor Programming | **Queued** | [021-comptime-fn-and-functor-programming.md](./021-comptime-fn-and-functor-programming.md) |
| **022** | `comptime module` Blocks & Declaration Generation | **Queued** | [022-comptime-module-blocks.md](./022-comptime-module-blocks.md) |
| **023** | `async` / `sync` / `gen` / `flow` Prefix Sugar & Concurrency Worlds | **Locked & Amended** | [023-task-fn-and-gen-fn-prefix-sugar.md](./023-task-fn-and-gen-fn-prefix-sugar.md) |
| **024** | Full Compiler Source Code Smell Audit Wave (`Wave 17`) | **Scheduled (`Wave 17`)** | [024-compiler-source-code-smell-audit.md](./024-compiler-source-code-smell-audit.md) |
| **025** | Docs, Progressive Learning Curve, Examples, Samples & Adoption | **Locked & Reported** | [025-docs-learning-curve-samples-and-adoption.md](./025-docs-learning-curve-samples-and-adoption.md) |
| **026** | Ultra-Compact Optimization Mode (`-O0`..`-Oz`, Codegen Fixes & Polymorphic Erasure) | **Locked & Reported** | [026-size-optimized-polymorphic-erasure.md](./026-size-optimized-polymorphic-erasure.md) |
| **027** | Abstract `Channel` Architecture & Variants (`Sender`/`Receiver`, `Bounded`, `Unbounded`, `Rendezvous`) | **Unified into Topic 029** | [027-abstract-channel-architecture-and-variants.md](./027-abstract-channel-architecture-and-variants.md) |
| **028** | Sealed Enum Classes & Hierarchical ADTs | **Queued** | [028-sealed-enum-classes-and-hierarchical-adts.md](./028-sealed-enum-classes-and-hierarchical-adts.md) |
| **029** | Parallelism, Threads, Multiprocessing, Sync Primitives & Async/Channel Integration | **Locked (Phases 0–3 + Phase Z; Parked)** | [029-parallelism-threads-multiprocessing-sync-and-async-channels.md](./029-parallelism-threads-multiprocessing-sync-and-async-channels.md) |
| **030** | Cross-Platform Host Bridges (Browser JS/WASM, Native, WASI) & Unified Async Abstraction | **Queued** | [030-cross-platform-host-bridges-and-unified-async-abstraction.md](./030-cross-platform-host-bridges-and-unified-async-abstraction.md) |
| **031** | Public Surface Anti-Drift Guardrails & Baseline Type Amnesty | **Queued** | [031-public-surface-anti-drift-and-type-amnesty.md](./031-public-surface-anti-drift-and-type-amnesty.md) |
| **032** | Coordination Operating Model, Optional Team Roles & Automated Telemetry | **Implemented (2026-12-09)** | [032-coordination-operating-model-roles-and-telemetry.md](./032-coordination-operating-model-roles-and-telemetry.md) |
| **033** | `#worker module`: Isolated Module Services & Location-Transparent Boundaries Across All Phases | **Queued** | [033-worker-modules-and-location-transparent-services.md](./033-worker-modules-and-location-transparent-services.md) |
| **034** | Phase 4 GPU Compute (`#kernel` → WGSL / SPIR-V / MSL & `ComputeDevice`) | **Queued** | [034-gpu-compute-kernels-and-dispatch.md](./034-gpu-compute-kernels-and-dispatch.md) |
| **035** | Phase 5 Distributed Computing, Network RPC & Cluster Actors | **Queued** | [035-distributed-computing-rpc-and-cluster-actors.md](./035-distributed-computing-rpc-and-cluster-actors.md) |

## Coordinator Priority Order (Next Up)

1. **013** (Attribute alterations, decorators & runtime effects) — next up.
2. **005** (Declarative `machine` sugar, paused Draft v2), **008** (Exhaustive `match`, paused), **021** (`comptime fn` & functors) → **022** (`comptime module` blocks), **028** (Sealed enum classes & hierarchical ADTs), **030** (Cross-platform host bridges & unified async abstraction), **031** (Public surface anti-drift guardrails & baseline type amnesty), **033** (`#worker module` isolated module services & location-transparent boundaries), **034** (Phase 4 GPU compute `#kernel`), **035** (Phase 5 distributed computing, network RPC & cluster actors). *(**029** + unified **027** locked & parked awaiting Owner dispatch signal.)*
