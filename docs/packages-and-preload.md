# Packages and preload

Status: **package-local `$preload.lt` isolation and explicit-only owner loading implemented (checkout-root empty [$preload.lt](lite://repo/$preload.lt) governs Lite's own sources with explicit imports, while [lib/$preload.lt](lite://repo/lib/$preload.lt) remains the user/playground default fallback exporting `type/scalar`, `type/collection`, `type/option`, `type/error`, `type/formattable`, `type/lifecycle`, and `type/resumable`)**. See [modules and imports](lite://doc/modules-and-packages) for source syntax and visibility.

## Package contents

The proposal includes a manifest for metadata and dependency declarations, a lockfile for exact resolved versions, and file-based modules. Manifest format, package identity, version constraints, registries, offline use, and reproducibility rules remain open.

Implicit arbitrary module initialization and package installation scripts were discouraged as defaults. This is a design preference, not implemented enforcement.

## Prelude

### Package preload

Implemented with default fallback [lib/$preload.lt](lite://repo/lib/$preload.lt) (`pub import "type/scalar"; pub import "type/collection"; pub import "type/option"; pub import "type/error";`). Built-in primitive and container types (`Unit`, `Never`, `Bool`, `SignedInt*`/`Int*`/`SignedInt`/`Int`, `UnsignedInt*`/`UnsignedInt`/`Nibble`/`Byte`, `Float*`/`Float`, `String`, `Array<T, N>`, `List<T>`, `Map<K, V>`, `Set<T>`, `Slice<T>`, `Rc<T>`, `Simd<T, N>`, `SimdNative<T>`, `SoA<R>`) are declared in `lib/type/*` using `pub Name := distinct[<Params>] #host;` rather than naked compiler intrinsics (`distinct #host` is restricted to host-owned `lib/type/*` and `lib/core/*` modules). By default, `lib/$preload.lt` re-exports `type/scalar` (`Unit`, `Never`, `Bool`, `SignedInt1..64`/`Int1..64`/`SignedInt`/`Int`/`SignedInteger`, `UnsignedInt1..64`/`UnsignedInt`/`Nibble`/`Byte`/`UnsignedInteger`, `Integer`, `Float8..64`/`Float`/`Floating`, `Number`, `String`, `Scalar`), `type/collection` (`Array`, `List`, `Map`, `Set`, `Slice`), `type/option` (`Option`), and `type/error` (`Error`, `ToError`), while `Rc<T>`, `Simd<T, N>`, `SimdNative<T>`, and `SoA<R>` require explicit imports (`type/rc`, `type/simd`, `type/soa`). Removing any name from `$preload.lt` removes its bare resolution in that package. Unannotated integer and float literals default to the active lexical `Int` / `Float` alias in scope (for example, overriding `pub Int := alias Int32;` or `pub Float := alias Float32;` in a package `$preload.lt` narrows unannotated literals in that package while `Int64`/`Float64` remain directly addressable).

Host-provided module declarations in `lib/type/` and `lib/core/` end with explicit `= ... #host;` (`#host;`) rather than a bare bodyless `;` (which is reserved exclusively for `interface` method signatures).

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
module's public names, such as `List`, directly to those root scopes. A bare
`import "type/list";` in the preload makes the names available to the preload
itself. The application and each dependency compile under their own chosen
file. Public signatures preserve the types resolved in the declaring package.

Keep the default preload's directly visible surface small. Every public
name from a module expanded with `pub import` enters each default receiving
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

`String` is declared via `pub String := distinct #host;` in [lib/type/string.lt](lite://repo/lib/type/string.lt) and re-exported through [lib/type/scalar.lt](lite://repo/lib/type/scalar.lt) and [lib/$preload.lt](lite://repo/lib/$preload.lt). Callers that want string constants or helpers without polluting bare names can import `text := import "type/string";` alongside destructured `{ String } := import "type/string";`.

A public operation follows its owning type where that type is visible.
For instance, public operations of `Int` follow `type/int`, and every type, operation, and conformance compiles cleanly without compiler magic when explicitly imported. See
[fresh literals and defaults](lite://doc/types-and-inference#fresh-literals-and-default-types)
for how literals acquire a type.

Implemented preload isolation contracts (verified across TS and C11):

- Without a package override, exports of Lite's `lib/$preload.lt` are available; an empty package `$preload.lt` removes them completely (including for nested modules).
- Without `$preload.lt` fallback (inside an empty-preload package, `$preload.lt` itself, or `lib/core/`), omitted type imports fail cleanly while `type/rc`, `type/simd`, and `type/soa` stay unopened unless imported.
- A preload export is visible inside a receiving module without leaking across unrelated package boundaries; importing that module exposes only what it explicitly publishes, while signatures preserve the declaring package's resolved types.
- Adding, editing, removing, or shadowing a package `$preload.lt` invalidates warm TS and C11 caches cleanly.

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
