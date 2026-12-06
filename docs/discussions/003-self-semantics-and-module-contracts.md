# Topic 003 — `Self` Semantics on Plain `interface` Used as `Module<Contract>`

Status: **Locked & Reported to Coordinator (2026-12-06, scheduled for Wave 7)**.

## Origin & Motivation

Wave 5 (`Plan 12 Stage S4.4`) dropped a separate `module interface` keyword and reused plain `interface` for `Module<Contract>` constraints, temporarily adding a rough V1 guard rejecting `Self` value receivers on module contracts (`docs/composition-and-interfaces.md:146`). This topic settles the permanent, zero-special-cases semantics of `Self` and audits illegal `self` checks.

## Repo Ground Truth & Flaws Found

Audit of `lib/lite/compiler/check.lt:3591-3628` uncovered three concrete bugs/flaws in V1:

1. **Illegal lowercase `self` name check (`check.lt:3598`):**
   ```lite
   isSelfRecv := fp.name == "self" or (fp.typeId >= 0 and ifFldM.types[fp.typeId].kind == .SelfType);
   ```
   Checking `fp.name == "self"` is illegal in Lite: lowercase `self` is an ordinary identifier with zero special meaning — a module function with parameter `self: Int` was wrongly rejected.
2. **Incomplete `Self` value check:** V1 only checked the *first* non-type parameter, letting `fn(a: Int, b: Self)`, `fn(): Self`, `pub ZERO: Self`, and `Option<Self>` slip through and resolve `Self` to `TY_ANY` (because line 3618 passed `selfTyId = -1`).
3. **Unresolved `Self.Member` & unchecked associated bounds:** Passing `selfTyId = -1` prevented `Self.Handle` / `Self.WIDTH` from resolving to `M.Handle` / `M.WIDTH`, and line 3616 skipped validating associated `Type<Bounds>` and `Module<Bounds>` constraints on `M`'s exports.

## Options & Opinions Considered

- **Lowercase `self`:** Owner stated unequivocally:
  > *"`self` is a name like any other name with no meaning in Lite anymore. Any checks for this are illegal; any enforcement of using it or giving it implicit meaning is illegal."*
- **Nature of `Self`:** Owner defined `Self` from first principles:
  > *"`Self` has no meaning other than reference to the contextual target it is working with — it is an alias-like reference, with automatic consequences for ALL occasions (`M`, `I`, `T`, `E`, `U`, …), everywhere, everything."*
- **Default method bodies on `interface` used as `Module<Contract>`:** Considered Option A (reject/ignore defaults on modules) vs. Option B (allow valid static defaults via the exact same `Self` → `M` substitution). Under the owner's zero-special-cases mandate (*"I insist ANY special cases must be downed and preferably purged"*), **Option B** follows automatically with zero special-casing.
- **Standing architectural mandate:** Owner reinforced that Lite has explicit `#intrinsic` for compiler hooks so even core types have **zero hidden magic** — everything works by general automatic rules.

## Locked Specification

1. **Universal Law — `Self` = Contextual `alias` Everywhere**
   - `Self` has no per-kind special semantics: it is a transparent contextual `alias` to the bound target everywhere (`record`, `enum`, `distinct`, `interface`, `union`, `module`, generic specializations, etc.).
   - `ObjectType.operation := fn(anyName: Self, ...)` is literally identical to `ObjectType.operation := fn(anyName: ObjectType, ...)`, and `obj.operation(...)` is pure sugar for `ObjectType.operation(obj, ...)`.

2. **Automatic Consequences on `M: Module<Contract>` (Zero Special Cases)**
   Substituting `Self` → `M` and applying Lite's normal typechecking rules produces every outcome automatically:
   - **`Self` in any runtime value position** (`fn(x: Self)`, `fn(x: mut Self)`, `fn(a: Int, b: Self)`, `fn(): Self`, `ZERO: Self`, `Option<Self>`, `List<Self>`) becomes `M` in a value-type slot → **comptime error** automatically (modules are pure compile-time namespaces with zero runtime representation).
   - **`Self.Member`** (`Self.Handle`, `Self.SubMod.T`, `[Byte; Self.WIDTH]`) becomes `M.Handle`, `M.SubMod.T`, `[Byte; M.WIDTH]` → **valid & strictly typechecked** against `M`'s actual exports (never `TY_ANY`).
   - **`Self` in a compile-time `Module` slot** (e.g. `Helper<Self>`) becomes `Helper<M>` → **valid** automatically.
   - **Associated `Type<Bounds>` & `Module<Bounds>` contract members** (`pub Item: Type<Equatable>;`, `pub Sub: Module<Logger>;`) are validated against `M.Item` / `M.Sub` via normal bound checking.
   - **Interface default method bodies:** Substituted uniformly with `Self` → `M`. Valid static defaults (e.g. `pub helper := fn(): Int { Self.WIDTH * 2 };`) work on `M: Module<Contract>` just like on `T: Type<Contract>`; invalid value-level defaults fail normal typechecking automatically.

3. **Mandatory Compiler Audit & Enforcement Checkup**
   - Audit all of `lib/lite/compiler/` and `docs/` to remove `fp.name == "self"` (`check.lt:3598`) and **every** other leftover check giving lowercase `"self"` special meaning.
   - Purge ad-hoc per-kind `Self` special cases in favor of uniform contextual `alias` substitution.

## Examples

```lite
// Valid Module<Contract> using Self as contextual alias to M
Storage := interface {
    pub Handle: Type;
    pub Item: Type<Equatable>;
    pub WIDTH: Int;
    pub open: fn(path: String): Self.Handle;
    pub close: fn(h: mut Self.Handle): Unit;
    pub buf: fn(): [Byte; Self.WIDTH];
    pub doubledWidth := fn(): Int { Self.WIDTH * 2 }; // valid static default via Self -> M
};

// Invalid on Module<Contract> (automatic error after substituting Self -> M)
Printable := interface {
    pub format: fn(v: Self): String; // COMPTIME ERROR on Module<Printable>: M is a module, not a value type
    pub create: fn(): Self;          // COMPTIME ERROR on Module<Printable>: M is a module, not a value type
};

// Lowercase `self` is an ordinary parameter name (MUST NOT be rejected!)
CounterMod := interface {
    pub step: fn(self: Int): Int;    // VALID: `self` has type Int, not Self
};
```

## Follow-Up Topic Spawned

- [Topic 011 — Full Compiler Zero-Special-Cases Audit](./011-zero-special-cases-compiler-audit.md).
