/** Shared Node helper for compiling and running Lite modules through `bootstrap/compiler.wasm` and Direct `.wasm`. */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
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

type RuntimeExports = {
  runCompilerWasm: (
    wasmBytes: WebAssembly.Module | Uint8Array,
    vfsMap: Map<string, Uint8Array>,
    argv: string[],
    opts?: Record<string, unknown>,
  ) => Promise<{ exitCode: number; stdout: string; stderr: string; files: Map<string, Uint8Array> }>;
  createDirectWasmSession: (bytes: Uint8Array, opts?: Record<string, unknown>) => Promise<DirectWasmRunResult>;
  validateWasm: (bytes: Uint8Array) => boolean;
};

let cachedRuntimePromise: Promise<RuntimeExports> | undefined;
let cachedCompilerBytes: Uint8Array | undefined;
let cachedCompilerSha: string | undefined;
let cachedCompilerModPromise: Promise<WebAssembly.Module> | undefined;
let cachedStdlibVfs: Map<string, Uint8Array> | undefined;

function materializeWasmRuntimeFile(): string {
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

async function getRuntime(): Promise<RuntimeExports> {
  if (!cachedRuntimePromise) {
    const modulePath = materializeWasmRuntimeFile();
    cachedRuntimePromise = import(pathToFileURL(modulePath).href) as Promise<RuntimeExports>;
  }
  return cachedRuntimePromise;
}

export function resolveCompilerWasmPath(): string {
  const trackedWasm = join(rootDir, 'bootstrap', 'compiler.wasm');
  if (existsSync(trackedWasm)) return trackedWasm;
  const bootstrapWasm = join(rootDir, 'dist', 'bootstrap', 'compiler.wasm');
  if (existsSync(bootstrapWasm)) return bootstrapWasm;
  const checkerPath = join(rootDir, 'dist', 'tools', 'checker');
  if (existsSync(checkerPath)) {
    mkdirSync(dirname(bootstrapWasm), { recursive: true });
    const res = spawnSync(
      checkerPath,
      ['--frontend=v2', '--emit=wasm', '-o', bootstrapWasm, join(rootDir, 'lib', 'lite', 'compiler', 'root.lts')],
      { cwd: rootDir, encoding: 'utf8' },
    );
    if (res.status === 0 && existsSync(bootstrapWasm)) return bootstrapWasm;
  }
  throw new Error('bootstrap/compiler.wasm is missing; run checker --frontend=v2 --emit=wasm to build it.');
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

async function getCompilerWasmModule(): Promise<WebAssembly.Module> {
  if (!cachedCompilerModPromise) {
    cachedCompilerModPromise = WebAssembly.compile(getCompilerWasmBytes() as BufferSource);
  }
  return cachedCompilerModPromise;
}

export function getStdlibVfsFiles(): Map<string, Uint8Array> {
  if (cachedStdlibVfs) return cachedStdlibVfs;
  const vfs = new Map<string, Uint8Array>();
  const addTree = (relDir: string): void => {
    const absDir = join(rootDir, relDir);
    if (!existsSync(absDir)) return;
    for (const ent of readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = `${relDir}/${ent.name}`;
      if (ent.isDirectory()) addTree(rel);
      else if (ent.name.endsWith('.lt') || ent.name.endsWith('.lts')) {
        vfs.set(`/project/${rel}`, encoder.encode(readFileSync(join(rootDir, rel), 'utf8')));
      }
    }
  };
  for (const ns of ['lite/intrinsic', 'internal', 'type', 'core', 'math', 'ds', 'data', 'gfx', 'media', 'ui']) {
    addTree(`lib/${ns}`);
  }
  for (const single of ['lib/$preload.lt', 'lib/lite.lt']) {
    const abs = join(rootDir, single);
    if (existsSync(abs)) vfs.set(`/project/${single}`, encoder.encode(readFileSync(abs, 'utf8')));
  }
  cachedStdlibVfs = vfs;
  return vfs;
}

export async function compileLiteWithWasm(options: Readonly<{
  source: string;
  file?: string;
  emit: CompileWasmEmit;
  extraModules?: Readonly<Record<string, VfsExtraModule>>;
}>): Promise<CompileWasmResult> {
  const [rt, mod] = await Promise.all([getRuntime(), getCompilerWasmModule()]);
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

  const outPath = `/project/.out.${options.emit}`;
  const res = await rt.runCompilerWasm(
    mod,
    vfs,
    ['compiler.wasm', `--emit=${options.emit}`, '--root', '/project', entryVirt, '-o', outPath],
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
  const [rt, mod] = await Promise.all([getRuntime(), getCompilerWasmModule()]);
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
    argv.push('--debug-lvm');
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
  const rt = await getRuntime();
  return rt.createDirectWasmSession(wasmBytes, opts ?? {});
}
