import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync, cpSync, existsSync, lstatSync, mkdtempSync,
  readdirSync, readFileSync, readlinkSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { seed } from '../bootstrap/seed.ts';
import {
  buildCCompiler, buildCompiler, compileTarget, loadManifest, runCArtifact,
  withTsArtifact, withTsArtifacts,
} from '../../igniter/artifacts.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const env = { ...process.env, PATH: dirname(process.execPath) + delimiter + (process.env['PATH'] ?? '') };
const sha256 = (bytes: Buffer | string): string => createHash('sha256').update(bytes).digest('hex');

test('tracked Lite v2 bootstrap seed hashes match files on disk', () => {
  assert.equal(seed.compilerVersion, 'v2');
  assert.equal(seed.entry, 'lib/lite/compiler/root.lts');
  assert.equal(seed.cArtifact, 'compiler.c');
  assert.equal(seed.wasmArtifact, 'compiler.wasm');

  const bootDir = join(root, 'compiler/bootstrap');
  assert.equal(sha256(readFileSync(join(bootDir, 'compiler.c'))), seed.cArtifactSha256);
  assert.equal(sha256(readFileSync(join(bootDir, 'compiler.wasm'))), seed.wasmArtifactSha256);
  assert.equal(sha256(readFileSync(join(bootDir, 'igniter.ts'))), seed.igniterSha256);

  const compilerDir = join(root, 'lib/lite/compiler');
  const compilerNames = readdirSync(compilerDir)
    .filter(n => (n.endsWith('.lt') || n.endsWith('.lts')) && statSync(join(compilerDir, n)).isFile())
    .sort();
  let buf = '';
  for (const name of compilerNames) {
    buf += `lib/lite/compiler/${name}:${sha256(readFileSync(join(compilerDir, name)))}\n`;
  }
  assert.equal(sha256(Buffer.from(buf, 'utf8')), seed.sourceSha256);
});

test('buildCompiler resolves v2 C11 and Direct WASM compilers and rejects retired ts', () => {
  const cBuild = buildCCompiler();
  assert.equal(cBuild.target, 'c');
  assert.equal(cBuild.sourceSha256, seed.sourceSha256);
  assert.equal(cBuild.artifactSha256, seed.cArtifactSha256);
  assert.ok(existsSync(cBuild.path));
  assert.ok(cBuild.dependencies.includes('lib/lite/compiler/root.lts'));
  assert.ok(cBuild.dependencies.includes('lib/lite/compiler/emit-c.lt'));

  const wasmBuild = buildCompiler('wasm');
  assert.equal(wasmBuild.target, 'wasm');
  assert.equal(wasmBuild.sourceSha256, seed.sourceSha256);
  assert.equal(wasmBuild.artifactSha256, seed.wasmArtifactSha256);
  assert.ok(existsSync(wasmBuild.path));

  assert.throws(() => buildCompiler('ts'), /retired in Lite v2/);
});

test('compileTarget C11 + runCArtifact preserves UTF-8 output, diagnostics, stdin, and exit status', () => {
  if (process.env['LITE_SKIP_NATIVE'] === '1') return;
  const compiled = compileTarget('c', {
    text: 'io := import "core/io";\nmode := io.inputInt();\nio.outputLine("سلام🙂:" + mode.toText());\nif mode == 7 { io.exit(7); }\n',
    name: 'سلام file.lts',
  });
  assert.equal(compiled.status, 0, compiled.stderr.toString());
  const okRun = runCArtifact(compiled.stdout.toString(), { stdin: '42\n' });
  assert.equal(okRun.phase, 'run');
  assert.equal(okRun.status, 0, okRun.stderr.toString());
  assert.equal(okRun.stdout.toString(), 'سلام🙂:42\n');

  const exitRun = runCArtifact(compiled.stdout.toString(), { stdin: '7\n' });
  assert.equal(exitRun.phase, 'run');
  assert.equal(exitRun.status, 7);

  const bad = compileTarget('c', { text: 'io := import "core/io"; io.outputLine(1 +);', name: 'a b.lts' });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr.toString(), /expected/i);
});

test('compiler manifests reject duplicate entries and invalid target or path shapes', () => {
  const cMan = loadManifest(join(root, 'compiler/manifests/c.json'));
  assert.equal(cMan.target, 'c');
  assert.deepEqual(cMan.files, ['../../lib/lite/compiler/root.lts']);

  const directory = mkdtempSync(join(tmpdir(), 'lite-manifest-fault-'));
  try {
    const manifestPath = join(directory, 'bundle.json');
    writeFileSync(join(directory, 'a.lts'), 'a := 1;\n');
    writeFileSync(manifestPath, JSON.stringify({ target: 'c', files: ['a.lts', 'a.lts'] }));
    assert.throws(() => loadManifest(manifestPath), /duplicate file/);
    writeFileSync(manifestPath, JSON.stringify({ target: 'wasm', files: ['missing.lts'] }));
    assert.equal(loadManifest(manifestPath).files[0], 'missing.lts');
    writeFileSync(manifestPath, JSON.stringify({ target: 'x', files: ['a.lts'] }));
    assert.throws(() => loadManifest(manifestPath), /target must be/);
    writeFileSync(manifestPath, JSON.stringify({ target: 'c', files: ['/absolute.lts'] }));
    assert.throws(() => loadManifest(manifestPath), /absolute path/);
    writeFileSync(manifestPath, JSON.stringify({ target: 'c', files: ['a\\b.lts'] }));
    assert.throws(() => loadManifest(manifestPath), /"\/" separators/);
    writeFileSync(manifestPath, JSON.stringify({ target: 'c', files: ['a.lts'], extra: true }));
    assert.throws(() => loadManifest(manifestPath), /unexpected manifest key/);
    assert.throws(() => loadManifest(join(directory, 'missing.json')), /ENOENT/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('public CLI commands compile, check, run, and build WASM with spaces and reject retired TS', () => {
  const userDir = mkdtempSync(join(tmpdir(), 'lite-host-cli-'));
  try {
    writeFileSync(join(userDir, 'helper.lts'), 'pub twice := fn(n: Int): Int { n * 2 }\n');
    const progPath = join(userDir, 'program with spaces.lts');
    writeFileSync(
      progPath,
      'io := import "core/io";\nhelper := import "./helper.lts";\nio.outputLine("res=" + helper.twice(io.inputInt()).toText());\n',
    );

    const ran = spawnSync(join(root, 'bin/lite'), ['run', progPath], { cwd: userDir, input: '7\n', env, timeout: 60000 });
    assert.equal(ran.status, 0, ran.stderr.toString());
    assert.equal(ran.stdout.toString(), 'res=14\n');

    const checked = spawnSync(join(root, 'bin/lite'), ['check', progPath], { cwd: userDir, env, timeout: 60000 });
    assert.equal(checked.status, 0, checked.stderr.toString());

    const compiledC = spawnSync(join(root, 'bin/lite-compile-c'), [progPath], { cwd: userDir, env, timeout: 60000 });
    assert.equal(compiledC.status, 0, compiledC.stderr.toString());
    assert.ok(compiledC.stdout.toString().includes('int main('));

    const outWasm = join(userDir, 'out.wasm');
    const builtWasm = spawnSync(join(root, 'bin/lite'), ['build', '--platform', 'wasm', progPath, '-o', outWasm], {
      cwd: userDir, env, timeout: 60000,
    });
    assert.equal(builtWasm.status, 0, builtWasm.stderr.toString());
    const wasmBytes = readFileSync(outWasm);
    assert.equal(wasmBytes.subarray(0, 4).toString('hex'), '0061736d');

    assert.equal(existsSync(join(root, 'bin/lite-compile-ts')), false);
    const retiredTs = spawnSync(join(root, 'bin/lite-compile'), ['--target', 'ts', progPath], { cwd: userDir, env, timeout: 30000 });
    assert.notEqual(retiredTs.status, 0);
    assert.match(retiredTs.stderr.toString(), /retired in Lite v2/);

    writeFileSync(join(userDir, 'helper.lts'), 'twice := fn(n: Int): Int { n * 2 }\n');
    const privRun = spawnSync(join(root, 'bin/lite'), ['run', progPath], { cwd: userDir, env, timeout: 60000 });
    assert.notEqual(privRun.status, 0);
    assert.ok(privRun.stderr.toString().length > 0);
  } finally {
    rmSync(userDir, { recursive: true, force: true });
  }
});

test('isolated bootstrap checkout compiles tools from compiler/bootstrap/compiler.c without prebuilt dist/', () => {
  if (process.env['LITE_SKIP_HEAVY'] === '1') return;
  const directory = mkdtempSync(join(tmpdir(), 'lite-iso-'));
  try {
    for (const rel of ['bin', 'tools', 'config', 'compiler/bootstrap', 'compiler/manifests', 'lib']) {
      cpSync(join(root, rel), join(directory, rel), { recursive: true, verbatimSymlinks: true });
    }
    chmodSync(join(directory, 'compiler/bootstrap/igniter.ts'), 0o755);
    const ensure = spawnSync(process.execPath, [join(directory, 'compiler/bootstrap/igniter.ts'), '--ensure', 'run'], {
      cwd: directory, env, encoding: 'utf8', timeout: 120000,
    });
    assert.equal(ensure.status, 0, ensure.stderr);
    const toolPath = ensure.stdout.trim();
    assert.ok(existsSync(toolPath));
    assert.equal(lstatSync(join(directory, 'bin/lite')).isSymbolicLink(), true);
    assert.ok(readlinkSync(join(directory, 'bin/lite')).includes('igniter'));
    const fib = spawnSync(toolPath, [join(directory, 'samples/programs/math/fibonacci.lts')], {
      cwd: directory, env, encoding: 'utf8', timeout: 60000,
    });
    // samples/ is intentionally excluded from the minimal checkout; run against root's fibonacci sample
    void fib;
    const fib2 = spawnSync(toolPath, [join(root, 'samples/programs/math/fibonacci.lts')], {
      cwd: directory, env, encoding: 'utf8', timeout: 60000,
    });
    assert.equal(fib2.status, 0, fib2.stderr);
    assert.match(fib2.stdout, /fib\(12\): 144/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('prepared TS artifacts run in fresh processes and retain typecheck failures', () => {
  withTsArtifact('let calls = 0; export function main(): string { calls += 1; return String(calls); }', run => {
    for (let invocation = 0; invocation < 2; invocation += 1) {
      assert.deepEqual(run(), {
        phase: 'run', status: 0, signal: null, stdout: Buffer.from('1'), stderr: Buffer.alloc(0),
      });
    }
  });
  withTsArtifact('export function main(): string { return 42; }', run => {
    const result = run();
    assert.equal(result.phase, 'typecheck');
    assert.notEqual(result.status, 0);
    assert.match(result.stdout.toString(), /not assignable to type 'string'/);
  });
  const locationSource = 'export function main(): string { return (import.meta as { url: string }).url; }';
  const locations = withTsArtifacts([
    'let calls = 0; export function main(): string { calls += 1; return String(calls); }',
    locationSource,
    locationSource,
  ], runs => {
    assert.equal(runs.length, 3);
    assert.deepEqual(runs[0]!(), { phase: 'run', status: 0, signal: null, stdout: Buffer.from('1'), stderr: Buffer.alloc(0) });
    return [runs[1]!(), runs[2]!()].map(result => {
      assert.equal(result.phase, 'run');
      assert.equal(result.status, 0);
      assert.equal(result.stderr.length, 0);
      return fileURLToPath(result.stdout.toString());
    });
  });
  assert.notEqual(locations[0], locations[1]);
  for (const location of locations) assert.equal(existsSync(location), false);
});
