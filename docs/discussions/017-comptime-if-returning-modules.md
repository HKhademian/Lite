# Topic 017 — `comptime` Expressions Returning Modules (`Plan 6 V2+`)

Status: **Implemented (2026-12-07 — Wave 11, `e1238468`)**.

## Origin & Motivation

Final remaining item from Deferred Track 1 (`Plan 6 V2+` — after `Module<Contract>` in Wave 5, `module → module` spreads in Topic 002 / Wave 7, file-level parameterized modules in Topic 010 / Wave 7, and generative `distinct` modules in Topic 012 / Wave 9 @ `07d34fc2`). Enables compile-time conditional module selection and construction (over target constants, palettes, bitrates, fonts, difficulties, feature flags, or generic parameters) without any `#ifdef`-style preprocessor and without runtime dynamic module loading.

## Standing Metaprogramming Invariant

- **Explicit `comptime` context required:** Compile-time metaprogramming and module selection **never** happen implicitly in plain runtime `if` / `match` / `loop` / `fn`. All such constructs MUST occur inside an explicit active `comptime` context (`comptime if ...`, `comptime match ...`, `comptime loop ...`, `comptime { ... }`, `comptime op()`, or future `comptime fn ...` in Topic 021).
- Plain `if` / `match` returning a `Module` outside an active `comptime` context is a hard compile-time error.

## Options & Opinions Considered

1. **Identity model on bindings (`I1` vs. `I2`):**
   - Considered `I1` (explicit `alias` / `distinct` required on every module binding, including contract-annotated ones) vs. `I2` (bare `:= comptime ...` defaults to transparent alias).
   - Owner locked **I1** — removing special treatment for `comptime` and preserving ONE universal rule across Lite: *any declaration/assignment binding another module requires explicit `alias` or `distinct` on the binding, never on the condition*.
2. **Dead-branch evaluation & `M1 ∩ M2` verification:**
   - Purely eager checking breaks platform-specific `import`s, `compileError(...)` fallback arms, and target-dependent `TARGET_PTR_BITS` types.
   - Purely lazy checking without tooling risks breaking untaken branches (not just targets — palettes, bitrates, fonts, difficulties!).
   - Owner locked **Lazy normal builds + optional `: Module<Contract>` narrowing + `lite check --exhaustive-comptime` (plus `--target`) + LSP `M1 ∩ M2` surface intersection**.
3. **Computed comptime `import` paths (`Level A` vs. `Level B` vs. `Level C`):**
   - Runtime JS-style dynamic `import(runtimeStr)` (`Level C`) is explicitly rejected.
   - Under the First Rule of Thermo-Lite-Dynamics, owner confirmed supporting **both** static string literal `import "./path"` (full static LSP `M1 ∩ M2` & `--exhaustive-comptime` across all arms) **and** semi-static `comptime String` paths (`import comptime (base + sub)` or `comptime { p := base + sub; import p }`) strictly inside an active `comptime` context, obeying identical `lite.lt` `restrictPaths` & capability rules.
4. **Deferred companion topics split cleanly:**
   - `comptime fn` & compile-time functor programming → queued as Topic 021 (`docs/discussions/021-comptime-fn-and-functor-programming.md`).
   - `comptime module` blocks & compile-time declaration generation → queued as Topic 022 (`docs/discussions/022-comptime-module-blocks.md`).

## Locked Specification

1. **Supported Expressions & Full Composition (Levels 1–3)**
   - Inside an active `comptime` context (`comptime if`, `comptime match`, `comptime { ... }`), expressions may evaluate to any compile-time `Module`:
     - existing module bindings (`wasmBackend`, `M: Module<Contract>`),
     - parameterized module instantiations (`solverT<lanes, Float64>`),
     - `import` expressions (static string literal `import "./path"` or comptime-evaluated `String` path inside an active `comptime` context),
     - inline `module { ... }` blocks,
     - `distinct ...` module expressions,
     - or diverging `compileError("...")` fallback arms.
   - A `comptime` module expression composes uniformly in **every** module position:
     - **Bindings** (with explicit `alias` / `distinct` — see §2),
     - **Module spreads** (`[pub] ...comptime if ...;` — giving conditional declarations inside any file or module for free with zero new declaration-level syntax!),
     - **Generative clones** (`store := distinct comptime if ...;`),
     - **Generic `<...>` module arguments** (`App := Engine<comptime if DEBUG { debugLog } else { noopLog }>;`),
     - **Destructuring** (`[pub] { open, close } := comptime if ...;`).

2. **Explicit `alias` / `distinct` Binding Rule (I1 — Zero Special Cases)**
   - Any declaration binding a `comptime`-evaluated `Module` (or `Type`) to a name MUST specify explicit `alias` (same canonical identity, Topic 007) or `distinct` (fresh generative copy-paste clone, Topic 012) on the **binding** (including contract-annotated bindings using `=`):
     - `backend := alias comptime if TARGET_OS == "wasm" { wasmBackend } else { nativeBackend };`
     - `backend: Module<Backend> = alias comptime if TARGET_OS == "wasm" { wasmBackend } else { nativeBackend };`
     - `store := distinct comptime if USE_MEM { memStore } else { diskStore };`
     - `store: Module<Store> = distinct comptime if USE_MEM { memStore } else { diskStore };`
   - Bare `backend := comptime ...;` and `backend: Module<Backend> = comptime ...;` (missing `alias` / `distinct`) are **compile-time errors**.
   - Non-binding inline module positions (`pub ...comptime ...;`, `App<comptime ...>`, `{ a, b } := comptime ...;`) require no `alias` — matching `pub ...m1;` and `App<m1>`.

3. **Lazy Evaluation, `: Module<Contract>` Narrowing, LSP `M1 ∩ M2`, & `--exhaustive-comptime`**
   - **Normal compilation (`lite build` / `lite check`):** Strictly **lazy**. Evaluate the `comptime` condition first; untaken branches are syntax-parsed only — never imported, typechecked, instantiated, or lowered.
   - **Contract-annotated (`backend: Module<Backend> = alias comptime ...;`):** Verifies the taken branch satisfies `Module<Backend>` (Topic 003) and **narrows** both compiler and LSP visibility strictly to `Backend`'s `pub` surface (preventing accidental coupling to branch-only extras).
   - **Unannotated (`backend := alias comptime ...;`):**
     - Normal compilation resolves lazily to the active concrete chosen module.
     - **LSP autocomplete & hover:**
       - Inside an uninstantiated generic `module<P>` (where `P` is a placeholder with no active branch yet): intersects the parsed `pub` surfaces of all non-`compileError` syntactic branches (`M1 ∩ M2 ∩ ...`) when unannotated, or uses `Contract` when annotated `: Module<Contract>`.
       - At a concrete active branch: offers `M1 ∩ M2 ∩ ...` as primary portable completions and badges active-branch-only extras (e.g., `only in hardRules` / `only in macosFs`).
     - **Exhaustive check mode (`lite check --exhaustive-comptime`, combinable with `--target`):** Walks all non-`compileError` syntactic branches of every `comptime if` / `comptime match` (whether keyed on target, palette, bitrate, font, difficulty, or feature flag) and verifies each branch against `: Module<Contract>` (when annotated) or every consumer's actual usages (`M1 ∩ M2 ∩ ...`, when unannotated).

4. **`import` Paths Inside Active `comptime` Contexts**
   - Static string literal `import "./path"` works everywhere (normal code and `comptime`), exposing every branch statically for LSP `M1 ∩ M2`, refactoring, caching, and `--exhaustive-comptime`.
   - Semi-static `comptime String` paths (`import comptime (base + sub)` or `comptime { p := base + sub; import p }`) are allowed **strictly inside an active `comptime` context** — still 100% compile-time, zero JS-style runtime dynamic loading, enforcing the exact same `lite.lt` `restrictPaths` & capability grants. When using computed paths, LSP and `--exhaustive-comptime` inspect the active evaluated path (annotate `: Module<Contract>` inside uninstantiated generic `module<P>` if contract completions are desired before instantiation).
   - Runtime `String` paths in `import` remain a hard compile-time error.

## Examples

```lite
// 1. Platform selection with explicit contract narrowing & explicit `alias`
fs: Module<FsContract> = alias comptime match TARGET_OS {
    "linux" | "macos" { import "./fs-posix" }
    "windows"         { import "./fs-win32" }
    _                 { compileError("unsupported OS: " + TARGET_OS) }
};

// 2. Generic module parameterized by user enum (LSP offers M1 ∩ M2 at `colorMap.`)
Renderer := module<P: PaletteKind> {
    colorMap := alias comptime match P {
        .Retro  { retroPalette }
        .Modern { modernPalette }
    };
    pub draw := fn(c: Int): Int { colorMap.mapColor(c) };
};

// 3. Conditional declarations inside a module via spread composition (zero new decl syntax!)
pub ...comptime if TARGET_OS == "wasm" {
    module { pub tick := fn(): Unit { ... }; }
} else {
    module { pub tick := fn(): Unit { ... }; }
};

// 4. Generative distinct clone of comptime-selected module
store: Module<Store> = distinct comptime if USE_MEM { memStore } else { diskStore };

// 5. Semi-static comptime string import (strictly inside active comptime context)
palette: Module<Palette> = alias comptime {
    path := "./palettes/" + PALETTE_NAME;
    import path
};

// 6. Compile-time errors:
// bad1 := if TARGET_OS == "wasm" { wasmMod } else { nativeMod };            // ERROR: requires explicit `comptime`
// bad2 := comptime if TARGET_OS == "wasm" { wasmMod } else { nativeMod };   // ERROR: module binding requires explicit `alias` or `distinct`
// bad3: Module<FsContract> = comptime if true { fsPosix } else { fsWin32 }; // ERROR: module binding requires explicit `alias` or `distinct`
// bad4 := alias import runtimePath;                                         // ERROR: `import` path must be static literal or active `comptime String`
```

## Follow-Up Topics Spawned

- Topic 021 (`docs/discussions/021-comptime-fn-and-functor-programming.md`): `comptime fn` & compile-time functor programming.
- Topic 022 (`docs/discussions/022-comptime-module-blocks.md`): `comptime module` blocks & compile-time declaration generation.
