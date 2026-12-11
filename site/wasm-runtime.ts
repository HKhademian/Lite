/** Browser/Worker Direct `.wasm` & `compiler.wasm` host runtime module emitted as `wasm-runtime.js`. */

import {
  normalizePosix,
  createMemVfs,
  createLiteHostCore,
  attachLegacyCompilerShims,
} from '../bootstrap/lite-wasm-host-core.ts';

const sharedCoreJs = [
  normalizePosix,
  createMemVfs,
  createLiteHostCore,
  attachLegacyCompilerShims,
].map((fn) => fn.toString()).join('\n\n');

export const wasmRuntimeJs = `const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: false });

export function validateWasm(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return WebAssembly.validate(u8);
}

export function decodeWasmString(memory, ptr, len) {
  if (!memory) return '';
  return td.decode(new Uint8Array(memory.buffer, Number(ptr) >>> 0, Number(len) >>> 0));
}

class WasmExitSignal {
  constructor(code) { this.code = code | 0; }
}

${sharedCoreJs}

export async function createDirectWasmSession(bytes, opts = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!WebAssembly.validate(u8)) {
    return { ok: false, exitCode: 1, error: 'WebAssembly validation failed', value: undefined, stdout: '', stderr: '', files: [], play: null, staticFrame: null, tones: [], exports: null, memory: null };
  }
  const userImports = opts.imports || {};
  const cwd = opts.cwd || '/project';
  const hostFs = opts.fsApi || createMemVfs(cwd, opts.vfs || null, { stdin: typeof opts.stdin === 'string' ? opts.stdin : '' });
  let memory = null;
  let playAllocFn = null;
  let playFreeFn = null;
  const stdoutChunks = [];
  const stderrChunks = [];
  const hostState = {};
  const envMap = opts.env || null;
  const defaultLiteHost = createLiteHostCore({
    getMem: () => memory,
    writeOutBytes: (b) => stdoutChunks.push(td.decode(b)),
    writeErrBytes: (b) => stderrChunks.push(td.decode(b)),
    getArgs: () => Array.isArray(opts.args) ? opts.args : [],
    getCwd: () => cwd,
    getEnv: (k) => (envMap && Object.prototype.hasOwnProperty.call(envMap, k) ? envMap[k] : undefined),
    hostFs,
    onExit: (code) => { throw new WasmExitSignal(code); },
    interactiveSurface: opts.interactiveSurface !== false,
    stateOut: hostState,
  });

  const imports = {
    env: Object.assign({}, userImports.env || {}),
    host: Object.assign({}, userImports.host || {}),
    lite_host: Object.assign({}, defaultLiteHost, userImports.lite_host || {}),
  };
  for (const k of Object.keys(userImports)) {
    if (k !== 'env' && k !== 'host' && k !== 'lite_host') imports[k] = userImports[k];
  }
  const { instance } = await WebAssembly.instantiate(u8, imports);
  const exports = instance.exports;
  memory = exports.memory || null;
  playAllocFn = exports.__lite_alloc || null;
  playFreeFn = exports.__lite_free || null;
  const entry = opts.entry !== undefined ? opts.entry : '_start';
  let value = undefined;
  let exitCode = 0;
  let ok = true;
  let error = '';
  if (entry && typeof exports[entry] === 'function') {
    hostState.setInStart(true);
    try {
      const raw = entry === '_start' ? exports[entry]() : exports[entry](...(opts.args || []));
      value = opts.decodeString && Array.isArray(raw) && raw.length >= 2 ? decodeWasmString(memory, raw[0], raw[1]) : raw;
    } catch (e) {
      if (e instanceof WasmExitSignal) {
        exitCode = e.code | 0;
        ok = exitCode === 0;
        if (!ok) error = 'Program exited with status ' + exitCode;
      } else {
        exitCode = 1;
        ok = false;
        error = e && e.message ? String(e.message) : String(e);
      }
    } finally {
      hostState.setInStart(false);
    }
  }

  let play = null;
  let staticFrame = null;
  const runHandle = hostState.getRegisteredRunHandle();
  const lastSurf = hostState.getLastSurface();
  const hasPlayCanvas = typeof exports.__lite_play_canvas_width === 'function';
  if (runHandle && lastSurf && typeof exports.__lite_surf_step === 'function') {
    const readSurfFrame = () => ({ width: lastSurf.w, height: lastSurf.h, title: lastSurf.title, playing: Boolean(lastSurf.open), hasUpdate: true, rgba: new Uint8Array(lastSurf.pixels) });
    const stepSurface = (dtMs) => {
      if (!lastSurf.open) return 1;
      hostState.surfaceBeforeStep(dtMs);
      const keep = Boolean(exports.__lite_surf_step(runHandle));
      hostState.surfaceAfterStep(keep);
      return keep ? 0 : 1;
    };
    try { stepSurface(16); } catch {}
    play = {
      frame: readSurfFrame,
      update(dt) { return stepSurface(Math.max(1, Math.round(Number(dt ?? 0.016) * 1000))); },
      keyDown(k) { hostState.surfaceKeyDown(k); stepSurface(0); },
      keyUp(k) { hostState.surfaceKeyUp(k); stepSurface(0); },
      pointerMove(x, y) { hostState.surfacePtrMove(x, y); },
      pointerDown(x, y) { hostState.surfacePtrDown(x, y); },
      pointerUp(x, y) { hostState.surfacePtrUp(x, y); },
      wheel(dy) { hostState.surfaceWheel(dy); stepSurface(0); },
      stop() { hostState.surfaceClose(); },
      drainTones() { return hostState.drainTones(); },
    };
  } else if (lastSurf && lastSurf.w > 0 && lastSurf.h > 0) {
    staticFrame = { width: lastSurf.w, height: lastSurf.h, title: lastSurf.title, playing: false, rgba: new Uint8Array(lastSurf.pixels) };
  } else if (hasPlayCanvas) {
    const pickPlay = (a, b) => (typeof exports[a] === 'function' ? exports[a] : typeof exports[b] === 'function' ? exports[b] : null);
    const fnInit = pickPlay('__lite_play_onCanvasInit', '__lite_play_canvas_onInit');
    const fnUpdate = pickPlay('__lite_play_onCanvasUpdate', '__lite_play_canvas_onUpdate');
    const fnKeyDown = pickPlay('__lite_play_onCanvasKeyDown', '__lite_play_canvas_onKeyDown');
    const fnKeyUp = pickPlay('__lite_play_onCanvasKeyUp', '__lite_play_canvas_onKeyUp');
    const fnPtrMove = pickPlay('__lite_play_onCanvasPointerMove', '__lite_play_canvas_onPointerMove');
    const fnPtrDown = pickPlay('__lite_play_onCanvasPointerDown', '__lite_play_canvas_onPointerDown');
    const fnPtrUp = pickPlay('__lite_play_onCanvasPointerUp', '__lite_play_canvas_onPointerUp');
    let canvasPlaying = true;
    if (fnInit) { try { fnInit(); } catch {} }
    const readCanvasFrame = () => {
      const w = Number(exports.__lite_play_canvas_width());
      const h = Number(exports.__lite_play_canvas_height());
      let title = 'Lite';
      if (typeof exports.__lite_play_canvas_title === 'function') {
        const tp = exports.__lite_play_canvas_title();
        if (Array.isArray(tp) && tp.length >= 2) title = decodeWasmString(memory, tp[0], tp[1]);
      }
      const isPlayFn = exports.__lite_play_canvas_is_playing;
      const alive = canvasPlaying && (typeof isPlayFn === 'function' ? Boolean(isPlayFn()) : true);
      const flushed = typeof exports.__lite_play_canvas_flush === 'function' ? Boolean(exports.__lite_play_canvas_flush()) : false;
      const surf = flushed ? hostState.getLastSurface() : null;
      return { width: w, height: h, title, playing: alive, hasUpdate: Boolean(fnUpdate), rgba: surf ? new Uint8Array(surf.pixels) : null };
    };
    const sendPlayKey = (fn, k) => {
      if (!fn || typeof playAllocFn !== 'function' || !memory) return;
      const b = te.encode(String(k ?? ''));
      const sz = Math.max(1, b.length);
      const ptr = Number(playAllocFn(sz)) >>> 0;
      if (b.length > 0) new Uint8Array(memory.buffer, ptr, b.length).set(b);
      try { fn(ptr, b.length); } finally { if (typeof playFreeFn === 'function') playFreeFn(ptr); }
    };
    play = {
      frame: readCanvasFrame,
      update(dt) {
        if (!canvasPlaying || !fnUpdate) return 0;
        const st = Number(fnUpdate(Number(dt ?? 0)));
        if (st !== 0) canvasPlaying = false;
        return st;
      },
      keyDown(k) { sendPlayKey(fnKeyDown, k); },
      keyUp(k) { sendPlayKey(fnKeyUp, k); },
      pointerMove(x, y) { if (fnPtrMove) fnPtrMove(BigInt(Math.trunc(Number(x ?? 0))), BigInt(Math.trunc(Number(y ?? 0)))); },
      pointerDown(x, y, btn) { if (fnPtrDown) fnPtrDown(BigInt(Math.trunc(Number(x ?? 0))), BigInt(Math.trunc(Number(y ?? 0))), BigInt(Math.trunc(Number(btn ?? 0)))); },
      pointerUp(x, y, btn) { if (fnPtrUp) fnPtrUp(BigInt(Math.trunc(Number(x ?? 0))), BigInt(Math.trunc(Number(y ?? 0))), BigInt(Math.trunc(Number(btn ?? 0)))); },
      wheel() {},
      stop() { canvasPlaying = false; },
      drainTones() { return hostState.drainTones(); },
    };
  }

  const files = [];
  if (hostFs && hostFs.writtenPaths && hostFs.fileMap) {
    for (const p of hostFs.writtenPaths) {
      const data = hostFs.fileMap.get(p);
      if (!data) continue;
      let isText = true;
      const lim = Math.min(data.length, 4096);
      for (let i = 0; i < lim; i += 1) { if (data[i] === 0) { isText = false; break; } }
      files.push({ path: p, size: data.length, isText, text: isText ? td.decode(data) : '' });
    }
  }

  const initialTones = play ? play.drainTones() : hostState.drainTones();
  return {
    ok, exitCode, error, value,
    get stdout() { return stdoutChunks.join(''); },
    get stderr() { return stderrChunks.join(''); },
    files, play, staticFrame, tones: initialTones, exports, memory,
  };
}

export async function runDirectWasm(bytes, opts = {}) {
  return createDirectWasmSession(bytes, opts);
}

export async function runCompilerWasm(wasmBytes, vfsMap, argv = ['compiler.wasm'], opts = {}) {
  const cwd = normalizePosix('/', opts.cwd || '/project');
  const hostFs = createMemVfs(cwd, vfsMap || null, { stdin: opts.stdin || '' });
  let mem = null;
  let legacyAllocFn = null;
  const outChunks = [];
  const errChunks = [];
  const envMap = opts.env || null;
  const getEnv = (k) => (envMap && Object.prototype.hasOwnProperty.call(envMap, k) ? envMap[k] : undefined);
  const liteHost = attachLegacyCompilerShims(createLiteHostCore({
    getMem: () => mem,
    writeOutBytes: (b) => outChunks.push(new Uint8Array(b)),
    writeErrBytes: (b) => errChunks.push(new Uint8Array(b)),
    getArgs: () => (Array.isArray(argv) ? argv.slice(1).map(String) : []),
    getCwd: () => cwd,
    getEnv,
    hostFs,
    onExit: (code) => { throw new WasmExitSignal(code); },
  }), { getMem: () => mem, getAlloc: () => legacyAllocFn, getCwd: () => cwd, getEnv });

  const wasmTarget = wasmBytes instanceof WebAssembly.Module || wasmBytes instanceof Uint8Array ? wasmBytes : new Uint8Array(wasmBytes);
  const instResult = await WebAssembly.instantiate(wasmTarget, { lite_host: liteHost });
  const instance = wasmTarget instanceof WebAssembly.Module ? instResult : instResult.instance;
  mem = instance.exports.memory;
  legacyAllocFn = instance.exports.__lite_alloc || null;
  let exitCode = 0;
  try {
    if (typeof instance.exports._start === 'function') {
      const r = instance.exports._start();
      exitCode = typeof r === 'number' ? (r | 0) : 0;
    }
  } catch (e) {
    if (e instanceof WasmExitSignal) exitCode = e.code;
    else { exitCode = 1; errChunks.push(te.encode(String(e))); }
  }
  const concat = (arr) => {
    let n = 0; for (const c of arr) n += c.length;
    const b = new Uint8Array(n); let o = 0;
    for (const c of arr) { b.set(c, o); o += c.length; }
    return td.decode(b);
  };
  return { exitCode, stdout: concat(outChunks), stderr: concat(errChunks), files: hostFs.fileMap };
}

/** Multiplexed Submit/Park JS/WASM host trampoline (\`Promise.race\` + \`AbortController\`). */
export async function runMultiplexedHostLoop(driver, opts = {}) {
  const fetchImpl = opts.fetchImpl || globalThis.fetch;
  const maxTurns = opts.maxTurns || 10000;
  const pending = new Map();
  let abortedCount = 0;
  const hostBridge = {
    submitFetch(reqId, url) {
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      const p = Promise.resolve().then(() => fetchImpl(url, ac ? { signal: ac.signal } : undefined))
        .then(async (resp) => ({ reqId, ok: true, payload: typeof resp === 'string' ? resp : await resp.text() }))
        .catch((err) => ({ reqId, ok: false, payload: String(err) }));
      pending.set(reqId, { kind: 'fetch', promise: p, abort: () => { if (ac) ac.abort(); abortedCount += 1; } });
    },
    submitTimer(reqId, ms) {
      let tid = null;
      const p = new Promise((resolve) => { tid = setTimeout(() => resolve({ reqId, ok: true, payload: '' }), Math.max(0, ms | 0)); });
      pending.set(reqId, { kind: 'timer', promise: p, abort: () => { if (tid !== null) clearTimeout(tid); abortedCount += 1; } });
    },
    cancelOp(reqId) {
      const entry = pending.get(reqId);
      if (!entry) return false;
      pending.delete(reqId);
      entry.abort();
      return true;
    },
  };
  let step = driver.start(hostBridge);
  let turns = 0;
  while (step && !step.done && turns < maxTurns) {
    if (pending.size === 0) break;
    const winner = await Promise.race(Array.from(pending.values()).map((e) => e.promise));
    pending.delete(winner.reqId);
    step = driver.resume(winner, hostBridge);
    turns += 1;
  }
  for (const [rid] of Array.from(pending.entries())) hostBridge.cancelOp(rid);
  return { done: Boolean(step && step.done), value: step ? step.value : undefined, turns, abortedCount };
}
`;
