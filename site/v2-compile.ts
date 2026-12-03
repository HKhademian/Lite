/** Shared Node helper for compiling and running Lite modules through `dist/bootstrap/compiler.wasm` and Direct `.wasm`. */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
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

export type CompileWasmEmit = 'wasm' | 'wat' | 'c';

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

async function getRuntime(): Promise<RuntimeExports> {
  if (!cachedRuntimePromise) {
    const url = 'data:text/javascript;base64,' + Buffer.from(wasmRuntimeJs, 'utf8').toString('base64');
    cachedRuntimePromise = import(url) as Promise<RuntimeExports>;
  }
  return cachedRuntimePromise;
}

export function resolveCompilerWasmPath(): string {
  const bootstrapWasm = join(rootDir, 'dist', 'bootstrap', 'compiler.wasm');
  if (existsSync(bootstrapWasm)) return bootstrapWasm;
  const trackedWasm = join(rootDir, 'compiler', 'bootstrap', 'compiler.wasm');
  if (existsSync(trackedWasm)) return trackedWasm;
  const checkerPath = join(rootDir, 'dist', 'tools', 'checker');
  if (existsSync(checkerPath)) {
    mkdirSync(dirname(bootstrapWasm), { recursive: true });
    const res = spawnSync(
      checkerPath,
      ['--frontend=v2', '--emit=wasm', '-o', bootstrapWasm, join(rootDir, 'lib', 'lite', 'compiler', 'v2', 'v2-root.lts')],
      { cwd: rootDir, encoding: 'utf8' },
    );
    if (res.status === 0 && existsSync(bootstrapWasm)) return bootstrapWasm;
  }
  throw new Error('dist/bootstrap/compiler.wasm is missing; run checker --frontend=v2 --emit=wasm to build it.');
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
    cachedCompilerModPromise = WebAssembly.compile(getCompilerWasmBytes());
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
  for (const ns of ['internal', 'type', 'core', 'math', 'ds', 'data', 'gfx', 'media', 'ui']) {
    addTree(`lib/${ns}`);
  }
  for (const single of ['lib/$preload.lt', 'lib/lite/host.lt']) {
    const abs = join(rootDir, single);
    if (existsSync(abs)) vfs.set(`/project/${single}`, encoder.encode(readFileSync(abs, 'utf8')));
  }
  addTree('builtin/lib');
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
  const valid = options.emit === 'wasm'
    ? Boolean(outBytes && outBytes.length > 0 && rt.validateWasm(outBytes))
    : Boolean(text);
  return {
    ok: res.exitCode === 0 && valid,
    bytes: outBytes,
    text,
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
