# Computed Properties

Status: **selected and implemented (Stage O3)** across C11, Direct `.wasm`, and LiteVM.

Computed `property` declarations provide zero-overhead encapsulation over private backing fields and derived geometric, numeric, or state values without requiring boilerplate `getX()` / `setX()` methods.

## Declaration Forms

### Type-Attached Standalone Properties

Attach a computed property to any owned nominal type in its defining module using `Type.prop := property: T { ... };`:

```text
pub Temperature := record {
    kelvin: Float;
};

pub Temperature.fromC := fn(c: Float): Temperature {
    Temperature { kelvin = c + 273.15 }
};

pub Temperature.celsius := property: Float {
    get := fn(self: Self): Float { self.kelvin - 273.15 };
    set := fn(self: mut Self, c: Float): Unit { self.kelvin = c + 273.15; };
};
```

Compact explicit-receiver lambda bindings are supported alongside full `fn(...)` forms (no implicit `self` or `value` injection — every accessor names its receiver explicitly via `:=`):

- `get := (self) { expr };` — inferred `self: Self` receiver (or any chosen parameter name such as `get := (t) { ... };`).
- `set := (self, val) { ... };` — inferred `self: mut Self` receiver and value parameter `val: T`.
- `modify := (self) { ... };` — inferred `self: mut Self` receiver returning `mut T`.

A property may declare `get` only (read-only), `set` only (write-only), or both `get` and `set`.

### Inline Record Properties

Properties may also be declared directly inside a `record` body alongside private backing fields (with either `:` or `:=`), following the same `pub`/private visibility rules as ordinary record fields:

```text
pub Account := record {
    rawBalance: Int;
    pub balance: property: Int {
        get := (self) { self.rawBalance };
        set := (self, v) { self.rawBalance = v; };
    };
};
```

Inline properties occupy zero storage bytes in the record's memory layout.

### Generic & Specialized Properties

Generic records support parameterized and specialized computed properties using the same owner-parameter rules as generic methods:

```text
pub Box := record<T: Type> {
    raw: T;
    pub val: property: T {
        get := (self) { self.raw };
        set := (self, v) { self.raw = v; };
    };
};

pub Vec<T, 2>.x := property: T {
    get := (self) { self.data[0] };
    set := (self, val) { var d := self.data; d[0] = val; self.data = d; };
};

pub Vec<Float, N>.length := property: Float {
    get := (self) { math.sqrt(self.lengthSq) };
};
```

More specific owner patterns (such as `Vec<T, 2>` vs. `Vec<T, 3>` or `Box<Int>` vs. `Box<T>`) are ranked by specificity, and reading a property that does not match a specialization (such as `v2.z` on `Vec<Float, 2>`) is a compile-time error.

## Interface Contracts & Dynamic Dispatch

Interfaces may require computed properties and optionally provide default `get` or `set` implementations:

```text
Meter := interface {
    count: property: Int { get; set; };
    doubled: property: Int {
        get := (self) { self.count * 2 };
    };
};

Step := record { cur: Int; };
impl Step as Meter {
    count := property: Int {
        get := (self) { self.cur };
        set := (self, v) { self.cur = v; };
    };
};
```

- `impl Type as Interface` validates that every required `get` and `set` accessor is satisfied (by an `impl` property, an existing `Type.prop`, or an interface default) and that the property type matches.
- Missing required getters/setters or mismatched types are compile-time errors.
- Interface properties work uniformly on concrete values, bounded generic parameters (`fn<T: Type<Meter>>(x: T)`), and `dyn Meter` / `mut dyn Meter` trait objects.

## First-Class `.get` and `.set` Accessors

Every computed property exposes its underlying accessor functions on the type namespace:

- `Type.prop.get` has type `fn(Type): T` (when `get` is defined).
- `Type.prop.set` has type `fn(mut Type, T): Unit` (when `set` is defined).

They may be called directly (`Temperature.celsius.set(mut t, 100.0)`) or passed as first-class function values (`g := Temperature.celsius.get; g(t)`), including through module qualifiers (`mod.Type.prop.get`) and generic instantiations (`Box<Int>.val.get`).

## Compound Updates & Single Evaluation

Compound assignments (`+=`, `-=`, `*=`, `/=`, `%=`, etc.) on a read-write property desugar to `get` + operator + `set`:

```text
mut t := Temperature.fromC(20.0);
t.celsius += 5.0;
```

- Compound assignment requires both `get` and `set` (otherwise rejected at compile time).
- Non-trivial receiver expressions are evaluated exactly once before calling `get` and `set`.

## Forbidden Uses (Value vs. Storage Distinction)

Computed properties are executable accessors, not addressable storage locations:

1. **No `mut`/`var` location grants:** Passing a computed property to a `mut` or `var` parameter (`bump(mut t.celsius)` or `swap(var t.celsius, ...)`) is rejected at compile time.
2. **No `match` / record destructuring:** Pattern matching and destructuring (`match r { { prop } { ... } }`) operate strictly on real storage fields; matching a computed property is rejected at compile time.
3. **Explicit collection methods retained:** Standard collections keep `.length`, `.size`, and `.isEmpty` as explicit calls; Tier A geometric, numeric, wrapper, and state readouts (such as `Vec.{x, y, z, w, r, g, b, a, dim, lengthSq, length}`, `Rect.{right, bottom, area, center}`, `Mat.{rowsCount, colsCount, det}`, `Camera3D`, `Surface`, `Cooldown`, `Arena`, `Pool`, `Ordering`) use computed properties.

## Zero-Overhead Inlining Guarantees

- Synthesized `Type.prop.get` and `Type.prop.set` accessors default to `#inline(.Hint)` (and emit `LT_INLINE` in C11).
- Explicit `#inline(.Always)` and `#inline(.Never)` attributes may be placed on a `property` declaration to force or inhibit inlining.
- LiteMIR optimization (`opt.lt`) performs expression-level getter inlining, statement-level `mut`-receiver setter inlining, multi-use non-leaf receiver hoisting (e.g. `rect.bounds.area`), and small multi-statement getter inlining so small computed properties compile down to **zero residual direct `.get`/`.set` calls** across C11, Direct `.wasm`, and LiteVM.

## Related Documentation

- [Records](lite://doc/records)
- [Visibility](lite://doc/visibility)
- [Type-attached operations](lite://doc/type-operations)
- [Composition and interfaces](lite://doc/composition-and-interfaces)
- [Slot parameters (`var`)](lite://doc/slot-parameters)
