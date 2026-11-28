# Types and inference

Status: **static typing and inference established; full type system remains a design goal**.

## Purpose

Students can write ordinary code without annotations while the compiler still rejects incompatible operations and assignments before execution.

## Fresh literals and default types

Design direction reviewed **2026-11-26**. A fresh literal uses a stable
language default when no applicable type evidence narrows it. Integer
literals default to `Int`, fractional literals to `Float`, quoted strings
to `String`, and Boolean literals to `Bool`. A nonempty bracket literal
with an established element type and extent defaults to a fixed array.

A uniquely determined type may receive a compatible fresh literal. Examples
include `id: UserID = 42`, `text: alt.Text = "hello"`,
`flag: Enabled = true`, and `xs: alt.List<Int> = [1, 2]`, provided the
type accepts that literal form. Existing numeric whole-use inference
direction distinguishes absent evidence, which permits defaulting, from
conflicting or ambiguous evidence, which produces an error. Earlier
string-like design requires a type visible at the literal's use site.

Importing a type or changing a package's preload leaves the literal
defaults fixed. Once a value's type is established, transferring it to a
different distinct type follows the explicit conversion rules.

The general opt-in mechanism for custom representations and the exact
inheritance rules for distinct types are open. These examples state design
direction. See [fresh literal inference and defaults](lite://repo/research/investigations/language-review/01-core-types.md#user-direction-inference-from-uses-of-a-fresh-value)
and [package preload](lite://doc/modules-and-packages#package-preload).

## Safe widening

Selected 2026-10-25: safe widening is generally accepted when established compatibility rules prove that a source value satisfies the destination contract. It preserves the represented value and active alternatives while allowing the destination to admit more possibilities. No source-level wrapper or cast is required for a supported widening, and the source keeps its own type. An inferred declaration keeps the source type unless another expected contract supplies a wider destination.

The selected proofs include [plain-union widening](lite://doc/union-widening), [component-wise tuple widening](#tuple-values-widen-component-by-component), [fixed-array element widening](lite://doc/arrays#fixed-array-values-widen-element-by-element), [stored Result widening](lite://doc/result-and-errors#stored-result-values-widen-safely), and [safe callable adaptation](lite://doc/callable-value-variance). Callable inputs/results follow their specified directions; widening does not mean replacing every type argument with a broader type. Ordinary initialization, assignment, arguments, and returns use the applicable value-compatibility proof along with their other checks.

The compiler preserves ordinary copy behavior and observable effects while adapting representation when needed. This does not require identical bytes, select an ABI, or authorize an in-place reinterpretation. [Label checks](lite://doc/tuple-label-conversions#ordinary-transfers-check-labels), nominal identity, initialization, omission promises, and access contracts still apply. In particular, a copied value's widening does not widen a caller-location write grant; [basic var parameters remain invariant](lite://doc/callable-value-variance#var-parameters-keep-their-value-type).

This principle does not by itself establish numeric coercions, arbitrary container covariance, or structural conversion of nominal records. Those families still require their own compatibility rules. Success construction, which adds a Result layer, is distinct from widening an already stored outcome.

### Unchecked narrowing is rejected

Selected 2026-10-25: unchecked narrowing is rejected as a compile-time error. A narrower destination annotation alone is not evidence that the source fits. Narrowing requires an established static proof, such as a valid flow refinement, or checked selection/handling whose successful path proves the narrower contract. The selected type tests and patterns provide such checks; this rule introduces no cast syntax or runtime cast-failure policy.

```text
inspect := fn (value: Int | String): Unit {
    narrowed: Int = value; /* rejected: String remains possible */

    if value: Int {
        checked: Int = value; /* valid: the type test proves Int */
    }
}
```

This applies to ordinary initialization, assignment, arguments, and returns, including stored Result payload contracts and callable compatibility. An earlier widening does not authorize an unchecked reverse conversion. Existing static assignment-flow facts can justify narrowing without adding a redundant runtime test; their validity and invalidation rules still apply. Safe callable adaptation continues to use its own input/result directions, and writable grants retain their separate checks.

## Tuple values widen component by component

Selected 2026-10-25: a tuple groups component values under one value. For compatible ordered tuple shapes, apply the ordinary value-widening proof separately to each corresponding component. Accept the whole transfer when every component fits and all label, initialization, access, and copy checks hold. The grouping does not implicitly grant var or mut permission.

```text
source := (value = 7, label = "score");
wider: (value: Int | String, label: String) = source;
```

The destination contains the same Int value 7 and String label. Source retains its original tuple type. No manual reconstruction or explicit spread is required. This component-wise value compatibility applies to initialization, ordinary assignment, arguments, and returns under an established destination contract. Without that context, copy := source preserves the source type instead of choosing a wider one.

Nested tuple components follow the same rule recursively, retaining each nesting level:

```text
nested := (payload = (value = 7, label = "score"), ready = true);
nested_wider: (payload: (value: Int | String, label: String), ready: Bool) = nested;
```

Keep positions and grouping fixed. Ordinary transfers still require matching labels; [explicit typed-declaration label conversion](lite://doc/tuple-label-conversions#ordinary-transfers-check-labels) can separately change labels while each corresponding payload satisfies its ordinary compatibility proof. Neither rule routes an existing tuple by field name, reorders values, flattens nested tuples, changes arity, drops fields, or invents defaults. Fresh construction and explicit spread retain their separate routing rules.

Each component uses its own complete contract. For example, an Int payload can widen to Int | String, while a stored fn (value: Int): Unit callback cannot become fn (value: Int | String): Unit. A field containing a generic/container value requires that family's compatibility proof; tuple grouping does not establish array or generic covariance. [Fixed-array value widening](lite://doc/arrays#fixed-array-values-widen-element-by-element) now separately supplies an element-wise copy proof at unchanged extent, without adding write permission. Declared segments retain their roles and extent contracts and still require the applicable array/segment compatibility proofs.

The transfer follows ordinary value-copy semantics. A compatible inline payload in an independent widened copy does not change the original source's accepted types; referenced targets are not implicitly deep-cloned. Preserve source evaluation and observable copy effects, and adapt representation when necessary. Different component types can require different storage layouts: this is not an in-place cast or a promise of identical offsets, size, ABI, or allocation cost.

[Unchecked narrowing is rejected](#unchecked-narrowing-is-rejected), including an attempted reverse whole-tuple conversion without justified component proofs. Ordinary value compatibility also does not widen a caller-location write grant; var tuple parameters keep their existing read/write checks. Distinct component types can therefore describe distinct structural tuple types while permitting a safe directed conversion; widening does not redefine tuple identity or merge correlated whole-tuple union alternatives.

## Generic widening requires complete compatibility

Selected 2026-10-25: widening a generic value is allowed when the compiler can prove compatibility of the complete instantiated source and destination contracts. Reject the conversion when that proof cannot be established. A relation between the type arguments alone is insufficient: Int fitting Int | String does not automatically make every G<Int> fit G<Int | String>.

Using [temporary generic notation](lite://doc/generic-notation), assume an established family and a helper producing a valid initialized source:

```text
s: MyGenericClass<Int> = make_int_instance();
wider: MyGenericClass<Int | String> = s;
```

This is accepted only when the family supports the complete compatibility proof. The name MyGenericClass does not select class declaration syntax or reference semantics. Ordinary value copying applies, the source keeps its original type, and the compiler adapts representation where required by a supported conversion.

For a simple value family containing only a compatible inline value: T payload, with no incompatible operations, constraints, or other invariants, copying Int into an independent Int | String payload can satisfy the proof. Writing a String into that independently owned widened copy, if writable access is available, does not itself invalidate the original Int copy. This does not grant mutation through a read-only binding or establish independent storage behind reference/handle fields.

By contrast, suppose a family contains a stored callback whose contract is fn (value: T): Unit. A source callback accepting only Int cannot satisfy a destination callback promising to accept Int | String. That conversion is rejected: copying the callback does not make its implementation accept String. Apply the existing [callable input/result directions](lite://doc/callable-value-variance#compatibility-directions), rather than replacing every occurrence of T with a wider type.

The proof must account for fields, stored operations, applicable methods, constraints, private invariants, and access/copy contracts. Widening must not fabricate capabilities, bypass nominal family identity, reinterpret bytes, or change an existing stored implementation's promises. It also does not convert a caller-location write grant into a wider grant. [Unchecked narrowing remains rejected](#unchecked-narrowing-is-rejected).

This selects the acceptance criterion, not a complete generic proof algorithm. Generic declaration/application syntax, how variance is declared or inferred, specialization and representation, constraint/invariant checking, reference aliasing, and the complete treatment of recursive families remain open. Generic fields' flow refinement remains distinct from changing the enclosing type argument.

## Templates

```text
value := expression;
value: Type = expression;
function_name := fn (parameter: Type): ResultType { body }
```

## Examples

```text
name := "Sam";
var score := 0;
score = 10;
```

```text
score = "ten"; /* rejected */
```

Inference chooses static types. It does not make a variable dynamically change type.

Selected contextual division separates arithmetic from storage: a floating operand supplies floating arithmetic, and an Int destination accepts the quotient rounded by / truncation or :/ floor. Thus 7.5 / 2 stores 3, -7.5 / 2 stores -3, -7.5 :/ 2 stores -4, and 2 / 0.5 stores 4 in Int. This includes established floating values and nonintegral literals; do not retype or truncate the operands. Float/Float64 destinations retain fractional /, including 2 / 7, rather than receiving widened integer zero. Without floating operands or a fractional expected result, integer-only division retains its integer default. General assignment casts, mixed floating widths/precision, representability/non-finite faults, and complete expected-type propagation through unresolved subexpressions/calls/returns remain open. In an admitted floating expression, Int storage truncates only the complete value: (7.5 / 2) * 2.0 stores 7, while half: Int = 7.5 / 2 stores 3 before later arithmetic reads it. Parentheses alone do not convert numeric values; see [the selected storage boundary](lite://doc/division#floating-intermediates-and-storage-boundaries). See [division](lite://doc/division#floating-calculation-and-integer-storage).

An explicit or established expected tuple type is the reference construction contract: it determines the destination shape, and inference fills only omitted information. Without such a shape, unnamed positional tuple construction keeps the fixed prefix before the first runtime-sized array spread and collects that spread plus subsequent positional contributions into one trailing array named rest. Multiple array spreads feed that one segment; if every count is static and no explicit tail is declared, infer fixed components instead. These defaults never override an explicit shape or bypass the required coverage/type/access proof. A default tail label rest conflicting with a fixed member rest is an inference error; an explicit schema with a distinct tail label resolves it without reserving the word rest. See [destination precedence and the five cases](lite://doc/tuple-array-shapes#destination-types-take-precedence-over-inferred-shape).

Loop inference is bidirectional: body constraints and the destination's expected type cooperate. In x: Long = loop my_ints { .value + .item }, the destination constrains the loop's value type rather than selecting an unchecked cast after execution. A body containing only .value can also be inferred when the destination supplies its type. With then, the body value type and final result type remain distinct. Numeric compatibility still follows the separately defined arithmetic rules. See [loop type inference](lite://doc/loop-type-inference).

A fresh nonempty bracket literal with an established element type and statically known length N infers [T; N], unless an expected concrete collection type selects another constructor family. Thus numbers := [1, 2, 3] infers [Int; 3], and known-size array/tuple spreads contribute their lengths. This supersedes the earlier unconditional List default. Var/mut affect permissions, not family or extent; later append operations cannot retroactively make an array growable. Existing providers retain their type and access contract. For a known-size nonempty literal with established contribution types, infer their normalized union as the common element type when no expected contract selects another compatible type: [1, "tea", true] has [Int | String | Bool; 3]. Empty [] is a valid zero-length array whose exact unknown-versus-Unit default element policy is deferred; it needs no annotation merely for empty construction/shape reasoning. Unresolved nonempty contribution types and runtime-length literal provider selection remain open. See [empty-array clarification](lite://doc/tuple-remainder-gradual-reasoning#empty-means-empty-exact-element-defaults-can-wait). See [array inference](lite://doc/tuple-array-shapes#known-size-fresh-literals-infer-fixed-arrays).

A simple declaration can supply the type without an initializer: x: User; immediately creates its valid language-defined all-zero value, equivalent to x: User = 0. The distinct x: User = {} uses declared defaults. Var x: User; has the writable storage contract var User, whose read value type is User; replacement permission does not turn a read into a writable alias. Omitted inferred declarations still lack a type/source and are rejected. See [zero initialization](lite://doc/zero-initialization) and [var access](lite://doc/var-access-qualifier).

Binding reassignment and read/write access to held data are distinct capabilities: `var` permits reassignment and `mut` permits writable data access. Inferred `var mut x := expression` grants both; the typed variable form is `var mut x: T = expression` (Phase 12; typed parameters keep `x: mut T`). The declared value contract remains fixed under assignment, while the current read type may narrow from a successful direct local write. For declared String | Int, assigning 42 establishes Int reads without removing String from accepted replacements; see [assignment flow types](lite://doc/type-tests-and-narrowing#flow-types-after-direct-assignment-selected). [Mutability](lite://doc/mutability) also defines read access as the operation default, with mut in affected typed receiver/parameter annotations and no additional function-level mutation marker. Full method notation and capability inference rules remain open. Inference must not silently upgrade an existing read-only borrowed view to writable access.

For simple named entries mixed with a runtime array spread, discover the omitted tuple schema before routing values: (...items, score = 10) can infer a fixed score slot before its final rest array. Discovery does not fill/reserve that slot; an earlier positional element can be consumed into it and then replaced. Leading fixed components retain their order, later named fixed slots follow first-declaration order, and the purely positional defaults remain unchanged. An explicit expected type still controls shape. See [named tuple-slot inference](lite://doc/tuple-array-shapes#named-slot-discovery-does-not-reserve-a-value).

A fully fixed tuple spread can supply the same statically discoverable named slots as direct entries. Its established tuple type supplies labels/order/types before evaluation, while its values are routed only when the operand is evaluated in written order. Thus (...items, ...base) can infer base's fixed score/rank slots and later replace their earlier positional contributions. Explicit destinations, final-slot checks, and normal label rules still govern construction; logical unpacking also exposes fixed labels from supported rest-bearing sources while emitting tail elements anonymously. See [fixed tuple source inference](lite://doc/tuple-array-shapes#fixed-tuple-spreads-participate-in-slot-discovery).

Expression unpacking now infers from logical items: fixed labels survive, declared tails emit array elements without their container labels, and a destination reconstructs the result. Known counts can yield fixed tuples; runtime-sized portions remain inferred tails. Ordinary copy := source keeps the organization. This does not change type-level spread or pattern capture, and zero-sized Unit elements remain logical items. See [logical unpacking](lite://doc/tuple-unpacking).

Named-tail construction also retains an established source extent when no expected general schema overrides it: (...rest = fixed), for fixed: [T; C], infers (...rest: T; C). The optional ; C is an exact compile-time segment count; an explicit ...rest: T destination still requests the general count contract. A runtime-sized array's currently observed length does not establish a new static extent. Existing (...rest:) infers the element type; this revision adds no new partial-extent inference syntax. Middle collectors and their split rules remain future discussion. See [array-segment types](lite://doc/tuple-array-segments).

## Intended type-system foundation

- Primitive values and explicit numeric representations.
- Records, tuples, tagged unions, and plain unions of existing types. Plain-union normalization and widening have selected rules; see [union normalization](lite://doc/union-normalization).
- Parametric generics with interface constraints.
- Functions and closures as values.
- Pattern matching and destructuring.
- Explicitly implemented interfaces.
- Distinct nominal domain types such as `StudentId` and `CourseId`.
- `Unit`, `Option<T>`, and `Result<T, E>`.

These are desired capabilities, not a complete or implemented specification. Syntax for all of them has not been settled.

All angle-bracket generic forms in this reference are [temporary explanatory notation](lite://doc/generic-notation), including `Array<Float, 3>`, `List<Int>`, `Option<User>`, and `Result<T, E>`. They do not select future generic declaration or application syntax. In particular, an element type and a compile-time extent are different conceptual inputs; their mechanism and spelling await the generic-design review.

The [type-category review](lite://doc/type-categories) separates products, named enum alternatives, unions of existing types, domain wrappers, generated data operations, and value/reference semantics. The [reference comparison](lite://doc/type-categories-comparison) shows why data class and value class do not provide one portable contract. The [enum proposal](lite://doc/enums-and-variants#design-direction-after-the-category-review) recommends one enum concept for plain and payload cases without selecting case-specific subtypes or a memory model.

Record type declarations have selected nominal identity, including unnamed inline declarations: two independently declared records remain distinct despite identical fields. Conversion requires explicit reconstruction under their visibility and ownership contracts. Contextual record construction and headless field extraction do not introduce structural assignment compatibility. Standalone inferred record literals and generic type instantiation still need contracts; see [record identity](lite://doc/record-type-identity).

## Optional leading union separator

An established type-expression context permits one optional leading | on a nonempty plain-union chain, selected 2026-10-24. Value := alias | String | Int and Value := alias String | Int denote the same transparent alias; an annotation such as value: (| String | Int) uses the same union type. This spelling neither adds Unit nor changes inference, type identity, normalization, or precedence. Leading & is conditional on future intersection-type selection. See [optional leading separators](lite://doc/leading-separators#plain-union-types).

## Tuple type components

Tuple type components use the selected three forms:

```text
(l: Int, r: Int) /* named, explicit types */
(l, r)          /* named, inferred types */
(:Int, :Int)    /* unnamed, explicit types */
```

Bare ordinary entries in type context are labels; their colon requires a following type. The earlier dangling name: form is removed, and bare (Int, Int) is not an unnamed typed pair. Declared rest segments have a scoped exception: (...rest:) names an array tail and infers its element type from sufficient static initializer/expected-contract information. (...Params) retains tuple-type expansion meaning. See [rest element inference](lite://doc/tuple-array-shapes#a-colon-distinguishes-inferred-rest-declarations-from-type-spread). Ordinary tuple values and binding patterns keep their context-specific meanings.

```text
(left, right): (l, r) = (r = 2, l = 1);
```

The initializer supplies values by name into l, r order, infers both component types as Int, and binds left = 1 and right = 2 positionally. Expressions execute in written order. A stored tuple preserves its value order; an explicitly typed receiving declaration can relabel its positions, while changing the value order requires reconstruction. Core construction, named/positional destructuring, and named argument routing are selected; different stored tuple labels permit conversion through an explicitly typed receiving declaration, while ordinary transfers check labels; see [labels under an explicit destination type](lite://doc/tuple-label-conversions). Tuple identity is structural: the same ordered labels, resolved component types, ordinary/segment roles, and extent contracts describe the same type wherever written. Label-only named/unnamed destination conversions are selected; other conversions and complete recursive grammar remain open. Singleton type spellings are selected: (T) groups, (:T,) is unnamed, (label: T) is named, and (label,) infers its component type; (:T) is rejected. Grouped (pattern) bindings preserve the whole input type; (pattern,) and (local = label) extract positional and named singleton components under the selected pattern rule. The empty tuple is Unit, with () as an equivalent value/type spelling. Singleton value construction is selected: (value,) is an unnamed tuple, (= value) is a named tuple, and (value) remains grouping independently of the expected type. See [concrete tuple routing](lite://doc/named-input-routing).

### Tuple value shorthand and position types

Label-only and partial tuple annotations fix component labels/order while inferring each omitted type from its final surviving contribution. Thus x: (a,) = (a = "3", ...(a = 1,)) has type (a: Int). A fixed or otherwise expected component type instead checks that surviving value: the same initializer also fits (a: Int), because its String contribution is superseded. Every expression must still be valid and evaluate in written order. See [patching and component inference](lite://doc/named-input-routing#patching-and-inferred-component-types-selected).

In inferred tuple construction, explicit labels must be unique within each constructor, including labels introduced by =name shorthand. Collisions involving spread may replace an earlier slot without moving it; the final surviving contribution determines that component's type. Thus (a = "3", ...(a = 1,)) infers (a: Int), whereas both (a = "3", a = 1) and (a = 3, a = 1) are duplicate-label errors. Earlier valid expressions still evaluate in written order. This does not retype a stored tuple or widen a declared parameter type; known destination tuple types now use [fixed destination routing](lite://doc/named-input-routing#fixed-destination-routing-selected), checking each surviving contribution against its slot type/access, requiring all components, and introducing no implicit defaults. Complete generic/overload inference and superseded-value ownership remain separate. See [construction validation and insertion](lite://doc/tuple-spread-and-rest#append-or-replace-by-label-selected).

In value context, (cake, tea) constructs unnamed positional components unless an expected named destination supplies their roles. The selected (= cake, = tea) instead supplies named entries cake = cake and tea = tea. This does not change bare labels in tuple type context. Named and unnamed tuples both expose fixed zero-based numeric access (.0, .1, and so on), with the corresponding component's static type and compile-time bounds checking. See [tuple entries and access](lite://doc/tuple-entries-and-access); mixed standalone inference is selected: (42, = tea) infers (:Int, tea: String) when tea is String. Only explicitly named entries supply labels without an expected schema. Label-only intact stored named/unnamed destination conversions are now selected; other shape/type conversions remain open.

## Inferred functions

```text
operation := (x: Int) { x * 3 }
operation := fn (x: Int) { x * 3 }
/* alternative definitions; one Int input and an inferred Int result */

operation := (x: Float): Float { x * 3 }
operation := fn (x: Float): Float { x * 3 }
/* alternative explicit contracts, checked by ordinary numeric rules */
```

The [unified callable model](lite://doc/callable-input-packs) uses the same inference with and without `fn`. Input shape and types must be established by annotations, an expected callable contract, or selected ordinary [parameter-default inference](lite://doc/parameter-default-inference). The nonrecursive local body can then infer its result; knowing only the shape or result is insufficient to choose unknown input types. Under `operation: fn (Int): Int`, both `(x) { x * 3 }` and `fn (x) { x * 3 }` use that expected contract. Under `operation: fn (Int): Int = fn { arguments.0 * 3 }`, the full implicit input pack is a singleton Int. Independently, headerless fn has Unit inputs, not a guessed generic pack.

Neither `operation := (x) { x * 3 }` nor `operation := fn (x) { x * 3 }` establishes x's type. Inferring reusable input requirements from body operations remains a separate proposal. The keyword does not grant another inference mode. Parsing recognizes the lambda before checking its destination; a noncallable destination is rejected, not used to choose an immediate-block interpretation.

Nonrecursive local literals with established input types have selected [body-result inference](lite://doc/functions#independent-lambda-result-inference). Without an explicit or expected result contract, distinct completion payload types form a [normalized plain union](lite://doc/functions#mixed-local-result-types): an Int return and String tail infer Int | String. Explicit/expected result types remain constraints. LP-0012 now extends eligible omitted-output inference with escaping returned errors, excluding implicit panics; see [manual failures and inference](lite://doc/manual-failures-and-inference). Unknown-input generic inference remains open. [Conditional and match results](lite://doc/branch-result-inference) separately have the same selected normalized-union inference.

One proposal is constrained generic inference: the function is valid for types supporting an appropriate addition operation. Alternatives include requiring parameter annotations in more situations. Recursive and ambiguous definitions need a specified inference boundary.

The [collection-inference proposal](lite://doc/collection-inference) applies this question to simple collection functions: infer a reusable traversal requirement rather than locking an omitted input annotation to List from one call. It also explores propagating known element types into nested record literals. Neither proposal selects structural record compatibility, automatic caller mutation, general inferred public/recursive escaping-error contracts or new generic syntax. Eligible local omitted-output error inference is separately selected in LP-0012.

Explicit signatures at public library boundaries were recommended to prevent implementation changes from silently changing published contracts. That requirement is still a working policy rather than an implemented check.

All escaping recoverable errors must fit the established outward contract. Explicit/expected outputs constrain the body; LP-0012 permits eligible unannotated nonrecursive bodies to infer their error side, including Error raises, .err returns, ! forwarding, and outward fallible tails. Implicit panics are excluded. LP-0014 raise targets determine whether a raised Error actually escapes: a tagged block failure recovered locally adds no outward error. `T ! E` declares a refined outcome type; `T!` means `T ! Error` and deliberately declares the general recoverable error contract. A plain `T` declares no recoverable error channel. Inference must not silently add such failures to a function promising an ordinary nonfallible result. The general Error definition, generic error contracts, and error-type composition remain open; see [Result and errors](lite://doc/result-and-errors).

Type declarations give union `|` higher precedence than binary fallible type `!`. Ungrouped code is valid; official reference documentation prefers `(A | B | C) ! (D | E | F)` with both union sides grouped. This selects their relative precedence while leaving other type constructors and repeated-`!` associativity for the full type grammar; see [type grouping](lite://doc/fallible-types-and-error-composition#grouping).

## Parameter defaults establish ordinary input types

Selected 2026-10-25: an ordinary default can establish an omitted input type using the same static inference as a declaration. fn (count = 3, label = "item") establishes Int and String. Explicit annotations and established expected input types constrain the defaults; later calls do not widen the fixed input contract. Inspect helper result types without executing defaults. Invalid defaults remain invalid even when supplied calls skip their runtime evaluation. Insufficient evidence requires an annotation or established context. This applies with or without fn and enables existing known-input body-result inference. See [parameter-default inference](lite://doc/parameter-default-inference) for examples and the remaining grammar, access, dependency, and placement boundaries.

## Callable value compatibility

Selected 2026-10-25: for supported ordinary value inputs, a callable implementation may accept a wider type than a public view permits callers to supply, while its result may be narrower than the public result. Thus fn (value: Int | String): Int can fit fn (value: Int): Int | String, with unchanged public labels. The compiler supplies any necessary safe argument/result representation adaptation; no user wrapper is required. This uses existing value admission rather than byte reinterpretation, does not re-infer the implementation signature, and preserves omission for the source implementation when both contracts permit it. A default remains checked against the implementation input type, not a later narrowed supplied-input view; no signature supplies or alters it. Basic var T callable inputs are invariant in the resolved value type because they read and write it, while individual argument flow checks remain unchanged; see [var T callable invariance](lite://doc/callable-value-variance#var-parameters-keep-their-value-type). Mut/other access interactions and general generic variance remain separate. See [implementation-owned default promises](lite://doc/callable-value-variance#omission-remains-an-implementation-promise). See [safe callable value adaptation](lite://doc/callable-value-variance).

Matching outer T ! E callable results also have selected [fallible callable outcome widening](lite://doc/callable-value-variance#fallible-callable-views-may-widen-outcomes): success/error payloads can be widened separately under established value admission while retaining .ok/.err. The original source callable remains usable at its original or wider compatible contracts. This is not unrestricted Result generic covariance, nominal error subtyping, layer flattening, or inference of undeclared escaping errors.

## Results and control flow

A declaration initializer whose resolved branch-result T is a normalized multi-member plain union requires an explicit `else` or `?` if selection can normally finish without a contributor, because its default `zero(T)` cannot choose a member. Assignment and loop no-match paths are noncontributing and need no union member. Exhaustive chains construct the chosen member directly. A wider destination alone is not the criterion, and `then` requires a final `else` and a valid T before producing R. See [conditional union fallback](lite://doc/conditional-union-fallback).

Reachable completion paths must fit the enclosing type contract. Result recovery has a selected union-forming rule: success type `T` and normally completing fallback type `D` produce `T | D`, whether or not the error receiver is named. [Conditional and match branches](lite://doc/branch-result-inference) also infer normalized plain unions without an expected result contract; expected contracts still constrain every normally completing branch. Union syntax, narrowing, conversions, ownership, and layout remain open; see [Result and errors](lite://doc/result-and-errors#recovery-result-type).

Plain-union normalization is selected: member order is irrelevant, nested plain unions flatten, and exact type duplicates disappear after transparent-alias resolution. Thus recovery from User with another User yields User, not a redundant User | User. Distinct nominal records and enum cases remain distinct, and Option/Result/product structure is preserved. Automatic exact-member admission and checked narrowing are selected in [union membership](lite://doc/union-membership). [Union widening](lite://doc/union-widening) is automatic when every normalized source alternative is an exact destination member. Subtype absorption, conversions through other type constructors, and complete grammar remain open; see [union normalization](lite://doc/union-normalization).

Type-pattern narrowing is selected for union values, including unions on either the success or error side of a fallible outcome. A matching branch can use the active alternative with its narrower static type. Existing names can be tested as `if person: User` without redeclaration; explicit pattern bindings remain available. Refinement validity and further flow rules are tracked in [type tests and narrowing](lite://doc/type-tests-and-narrowing). Complete pattern grammar, type identity versus subtype tests, overlap, and ownership remain open. An intact Result retains its outer success/failure distinction even if the two payload sides overlap; see [union type patterns](lite://doc/union-patterns).

Pattern bindings have a separate selected inference rule: constrain the input by the entire pattern, then give every unannotated binding its projected concrete type or union across compatible possibilities. Explicitly constraining one component does not require annotations on its siblings, and impossible alternatives must not widen any binding. Whole composite values preserve unions of complete shapes. Match-arm result union inference is separately selected in [branch results](lite://doc/branch-result-inference). See [pattern binding inference](lite://doc/pattern-binding-inference).

[Common field reads](lite://doc/union-field-reads) require the field to be readable on every possible receiver alternative. Their result type is the normalized union of the corresponding field types. A missing or inaccessible field rejects the read before result-type combination; it does not contribute a bottom type, None, or Unit. [Field writes](lite://doc/union-field-writes) require the source value to fit every possible target field, in addition to writable access. The projected read type is not the full storage contract. [Explicit access contracts](lite://doc/union-values-and-access) are a proposal; method calls remain open.

Explicit exits do not need to provide a local continuation value at the point they exit; their payload is checked against the exit target.

An internal `Never` or bottom type can describe control flow that cannot complete locally. Supported exhausted conditional type-test branches now warn and give the exhausted binding this read type; it can satisfy a known ordinary value parameter without producing a runtime value. Unrelated bindings retain their types and independent errors remain errors. Public spelling, member/generic behavior, and general usability are open, including the requested future exploration of Never | T and Never & T. See [Never and unreachable flow](lite://doc/never-and-unreachable-flow).

Explicit var caller-location calls check current reads and declared accepted replacements separately. Var String reads and writes String; it rejects a current Int. A valid String-only call preserves String, while a wide String | Int call can widen an Int read refinement. Ordinary call results and storage write contracts stay unchanged. Write-only access is a future topic, not current semantics; see [call replacement flow](lite://doc/call-replacement-flow).

## No universal absence

An ordinary value must be initialized and valid for its type. Absence requires an optional type. No implicit uninitialized or nullable state is introduced by inference.

The explicit [reserved-storage marker](lite://doc/reserved-storage) uses value: Type = ? and derives layout from the expected annotation. It does not introduce readable uninitialized User values: storage requires tracked initialization before ordinary value use. The complete construction-state contract and stack/heap policy remain open. The earlier generic reserve() spelling remains a separate proposal.

## Generic fields and structural matching

The [generic User example](lite://doc/aggregate-patterns#generic-aggregate-example) requires `User(: Int, == outVal)` to recognize the exposed aggregate family/schema, type-match its first field, and value-match its second, without introducing bindings. This interpretation is conditional on a valid generic type-test and matching-schema contract; it does not select generic declaration syntax.

A component's successful type test does not automatically identify a generic parameter or permit a cast of the enclosing generic value. Preserve the distinction between field-value refinement and the type argument of its container. [Generic widening](#generic-widening-requires-complete-compatibility) now requires proof of complete instantiated-contract compatibility; a field refinement alone supplies no such proof. Specialization, erasure/reification, constraints, the generic variance proof system, and legal tests of unknown generic parameters remain open.

## Flat failure outcomes and exhaustion

[LP-0009 r1](lite://doc/proposals/LP-0009-flat-failure-capture) selects explicit capture into T ! Panic or T ! (E | Panic), with retained ordered occurrences and origins. Types list admitted categories without counts; union normalization removes duplicate type alternatives, never failure occurrences. Widening must preserve all occurrences and origins. [LP-0010 r1](lite://doc/proposals/LP-0010-outcome-extraction-and-exhaustion) makes a completely recovered expression an ordinary T when no possible failure remains on continuing paths. This is not automatic extraction of an arbitrary successful Result instance. Postfix ! supplies T on success and exits outward with remaining failures otherwise. Nested Result success payloads stay intact. See [capture and unwrapping](lite://doc/failure-capture-and-unwrapping).

## Continuing-path recovery types

[LP-0015 r1](lite://doc/proposals/LP-0015-early-return-recovery-paths) clarifies that `tmp2 := tmp1 else :ErrB { return 1 }`, for tmp1: T ! (ErrA | ErrB | Panic), has residual T ! (ErrA | Panic) only where the declaration completes. An ErrB match returns 1 from the nearest function/closure instead of initializing tmp2. The 1 belongs to that function's success contract; it does not add Int to tmp2's T. Unmatched captured categories in the abandoned expression are not inferred as escaping errors from this return path. Other continuing paths and newly produced failures keep their own outward contracts. See [early-return recovery](lite://doc/expression-recovery#early-function-returns-and-continuing-path-types).

## Capture normalization and explicit inspection

[LP-0016 r1](lite://doc/proposals/LP-0016-recapture-and-warning-policy) permits repeated capture: capture(T ! Es) is T ! (Es | Panic), equal to T ! Es if broad Panic is already a normalized member. This deduplicates type alternatives, never occurrences. Existing outward outcomes preserve all data/identities; nested successful Results retain their layers. An unchanged type does not prove redundant capture, and every warning is suppressible.

[LP-0017 r1](lite://doc/proposals/LP-0017-result-failure-occurrence-patterns) makes .err(e) expose the first failure as F and .err(...es) expose all as [F] for T ! F. Scalar subpatterns test only the first occurrence; no hidden search or automatic original-value mutation is introduced. [LP-0018 r1](lite://doc/proposals/LP-0018-implicit-panics-without-effect-declarations) prohibits checked live-panic effect declarations/inference. A function return annotation containing captured Panic describes literal outcome data, not a live effect projected away by ordinary calls. Newly captured live panics use broad Panic with retained concrete categories. See [Result patterns](lite://doc/result-and-errors#failure-occurrence-patterns) and [implicit panics](lite://doc/panics#no-checked-panic-effect-declarations).

## Major open decisions

Numeric widths and overflow rules; generic syntax and inference; standalone inferred record literal types; the complete generic variance proof system; associated types; literal inference; overload resolution; interface dispatch; higher-order type features; ownership and borrowing; and whether types are first-class compile-time values.

Higher-kinded types, dependent types, unrestricted compile-time evaluation, and dynamic typing are not established requirements.

## Related concepts and references

- [Functions](lite://doc/functions), [Unit](lite://doc/unit), [Option](lite://doc/option), and [Result](lite://doc/result-and-errors).
- [Composition and interfaces](lite://doc/composition-and-interfaces).
- [References](lite://doc/references): Rust, Swift, Kotlin, Odin, and Zig provide comparison points rather than a type-system specification to copy wholesale.
