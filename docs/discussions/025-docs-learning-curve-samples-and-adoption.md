# Topic 025 — Docs, Progressive Learning Curve, Examples, Samples & Compiler/Stdlib Adoption

Status: **Locked & Reported to Coordinator (2026-12-07)**.

## Origin & Motivation

Owner audit noticed that the rapid wave of new Lite language features shipped over the last 3 days (and queued through Wave 16) — including optional-scope `.sym` (`001`), named/unnamed `module` spreads & `via` delegation (`002` / Plan 12), universal `Self` & `Module<Contract>` (`003`), generative `distinct M` (`012`), file-level `module<...>;` (`010`), `comptime` module expressions & `--exhaustive-comptime` (`017`), `SoA` over tuples (`009`), universal `alias` transparency (`007`), typed `#expr` attributes & bare `#Packed` marker attributes (`006`/`014`/`015`), pure `Type<T>.*` reflection & `EnumValue<E>` (`014`), Plan 7 stackless resumables + `async`/`sync`/`gen`/`flow` uniform prefix sugar (`023`), and Standard Abstract IO (`018`) — currently have near-zero progressive learning docs, micro-examples, real program samples, stdlib adoption, and compiler dogfooding.

## Locked Scope (5 Mandatory Adoption Pillars + Standing Wave Gate)

Fold all 5 pillars into the **Post-Wave-17 Adoption & Plan 17 Wave** (immediately after Wave 17 / [Topic 024](./024-compiler-source-code-smell-audit.md) lands, coordinated with Plan 17's documentation overhaul):

1. **Progressive Learning Curve (`docs/start-here.md`, `docs/tour.md`, `docs/` guides, site Learn tracks):**
   - Replace dense compiler-spec-only explanations with small-step progressive lessons introducing each recent feature gradually from simplest intuition to full power.
2. **Small-Step Micro-Examples (`language/examples/`):**
   - Add focused, 10–30 line runnable single-concept `.lts` examples for every recent feature (`[Scope].sym`, `module` spreads, `distinct M`, file-level `module<...>`, `comptime if` modules, `SoA` tuples, typed `#attrs` & `Type<Foo>.#A`, `Type<T>.*` & `EnumValue<E>`, `async`/`sync`/`gen`/`flow`, `FileSystem` + `context` IO), verified under C11, Direct `.wasm`, and LiteVM.
3. **Real Programs & Playground Samples (`samples/programs/`, `samples/games/`, `samples/3d/`, `site/play-samples.ts`):**
   - Author and upgrade idiomatic end-to-end sample programs and interactive Playground demos showcasing modern Lite in action across all 3 targets.
4. **Stdlib Adoption (`lib/`):**
   - Upgrade older stdlib modules across `lib/` to idiomatic modern Lite (`Type<T>.*`, `async fn`, `FileSystem`, `T!`, `module;` spreads, typed `#attrs`, etc.).
5. **Compiler Dogfooding (`lib/lite/compiler/**`):**
   - Adopt Lite's own modern features inside the self-hosted compiler itself wherever they genuinely cut boilerplate, improve clarity, and battle-test the language under 3-gen bootstrap (coordinated cleanly with Wave 17 / [Topic 024](./024-compiler-source-code-smell-audit.md)'s hygiene & net-shrinkage goals!).
6. **Standing Wave Gate Going Forward:**
   - Every future feature wave must ship at least one small-step runnable example in `language/examples/` and an updated progressive doc/tour entry before closing (so documentation and adoption never fall behind again).
