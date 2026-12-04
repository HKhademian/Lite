#!/usr/bin/env node
/** Builds the Lite VS Code extension JS artifacts into `dist/vscode/`. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join } from 'node:path';

const extRoot = dirname(import.meta.dirname);
const repoRoot = dirname(dirname(extRoot));
const distDir = join(repoRoot, 'dist', 'vscode');
mkdirSync(distDir, { recursive: true });

for (const name of ['helpers', 'lsp-client', 'extension']) {
  const srcPath = join(extRoot, 'src', `${name}.ts`);
  const source = readFileSync(srcPath, 'utf8');
  let js = stripTypeScriptTypes(source);
  if (name === 'extension') {
    js = js
      .replaceAll("from './helpers.ts'", "from './helpers.js'")
      .replaceAll("from './lsp-client.ts'", "from './lsp-client.js'");
  }
  writeFileSync(join(distDir, `${name}.js`), js, 'utf8');
}
