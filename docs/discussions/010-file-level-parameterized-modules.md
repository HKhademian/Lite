# Topic 010 — File-Level Bare `module` / `module<T, U, V>`

Status: **In Discussion (2026-12-06 — Wave 7 module cluster)**.

## Origin & Motivation

Spawned during [Topic 002 (Module Spreads)](./002-module-spreads.md) when mapping the complete module composition matrix. Today, a `.lt` file is an invisible-brace root module block, so a parameterized module in `solver.lt` must introduce an extra inner name (`pub Solver := module<T, W> { ... };`), forcing callers to write `solver.Solver<Float, 4>`. File-level bare `module<...>` lets a file define **itself** as a parameterized (or explicit) module.

## Decisions Agreed So Far

1. **Both F1 (braced) and F2 (brace-free header) coexist peacefully with zero ambiguity:**
   - **F2 (brace-free file header):**
     ```lite
     // solver.lt
     module<T: Type, W: Int>;

     pub State := record { data: [T; W]; };
     pub solve := fn(s: State): Int { ... };

     io := import "core/io";
     ```
     Must appear at the **very top of the file** (first declaration after leading comments/whitespace); the entire file body is the module body.
   - **F1 (braced file module):**
     ```lite
     // solver.lt
     module<T: Type, W: Int> {
         pub State := record { data: [T; W]; };
         pub solve := fn(s: State): Int { ... };
     };

     /* Private file-level imports/helpers sit cleanly outside <T, W> */
     io := import "core/io";
     ```
     (Also admits non-generic `module { ... };` at file root.)
2. **No `pub` on file-level bare `module`:** `pub` is forbidden on both F1 and F2 because there is no non-`pub` case — a file-level bare `module` *is* the file's exported module.
3. **At most one per file; illegal in inner blocks:** Two F1s, two F2s, or F1 + F2 in the same file is a comptime error. Ordinary named inner modules (`[pub] Sub := module[<...>] { ... };`) and spread helper islands (`[pub] ...module { ... };`) remain valid inside either.
4. **Coexistence under F1:** Private file-level `import`s and private helpers outside `module<...> { ... };` are visible inside via normal parent → child scoping; any other `pub` declaration outside the block is a comptime error.

## Open Questions (Remaining)

1. **Instantiation at import site:** Keep instantiation strictly `solverT := import "./solver"; s := alias solverT<Float, 4>;` / `pub ...solverT<Float, 4>;`, **or** also allow 1-step `import "./solver"<Float, 4>` / `pub ...import "./solver"<Float, 4>;`?
2. **Applicative memoization & uninstantiated errors:** Confirm memoization by `(canonicalFilePath, canonicalComptimeArgs)` (matching named `module<...>`) and comptime error if accessed/destructured/spread without supplying `<...>`.
