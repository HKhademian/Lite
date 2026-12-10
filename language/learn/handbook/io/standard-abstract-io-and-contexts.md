# Standard Abstract I/O & Contexts

Lite separates I/O contracts from host backends. Write your application logic against abstract interfaces—`SyncReader`, `SyncWriter`, `AsyncReader`, `AsyncWriter`, `FileSystem`, and `Net`—so the exact same code runs against real OS resources in production and pure-Lite in-memory providers in tests or the Browser Playground.

## Start: In-Memory Readers, Writers & Virtual Filesystems

Start with zero host setup using [`core/reader`](lite://module/core/reader) (`ByteReader`), [`core/writer`](lite://module/core/writer) (`ByteWriter`), [`core/text-builder`](lite://module/core/text-builder) (`TextBuilder`), and [`core/file`](lite://module/core/file) (`MemoryFileSystem`):

```lite
mut src := reader.ByteReader.fromText("hello lite");
mut dst := writer.ByteWriter.create();
copied := stream.copySync(mut dst, mut src) else { 0 };
text := dst.toText() else { "" };

mut mem := fs.MemoryFileSystem.create();
_ := mut mem.writeText("/greet.txt", text);
loaded := mut mem.readText("/greet.txt") else { "" };
io.outputLine(copied, loaded, mem.kindOf("/greet.txt") == .File);

fs := import "core/file";
io := import "core/io";
reader := import "core/reader";
stream := import "core/stream";
writer := import "core/writer";
```

## Build: Abstract Streams, Buffered I/O & Polymorphic `FileSystem` / `Net`

### Sync & Async Stream Interfaces (`core/stream`) and Buffered Wrappers (`core/buf`)

[`core/stream`](lite://module/core/stream) defines orthogonal synchronous and asynchronous contracts (`SyncReader`, `SyncWriter`, `SyncFlusher`, `SyncBufferedReader`, `AsyncReader`, `AsyncWriter`, `AsyncFlusher`, `AsyncBufferedReader`), plus `BlockingReader` / `BlockingWriter` adapters and convenience helpers (`stream.writeTextSync`, `stream.writeTextAsync`, `stream.readAllTextSync`, `stream.readAllTextAsync`, `stream.copySync`, `stream.copyAsync`).

Wrap any `SyncReader` or `SyncWriter` with [`core/buf`](lite://module/core/buf)'s `SyncBufReader<R>` and `SyncBufWriter<W>` (or `AsyncBufReader<R>` / `AsyncBufWriter<W>`) for buffered line reading and batched writes:

```lite
mut br := buf.SyncBufReader<reader.ByteReader>.create(reader.ByteReader.fromText("alpha\nbeta\n"));
firstLine := (mut br.readLineSync() else { .None }) else { "" };
secondLine := (mut br.readLineSync() else { .None }) else { "" };

mut bw := buf.SyncBufWriter<writer.ByteWriter>.create(writer.ByteWriter.create());
_w := stream.writeTextSync(mut bw, firstLine + "+" + secondLine);
_f := mut bw.flushSync();
out := bw.inner.toText() else { "" };
io.outputLine(out);

buf := import "core/buf";
io := import "core/io";
reader := import "core/reader";
stream := import "core/stream";
writer := import "core/writer";
```

### Polymorphic `FileSystem` (`HostFileSystem` vs. `MemoryFileSystem`)

Accept `store: mut fs.FileSystem` so callers can pass `fs.hostFs()` (`HostFileSystem`) on CLI hosts or `fs.MemoryFileSystem.create()` in deterministic tests and WebAssembly sandboxes:

```lite
writeReport := fn(store: mut fs.FileSystem, path: String, sink: mut stream.SyncWriter): Unit ! Error {
    mut store.writeText(path, "lite-io")!;
    body := mut store.readText(path)!;
    stream.writeTextSync(mut sink, "read:" + body)
};

mut mem := fs.MemoryFileSystem.create();
mut bw := writer.ByteWriter.create();
_ := writeReport(mut mem, "/note.txt", mut bw) else { io.exit(1); };
io.outputLine(bw.toText() else { "" });

fs := import "core/file";
io := import "core/io";
stream := import "core/stream";
writer := import "core/writer";
{ Error } := import "type/error";
{ String } := import "type/string";
{ Unit } := import "type/unit";
```

### Polymorphic `Net` (`HostNet` vs. `LoopbackNet`)

[`core/net`](lite://module/core/net) applies the same pattern to networking via the `Net` interface (`tcpListen`, `tcpConnect`, `udpBind`). Use `net.hostNet()` (`HostNet`) for OS sockets and `net.LoopbackNet.create()` (`LoopbackNet`) for deterministic in-memory TCP/UDP testing with zero open ports—both return `TcpStream` handles implementing `SyncReader`, `SyncWriter`, `AsyncReader`, and `AsyncWriter`:

```lite
echoOnce := fn(provider: mut net.Net): String ! Error {
    mut listener := mut provider.tcpListen("127.0.0.1", 0)!;
    port := listener.localPort()!;
    mut client := mut provider.tcpConnect("127.0.0.1", port)!;
    mut server := mut listener.acceptSync()!;
    stream.writeTextSync(mut client, "ping")!;
    mut client.close();
    msg := stream.readAllTextSync(mut server)!;
    mut server.close();
    mut listener.close();
    .ok(msg)
};

mut lb := net.LoopbackNet.create();
reply := echoOnce(mut lb) else { "err" };
io.outputLine(reply);

io := import "core/io";
net := import "core/net";
stream := import "core/stream";
{ Error } := import "type/error";
{ String } := import "type/string";
```

## Master: Lexical Context Redirection (`context (defaultOut = mut ...)`)

Standard I/O helpers read their active providers through lexical `context(...)` slots—such as `defaultOut: mut SyncWriter` in [`core/io`](lite://module/core/io) and `defaultFs: mut FileSystem` in [`core/file`](lite://module/core/file). Override a slot cleanly for a lexical scope with `context (name = mut value) { ... }` to capture output into a `TextBuilder` or sandbox filesystem calls without threading extra parameters everywhere:

```lite
mut captured: tb.TextBuilder;
context (defaultOut = mut captured) {
    io.output("captured=ok");
}

mut mem := fs.MemoryFileSystem.create();
saved := context (defaultFs = mut mem) {
    _ := fs.writeText("/cfg.txt", "v2");
    fs.readText("/cfg.txt") else { "" }
};

io.outputLine(captured.build(), saved);

fs := import "core/file";
io := import "core/io";
tb := import "core/text-builder";
```

See the verified example [abstract-io-and-vfs.lts](lite://repo/language/examples/abstract-io-and-vfs.lts), plus [`core/stream`](lite://module/core/stream), [`core/buf`](lite://module/core/buf), [`core/reader`](lite://module/core/reader), [`core/writer`](lite://module/core/writer), [`core/text-builder`](lite://module/core/text-builder), [`core/file`](lite://module/core/file), [`core/net`](lite://module/core/net), and [Imports, Visibility & Core I/O](lite://handbook/imports-visibility-and-io).

## Next Chapter

Continue to [Native C11, Optimization & Tooling](lite://handbook/native-c11-and-optimization).
