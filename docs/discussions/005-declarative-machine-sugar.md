# Topic 005 — Declarative `machine { ... }` Sugar (`Plan 7 Stage C6`)

Status: **Locked & Reported (2026-12-07)**.

## Origin & Motivation

Deferred from Plan 7 (`docs/plans/state-machines-and-resumables-plan.md:375-397`, `Stage C6`). While `lib/core/machine.lt` already ships the Sans-I/O `Machine<S, Ctx, Ev, Eff, Err>` interface and `MachineRunner`, hand-written FSMs still repeat state/payload enums, `onEnter`/`onExit` lifecycle switches, and teardown cleanup.

Following a cross-language & library survey (**Microsoft P**, **XState/SCXML**, **Erlang `gen_statem`**, **Rust `statig`/`smlang`/`rust-fsm`**, **Go `looplab/fsm`**, **Zig `labeled switch`**, **Odin**, **V**, **C3**), the owner locked a **zero-overhead, first-class, State-First (`Style A+`)** `machine` construct that lowers 100% in the frontend/LiteMIR to ordinary Lite `record` + payload `enum` + exhaustive `match` + `Gen`/`Flow` + direct `impl M as Drop` (**zero emitter changes, zero runtime overhead, zero global exit-slot table**).

---

## Locked Specification

### 1. First-Class Nominal Type Citizenship (`pub`, Generics, Multiple Instances, Attributes)

- `machine` is a **first-class nominal type declaration** with the exact same type/module powers as `record` and `enum`:
  - Exportable from libraries (`pub Conn := machine<T: Type, MAX_RETRIES: Int = 3> #MyAttr { ... };`).
  - Generic over types, `comptime` values, and `Module<Contract>` headers (identical to `record<...>`).
  - Supports unlimited independent value-semantic instances (`mut c1 := Conn<Int>.create(payload = 1);`, stored on stack, in records, or in `List<Conn<Int>>`, zero global state).
  - Exposes generated type-owned nominals `Conn.State` (payload `enum`), `Conn.Event`, `Conn.Effect` (when declared), and `Conn.Error` (when declared), and conforms to `core/machine.Machine` + `Drop`.
  - `#sealed` reflection category `Machine` (`T: Type<Machine>`) with external reflection strictly on `Type<Conn>` (`Type<Conn>.stateCount`, `Type<Conn>.#MyAttr` per [Topic 014](./014-type-vs-instance-interface-contracts.md)).

### 2. Uniform Recursive Structure: Root `machine` & Nested `state` (3-Block Style A+)

Root `machine { ... }` and nested `[final] state Name[(params...)] { ... }` share the **exact same recursive grammar** — zero alien keywords (`ctx`, `->`, custom guard syntax, or `emit`):

- **Fields (same rules as `record`):**
  - Machine-level fields (`pub retries: Int = 0;`, `payload: T;`) live for the entire lifetime of the machine instance; mutability comes strictly from `mut Self` on `send`/`start`/`stop` (never per-field `mut`, matching `docs/mut-qualifier-placement.md:84`).
  - State-level `(params...)` (`state Active(host: String)`) are required transition arguments passed on entry; state-level defaulted fields declared inside `state Name { ... }` live only while inside that state, reset on entry, and drop automatically on exit (zero `Option<T>` hacks!).
- **Header bindings (`:=`):**
  - `event := enum { ... };` or `event := alias ExternalEvent;` *(required)*
  - `effect := enum { ... };` or `effect := alias ExternalEffect;` *(optional; omitted = pure `Unit`/no generator overhead)*
  - `error := enum { ... };` or `error := alias ExternalError;` *(optional; omitted = infallible)*
  - `initial := .Disconnected;` *(or payload initial state `initial := .Connecting("localhost");`; also used inside hierarchical superstates to pick the default child sub-state!)*
- **The 3 contextual blocks inside `machine` and `state`:**
  1. **`state` block:** `[final] state Name[(payload...)] { ... };`
     - Supports **hierarchical superstates** (nested `state` blocks with shared payload, shared `on` handlers, and outer `at .Enter` / `at .Exit` — lowers to a flat tagged `enum` at 0 runtime cost!).
     - Entering a superstate enters outer → inner `initial` (`at .Enter` runs outer-to-inner). Leaving a superstate (or `Drop`) runs `at .Exit` **inner-to-outer**. Moving between sibling sub-states inside the same superstate runs child `at .Exit` → child `at .Enter` without exiting the parent.
  2. **`at` block (lifecycle hooks):** `at .Enter { ... }` and `at .Exit { ... }` (PascalCase lifecycle enum variants).
  3. **`on` block (event handlers):** `on <match-pattern> { ... }`
     - Reuses Lite's ordinary `match` pattern grammar (including `.Timeout | .Close`, payload destructuring via [Topic 020](./020-general-alias-destructuring.md) `as`, and wildcard `_`) and ordinary Lite `if`/`match` inside the body (zero custom `->` or guard mini-language!).
     - Tail value is the **single transition target**: `.NextState[(args...)]` (external transition: fires `at .Exit` → state swap → `at .Enter`, including external self-transition `.Connecting`), `stay` (internal transition: skips `at .Exit`/`at .Enter`), or `err(...)` (when `error := ...` is declared).
     - **Hierarchy resolution:** Inner state `on .Ev` overrides enclosing superstate/machine `on .Ev`; duplicate handlers for the same event in the **same** scope remain Law 0 compile-time errors.

### 3. Zero-Alloc `yield` Effects, `Gen`/`Flow` Drivers & `Iterator`/`AsyncIterator`

- **Two distinct operations inside `machine`:** `yield eff;` (0, 1, or N times inside `at .Enter`, `at .Exit`, and `on`) is distinct from the single tail transition target (`.NextState` / `stay` / `err(...)`), enabling both multi-effect transitions and static transition-graph extraction.
- **Zero-alloc `Gen<Conn.Effect, Conn.State>` return (no heap `List<Effect>`!):**
  - When `effect := ...` is declared:
    - `mut conn.send(ev)` returns **`Gen<Conn.Effect, Conn.State>`** (or `Gen<Conn.Effect, Conn.State ! Conn.Error>`), yielding all effects in exact causal order (`exit` → `on` → `enter`) and returning the resulting state via `loop ... then { .result }`!
    - `mut conn.start()` yields `initial` state's `at .Enter` effects (`Gen<Conn.Effect, Conn.State>`).
    - `mut conn.stop()` yields final `at .Exit` effects (`Gen<Conn.Effect, Unit>`, idempotent; subsequent `Drop` is a no-op).
  - When no `effect := ...` is declared, `send(ev)` / `start()` / `stop()` run eagerly and return plain `Conn.State` / `Unit` (plus `! Conn.Error` if fallible).
- **Checking current state:** Read-only `pub state: Conn.State` and `pub isFinal: Bool` — inspected via ordinary `match` (both leaf `.Active.Connecting(host)` and superstate `.Active(host)`), `is`, and `==`.
- **Common event-source contracts & explicit `driveSync` / `driveAsync` (Law 0 — zero ambiguity!):**
  - **Sync sources:** existing **`Iterator<Ev>`** (`next: fn(self: mut Self): Ev?`) — implemented by `Gen<Ev>`, `List<Ev>`, `Slice<Ev>`, etc. → driven via **`mut conn.driveSync(src: mut Iterator<Conn.Event>): Gen<Conn.Effect, Conn.State>`**.
  - **Async sources:** **`AsyncIterator<Ev>`** (`nextAsync: async fn(self: mut Self): Ev?`) — implemented by `Flow<Ev>`, `Channel<Ev>`, `Broadcast<Ev>`, and custom async event streams → driven via **`mut conn.driveAsync(src: mut AsyncIterator<Conn.Event>): Flow<Conn.Effect, Conn.State>`**.
  - Because `driveSync` and `driveAsync` are explicitly named (matching [Topic 018](./018-standard-abstract-io.md)'s `*Sync` / `*Async` law), a source implementing **both** `Iterator<Ev>` and `AsyncIterator<Ev>` never creates silent ambiguity or hidden waits!

### 4. `@tag` & Scope Meta Across `machine` / `state` / `on` / `at`

- `@tag` prefixes the construct (never between `pub` and the name): `pub Conn := @connMachine machine<...> #MyAttr { ... };`, `@active state Active(host: String) #StateTag { ... }`, `@onTimeout on .Timeout #Trace { ... }`, `@onEnter at .Enter { ... }`.
- Uniform Scope Meta (Topics 001, 006, 014, with Law 0 collision checks against expected-type `.Case` shorthands):
  - **Machine (`@m` / external `Type<Conn>`):** `.name`, `.stateCount`, `.#Attr` / `.hasAttr<A>()`.
  - **State (`@s`):** `.name`, `.isFinal`, `.parent`, `.#Attr`.
  - **`on` (`@h`):** `.event`, `.from`, `.#Attr`.
  - **`at` (`@a`):** `.hook` (`.Enter` / `.Exit`), `.state`, `.#Attr`.

### 5. Compile-Time Graph Verification & Visual Export (`Stage C6.2–C6.3`)

- **Strict `(State, Event)` exhaustiveness:** Every non-`final` state must handle every `Event` variant directly, via an enclosing superstate/machine handler, or via an explicit fallback (`on _ { stay }` / `on _ { err(...) }`).
- **Static graph errors:** Unreachable states (not reachable from `initial`), unintended non-`final` dead-end sinks (0 outgoing external transitions), and same-scope duplicate/unreachable `on` arms are **compile-time errors**.
- **Visual export & Playground integration:** `--dump-fsm=mermaid|dot` exports the static statechart directly from the AST (states, superstate nesting, payloads, events, `final` states, `stay` self-loops, `Enter`/`Exit` hooks), wired into the Lite Playground Pipeline Inspector tab.

---

## Formal White-Paper Specification (Grammar, Semantics, Lowering & Diagnostics)

### A. Concrete Grammar (EBNF — Zero New Global Keywords)

`machine`, `state`, `final`, `at`, `on`, `stay`, `initial`, `event`, `effect`, `error` are strictly **contextual** inside `machine` / `state` declarations (zero breakage to existing identifiers):

```ebnf
MachineExpr     := [ '@' Ident ] 'machine' [ GenericHeader ] Attr* '{' MachineMember* '}' ;
MachineMember   := FieldDecl
                 | 'event'   ':=' ( EnumExpr | 'alias' TypeExpr ) ';'
                 | 'effect'  ':=' ( EnumExpr | 'alias' TypeExpr ) ';'
                 | 'error'   ':=' ( EnumExpr | 'alias' TypeExpr ) ';'
                 | 'initial' ':=' StateTargetExpr ';'
                 | StateDecl
                 | AtBlock
                 | OnBlock ;

StateDecl       := [ '@' Ident ] [ 'final' ] 'state' Ident [ '(' ParamList ')' ] Attr* '{' StateMember* '}' ';' ;
StateMember     := FieldDecl
                 | 'initial' ':=' StateTargetExpr ';'
                 | StateDecl
                 | AtBlock
                 | OnBlock ;

AtBlock         := [ '@' Ident ] 'at' ( '.Enter' | '.Exit' ) Attr* BlockExpr ;
OnBlock         := [ '@' Ident ] 'on' Pattern Attr* BlockExpr ;
```

- **State target expressions** inside `on` blocks:
  - `.StateName[(args...)]` or `.Super.Sub[(args...)]` → external transition (`.Next`)
  - `stay` → internal transition (`.Stay`, skips `at .Exit` / `at .Enter`)
  - `err(expr)` → fail transition with `Conn.Error` (valid only when `error := ...` is declared; `?` / `!` propagation works naturally inside `on` blocks too)
- **Implicit field & payload scope inside `at`/`on` blocks:**
  - Machine-level fields, all enclosing superstate `(params...)` and defaulted state fields, and the active state's `(params...)` and defaulted state fields are directly addressable in scope (Law 0 error if a nested state param/field shadows an enclosing machine/superstate field!).

### B. Exact Hierarchical Lifecycle & Least Common Ancestor (LCA) Transition Algorithm

Every state tree has a root (`machine`) and leaf states. When transitioning from leaf `S_from` to target `T`:

1. **Resolve target leaf `S_to`:**
   - If `T` names a superstate `Active(host)`, descend recursively through `initial := ...` declarations until a leaf state (`Active.Connecting(host)`) is reached. (Superstates without `initial := ...` are a compile-time error.)
2. **External self-transition (`S_from == S_to` written as `.Connecting`, NOT `stay`):**
   - Run `S_from`'s `at .Exit`, re-initialize `S_from`'s state-local defaulted fields, then run `S_from`'s `at .Enter` (parent superstates are NOT exited).
3. **Cross-state transition (`S_from != S_to`):**
   - Let `L = LCA(S_from, S_to)` be the deepest shared ancestor superstate (or root `machine`).
   - **Exit phase (inner-to-outer):** For each state along `S_from -> ... -> child(L)`, run its `at .Exit` block (yielding effects in order) and drop its state-local fields/payload.
   - **Transition body (`on`):** Effects yielded by `on` execute *between* `S_from`'s exit chain and `S_to`'s entry chain (or wait — note exact causal order: `on` computes `S_to` first so any guard/error fails *before* running `at .Exit` and leaving the machine in a torn state! Specifically:
     1. Evaluate `on` body: if `err(...)` or `!` returns an error → **abort with zero state change and zero `at .Exit`/`at .Enter`!**
     2. If `stay` → yield `on` effects only; state unchanged.
     3. If `.Next(S_to)` → run `S_from -> child(L)` `at .Exit` chain (inner-to-outer), swap state tag/payload & initialize `S_to` defaulted fields, run `child(L) -> S_to` `at .Enter` chain (outer-to-inner)!)
   - **Zero torn-state guarantee:** Because `on` validates/computes `S_to` (or `err`) before swapping state, a failed transition never leaves the machine half-exited!
4. **`start()`, `stop()`, and `Drop`:**
   - `Conn.create(...)`: constructs `Conn` with machine fields initialized and `$entered = false`, state set to `initial` leaf.
   - `mut conn.start()`: idempotent; if not yet entered, runs root-to-`initial` `at .Enter` chain (outer-to-inner) and sets `$entered = true`. Calling `mut conn.send(ev)` before `start()` automatically runs `start()`'s entry chain first if `$entered == false` (so callers never hit unentered states!).
   - `mut conn.stop()`: idempotent; if `$entered == true`, runs active leaf-to-root `at .Exit` chain (inner-to-outer) and sets `$entered = false`.
   - `impl Conn as Drop`: calls `mut self.stop()` (discarding unconsumed exit effects on drop — identical to `Closer` → `Drop` in [Topic 018](./018-standard-abstract-io.md)).

### C. Zero-Overhead Desugaring (Frontend/LiteMIR — 0 Backend Emitter Changes)

`pub Conn := machine<...> { ... };` lowers strictly into standard Lite AST/LiteMIR declarations:
1. **`pub Conn.State := enum { Disconnected; Active_Connecting(host: String, ...); Active_Connected(host: String, ...); Failed(reason: String); };`** (flat tagged payload enum; `.Active(host)` patterns desugar to `Active_Connecting(host, _) | Active_Connected(host, _)` and `.Active.Connecting(host)` maps directly to `Active_Connecting(host, _)`!).
2. **`pub Conn.Event`**, **`pub Conn.Effect`** (optional), **`pub Conn.Error`** (optional).
3. **`pub Conn := record<...> { pub retries: Int = 0; $state: Conn.State; $entered: Bool; };`** (read-only `pub Conn.state := property: Conn.State { get := fn(c: Self): Conn.State { c.$state }; };`, `pub Conn.isFinal := property: Bool { ... };`).
4. **Generated methods (`#inline` where small):**
   - `pub Conn.create(...)`
   - `pub Conn.start(self: mut Self): Gen<Conn.Effect, Conn.State>` *(or `Conn.State` when no `effect`)*
   - `pub Conn.send(self: mut Self, ev: Conn.Event): Gen<Conn.Effect, Conn.State [! Conn.Error]>` *(or `Conn.State [! Conn.Error]` when no `effect`)*
   - `pub Conn.stop(self: mut Self): Gen<Conn.Effect, Unit>` *(or `Unit` when no `effect`)*
   - `pub Conn.driveSync(self: mut Self, src: mut Iterator<Conn.Event>): Gen<Conn.Effect, Conn.State [! Conn.Error]>`
   - `pub Conn.driveAsync(self: mut Self, src: mut AsyncIterator<Conn.Event>): Flow<Conn.Effect, Conn.State [! Conn.Error]>`
   - `pub impl Conn as Drop` + `pub impl Conn as core/machine.Machine<...>` + `pub impl Type<Conn>` `#sealed` `Machine` category conformance.

### D. Compile-Time Graph Verification & Error Matrix

| Check | Algorithm | Diagnostic Level |
|---|---|---|
| Missing `event := ...` or `initial := ...` | AST check on root `machine` & every superstate with sub-states | **Compile error** |
| Duplicate `on` handler in same state | Pattern overlap check within same `state` / `machine` scope (Law 0) | **Compile error** |
| Missing `(State, Event)` coverage | For every non-`final` leaf state, union `on` patterns from leaf → ancestors → root; verify exhaustive over `Conn.Event` | **Compile error** citing exact `(State, Event)` pair |
| Unreachable state | BFS/DFS over static target state edges starting from `initial` | **Compile error** citing unreachable state |
| Non-`final` dead-end sink | Any non-`final` leaf state with 0 outgoing transitions to a different state | **Compile error** suggesting `final state` or adding a transition |
| Transitions out of a `final state` | Any `on` handler inside a `final state` returning `.Next(...)` | **Compile error** (`final` states are terminal) |
| Shadowed state/machine field | Field/param name collision across machine → superstate → child state (Law 0) | **Compile error** |
| `yield` without `effect := ...` or `err(...)` without `error := ...` | Sema check | **Compile error** |
| Unused `Gen` return from `send`/`start`/`stop` | `#[must_use]` / unused-resumable check so transitions are never silently skipped | **Compile error / warning** |

### E. Static Diagram Export (`--dump-fsm=mermaid|dot`) & Playground Tab

- **`./bin/lite check --dump-fsm=mermaid <file>`** (and `dot`): emits deterministic `stateDiagram-v2` (Mermaid) or `digraph` (DOT) directly from the typechecked `machine` AST:
  - `[*] --> Disconnected` for `initial`
  - Nested `state Active { ... }` blocks for hierarchical superstates
  - `Failed --> [*]` for `final` states
  - Labeled edges `Connecting --> Connected : Ack` (with branch condition hints from `if`/`match` guards and `stay` self-loop notation)
- **Playground Pipeline Inspector (`site/src/pages.lt` + `site/playground-client.ts`):** adds an **FSM** tab automatically enabled whenever the buffer declares a `machine { ... }`, rendering the live Mermaid statechart alongside Tokens / AST / LiteMIR / C11 / WAT.

## Examples

```lite
pub Conn := @connMachine machine<MAX_RETRIES: Int = 3> #MyAttr {
    pub retries: Int = 0;

    event   := enum { Connect(String); Ack; Timeout; Ping; Close; Abort; };
    effect  := enum { OpenSocket(String); CloseSocket; CancelTimer; Retry(String); Pong; };
    initial := .Disconnected;

    @disc state Disconnected {
        on .Connect(host) {
            yield .OpenSocket(host);
            .Connecting(host)
        }
    };

    state Active(host: String) {
        initial := .Connecting;
        at .Exit  { yield .CloseSocket; }
        on .Abort { .Disconnected }

        state Connecting {
            at .Enter { retries += 1; }
            at .Exit  { yield .CancelTimer; }

            on .Ack { .Connected }
            on .Timeout {
                if retries < MAX_RETRIES {
                    yield .Retry(host);
                    .Connecting
                } else {
                    .Failed("timeout")
                }
            }
        };

        state Connected {
            on .Ping {
                yield .Pong;
                stay
            }
            on .Close { .Disconnected }
        };
    };

    final state Failed(reason: String) {};
    on _ { stay }
};

// Driving step-by-step (0 heap allocs!) + inspecting state
mut c := Conn<3>.create();
loop mut c.send(.Connect("example.com")) as eff {
    match eff {
        .OpenSocket(h) { openTcp(h); }
        _              {}
    }
} then {
    nextState := .result;
}
if c.state is .Active { ... }

// Driving from any Iterator (sync) or AsyncIterator (Flow / Channel / Broadcast)
effGen  := mut c.driveSync(mut syncEvents);    // Gen<Conn.Effect, Conn.State>
effFlow := mut c.driveAsync(mut asyncChannel); // Flow<Conn.Effect, Conn.State>
```

## Verification Gate

- Frontend + LiteMIR lowering (`0` backend emitter changes) across C11, Direct `.wasm`, and LiteVM covering flat & hierarchical superstates, state-scoped payloads, inner-to-outer `at .Exit` on transition and `Drop`, `yield` → zero-alloc `Gen<Effect, State>`, `driveSync`/`driveAsync` over `Iterator`/`AsyncIterator`, generics, attributes, `@tag` / `Type<M>` Scope Meta, strict exhaustiveness, unreachable/dead-end compile errors, `--dump-fsm=mermaid|dot`, Playground FSM tab, formatter/LSP/docgen, and Topic 025 micro-example + tour entry.

## Follow-Up Topic Spawned

- [Topic 027 — Abstract `Channel` Architecture & Variants (`Sender`/`Receiver`, `Bounded`, `Unbounded`, `Rendezvous`, `Broadcast`)](./027-abstract-channel-architecture-and-variants.md).
