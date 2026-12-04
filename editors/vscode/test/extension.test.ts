/** Tests for VS Code extension helpers and built extension bundle. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  parseLiteCompletions,
  parseLiteDefinition,
  parseLiteDiagnostics,
  resolveLiteExecutable,
} from '../src/helpers.ts';

const extRoot = dirname(import.meta.dirname);
const repoRoot = dirname(dirname(extRoot));

test('parseLiteDiagnostics extracts 0-based line, column, and message', () => {
  const diags = parseLiteDiagnostics('example.lts:5:10: unknown value io\n1:2: unexpected token\n');
  assert.deepEqual(diags, [
    { line: 4, column: 9, message: 'unknown value io' },
    { line: 0, column: 1, message: 'unexpected token' },
  ]);
});

test('parseLiteCompletions and parseLiteDefinition parse semantic query JSON payloads', () => {
  const items = parseLiteCompletions(
    JSON.stringify({
      ok: true,
      context: 'type',
      owner: 'PriorityQueue<Int, Int>',
      elapsedMs: 4,
      items: [{ label: 'Entry', kind: 'type', detail: 'PriorityQueue<Int, Int>.Entry', file: 'lib/ds/heap.lt', line: 57, column: 22 }],
    }),
  );
  assert.deepEqual(items, [
    { label: 'Entry', kind: 'type', detail: 'PriorityQueue<Int, Int>.Entry', file: 'lib/ds/heap.lt', line: 57, column: 22 },
  ]);
  assert.deepEqual(parseLiteCompletions('invalid'), []);

  const def = parseLiteDefinition(
    JSON.stringify({
      ok: true,
      found: true,
      name: 'Entry',
      kind: 'type',
      detail: 'PriorityQueue<Int, Int>.Entry',
      file: '/repo/lib/ds/heap.lt',
      line: 57,
      column: 22,
      elapsedMs: 5,
    }),
  );
  assert.deepEqual(def, {
    found: true,
    name: 'Entry',
    kind: 'type',
    detail: 'PriorityQueue<Int, Int>.Entry',
    file: '/repo/lib/ds/heap.lt',
    line: 57,
    column: 22,
  });
  assert.equal(parseLiteDefinition('{"ok":true,"found":false}'), undefined);
});

test('resolveLiteExecutable prefers explicit config, then workspace ./bin/lite, then PATH', () => {
  assert.equal(resolveLiteExecutable(repoRoot, '/custom/lite'), '/custom/lite');
  assert.equal(resolveLiteExecutable(repoRoot, ''), join(repoRoot, 'bin', 'lite'));
  assert.equal(resolveLiteExecutable('/tmp', ''), 'lite');
});

test('built dist/vscode/extension.js exists and has valid JavaScript syntax', () => {
  const builtPath = join(repoRoot, 'dist', 'vscode', 'extension.js');
  const lspClientPath = join(repoRoot, 'dist', 'vscode', 'lsp-client.js');
  assert.equal(existsSync(builtPath), true, 'dist/vscode/extension.js must be built');
  assert.equal(existsSync(join(repoRoot, 'dist', 'vscode', 'helpers.js')), true, 'dist/vscode/helpers.js must be built');
  assert.equal(existsSync(lspClientPath), true, 'dist/vscode/lsp-client.js must be built');
  execFileSync(process.execPath, ['--check', builtPath]);
  execFileSync(process.execPath, ['--check', lspClientPath]);
  const src = readFileSync(builtPath, 'utf8');
  assert(src.includes('registerDocumentFormattingEditProvider'));
  assert(src.includes('registerCompletionItemProvider'));
  assert(src.includes('registerDefinitionProvider'));
  assert(src.includes('registerHoverProvider'));
  assert(src.includes('registerDocumentSymbolProvider'));
  assert(src.includes('registerRenameProvider'));
  assert(src.includes('LiteLspClient'));
  assert(src.includes('createDiagnosticCollection'));
});
