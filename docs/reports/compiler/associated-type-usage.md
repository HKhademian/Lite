# Associated-type usage audit

The inventory found three programs declaring associated types in the
maintained examples, showcases, and language verifications. A scan of
`lib/`, `tools/`, `site/`, and `samples/` found the compiler implementation
and no library or tooling client using an associated-type declaration.
The arena library already has a typed generic wrapper in
[`lib/ds/arena.lt`](lite://repo/lib/ds/arena.lt). The planned `Arena<T>`
design can use a generic parameter directly.

## Executed comparisons

Temporary copies of the following programs used interface type parameters.
Generated TS and C11 produced the expected output for each program.

- [Tick example](lite://repo/language/examples/types/interfaces/interfaces-and-dyn.lts).
  `Tick<Item>` preserves the method signatures and lets
  `readCurrent<Item, T>` infer `Item` from the `T: Type<Tick<Item>>` bound.
  The inferred call and the explicit specialization both print
  `35 [rpm=35] <idle>`.
- [Metric showcase](lite://repo/language/showcases/types/interfaces/interfaces-contexts-and-overloads.lts).
  `Metric<Sample>` allows the same inference at `readMetric(s)`. Explicit
  specialization prints the same three context and overload results.
- [Label verification](lite://repo/language/verifications/features/types/interfaces/nominal-and-dyn.lts).
  `Label<Int>` preserves the local method and default body behavior.
  Both targets print `7 ok B:7`.
- [Phase 18 Source and Tagged tests](lite://repo/lib/tests/compiler/codegen/phase18-hardening.test.lts).
  `Source<Item, Out>` with the existing `Show` bound preserves concrete
  and generic calls. The tested conformances supply the same type for
  both arguments and the bounded caller infers that type. The concrete
  `PairSrc.Item` annotation becomes `Word`. The cross-module case uses
  `Tagged<Int>` and an inferred bound, and prints
  `T7|T18|T7:7|T18:18`.

## Compatibility costs

Associated defaults let `Tagged` omit a type argument and let `Source`
default `Out` to `Self.Item`. The transparent generic migrations repeat
those types in conformances. The current compiler rejects a generic
default such as `interface<Val: Type = Int>`.

Concrete projections let callers name a type through the implementing
type alone. An explicit generic migration may need an extra import,
an exported alias, or a type annotation supplied from the caller's
constraint. The Type.Member work can preserve existing conformance
projections while introducing owner-declared companion types as a
separate source of members.

The hardening suite also covers missing bindings, violated associated
bounds, and competing bounds exposing the same member. Explicit parameters
express these cases through type arguments, type-parameter constraints,
and distinct bindings. They change the existing spelling and diagnostic
boundary.

## Finalized v2 Compiler Resolution (Stage O1.2)

The v2 self-hosted compiler preserves full associated-type conformance
projections alongside type-owned companion declarations:

- `check.lt` resolves `Self.Assoc`, concrete projections (`PairSrc.Item`),
  default associated types (`Out: Type = Self.Item`, `Val: Type = Int`), and
  generic-bound projections (`T.Item`), while enforcing the full diagnostic
  contract (runtime-dispatch rejection for interfaces with associated types,
  missing required associated types, violated bounds, unknown `Self.Assoc`,
  ambiguous multi-bound `T.Assoc`, and ambiguity between attached type members
  and `impl` associated types).
- `lower-types.lt` and `lower.lt` bind concrete and default associated types
  per `impl` (including generic `impl<T> BoxSrc<T> as Source`) and emit
  `dyn` trampolines for both `impl`-body methods and `Type.method` attachments.
- Verified across C11, Direct `.wasm`, and LiteVM in
  [`associated-types.test.lts`](lite://repo/lib/tests/compiler/codegen/associated-types.test.lts).
