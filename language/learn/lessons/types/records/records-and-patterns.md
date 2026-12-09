# Nominal Records, `=name` Shorthand & Aggregate Destructuring

Model structured data with nominal `record` types, explicit field defaults, contextual `{ ... }` literals, `=name` shorthand, and uniform destructuring across `{ ... }`, `( ... )`, and `[ ... ]`.

## Walkthrough

1. `Config := record { host: String = "localhost"; ... };` declares a distinct nominal type; omitting a field in `Config {}` uses its declared default (or zero value like `false` / `0` when omitted from `Config` itself).
2. `= port` inside `Config { host = "api.lite", = port }` expands cleanly to `port = port` during record construction, while `{ port: Int, tls } := primary;` binds fields directly during destructuring.
3. Named and mixed tuples support selective extraction with `(state, code as statusCode, region) := status;`.
4. Fixed-extent `[T; N]` arrays destructure directly with `[soft, _, hard] := limits;` (`var` makes every bound local mutable).
5. `var` record bindings support copy-on-write field updates (`cfg.port += 1;` or 2-level `state.pos.x += dx;`) without mutating earlier value snapshots.

> [!NOTE]
> Two nominal `record` types remain distinct even when they declare the exact same field names and types; assign explicitly across distinct records, and destructure records with `{ ... }` rather than bare `{ name }`.

## Try Modifying This

1. Switch `{ host as endpoint, ... }` to a `var { ... }` pattern and adjust `endpoint` before printing.
2. Add a second `record` type with a nested record default and destructure both levels into locals.

See [Handbook: Tuples, Arrays, Lists & Aliases](lite://handbook/tuples-arrays-lists-and-aliases), [Records](lite://doc/records), [Aggregate Patterns](lite://doc/aggregate-patterns), and the [Copy-on-Write Record Field Updates drill](lite://gym/drills/record-field-updates).
