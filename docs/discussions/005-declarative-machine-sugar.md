# Topic 005 — Declarative `machine { ... }` Sugar (`Plan 7 Stage C6`)

Status: **Paused (Draft v2 — documented for future revisit; NOT locked)**.

## Origin & Motivation

Deferred from Plan 7 (`docs/plans/state-machines-and-resumables-plan.md:375-397`, `Stage C6`). While `lib/core/machine.lt` ships the V1 Sans-I/O `Machine<S, Ctx, Ev, Eff, Err>` interface and `MachineRunner`, hand-written FSMs still repeat state/payload enums, `onEnter`/`onExit` lifecycle switches, and teardown cleanup (and V1 `MachineRunner` relies on a module-global `exitSlots` table).

Following a cross-language survey (**Microsoft P**, **XState/SCXML**, **Erlang `gen_statem`**, **Rust `statig`/`smlang`/`rust-fsm`**, **Go `looplab/fsm`**, **Zig `labeled switch`**, **Odin**, **V**, **C3**) and architectural exploration with the owner, this draft specifies a **pure, zero-overhead, stack-only 1-to-1 stepper `machine { ... }`** sitting cleanly at **Layer 0** — with **zero dependency on `Coro`, `Gen`, `Task`, `Flow`, or `Channel`** — lowering 100% in the frontend to ordinary Lite `record` + flat `enum` + `match` + `fn` + `property` + `Drop` + `Step<Y, R>` payload `enum` (**0 backend emitter changes, 0 runtime micro-ops, 0 heap allocations, 0 global exit-slot table**).

---

## Architecture: Pure Bottom-Up Stack (Layer 0 + Layer 1)

```text
                Step<Y, R> (payload enum)  +  Resumable<Y, In, R>  +  Drop
                              (100% pure Lite base contract)
                             ╱                              ╲
     Explicit: `machine { ... }`                   Implicit: `Coro<Y, In, R>`
     (AST desugars to stack `record`               (CPS/ANF pass `lower-coro.lt` slices
      + flat `State` enum + `match`                 imperative `yield`/`.await`/`loop`
      + `Drop` + `impl as Resumable`)               into stack `record` + `$state` switch + `Drop`)
             │                                               │
     Layer 1 (Pure-Lite Stdlib on top):            1-line pure-Lite `alias`es:
     ├── Iterator / Iterable (Input == Unit)       ├── Pausable<R> = Coro<Unit, Unit, R>
     ├── drive / pipe (transducer pipelines)       ├── Gen<Y, R>   = Coro<Y, Unit, R>
     ├── Buffered<M> (split send + next)           ├── Task<R>     = Coro<TaskWait, HostIn, R>
     ├── Actor<M> / MachineChannel (Topic 027)     └── Flow<T, R>  = Coro<T | TaskWait, HostIn, R>
     └── Traced<M> (replay / snapshot)
```

- **`machine` stays pure at Layer 0:** Zero `Gen`/`Flow`/`Task`/`Coro`/`Channel` dependency. Any reactive, buffered, async, or tracing capability is delivered beside/above it in pure Lite stdlib.
- **`Coro` (`Pausable` / `Gen` / `Task` / `Flow`) stays on `lower-coro.lt`:** No need to force imperative CPS coroutines through `machine`'s surface AST; both frontends share the exact same `Step<Y, R>` + `Resumable<Y, In, R>` + `Drop` contract and interoperate seamlessly (`loop`, `Iterator`, `.await`, `.yieldAll`).
- **Zero runtime micro-ops:** Giving execution back and forth is strictly an ordinary function call (`step`/`resume`) + `switch`/`br_table` + ordinary `return Step`.

---

## Draft Specification (For Final Owner Evaluation)

### 1. First-Class Nominal Type (`pub`, Generics, `var`/`mut`, Attributes, `@tag` + Meta)

- `pub M := [@tag] machine<T: Type, N: Int = 3> #MyAttr { ... };` is a first-class nominal type declaration (same `pub`, generic type/comptime/`Module<Contract>`, and value-semantic powers as `record` and `enum`).
- **Explicit field mutability (ordinary Lite rules):**
  - Unqualified fields (`maxTries: Int = 3;`, `host: String;`) are **immutable** config (compile error if mutated inside `on`/`at`).
  - `var tries: Int = 0;` is reassignable (`tries += 1;`).
  - `mut buf: List<Byte> = [];` grants writable value access (`mut buf.pushBack(b);`).
  - `var mut buf: List<Byte> = [];` grants both.
  - State-level `(params...)` are entry arguments; state-local defaulted fields live only while inside that state, reset on entry, and drop automatically on exit.
- **Generated type-owned nominals on `M`:**
  - `M.Input` *(full Lite `enum`, `alias`, or any type; omitted → `Unit`)*
  - `M.Output` *(full Lite `enum`, `alias`, or any type; omitted → `Unit`)*
  - `M.Error` *(optional; omitted → no typed `! Error`; note: panics are separate, future topic)*
  - `M.State` *(flat tagged payload `enum` covering all leaf states)*
  - `M.Final` *(terminal return type `R`: `Never` when `final` omitted, narrow `enum` for multiple finals; see Open Item #2 for single final)*
- **Read-only instance properties:** `m.state: M.State` and `m.isFinal: Bool`.
- **Uniform `@tag` & Scope Meta (Topics 001, 006, 014):**
  - `@tag` always prefixes the construct (`pub M := @m machine { ... };`, `@s state Active { ... };`, `@h on .Ev { ... }`, `@a at .Enter { ... }`).
  - `#sealed` reflection/attribute target markers: `Machine` (external reflection strictly on `Type<M>`: `Type<M>.stateCount`, `Type<M>.#Attr`), `MachineState` (for `state`), `MachineHandler` (for `on`/`at`).
  - Scope meta: `@m` (`.name`, `.stateCount`, `.state`, `.#Attr`), `@s` (`.name`, `.isFinal`, `.parent`, `.#Attr`), `@h` (`.input`, `.from`, `.#Attr`), `@a` (`.hook`, `.state`, `.#Attr`).

### 2. Symmetric Header Slots & 3 Contextual Blocks (Zero New Global Keywords)

`machine`, `state`, `at`, `on`, `stay`, `initial`, `final`, `Input`, `Output`, `Error` are strictly contextual inside `machine` / `state` declarations (zero breakage to existing identifiers; Law 0 forbids declaring a field/param/local named `stay` inside a `machine` scope).

- **Header slots (PascalCase for types, lowercase for state selectors):**
  - `Input   := enum { ... };` or `Input   := alias ExternalType;` *(optional; defaults to `Unit`)*
  - `Output  := enum { ... };` or `Output  := alias ExternalType;` *(optional; defaults to `Unit`)*
  - `Error   := enum { ... };` or `Error   := alias ExternalType;` *(optional; omitted = no `! Error`)*
  - `initial := .StateName[(args...)];` *(required on root `machine` — 1 concrete state; payload allowed using literals or machine config fields; required on a superstate if targeted directly without naming a child leaf)*
  - `final   := .LeafA | .LeafB;` *(optional; omitted → infinite machine / `M.Final = Never`; strictly **leaf states** — multiple allowed, each optionally carrying its own payload; **no** `final` superstate special case)*

- **Block 1 — `state Name[(params...)] { ... };` (Flat & Hierarchical Superstates):**
  - Nested `state` blocks share superstate params/fields, `on` handlers, and `at` hooks.
  - **Zero runtime cost:** Nested states flatten at compile time into contiguous leaf enum tags (`Unlocked_Closed`, `Unlocked_Opened`), so superstate matching (`m.state is .Unlocked`) compiles to **1 range comparison** (`tag >= FIRST && tag <= LAST`), and `LCA(from, to)` is solved 100% at compile time!
  - **Flat dot-path external matching (NO `m.state.state`!):**
    - Exact leaf: `match door.state { .Locked { ... } .Unlocked.Closed { ... } .Unlocked.Opened { ... } }`
    - Whole superstate: `if conn.state is .Active(host) { ... }`
    - Leaf + superstate payloads together: `if conn.state is .Active(host).Connecting(attempt) { ... }`
    - *(Shares the exact flat-tag hierarchy model planned for [Topic 028 — Sealed Enum Classes](./028-sealed-enum-classes-and-hierarchical-adts.md).)*
  - **Inner ↔ outer targeting & Law 0 conflict resolution:**
    - Unambiguous sibling (`.Opened`) or top-level (`.Locked`) works directly; cross-superstate uses root path (`.Maintenance.Closed`).
    - If a bare `.Name` collides between sibling and root/ancestor, Law 0 emits a **compile error** — disambiguate via root path (`.Unlocked.Idle` / `Self.State.Idle`) or `@tag` (`@unlocked.Idle` / `@door.Idle`).

- **Block 2 — `on <match-pattern> { ... }` (Atomic Tail-Transfer Event Handlers):**
  - Reuses Lite's ordinary `match` patterns (`as` per [Topic 020](./020-general-alias-destructuring.md), `|`, wildcards `_`) and ordinary `if`/`match` bodies.
  - Inner state `on` overrides enclosing superstate/machine `on`; duplicate/overlapping `on` arms in the **same** scope are Law 0 compile errors.
  - **State transition is strictly a tail transfer** (no mid-block `s+y`, `s+y+s`, or `y+s+y` — leaving a state exits its scope!). Every path in an `on` body ends with one of **4 valid outcomes**:
    1. `yield out;` — emit `out` and **stay** internally (no `at .Exit` / `at .Enter`).
    2. `.Target[(args...)]` or `stay` — pure state transition (or internal stay) with **0** outputs emitted. *(External self-transition `.SameState` runs `at .Exit` → re-init state fields → `at .Enter`.)*
    3. `yield out; .Target[(args...)]` — emit `out` **and** transition to `.Target` in **1 atomic step**. *(Compile error if `.Target` is a `final` state, since `Step.Done` cannot also carry `out`.)*
    4. `err(e)` / `!` — abort immediately with **zero** state change and **zero** `at .Exit`/`at .Enter` (zero torn state!).

- **Block 3 — `at` Hooks (Pure Lifecycle Hooks — NO `yield` Inside `at`):**
  - `at` hooks perform setup, teardown, logging, or `var`/`mut` updates — **never `yield`**, guaranteeing zero multi-yield collision and **100% lossless `Drop`**.
  - **Allowed in `machine`:** `at .Enter`, `at .Exit`, `at .Cancel`, and `at .Transition(from, to)` *(machine-level observer — 0 bytes / 0 instructions when unused)*.
  - **Allowed in `state`:** `at .Enter[(from)]`, `at .Exit[(to)]`, and `at .Cancel` *(runs only on early `Drop` while in a non-`final` state; `at .Transition` is NOT in `state` because `from` is already fixed)*.
  - **Exact causal order on external transition `A -> B` with shared ancestor `L = LCA(A, B)`:**
    1. Evaluate `on` body (if `err`/`!`, abort cleanly with zero state change).
    2. Run `at .Exit` **inner-to-outer** (`A -> ... -> child(L)`) & drop exited state-local fields.
    3. Swap state tag/payload & initialize entered state-local fields.
    4. Run `at .Enter` **outer-to-inner** (`child(L) -> ... -> B`).
    5. Run machine-level `at .Transition(from, to)` (if declared).
    6. Return `Step.Yielded(out)` or `Step.Done(finalVal)`.

### 3. Unified `Step<Y, R>` Payload Enum, `Drop` & `Iterator`/`Iterable`

- **Upgrade `lib/type/step.lt` to a true payload `enum`:**
  ```lite
  pub Step := enum<Y: Type, R: Type> {
      Yielded(Y);
      Done(R);
  };
  ```
  Shared uniformly across `Machine`, `Resumable`, `Pausable`, `Gen`, `Coro`, `Task`, and `Flow` — 1 flat `match` depth everywhere!
- **Automatic `Drop` & `Copy`:**
  - Tag `0` (`$Stopped`) is the zero-init / dropped sentinel (universal zero-init invariant matching `Coro`).
  - `impl M as Drop`: if `$state != $Stopped`, runs active `at .Cancel` (if non-`final`) + `at .Exit` inner-to-outer, drops fields, and sets `$state = $Stopped` (idempotent; elided to 0 instructions if empty).
  - Move-only if `M` has `at .Exit`/`at .Cancel` or any non-`Copy` field; `Copy`-eligible if purely value data (free snapshotting/backtracking!).
- **`Iterator` / `Iterable` & Layer 1 Stdlib Extensions (zero compiler magic!):**
  - When `Input == Unit`: conforms directly to `Iterator<M.Output>` (`loop mut counter as n { ... }`), and also `Iterable<M.Output, M>` when `Copy` (`loop counter as n { ... }`).
  - When `Input != Unit`: pure-Lite stdlib wrappers extend any `machine`:
    - `drive(mut m, mut inputIter)` → `Iterator<M.Output>` (skips pure state changes so the consumer loop body ONLY executes on real yielded outputs!)
    - `pipe(m1, m2)` → zero-alloc streaming transducer pipelines
    - `Buffered<M>` → split `send(in)` + `next()` over a `Ring<Output>`
    - `Actor<M>` / `MachineChannel<M>` ([Topic 027](./027-abstract-channel-architecture-and-variants.md)) → async decoupled producer (`send`) + consumer (`loop mut actor.outputs as out`)
    - `Traced<M>` → deterministic event trace & replay.

---

## Formal Grammar & Lowering Summary

### A. Concrete EBNF (Zero New Global Keywords)

```ebnf
MachineExpr   := [ '@' Ident ] 'machine' [ GenericHeader ] Attr* '{' MachineMember* '}' ;
MachineMember := FieldDecl                                         /* [pub] [var] [mut] name[: Type] [= expr]; */
               | ( 'Input' | 'Output' | 'Error' ) ':=' TypeOrEnumExpr ';'
               | 'initial' ':=' StateTargetExpr ';'
               | 'final'   ':=' StateRef ( '|' StateRef )* ';'
               | StateDecl
               | MachineAtBlock
               | OnBlock ;

StateDecl     := [ '@' Ident ] 'state' Ident [ '(' ParamList ')' ] Attr* '{' StateMember* '}' ';' ;
StateMember   := FieldDecl
               | 'initial' ':=' StateTargetExpr ';'
               | StateDecl
               | StateAtBlock
               | OnBlock ;

MachineAtBlock := [ '@' Ident ] 'at' ( '.Enter' | '.Exit' | '.Cancel' | '.Transition' '(' Pattern ',' Pattern ')' ) Attr* BlockExpr ;
StateAtBlock   := [ '@' Ident ] 'at' ( '.Enter' [ '(' Pattern ')' ] | '.Exit' [ '(' Pattern ')' ] | '.Cancel' ) Attr* BlockExpr ;
OnBlock        := [ '@' Ident ] 'on' Pattern Attr* BlockExpr ;
```

### B. Exact Hidden-AST Pure-Lite Desugaring (Concrete Example)

`pub Door := machine { ... };` lowers strictly into ordinary Lite AST declarations (zero `Coro`/`Gen`/`Task`/`Flow`):

```lite
// Source:
pub Door := machine {
    maxTries: Int = 3;
    var tries: Int = 0;

    Input   := enum { Unlock(String); Lock; Open; Close; Jam; };
    Output  := enum { Beep; Buzz; };
    Error   := enum { BadPin; };
    initial := .Locked;
    final   := .Jammed | .Retired;

    at .Transition(from, to) { log(from, to); }

    state Locked {
        on .Unlock(pin) {
            if pin == "1234" { tries = 0; yield .Beep; .Unlocked }
            else {
                tries += 1;
                if tries >= maxTries { .Jammed("too many tries") } else { err(.BadPin) }
            }
        }
    };

    state Unlocked {
        initial := .Closed;
        at .Exit   { clearAlarm(); }
        at .Cancel { emergencyLock(); }
        on .Jam    { .Jammed("forced") }

        state Closed {
            on .Open { .Opened }
            on .Lock { .Locked }
        };
        state Opened {
            on .Close { .Closed }
        };
    };

    state Jammed(reason: String) {};
    state Retired {};
    on _ { stay }
};
```

```lite
// Desugared hidden Lite AST (plain stack record + flat enum + match + Drop):
pub Door.Input  := enum { Unlock(String); Lock; Open; Close; Jam; };
pub Door.Output := enum { Beep; Buzz; };
pub Door.Error  := enum { BadPin; };

pub Door.State := enum {
    $Stopped;                      // tag 0: zero-init / dropped sentinel
    Locked;                        // tag 1
    Unlocked_Closed;               // tag 2 \ contiguous -> `is .Unlocked` is `tag >= 2 and tag <= 3`
    Unlocked_Opened;               // tag 3 /
    Jammed(reason: String);        // tag 4 (final)
    Retired;                       // tag 5 (final)
};

pub Door.Final := enum {
    Jammed(reason: String);
    Retired;
};

pub Door := record {
    maxTries: Int = 3;
    tries: Int = 0;
    $state: Door.State = .Locked;
};

pub Door.state   := property: Door.State { get := (self) { self.$state }; };
pub Door.isFinal := property: Bool       { get := (self) { self.$state is .Jammed | .Retired }; };

pub Door.step := fn(self: mut Self, input: Door.Input): Step<..., Door.Final> ! Door.Error {
    match self.$state {
        .Locked { /* match input { .Unlock(pin) { ... } _ { ... } } */ }
        .Unlocked_Closed { /* sibling .Open skips $exitUnlocked; .Lock / .Jam calls $exitUnlocked */ }
        // ...
    }
};

pub impl Door as Drop {
    drop := fn(self: mut Self): Unit {
        match self.$state {
            .Unlocked_Closed | .Unlocked_Opened {
                mut self.$cancelUnlocked();
                mut self.$exitUnlocked();
            }
            _ {}
        }
        self.$state = .$Stopped;
    };
};
```

```lite
// Pull / Generator in the EXACT same `machine` syntax (`Input` omitted -> `Unit`!):
pub Counter := machine {
    var n: Int = 0;
    Output  := alias Int;
    initial := .Loop;
    final   := .Done;

    state Loop {
        on _ {
            if n < 3 { n += 1; yield n; }   // only `yield` -> internal stay!
            else     { .Done }
        }
    };
    state Done {};
};
// Counter is directly an Iterator<Int> (and Iterable<Int, Counter> since Copy!):
//   loop counter as n { println(n); }
```

### C. Compile-Time Graph Verification & Error Matrix

| Check | Rule | Diagnostic |
|---|---|---|
| Missing `initial := ...` | Required on root `machine` (and on any superstate targeted directly) | **Compile error** |
| Non-leaf in `final := ...` | Every state listed in `final` must be a leaf state | **Compile error** |
| Duplicate `on` arm in same scope | Pattern overlap within same `state` / `machine` scope (Law 0) | **Compile error** |
| Missing `(State, Input)` coverage | Every non-`final` leaf state must cover all `M.Input` variants (directly, via ancestors, or `on _`) | **Compile error** citing `(State, Input)` |
| Unreachable state | BFS/DFS over static edges from `initial` | **Compile error** |
| Non-`final` dead-end sink | Non-`final` leaf with 0 outgoing external transitions | **Compile error** |
| Transition out of `final` state | Any `on` handler inside a `final` state transitioning out | **Compile error** |
| `yield` + `final` target in same step | Cannot emit `Output` and return `Step.Done` in one atomic step | **Compile error** |
| `yield` inside `at` hook | `at` hooks are pure lifecycle setup/teardown | **Compile error** |
| Mid-block transition (`s+y`, `s+y+s`, `y+s+y`) | State transition must be the tail transfer of `on` | **Compile error** |
| Shadowed field / `stay` identifier / ambiguous `.State` | Law 0 collision across machine → superstate → child state | **Compile error** |
| Mutating non-`var`/`mut` machine field | Normal Lite mutability rules enforced inside `on`/`at` | **Compile error** |
| `err(...)` without `Error := ...` | Sema check | **Compile error** |

### D. Layer 1 Non-Pure / Reactive Patterns Built on Pure Layer 0 `machine`

Without adding any compiler magic or hidden runtime to Layer 0 `machine`:
- **Decoupled Async `Actor<M>` / `MachineChannel<M>` ([Topic 027](./027-abstract-channel-architecture-and-variants.md)):** Producer calls `mut actor.send(ev).await` anywhere (UI/socket/timer); separate consumer runs `loop mut actor.outputs as eff { ... }` waking **only** on real yielded `M.Output` values (0 wakeups on pure state changes) and ending on `M.Final`.
- **State-Scoped Auto-Cancelled Async Tasks & Timeouts:** Declaring a state-local `mut scope := CancelScope.create();` inside `state Connecting` and spawning timers/fetches with `scope.token` inside `at .Enter` automatically cancels them on state exit or `Drop` with zero manual teardown.
- **Pragmatic `context` Side-Effects:** `at .Transition(from, to)`, `at .Enter`/`.Exit`, and `on` can directly call ambient `context` services (loggers, metrics, reactive `State<M.State>` UI bindings) until a general `#pure` effect system ([Topic 013](./013-attribute-alterations-decorators-and-effects.md)) is opted into.
- **Streaming Pipelines:** Pure-Lite `driveSync(mut m, mut iter)`, `driveAsync(mut m, mut asyncIter)`, and `pipe(mut m1, mut m2, mut src)` turn any pure `machine` into zero-alloc sync/async stream transducers.

### E. Static Diagram Export & Zero-CDN Playground FSM Tab

- `./bin/lite check --dump-fsm=mermaid|dot|json <file>` exports the static statechart directly from the typechecked `machine` AST (`[*] --> Locked`, nested superstate regions, `final` terminal nodes, labeled transitions, `stay` loops, `Enter`/`Exit`/`Cancel` annotations).
- Playground Pipeline Inspector adds an **FSM** tab backed by a compact zero-dependency offline SVG renderer (`--dump-fsm=json`) with a one-click `SVG | Mermaid | DOT` toggle.

---

## Remaining Open Decisions (For Final Owner Evaluation)

Please review and call these **5 remaining small items** before we lock Topic 005:

1. **Direct `mut m.step(.Open)` return on a pure state change (no `yield`) when `Output` IS declared (e.g., `Output := enum { Beep; Buzz; };`):**
   - **1A (Strict — Recommended):** `M.Output` is always literally what you declared; omitting `yield` in a non-final arm is a compile error **unless** `Output` accepts `Unit` / `.None` (`Output := alias DoorOut?;` or `DoorOut | Unit`, or omitted `Output` = `Unit`). *(Zero hidden type wrapping; `drive`/`Actor` skip `.None` so consumer loops only see real values!)*
   - **1B (Auto-optional):** Any non-final arm omitting `yield` widens `step()`'s yield slot to `Option<M.Output>` (returning `.Yielded(.None)` on silent steps).
2. **`M.Final` shape when there is exactly 1 final leaf state (`final := .Done;` with `state Done(String) {}`):**
   - **2A (Unwrap single leaf — Recommended):** `state Done {}` → `Unit`, `state Done(T) {}` → `T`, multi-param → tuple (matches `Gen<Y, R>` / `Task<R>` 1-to-1!); 2+ final leaves (`final := .Jammed | .Retired;`) → narrow `M.Final` enum.
   - **2B (Always narrow enum):** Always `M.Final = enum { Done(String); }`, even for 1 final leaf.
3. **When `initial`'s `at .Enter` runs:**
   - **3A (Eager in `M.create(...)`):** Machine is born entered (0 `$entered` bool needed).
   - **3B (Lazy on first `step()` — Recommended if matching `Gen`/`Task`):** `M.create(...)` stays 100% pure value construction (matching `Gen`/`Task`/`Flow`), running `initial`'s `at .Enter` automatically on the first `step()`.
4. **Cancellation (`Drop`-only vs. explicit `Cancelable` interface):**
   - **4A (`Drop`-only — Recommended):** Scope exit / `drop(m)` runs `at .Cancel` + `at .Exit`; consuming `m` prevents calling `step()` after cancel at compile time! Domain cancellation is an ordinary `Input` event (`on .Cancel { .Cancelled }`).
   - **4B (Explicit `Cancelable`):** Adds `mut m.cancel()` before scope exit (requires defining post-cancel `step()` behavior when `M.Final` has a payload).
5. **Primary method name & V1 `core/machine` coexistence:**
   - **5A (`step` + `Resumable.resume` forwarding — Recommended):** `mut m.step(in)` as the natural FSM method, with `impl M as Resumable` forwarding `resume` → `step`.
   - **5B (`resume` only):** Use `mut m.resume(in)` directly (100% identical to `Resumable`, zero forwarding alias).
   - **V1 `lib/core/machine.lt` coexistence:** Rename V1 functional `Machine<S, Ctx, Ev, Eff, Err>` to `StepMachine` (or name new stateful contract `core/machine.StateMachine`), keeping `$preload` `#sealed` meta category `Machine` + `MachineState` + `MachineHandler` cleanly separated.

---

## Related / Follow-Up Topics (Kept Intentionally Separate)

- [Topic 013 — Attribute Alterations, Decorators & Runtime Effects](./013-attribute-alterations-decorators-and-effects.md) *(future general `#pure` / effect checking across `fn` and `machine`)*
- [Topic 027 — Abstract `Channel` Architecture & Variants](./027-abstract-channel-architecture-and-variants.md) *(async decoupled `Actor<M>` / `MachineChannel<M>` built on top of `machine`)*
- [Topic 028 — Sealed Enum Classes & Hierarchical ADTs](./028-sealed-enum-classes-and-hierarchical-adts.md) *(unifies with `M.State`'s flat contiguous leaf-tag hierarchy)*
- *(Future candidate)* Panic / `#noPanic` documentation & tracking.
