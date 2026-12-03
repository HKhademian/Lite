#!/usr/bin/env node
/** Lean Node.js bootstrap launcher & v2 C11 tool igniter for LiteScript. */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

type SeedInfo = Readonly<{
  compilerVersion: string;
  cArtifactSha256: string;
  wasmArtifactSha256: string;
  sourceSha256: string;
}>;

type ToolResult = Readonly<{
  name: string;
  target: 'c' | 'skipped';
  path: string;
  sha256: string;
  rebuilt: boolean;
}>;

const EXTERNAL_ONLY_TOOLS = new Set([
  'challenge-fetch-euler',
  'challenge-fetch-leetcode',
  'challenge-fetch-sources',
  'challenge-fetch-tests',
  'compiler-worker',
  'site-serve',
  'vscode-build',
]);

function sha256Bytes(bytes: Buffer | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function sha256File(filePath: string): string | null {
  try {
    if (!statSync(filePath).isFile()) return null;
    return sha256Bytes(readFileSync(filePath));
  } catch {
    return null;
  }
}

function isFile(filePath: string): boolean {
  try {
    return statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function isValidRelPath(relPath: string): boolean {
  return (
    relPath.length > 0 &&
    !relPath.startsWith('/') &&
    !relPath.startsWith('../') &&
    !relPath.includes('/../') &&
    !relPath.endsWith('/..') &&
    !relPath.includes('\\')
  );
}

function toRelPosix(rootDir: string, absPath: string): string {
  const realRoot = existsSync(rootDir) ? realpathSync(rootDir) : rootDir;
  const canon = existsSync(absPath) ? realpathSync(absPath) : resolve(absPath);
  return relative(realRoot, canon).split(sep).join('/');
}

function findRepoRoot(startPath: string): string {
  const candidates = [startPath, process.cwd()];
  for (const raw of candidates) {
    if (!raw) continue;
    let dir = resolve(raw);
    try {
      if (existsSync(dir) && lstatSync(dir).isSymbolicLink()) {
        dir = dirname(dir);
      } else if (existsSync(dir) && !statSync(dir).isDirectory()) {
        dir = dirname(dir);
      }
    } catch {
      dir = dirname(dir);
    }
    for (let i = 0; i < 16; i += 1) {
      if (isFile(join(dir, 'config/versions.json'))) return dir;
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return '';
}

/** Maps a launcher symlink or alias script path to its `tools/src/<name>.lts` tool name, or `''` for direct igniter CLI. */
function toolForEntry(rawEntry: string): string {
  if (!rawEntry) return '';
  const base = basename(rawEntry);
  const parentDir = dirname(rawEntry);
  const parent = basename(parentDir);
  const grandparent = basename(dirname(parentDir));
  switch (base) {
    case 'igniter':
    case 'igniter-c':
    case 'igniter.ts':
    case 'lite-ignite':
    case 'lite-wipe':
      return '';
    case 'lite': return 'cli';
    case 'lite-bench': return 'bench';
    case 'lite-bootstrap': return 'bootstrap';
    case 'lite-build': return 'build';
    case 'lite-check': return 'checker';
    case 'lite-compile': return 'compile';
    case 'lite-compile-c': return 'compile-c';
    case 'lite-compile-ts': return 'compile-ts';
    case 'lite-docs': return 'docs';
    case 'lite-doctor': return 'check';
    case 'lite-fmt': return 'fmt';
    case 'lite-release': return 'release';
    case 'lite-run': return 'run';
    case 'lite-test': return 'test-runner';
    case 'lite-verify': return 'verify';
    case 'ci.ts': return 'ci';
    case 'self-host.ts': return 'self-host';
    case 'corpus-parity.ts': return 'corpus-parity';
    case 'run-ts-artifact.ts': return 'run-ts-artifact';
    case 'compiler-performance.ts': return 'compiler-performance';
    case 'compiler-worker.ts': return 'compiler-worker';
    case 'text-cache.ts': return 'text-cache';
    case 'serve.ts': return parent === 'site' ? 'site-serve' : '';
    case 'build.ts':
      if (parent === 'scripts' && grandparent === 'compiler') return 'compiler-build';
      if (parent === 'scripts' && grandparent === 'vscode') return 'vscode-build';
      return 'challenge-build';
    case 'build_benchmark_euler.ts': return 'challenge-build-euler';
    case 'build_benchmark_leetcode.ts': return 'challenge-build-leetcode';
    case 'build_tests.ts': return 'challenge-build-tests';
    case 'fetch_sources.ts': return 'challenge-fetch-sources';
    case 'fetch_tests.ts': return 'challenge-fetch-tests';
    case 'fetch_benchmark_euler.ts': return 'challenge-fetch-euler';
    case 'fetch_benchmark_leetcode.ts': return 'challenge-fetch-leetcode';
    case 'query.ts': return 'challenge-query';
    case 'validate.ts': return 'challenge-validate';
    case 'validate_benchmark.ts': return 'challenge-validate-benchmark';
    case 'release.ts': return parent === 'scripts' ? 'compiler-release' : '';
    default: return '';
  }
}

function readSeedField(text: string, key: string): string {
  const m = new RegExp(`"${key}"\\s*:\\s*"([^"]*)"`).exec(text);
  return m?.[1] ?? '';
}

function readSeedInfo(rootDir: string): SeedInfo {
  const seedPath = join(rootDir, 'compiler/bootstrap/seed.ts');
  let raw: string;
  try {
    raw = readFileSync(seedPath, 'utf8');
  } catch (err) {
    throw new Error(`ignite: cannot read ${seedPath}: ${err instanceof Error ? err.message : String(err)}`);
  }
  const cArtifactSha256 = readSeedField(raw, 'cArtifactSha256');
  const wasmArtifactSha256 = readSeedField(raw, 'wasmArtifactSha256');
  const sourceSha256 = readSeedField(raw, 'sourceSha256');
  const compilerVersion = readSeedField(raw, 'compilerVersion') || 'v2';
  if (!cArtifactSha256 || !wasmArtifactSha256 || !sourceSha256) {
    throw new Error('ignite: missing v2 seed hashes in compiler/bootstrap/seed.ts');
  }
  const seedCHash = sha256File(join(rootDir, 'compiler/bootstrap/compiler.c'));
  if (seedCHash !== cArtifactSha256) {
    throw new Error('ignite: compiler/bootstrap/compiler.c hash mismatch against seed.ts');
  }
  return { compilerVersion, cArtifactSha256, wasmArtifactSha256, sourceSha256 };
}

function resolveCc(): string {
  const cc = process.env['CC'] || 'cc';
  const res = spawnSync(cc, ['--version'], { encoding: 'utf8' });
  if (res.error || res.status !== 0) {
    throw new Error(
      `ignite: no working C compiler (${cc}) found; compiler/bootstrap/compiler.wasm is available for zero-CC WASM compilation`,
    );
  }
  return cc;
}

function ensureBootstrapCompiler(rootDir: string, cc: string, seed: SeedInfo, force: boolean): string {
  const bootDir = join(rootDir, 'dist/bootstrap');
  mkdirSync(bootDir, { recursive: true });

  const trackedWasm = join(rootDir, 'compiler/bootstrap/compiler.wasm');
  const distWasm = join(bootDir, 'compiler.wasm');
  if (isFile(trackedWasm) && (force || sha256File(distWasm) !== seed.wasmArtifactSha256)) {
    copyFileSync(trackedWasm, distWasm);
  }

  const litecPath = join(bootDir, 'litec');
  const provPath = join(bootDir, 'litec.provenance.json');
  if (!force && isFile(litecPath) && isFile(provPath)) {
    try {
      const prov = JSON.parse(readFileSync(provPath, 'utf8')) as {
        compilerCSha256?: unknown;
        cc?: unknown;
        artifactSha256?: unknown;
      };
      if (
        prov.compilerCSha256 === seed.cArtifactSha256 &&
        prov.cc === cc &&
        typeof prov.artifactSha256 === 'string' &&
        sha256File(litecPath) === prov.artifactSha256
      ) {
        return litecPath;
      }
    } catch {
      // Rebuild stale or corrupt provenance.
    }
  }

  const seedCPath = join(rootDir, 'compiler/bootstrap/compiler.c');
  const tmpBin = join(bootDir, `.litec.${process.pid}.tmp`);
  const ccRes = spawnSync(cc, ['-std=c11', '-O1', seedCPath, '-o', tmpBin, '-lm'], {
    cwd: rootDir,
    encoding: 'utf8',
  });
  if (ccRes.error || ccRes.status !== 0) {
    rmSync(tmpBin, { force: true });
    const detail = ccRes.error ? ccRes.error.message : (ccRes.stderr || ccRes.stdout).trim();
    throw new Error(`ignite: failed to build dist/bootstrap/litec: ${detail}`);
  }
  chmodSync(tmpBin, 0o755);
  const artSha = sha256File(tmpBin);
  if (!artSha) {
    rmSync(tmpBin, { force: true });
    throw new Error('ignite: built litec binary disappeared');
  }
  renameSync(tmpBin, litecPath);
  writeFileSync(
    provPath,
    JSON.stringify({ compilerCSha256: seed.cArtifactSha256, cc, artifactSha256: artSha }, null, 2) + '\n',
    'utf8',
  );
  return litecPath;
}

function readValidToolCache(
  rootDir: string,
  name: string,
  seed: SeedInfo,
): { path: string; sha256: string } | null {
  const distDir = join(rootDir, 'dist/tools');
  const toolPath = join(distDir, name);
  const provPath = join(distDir, `${name}.provenance.json`);
  if (!isFile(toolPath) || !isFile(provPath)) return null;
  try {
    const prov = JSON.parse(readFileSync(provPath, 'utf8')) as {
      target?: unknown;
      tool?: unknown;
      compilerArtifactSha256?: unknown;
      artifactSha256?: unknown;
      dependencies?: unknown;
    };
    if (
      prov.target !== 'c' ||
      prov.tool !== name ||
      prov.compilerArtifactSha256 !== seed.cArtifactSha256 ||
      typeof prov.artifactSha256 !== 'string' ||
      !Array.isArray(prov.dependencies) ||
      prov.dependencies.length === 0
    ) {
      return null;
    }
    if (sha256File(toolPath) !== prov.artifactSha256) return null;
    const expectedEntry = `tools/src/${name}.lts`;
    for (let i = 0; i < prov.dependencies.length; i += 1) {
      const dep = prov.dependencies[i] as { path?: unknown; sha256?: unknown };
      if (typeof dep?.path !== 'string' || typeof dep.sha256 !== 'string' || !isValidRelPath(dep.path)) {
        return null;
      }
      if (i === 0 && dep.path !== expectedEntry) return null;
      if (sha256File(join(rootDir, dep.path)) !== dep.sha256) return null;
    }
    return { path: toolPath, sha256: prov.artifactSha256 };
  } catch {
    return null;
  }
}

function igniteTool(
  rootDir: string,
  name: string,
  cc: string,
  seed: SeedInfo,
  force: boolean,
  allowSkipExternal: boolean,
): ToolResult {
  if (EXTERNAL_ONLY_TOOLS.has(name)) {
    if (allowSkipExternal) {
      return { name, target: 'skipped', path: '', sha256: '', rebuilt: false };
    }
    throw new Error(`ignite: ${name} requires external Node/HTTP/TS host bindings and cannot be ignited as a native v2 C11 binary`);
  }

  const srcPath = join(rootDir, 'tools/src', `${name}.lts`);
  if (!isFile(srcPath)) {
    throw new Error(`ignite: unknown tool "${name}" (missing ${srcPath})`);
  }

  if (!force) {
    const cached = readValidToolCache(rootDir, name, seed);
    if (cached) {
      return { name, target: 'c', path: cached.path, sha256: cached.sha256, rebuilt: false };
    }
  }

  const litecPath = ensureBootstrapCompiler(rootDir, cc, seed, false);
  const distDir = join(rootDir, 'dist/tools');
  mkdirSync(distDir, { recursive: true });

  const workDir = mkdtempSync(join(tmpdir(), 'lite-ignite-v2-'));
  try {
    const cPath = join(workDir, `${name}.c`);
    const depsTxt = join(workDir, 'deps.txt');
    const compRes = spawnSync(
      litecPath,
      ['--emit=c', '--root', rootDir, '--deps-out', depsTxt, srcPath, '-o', cPath],
      { cwd: rootDir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    if (compRes.error || compRes.status !== 0) {
      const detail = compRes.error ? compRes.error.message : (compRes.stderr || compRes.stdout).trim();
      throw new Error(`ignite: v2 C11 compile failed for ${name}: ${detail}`);
    }

    const cSource = readFileSync(cPath, 'utf8');
    const tmpBin = join(distDir, `.${name}.${process.pid}.tmp`);
    const ccArgs = ['-std=c11', '-O1', cPath, '-o', tmpBin, '-lm'];
    if (process.platform === 'darwin' && cSource.includes('LITE_LINK_FRAMEWORKS: Cocoa CoreGraphics')) {
      ccArgs.push('-framework', 'Cocoa', '-framework', 'CoreGraphics');
    }
    const ccRes = spawnSync(cc, ccArgs, { cwd: rootDir, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    if (ccRes.error || ccRes.status !== 0) {
      rmSync(tmpBin, { force: true });
      const detail = ccRes.error ? ccRes.error.message : (ccRes.stderr || ccRes.stdout).trim();
      throw new Error(`ignite: cc failed for ${name}: ${detail}`);
    }

    chmodSync(tmpBin, 0o755);
    const artSha = sha256File(tmpBin);
    if (!artSha) {
      rmSync(tmpBin, { force: true });
      throw new Error(`ignite: output binary missing for ${name}`);
    }
    const finalPath = join(distDir, name);
    renameSync(tmpBin, finalPath);
    rmSync(join(distDir, `${name}.ts`), { force: true });

    const seen = new Set<string>();
    const dependencies: { path: string; sha256: string }[] = [];
    const addDep = (rawPath: string): void => {
      const abs = isAbsolute(rawPath) ? rawPath : resolve(rootDir, rawPath);
      const rel = toRelPosix(rootDir, abs);
      if (!isValidRelPath(rel) || seen.has(rel)) return;
      const hash = sha256File(abs);
      if (!hash) return;
      seen.add(rel);
      dependencies.push({ path: rel, sha256: hash });
    };
    addDep(srcPath);
    if (isFile(depsTxt)) {
      for (const line of readFileSync(depsTxt, 'utf8').split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed) addDep(trimmed);
      }
    }

    const prov = {
      version: 2,
      tool: name,
      target: 'c',
      compilerArtifactSha256: seed.cArtifactSha256,
      compilerSourceSha256: seed.sourceSha256,
      artifactSha256: artSha,
      dependencies,
    };
    writeFileSync(join(distDir, `${name}.provenance.json`), JSON.stringify(prov, null, 2) + '\n', 'utf8');
    return { name, target: 'c', path: finalPath, sha256: artSha, rebuilt: true };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function listToolNames(rootDir: string): string[] {
  return readdirSync(join(rootDir, 'tools/src'))
    .filter((f) => f.endsWith('.lts'))
    .map((f) => f.slice(0, -4))
    .sort();
}

function printVersion(label: string, component: string, rootDir: string, asJson: boolean): void {
  let version = 'unassigned';
  let compilerVersion = 'unassigned';
  let runtimeVersion = 'unassigned';
  try {
    const vJson = JSON.parse(readFileSync(join(rootDir, 'config/versions.json'), 'utf8')) as Record<string, unknown>;
    if (typeof vJson[component] === 'string') version = vJson[component];
    if (typeof vJson['compiler'] === 'string') compilerVersion = vJson['compiler'];
    if (typeof vJson['runtime'] === 'string') runtimeVersion = vJson['runtime'];
  } catch {
    // Ignore missing versions.json
  }
  const sha = sha256File(join(rootDir, 'compiler/bootstrap/igniter.ts')) ?? '';
  if (asJson) {
    process.stdout.write(JSON.stringify({
      command: label,
      component,
      version,
      kind: 'bootstrap-igniter-ts',
      target: 'c',
      compilerVersion,
      runtimeVersion,
      artifact: 'compiler/bootstrap/igniter.ts',
      artifactSha256: sha,
    }, null, 2) + '\n');
  } else {
    process.stdout.write(`${label} ${version}\nkind: bootstrap-igniter-ts (target: c)\ncompiler: ${compilerVersion}\nruntime: ${runtimeVersion}\n`);
  }
}

function main(): void {
  const rawEntry = process.argv[1] ?? '';
  const rootDir = findRepoRoot(rawEntry);
  if (!rootDir) {
    process.stderr.write('ignite: could not locate LiteScript repository root\n');
    process.exit(1);
  }

  const rawArgs = process.argv.slice(2);
  const entryTool = toolForEntry(rawEntry);
  if (entryTool !== '') {
    const seed = readSeedInfo(rootDir);
    const cc = resolveCc();
    const built = igniteTool(rootDir, entryTool, cc, seed, false, false);
    const res = spawnSync(built.path, rawArgs, {
      stdio: 'inherit',
      env: { ...process.env, LITE_NODE: process.execPath },
    });
    if (res.error) {
      process.stderr.write(`ignite: ${res.error.message}\n`);
      process.exit(1);
    }
    process.exit(res.status ?? 1);
  }

  const baseEntry = basename(rawEntry);
  const label = baseEntry === 'lite-wipe' ? 'lite-wipe' : 'lite-ignite';
  if (rawArgs[0] === '--version') {
    if (rawArgs.length === 1) {
      printVersion(label, 'cli', rootDir, false);
      process.exit(0);
    }
    if (rawArgs.length === 2 && rawArgs[1] === '--json') {
      printVersion(label, 'cli', rootDir, true);
      process.exit(0);
    }
    process.stderr.write(`Usage: ${label} --version [--json]\n`);
    process.exit(2);
  }

  let force = false;
  let clean = false;
  let wipe = baseEntry === 'lite-wipe';
  let jsonOutput = false;
  let skipTsOnly = false;
  let checkMode = false;
  let verifyAfter = false;
  let installDeps = true;
  let ensureName = '';
  let runName = '';
  let runArgs: string[] = [];
  const selected: string[] = [];

  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i]!;
    if (arg === '-h' || arg === '--help') {
      process.stdout.write(
        'Usage: ./bin/lite-ignite [--target c|auto] [--c] [--force] [--clean] [--wipe [--no-install] [--no-check] [--verify]] [--jobs N] [--skip-ts-only] [--json] [TOOL...]\n',
      );
      process.exit(0);
    } else if (arg === '--force') {
      force = true;
    } else if (arg === '--clean') {
      clean = true;
    } else if (arg === '--wipe') {
      wipe = true;
    } else if (arg === '--no-install') {
      installDeps = false;
    } else if (arg === '--verify') {
      verifyAfter = true;
    } else if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--skip-ts-only') {
      skipTsOnly = true;
    } else if (arg === '--check') {
      checkMode = true;
    } else if (arg === '--no-check') {
      checkMode = false;
    } else if (arg === '--c') {
      // C11 is the only native target.
    } else if (arg === '--ts') {
      process.stderr.write('ignite: --target ts has been retired in Lite v2; use --target c or compiler.wasm\n');
      process.exit(2);
    } else if (arg === '--target' || arg.startsWith('--target=')) {
      const val = arg === '--target' ? rawArgs[++i] : arg.slice(9);
      if (!val) {
        process.stderr.write('ignite: missing target after --target\n');
        process.exit(2);
      }
      if (val === 'ts') {
        process.stderr.write('ignite: --target ts has been retired in Lite v2; use --target c or compiler.wasm\n');
        process.exit(2);
      }
      if (val !== 'c' && val !== 'auto') {
        process.stderr.write(`ignite: unknown target "${val}" (expected c or auto)\n`);
        process.exit(2);
      }
    } else if (arg === '--jobs' || arg === '-j' || arg.startsWith('--jobs=')) {
      const val = arg.startsWith('--jobs=') ? arg.slice(7) : rawArgs[++i];
      if (!val || !/^[1-9]\d*$/.test(val)) {
        process.stderr.write('ignite: invalid --jobs value (expected positive integer)\n');
        process.exit(2);
      }
    } else if (arg === '--ensure') {
      const val = rawArgs[++i];
      if (!val) {
        process.stderr.write('ignite: missing tool name for --ensure\n');
        process.exit(2);
      }
      ensureName = val;
    } else if (arg === '--run') {
      const val = rawArgs[++i];
      if (!val) {
        process.stderr.write('ignite: missing tool name for --run\n');
        process.exit(2);
      }
      runName = val;
      runArgs = rawArgs.slice(rawArgs[i + 1] === '--' ? i + 2 : i + 1);
      break;
    } else if (arg.startsWith('-')) {
      process.stderr.write(`ignite: unknown option ${arg}\n`);
      process.exit(2);
    } else {
      selected.push(arg);
    }
  }

  const seed = readSeedInfo(rootDir);
  const cc = resolveCc();

  if (runName) {
    const built = igniteTool(rootDir, runName, cc, seed, force, false);
    const res = spawnSync(built.path, runArgs, {
      stdio: 'inherit',
      env: { ...process.env, LITE_NODE: process.execPath },
    });
    process.exit(res.status ?? 1);
  }

  if (ensureName) {
    const built = igniteTool(rootDir, ensureName, cc, seed, force, false);
    process.stdout.write(built.path + '\n');
    process.exit(0);
  }

  if (wipe) {
    const cleanRes = spawnSync('git', ['clean', '-ffdx'], { cwd: rootDir, encoding: 'utf8' });
    if (cleanRes.status !== 0) {
      process.stderr.write(`ignite: git clean failed: ${(cleanRes.stderr || cleanRes.stdout).trim()}\n`);
      process.exit(1);
    }
    if (installDeps) {
      for (const pkgDir of ['igniter', 'editors/vscode']) {
        const npmRes = spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
          cwd: join(rootDir, pkgDir),
          encoding: 'utf8',
        });
        if (npmRes.status !== 0) {
          process.stderr.write(`ignite: npm ci (${pkgDir}) failed: ${(npmRes.stderr || npmRes.stdout).trim()}\n`);
          process.exit(1);
        }
      }
    }
    force = true;
  } else if (clean) {
    rmSync(join(rootDir, 'dist/tools'), { recursive: true, force: true });
    rmSync(join(rootDir, 'dist/bootstrap'), { recursive: true, force: true });
  }

  ensureBootstrapCompiler(rootDir, cc, seed, force);

  const targets = selected.length > 0 ? selected : listToolNames(rootDir);
  const allowSkipExternal = skipTsOnly || selected.length === 0;
  const results: ToolResult[] = [];
  for (const name of targets) {
    results.push(igniteTool(rootDir, name, cc, seed, force, allowSkipExternal));
  }

  if (verifyAfter) {
    const chk = spawnSync(join(rootDir, 'bin/lite'), ['doctor'], { cwd: rootDir, stdio: jsonOutput ? 'pipe' : 'inherit' });
    if (chk.status !== 0) process.exit(chk.status ?? 1);
    const tst = spawnSync(join(rootDir, 'bin/lite'), ['test', '--smoke'], { cwd: rootDir, stdio: jsonOutput ? 'pipe' : 'inherit' });
    if (tst.status !== 0) process.exit(tst.status ?? 1);
  }

  if (jsonOutput) {
    const emitted = results
      .filter((r) => r.target !== 'skipped' || skipTsOnly)
      .map((r) => ({ name: r.name, target: r.target, path: r.path, sha256: r.sha256, rebuilt: r.rebuilt }));
    process.stdout.write(JSON.stringify({ target: 'c', tools: emitted, checked: checkMode }, null, 2) + '\n');
  } else {
    const builtCount = results.filter((r) => r.target === 'c').length;
    const rebuiltCount = results.filter((r) => r.rebuilt).length;
    process.stdout.write(`Ignited ${builtCount} tool(s) into dist/tools (${rebuiltCount} rebuilt, target c).\n`);
  }
}

try {
  main();
} catch (err) {
  process.stderr.write((err instanceof Error ? err.message : String(err)) + '\n');
  process.exit(1);
}
