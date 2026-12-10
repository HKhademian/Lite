# Resumables, Async & Flows

Lite provides stackless, zero-heap-allocation resumable functions—`async fn`, `gen fn`, and `flow fn`—backed by pure-Lite interfaces in [`type/resumable`](lite://module/type/resumable) and [`type/syncable`](lite://module/type/syncable). Every coroutine lowers into a compact value-semantic state machine identical across native C11, Direct `.wasm`, and Portable LiteVM.

## Start: `async fn`, Unified `sync` / `.await` & `gen fn`

Mark an asynchronous function with `async fn` and drive it with unified `sync <expr>` (or postfix `<expr>.await`). Inside another `async fn`, `sync` suspends cooperatively; inside an ordinary synchronous function, `sync` drives the task to completion locally with no runtime boilerplate:

```lite
doubleAsync := async fn(x: Int): Int {
    yield TaskWait.YieldNow;
    x * 2
};

a := sync doubleAsync(21);
b := doubleAsync(10).await;
io.outputLine(a, b);

io := import "core/io";
{ Int } := import "type/int";
{ TaskWait } := import "type/resumable";
```

For lazy value streams, write `gen fn` and consume items directly with `loop ... as x`. Inside a generator, `sync subGen(...)` forwards all yielded values from a nested generator cleanly:

```lite
pairGen := gen fn(n: Int): Int {
    yield n;
    yield n + 1;
};

allGen := gen fn(): Int {
    sync pairGen(10);
    yield 30;
};

var total := 0;
loop allGen() as v {
    total += v;
}
io.outputLine(total);

io := import "core/io";
{ Int } := import "type/int";
```

## Build: Pure-Lite `Syncable` Fan-Out & `flow fn` Pipelines

### Concurrent Tuple, Array, List & Custom `Syncable<R>` Fan-Out

[`type/syncable`](lite://module/type/syncable) implements `Syncable` for tuples, fixed arrays `[Task<T>; N]`, and `List<Task<T>>` in pure Lite. Pass a tuple of tasks directly to `sync` to poll them concurrently and unpack their results in one step—or implement `Syncable<R>` on your own request record:

```lite
doubleAsync := async fn(x: Int): Int {
    yield TaskWait.YieldNow;
    x * 2
};

tagAsync := async fn(label: String): String {
    yield TaskWait.YieldNow;
    label + "!"
};

ScaleReq := record {
    pub value: Int;
};

pub impl ScaleReq as Syncable<Int> {
    await := async fn(self: Self): Int {
        yield TaskWait.YieldNow;
        self.value * 10
    };
};

(num, tag) := sync (doubleAsync(7), tagAsync("lite"));
named := sync (req = ScaleReq { value = 3 }, extra = doubleAsync(4));
io.outputLine(num, tag, named.req, named.extra);

io := import "core/io";
{ Int } := import "type/int";
{ Syncable, TaskWait } := import "type/resumable";
{ String } := import "type/string";
```

See [async-sync-fanout.lts](lite://repo/language/examples/async-sync-fanout.lts).

### Asynchronous Streams (`flow fn` & `core/flow` `ColdFlow<T>`)

Use `flow fn` when a stream needs to both `sync` async work and `yield` values downstream, or compose cold pull-based pipelines with [`core/flow`](lite://module/core/flow) (`ColdFlow<T>.of`, `.filter`, `.map`, `.flatMap`, `.buffer`, `.merge`, `.toList`):

```lite
seed: List<Int> = [1, 2, 3, 4, 5, 6];
var mut f1 := flow.ColdFlow<Int>.of(seed);
var mut f2 := mut f1.filter(fn(x: Int): Bool { x % 2 == 0 });
var mut f3 := mut f2.map(fn(x: Int): Int { x * 10 });
var mut f4 := mut f3.buffer(16);
items := mut f4.toList();
io.outputLine(items.length, items[0], items[2]);

flow := import "core/flow";
io := import "core/io";
{ Bool } := import "type/bool";
{ Int } := import "type/int";
{ List } := import "type/list";
```

See [gen-and-flow-pipelines.lts](lite://repo/language/examples/gen-and-flow-pipelines.lts) and [coroutines-and-concurrency.lts](lite://repo/language/examples/coroutines-and-concurrency.lts).

## Master: Structured Cancellation (`CancelScope`) & `core/task` Combinators

### Structured Cancellation (`core/cancel`)

[`core/cancel`](lite://module/core/cancel) provides hierarchical `CancelScope` trees and lightweight `CancelToken` handles. Child scopes inherit cancellation automatically, and leaving a scope triggers `CancelScope`'s `Drop` hook to cancel unfinished children deterministically unless explicitly disarmed:

```lite
var mut parent := cancel.CancelScope.create();
var mut child := parent.child();
tok := child.token();
before := tok.isCancelled;
parent.cancel();
after := tok.isCancelled;
mut child.disarm();
mut parent.disarm();
io.outputLine(before, after);

cancel := import "core/cancel";
io := import "core/io";
```

### Structured Combinators (`core/task`) & Host Multiplexing (`core/host-io`)

For lower-level polling combinators over [`core/host-io`](lite://module/core/host-io) `HostDriver` timers and OS `poll(2)` events, [`core/task`](lite://module/core/task) provides:

- **`join2` / `join3` / `join4` / `joinAll`:** Drive multiple pollable tasks concurrently until all complete.
- **`race2` / `race`:** Complete as soon as the first branch finishes and cancel the remaining branch.
- **`timeout`:** Bound any pollable task by a millisecond deadline, returning `Option<T>` (`.None` on expiry) while cancelling the timed-out task.
- **`withScope`:** Tie task lifetimes cleanly to a lexical `CancelScope`.

```lite
drv := hostIo.HostDriver.create(8);
pair := task.join2<Int, String>(
    drv,
    fn(_ev: hostIo.HostEvent): task.PollOut<Int> { task.PollOut<Int>.done(10) },
    fn(_ev: hostIo.HostEvent): task.PollOut<String> { task.PollOut<String>.done("ok") },
    16,
);
io.outputLine(pair.first, pair.second);

hostIo := import "core/host-io";
io := import "core/io";
task := import "core/task";
{ Int } := import "type/int";
{ String } := import "type/string";
```

> [!NOTE]
> **`Planned / Roadmap Preview` (not yet shipped):** Everything in this chapter runs today via cooperative stackless concurrency across C11, Direct `.wasm`, and LiteVM. Multi-core OS threads, `ThreadPoolExecutor`, `Sendable`, `Arc`, `RwLock`, and thread-safe channels (`Topic 029`) are **Planned / Roadmap Preview**; see [Implementation Status](lite://doc/implementation-status).

See [`type/resumable`](lite://module/type/resumable), [`type/syncable`](lite://module/type/syncable), [`core/cancel`](lite://module/core/cancel), [`core/task`](lite://module/core/task), [`core/flow`](lite://module/core/flow), and [`core/host-io`](lite://module/core/host-io).

## Next Chapter

Continue to [Standard Abstract I/O & Contexts](lite://repo/language/learn/handbook/io/standard-abstract-io-and-contexts.md).
