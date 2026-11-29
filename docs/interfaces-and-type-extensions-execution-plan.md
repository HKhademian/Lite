# Interfaces and type extensions execution plan

**Status.** Pending. This is the implementation handoff. The
[language and migration plan](lite://doc/interfaces-and-type-extensions-plan)
owns the design. [Composition and interfaces](lite://doc/composition-and-interfaces)
owns the interface contract, and [Match and exhaustive selection](lite://doc/match#shared-coverage-for-enums-unions-and-interfaces)
owns coverage for enums, unions, and interfaces.

The reviewed checkout was clean at `4a1733a8`. The earlier handoff reports
342 passing verification cases at that revision. Re-run the baseline before
implementation and record the result for the actual checkout and seeds.

## Operating rules

- Use the repository's compiler development, atomic commit, and bootstrap
  rules. Implement language changes in Lite. Keep support, source adoption,
  and retirement in separate commits. Promote a compatible seed before
  compiler or library source starts using syntax the previous seed rejects.
- Cap supported verification and unit-test workers at two. Run heavyweight
  checks serially. Format only touched Lite sources and review the diff.
- Resolve source aliases to canonical identities before host or builtin
  matching. Preserve public alias behavior and distinguish source names
  from internal kind keys and serialized identifiers. A global rename of
  those internal keys is separate work.
- Run focused accepted, rejected, and combined cases on both generated
  targets. Check strict TS and C11. Run ASan/UBSan for ownership and borrow
  transitions. Compare generated source within a fixed target and build
  configuration, and check numeric results against the operation's contract.
- Run promotion only at a verified support, adoption, or retirement
  checkpoint. Rebuild generated artifacts from source, review the promoted
  seeds and corpus manifest, and commit the required artifacts before
  testing release packaging. The release fixture archives committed HEAD.

### Verification commands

Run these from the repository root when relevant to the increment:

```sh
./bin/lite fmt path/to/changed.lt path/to/changed.test.lts
./bin/lite-ignite --jobs 2
./bin/lite test --unit --jobs 2 phase9-interfaces
node compiler/scripts/corpus-parity.ts
./bin/lite docs --check
node --test --test-concurrency=1 site/features.test.ts site/build.test.ts
./bin/lite verify --all --jobs 2
./bin/lite bootstrap verify
```

Use the corresponding unit filter for each phase. Run
`./bin/lite bootstrap promote` at planned promotion checkpoints, and
`./bin/lite test --unit --jobs 2 release.test` against the committed
release candidate. Record what ran and what passed before advancing.

## Phase 0. Pin the baseline and reproductions

Record the source and seed identities. Run the interface, overloading and
indexing, lexical context, `comptime`, and hardening suites. Reproduce the
known risks independently: a same-named inherent method winning a bounded
call, declaration-order-dependent overlapping implementations, divergent
bare union initialization, and compile-time overload, default, mutation,
and numeric checking differences. Pin the desired result or diagnostic
against its owning rule. Resolve the union initialization discrepancy
before using whole-union zeroing in new fixtures.

**Gate.** The starting baseline is reproducible, and every affected
known failure has a focused case and an owner.

## Phase 1. Conformance identity and target-first syntax

Resolve the exact interface instance, target, and selected method before
specialization or dispatch. Reject overlapping conformances in both
declaration orders. Check default method bodies in the interface's
lexical scope and against its declared requirements. Add type-side
requirements with explicit implementing-type selection. Test inline and
bodyless implementations, access and result mismatches, and concrete,
bounded, and borrowed calls selecting the same contract.

Introduce the temporary `impl Target as Interface` bridge alongside
`impl Interface for Target`. Parse both to the same declaration.
Cover public, generic, qualified, inline, and bodyless forms and reject
mixed-spelling duplicates. Preserve current conformance ownership during
the spelling change. Resolve target-only ownership, alias target spelling,
and authority for existing standard conformances in a separate decision.

**Gate.** Both targets and the checker accept target-first declarations.
Tests prove conformance identity independent of spelling and source order.
Promote the bridge seed.

## Phase 2. Owner patterns and scoped extensions

Add generic owner patterns on nominal families and narrowed aliases.
Infer binder kinds and constraints from the resolved owner pattern. Bind
`Self` to the matched owner and let functions introduce independent
parameters on the right. Cover static, instance, and property declarations
and preserve ordinary function generics.

Extend attachment and lookup to normalized union domains and interface
owners. A union extension can generate a body for a member and, where
valid, for the whole union. Validate applicable member cases and emit only
reachable bodies. An interface-owned shared operation uses the interface
contract. Preserve existing lexical extension scope. Diagnose unresolved
overlaps after ordinary overload resolution. Selecting inherent or
subset precedence and a qualification syntax requires a recorded decision
before accepting those collisions.

**Gate.** Alias spellings agree, scope tests survive import-order reversal,
and a 50-member extension called on two members emits just the two
needed concrete bodies. A whole-union call can pass its existing tag and
payload directly to the whole-union body.

## Phase 3. Compile-time properties

Resolve an attached property's owner before evaluating `comptime { ... }`.
Pass the owner's bindings into the evaluator. Give the block no independent
generic header. Fix the baseline evaluator differences that affect the
properties being adopted. Test equivalent alias spellings, typed
materialization, invalid runtime dependencies, and trace invalidation.
Decide how external build inputs affect cache keys before reusing an
effectful evaluation.

**Gate.** Both targets materialize `FVec<3>.DIM = 3` and
`Block<64>.DIM = 64` without emitting runtime property calls.

## Phase 4. Conformance inference and direct interface calls

Infer unbound interface arguments from visible applicable conformances
after ordinary receiver and explicit bindings are established. Apply
expected-type evidence where supported. Test a single solution, an
unsatisfied constraint, and multiple candidates. In particular,
`readMetric(filter)` must infer `V = Int` where the receiver uniquely
satisfies `Metric<Int>`.

Admit bare interface parameters and non-escaping locals with proven
concrete types. Preserve the declared contract through narrowing. Lower
concrete calls directly at `-O0`, including writable grants and lexical
contexts. Use a focused `runStage` fixture here. The maintained sample
migrates after the runtime path can be demonstrated as well.

**Gate.** Source through the interface selects its method even in the
presence of a same-named inherent operation. Emitted calls use normal
concrete storage and carry no interface-only box, tag, or table lookup.

## Phase 5. Finite and open dispatch and matching

Track concrete alternatives across assignments, joins, and permitted
caller-location writes. Use tagged lowering for a proven finite set where
appropriate and borrowed table dispatch for an open boundary. Permit a
direct call after narrowing even if its slot keeps tagged storage.
Retain existing explicit `dyn` behavior during the bridge. Escaping
values, owned open storage, and fixed ABI forms need a lifetime and
representation decision before migration.

Use the shared `match` coverage model. Test closed enum and union
coverage, open interface fallback, language-level narrowing to a closed
set, guarded arms, and one evaluation of the scrutinee. Establish
coverage before lowering. A whole-program optimization may reduce
dispatch while preserving the accepted coverage and match semantics.

**Gate.** One `runStage` declaration handles direct, finite, and open
calls with the same context behavior. Verify replacement, scope exit,
and exceptional cleanup with sanitizers. Compare direct output against
a handwritten concrete call and finite selection against a handwritten
match. Track code size against equivalent handwritten concrete bodies.

## Phase 6. Implementation facts and guarantees

Select the syntax and checking rules before implementation. Start with
typed compile-time facts for a known concrete implementation. Keep
shared owner properties and per-conformance facts distinct. Add validation
during conformance admission with diagnostics on the failing declaration.
Decide whether a runtime-readable fact is an accessor, table data, or
another explicitly requested contract.

**Gate.** For `Block<64>`, two implementations supply distinct valid
alignments. Reject invalid alignments even in unused implementations.
The shared dimension still folds to `64`. Emit runtime metadata only for
uses that require it.

## Phase 7. Adopt in maintained source

Use the [library migration batches](lite://doc/interfaces-and-type-extensions-plan#7-rewrite-maintained-source-to-use-the-new-forms).
Migrate exact integer widths and bounds, `Vec` and `Mat` owner patterns,
and existing indexing conformances first. Preserve values, types, public
lookup paths, mutation permissions, bounds, and shape checks. Keep
`Index` and `IndexMut` as the baseline contracts. Any separate indexed
sequence contract needs additional guarantees such as count or ordered
traversal.

Migrate the plugin pipeline to show a known concrete call and a runtime
choice under one API. Rewrite all live interface-first implementations
and old attached-owner declarations. Move ordinary interface arguments
and locals to bare types where semantics agree. Move equivalent
associated types into interface headers. Record unresolved associated-type,
context, or ABI uses individually. Update compiler, library, tooling,
samples, embedded test source, formatter, editor, and executable docs.

**Gate.** The support seed builds all migrated source, every replacement
has a verified inventory, and the numeric, math, indexing, and pipeline
cases pass on both targets.

## Phase 8. Remove migration bridges

Retire interface-first `impl` and the superseded attached-owner
declaration shape. Test final rejection on both targets and the checker
while ordinary `fn<...>`, aliases, unions, and any other retained forms
still work. Restrict obsolete examples to marked history and rejection
fixtures. Broader `dyn` or associated-type retirement needs a verified
replacement for every remaining distinct contract.

**Gate.** Zero live uses of each retired form, correct diagnostics,
reproduced TS and C11 three-generation seeds, corpus and full verification,
documentation and site checks, and release unit verification from committed
HEAD.

## Follow-on work. Standard contracts and language hooks

The broader library proposals get independent contracts and checkpoints.
They can use the completed interface and extension machinery. If a
follow-on needs a language change, land its implementation and promote
support before the library starts using it.

1. **Module ownership and cleanup.** Audit canonical host matching with
   alias and shadowing tests. If moving `Index`, `IndexMut`, `Range`,
   `Allocator`, or `Logger`, establish the new module identity and
   bootstrap-safe import path before moving callers or removing old
   exports. Test the graph for preload cycles. Remove any compatibility
   exports after the selected module migration has no live consumers.
2. **Equality, ordering, and hashing.** Specify and declare the contracts
   first. Choose floating comparison behavior, including NaN, and require
   equal keys to hash consistently. Test the standalone calls before wiring
   `==`, `=!=`, and ordered operators. Keep native scalar operations and
   their behavior. Only then adopt the contracts in sort, heap, map, set,
   and cache APIs.
3. **Iteration and formatting.** Define iterator receiver ownership,
   mutation and termination, and formatting output and effects. Land and
   test the contracts before wiring `loop xs as x` or proposing interpolation.
   Preserve loop evaluation order, completion behavior, and existing syntax.
   Use `T: Type<Contract>` in generic examples.
4. **Other library contracts.** Specify cloning, defaults, parsing,
   conversion, readers, writers, clocks, randomness, and serialization
   independently. A requirement like `hash<H>` or `encode<E>` needs
   generic interface-method support. Choose a design and prove its
   static and dynamic limits before adopting such a signature.
