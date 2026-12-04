/** Lightweight zero-dependency JSON-RPC 2.0 stdio client for persistent `lite lsp` sessions. */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';

export type LspPosition = Readonly<{
  line: number;
  character: number;
}>;

export type LspRange = Readonly<{
  start: LspPosition;
  end: LspPosition;
}>;

export type LspDiagnostic = Readonly<{
  range: LspRange;
  severity?: number;
  source?: string;
  message: string;
}>;

export type LspLocation = Readonly<{
  uri: string;
  range: LspRange;
}>;

export type LspHover = Readonly<{
  contents: Readonly<{ kind: string; value: string }>;
}>;

export type LspCompletionItem = Readonly<{
  label: string;
  kind?: number;
  detail?: string;
}>;

export type LspDocumentSymbol = Readonly<{
  name: string;
  detail?: string;
  kind: number;
  range: LspRange;
  selectionRange: LspRange;
  children?: readonly LspDocumentSymbol[];
}>;

export type LspTextEdit = Readonly<{
  range: LspRange;
  newText: string;
}>;

export type LspWorkspaceEdit = Readonly<{
  changes?: Readonly<Record<string, readonly LspTextEdit[]>>;
}>;

export type LspInitializeResult = Readonly<{
  capabilities: Record<string, unknown>;
  serverInfo?: Readonly<{ name: string; version?: string }>;
}>;

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

/** Encodes a JSON-RPC 2.0 payload with an exact UTF-8 byte `Content-Length` header. */
export function encodeLspMessage(payload: unknown): Buffer {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii');
  return Buffer.concat([header, body]);
}

/** Stateful byte-stream decoder for LSP `Content-Length` framed JSON-RPC messages. */
export class LspMessageFramer {
  private buffer: Buffer = Buffer.alloc(0);

  push(chunk: Buffer): unknown[] {
    this.buffer = this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);
    const messages: unknown[] = [];
    while (true) {
      const headerEnd = this.buffer.indexOf('\r\n\r\n');
      if (headerEnd < 0) break;
      const headerText = this.buffer.subarray(0, headerEnd).toString('ascii');
      let contentLength = -1;
      for (const line of headerText.split('\r\n')) {
        const colon = line.indexOf(':');
        if (colon > 0 && line.slice(0, colon).trim().toLowerCase() === 'content-length') {
          contentLength = Number(line.slice(colon + 1).trim());
        }
      }
      if (!Number.isFinite(contentLength) || contentLength < 0) {
        this.buffer = this.buffer.subarray(headerEnd + 4);
        continue;
      }
      const frameEnd = headerEnd + 4 + contentLength;
      if (this.buffer.length < frameEnd) break;
      const bodyText = this.buffer.subarray(headerEnd + 4, frameEnd).toString('utf8');
      this.buffer = this.buffer.subarray(frameEnd);
      try {
        messages.push(JSON.parse(bodyText));
      } catch {
        // Ignore malformed frames rather than crashing the editor session.
      }
    }
    return messages;
  }
}

export type DiagnosticsListener = (uri: string, diagnostics: readonly LspDiagnostic[]) => void;

/** Persistent JSON-RPC 2.0 stdio client backed by `lite lsp`. */
export class LiteLspClient {
  private readonly command: string;
  private readonly args: readonly string[];
  private readonly cwd: string | undefined;
  private child: ChildProcessWithoutNullStreams | undefined = undefined;
  private readonly framer = new LspMessageFramer();
  private nextId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly diagListeners = new Set<DiagnosticsListener>();
  private started = false;
  private startPromise: Promise<LspInitializeResult> | undefined = undefined;
  private capabilities: Record<string, unknown> = {};

  constructor(command: string, cwd?: string, args: readonly string[] = ['lsp']) {
    this.command = command;
    this.cwd = cwd;
    this.args = args;
  }

  isRunning(): boolean {
    return this.child !== undefined && this.child.exitCode === null && !this.child.killed;
  }

  getCapabilities(): Record<string, unknown> {
    return this.capabilities;
  }

  onDiagnostics(listener: DiagnosticsListener): () => void {
    this.diagListeners.add(listener);
    return () => {
      this.diagListeners.delete(listener);
    };
  }

  async start(rootUri?: string): Promise<LspInitializeResult> {
    if (this.started && this.isRunning()) {
      return { capabilities: this.capabilities };
    }
    if (this.startPromise !== undefined) {
      return this.startPromise;
    }
    this.startPromise = this.spawnAndInitialize(rootUri);
    try {
      const res = await this.startPromise;
      this.started = true;
      return res;
    } finally {
      this.startPromise = undefined;
    }
  }

  private async spawnAndInitialize(rootUri?: string): Promise<LspInitializeResult> {
    const child = spawn(this.command, [...this.args], {
      cwd: this.cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child = child;

    child.stdout.on('data', (chunk: Buffer) => {
      for (const msg of this.framer.push(chunk)) {
        this.handleIncoming(msg);
      }
    });

    child.on('exit', () => {
      this.failAllPending('lite lsp exited');
      this.started = false;
      if (this.child === child) {
        this.child = undefined;
      }
    });

    child.on('error', (err) => {
      this.failAllPending(`lite lsp error: ${err.message}`);
      this.started = false;
      if (this.child === child) {
        this.child = undefined;
      }
    });

    const initResult = await this.request<LspInitializeResult>('initialize', {
      processId: process.pid,
      rootUri: rootUri ?? (this.cwd !== undefined ? `file://${this.cwd}` : null),
      capabilities: {
        textDocument: {
          hover: { contentFormat: ['markdown', 'plaintext'] },
          documentSymbol: { hierarchicalDocumentSymbolSupport: true },
        },
      },
    });
    this.capabilities = initResult?.capabilities ?? {};
    this.notify('initialized', {});
    return initResult;
  }

  private handleIncoming(raw: unknown): void {
    if (raw === null || typeof raw !== 'object') return;
    const msg = raw as Record<string, unknown>;
    if (typeof msg['id'] === 'number' && this.pending.has(msg['id'])) {
      const entry = this.pending.get(msg['id'])!;
      this.pending.delete(msg['id']);
      clearTimeout(entry.timer);
      if (msg['error'] !== undefined && msg['error'] !== null) {
        const errObj = msg['error'] as Record<string, unknown>;
        entry.reject(new Error(typeof errObj['message'] === 'string' ? errObj['message'] : 'LSP request failed'));
      } else {
        entry.resolve(msg['result']);
      }
      return;
    }
    if (msg['method'] === 'textDocument/publishDiagnostics' && msg['params'] !== null && typeof msg['params'] === 'object') {
      const params = msg['params'] as { uri?: unknown; diagnostics?: unknown };
      if (typeof params.uri === 'string' && Array.isArray(params.diagnostics)) {
        const diags = params.diagnostics as LspDiagnostic[];
        for (const listener of this.diagListeners) {
          listener(params.uri, diags);
        }
      }
    }
  }

  private failAllPending(reason: string): void {
    for (const [id, entry] of this.pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
      this.pending.delete(id);
    }
  }

  request<T>(method: string, params?: unknown, timeoutMs = 15_000): Promise<T> {
    if (!this.isRunning() || this.child === undefined) {
      return Promise.reject(new Error('lite lsp is not running'));
    }
    const id = this.nextId++;
    const payload: Record<string, unknown> = { jsonrpc: '2.0', id, method };
    if (params !== undefined) payload['params'] = params;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`LSP request timed out: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });
      this.child!.stdin.write(encodeLspMessage(payload));
    });
  }

  notify(method: string, params?: unknown): void {
    if (!this.isRunning() || this.child === undefined) return;
    const payload: Record<string, unknown> = { jsonrpc: '2.0', method };
    if (params !== undefined) payload['params'] = params;
    this.child.stdin.write(encodeLspMessage(payload));
  }

  didOpen(uri: string, text: string, version = 1): void {
    this.notify('textDocument/didOpen', {
      textDocument: { uri, languageId: 'lite', version, text },
    });
  }

  didChange(uri: string, text: string, version: number): void {
    this.notify('textDocument/didChange', {
      textDocument: { uri, version },
      contentChanges: [{ text }],
    });
  }

  didSave(uri: string, text?: string): void {
    const params: Record<string, unknown> = { textDocument: { uri } };
    if (text !== undefined) params['text'] = text;
    this.notify('textDocument/didSave', params);
  }

  didClose(uri: string): void {
    this.notify('textDocument/didClose', { textDocument: { uri } });
  }

  hover(uri: string, line: number, character: number): Promise<LspHover | null> {
    return this.request<LspHover | null>('textDocument/hover', {
      textDocument: { uri },
      position: { line, character },
    });
  }

  definition(uri: string, line: number, character: number): Promise<LspLocation | null> {
    return this.request<LspLocation | null>('textDocument/definition', {
      textDocument: { uri },
      position: { line, character },
    });
  }

  completion(uri: string, line: number, character: number): Promise<LspCompletionItem[]> {
    return this.request<LspCompletionItem[]>('textDocument/completion', {
      textDocument: { uri },
      position: { line, character },
    });
  }

  documentSymbol(uri: string): Promise<LspDocumentSymbol[]> {
    return this.request<LspDocumentSymbol[]>('textDocument/documentSymbol', {
      textDocument: { uri },
    });
  }

  formatting(uri: string, tabSize = 4, insertSpaces = true): Promise<LspTextEdit[]> {
    return this.request<LspTextEdit[]>('textDocument/formatting', {
      textDocument: { uri },
      options: { tabSize, insertSpaces },
    });
  }

  rename(uri: string, line: number, character: number, newName: string): Promise<LspWorkspaceEdit | null> {
    return this.request<LspWorkspaceEdit | null>('textDocument/rename', {
      textDocument: { uri },
      position: { line, character },
      newName,
    });
  }

  async stop(): Promise<void> {
    const child = this.child;
    if (child === undefined) return;
    try {
      if (this.isRunning()) {
        await this.request('shutdown', undefined, 3_000).catch(() => undefined);
        this.notify('exit');
      }
    } finally {
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null || child.killed) {
          resolve();
          return;
        }
        const killTimer = setTimeout(() => {
          child.kill('SIGTERM');
          resolve();
        }, 1_500);
        child.once('exit', () => {
          clearTimeout(killTimer);
          resolve();
        });
      });
      this.started = false;
      if (this.child === child) {
        this.child = undefined;
      }
    }
  }
}
