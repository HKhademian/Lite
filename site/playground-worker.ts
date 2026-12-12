/** Browser Web Worker script for compiling (Direct WASM, WAT & C11) and running Lite programs in Playground. */

export const playgroundWorkerJs = `import { validateWasm, runCompilerWasm, createDirectWasmSession } from './wasm-runtime.js';

let stdlibPromise = null;
function loadStdlib() {
  if (!stdlibPromise) {
    stdlibPromise = fetch('./stdlib.json').then((res) => {
      if (!res.ok) throw new Error('Failed to load stdlib.json (' + res.status + ')');
      return res.json();
    });
  }
  return stdlibPromise;
}

let compilerWasmPromise = null;
function loadCompilerWasmModule() {
  if (!compilerWasmPromise) {
    compilerWasmPromise = fetch('./compiler.wasm')
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf && buf.byteLength > 0 ? WebAssembly.compile(new Uint8Array(buf)) : null))
      .catch(() => null);
  }
  return compilerWasmPromise;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: false });

function parseDiagnostics(stderrText) {
  const out = [];
  for (const rawLine of String(stderrText ?? '').split(/\\r?\\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = line.match(/^([^:\\s][^:]*):(\\d+):(\\d+):\\s*([^:]+):\\s*(.+)$/);
    if (m) {
      out.push({
        file: m[1],
        line: Number(m[2]),
        column: Number(m[3]),
        category: m[4].trim(),
        message: m[5].trim(),
        raw: line,
      });
    }
  }
  return out;
}

function buildPlaygroundVfs(stdlib, extraModules, sourceText) {
  const files = new Map();
  const normVirt = (p) => {
    const raw = String(p ?? '').startsWith('/') ? String(p ?? '') : '/project/' + String(p ?? '');
    const out = [];
    for (const seg of raw.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') out.pop();
      else out.push(seg);
    }
    return '/' + out.join('/');
  };
  const addFile = (virtPath, text) => {
    files.set(normVirt(virtPath), encoder.encode(text));
  };
  for (const entry of Object.values(stdlib ?? {})) {
    if (entry && entry.path && typeof entry.text === 'string') addFile(entry.path, entry.text);
  }
  if (extraModules) {
    for (const [spec, entry] of Object.entries(extraModules)) {
      if (!entry || typeof entry.text !== 'string') continue;
      if (entry.path) addFile(entry.path, entry.text);
      if (spec.startsWith('./') || spec.startsWith('../')) {
        const cleanRel = spec.replace(/^\\.+\\/+/, '');
        addFile('/project/' + (cleanRel.endsWith('.lts') ? cleanRel : cleanRel.replace(/(?:\\.lt)?$/, '.lt')), entry.text);
      } else if (!spec.startsWith('/')) {
        addFile('/project/lib/' + (spec.endsWith('.lts') ? spec : spec.replace(/(?:\\.lt)?$/, '.lt')), entry.text);
      }
    }
  }
  addFile('/project/playground.lts', sourceText ?? '');
  return files;
}

function formatWorkerOptFlags(payload) {
  const out = [];
  if (typeof payload.optLevel === 'number' && Number.isInteger(payload.optLevel)) {
    const lv = payload.optLevel;
    if (lv === 4) out.push('-Os');
    else if (lv === 5) out.push('-Oc');
    else if (lv === 6) out.push('-Oz');
    else if (lv === 7) out.push('-Odev');
    else if (lv >= 0 && lv <= 3) out.push('-O' + String(lv));
  } else if (typeof payload.optLevel === 'string' && payload.optLevel.trim() !== '') {
    const raw = payload.optLevel.trim();
    out.push(raw.startsWith('-') ? raw : '-' + raw);
  }
  if (Array.isArray(payload.compilerFlags)) {
    for (const f of payload.compilerFlags) {
      if (typeof f === 'string' && f !== '') out.push(f);
    }
  }
  return out;
}

async function compileWithWasm(wasmMod, stdlib, extraModules, source, emitFormat, optFlags) {
  const vfsFiles = buildPlaygroundVfs(stdlib, extraModules ?? null, source ?? '');
  const outPath = '/project/out.' + emitFormat;
  const extraFlags = Array.isArray(optFlags) ? optFlags : [];
  const res = await runCompilerWasm(
    wasmMod,
    vfsFiles,
    ['compiler.wasm', '--emit=' + emitFormat, ...extraFlags, '--root', '/project', '/project/playground.lts', '-o', outPath],
    { cwd: '/project' },
  );
  const outBytes = res.files && res.files.get(outPath) ? res.files.get(outPath) : null;
  const outText = outBytes ? decoder.decode(outBytes) : res.stdout;
  const isBin = emitFormat === 'wasm' || emitFormat === 'ltbc' || emitFormat === 'lmir-bin';
  return {
    ok: res.exitCode === 0 && (emitFormat === 'wasm' ? Boolean(outBytes && outBytes.length > 0 && validateWasm(outBytes)) : isBin ? Boolean(outBytes && outBytes.length >= 12) : Boolean(outText)),
    bytes: outBytes,
    text: outText || '',
    stderr: res.stderr || '',
  };
}

async function runCompilerFlag(wasmMod, stdlib, extraModules, source, flags) {
  const vfsFiles = buildPlaygroundVfs(stdlib, extraModules ?? null, source ?? '');
  const argv = ['compiler.wasm', ...flags, '/project/playground.lts'];
  const res = await runCompilerWasm(wasmMod, vfsFiles, argv, { cwd: '/project' });
  return {
    ok: res.exitCode === 0,
    exitCode: res.exitCode,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
  };
}

function drainTones() {
  if (globalThis.__litePlay && typeof globalThis.__litePlay.drainTones === 'function') {
    const out = globalThis.__litePlay.drainTones();
    return Array.isArray(out) ? out : [];
  }
  return [];
}

function stopActivePlay() {
  if (globalThis.__litePlay && typeof globalThis.__litePlay.stop === 'function') {
    globalThis.__litePlay.stop();
  }
  globalThis.__litePlay = null;
}

self.onmessage = async (event) => {
  const payload = event.data ?? {};
  const { id, action, source, stdin, args, extraModules } = payload;
  try {
    if (action === 'stop') {
      stopActivePlay();
      return;
    }

    if (action === 'step' && globalThis.__litePlay) {
      const status = globalThis.__litePlay.update ? globalThis.__litePlay.update(Number(payload.dt ?? 0)) : 0;
      const frame = globalThis.__litePlay.frame();
      const tones = drainTones();
      self.postMessage({ id, ok: true, action: 'step', status, frame, tones });
      return;
    }

    if (action === 'keydown' && globalThis.__litePlay) {
      if (globalThis.__litePlay.keyDown) globalThis.__litePlay.keyDown(payload.key ?? '');
      const frame = globalThis.__litePlay.frame();
      const tones = drainTones();
      self.postMessage({ id, ok: true, action: 'keydown', frame, tones });
      return;
    }

    if (action === 'keyup' && globalThis.__litePlay) {
      if (globalThis.__litePlay.keyUp) globalThis.__litePlay.keyUp(payload.key ?? '');
      const frame = globalThis.__litePlay.frame();
      const tones = drainTones();
      self.postMessage({ id, ok: true, action: 'keyup', frame, tones });
      return;
    }

    if (action === 'pointermove' && globalThis.__litePlay) {
      if (globalThis.__litePlay.pointerMove) globalThis.__litePlay.pointerMove(payload.x ?? 0, payload.y ?? 0);
      const frame = globalThis.__litePlay.frame();
      const tones = drainTones();
      self.postMessage({ id, ok: true, action: 'pointermove', frame, tones });
      return;
    }

    if ((action === 'pointerdown' || action === 'pointerup') && globalThis.__litePlay) {
      const fn = action === 'pointerdown' ? globalThis.__litePlay.pointerDown : globalThis.__litePlay.pointerUp;
      if (fn) fn(payload.x ?? 0, payload.y ?? 0, payload.button ?? 0);
      const frame = globalThis.__litePlay.frame();
      const tones = drainTones();
      self.postMessage({ id, ok: true, action, frame, tones });
      return;
    }

    if (action === 'wheel' && globalThis.__litePlay) {
      if (globalThis.__litePlay.wheel) globalThis.__litePlay.wheel(Number(payload.deltaY ?? 0));
      const frame = globalThis.__litePlay.frame();
      const tones = drainTones();
      self.postMessage({ id, ok: true, action: 'wheel', frame, tones });
      return;
    }

    if (action === 'run-wasm') {
      const wBytes = payload.wasmBytes instanceof Uint8Array ? payload.wasmBytes : new Uint8Array(payload.wasmBytes || []);
      if (!validateWasm(wBytes)) {
        self.postMessage({ id, ok: false, action: 'run-wasm', value: undefined, stderr: 'WebAssembly validation failed.' });
        return;
      }
      const res = await createDirectWasmSession(wBytes, {
        entry: typeof payload.entry === 'string' ? payload.entry : 'main',
        args: Array.isArray(payload.args) ? payload.args : [],
        decodeString: Boolean(payload.decodeString),
      });
      self.postMessage({ id, ok: Boolean(res.ok), action: 'run-wasm', value: res.value, stderr: res.error || '' });
      return;
    }

    const [stdlib, wasmMod] = await Promise.all([loadStdlib(), loadCompilerWasmModule()]);
    const optFlags = formatWorkerOptFlags(payload);
    if (!wasmMod) {
      self.postMessage({ id, ok: false, action, wat: '', c: '', cError: 'compiler.wasm unavailable', wasmBytes: null, stdout: '', stderr: 'compiler.wasm unavailable', diagnostics: [], timings: { compileMs: 0 }, ...(action === 'grade' ? { allPassed: false, results: [] } : {}) });
      return;
    }

    if (action === 'format') {
      const t0 = performance.now();
      const fmtRes = await runCompilerFlag(wasmMod, stdlib, extraModules, source, ['--format']);
      const formatMs = Math.round((performance.now() - t0) * 10) / 10;
      self.postMessage({
        id,
        ok: fmtRes.ok,
        action: 'format',
        formatted: fmtRes.ok ? fmtRes.stdout : (source ?? ''),
        stderr: fmtRes.stderr,
        timings: { formatMs },
      });
      return;
    }

    if (action === 'inspect') {
      const view = String(payload.view || 'wat');
      const t0 = performance.now();
      let ok = false;
      let text = '';
      let bytes = null;
      let stderrText = '';
      if (view === 'tokens') {
        const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, ['--dump-tokens']);
        ok = r.ok; text = r.stdout; stderrText = r.stderr;
      } else if (view === 'ast') {
        const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, ['--dump-ast']);
        ok = r.ok; text = r.stdout; stderrText = r.stderr;
      } else if (view === 'lmir-pre') {
        const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, ['--dump-lmir-pre', ...optFlags, '--root', '/project']);
        ok = r.ok; text = r.stdout; stderrText = r.stderr;
      } else if (view === 'lmir') {
        const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, ['--dump-lmir', ...optFlags, '--root', '/project']);
        ok = r.ok; text = r.stdout; stderrText = r.stderr;
      } else if (view === 'lvm') {
        const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, ['--dump-lvm', ...optFlags, '--root', '/project']);
        ok = r.ok; text = r.stdout; stderrText = r.stderr;
        if (ok) {
          const ltbc = await compileWithWasm(wasmMod, stdlib, extraModules, source, 'ltbc', optFlags);
          if (ltbc.ok && ltbc.bytes) bytes = ltbc.bytes;
        }
      } else if (view === 'timings') {
        const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, ['--timings-only', ...optFlags, '--root', '/project']);
        ok = r.ok; text = r.stdout; stderrText = r.stderr;
      } else if (view === 'h' || view === 'c' || view === 'wat') {
        const r = await compileWithWasm(wasmMod, stdlib, extraModules, source, view, optFlags);
        ok = r.ok; text = r.text; bytes = r.bytes; stderrText = r.stderr;
      } else {
        stderrText = 'Unsupported inspect view: ' + view;
      }
      const inspectMs = Math.round((performance.now() - t0) * 10) / 10;
      const lineCount = text ? text.split('\\n').length : 0;
      const byteLength = bytes ? bytes.length : encoder.encode(text).length;
      self.postMessage({
        id,
        ok,
        action: 'inspect',
        view,
        text,
        bytes,
        byteLength,
        lineCount,
        stderr: stderrText,
        diagnostics: parseDiagnostics(stderrText),
        timings: { inspectMs },
      });
      return;
    }

    if (action === 'debug-lvm') {
      const t0 = performance.now();
      const flags = ['--debug-lvm', '--target', 'native64'];
      if (typeof payload.steps === 'number' && payload.steps > 0) flags.push('--debug-steps=' + Math.floor(payload.steps));
      if (Array.isArray(payload.breakpoints) && payload.breakpoints.length > 0) {
        flags.push('--breakpoints=' + payload.breakpoints.map((n) => Math.floor(Number(n))).join(','));
      }
      flags.push('--root', '/project');
      const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, flags);
      const debugMs = Math.round((performance.now() - t0) * 10) / 10;
      let debugState = null;
      if (r.ok && r.stdout.trim()) {
        try { debugState = JSON.parse(r.stdout.trim()); } catch {}
      }
      self.postMessage({
        id,
        ok: r.ok && Boolean(debugState),
        action: 'debug-lvm',
        state: debugState,
        stderr: r.stderr,
        diagnostics: parseDiagnostics(r.stderr),
        timings: { debugMs },
      });
      return;
    }

    if (action === 'run-lvm' || (action === 'run' && payload.engine === 'lvm')) {
      stopActivePlay();
      const t0 = performance.now();
      const flags = ['--run-lvm'];
      if (typeof payload.gas === 'number' && payload.gas > 0) flags.push('--gas=' + Math.floor(payload.gas));
      flags.push('--root', '/project');
      const r = await runCompilerFlag(wasmMod, stdlib, extraModules, source, flags);
      const runMs = Math.round((performance.now() - t0) * 10) / 10;
      self.postMessage({
        id,
        ok: r.ok,
        action,
        engine: 'lvm',
        wat: '',
        wasmBytes: null,
        stdout: r.stdout,
        stderr: r.stderr,
        exitCode: r.exitCode,
        needsStdin: false,
        files: [],
        diagnostics: parseDiagnostics(r.stderr),
        timings: { compileMs: 0, runMs },
        tones: [],
        canvas: null,
        play: null,
      });
      return;
    }

    if (action === 'compile-wasm') {
      const t0 = performance.now();
      const wRes = await compileWithWasm(wasmMod, stdlib, extraModules, source, 'wasm', optFlags);
      const watRes = wRes.ok ? await compileWithWasm(wasmMod, stdlib, extraModules, source, 'wat', optFlags) : { text: '' };
      const compileMs = Math.round((performance.now() - t0) * 10) / 10;
      self.postMessage({
        id,
        ok: wRes.ok,
        action: 'compile-wasm',
        wasmBytes: wRes.bytes,
        wasmByteLength: wRes.ok && wRes.bytes ? wRes.bytes.length : 0,
        wat: watRes.text || '',
        stderr: wRes.stderr,
        diagnostics: parseDiagnostics(wRes.stderr),
        timings: { compileMs },
      });
      return;
    }

    if (action === 'compile-c') {
      const t0 = performance.now();
      const cRes = await compileWithWasm(wasmMod, stdlib, extraModules, source, 'c', optFlags);
      const compileMs = Math.round((performance.now() - t0) * 10) / 10;
      const cText = cRes.ok ? cRes.text : '';
      self.postMessage({
        id,
        ok: cRes.ok && Boolean(cText),
        c: cText,
        cByteLength: cText ? encoder.encode(cText).length : 0,
        stderr: cRes.stderr,
        diagnostics: parseDiagnostics(cRes.stderr),
        timings: { compileMs },
      });
      return;
    }

    if (action === 'compile') {
      const t0 = performance.now();
      const wasmRes = await compileWithWasm(wasmMod, stdlib, extraModules, source, 'wasm', optFlags);
      if (!wasmRes.ok || !wasmRes.bytes) {
        const compileMs = Math.round((performance.now() - t0) * 10) / 10;
        const stderrText = wasmRes.stderr || 'Compilation failed.';
        self.postMessage({ id, ok: false, action, wat: '', c: '', cError: '', wasmByteLength: 0, cByteLength: 0, stdout: '', stderr: stderrText, exitCode: 1, diagnostics: parseDiagnostics(stderrText), timings: { compileMs } });
        return;
      }
      const watRes = await compileWithWasm(wasmMod, stdlib, extraModules, source, 'wat', optFlags);
      const cRes = await compileWithWasm(wasmMod, stdlib, extraModules, source, 'c', optFlags);
      const compileMs = Math.round((performance.now() - t0) * 10) / 10;
      const cText = cRes.ok ? cRes.text : '';
      self.postMessage({
        id,
        ok: true,
        wat: watRes.ok ? watRes.text : '',
        c: cText,
        cError: cRes.ok ? '' : (cRes.stderr || 'C compilation failed.'),
        wasmByteLength: wasmRes.bytes.length,
        cByteLength: cText ? encoder.encode(cText).length : 0,
        stdout: '',
        stderr: wasmRes.stderr || watRes.stderr,
        exitCode: 0,
        diagnostics: parseDiagnostics(wasmRes.stderr || watRes.stderr),
        timings: { compileMs },
      });
      return;
    }

    const compileStart = performance.now();
    const wComp = await compileWithWasm(wasmMod, stdlib, extraModules, source, 'wasm', optFlags);
    const watComp = wComp.ok ? await compileWithWasm(wasmMod, stdlib, extraModules, source, 'wat', optFlags) : { text: '' };
    const compileMs = Math.round((performance.now() - compileStart) * 10) / 10;

    if (!wComp.ok || !wComp.bytes) {
      const stderrText = wComp.stderr || 'Compilation failed.';
      self.postMessage({
        id,
        ok: false,
        action,
        wat: '',
        c: '',
        cError: '',
        wasmBytes: null,
        stdout: '',
        stderr: stderrText,
        exitCode: 1,
        diagnostics: parseDiagnostics(stderrText),
        timings: { compileMs },
        ...(action === 'grade' ? { allPassed: false, results: [] } : {}),
      });
      return;
    }

    if (action === 'grade') {
      stopActivePlay();
      const rawCases = Array.isArray(payload.cases) ? payload.cases : [];
      const results = [];
      let allPassed = true;
      for (const tc of rawCases) {
        const caseArgs = Array.isArray(tc.args) ? tc.args : [];
        const expectedStdout = typeof tc.expectedStdout === 'string' ? tc.expectedStdout : '';
        const runRes = await createDirectWasmSession(wComp.bytes, {
          entry: '_start',
          stdin: typeof tc.stdin === 'string' ? tc.stdin : '',
          args: caseArgs,
        });
        const passed = Boolean(runRes.ok && runRes.exitCode === 0 && runRes.stdout === expectedStdout);
        if (!passed) allPassed = false;
        const stderrText = runRes.error || runRes.stderr || '';
        if (Boolean(tc.hidden)) {
          results.push({ name: String(tc.name ?? 'hidden'), hidden: true, passed, exitCode: runRes.exitCode, stderr: stderrText });
        } else {
          results.push({ name: String(tc.name ?? 'case'), hidden: false, passed, exitCode: runRes.exitCode, expectedStdout, actualStdout: runRes.stdout, stderr: stderrText });
        }
      }
      self.postMessage({
        id,
        ok: true,
        action: 'grade',
        allPassed,
        wat: watComp.text || '',
        wasmBytes: wComp.bytes,
        stderr: wComp.stderr,
        results,
      });
      return;
    }

    stopActivePlay();
    const runStart = performance.now();
    const userArgs = Array.isArray(args) ? args : [];
    const session = await createDirectWasmSession(wComp.bytes, {
      entry: '_start',
      stdin: stdin ?? '',
      args: userArgs,
      interactiveSurface: true,
    });
    const runMs = Math.round((performance.now() - runStart) * 10) / 10;

    if (session.play) globalThis.__litePlay = session.play;
    const frame = session.play ? session.play.frame() : session.staticFrame;
    const hasCanvas = Boolean(frame && frame.width > 0 && frame.height > 0);
    const isInteractive = Boolean(session.play && frame && (frame.playing || frame.hasUpdate));
    const tones = Array.isArray(session.tones) ? session.tones : [];
    if (!isInteractive) stopActivePlay();

    const files = (session.files || []).map((f) => ({
      path: f.path.startsWith('/project/') ? f.path.slice('/project/'.length) : f.path,
      size: f.size,
      isText: f.isText,
      textPreview: f.isText ? f.text : undefined,
    }));
    const runStderr = [session.stderr, session.error].filter(Boolean).join('\\n');
    const combinedStderr = [wComp.stderr, runStderr].filter(Boolean).join('\\n');

    self.postMessage({
      id,
      ok: session.ok,
      wat: watComp.text || '',
      wasmBytes: wComp.bytes,
      wasmByteLength: wComp.bytes.length,
      stdout: session.stdout,
      stderr: runStderr,
      exitCode: session.exitCode,
      needsStdin: false,
      files,
      diagnostics: parseDiagnostics(combinedStderr),
      timings: { compileMs, runMs },
      tones,
      canvas: hasCanvas && !isInteractive ? frame : null,
      play: isInteractive ? { ...frame, status: 0, hasUpdate: Boolean(frame.hasUpdate) } : null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({ id, ok: false, action, wat: '', c: '', cError: '', stdout: '', stderr: message });
  }
};
`;

/** Service Worker injecting COOP/COEP headers on `/playground/` so `SharedArrayBuffer` blocking stdin works on static hosts. */
export const coiServiceWorkerJs = `self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  event.respondWith(
    fetch(req).then((response) => {
      if (response.status === 0) return response;
      const headers = new Headers(response.headers);
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Resource-Policy', 'same-origin');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }),
  );
});
`;
