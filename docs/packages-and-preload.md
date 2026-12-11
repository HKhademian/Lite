# Packages and preload

Status: **package-local `$preload.lt` isolation, parameterized `pub default Concrete as Interface;` sugar/literal bindings, and symmetric manifest `restrictPaths`/`grants` access policies implemented (checkout-root [$preload.lt](lite://repo/$preload.lt) declares `pub default` bindings with private imports so Lite's own sources keep explicit type imports, while [lib/$preload.lt](lite://repo/lib/$preload.lt) remains the user/playground default fallback exporting standard types, literal/sugar interfaces, and `pub default` bindings)**. See [modules and imports](lite://doc/modules-and-packages) for source syntax and visibility.

## Package contents

The proposal includes a manifest for metadata and dependency declarations, a lockfile for exact resolved versions, and file-based modules. Manifest format, package identity, version constraints, registries, offline use, and reproducibility rules remain open.

Implicit arbitrary module initialization and package installation scripts were discouraged as defaults. This is a design preference, not implemented enforcement.

## Prelude

### Package preload

Implemented with default fallback [lib/$preload.lt](lite://repo/lib/$preload.lt) (`pub import "type/{attrs,collection,error,formattable,indexable,iterable,lifecycle,literal,option,resumable,scalar,sugar,syncable}";` + 17 non-colliding `type/meta` exports: `AwaitCarrier`, `AwaitOutput`, `Distinct`, `Enum`, `EnumValue`, `FieldOf`, `FieldType`, `Function`, `InlineMode`, `Interface`, `MapFields`, `Module`, `Record`, `Tuple`, `Type`, `Union`, and `fieldOffset` + 22 `pub default Concrete as Interface;` bindings: 13 literal defaults and 9 type-sugar defaults). All compiler-internal `#intrinsic(.X)` backing types and hooks live exclusively in the zero-external-import [`lib/lite/intrinsic/`](lite://repo/lib/lite/intrinsic) namespace (`lib/internal/` retired), governed symmetrically by `restrictPaths` and `grants` (`IntrinsicDecl`, `IntrinsicImport`, `ExternFfi`, `PluginIntrinsic`) in [`lib/lite.lt`](lite://repo/lib/lite.lt) (the same manifest access-control mechanism available to every user project). Public built-in types (`Unit`, ratified `Never`, `Bool`, `SignedInt*`/`Int*`/`SignedInt`/`Int`, `UnsignedInt*`/`UnsignedInt`/`Nibble`/`Byte`, `Float*`/`Float`, `String`, `Array<T, N>`, `List<T>`, `Map<K, V>`, `Set<T>`, `SliceView<T>`, `SliceMut<T>`, `RangeExclusive`, `RangeInclusive`, `RangeFrom`, `RangeToExclusive`, `RangeToInclusive`, `RangeFull`, `Rc<T>`, `Simd<T, N>`, `SimdNative<T>`, `SoA<R>`, `Init`/`Move`/`Copy`/`Drop`, `Coro`/`Gen`/`Task`/`Flow`, `AwaitCarrier`/`AwaitOutput`/`Type`/`Enum`/`EnumValue`/`Record`/`Tuple`/`Union`/`Distinct`/`Function`/`Interface`/`Module`/`InlineMode`/`FieldOf`/`FieldType`/`MapFields`) are exposed as 100% pure-Lite wrappers, records, or re-exports in `lib/type/` (zero `#intrinsic` outside `lib/lite/intrinsic/`).

#### Parameterized `default ... as ...` sugar bindings

Unconstrained literals (`"hello"`, `42`, `3.14`, `true`, `[1, 2, 3]`, `["k" = v]`, `0..10`, `0..=10`, `0..`, `..10`, `..=10`, `..`) and type-position sugars (`[T; N]`, `[T]`, `[mut T]`, `T?`, `T!`, `panic`, `gen`, `task`, `flow`) resolve strictly through active `default` bindings in module scope or `$preload.lt` (with optional explicit `<...>` header for parameter defaults/bounds, parameter inference + reordering/currying such as `pub default MySpecialArray<N, T, ArenaAllocator> as ArraySugar<T, N>;`, and static conformance checking):

```text
pub default Bool as BoolLiteral;
pub default Int as IntegerLiteral;
pub default Float as FloatingLiteral;
pub default String as StringLiteral;
pub default Array<T, N> as ArrayLiteral<T, N>;
pub default List<T> as ListLiteral<T>;
pub default Map<K, V> as MapLiteral<K, V>;
pub default RangeExclusive as RangeExclusiveLiteral<Int>;
pub default RangeInclusive as RangeInclusiveLiteral<Int>;
pub default RangeFrom as RangeFromLiteral<Int>;
pub default RangeToExclusive as RangeToExclusiveLiteral<Int>;
pub default RangeToInclusive as RangeToInclusiveLiteral<Int>;
pub default RangeFull as RangeFullLiteral;

pub default Array<T, N> as ArraySugar<T, N>;
pub default SliceView<T> as SliceViewSugar<T>;
pub default SliceMut<T> as SliceMutSugar<T>;
pub default Option<T> as OptionSugar<T>;
pub default<T, E = Error> Result<T, E> as ResultSugar<T, E>;
pub default Panic as PanicSugar<String>;
pub default<Y, R = Unit> Gen<Y, R> as GenSugar<Y, R>;
pub default Task<R> as TaskSugar<R>;
pub default<Y, R = Unit> Flow<Y, R> as FlowSugar<Y, R>;
```

Under `--no-preload` (or a custom `$preload.lt` omitting a binding), explicitly annotated/constrained literals (`x: MyStr = "hello"`) continue to work cleanly while unconstrained literals emit a clear diagnostic asking for an explicit type annotation or `default` binding — zero secret stdlib fallback. Module-local `default` overrides apply strictly to their declaring module without leaking across sibling modules.

Host OS/environment bindings in `lib/core/` and `lib/external/` use declarative `#extern("lite_host", "...")` (or `#extern`) rather than `#intrinsic` or bare bodyless `;` (which is reserved for `interface` method signatures).

The reserved source file `$preload.lt` configures preloaded module names for a package.
Resolve it independently for each package:

1. If the package supplies a `$preload.lt` in its sources (walking up to the package/project root), use that file.
   An empty `$preload.lt` completely suppresses fallback (for example, Lite's own checkout-root [$preload.lt](lite://repo/$preload.lt), so compiler, `lib/`, `tools/`, and `site/` sources compile with explicit imports only).
2. Otherwise, when outside a package root overriding it, use Lite's shipped [lib/$preload.lt](lite://repo/lib/$preload.lt) fallback (which stays active for user projects and playground buffers).
3. Inside `lib/type/` primitive owner modules, preload zero modules (`lib/core/` and `$preload.lt` themselves skip preload injection and still require explicit type imports).

Built-in owner modules load strictly on demand through explicit imports (`coreOwnerRels` and eager implicit owner loading are removed, so specialized owners such as `type/rc`, `type/simd`, and `type/soa` remain unopened unless imported).

The package file's sole role is to replace the default preload. The selected
file's public symbols enter the package's source-file root scopes as private
imports. For example, `pub import "type/list";` in the preload exposes the
module's public names, such as `List`, directly to those root scopes without injecting them into the preload file's own local scope. A private
`list := import "type/list";` or `{ List } := import "type/list";` in the preload makes names available to the preload
itself without re-exporting them. The application and each dependency compile under their own chosen
file. Public signatures preserve the types resolved in the declaring package.

Keep the default preload's directly visible surface small. Every public
name from a module re-exported with `pub import` enters each default receiving
module or script scope. For instance, expanding `type/string` directly would
introduce the bare name `UNICODE_REPLACEMENT_CHAR` everywhere that preload
applies. Prefer a small export surface for modules expanded directly. For a
broader API, export one alias:

```text
pub text := import "type/string";
```

Receiving modules and scripts then use `text.UNICODE_REPLACEMENT_CHAR`.
The alias occupies one name in each scope, and the module's public API stays
under it.

`String` is declared via `pub String := distinct c.RawString;` in [lib/type/string.lt](lite://repo/lib/type/string.lt) (wrapping [`lib/lite/intrinsic/containers.lt`](lite://repo/lib/lite/intrinsic/containers.lt)) and re-exported through [lib/type/scalar.lt](lite://repo/lib/type/scalar.lt) and [lib/$preload.lt](lite://repo/lib/$preload.lt). Callers that want string constants or helpers without polluting bare names can import `text := import "type/string";` alongside destructured `{ String } := import "type/string";`.

A public operation follows its owning type where that type is visible.
For instance, public operations of `Int` follow `type/int`, and every type, operation, and conformance compiles cleanly without compiler magic when explicitly imported. See
[fresh literals and defaults](lite://doc/types-and-inference#fresh-literals-and-default-types)
for how literals acquire a type.

Implemented preload isolation contracts (verified across Native C11, Direct `.wasm`, and LiteVM):

- Without a package override, exports of Lite's `lib/$preload.lt` are available; an empty package `$preload.lt` removes them completely (including for nested modules).
- Without `$preload.lt` fallback (inside an empty-preload package, `$preload.lt` itself, or `lib/core/`), omitted type imports fail cleanly while `type/rc`, `type/simd`, and `type/soa` stay unopened unless imported.
- A preload export is visible inside a receiving module without leaking across unrelated package boundaries; importing that module exposes only what it explicitly publishes, while signatures preserve the declaring package's resolved types.
- Adding, editing, removing, or shadowing a package `$preload.lt` invalidates warm compiler caches cleanly.

## Separately compiled libraries and runtime agreement

User direction, 2026-11-17: compile-time type/form compatibility must agree with
the runtime value contract when separately compiled Lite components exchange
values through a compatible library boundary. This includes the shared union
Kind mapping; other public types and calls need their own representation,
transfer and lifetime contracts. Source-level compatibility alone cannot
silently make mismatched runtime representations compatible.

The intended future workflow supports independently compiled, linkable
Lite-written libraries consumed as Lite components without requiring consumers
to import implementation source, compile everything together, or redesign the
public interface as a C FFI boundary. Internal use of a C backend is not ruled
out. The binary compatibility scope across targets, compilers, versions and
library revisions still needs an explicit contract; this is not a promise of
unlimited compatibility.

Independent library and consumer compilations must establish consistent
meanings and mappings under their shared representation contract; correctness
cannot depend on all library implementation sources participating in one
compiler invocation. Cross-target representation and version policy remain
separate design questions.

The user's possible `.c`, `.h`, `.so`, `.a`, and `.lth` outputs illustrate a
future separately compiled library workflow; `.lth` and the import/link format
are not selected or implemented by this direction. Handling external data and
incompatible interfaces, target ABI, versioning, validation, ownership and
calling conventions remain open. See the [library compatibility investigation](lite://repo/research/investigations/language-review/separate-library-value-compatibility.md).

See [module import stages](lite://doc/compiler/module-import-stages#known-gap-in-explicit-module-imports) for the compiler gap.
