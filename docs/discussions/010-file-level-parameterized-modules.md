# Topic 010 — File-Level Bare `module` / `module<T, U, V>`

Status: **Locked & Reported to Coordinator (2026-12-06, Wave 7 module cluster)**.

## Origin & Motivation

Spawned during [Topic 002 (Module Spreads)](./002-module-spreads.md) while mapping the complete module composition matrix. Today, a `.lt` file is an invisible-brace root module block, so a parameterized module in `solver.lt` must wrap itself in a named inner declaration (`pub Solver := module<T, W> { ... };`), forcing redundant `solver.Solver<Float, 4>` paths. File-level bare `module<...>` lets a file define **itself** as a parameterized (or explicit) module.

## Options & Opinions Considered

- **F1 (braced `module<...> { ... };`) vs. F2 (brace-free `module<...>;`):** Owner confirmed both coexist peacefully with zero grammar ambiguity (`{` vs. `;`) since a file can have at most one file-level bare module.
- **Top vs. bottom placement for F2:** Owner confirmed `module<...>;` may appear as either the **first** or the **last** declaration in the file (ignoring leading/trailing comments and whitespace), with formatter and linter support to move/enforce placement (`.Preserve` / `.Top` / `.Bottom`) just like top-level `imports` and `fileDoc`.
- **No `pub` keyword on file-level bare `module`:** Owner ruled that `pub` is **forbidden** on both F1 and F2 because there is no non-`pub` case — a file-level bare `module` *is* the file's exported module.
- **Instantiation & `alias` vs. `distinct` symmetry:**
  - Considered `import<T> "path"<...>` vs. symmetric `alias[<T>]` / `distinct[<T>]` on `import "path"<...>`.
  - Owner chose symmetric **`alias` / `distinct`** (no `import<T>` syntax!): `import "modPath"<A, B>` parses identically to `(import "modPath")<A, B>` (`import "modPath"` is the primary module expression and `<...>` is postfix generic application).
  - Bare `mod := mod1;` / `mod := mod2<Int>;` (without `alias` or `distinct`) stays **rejected** to prevent ambiguity between applicative reuse (`alias`) and generative re-instantiation (`distinct`, queued as [Topic 012](./012-distinct-generative-modules.md)).
- **Unused generic parameter `<T>`:** On `alias<T>`, transparent/applicative substitution makes unused `T` a no-op (natural unused-parameter lint warning); on `distinct<T>`, an unused `T` is a valid **phantom parameter** distinguishing `Cache<Users>` from `Cache<Orders>`.

## Locked Specification

1. **Two Coexisting File-Root Forms (No `pub`, At Most One Per File)**
   - **F2 (brace-free file header/footer):** `module<T: Type, W: Int>;` — must be either the **first** or the **last** declaration in the file (comments and whitespace allowed before/after; middle-of-file placement is a comptime error). The whole file is the module body. Formatter & linter support placement enforcement (`.Preserve` / `.Top` / `.Bottom`) alongside `imports` and `fileDoc`.
   - **F1 (braced file module):** `module<T: Type, W: Int> { ... };` (or non-generic `module { ... };`). Private file-level `import`s and private helpers may sit outside the braces and remain visible inside via normal parent → child scoping; any other top-level `pub` declaration outside the braces is a **comptime error**.
   - **Strict guards:**
     - `pub` is **forbidden** on both F1 and F2.
     - At most **one** file-level bare `module` per file (two F1s, two F2s, or F1 + F2 → comptime error).
     - Illegal inside inner `module { ... }` or function blocks (inner anonymous modules must be named `[pub] Sub := module[<...>] { ... };` or helper-island spreads `[pub] ...module { ... };`).

2. **Uniform Instantiation Grammar (Zero `import<T>` Syntax)**
   - `import "modPath"` is a primary compile-time module expression; postfix `<...>` applies generic arguments identically to `(import "modPath")<...>`:
     - Plain import (everyday shorthand for `alias import "modPath"`): `mod1 := import "modWithGeneric";`
     - Two-step: `mod2 := alias<T> mod1<MyType, T, MyVal>;`, `mod3 := alias mod2<Int>;`, `mod4 := distinct mod2<String>;`
     - In-place: `mod5 := alias import "modPath"<MyType, Bool, MyVal>;`, `mod6 := alias<T> import "modPath"<MyType, T, MyVal>;`, `mod8 := distinct import "modPath";`, `mod9 := distinct<T> import "modPath"<MyType, T, MyVal>;`, `mod10 := distinct import "modPath"<MyType, String, MyVal>;`
     - Spread: `pub ...import "modPath"<MyType, Bool, MyVal>;` / `pub ...mod2<Int>;`
   - Bare `mod := mod1;` / `mod := mod2<Int>;` without `alias` or `distinct` is **rejected** at compile time.

3. **Applicative Memoization & Uninstantiated Access Errors**
   - Parameterized file modules follow the exact same applicative memoization rule as named `module<...>`: keyed by `(canonicalFilePath, canonicalComptimeArgs)` so separate importers instantiating `<Float, 4>` share identical module identity, nominal types (`A.State == B.State`), and static storage.
   - Accessing members (`mod1.foo`), destructuring (`{ foo } := import "modWithGeneric"`), or spreading (`...import "modWithGeneric"`) an **uninstantiated** parameterized file module without `<...>` is a **comptime error**.

## Examples

```lite
// solver.lt (F2 — brace-free, top or bottom of file, no `pub`)
module<T: Type, W: Int>;

pub State := record { data: [T; W]; };
pub solve := fn(s: State): Int { ... };

io := import "core/io";
```

```lite
// solver_braced.lt (F1 — braced, private helpers outside <T, W>, no `pub`)
module<T: Type, W: Int> {
    pub State := record { data: [T; W]; };
    pub solve := fn(s: State): Int { ... };
};

io := import "core/io";
```

```lite
// caller.lt
mod1  := import "./solver";
mod2  := alias<W: Int> mod1<Float, W>;
mod3  := alias mod2<4>;
mod5  := alias import "./solver"<Float, 4>;      // identically `alias (import "./solver")<Float, 4>`
pub ...import "./solver"<Float, 4>;

// Comptime errors:
// bad1 := mod2<4>;                               // missing `alias` or `distinct`
// bad2 := mod1.solve;                            // uninstantiated parameterized module
// { solve } := import "./solver";                // uninstantiated parameterized module
```

## Follow-Up Topic Spawned

- [Topic 012 — Generative Module Re-Instantiation (`distinct module`)](./012-distinct-generative-modules.md).
