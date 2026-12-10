/** Automated persistent `lite lsp` session tests for the VS Code extension client. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { LiteLspClient, LspMessageFramer, encodeLspMessage, type LspDiagnostic } from '../src/lsp-client.ts';

const extRoot = dirname(import.meta.dirname);
const repoRoot = dirname(dirname(extRoot));
const liteBin = join(repoRoot, 'bin', 'lite');

function waitForDiagnostics(
  client: LiteLspClient,
  targetUri: string,
  predicate: (diags: readonly LspDiagnostic[]) => boolean,
  timeoutMs = 10_000,
): Promise<readonly LspDiagnostic[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      off();
      reject(new Error(`Timed out waiting for diagnostics on ${targetUri}`));
    }, timeoutMs);
    const off = client.onDiagnostics((uri, diags) => {
      if (uri === targetUri && predicate(diags)) {
        clearTimeout(timer);
        off();
        resolve(diags);
      }
    });
  });
}

test('LspMessageFramer handles split chunks and UTF-8 multibyte bodies', () => {
  const framer = new LspMessageFramer();
  const payload = { jsonrpc: '2.0', id: 7, result: { text: 'hello café 🚀' } };
  const frame = encodeLspMessage(payload);
  const part1 = frame.subarray(0, 12);
  const part2 = frame.subarray(12, frame.length - 5);
  const part3 = frame.subarray(frame.length - 5);
  assert.deepEqual(framer.push(part1), []);
  assert.deepEqual(framer.push(part2), []);
  assert.deepEqual(framer.push(part3), [payload]);
});

test('LiteLspClient persistent session supports live unsaved diagnostics, hover file:// rewrite, definition, completions, symbols, formatting, and rename', async () => {
  const wsDir = mkdtempSync(join(tmpdir(), 'lite-vscode-lsp-'));
  const mathPath = join(wsDir, 'math_mod.lt');
  const mainPath = join(wsDir, 'main.lts');
  const messyPath = join(wsDir, 'messy.lts');

  const mathSrc = [
    'pub Box := record {',
    '    pub width: Int;',
    '};',
    '/** Computes scaled sum. See [core/io](lite://module/core/io) and [README](lite://repo/README.md#lite). */',
    'pub add := fn(a: Int, b: Int): Int {',
    '    a + b',
    '};',
    '',
  ].join('\n');

  const mainSrc = [
    'mm := import "./math_mod";',
    '{ Box } := import "./math_mod";',
    'run := fn(scale: Int): Int {',
    '    total := mm.add(scale, 2);',
    '    b := Box { width = 5 };',
    '    total + b.width',
    '};',
    '',
  ].join('\n');

  const messySrc = 'calc := fn(x: Int): Int {\nx + 1\n};\n';

  writeFileSync(mathPath, mathSrc, 'utf8');
  writeFileSync(mainPath, mainSrc, 'utf8');
  writeFileSync(messyPath, messySrc, 'utf8');

  const mathUri = `file://${mathPath}`;
  const mainUri = `file://${mainPath}`;
  const messyUri = `file://${messyPath}`;

  const client = new LiteLspClient(liteBin, repoRoot);
  try {
    const init = await client.start(`file://${repoRoot}`);
    assert.equal(init.capabilities['hoverProvider'], true);
    assert.equal(init.capabilities['definitionProvider'], true);
    assert.equal(init.capabilities['documentSymbolProvider'], true);
    assert.equal(init.capabilities['documentFormattingProvider'], true);
    assert.equal(init.capabilities['renameProvider'], true);

    // 1. didOpen clean file -> 0 diagnostics
    const openCleanP = waitForDiagnostics(client, mainUri, (d) => d.length === 0);
    client.didOpen(mainUri, mainSrc, 1);
    const openClean = await openCleanP;
    assert.equal(openClean.length, 0);

    // 2. didChange unsaved type error -> live error diagnostic
    const brokenSrc = `${mainSrc}\nbad: Int = "oops";\n`;
    const errP = waitForDiagnostics(client, mainUri, (d) => d.length > 0);
    client.didChange(mainUri, brokenSrc, 2);
    const errDiags = await errP;
    assert(errDiags.length >= 1);
    assert(errDiags[0]!.message.length > 0);

    // 3. didChange back to clean -> clears diagnostics quickly
    const t0 = performance.now();
    const fixedP = waitForDiagnostics(client, mainUri, (d) => d.length === 0);
    client.didChange(mainUri, mainSrc, 3);
    await fixedP;
    const elapsedMs = performance.now() - t0;
    assert(elapsedMs < 250, `Expected fast warm didChange diagnostic roundtrip, got ${elapsedMs.toFixed(1)}ms`);

    // 4. hover on mm.add -> Markdown with rewritten file:// URIs
    const hov = await client.hover(mainUri, 3, 17);
    assert(hov !== null, 'hover should resolve mm.add');
    assert(hov.contents.value.includes('Computes scaled sum.'));
    assert(hov.contents.value.includes('(file://') && hov.contents.value.includes('/lib/core/io.lt)'), `Expected rewritten core/io link, got: ${hov.contents.value}`);
    assert(hov.contents.value.includes('/README.md#lite)'), `Expected rewritten README link, got: ${hov.contents.value}`);

    // 5. go-to-definition on mm.add -> math_mod.lt line 5 (0-based 4)
    const def = await client.definition(mainUri, 3, 17);
    assert(def !== null, 'definition should resolve mm.add');
    assert(def.uri.endsWith('/math_mod.lt'));
    assert.equal(def.range.start.line, 4);

    // 6. completion on mm. -> Box & add
    const comps = await client.completion(mainUri, 3, 16);
    const labels = comps.map((c) => c.label);
    assert(labels.includes('add'), `Expected completion 'add', got ${labels.join(', ')}`);
    assert(labels.includes('Box'), `Expected completion 'Box', got ${labels.join(', ')}`);

    // 7. documentSymbol on math_mod.lt -> Box with child width, and add
    client.didOpen(mathUri, mathSrc, 1);
    const syms = await client.documentSymbol(mathUri);
    const boxSym = syms.find((s) => s.name === 'Box');
    assert(boxSym !== undefined, 'Expected Box documentSymbol');
    assert(boxSym.children?.some((c) => c.name === 'width'), 'Expected width child symbol under Box');
    assert(syms.some((s) => s.name === 'add'), 'Expected add documentSymbol');

    // 8. formatting on messy.lts -> whole-doc edit
    client.didOpen(messyUri, messySrc, 1);
    const edits = await client.formatting(messyUri);
    assert.equal(edits.length, 1);
    assert(edits[0]!.newText.includes('    x + 1\n'));

    // 9. rename local `total` -> `sumVal`
    const wsEdit = await client.rename(mainUri, 3, 5, 'sumVal');
    assert(wsEdit !== null && wsEdit.changes !== undefined);
    const mainEdits = wsEdit.changes[mainUri] ?? [];
    assert.equal(mainEdits.length, 2);
    assert.equal(mainEdits[0]!.newText, 'sumVal');

    // 10. didClose clears diagnostics cleanly
    const closeP = waitForDiagnostics(client, messyUri, (d) => d.length === 0);
    client.didClose(messyUri);
    await closeP;
  } finally {
    await client.stop();
    rmSync(wsDir, { recursive: true, force: true });
  }
});
