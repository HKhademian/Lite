# Evaluation order

Status: **top-to-bottom executable blocks selected 2026-10-28; left-to-right operator operands and function arguments established; deferred-body initialization checks, ownership, and cleanup details open**.

The FVP checks named user-function calls against this order: select callee once,
evaluate supplied expressions in written order including superseded inputs,
then invoke with surviving slot values. See
[INV-031 evidence](lite://repo/research/investigations/INV-031-fvp-named-calls.md). Defaults and
spread remain outside the implemented subset.

## Purpose

Make expressions with calls and other observable effects predictable independently of whitespace, while keeping operator grouping separate from evaluation order.

## Executable block items

Selected direction **2026-11-15**: the file top level is an invisible-brace code
block with **no parent block**, whereas every inner block requires `{ ... }`
braces and has a parent block. Lexical scope, symbol visibility, and access
rules are uniform between the root file block and inner braced blocks; the file
block's sole extra capability is `pub`, which exposes chosen declarations across
the file boundary (`fn`, `type`, `var`, `mut`, immutable values) because inner
braced blocks cannot be imported. Precise `pub` and export rules remain to be
specified. This direction is not a claim of full compiler support.

The previously selected [script/module restrictions](lite://doc/modules-and-packages#distinct-script-and-module-files)
still distinguish top-level evaluation: a `.lt` module shares the root-block
structure without top-level runtime evaluation (admitting compile-time-known
initial definitions such as `x := 1`), while ordinary top-level runtime
statements and assignments remain `.lts` script-only (merging the two source
kinds remains open for later discussion).

Selected 2026-10-28, clarified **2026-11-15**: symbols `A` and `B` declared in
the same block `X` (root or inner) have **parallel compile-time visibility** —
like fixed electrical circuit wiring, declaration order does not affect
visibility between siblings or from inner blocks through lexical parents. By
contrast, runtime values propagate in top-to-bottom execution order along the
**execution trace** (like live values on those wires). Any deferred or post-init
read, write, type reference, or call between symbols in a block follows the same
uniform rule, except where the execution trace reaches an uninitialized symbol
(such as reserved `x: Int = ?;` or reading a later runtime binding before its
initializer executes).

**Same-block redeclaration postponed (2026-11-15):** same-block shadowing
through redeclarations is postponed completely: for now, two declarations of the
same symbol name inside one block — even of different kinds (`value`, `var`,
`fn`, `type`, `import`) — are not allowed in either the root file block or inner
braced blocks. Flow-sensitive type narrowing (without redeclaration) and
shadowing an outer parent block's symbol from a nested `{ ... }` block remain
separate. Whether same-block redeclarations will be admitted uniformly later
remains deferred; historical sequential same-block shadow notes describe the
postponed model and current generated-compiler transition behavior.

```text
/* Design cases, not compiler-pass claims. */
first := later; /* later is wired in scope, but this read is too early along the execution trace: reject */
later := 5;
```

Here `later` is a known symbol at compile time, not a known initialized value
when `first` executes. Parallel symbol wiring never reorders serial execution or
hoists runtime initializers.

A function literal's body is deferred: creating the callable does not execute
that body. The [deferred-body lookup direction](lite://doc/functions#deferred-body-lookup)
permits references (reads, writes, types, calls) to any sibling or outer block
symbols without moving their initialization or making the callable itself
available early. Name visibility does not make an uninitialized value readable.
The [initial static enforcement](lite://doc/functions#initial-static-enforcement) rejects
evident early reads along the execution trace and conservatively rejects
unproved calls in the initial subset. With same-block redeclaration postponed, a
name refers unambiguously to its single symbol in that block or the nearest
enclosing parent block; a [direct recursive self-reference](lite://doc/functions#direct-self-reference-without-an-earlier-target)
resolves the function's own binding without making its value readable before
initialization. Multi-level collisions, mutual recursion, capture mechanics, and
precise proof rules remain open. The preferred [long-term direction](lite://doc/functions#initial-static-enforcement)
also requires proof for indirect calls; a runtime-check fallback remains an
unselected alternative.

## Operator operands

Evaluate the left operand expression before the right operand expression. Apply this rule recursively to the grouped expression. Operator precedence determines grouping; it does not mean evaluating every higher-precedence expression before the left operand.

Under the selected [basic arithmetic grouping](lite://doc/operators#basic-arithmetic-grouping-selected):

```text
left() + middle() * right()
```

with grouping `left() + (middle() * right())`, evaluation is:

1. Evaluate `left()`.
2. Evaluate `middle()`.
3. Evaluate `right()`.
4. Compute the multiplication.
5. Compute the addition.

Multiplication binds more tightly than addition, but left() still runs first. The basic arithmetic ladder and binary left association are selected; power spelling and explicit unary-minus grouping are selected separately, while remaining power contracts and the complete expression grammar stay open.

Each executed operand occurrence is evaluated once. `read() + read()` contains two separate calls and executes both; evaluation order does not imply memoization.

The selected [identity leading plus](lite://doc/leading-separators#additive-chains-with-leading-plus) adds no evaluation or arithmetic operation. + first() + second() evaluates the same real occurrences and performs the same binary addition as first() + second(); + first() alone evaluates that call once and preserves its admitted value/type. Do not insert/evaluate a zero seed or invoke an extra overload. Leading minus retains negation, while leading * and / gain no redundant-prefix rule. Existing grouping, effects, and failures remain unchanged.

## Function calls

Evaluate the callee expression first, then supplied argument expressions from left to right in source order, then invoke the selected callable.

```text
choose_handler()(first(), second());
```

`choose_handler()` runs first, followed by `first()`, then `second()`, then the selected handler is called with the evaluated arguments. The callee expression is not reevaluated after evaluating arguments.

For a method-call expression, evaluate the receiver as part of evaluating the callee before the other supplied arguments. The complete method/dispatch notation remains open; this order does not choose static or dynamic dispatch.

An [explicit `.fn(...)` self call](lite://doc/functions#explicit-current-function-self-calls)
selects the implementation currently executing rather than reading its original
named binding. Prepare its arguments under the ordinary call rules. A permitted
replacement of that named binding does not replace the current implementation
target of `.fn(...)`; ordinary named calls retain their selected live-read behavior.

An [admitted live surrounding read](lite://doc/functions#live-reads-of-admitted-surrounding-bindings)
observes its binding's current value when that read executes. Once a call has
evaluated its callee, permitted argument-side replacement of the source binding
does not replace the already selected callable for that invocation. Nested
calls evaluate their own callee occurrences in the ordinary order.

For [intrinsic pack application](lite://doc/callable-input-packs#application-with-an-existing-pack), evaluate the invokable first, then the supplied pack expression once, then route its components and invoke. Bare `.call` supplies Unit; `f(...)` is invocation sugar with the same effects/order contract. Parentheses and spaces after `.call` do not introduce another argument evaluation or turn it into ordinary method-value lookup. Tuple spread, replaced contributions, unused inputs, and zero callables retain their ordinary observable effects and required cleanup.

Argument order and the value/access contract are separate. Ordinary value arguments copy their evaluated values without implicit references, while explicit var/mut grants follow their selected access rules. Type-specific copy eligibility, future explicit modes, and the full activation/lifetime model remain deferred. For ordinary inputs, the public contract must permit omission and the selected implementation must provide valid omission handling (a declared default for an ordinary user implementation, or the zero implementation's no-execution rule); without it, the call is rejected regardless of parameter type. Declared-default evaluation timing is selected below; ordinary default-type inference is selected separately; complete default syntax, general lexical lookup, and remaining callable compatibility beyond selected destination label adaptation remain separate. Core named-call routing and validation are selected; see [omitted value arguments](lite://doc/functions#omitted-value-arguments).

Zero-initialized callables preserve the same callee/supplied-expression order but run no default expressions; [zero-callable omission](lite://doc/callable-default-contracts#zero-callable-omission-selected) supplies valid handling without an actual default definition. Their zero-result behavior does not skip argument evaluation or required argument cleanup. If an argument expression exits before invocation, the zero callable is not invoked. See [zero-initialized functions](lite://doc/zero-initialization#zero-initialized-functions).

## Default argument evaluation selected

Selected on **2026-10-25** for ordinary user implementations: for an admitted call, evaluate the callee once, evaluate supplied argument expressions once in written source order, finish their routing/replacement, and then evaluate applicable defaults only for still-unfilled declared inputs. Evaluate those missing defaults once per reached call in declared slot order. Invoke only after successful input preparation. Defaults do not prefill slots and their expressions do not run merely when the function is defined.

The user's header sketch makes the order visible:

```text
op := fn (
    b = default_b(),
    c = default_c(),
    a = default_a(),
    d = default_d(),
) { ... }

_ := op(
    d = new_d(),
    c = new_c(),
);
```

Assume compatible ordinary input types/defaults and unambiguous helper names are already established. The declared slot order is b, c, a, d. The supplied expressions run as new_d(), then new_c(). Only b and a remain unfilled, so default_b() runs before default_a(). Neither default_c() nor default_d() runs. This is declaration/storage order, not alphabetical label order or a reordering of supplied expressions into signature order.

A conceptual prepared-input trace is:

```text
tmp_op := op; /* evaluate the callee first, once */
tmp_d := new_d();
tmp_c := new_c();
tmp_b := default_b();
tmp_a := default_a();
tmp_resp := tmp_op(tmp_b, tmp_c, tmp_a, tmp_d);
_ := tmp_resp;
```

The final call supplies all four inputs in b, c, a, d positional order. These temporary names describe evaluation and the prepared values; they prescribe neither physical temporary allocation nor extra observable copy operations. Ordinary values follow the general copy semantics, and any source transformation must preserve valid copy-contract effects and evaluation order.

A supplied slot skips its default even when the supplied value is zero or Unit, provided it is compatible. Permitted spread/named replacement still evaluates all reached supplied expressions under the existing routing rules; a slot with a final supplied contribution is not defaulted. For op() with all four defaults applicable, evaluate b, c, a, d defaults in that order on each call. An unfilled input without an applicable declared default remains a compile-time error, with no automatic zero or runtime arity fallback.

If supplied-argument or default evaluation exits before input preparation completes, do not evaluate subsequent defaults or invoke the callee. Keep the ordinary effects, failure/exit channels, and cleanup of what was reached; no rollback, implicit unwrap, or new handler/propagation target is selected. The selected zero implementation is different: no body/default expressions run, no actual default definition is needed for publicly omittable ordinary inputs, and the result is zero(R). This supersedes the earlier requirement to execute defaults before zero invocation. An omitted TP input can be treated conceptually as zero(TP) without constructing it; internal representation remains deferred. See [zero-callable omission](lite://doc/callable-default-contracts#zero-callable-omission-selected). Intrinsic application with an existing supplied tuple uses the same rule after evaluating/routing that pack once.

Current-readable entry types, accepted writes, initialization, explicit mut/var permissions, and selected-location validity must hold after all reached supplied arguments and applicable default effects. Copied ordinary inputs are not reevaluated or turned into live aliases. Earlier location selection does not freeze a payload or activate the pending callee; necessary entry facts must include default effects, without adding a general alias/effect solver or authorizing defaults to bypass a required caller grant.

This selects timing and default-to-slot association for established applicable defaults. Simple ordinary name = default_expr and name: Type = default_expr receivers now have selected [parameter-default inference](lite://doc/parameter-default-inference); ordinary [earlier-parameter defaults](lite://doc/parameter-default-inference#defaults-may-read-earlier-parameters) now permit reads of final prepared earlier ordinary inputs and reject self/later references even when supplied by a call. Complete default-header grammar, general lexical lookup/captures, access-aware dependencies, and complete public omission-marker grammar/general callable integration remain separate. The public n?/?: omission marker carries no expression and adds no preparation effects; see [public omission marker](lite://doc/callable-default-contracts#public-omission-marker). Under [public omission contracts and implementation defaults](lite://doc/callable-default-contracts), defaults belong to the implementation selected by the initial callee evaluation, while the public contract controls omission. Default ownership does not move evaluation into the body or reselect the callee during preparation. Runtime-dependent spread/default shape proofs, variadic-tail defaults, and permission-bearing default forms are not newly selected. Reference syntax, memory safety, ownership/lifetimes, alias enforcement, and resources remain deferred.

## Omission through a narrowed callable view

Selected 2026-10-25: a compatible narrower ordinary input view preserves an omitted slot for the selected implementation's own handler. The signature cannot provide or alter the default, and the adapter cannot replace absence with zero of the narrower public input type. Supplied expressions retain written order; ordinary implementation defaults run only when missing and in implementation slot order, before the body. Zero implementations retain no body/default execution. Internal missing-input representation remains deferred. See [implementation-owned default promises](lite://doc/callable-value-variance#omission-remains-an-implementation-promise).

## Earlier var arguments and later effects

Selected on **2026-10-24**: an earlier var argument's required readable type must hold at callee entry, after all reached supplied arguments and applicable default expressions have been evaluated. Selecting the location while its value fits is insufficient. For String | Int storage currently reading String, use_text(var x, ({ x = 42; 0 })) is rejected when use_text requires var String and Int: the later argument would leave Int before invocation. The assignment fits storage but invalidates the call's input proof. Preserve evaluation order and single location selection; no snapshot, reordering, or reevaluation repairs the call. This is a static entry obligation, not runtime rechecking or a complete borrow-activation/alias policy; see [entry facts](lite://doc/call-replacement-flow#entry-facts-after-argument-evaluation-selected).

The selected [single source write-grant rule](lite://doc/call-replacement-flow#single-source-write-grant-selected) also rejects f(var x, var x): one underlying local cannot supply two active replacement grants in the same call. This is independent of the entry-type check and preserves single-location semantics without choosing activation timing, copy-back, or runtime alias checks. Broader overlap and alias detection remain open.

For an initialized local and computed scalar argument, selecting an earlier var location permits later ordinary reads before invocation. In add(var count, count + 1) with count initially 10 and add taking var Int plus Int and adding the latter into the former, select count once, compute 11, then invoke and write 21. This grants no second writable alias and does not relax entry-type or definite-initialization checks. Retained read aliases and general activation policy remain open. See [later argument reads](lite://doc/call-replacement-flow#later-argument-reads-of-a-selected-local-allowed).

A later argument may also directly write the selected initialized local under the caller's existing grant before invocation. In add(var count, ({ count = 20; count + 1 })) with count initially 10, prepare the second input as 21 while count becomes 20, then hand the grant to add, which writes 41. The caller and callee are successive holders; selecting an argument does not create overlapping active grants. Keep the parenthesized block argument, valid writes/location, final entry compatibility, and duplicate-grant rejection. Broader aliases remain open; see [later argument writes](lite://doc/call-replacement-flow#later-argument-writes-to-a-selected-local-allowed).

A later argument may synchronously grant that same simple local to prepare(var count), regain the grant when prepare ends, then hand it to add at outer invocation. For the established scalar example, add(var count, prepare(var count)) corresponds to tmp := prepare(var count); add(var count, tmp);. The grouped direct-write argument similarly corresponds to a standalone tmp := { count = 20; count + 1 } followed by add(var count, tmp). Each preparation runs once, producing 21 while count becomes 20, and add writes 41. These equivalences assume stable callable names and the simple location; they do not authorize hoisting a later argument ahead of effectful callee/earlier-argument evaluations or changing scope/lifetimes. See [nested preparation and temporary forms](lite://doc/call-replacement-flow#nested-granting-calls-during-argument-preparation-allowed).

A later argument may establish a missing entry read proof for an already initialized simple local: with value declared String | Int and initially reading Int, use_text(var value, ({ value = "ready"; 0 })) is valid for var String plus Int inputs. The caller writes String before invocation; the callee then receives read/write String authority. The user's fresh tmp := { value = "ready"; 0 } form followed by use_text(var value, tmp) has the same effects for this stable callable/simple location. The current read becomes String while declared caller writes remain String | Int. Preserve evaluation order rather than treating this as a general hoisting rewrite; see [established entry compatibility](lite://doc/call-replacement-flow#entry-compatibility-established-during-preparation-selected).

Selecting a simple var local's location for an earlier argument need not read an initialized payload. A later argument may perform its first whole-value initialization before invocation: after var value: Int = ?, use_int(var value, ({ value = 42; 0 })) is valid for var Int / Int inputs. The equivalent scalar temporary initializes value before the call. Require definite initialization on every reaching invocation path; before that write, ordinary reads remain invalid. No uninitialized input reaches the callee. Preserve ordinary source order, permissions, failures/exits, and required cleanup; see [initialization during preparation](lite://doc/call-replacement-flow#initialization-during-argument-preparation-selected).

For the selected guarded runtime-index case, bind each index result once and test the stable Int locals with i =!= j before reaching swap(var values[i], var values[j]) in that successful branch. The call still evaluates its callee first and selects element locations left to right once each, with ordinary bounds checks/faults. Distinctness does not establish bounds, and failed argument selection prevents invocation. Require the fact and containing storage to stay valid; see [guarded runtime-index grants](lite://doc/call-replacement-flow#guarded-runtime-index-grants-selected).

An ordinary Int argument supplies the value obtained when that argument is evaluated. In read_original(var count, count) with count initially 10, select the location, read 10 for the ordinary input, then invoke. If the callee writes 20 through its var input and returns the ordinary input, the result is still 10. The user's tmp := count form captures the same value for this stable callable/simple local. Preserve the evaluated value across source writes without selecting a physical copy/borrow implementation or a general hoisting rewrite; see [ordinary Int evaluated values](lite://doc/parameter-values-and-slots#ordinary-int-evaluated-values-selected).

For a copyable record with inline Int fields, the ordinary input likewise preserves the record value obtained at its evaluation point. In read_original(var counter, counter), select the source location and evaluate the ordinary record with value 10 before invocation. Replacing the source with a record containing 20 leaves the ordinary input's field at 10. The equivalent tmp := counter form preserves that evaluated value for this stable callable/simple location. This selects value semantics rather than a mandatory physical copy, and leaves reference-bearing/resource transport open; see [ordinary record values](lite://doc/parameter-values-and-slots#copyable-records-with-inline-int-fields-selected).

For an ordinary copyable fixed tuple or fixed-array input, preserve its component values at the argument's evaluation point. Selecting a source location for an earlier var input and then evaluating the ordinary aggregate input permits the callee to replace the source while the ordinary input retains its old components. For [10, 11] replaced with [20, 30], reading the original input's first component produces 10; tmp := values makes that value capture explicit for a stable callable/simple local. Keep valid component copy contracts, source order, effects, initialized reads, and separate rest access/retention rules. Future reference-copy source syntax and memory-safety design remain deferred; see [fixed aggregate values](lite://doc/parameter-values-and-slots#copyable-fixed-tuple-and-array-values-selected).

An ordinary union/enum input with a valid copy contract preserves the active member/case and payload obtained at its evaluation point. Later source replacement does not retag that evaluated input or its corresponding fixed temporary. Copying constructs no inactive alternative; ordinary source/copy-contract effects and public result contracts remain in force. This selects no physical discriminator/byte-copy rule or implicit unwrap, and leaves reference/resource safety deferred; see [copyable union and enum values](lite://doc/parameter-values-and-slots#copyable-union-and-enum-values-selected).

The selected copy default is general across ordinary value transfers, including binding/assignment values and ordinary explicit/implicit return results. Evaluate each source value at its ordinary source-order point and preserve that copied value across later source replacement. A return that reads a var parameter copies the read value rather than exporting its temporary location grant. Physical copy elimination/indirection is allowed only while preserving values, valid copy effects, and all other observable behavior; no implicit reference or move fallback is selected. See [the general copy default](lite://doc/parameter-values-and-slots#general-copy-default-selected) and [result copies](lite://doc/parameter-values-and-slots#ordinary-return-values-are-copies-selected).

## Named inputs and destination order

Array/fixed-tuple spread evaluates each operand once at its written position, then supplies values in stored order. A declared variadic tail may receive zero elements without constructing a T value. Type-level tuple spread constructs a contract at compile time; it does not evaluate a runtime tuple. Shape inference does not authorize reordering effects, erasing superseded contributions, or assuming zero copies. See [tuple and array shapes](lite://doc/tuple-array-shapes).

The user's binding shape uses the selected inferred named annotation:

```text
(left, right): (l, r) = (r = op1(), l = op2());
```

This now uses the selected inferred named tuple annotation: (l, r) supplies labels, with component types inferred from the static initializer contract. The explicit version is (l: Int, r: Int). Both establish l, r destination order before positional binding into left/right, so left receives op2's result and right receives op1's result. Explicit field binding uses (left = l, right = r) := expr. The source expressions still execute op1 then op2. Bare labels in this annotation are not type-name lookups or source-selector expressions. Complete recursive annotation grammar remains to be formalized.

For any admitted named construction or call, preserve the existing source-order contract: evaluate op1 first for the written r entry, then op2 for the written l entry. Each executed occurrence runs once. Mapping evaluated values to destination fields or signature positions must not reorder observable expression evaluation.

Under the proposed name-routing interpretation, the resulting bindings would be left = op2's result and right = op1's result. These are descriptions of routed values, not instructions to call the operations again. Source order determines computation order; the mapping contract determines where the results go.

The corresponding selected reordered function call is:

```text
consume(r = op1(), l = op2());
```

For a signature declaring l before r, named arguments may appear in this written order. Named inputs may reorder and interleave with positional inputs. Call spread processes components in stored order while preserving supplied-expression evaluation order. For an admitted call, evaluate consume's callee expression first, then op1, then op2, then invoke the callable with l receiving the second result and r the first. For an admitted call with unique explicit labels, permitted spread collision or named replacement of a positional contribution does not erase its earlier expression evaluation; both execute in written order and the last contribution for that slot reaches the function. Superseded-value cleanup/ownership remains separate. An outward exit while evaluating op1 prevents op2 and invocation; merely returning an intact Result is not an outward exit.

The user selected the distinction between contextual construction and stored tuple order: a fresh named initializer may populate destination fields in any written order, while an already stored tuple preserves its positional value order under assignment; an explicit destination may rename those positions, while reordering the values requires reconstruction. Source expression order is preserved in both cases. Different stored tuple labels allow conversion at an explicitly typed receiving declaration, without reordering; ordinary assignments/arguments/returns remain label-sensitive; see [labels under an explicit destination type](lite://doc/tuple-label-conversions). Label-only named/unnamed conversions are selected; other shape/type conversions and complete tuple/pattern grammar remain open. See [concrete named routing](lite://doc/named-input-routing) and [named arguments and tuples](lite://doc/named-arguments-and-tuples).

## Short-circuiting and selected branches

Left-to-right order does not force evaluation of skipped expressions:

- `and` evaluates its right operand only if the left is true, under the intended Boolean short-circuit contract.
- `or` evaluates its right operand only if the left is false, under the intended Boolean short-circuit contract.
- A comparison chain skips later operands and comparisons after its first false comparison.
- A conditional evaluates only the selected branch; an `else if` condition is reached only after earlier conditions fail.
- An explicit exit during evaluation prevents subsequent operands or arguments from being evaluated.

The selected [optional leading separators](lite://doc/leading-separators) add no evaluation step: if and a and b evaluates exactly like if a and b, and if or a or b evaluates exactly like if a or b. The leading token is not a synthetic true/false operand or empty alternative. Existing condition-pattern binding and narrowing flow likewise remain unchanged.

The same prefix rule in ready := and a and b; computes and stores one Bool when that initializer executes. It does not store a deferred condition. In loop and a and b { body }, the loop's existing Bool-source contract reevaluates the expression before every body entry, preserving short-circuiting on each check. Subjectless match Boolean headers retain their existing once-when-reached evaluation. Prefix punctuation selects none of these evaluation frequencies.

The effect and overload rules for Boolean operators remain open. They cannot be used to infer eager evaluation of an otherwise skipped operand.

## Assignment targets

Assignment remains a statement producing `Unit`. Evaluate the target selection before the right-hand-side expression, then perform the write when the result is ready.

```text
mut items := make_items();
items[choose_index()] = replacement();
```

Resolve the `items` access and evaluate `choose_index()` once before `replacement()`. Do not recompute the index for the write.

For a compound update, select the target once, read its existing value, evaluate the right operand, apply the underlying operation, and write the result:

```text
items[choose_index()] += delta();
```

The target's `var`/`mut`, field, and element permissions still apply. Evaluating a target early is not permission to retain an invalidated reference if the right operand changes its storage. Ownership and borrowing rules must define or reject incompatible aliasing without silently reevaluating the target, cloning data, or changing evaluation order.

## Optimization and lifetimes

The guarantee describes observable behavior. A compiler can optimize or reorder work when doing so preserves that behavior. It cannot duplicate, omit, or reorder observable effects in a way that violates source evaluation or short-circuiting.

Temporaries may be retained according to the eventual ownership model. This order alone does not specify temporary destruction, cleanup order, deep snapshots, allocation, or borrow lifetimes. It does not inherently require heap allocation.

## Open decisions

Remaining power contracts, complete expression-grammar integration, record/collection initializer ordering, default-argument behavior, temporary lifetimes and destruction, borrow activation, and assignment aliasing rules remain open. No unspecified initializer or cleanup order is selected by this document.

## Related concepts and references

- [Operators](lite://doc/operators)
- [Comparison chains](lite://doc/comparison-chains)
- [Functions](lite://doc/functions)
- [Declarations and assignment](lite://doc/declarations-and-assignment)
- [Memory and performance](lite://doc/memory-and-performance)
- This is a LiteScript contract selected in the design discussion, rather than a claim that all comparison languages use the same evaluation order.

## Explicit capture starts before operand evaluation

Selected [LP-0009 r1](lite://doc/proposals/LP-0009-flat-failure-capture): although written postfix, exp? activates its capture boundary before any part of exp executes. Evaluate the operand once in its ordinary order; capture supported failures from executed arguments, receivers/callees, and synchronous called code. Skipped paths do not run, and a failure can prevent later arguments or the call from executing. A helper invoked only after evaluating exp cannot implement this boundary. Separate temporary statements cannot retroactively capture an earlier escaped panic. See [capture scope](lite://doc/failure-capture-and-unwrapping#explicit-capture-covers-its-operand-evaluation).
