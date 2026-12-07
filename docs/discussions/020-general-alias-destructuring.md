# Topic 020 — General `alias` Destructuring, Place Aliasing & Unified `as` Destructuring

Status: **Locked & Amended (2026-12-07)**.

## Origin & Motivation

Split out from [Topic 016](./016-export-only-visibility-and-alias-destructuring.md) and expanded during owner design review to uphold the **First Rule of Thermo-Lite-Dynamics** (one unified destructuring grammar & parser path across the entire language — zero per-feature copy-paste code):

1. **Fragmented destructuring support:** Previously, `{ A, B } := ...` worked only on `import "..."` and Wave 11's `comptime if/match` returning a module ([Topic 017](./017-comptime-if-returning-modules.md)), excluding local module bindings, submodules (`m.sub`), parameterized module instantiations (`solver<Float, 4>`), `M: Module<Contract>`, enums (`Color`), static type/metatype scopes (`Int`, `Type<Int>`), and runtime value/place aliasing (`{ addAddress, name, age } := alias u;`).
2. **Duplicate / inconsistent rename syntax (`{ Local = Orig }` vs. `{ Orig as Local }`):** Imports accepted both `{ Local = Orig }` and `{ Orig as Local }`, while record copy-destructuring and `match` patterns used destination-first `{ Local = Orig }` (`docs/aggregate-patterns.md`). Purging destination-first `=` from all destructuring makes `=` exclusively record *construction* (`User { age = 18 }`) and **`as` exclusively destructuring/extraction** (`{ age as years }`) everywhere in Lite.

---

## Locked Specification

### 1. One Unified `{ ... }` Destructuring Grammar Everywhere (`target as local` & `target { ... }`)

Every `{ ... }` destructuring construct in Lite — **`import`**, **compile-time `alias`**, **runtime value/place `alias`**, **value-copy record destructuring**, and **`match` record patterns** — shares **one** uniform grammar and compiler parser/resolution pipeline:

- **Same-name binding:** `field` *(shorthand for `field as field`)*
- **Rename / pattern extraction (`source as target`):**
  - Imports & `alias`: `Orig as Local` (`{ Resumable as IntrResumable }`, `{ age as userAge }`)
  - Copy destructuring & `match` patterns: `field as pattern` (`{ age as years }`, `{ age as years: Int }`, `{ age as _ }`, `{ owner as .Some(user) }`, `{ position as (x, y) }`, `{ verified as true }`)
  - Existing `{ age: Int }` (typed same-name shorthand) and `{ age == expected }` (equality shorthand) remain valid; `:` is never used for nesting.
- **Nested destructuring (`member { ... }`):**
  - `member { ... }` *(shorthand for `member as { ... }`; no colon `:` so it never collides with type tests)*:
    - `{ sub { A, B as C } } := alias myMod;` / `{ sub { A } } := import "./mod";`
    - `{ profile { name, email as mail } } := alias u;`
    - `{ contact { email, verified as true } } := value;`
- **Purge legacy destination-first `{ Local = Orig }` and named-tuple `(left = l, = r)` everywhere:**
  - Retire `{ Local = Orig }`, `{ =Orig }`, `{ pattern = field }`, and named-tuple `(left = l, = r) := stored` across imports, record destructuring, tuple destructuring, and `match` patterns, migrating every site cleanly to `target as local/pattern` / `member { ... }` (`(l as left, r as right) := stored`, `(l, r as right) := stored`).
  - `{ field = expr }` and `(field = expr)` now mean **construction / assignment only** across 100% of Lite — zero visual or parser confusion with destructuring.
  - **Nominal & headless `RecordPat` in `match`:** Support both headless `{ name, age as years }` and optional nominal `Student { name, age as years }` on `ExprKind.RecordPat` (including matching union arms like `Student | Teacher`).

### 2. Universal Symbol & Place Aliasing (`alias <Target>` & `[pub] { ... } := alias <Target>;`)

Building directly on [Topic 007 (Universal `alias` Transparency)](./007-universal-alias-transparency.md), `alias` destructuring is **pure 1-to-1 symbol/place-level lexical aliasing** with zero special cases:

```lite
[pub] { A, B as C, sub { D, E as F } } := alias <Target>;
// ≡
[pub] A := alias <Target>.A;
[pub] C := alias <Target>.B;
[pub] D := alias <Target>.sub.D;
[pub] F := alias <Target>.sub.E;
```

- **Zero-use / exact-use law ("no use, no consequence"):**
  - An unused alias evaluates nothing, borrows nothing, and has zero runtime cost.
  - Every use of an aliased name behaves **100% identically to writing the full canonical target expression directly at that use site**.
  - In particular, aliasing an indexed place (`u := alias users[1000];` or `{ name, age } := alias users[1000];`) evaluates `users[1000]` at each use site — exact same cost & semantics as writing `users[1000].name` / `users[1000].age` directly, with **zero hidden copies and zero dangling pointers even if `users` reallocates between uses**!
- **Allowed `<Target>` forms (both single `x := alias <Target>;` and destructured `[pub] { ... } := alias <Target>;`):**
  1. **Any compile-time namespace** addressable via `<Target>.Member`:
     - Modules: local `myMod`, submodules `m.sub`, parameterized instantiations `solver<Float, 4>`, module parameters `M: Module<Contract>`, `import "./path"`, `import "./path"<Args>`, `comptime if/match/{ ... }` returning a module, inline `module { ... }`.
     - Types & metatypes: enums (`{ Red, Green as G } := alias Color;`), static type ops/constants (`{ parse, MAX as INT_MAX } := alias Int;`), and `Type<T>` reflection (`{ bitSize, byteSize } := alias Type<Int>;`).
     - Valid at **both** module top-level (with optional `pub` re-export per Topic 007 §3) and inside local function/block scopes!
  2. **Any runtime addressable place path** (fields, properties, sugarable methods, and indexed places):
     - Named bindings & nested paths: `u`, `u.profile`, `self.cfg`, `users[1000]`, `users[i]`, `matrix[r][c]`.
     - Single place aliases work via the exact same rule: `userAge := alias u.age;`, `addAddr := alias u.addAddress;`, `slot := alias users[1000];`.
     - **Member kinds on runtime places:** fields (`name = "Alice"`, `age += 1`), properties (`len` ≡ `u.len`), and sugarable methods (`mut addAddress(addr)` ≡ `mut u.addAddress(addr)`, `getName()` ≡ `u.getName()`).
     - **Permissions & NLL safety (zero upgrades):** Inherits exact permissions of `<Target>` (immutable `u` rejects `age += 1` and `mut addAddress(...)`; disjoint borrows `swap(mut name, mut age)` pass while overlapping borrows `swap(mut name, mut u)` are caught automatically by existing NLL via lexical expansion).
- **Explicit `alias` vs. value-copy distinction:**
  - `{ name, age } := u;` → **value-copy** destructuring (copies field values out of `u`).
  - `{ addAddress, name, age } := alias u;` → **zero-copy lexical aliasing** directly to `u`'s members.
  - Existing `{ A, B as C } := import "..."` and `{ A, B as C } := comptime ...` continue working with or without `alias` (and also accept `alias`: `{ A } := alias import "./solver"<Float, 4>;`).
- **Wildcard spread aliasing (`[pub] { ... } := alias <Target>;` & `[pub] { name as userName, secret as _, ... } := alias <Target>;`):**
  - Unifies wildcard lexical spreading directly inside the **exact same `{ ... } := alias <Target>;` grammar** across any compile-time namespace or runtime addressable place in any block or module scope (Jai `using` / Pascal `with`, made 100% safe by Law 0 + lexical aliasing):
    - **1. Named alias:** `[pub] u := alias <Target>;`
    - **2. Selective / renamed / nested deconstruct:** `[pub] { name, age as userAge, profile { email as mail } } := alias <Target>;`
    - **3. Full deconstruct expand:** `[pub] { ... } := alias <Target>;` — aliases every visible field, property, and sugarable method of `<Target>` into the current scope (`age += 1` ≡ `users[10].age += 1`; zero-use = zero cost, zero copies, zero dangling pointers!).
    - **4. Combined rename/skip + expand:** `[pub] { name as userName, secret as _, ... } := alias <Target>;` — explicitly renames or skips (`as _`) specific members while spreading all remaining visible members (cleanly resolving Law 0 collisions without abandoning the spread!).
  - **No `... :=`, `...u :=`, or `{ ... } as u :=` special forms:** Whenever both a named alias `u` and spread members are needed, write two unambiguous lines (`u := alias users[10]; { name as userName, ... } := alias u;`) — zero ambiguity between `u.userName` vs. local `userName`. *(The only extra feature in record copy/pattern destructuring is optional record-type heads / named rest in value patterns.)*
  - **Explicit `alias` required for `{ ... }` spread, named refs, and runtime places (Wave 16.5 Confirmations):**
    - Direct compile-time module constructors (`import "..."`, `module { ... }`, `comptime if/match/{ ... }`) allow `[pub] { ... } := <expr>` with or without `alias`.
    - ALL runtime places AND named module/type references strictly require explicit `alias` (`{ ... } := alias users[10];`, `{ ... } := alias subMod;`, `{ ... } := alias Color;`; bare `{ ... } := users[10];` is a compile error).
    - **Generative `distinct` modules:** Require fully named `distinct` binding + explicit `alias` unpack (`pub left := distinct import "./d_counter"; pub { ... } := alias left;`) — direct `{ ... } := distinct <Target>;` is **not** allowed for now.
  - **Law 0 scope & `pub` top-level place-alias boundary:**
    - Law 0 checks explicit current-module declarations/imports + enclosing lexical scopes (skipping implicit `$preload.lt` unless shadowed in the module) and is eager across sibling spreads.
    - Private/script top-level runtime place aliases are allowed; `pub` aliases are restricted to compile-time namespaces and named module globals (`pub g2 := alias g;`), with `pub` field/indexed aliases pointing authors to `pub property`.
  - **Unification & Hard PURGE of [Topic 002](./002-module-spreads.md) legacy module-spread syntax:**
    - **HARD PURGE (zero dual-parsing / zero compatibility shims):** Completely remove `[pub] ...sub;`, `[pub] ...sub := alias other;`, `[pub] ...sub := import "./sub";`, `[pub] ...sub := module { ... };`, `[pub] ...import "./sub";`, `[pub] ...module { ... };`, and `[pub] ...comptime if ...;` from the parser, checker, formatter, tests, stdlib, and docs — migrating every site to the ONE unified `[pub] { ... } := [alias] <Target>;` grammar (`[pub] { ... } := alias subMod;`, `[pub] { ... } := module { ... };`, `[pub] { ... } := comptime if ...;`).
    - *(Only `record { ...base; }` / `interface { ...Reader; }` schema embedding and `pub import "path";` export-only re-barrel remain outside `{ ... } := ...`.)*
    - Likewise **HARD PURGE** `{ Local = Orig }`, `{ =Orig }`, and `{ pattern = field }` across imports, record destructuring, and `match` patterns (zero dual-parsing!).
- **Rejected targets (Topic 007 §4 preserved):**
  - Pure non-place computed rvalue expressions (`alias (a + b)`, `alias getUser()`) remain compile-time errors.
  - Duplicate bindings in the same scope remain Law 0 compile-time errors.
  - External module/type destructuring exposes `pub` members only (`{ hidden } := alias otherMod;` → compile error).

---

## Examples

### Valid

```lite
// 1. Compile-time namespaces (module, generic module, enum, static type, Type<T>)
pub { Resumable as IntrResumable, sub { A, B as C } } := alias myMod;
{ solve, step as nextStep } := alias import "./solver"<Float, 4>;
{ Red, Green as G } := alias Color;
{ bitSize, byteSize } := alias Type<Int>;

// 2. Runtime value/place destructuring alias (fields, properties, sugarable methods, nested!)
mut u: User;
{ addAddress, age as userAge, profile { name, email as mail } } := alias u;

mut addAddress(addr);        // ≡ mut u.addAddress(addr)
name = "Alice";              // ≡ u.profile.name = "Alice"
mail = "a@b.c";              // ≡ u.profile.email = "a@b.c"
userAge += 1;                // ≡ u.age += 1

// 3. Indexed place alias (zero dangling pointers, zero unused evaluation!)
{ name as topName, age as topAge } := alias users[1000];
mut users.pushBack(newUser); // reallocates `users` safely!
topAge += 1;                 // ≡ users[1000].age += 1 (re-indexes cleanly, no UB!)

// 3b. Wildcard spread aliasing (`{ ... } := alias` and combined rename/skip + `...`)
{
    { ... } := alias users[10];   // aliases all visible fields, properties & sugarable methods of users[10]
    age += 1;                     // ≡ users[10].age += 1 (only touched members are evaluated!)
    mut addAddress(addr);         // ≡ mut users[10].addAddress(addr)
}
{
    u := alias users[10];         // need BOTH `u` and spread? Two crystal-clear lines!
    { ... } := alias u;
    age += 1;
    logUser(u);
}
{
    name := "outer";
    { name as userName, secret as _, ... } := alias users[10]; // resolves Law 0 collision with outer `name` & skips `secret`!
    age += 1;
    io.outputLine(name, userName);
}
{
    { ... } := alias Color;       // compile-time enum spread in local block (Red, Green, Blue)
}

// 4. Unified `as` & `member { ... }` in value-copy destructuring & `match` patterns
{ name, age as years, contact { email, verified as true } } := student;
match res {
    Student { name, owner as .Some(user), position as (x, y) } { ... }
    _ { ... }
}
```

### Compile-Time Errors

```lite
_ := fn(u: User) {                    // immutable u
    { age, addAddress } := alias u;
    age += 1;                         // ERROR: cannot mutate immutable `u.age`
    mut addAddress(addr);             // ERROR: `u` is not mutable
};
{ x } := alias (a + b);              // ERROR: cannot alias computed rvalue expression
{ ... } := users[10];                // ERROR: wildcard spread requires explicit `alias`
... := alias users[10];              // ERROR: use `{ ... } := alias users[10];`
{ hidden } := alias otherMod;        // ERROR: `otherMod` has no public export `hidden`
{ years = age } := student;          // ERROR: legacy `local = field` syntax retired (use `{ age as years }`)
{ Local = Orig } := import "./m";    // ERROR: legacy `local = orig` syntax retired (use `{ Orig as Local }`)
```

## Verification Gate

- Single shared `{ ... }` destructuring grammar (`field`, `field as target/pattern`, `field { ... }`) in `parser.lt`, `formatter.lt`, `docgen.lt`, and `lsp.lt` across `import`, `alias`, value-copy destructuring, and `match` patterns.
- Zero remaining `{ Local = Orig }` / `{ pattern = field }` destructuring syntax in `lib/`, `tools/`, `samples/`, `tests/`, or public `docs/` (with targeted migration diagnostic pointing to `as`).
- End-to-end 3-backend tests (C11, Direct `.wasm`, LiteVM) covering:
  - Module, submodule, `M: Module<C>`, `import "..."<Args>`, `comptime if`, enum, static type, and `Type<T>` `alias` destructuring (top-level `pub` + local block scope).
  - Single, nested, and wildcard spread (`{ ... } := alias`, `{ a as b, c as _, ... } := alias`) runtime place aliases (`u`, `u.profile`, `users[1000]` across `List.pushBack` reallocation), unused alias zero-evaluation, field/property/sugarable-method calls (`mut addAddress(...)`), Law 0 outer-scope collision diagnostics, NLL borrow checks (`swap(mut name, mut age)` OK vs `swap(mut name, mut u)` rejected), and permission preservation.
  - Standing Topic 025 gate: small-step runnable example in `language/examples/` + progressive doc/tour update.
