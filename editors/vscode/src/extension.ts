/** VS Code extension entry point for Lite: persistent `lite lsp` client + subprocess fallback. */
import { execFile, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import {
  parseLiteCompletions,
  parseLiteDefinition,
  parseLiteDiagnostics,
  resolveLiteExecutable,
} from './helpers.ts';
import {
  LiteLspClient,
  type LspDocumentSymbol,
  type LspRange,
} from './lsp-client.ts';

type VscodeTextDocument = Readonly<{
  languageId: string;
  isDirty: boolean;
  version: number;
  uri: Readonly<{ scheme: string; fsPath: string; toString(): string }>;
  lineCount: number;
  lineAt(line: number): Readonly<{ text: string }>;
  getText(): string;
  save(): Promise<boolean>;
}>;

type VscodePosition = Readonly<{
  line: number;
  character: number;
}>;

type VscodeContext = Readonly<{
  subscriptions: Array<{ dispose(): void }>;
}>;

const require = createRequire(import.meta.url);
// Loaded at runtime inside the VS Code extension host.
const vscode = require('vscode') as any;

let activeLspClient: LiteLspClient | undefined = undefined;
let activeLspKey = '';

function useLspEnabled(): boolean {
  return Boolean(vscode.workspace.getConfiguration('lite').get('useLsp', true));
}

function getLiteCommand(document?: VscodeTextDocument): { command: string; cwd: string | undefined } {
  const config = vscode.workspace.getConfiguration('lite');
  const configured = String(config.get('executablePath') ?? '');
  const folder = document !== undefined
    ? vscode.workspace.getWorkspaceFolder(document.uri)?.uri.fsPath
    : vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  const cwd = folder ?? (document !== undefined ? dirname(document.uri.fsPath) : undefined);
  return { command: resolveLiteExecutable(folder, configured), cwd };
}

function lspRangeToVscode(range: LspRange): unknown {
  return new vscode.Range(
    new vscode.Position(Math.max(0, range.start.line), Math.max(0, range.start.character)),
    new vscode.Position(Math.max(0, range.end.line), Math.max(0, range.end.character)),
  );
}

function lspSeverityToVscode(severity?: number): number {
  if (severity === 2) return vscode.DiagnosticSeverity.Warning;
  if (severity === 3) return vscode.DiagnosticSeverity.Information;
  if (severity === 4) return vscode.DiagnosticSeverity.Hint;
  return vscode.DiagnosticSeverity.Error;
}

function lspCompletionKindToVscode(kind?: number): number {
  switch (kind) {
    case 2: return vscode.CompletionItemKind.Method;
    case 3: return vscode.CompletionItemKind.Function;
    case 5: return vscode.CompletionItemKind.Field;
    case 6: return vscode.CompletionItemKind.Variable;
    case 8: return vscode.CompletionItemKind.Interface;
    case 9: return vscode.CompletionItemKind.Module;
    case 10: return vscode.CompletionItemKind.Property;
    case 13: return vscode.CompletionItemKind.Enum;
    case 20: return vscode.CompletionItemKind.EnumMember;
    case 22: return vscode.CompletionItemKind.Struct;
    case 25: return vscode.CompletionItemKind.TypeParameter;
    default: return vscode.CompletionItemKind.Text;
  }
}

function lspSymbolToVscode(sym: LspDocumentSymbol): unknown {
  const kind = Math.max(0, (sym.kind ?? 12) - 1);
  const item = new vscode.DocumentSymbol(
    sym.name,
    sym.detail ?? '',
    kind,
    lspRangeToVscode(sym.range),
    lspRangeToVscode(sym.selectionRange),
  );
  if (Array.isArray(sym.children) && sym.children.length > 0) {
    item.children = sym.children.map((child) => lspSymbolToVscode(child));
  }
  return item;
}

async function ensureLspClient(
  diagnostics: { set(uri: unknown, items: unknown[]): void; delete(uri: unknown): void },
  document?: VscodeTextDocument,
): Promise<LiteLspClient | undefined> {
  if (!useLspEnabled()) return undefined;
  const { command, cwd } = getLiteCommand(document);
  const key = `${command}::${cwd ?? ''}`;
  if (activeLspClient !== undefined && activeLspClient.isRunning() && activeLspKey === key) {
    return activeLspClient;
  }
  if (activeLspClient !== undefined) {
    await activeLspClient.stop().catch(() => undefined);
    activeLspClient = undefined;
  }
  const client = new LiteLspClient(command, cwd);
  client.onDiagnostics((uri, diags) => {
    const parsedUri = vscode.Uri.parse(uri);
    const items = diags.map((d) => {
      const diag = new vscode.Diagnostic(lspRangeToVscode(d.range), d.message, lspSeverityToVscode(d.severity));
      diag.source = d.source ?? 'lite';
      return diag;
    });
    diagnostics.set(parsedUri, items);
  });
  try {
    await client.start(cwd !== undefined ? vscode.Uri.file(cwd).toString() : undefined);
    activeLspClient = client;
    activeLspKey = key;
    return client;
  } catch {
    await client.stop().catch(() => undefined);
    return undefined;
  }
}

function checkDocumentSubprocess(
  document: VscodeTextDocument,
  collection: { set(uri: unknown, diagnostics: unknown[]): void; delete(uri: unknown): void },
): void {
  if (document.languageId !== 'lite' || document.uri.scheme !== 'file') return;
  const { command, cwd } = getLiteCommand(document);
  execFile(command, ['check', document.uri.fsPath], { cwd, encoding: 'utf8', timeout: 15_000 }, (error, _stdout, stderr) => {
    if (error === null) {
      collection.set(document.uri, []);
      return;
    }
    const output = (stderr || error.message || '').trim();
    const parsed = parseLiteDiagnostics(output);
    const items = parsed.map((diag) => {
      const start = new vscode.Position(diag.line, diag.column);
      const end = new vscode.Position(diag.line, diag.column + 1);
      return new vscode.Diagnostic(new vscode.Range(start, end), diag.message, vscode.DiagnosticSeverity.Error);
    });
    collection.set(document.uri, items);
  });
}

function formatDocumentSubprocess(document: VscodeTextDocument): Promise<unknown[]> {
  return new Promise((resolve) => {
    const { command, cwd } = getLiteCommand(document);
    const child = spawn(command, ['fmt', '-'], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    const stdout: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.on('error', () => resolve([]));
    child.on('close', (code) => {
      if (code !== 0) {
        resolve([]);
        return;
      }
      const formatted = Buffer.concat(stdout).toString('utf8');
      const original = document.getText();
      if (formatted === original) {
        resolve([]);
        return;
      }
      const lastLine = Math.max(0, document.lineCount - 1);
      const lastCol = document.lineAt(lastLine).text.length;
      const fullRange = new vscode.Range(new vscode.Position(0, 0), new vscode.Position(lastLine, lastCol));
      resolve([vscode.TextEdit.replace(fullRange, formatted)]);
    });
    child.stdin.end(document.getText());
  });
}

function runQueryCommand(document: VscodeTextDocument, args: readonly string[]): Promise<string> {
  return new Promise((resolve) => {
    if (document.languageId !== 'lite' || document.uri.scheme !== 'file') {
      resolve('');
      return;
    }
    const { command, cwd } = getLiteCommand(document);
    const child = spawn(command, [...args], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    const stdout: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.on('error', () => resolve(''));
    child.on('close', (code) => {
      if (code !== 0) {
        resolve('');
        return;
      }
      resolve(Buffer.concat(stdout).toString('utf8'));
    });
    child.stdin.end(document.getText());
  });
}

function completionKindToVscode(kind: string): number {
  switch (kind) {
    case 'type': return vscode.CompletionItemKind.Struct;
    case 'method': return vscode.CompletionItemKind.Method;
    case 'function': return vscode.CompletionItemKind.Function;
    case 'field': return vscode.CompletionItemKind.Field;
    case 'const': return vscode.CompletionItemKind.Constant;
    default: return vscode.CompletionItemKind.Text;
  }
}

async function provideCompletions(
  diagnostics: { set(uri: unknown, items: unknown[]): void; delete(uri: unknown): void },
  document: VscodeTextDocument,
  position: VscodePosition,
): Promise<unknown[]> {
  if (document.languageId !== 'lite' || document.uri.scheme !== 'file') return [];
  const client = await ensureLspClient(diagnostics, document);
  if (client !== undefined) {
    const items = await client.completion(document.uri.toString(), position.line, position.character).catch(() => []);
    return items.map((item) => {
      const entry = new vscode.CompletionItem(item.label, lspCompletionKindToVscode(item.kind));
      if (item.detail !== undefined && item.detail !== '') entry.detail = item.detail;
      return entry;
    });
  }
  const raw = await runQueryCommand(document, [
    'check',
    '--complete',
    `${position.line + 1}:${position.character + 1}`,
    '--stdin',
    document.uri.fsPath,
  ]);
  return parseLiteCompletions(raw).map((item) => {
    const entry = new vscode.CompletionItem(item.label, completionKindToVscode(item.kind));
    if (item.detail !== '') entry.detail = item.detail;
    return entry;
  });
}

async function provideDefinition(
  diagnostics: { set(uri: unknown, items: unknown[]): void; delete(uri: unknown): void },
  document: VscodeTextDocument,
  position: VscodePosition,
): Promise<unknown | undefined> {
  if (document.languageId !== 'lite' || document.uri.scheme !== 'file') return undefined;
  const client = await ensureLspClient(diagnostics, document);
  if (client !== undefined) {
    const loc = await client.definition(document.uri.toString(), position.line, position.character).catch(() => null);
    if (loc === null || loc === undefined) return undefined;
    return new vscode.Location(vscode.Uri.parse(loc.uri), lspRangeToVscode(loc.range));
  }
  const raw = await runQueryCommand(document, [
    'check',
    '--definition',
    `${position.line + 1}:${position.character + 1}`,
    '--stdin',
    document.uri.fsPath,
  ]);
  const def = parseLiteDefinition(raw);
  if (def === undefined) return undefined;
  const line = Math.max(0, def.line - 1);
  const col = Math.max(0, def.column - 1);
  return new vscode.Location(vscode.Uri.file(def.file), new vscode.Position(line, col));
}

async function provideHover(
  diagnostics: { set(uri: unknown, items: unknown[]): void; delete(uri: unknown): void },
  document: VscodeTextDocument,
  position: VscodePosition,
): Promise<unknown | undefined> {
  if (document.languageId !== 'lite' || document.uri.scheme !== 'file') return undefined;
  const client = await ensureLspClient(diagnostics, document);
  if (client === undefined) return undefined;
  const res = await client.hover(document.uri.toString(), position.line, position.character).catch(() => null);
  if (res === null || res === undefined || typeof res.contents?.value !== 'string') return undefined;
  const md = new vscode.MarkdownString(res.contents.value);
  md.isTrusted = true;
  return new vscode.Hover(md);
}

async function provideDocumentSymbols(
  diagnostics: { set(uri: unknown, items: unknown[]): void; delete(uri: unknown): void },
  document: VscodeTextDocument,
): Promise<unknown[]> {
  if (document.languageId !== 'lite' || document.uri.scheme !== 'file') return [];
  const client = await ensureLspClient(diagnostics, document);
  if (client === undefined) return [];
  const syms = await client.documentSymbol(document.uri.toString()).catch(() => []);
  return Array.isArray(syms) ? syms.map((s) => lspSymbolToVscode(s)) : [];
}

async function provideFormatting(
  diagnostics: { set(uri: unknown, items: unknown[]): void; delete(uri: unknown): void },
  document: VscodeTextDocument,
): Promise<unknown[]> {
  if (document.languageId !== 'lite' || document.uri.scheme !== 'file') return [];
  const client = await ensureLspClient(diagnostics, document);
  if (client !== undefined) {
    const edits = await client.formatting(document.uri.toString()).catch(() => null);
    if (Array.isArray(edits)) {
      return edits.map((ed) => vscode.TextEdit.replace(lspRangeToVscode(ed.range), ed.newText));
    }
  }
  return formatDocumentSubprocess(document);
}

async function provideRename(
  diagnostics: { set(uri: unknown, items: unknown[]): void; delete(uri: unknown): void },
  document: VscodeTextDocument,
  position: VscodePosition,
  newName: string,
): Promise<unknown | undefined> {
  if (document.languageId !== 'lite' || document.uri.scheme !== 'file') return undefined;
  const client = await ensureLspClient(diagnostics, document);
  if (client === undefined) return undefined;
  const edit = await client.rename(document.uri.toString(), position.line, position.character, newName).catch(() => null);
  if (edit === null || edit === undefined || edit.changes === undefined) return undefined;
  const wsEdit = new vscode.WorkspaceEdit();
  for (const [uri, edits] of Object.entries(edit.changes)) {
    const targetUri = vscode.Uri.parse(uri);
    for (const ed of edits) {
      wsEdit.replace(targetUri, lspRangeToVscode(ed.range), ed.newText);
    }
  }
  return wsEdit;
}

export function activate(context: VscodeContext): void {
  const diagnostics = vscode.languages.createDiagnosticCollection('lite');
  context.subscriptions.push(diagnostics);

  const syncOpen = (doc: VscodeTextDocument): void => {
    if (doc.languageId !== 'lite' || doc.uri.scheme !== 'file') return;
    void ensureLspClient(diagnostics, doc).then((client) => {
      if (client !== undefined) {
        client.didOpen(doc.uri.toString(), doc.getText(), doc.version);
      } else {
        checkDocumentSubprocess(doc, diagnostics);
      }
    });
  };

  for (const doc of vscode.workspace.textDocuments as VscodeTextDocument[]) {
    syncOpen(doc);
  }

  context.subscriptions.push(
    {
      dispose() {
        void activeLspClient?.stop();
        activeLspClient = undefined;
      },
    },
    vscode.workspace.onDidOpenTextDocument((doc: VscodeTextDocument) => {
      syncOpen(doc);
    }),
    vscode.workspace.onDidChangeTextDocument((event: Readonly<{ document: VscodeTextDocument }>) => {
      const doc = event.document;
      if (doc.languageId !== 'lite' || doc.uri.scheme !== 'file') return;
      void ensureLspClient(diagnostics, doc).then((client) => {
        if (client !== undefined) {
          client.didChange(doc.uri.toString(), doc.getText(), doc.version);
        }
      });
    }),
    vscode.workspace.onDidSaveTextDocument((doc: VscodeTextDocument) => {
      if (doc.languageId !== 'lite' || doc.uri.scheme !== 'file') return;
      const checkOnSave = Boolean(vscode.workspace.getConfiguration('lite').get('checkOnSave', true));
      if (!checkOnSave) return;
      void ensureLspClient(diagnostics, doc).then((client) => {
        if (client !== undefined) {
          client.didSave(doc.uri.toString(), doc.getText());
        } else {
          checkDocumentSubprocess(doc, diagnostics);
        }
      });
    }),
    vscode.workspace.onDidCloseTextDocument((doc: VscodeTextDocument) => {
      if (doc.languageId === 'lite' && doc.uri.scheme === 'file' && activeLspClient?.isRunning()) {
        activeLspClient.didClose(doc.uri.toString());
      }
      diagnostics.delete(doc.uri);
    }),
    vscode.languages.registerDocumentFormattingEditProvider('lite', {
      provideDocumentFormattingEdits(doc: VscodeTextDocument) {
        return provideFormatting(diagnostics, doc);
      },
    }),
    vscode.languages.registerCompletionItemProvider('lite', {
      provideCompletionItems(doc: VscodeTextDocument, pos: VscodePosition) {
        return provideCompletions(diagnostics, doc, pos);
      },
    }, '.'),
    vscode.languages.registerDefinitionProvider('lite', {
      provideDefinition(doc: VscodeTextDocument, pos: VscodePosition) {
        return provideDefinition(diagnostics, doc, pos);
      },
    }),
    vscode.languages.registerHoverProvider('lite', {
      provideHover(doc: VscodeTextDocument, pos: VscodePosition) {
        return provideHover(diagnostics, doc, pos);
      },
    }),
    vscode.languages.registerDocumentSymbolProvider('lite', {
      provideDocumentSymbols(doc: VscodeTextDocument) {
        return provideDocumentSymbols(diagnostics, doc);
      },
    }),
    vscode.languages.registerRenameProvider('lite', {
      provideRenameEdits(doc: VscodeTextDocument, pos: VscodePosition, newName: string) {
        return provideRename(diagnostics, doc, pos, newName);
      },
    }),
    vscode.commands.registerCommand('lite.checkFile', () => {
      const doc = vscode.window.activeTextEditor?.document as VscodeTextDocument | undefined;
      if (doc === undefined || doc.languageId !== 'lite' || doc.uri.scheme !== 'file') return;
      void ensureLspClient(diagnostics, doc).then((client) => {
        if (client !== undefined) {
          client.didChange(doc.uri.toString(), doc.getText(), doc.version);
        } else {
          checkDocumentSubprocess(doc, diagnostics);
        }
      });
    }),
    vscode.commands.registerCommand('lite.runFile', async () => {
      const doc = vscode.window.activeTextEditor?.document as VscodeTextDocument | undefined;
      if (doc === undefined || doc.languageId !== 'lite') return;
      if (doc.isDirty) await doc.save();
      const { command } = getLiteCommand(doc);
      const terminal = vscode.window.activeTerminal ?? vscode.window.createTerminal('Lite');
      terminal.show(true);
      const quotedCmd = command.includes(' ') ? `"${command}"` : command;
      const quotedFile = `"${doc.uri.fsPath.replaceAll('"', '\\"')}"`;
      terminal.sendText(`${quotedCmd} run ${quotedFile}`);
    }),
  );
}

export async function deactivate(): Promise<void> {
  if (activeLspClient !== undefined) {
    await activeLspClient.stop().catch(() => undefined);
    activeLspClient = undefined;
  }
}
