# Topic 018 — Standard Abstract IO Operations

Status: **Locked & Reported (2026-12-07)**.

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
  + 0-cost `[no-suspend]` blanket bridges: `Sync*` -> `Async*`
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

### 2. Explicit `Sync*` + `Async*` Contracts with Zero-Cost `[no-suspend]` Blanket Bridges

Both sync and async interfaces are **explicitly named** (neither hides the other, zero ABI trap on `dyn`, zero hidden yields around locks), connected by zero-cost `[no-suspend]` blanket bridges so **every sync stream automatically works in any async pipeline**:

- **Explicit Sync Contracts (`T ! Error`, 0-alloc plain fn-ptr `dyn` ABI):**
  - `SyncReader`: `pub readSync: fn(self: mut Self, buf: mut Slice<Byte>): Int ! Error;`
  - `SyncWriter`: `pub writeSync: fn(self: mut Self, data: Slice<Byte>): Int ! Error;`
  - `SyncFlusher`: `pub flushSync: fn(self: mut Self): Unit ! Error;`
  - `SyncBufferedReader`: `pub readLineSync: fn(self: mut Self): Option<String> ! Error;`
  - `SyncReadWriter`: `...SyncReader; ...SyncWriter;`
- **Explicit Async Contracts (`Task<T ! Error>`, explicit `.await`, clean `dyn` Task ABI):**
  - `AsyncReader`: `pub readAsync: fn(self: mut Self, buf: mut Slice<Byte>): Task<Int ! Error>;`
  - `AsyncWriter`: `pub writeAsync: fn(self: mut Self, data: Slice<Byte>): Task<Int ! Error>;`
  - `AsyncFlusher`: `pub flushAsync: fn(self: mut Self): Task<Unit ! Error>;`
  - `AsyncBufferedReader`: `pub readLineAsync: fn(self: mut Self): Task<Option<String> ! Error>;`
  - `AsyncReadWriter`: `...AsyncReader; ...AsyncWriter;`
- **Explicit `*Sync` / `*Async` Method Names (Zero Collisions, Zero Hidden Waits):** `readSync`/`readAsync`, `writeSync`/`writeAsync`, `flushSync`/`flushAsync`, `readLineSync`/`readLineAsync` (and loop helpers `copySync`/`copyAsync`, `readAllSync`/`readAllAsync`, `writeAllSync`/`writeAllAsync`) make the programmer's sync vs. async choice explicit at every call site — zero hidden waits and zero collision when a sync type implements both interfaces via the blanket bridge.
- **Zero-Cost `[no-suspend]` Blanket Bridges:**
  - `pub impl SyncReader as AsyncReader { readAsync := fn(self: mut Self, buf: mut Slice<Byte>): Task<Int ! Error> #inline(.Always) { task { mut self.readSync(buf) } }; };`
  - `pub impl SyncWriter as AsyncWriter` (and `SyncFlusher as AsyncFlusher`, `SyncBufferedReader as AsyncBufferedReader`).
  - Lite's `[no-suspend]` pass strips the coroutine frame to 0 bytes for sync implementations.
- **Minimal Combinator Surface:**
  - `Formattable`, `Parsable`, `ByteReader`, `ByteWriter`, `TextBuilder`, `Seeker`, `Closer`, `Path`, and all codecs (JSON/TOML/YAML/XML) stay **100% single-version pure/sync** (zero duplication).
  - One `copyAsync(dst: mut AsyncWriter, src: mut AsyncReader)` handles all 4 combinations (sync→sync, sync→async, async→sync, async→async); only the tiny stream-pumping loop helpers (`copySync`/`copyAsync`, `readAllSync`/`readAllAsync`, `writeAllSync`/`writeAllAsync`, `BufReader`, `BufWriter`) carry explicit sync + async variants.

### 3. Capability Injection & Configurable Ambient Default IO `context`

- **Libraries:** Always take explicit abstract capabilities (`SyncReader`, `SyncWriter`, `AsyncReader`, `AsyncWriter`, `FileSystem`, `Net`).
- **Platform host backend:** Selected at zero runtime cost via `comptime` (`Module<HostIoBackend>` — POSIX, Win32, WASI, Browser, Freestanding, leveraging Topic 017).
- **Configurable ambient default-IO `context`:**
  - Default ambient I/O context is typed over abstract **`SyncReader` / `SyncWriter` / `SyncReadWriter`** (e.g., `defaultIo`, NOT hardcoded POSIX `stdout`!).
  - Top-level convenience functions whose names clearly communicate what they do (`output`, `outputLine`, `errorLine`, `inputLine`, `inputAll`, `inputInt`, `inputFloat`, `inputBool`) read from that configurable ambient `context` and format/parse purely via `Formattable` and `Parsable` (retiring compiler magic variadic stringify).
  - Tests and sandboxes redirect or capture default I/O cleanly via `context (...) { ... }` without global mutable state.

### 4. Minimal Reentrant Host Boundary & Resource Lifecycle (`Closer` → `Drop`)

- **Purge legacy host FFI bloat:**
  - Retire duplicate `io.Reader` / `io.Writer` handle records, `IoReader` / `IoWriter` double-copying adapters, all global mutable side-channels (`io_reader_last_err`, `io_reader_last_line`, `fsLastErr`, `fsLastText`), host-side `ByteBuffer` / `read_int` / `read_float` / `read_bool` / `read_line`, legacy `(ok: Bool, error: String)` tuples, and `List<Int>` byte APIs.
  - All I/O operations standardize on `Slice<Byte>` and `T ! Error`.
  - Shrink the target host module to a minimal, reentrant, byte-level / Submit-Park primitive layer (e.g., `fdRead`, `fdWrite`, `fdFlush`, `fdSeek`, `fdClose`, minimal fs/net syscalls or host Submit/Park hooks).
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

// 2. Sync ByteWriter plugs straight into async copy / join at 0 cost via blanket `SyncWriter as AsyncWriter`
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
