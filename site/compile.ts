/** Shared Node helper for compiling and running Lite modules through `bootstrap/compiler.wasm` and Direct `.wasm`. */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { seed as bootstrapSeed } from '../bootstrap/seed.ts';
import { buildCompiler } from '../igniter/artifacts.ts';
import { wasmRuntimeJs } from './wasm-runtime.ts';

const rootDir = dirname(import.meta.dirname);
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: false });

export type VfsExtraModule = Readonly<{
  path: string;
  display?: string;
  identity?: string;
  text: string;
}>;

export type CompileWasmEmit = 'wasm' | 'wat' | 'c' | 'h' | 'ltbc' | 'lmir-bin';

export type InspectWasmView = 'tokens' | 'ast' | 'lmir-pre' | 'lmir' | 'lvm' | 'h' | 'wat' | 'c' | 'format' | 'run-lvm' | 'timings' | 'debug-lvm';

export type CompileWasmResult = Readonly<{
  ok: boolean;
  bytes: Uint8Array | null;
  text: string;
  stderr: string;
}>;

export type DirectWasmRunResult = Readonly<{
  ok: boolean;
  exitCode: number;
  error: string;
  value: unknown;
  stdout: string;
  stderr: string;
  files: readonly Readonly<{ path: string; size: number; isText: boolean; text: string }>[];
  play: {
    frame: () => {
      width: number;
      height: number;
      title?: string;
      playing?: boolean;
      hasUpdate?: boolean;
      rgba?: Uint8Array | null;
      pixels?: readonly number[] | null;
      ops?: readonly number[] | null;
    };
    update: (dt: number) => number;
    keyDown: (k: string) => void;
    keyUp: (k: string) => void;
    pointerMove: (x: number, y: number) => void;
    pointerDown: (x: number, y: number, b?: number) => void;
    pointerUp: (x: number, y: number, b?: number) => void;
    wheel: (dy: number) => void;
    stop: () => void;
    drainTones: () => number[];
  } | null;
  staticFrame: {
    width: number;
    height: number;
    title?: string;
    playing?: boolean;
    rgba?: Uint8Array | null;
  } | null;
  tones: number[];
}>;

export type CompilerRuntimeExports = {
  runCompilerWasm: (
    wasmBytes: WebAssembly.Module | Uint8Array,
    vfsMap: Map<string, Uint8Array>,
    argv: string[],
    opts?: Record<string, unknown>,
  ) => Promise<{ exitCode: number; stdout: string; stderr: string; files: Map<string, Uint8Array> }>;
  createDirectWasmSession: (bytes: Uint8Array, opts?: Record<string, unknown>) => Promise<DirectWasmRunResult>;
  validateWasm: (bytes: Uint8Array) => boolean;
};

let cachedRuntimePromise: Promise<CompilerRuntimeExports> | undefined;
let cachedResolvedCompilerWasmPath: string | undefined;
let cachedCompilerBytes: Uint8Array | undefined;
let cachedCompilerSha: string | undefined;
let cachedCompilerModPromise: Promise<WebAssembly.Module> | undefined;
let cachedStdlibVfs: Map<string, Uint8Array> | undefined;
let cachedStdlibVfsSha: string | undefined;

function compareCodepoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Computes deterministic SHA-256 over `lib/lite/compiler/*.lt(s)` matching `tools/src/internal/compiler-build.lt`. */
export function computeCompilerSourceSha256(root = rootDir): string {
  const compilerDir = join(root, 'lib', 'lite', 'compiler');
  if (!existsSync(compilerDir)) {
    throw new Error(`missing lib/lite/compiler sources under ${root}`);
  }
  const names = readdirSync(compilerDir, { withFileTypes: true })
    .filter(ent => ent.isFile() && (ent.name.endsWith('.lt') || ent.name.endsWith('.lts')))
    .map(ent => ent.name)
    .sort(compareCodepoint);
  if (names.length === 0) {
    throw new Error(`missing lib/lite/compiler sources under ${root}`);
  }
  let buf = '';
  for (const name of names) {
    const rel = `lib/lite/compiler/${name}`;
    const h = createHash('sha256').update(readFileSync(join(compilerDir, name))).digest('hex');
    buf += `${rel}:${h}\n`;
  }
  return createHash('sha256').update(buf, 'utf8').digest('hex');
}

/** True when live `lib/lite/compiler/**` matches the recorded `bootstrap/seed.ts` source hash. */
export function isCompilerSourceMatchingSeed(root = rootDir, seedSourceSha256: string = bootstrapSeed.sourceSha256): boolean {
  try {
    return computeCompilerSourceSha256(root) === seedSourceSha256;
  } catch {
    return false;
  }
}

/** Returns a verified cached HEAD `compiler.wasm` under `dist/compiler-cache/` for `sourceSha256`, or `null`. */
export function tryReadCachedHeadCompilerWasm(
  sourceSha256: string,
  root = rootDir,
  expectedBuilderSha256: string = bootstrapSeed.cArtifactSha256,
): string | null {
  const key = createHash('sha256').update(`wasm:${sourceSha256}`, 'utf8').digest('hex');
  const destDir = join(root, 'dist', 'compiler-cache', key);
  const artPath = join(destDir, 'compiler.wasm');
  const provPath = join(destDir, 'provenance.json');
  if (!existsSync(artPath) || !existsSync(provPath)) return null;
  try {
    const prov = JSON.parse(readFileSync(provPath, 'utf8')) as Record<string, unknown>;
    if (
      prov['target'] !== 'wasm' ||
      prov['sourceSha256'] !== sourceSha256 ||
      prov['builderSha256'] !== expectedBuilderSha256 ||
      typeof prov['artifactSha256'] !== 'string'
    ) {
      return null;
    }
    const artDisk = createHash('sha256').update(readFileSync(artPath)).digest('hex');
    return artDisk === prov['artifactSha256'] ? artPath : null;
  } catch {
    return null;
  }
}

export function materializeWasmRuntimeFile(): string {
  const hash = createHash('sha256').update(wasmRuntimeJs).digest('hex').slice(0, 16);
  const fileName = `wasm-runtime-${hash}.mjs`;
  const candidates = [
    join(rootDir, 'dist', 'cache', 'site-runtime'),
    join(tmpdir(), 'lite-site-runtime'),
  ];
  let lastErr: unknown;
  for (const dir of candidates) {
    try {
      mkdirSync(dir, { recursive: true });
      const target = join(dir, fileName);
      if (!existsSync(target)) {
        const tmp = `${target}.${String(process.pid)}.tmp`;
        writeFileSync(tmp, wasmRuntimeJs, 'utf8');
        renameSync(tmp, target);
      }
      return target;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export async function getCompilerRuntime(): Promise<CompilerRuntimeExports> {
  if (!cachedRuntimePromise) {
    const modulePath = materializeWasmRuntimeFile();
    cachedRuntimePromise = import(pathToFileURL(modulePath).href) as Promise<CompilerRuntimeExports>;
  }
  return cachedRuntimePromise;
}

export function resolveCompilerWasmPath(
  opts?: Readonly<{ root?: string; seedSourceSha256?: string; builderSha256?: string }>,
): string {
  const useMemo = opts === undefined;
  if (useMemo && cachedResolvedCompilerWasmPath !== undefined && existsSync(cachedResolvedCompilerWasmPath)) {
    return cachedResolvedCompilerWasmPath;
  }
  const baseRoot = opts?.root ?? rootDir;
  const seedSrcSha = opts?.seedSourceSha256 ?? bootstrapSeed.sourceSha256;
  const builderSha = opts?.builderSha256 ?? bootstrapSeed.cArtifactSha256;
  const trackedWasm = join(baseRoot, 'bootstrap', 'compiler.wasm');
  const verbose = process.env['CI'] === 'true' || process.env['GITHUB_ACTIONS'] === 'true' || process.env['LITE_SITE_VERBOSE'] === '1';

  /* S1 fast path: live compiler sources match tracked seed -> use bootstrap/compiler.wasm with zero rebuild. */
  let sourceSha = '';
  let matchesSeed = false;
  try {
    sourceSha = computeCompilerSourceSha256(baseRoot);
    matchesSeed = sourceSha === seedSrcSha;
  } catch {
    matchesSeed = false;
  }
  if (matchesSeed && existsSync(trackedWasm)) {
    if (useMemo) cachedResolvedCompilerWasmPath = trackedWasm;
    return trackedWasm;
  }

  /* S2 defense-in-depth: compiler sources diverged from seed -> reuse or build cached HEAD compiler.wasm (never mutating bootstrap/). */
  if (sourceSha !== '') {
    const cachedHead = tryReadCachedHeadCompilerWasm(sourceSha, baseRoot, builderSha);
    if (cachedHead !== null) {
      if (verbose) {
        process.stderr.write(`[site/compile] S2 seed-skew fallback: using cached HEAD compiler.wasm (${sourceSha.slice(0, 8)})\n`);
      }
      if (useMemo) cachedResolvedCompilerWasmPath = cachedHead;
      return cachedHead;
    }
    if (baseRoot === rootDir) {
      if (verbose) {
        process.stderr.write(`[site/compile] S2 seed-skew fallback: rebuilding HEAD compiler.wasm into dist/compiler-cache/ (${sourceSha.slice(0, 8)} != seed ${seedSrcSha.slice(0, 8)})\n`);
      }
      const built = buildCompiler('wasm');
      if (existsSync(built.path)) {
        if (useMemo) cachedResolvedCompilerWasmPath = built.path;
        return built.path;
      }
    }
  }

  if (existsSync(trackedWasm)) {
    if (useMemo) cachedResolvedCompilerWasmPath = trackedWasm;
    return trackedWasm;
  }
  const bootstrapWasm = join(baseRoot, 'dist', 'bootstrap', 'compiler.wasm');
  if (existsSync(bootstrapWasm)) {
    if (useMemo) cachedResolvedCompilerWasmPath = bootstrapWasm;
    return bootstrapWasm;
  }
  const checkerPath = join(baseRoot, 'dist', 'tools', 'checker');
  if (existsSync(checkerPath)) {
    mkdirSync(dirname(bootstrapWasm), { recursive: true });
    const res = spawnSync(
      checkerPath,
      ['--frontend=v2', '--emit=wasm', '-o', bootstrapWasm, join(baseRoot, 'lib', 'lite', 'compiler', 'root.lts')],
      { cwd: baseRoot, encoding: 'utf8' },
    );
    if (res.status === 0 && existsSync(bootstrapWasm)) {
      if (useMemo) cachedResolvedCompilerWasmPath = bootstrapWasm;
      return bootstrapWasm;
    }
  }
  throw new Error('bootstrap/compiler.wasm is missing; run ./bin/lite bootstrap promote or buildCompiler("wasm") to build it.');
}

function getCompilerWasmBytes(): Uint8Array {
  if (!cachedCompilerBytes) {
    cachedCompilerBytes = new Uint8Array(readFileSync(resolveCompilerWasmPath()));
  }
  return cachedCompilerBytes;
}

export function getCompilerWasmSha256(): string {
  if (!cachedCompilerSha) {
    cachedCompilerSha = createHash('sha256').update(getCompilerWasmBytes()).digest('hex');
  }
  return cachedCompilerSha;
}

export async function getCompilerWasmModule(): Promise<WebAssembly.Module> {
  if (!cachedCompilerModPromise) {
    cachedCompilerModPromise = WebAssembly.compile(getCompilerWasmBytes() as BufferSource);
  }
  return cachedCompilerModPromise;
}

function collectStdlibVfsFiles(root: string): Map<string, Uint8Array> {
  const vfs = new Map<string, Uint8Array>();
  const addTree = (relDir: string): void => {
    const absDir = join(root, relDir);
    if (!existsSync(absDir)) return;
    for (const ent of readdirSync(absDir, { withFileTypes: true }).sort((a, b) => compareCodepoint(a.name, b.name))) {
      const rel = `${relDir}/${ent.name}`;
      if (ent.isDirectory()) addTree(rel);
      else if (ent.name.endsWith('.lt') || ent.name.endsWith('.lts') || ent.name.endsWith('.c') || ent.name.endsWith('.h')) {
        vfs.set(`/project/${rel}`, encoder.encode(readFileSync(join(root, rel), 'utf8')));
      }
    }
  };
  for (const ns of ['lite/intrinsic', 'type', 'core', 'math', 'ds', 'data', 'external', 'gfx', 'media', 'ui']) {
    addTree(`lib/${ns}`);
  }
  for (const single of ['lib/$preload.lt', 'lib/$context.lt', 'lib/lite.lt']) {
    const abs = join(root, single);
    if (existsSync(abs)) vfs.set(`/project/${single}`, encoder.encode(readFileSync(abs, 'utf8')));
  }
  return vfs;
}

export function getStdlibVfsFiles(): Map<string, Uint8Array> {
  if (cachedStdlibVfs) return cachedStdlibVfs;
  cachedStdlibVfs = collectStdlibVfsFiles(rootDir);
  return cachedStdlibVfs;
}

/** Computes a deterministic SHA-256 over codepoint-sorted stdlib VFS entries (excluding `lib/tests/**` and `lib/lite/compiler/**`). */
export function computeStdlibVfsSha256(vfs: ReadonlyMap<string, Uint8Array>): string {
  const keys = Array.from(vfs.keys())
    .filter(k => !k.startsWith('/project/lib/tests/') && !k.startsWith('/project/lib/lite/compiler/'))
    .sort(compareCodepoint);
  const h = createHash('sha256');
  for (const key of keys) {
    const bytes = vfs.get(key);
    if (bytes === undefined) continue;
    h.update('\0');
    h.update(key);
    h.update('\0');
    h.update(bytes);
  }
  return h.digest('hex');
}

/** Memoized SHA-256 of the exact live stdlib VFS file set loaded by `getStdlibVfsFiles()`. */
export function getStdlibVfsSha256(): string {
  if (cachedStdlibVfsSha === undefined) {
    cachedStdlibVfsSha = computeStdlibVfsSha256(getStdlibVfsFiles());
  }
  return cachedStdlibVfsSha;
}

export type CompileLiteWasmOptions = Readonly<{
  source: string;
  file?: string;
  emit: CompileWasmEmit;
  opt?: string;
  optFlags?: readonly string[];
  extraModules?: Readonly<Record<string, VfsExtraModule>>;
}>;

export async function compileLiteWithWasmLoaded(
  rt: CompilerRuntimeExports,
  mod: WebAssembly.Module,
  stdlibVfs: ReadonlyMap<string, Uint8Array>,
  options: CompileLiteWasmOptions,
): Promise<CompileWasmResult> {
  const vfs = new Map(stdlibVfs);
  const relEntry = (options.file ?? 'playground.lts').replace(/^\/+/, '');
  const entryVirt = posix.normalize(`/project/${relEntry}`);
  const entryDir = posix.dirname(entryVirt);
  vfs.set(entryVirt, encoder.encode(options.source));

  if (options.extraModules) {
    for (const [spec, entry] of Object.entries(options.extraModules)) {
      const encoded = encoder.encode(entry.text);
      if (entry.path) {
        const cleanPath = entry.path.replace(/^\/+/, '');
        vfs.set(posix.normalize(`/project/${cleanPath}`), encoded);
      }
      if (spec.startsWith('./') || spec.startsWith('../')) {
        const target = posix.normalize(posix.join(entryDir, spec.endsWith('.lts') ? spec : spec.replace(/(?:\.lt)?$/, '.lt')));
        vfs.set(target, encoded);
      } else if (!spec.startsWith('/')) {
        const target = posix.normalize(`/project/lib/${spec.endsWith('.lts') ? spec : spec.replace(/(?:\.lt)?$/, '.lt')}`);
        vfs.set(target, encoded);
      }
    }
  }

  const outPath = `/project/.out.${options.emit}`;
  const argv: string[] = ['compiler.wasm', `--emit=${options.emit}`];
  if (options.opt && options.opt.trim() !== '') {
    const rawOpt = options.opt.trim();
    argv.push(rawOpt.startsWith('-') ? rawOpt : `-${rawOpt}`);
  }
  if (options.optFlags && options.optFlags.length > 0) {
    argv.push(...options.optFlags);
  }
  argv.push('--root', '/project', entryVirt, '-o', outPath);
  const res = await rt.runCompilerWasm(
    mod,
    vfs,
    argv,
    { cwd: '/project' },
  );
  const outBytes = res.files.get(outPath) ?? null;
  const text = outBytes ? decoder.decode(outBytes) : res.stdout;
  const isBinary = options.emit === 'wasm' || options.emit === 'ltbc' || options.emit === 'lmir-bin';
  const valid = options.emit === 'wasm'
    ? Boolean(outBytes && outBytes.length > 0 && rt.validateWasm(outBytes))
    : isBinary
      ? Boolean(outBytes && outBytes.length >= 12)
      : Boolean(text);
  return {
    ok: res.exitCode === 0 && valid,
    bytes: outBytes,
    text,
    stderr: res.stderr,
  };
}

export async function compileLiteWithWasm(options: CompileLiteWasmOptions): Promise<CompileWasmResult> {
  const [rt, mod] = await Promise.all([getCompilerRuntime(), getCompilerWasmModule()]);
  return compileLiteWithWasmLoaded(rt, mod, getStdlibVfsFiles(), options);
}

export async function inspectLiteWithWasm(options: Readonly<{
  source: string;
  file?: string;
  view: InspectWasmView;
  gas?: number;
  steps?: number;
  breakpoints?: readonly number[];
  extraModules?: Readonly<Record<string, VfsExtraModule>>;
}>): Promise<CompileWasmResult> {
  if (options.view === 'wat' || options.view === 'c' || options.view === 'h') {
    return compileLiteWithWasm({
      source: options.source,
      ...(options.file !== undefined ? { file: options.file } : {}),
      emit: options.view,
      ...(options.extraModules !== undefined ? { extraModules: options.extraModules } : {}),
    });
  }
  const [rt, mod] = await Promise.all([getCompilerRuntime(), getCompilerWasmModule()]);
  const vfs = new Map(getStdlibVfsFiles());
  const relEntry = (options.file ?? 'playground.lts').replace(/^\/+/, '');
  const entryVirt = posix.normalize(`/project/${relEntry}`);
  const entryDir = posix.dirname(entryVirt);
  vfs.set(entryVirt, encoder.encode(options.source));
  if (options.extraModules) {
    for (const [spec, entry] of Object.entries(options.extraModules)) {
      const encoded = encoder.encode(entry.text);
      if (entry.path) {
        const cleanPath = entry.path.replace(/^\/+/, '');
        vfs.set(posix.normalize(`/project/${cleanPath}`), encoded);
      }
      if (spec.startsWith('./') || spec.startsWith('../')) {
        const target = posix.normalize(posix.join(entryDir, spec.endsWith('.lts') ? spec : spec.replace(/(?:\.lt)?$/, '.lt')));
        vfs.set(target, encoded);
      } else if (!spec.startsWith('/')) {
        const target = posix.normalize(`/project/lib/${spec.endsWith('.lts') ? spec : spec.replace(/(?:\.lt)?$/, '.lt')}`);
        vfs.set(target, encoded);
      }
    }
  }
  const argv: string[] = ['compiler.wasm'];
  if (options.view === 'tokens') argv.push('--dump-tokens', entryVirt);
  else if (options.view === 'ast') argv.push('--dump-ast', entryVirt);
  else if (options.view === 'format') argv.push('--format', entryVirt);
  else if (options.view === 'lmir-pre') argv.push('--dump-lmir-pre', '--root', '/project', entryVirt);
  else if (options.view === 'lmir') argv.push('--dump-lmir', '--root', '/project', entryVirt);
  else if (options.view === 'lvm') argv.push('--dump-lvm', '--root', '/project', entryVirt);
  else if (options.view === 'run-lvm') {
    argv.push('--run-lvm');
    if (typeof options.gas === 'number' && options.gas > 0) argv.push(`--gas=${Math.floor(options.gas)}`);
    argv.push('--root', '/project', entryVirt);
  } else if (options.view === 'timings') {
    argv.push('--timings-only', '--root', '/project', entryVirt);
  } else if (options.view === 'debug-lvm') {
    argv.push('--debug-lvm', '--target', 'native64');
    if (typeof options.steps === 'number' && options.steps > 0) argv.push(`--debug-steps=${Math.floor(options.steps)}`);
    if (options.breakpoints && options.breakpoints.length > 0) argv.push(`--breakpoints=${options.breakpoints.join(',')}`);
    argv.push('--root', '/project', entryVirt);
  }
  const res = await rt.runCompilerWasm(mod, vfs, argv, { cwd: '/project' });
  let extraBytes: Uint8Array | null = null;
  if (options.view === 'lvm' && res.exitCode === 0) {
    const ltbcRes = await compileLiteWithWasm({
      source: options.source,
      ...(options.file !== undefined ? { file: options.file } : {}),
      emit: 'ltbc',
      ...(options.extraModules !== undefined ? { extraModules: options.extraModules } : {}),
    });
    if (ltbcRes.ok) extraBytes = ltbcRes.bytes;
  }
  return {
    ok: res.exitCode === 0,
    bytes: extraBytes,
    text: res.stdout,
    stderr: res.stderr,
  };
}

export async function runLiteWasm(
  wasmBytes: Uint8Array,
  opts?: Readonly<{
    entry?: string;
    stdin?: string;
    args?: readonly string[];
    cwd?: string;
    env?: Readonly<Record<string, string>>;
    interactiveSurface?: boolean;
  }>,
): Promise<DirectWasmRunResult> {
  const rt = await getCompilerRuntime();
  return rt.createDirectWasmSession(wasmBytes, opts ?? {});
}

export type SeedStdlibCompatResult = Readonly<{
  ok: boolean;
  moduleCount: number;
  durationMs: number;
  seedPath: string;
  stderr: string;
  error: string;
}>;

/** Verifies tracked `bootstrap/compiler.wasm` directly compiles all live public VFS stdlib modules. */
export async function checkTrackedSeedStdlibCompat(root = rootDir): Promise<SeedStdlibCompatResult> {
  const started = Date.now();
  const seedPath = join(root, 'bootstrap', 'compiler.wasm');
  if (!existsSync(seedPath)) {
    return {
      ok: false,
      moduleCount: 0,
      durationMs: Date.now() - started,
      seedPath,
      stderr: '',
      error: `tracked bootstrap/compiler.wasm is missing at ${seedPath}`,
    };
  }
  const wasmBytes = new Uint8Array(readFileSync(seedPath));
  const [rt, wasmMod] = await Promise.all([getCompilerRuntime(), WebAssembly.compile(wasmBytes as BufferSource)]);
  const vfs = collectStdlibVfsFiles(root);
  const publicSpecs: string[] = [];
  for (const key of vfs.keys()) {
    if (!key.startsWith('/project/lib/') || !key.endsWith('.lt')) continue;
    if (key === '/project/lib/$preload.lt' || key === '/project/lib/$context.lt' || key === '/project/lib/lite.lt') continue;
    if (key.startsWith('/project/lib/lite/intrinsic/') || key.includes('/internal/')) continue;
    publicSpecs.push(key.slice('/project/lib/'.length, -'.lt'.length));
  }
  publicSpecs.sort(compareCodepoint);
  const lines = publicSpecs.map((spec, idx) => `m${String(idx)} := import "${spec}";`);
  lines.push('main := fn(): Int { 0 };');
  lines.push('_ := main();');
  const entryVirt = '/project/__seed_compat_smoke__.lts';
  const outPath = '/project/.out.seed_compat.wasm';
  vfs.set(entryVirt, encoder.encode(`${lines.join('\n')}\n`));

  const res = await rt.runCompilerWasm(
    wasmMod,
    vfs,
    ['compiler.wasm', '--emit=wasm', '--root', '/project', entryVirt, '-o', outPath],
    { cwd: '/project' },
  );
  const outBytes = res.files.get(outPath) ?? null;
  const valid = Boolean(outBytes && outBytes.length > 0 && rt.validateWasm(outBytes));
  const ok = res.exitCode === 0 && valid;
  return {
    ok,
    moduleCount: publicSpecs.length,
    durationMs: Date.now() - started,
    seedPath,
    stderr: res.stderr,
    error: ok ? '' : (res.stderr.trim() || `tracked bootstrap/compiler.wasm failed to compile ${String(publicSpecs.length)} public stdlib modules (exit ${String(res.exitCode)})`),
  };
}

const isDirectMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectMain && process.argv.includes('--check-seed-compat')) {
  const res = await checkTrackedSeedStdlibCompat();
  if (!res.ok) {
    process.stderr.write(
      `seed-compat check failed (${String(res.moduleCount)} stdlib modules tested against tracked bootstrap/compiler.wasm):\n` +
      `${res.error}\n` +
      'Tracked bootstrap/compiler.wasm cannot compile live HEAD lib/**; run `./bin/lite bootstrap promote` before pushing to main.\n',
    );
    process.exit(1);
  }
  if (process.env['LITE_SITE_VERBOSE'] === '1') {
    process.stdout.write(`seed-compat ok (${String(res.moduleCount)} stdlib modules, ${String(res.durationMs)}ms)\n`);
  }
}
