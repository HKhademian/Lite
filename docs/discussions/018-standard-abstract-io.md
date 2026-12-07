# Topic 018 — Standard Abstract IO Operations

Status: **Locked & Amended (2026-12-07)**.

## Origin & Motivation

Queued during Topic 011 when separating legacy `#host` retirement from Lite's long-term standard I/O architecture. Auditing `lib/core/` (`io.lt`, `reader.lt`, `writer.lt`, `closer.lt`, `file.lt`, `host-io.lt`) uncovered five structural flaws:

1. **Split-brain duplicate `Reader`/`Writer`:** `lib/core/io.lt:4-53` defines concrete handle records `io.Reader`/`io.Writer` backed by 28 `#extern("lite_host", ...)` functions (with non-reentrant global `io_reader_last_err`/`io_reader_last_line` state and `List<Int>` byte lists), while `lib/core/reader.lt` and `lib/core/writer.lt` define abstract interfaces over `Slice<Byte>` + `T ! Error` wrapped in double-copying `IoReader`/`IoWriter` adapters.
2. **Bloated host FFI doing pure-Lite work:** `lite_host` implements in-memory buffers (`io_reader_from_ptr`, `io_writer_buffer`, `io_writer_text`), `read_int`, `read_float`, `read_bool`, `read_line`, and `read_all` in C/WASM host code despite `ByteReader`, `ByteWriter`, `Parsable`, and `String` existing in pure Lite.
3. **Hardcoded global stdio:** `output`, `outputLine`, `errorLine`, `inputLine`, `inputAll`, `inputInt/Float/Bool`, `inputArgs`, `exit` call `#extern("lite_host", ...)` directly with no swappable ambient `context`, and `output(...values)` relies on compiler magic stringify instead of `Formattable`.
4. **Legacy `errno`-style filesystem:** `lib/core/file.lt:29-120` uses 18 `"lite_host"` externs with global `fsLastErr()`/`fsLastText()` side channels and `(ok: Bool, error: String)` tuples instead of `T ! Error` and an abstract `FileSystem` contract.
5. **Disconnected async host I/O:** `lib/core/host-io.lt:12-65` hardcodes `HostOpKind = Fetch | Timer | Frame | Custom` in a global mutable list, disconnected from stream contracts.

## Locked Architecture

### 1. Flat Peer Provider Topology (Core Contracts + Equal Peer Providers)

Stdio/Console, FileSystem, Network, and In-Memory Buffers are **equal peer providers** (not stacked layers). Every provider produces handles conforming to the exact same core abstract stream contracts, and formatting (`Formattable`) / parsing (`Parsable`) works identically on **any** writer or reader regardless of destination.

```
Core Abstract Stream Contracts (0 Host FFI, 100% pure Lite)
  SyncReader · SyncWriter · SyncFlusher · SyncBufferedReader · SyncReadWriter
  AsyncReader · AsyncWriter · AsyncFlusher · AsyncBufferedReader · AsyncReadWriter
  Seeker · Closer (with blanket `pub impl Closer as Drop`)
  + Explicit non-blocking 0-byte `[no-suspend]` `Async*` impls on memory streams (NO universal blocking `Sync* -> Async*` blanket bridge)
  + Universal formatting/parsing helpers (`Formattable` -> writer, reader -> `Parsable`)
  + Pure-Lite ByteReader, ByteWriter, TextBuilder, BufReader, BufWriter, copy, copyAsync, readAll, writeAll
        ▲                  ▲                  ▲                  ▲
   Stdio / Console     FileSystem          Network          In-Memory
   (stdin / stdout /   (FileSystem iface:  (Net iface:      (ByteReader /
    stderr; output &    open->File,         TcpStream,       ByteWriter /
    outputLine format   listDir, stat,      TcpListener,     TextBuilder)
    via writer!)        makeDir, remove)    UdpSocket, Http)
        └──────────────────┴──────────────────┴──────────────────┘
           Minimal reentrant target host module (`comptime` `Module<HostBackend>`)
           (POSIX / Win32 / WASI / Browser-Host / Freestanding-Stub)
```

### 2. Explicit `Sync*` + `Async*` Contracts (Zero Hidden Waits, Zero Hidden Blocking)

Both sync and async interfaces are **explicitly named** (neither hides the other, zero ABI trap, zero hidden yields around locks, and zero hidden blocking syscalls inside async executors):

- **Explicit Sync Contracts (`T ! Error`, 0-alloc plain fn-ptr ABI):**
  - `SyncReader`: `pub readSync: fn(self: mut Self, buf: mut Slice<Byte>): Int ! Error;`
  - `SyncWriter`: `pub writeSync: fn(self: mut Self, data: Slice<Byte>): Int ! Error;`
  - `SyncFlusher`: `pub flushSync: fn(self: mut Self): Unit ! Error;`
  - `SyncBufferedReader`: `pub readLineSync: fn(self: mut Self): Option<String> ! Error;`
  - `SyncReadWriter`: `...SyncReader; ...SyncWriter;`
- **Explicit Async Contracts (`Task<T ! Error>`, explicit `.await`, adaptive dispatch + `$DynCoro`):**
  - `AsyncReader`: `pub readAsync: fn(self: mut Self, buf: mut Slice<Byte>): Task<Int ! Error>;`
  - `AsyncWriter`: `pub writeAsync: fn(self: mut Self, data: Slice<Byte>): Task<Int ! Error>;`
  - `AsyncFlusher`: `pub flushAsync: fn(self: mut Self): Task<Unit ! Error>;`
  - `AsyncBufferedReader`: `pub readLineAsync: fn(self: mut Self): Task<Option<String> ! Error>;`
  - `AsyncReadWriter`: `...AsyncReader; ...AsyncWriter;`
- **Explicit `*Sync` / `*Async` Method Names (Zero Collisions, Zero Hidden Waits):** `readSync`/`readAsync`, `writeSync`/`writeAsync`, `flushSync`/`flushAsync`, `readLineSync`/`readLineAsync` (and loop helpers `copySync`/`copyAsync`, `readAllSync`/`readAllAsync`, `writeAllSync`/`writeAllAsync`) make the programmer's sync vs. async choice explicit at every call site — zero hidden waits and zero collision when a type implements both interfaces.
- **No Universal Blanket `Sync* -> Async*` Bridge (Zero Hidden Executor Stalls):**
  - Arbitrary blocking `SyncReader`/`SyncWriter` implementations are **not** silently blanket-bridged into `Async*` (preventing blocking OS syscalls from freezing async executor threads).
  - **In-memory non-blocking types** (`ByteReader`, `ByteWriter`, `TextBuilder`) explicitly implement **both** `Sync*` and `Async*` directly (with `#inline(.Always)` + 0-byte `[no-suspend]` coroutine frames).
  - **OS / network handles** (`File`, `TcpStream`, `Stdio`) implement **true non-blocking `Async*`** (via Submit/Park) alongside `Sync*`.
  - Any arbitrary blocking `SyncReader`/`SyncWriter` intentionally used inside an async pipeline wraps through an explicit adapter (e.g., `BlockingReader`/`BlockingWriter` / thread-pool offload).
- **Adaptive Async Dispatch (`Monomorphic` + Hidden `$DynCoro`):**
  - Monomorphic generics (`fn<R: Type<AsyncReader>>(src: mut R)`) and bare-interface calls where concrete `R` is statically known specialize directly (inline state machine, 0-byte `[no-suspend]` frames, 0 heap allocation, 0 vtable).
  - When concrete `R` is unknown at compile time (open runtime-selected bare `AsyncReader`/`AsyncWriter`), the compiler boxes/erases the returned `Task` behind a hidden `$DynCoro` fat handle (`{ state_ptr, step_fn, drop_fn }`).
- **Minimal Combinator Surface:**
  - `Formattable`, `Parsable`, `ByteReader`, `ByteWriter`, `TextBuilder`, `Seeker`, `Closer`, `Path`, and all codecs (JSON/TOML/YAML/XML) stay **100% single-version pure/sync** (zero duplication).
  - One `copyAsync(dst: mut AsyncWriter, src: mut AsyncReader)` handles all non-blocking/async combinations; only the tiny stream-pumping loop helpers (`copySync`/`copyAsync`, `readAllSync`/`readAllAsync`, `writeAllSync`/`writeAllAsync`, `BufReader`, `BufWriter`) carry explicit sync + async variants.

### 3. Capability Injection & Configurable Ambient Default IO `context`

- **Libraries:** Always take explicit abstract capabilities (`SyncReader`, `SyncWriter`, `AsyncReader`, `AsyncWriter`, `FileSystem`, `Net`).
- **Platform host backend:** Selected at zero runtime cost via `comptime` (`Module<HostIoBackend>` — POSIX, Win32, WASI, Browser, Freestanding, leveraging Topic 017).
- **Configurable ambient default-IO `context` & canonical override syntax:**
  - Default ambient I/O context slots (`defaultIn: mut SyncReader`, `defaultOut: mut SyncWriter`, `defaultErr: mut SyncWriter`, `defaultFs: mut FileSystem`) are exposed via `$context.lt` / `lib/$preload.lt` so existing `io.outputLine(...)` calls require zero `context(...)` boilerplate while remaining overridable anywhere.
  - **Canonical scoped mutable override syntax:** `context (defaultOut = mut buf) { ... }` (`name = mut expr`, matching Lite call-site `mut` borrow placement; retiring legacy `context (mut dynLog = ml)` in `phase10-lexical-contexts.test.lts` and `docs/mut-qualifier-placement.md`).
  - Top-level convenience functions whose names clearly communicate what they do (`output`, `outputLine`, `errorLine`, `inputLine`, `inputAll`, `inputInt`, `inputFloat`, `inputBool`) read from that configurable ambient `context` and format/parse purely via `Formattable` and `Parsable` (retiring compiler magic variadic stringify).
  - **`core/file` top-level wrappers (obsolete compatibility shims only):** Thin top-level `file.{readText, writeText, readBytes, writeBytes, listDir, makeDir, remove, copy, symlink, realPath, makeTempDir, kindOf}` wrappers are retained strictly as **obsolete/deprecated compatibility shims** purely forwarding to ambient `defaultFs: FileSystem` over `T ! Error` and `Slice<Byte>`/`List<Byte>` (retiring all `(ok, error)` tuples and `List<Int>` byte lists completely); all new code and docs use `FileSystem` directly.
  - Tests and sandboxes redirect or capture default I/O cleanly via `context (defaultOut = mut buf) { ... }` without global mutable state.

### 4. Minimal Reentrant Host Boundary & Resource Lifecycle (`Closer` → `Drop`)

- **Purge legacy host FFI bloat:**
  - Retire duplicate `io.Reader` / `io.Writer` handle records, `IoReader` / `IoWriter` double-copying adapters, all global mutable side-channels (`io_reader_last_err`, `io_reader_last_line`, `fsLastErr`, `fsLastText`), host-side `ByteBuffer` / `read_int` / `read_float` / `read_bool` / `read_line`, legacy `(ok: Bool, error: String)` tuples, and `List<Int>` byte APIs.
  - All I/O operations standardize on `Slice<Byte>` and `T ! Error`.
  - Shrink the target host module to a minimal, reentrant, byte-level / Submit-Park primitive layer (e.g., `fdRead`, `fdWrite`, `fdFlush`, `fdSeek`, `fdClose`, minimal fs/net syscalls or host Submit/Park hooks).
  - **Error normalization & WASM split:** Normalize OS error codes into a target-independent `IoErrorKind` enum inside `Error`, with `TARGET_OS == "wasi"` importing `wasi_snapshot_preview1` directly (`wasi.lt`) and `TARGET_OS == "wasm"` (Browser/Playground) using minimal `sys_*` JS imports in `site/wasm-runtime.ts` (`browser.lt`).
- **Fallible `Closer` with Blanket `Drop`:**
  - Upgrade `Closer` (`lib/core/closer.lt`) to fallible `pub close: fn(self: mut Self): Unit ! Error;` (idempotent when called more than once).
  - Provide one universal blanket lifecycle bridge:
    ```lite
    pub Closer := interface {
        pub close: fn(self: mut Self): Unit ! Error;
    };

    pub impl Closer as Drop {
        drop := fn(self: mut Self): Unit {
            _ := mut self.close();
        };
    };
    ```
  - Every file, socket, pipe, or buffered stream automatically gets leak-free RAII cleanup via `Drop`, while callers who want to observe flush/close failures simply call `mut handle.close()!` explicitly.

## Examples

```lite
// 1. Writing formatted output works identically on any SyncWriter (memory, file, console)
writeGreeting := fn<W: Type<SyncWriter>>(w: mut W, name: String): Unit ! Error {
    writeLine(mut w, "Hello", name)!;
};

// 2. Non-blocking ByteWriter plugs straight into async copy at 0 cost via explicit `[no-suspend]` AsyncWriter impl
streamToMemory := fn(src: mut AsyncReader): Task<List<Byte> ! Error> {
    task {
        mut sink := ByteWriter.create();
        _ := copyAsync(mut sink, mut src).await!;
        sink.bytes()
    }
};

// 3. Explicit fallible close + automatic Drop safety via `impl Closer as Drop`
saveReport := fn(fs: mut FileSystem, path: String, body: String): Unit ! Error {
    mut f := mut fs.openWrite(path)!;
    writeAllSync(mut f, body.bytes())!;
    mut f.close()!; // catches flush/close errors; subsequent Drop is an idempotent no-op
};

// 4. Redirecting ambient default IO context in a test (no global mutation)
captureTest := fn(): String ! Error {
    mut buf := ByteWriter.create();
    context (defaultOut = mut buf) {
        outputLine("score:", 42);
    }
    buf.toText()!
};
```
