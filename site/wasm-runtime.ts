/** Browser/Worker Direct `.wasm` & `compiler.wasm` host runtime module emitted as `wasm-runtime.js`. */

export const wasmRuntimeJs = `const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: false });

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Bytes(bytes) {
  const len = bytes.length;
  const padLen = ((len + 9 + 63) >>> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(bytes, 0);
  buf[len] = 0x80;
  const dvPad = new DataView(buf.buffer);
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  dvPad.setUint32(padLen - 8, bitLenHi >>> 0, false);
  dvPad.setUint32(padLen - 4, bitLenLo >>> 0, false);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = dvPad.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }
  let hex = '';
  for (let i = 0; i < 8; i += 1) hex += h[i].toString(16).padStart(8, '0');
  return hex;
}

export function validateWasm(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return WebAssembly.validate(u8);
}

export function decodeWasmString(memory, ptr, len) {
  if (!memory) return '';
  const p = Number(ptr) >>> 0;
  const n = Number(len) >>> 0;
  return td.decode(new Uint8Array(memory.buffer, p, n));
}

const GLYPH_5X7 = {
  ' ': [0,0,0,0,0], '!': [0,0,95,0,0], '"': [0,7,0,7,0], '#': [20,127,20,127,20],
  '$': [36,42,127,42,18], '%': [35,19,8,100,98], '&': [54,73,85,34,80], "'": [0,5,3,0,0],
  '(': [0,28,34,65,0], ')': [0,65,34,28,0], '*': [20,8,62,8,20], '+': [8,8,62,8,8],
  ',': [0,80,48,0,0], '-': [8,8,8,8,8], '.': [0,96,96,0,0], '/': [32,16,8,4,2],
  '0': [62,81,73,69,62], '1': [0,66,127,64,0], '2': [66,97,81,73,70], '3': [33,65,69,75,49],
  '4': [24,20,18,127,16], '5': [39,69,69,69,57], '6': [60,74,73,73,48], '7': [1,113,9,5,3],
  '8': [54,73,73,73,54], '9': [6,73,73,41,30], ':': [0,54,54,0,0], ';': [0,86,54,0,0],
  '<': [8,20,34,65,0], '=': [20,20,20,20,20], '>': [0,65,34,20,8], '?': [2,1,81,9,6],
  '@': [50,73,121,65,62],
  'A': [126,17,17,17,126], 'B': [127,73,73,73,54], 'C': [62,65,65,65,34], 'D': [127,65,65,34,28],
  'E': [127,73,73,73,65], 'F': [127,9,9,9,1], 'G': [62,65,73,73,122], 'H': [127,8,8,8,127],
  'I': [0,65,127,65,0], 'J': [32,64,65,63,1], 'K': [127,8,20,34,65], 'L': [127,64,64,64,64],
  'M': [127,2,12,2,127], 'N': [127,4,8,16,127], 'O': [62,65,65,65,62], 'P': [127,9,9,9,6],
  'Q': [62,65,81,33,94], 'R': [127,9,25,41,70], 'S': [70,73,73,73,49], 'T': [1,1,127,1,1],
  'U': [63,64,64,64,63], 'V': [31,32,64,32,31], 'W': [63,64,56,64,63], 'X': [99,20,8,20,99],
  'Y': [7,8,112,8,7], 'Z': [97,81,73,69,67],
  '[': [0,127,65,65,0], ']': [0,65,65,127,0], '^': [4,2,1,2,4], '_': [64,64,64,64,64],
  '|': [0,0,127,0,0], '~': [8,4,8,16,8],
};

function createMemVfs(cwd, initialFiles) {
  const fileMap = new Map();
  const dirSet = new Set(['/', cwd]);
  const writtenPaths = new Set();
  const addParents = (p) => {
    let cur = p;
    while (cur.length > 1) {
      const idx = cur.lastIndexOf('/');
      cur = idx <= 0 ? '/' : cur.slice(0, idx);
      dirSet.add(cur);
    }
  };
  if (initialFiles) {
    const entries = initialFiles instanceof Map ? Array.from(initialFiles.entries()) : Object.entries(initialFiles);
    for (const [k, v] of entries) {
      const np = normPosix(cwd, k);
      const b = typeof v === 'string' ? te.encode(v) : (v instanceof Uint8Array ? new Uint8Array(v) : new Uint8Array(0));
      fileMap.set(np, b);
      addParents(np);
    }
  }
  const fsKind = (rawPath) => {
    const np = normPosix(cwd, rawPath);
    if (fileMap.has(np)) return 1;
    if (dirSet.has(np)) return 2;
    const pref = np === '/' ? '/' : np + '/';
    for (const k of fileMap.keys()) { if (k.startsWith(pref)) return 2; }
    return 0;
  };
  const fsListDirArr = (rawPath) => {
    const np = normPosix(cwd, rawPath);
    const pref = np === '/' ? '/' : np + '/';
    const items = new Set();
    let found = dirSet.has(np);
    for (const k of fileMap.keys()) {
      if (k.startsWith(pref)) {
        found = true;
        const rest = k.slice(pref.length);
        if (!rest) continue;
        const sl = rest.indexOf('/');
        items.add(sl < 0 ? rest : rest.slice(0, sl));
      }
    }
    for (const d of dirSet) {
      if (d.startsWith(pref)) {
        found = true;
        const rest = d.slice(pref.length);
        if (!rest) continue;
        const sl = rest.indexOf('/');
        items.add(sl < 0 ? rest : rest.slice(0, sl));
      }
    }
    return found ? Array.from(items).sort() : [];
  };
  return {
    fileMap,
    dirSet,
    writtenPaths,
    fsKind,
    fsReadBytes(rawPath) {
      const np = normPosix(cwd, rawPath);
      return fileMap.get(np) || null;
    },
    fsWriteBytes(rawPath, bytes) {
      const np = normPosix(cwd, rawPath);
      addParents(np);
      writtenPaths.add(np);
      fileMap.set(np, bytes instanceof Uint8Array ? new Uint8Array(bytes) : new Uint8Array(bytes || 0));
      return { ok: true, err: '' };
    },
    fsCopy(src, dst) {
      const ns = normPosix(cwd, src);
      const nd = normPosix(cwd, dst);
      const data = fileMap.get(ns);
      if (!data) return { ok: false, err: 'ENOENT: ' + src };
      addParents(nd);
      writtenPaths.add(nd);
      fileMap.set(nd, new Uint8Array(data));
      return { ok: true, err: '' };
    },
    fsMkdir(rawPath) {
      const np = normPosix(cwd, rawPath);
      dirSet.add(np); addParents(np);
      return 0;
    },
    fsRemove(rawPath) {
      const np = normPosix(cwd, rawPath);
      fileMap.delete(np); dirSet.delete(np);
      const pref = np === '/' ? '/' : np + '/';
      for (const k of Array.from(fileMap.keys())) { if (k.startsWith(pref)) fileMap.delete(k); }
      for (const d of Array.from(dirSet)) { if (d.startsWith(pref)) dirSet.delete(d); }
      return 0;
    },
    fsListDirArr,
  };
}

function createLiteHost(opts) {
  const { getMem, getAlloc, writeOutStr, writeOutBytes, writeErrLine, getArgs, getCwd, fsApi, onExit, env, interactiveSurface, stateOut } = opts;
  const stdinStr = typeof opts.stdin === 'string' ? opts.stdin : '';
  let stdinOff = 0;
  const skipWs = () => {
    while (stdinOff < stdinStr.length && (stdinStr[stdinOff] === ' ' || stdinStr[stdinOff] === '\\n' || stdinStr[stdinOff] === '\\r' || stdinStr[stdinOff] === '\\t')) {
      stdinOff += 1;
    }
  };
  const nextToken = () => {
    skipWs();
    if (stdinOff >= stdinStr.length) return '';
    const start = stdinOff;
    while (stdinOff < stdinStr.length && stdinStr[stdinOff] !== ' ' && stdinStr[stdinOff] !== '\\n' && stdinStr[stdinOff] !== '\\r' && stdinStr[stdinOff] !== '\\t') {
      stdinOff += 1;
    }
    return stdinStr.slice(start, stdinOff);
  };
  const nextLine = () => {
    if (stdinOff >= stdinStr.length) return '';
    const nl = stdinStr.indexOf('\\n', stdinOff);
    if (nl < 0) {
      const rest = stdinStr.slice(stdinOff);
      stdinOff = stdinStr.length;
      return rest.endsWith('\\r') ? rest.slice(0, -1) : rest;
    }
    const line = stdinStr.slice(stdinOff, nl);
    stdinOff = nl + 1;
    return line.endsWith('\\r') ? line.slice(0, -1) : line;
  };

  const u8 = () => new Uint8Array(getMem().buffer);
  const readStr = (ptr, len) => {
    const m = getMem();
    if (!m) return '';
    return td.decode(new Uint8Array(m.buffer, Number(ptr) >>> 0, Number(len) >>> 0));
  };
  const allocString = (str) => {
    if (!str || str.length === 0) return [0, 0];
    const raw = te.encode(str);
    if (raw.length === 0) return [0, 0];
    const m = getMem();
    const allocFn = getAlloc();
    if (!m || typeof allocFn !== 'function') return [0, 0];
    const ptr = Number(allocFn(raw.length)) >>> 0;
    new Uint8Array(m.buffer, ptr, raw.length).set(raw);
    return [ptr, raw.length | 0];
  };
  const constStrCache = new Map();
  const allocConstString = (str) => {
    if (!str || str.length === 0) return [0, 0];
    let hit = constStrCache.get(str);
    if (hit) return hit;
    hit = allocString(str);
    if (hit[1] > 0) constStrCache.set(str, hit);
    return hit;
  };

  const strCache = new Array(8).fill(null);
  const getStrEntry = (ptr, len) => {
    const p = ptr >>> 0;
    const l = len >>> 0;
    if (l === 0) return { ptr: 0, len: 0, str: '', isAscii: true, cps: null };
    const slot = ((p >>> 3) ^ l) & 7;
    const c = strCache[slot];
    if (c && c.ptr === p && c.len === l) return c;
    const str = readStr(p, l);
    const entry = { ptr: p, len: l, str, isAscii: str.length === l, cps: null };
    strCache[slot] = entry;
    return entry;
  };
  const getCps = (entry) => {
    if (!entry.cps) entry.cps = Array.from(entry.str);
    return entry.cps;
  };
  const isNameCh = (ch) => {
    const cc = ch.codePointAt(0) || 0;
    return (cc >= 65 && cc <= 90) || (cc >= 97 && cc <= 122) || (cc >= 48 && cc <= 57) || cc === 95 || cc >= 0x80;
  };

  const handles = [null];
  const allocHandle = (v) => { handles.push(v); return (handles.length - 1) >>> 0; };
  const getHandle = (h, fallback) => {
    const idx = Number(h) >>> 0;
    return idx > 0 && idx < handles.length ? handles[idx] : fallback;
  };

  const mkRef = (p, l) => {
    const n = l >>> 0;
    return n === 0 ? { p: 0, l: 0, s: '' } : { p: p >>> 0, l: n | 0, s: null };
  };
  const mkStrRef = (s) => (!s || s.length === 0 ? { p: 0, l: 0, s: '' } : { p: -1, l: 0, s: String(s) });
  const refStr = (r) => {
    if (!r) return '';
    if (r.s === null) r.s = readStr(r.p, r.l);
    return r.s;
  };
  const retRef = (r) => {
    if (!r || r.s === '') return [0, 0];
    if (r.p >= 0) return [r.p, r.l];
    const pair = allocString(r.s);
    r.p = pair[0];
    r.l = pair[1];
    return pair;
  };

  const listApi = (coerceIn, coerceOut, zeroVal) => ({
    newFn: () => allocHandle([]),
    pushFn: (h, v) => { getHandle(h, []).push(coerceIn(v)); },
    pushFrontFn: (h, v) => { getHandle(h, []).unshift(coerceIn(v)); },
    popFn: (h) => { const a = getHandle(h, []); return a.length ? coerceOut(a.pop()) : zeroVal; },
    popFrontFn: (h) => { const a = getHandle(h, []); return a.length ? coerceOut(a.shift()) : zeroVal; },
    lenFn: (h) => BigInt(getHandle(h, []).length),
    getFn: (h, idx) => { const a = getHandle(h, []); const i = Number(idx); return i >= 0 && i < a.length ? coerceOut(a[i]) : zeroVal; },
    getRaw: (h) => getHandle(h, []),
    setFn: (h, idx, v) => { const a = getHandle(h, []); const i = Number(idx); if (i >= 0 && i < a.length) a[i] = coerceIn(v); },
    cloneFn: (h) => allocHandle([...getHandle(h, [])]),
    clearFn: (h) => { getHandle(h, []).length = 0; },
    containsFn: (h, v) => (getHandle(h, []).includes(coerceIn(v)) ? 1 : 0),
    indexOfFn: (h, v) => BigInt(getHandle(h, []).indexOf(coerceIn(v))),
    sliceFn: (h, s, e) => {
      const a = getHandle(h, []);
      const st = Math.max(0, Number(s));
      const en = Math.min(a.length, Number(e));
      return allocHandle(st < en ? a.slice(st, en) : []);
    },
  });
  const li64 = listApi((v) => BigInt(v), (v) => BigInt(v), 0n);
  const li32 = listApi((v) => Number(v) | 0, (v) => Number(v) | 0, 0);
  const lbool = listApi((v) => Boolean(v), (v) => (v ? 1 : 0), 0);
  const lf64 = listApi((v) => Number(v), (v) => v, 0);

  let lastFsBytes = null;
  let lastFsErr = '';
  let lastStrTxt = '';
  let lastStrErr = '';
  let lastEnvVal = '';
  let tmpDirSeq = 1;
  let inStart = false;

  const surfaces = new Map();
  const textures = new Map();
  let nextSurfH = 1n;
  let nextTexH = 1n;
  let lastSurfH = 0n;
  let registeredRunArgs = null;
  const surfTones = [];
  const getSurf = (h) => surfaces.get(BigInt(h)) || null;
  const clampByte = (v) => { const x = Math.round(Number(v) * 255); return x < 0 ? 0 : (x > 255 ? 255 : x); };
  const blendPixel = (s, x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= s.w || y >= s.h || a <= 0) return;
    if (s.clip) {
      if (x < s.clip[0] || y < s.clip[1] || x >= s.clip[2] || y >= s.clip[3]) return;
    }
    const off = (y * s.w + x) * 4;
    if (a >= 255) {
      s.pixels[off] = r; s.pixels[off + 1] = g; s.pixels[off + 2] = b; s.pixels[off + 3] = 255;
      return;
    }
    const dstR = s.pixels[off], dstG = s.pixels[off + 1], dstB = s.pixels[off + 2], dstA = s.pixels[off + 3];
    const inv = 255 - a;
    s.pixels[off] = Math.round((r * a + dstR * inv) / 255);
    s.pixels[off + 1] = Math.round((g * a + dstG * inv) / 255);
    s.pixels[off + 2] = Math.round((b * a + dstB * inv) / 255);
    s.pixels[off + 3] = Math.min(255, dstA + Math.round((a * (255 - dstA)) / 255));
  };
  const fillRectPx = (s, rx, ry, rw, rh, r, g, b, a) => {
    if (!s || rw <= 0 || rh <= 0 || a <= 0) return;
    let x0 = Math.max(0, Math.floor(rx));
    let y0 = Math.max(0, Math.floor(ry));
    let x1 = Math.min(s.w, Math.ceil(rx + rw));
    let y1 = Math.min(s.h, Math.ceil(ry + rh));
    if (s.clip) {
      x0 = Math.max(x0, s.clip[0]); y0 = Math.max(y0, s.clip[1]);
      x1 = Math.min(x1, s.clip[2]); y1 = Math.min(y1, s.clip[3]);
    }
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) blendPixel(s, x, y, r, g, b, a);
    }
  };
  const drawGlyphs = (s, txt, px, py, sz, r, g, b, a) => {
    if (!s || !txt || a <= 0) return;
    const scale = Math.max(1, Number(sz) / 7);
    const stepX = 6 * scale;
    let cx = px;
    for (let i = 0; i < txt.length; i += 1) {
      const ch = txt[i].toUpperCase();
      const cols = GLYPH_5X7[ch] || (ch === ' ' ? null : GLYPH_5X7['?']);
      if (cols) {
        for (let col = 0; col < 5; col += 1) {
          const bits = cols[col];
          for (let row = 0; row < 7; row += 1) {
            if ((bits & (1 << row)) !== 0) {
              fillRectPx(s, cx + col * scale, py + row * scale, Math.max(1, scale), Math.max(1, scale), r, g, b, a);
            }
          }
        }
      }
      cx += stepX;
    }
  };
  if (stateOut) {
    stateOut.setInStart = (v) => { inStart = Boolean(v); };
    stateOut.readNumList = (h) => getHandle(h, []).map((v) => Number(v));
    stateOut.getRegisteredRunArgs = () => registeredRunArgs;
    stateOut.getLastSurface = () => getSurf(lastSurfH);
    stateOut.drainTones = () => surfTones.splice(0, surfTones.length);
    stateOut.surfaceBeforeStep = (dtMs) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (s) s.dtMs = Math.max(0, Number(dtMs) | 0);
      return s;
    };
    stateOut.surfaceAfterStep = (keep) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (!s) return;
      s.prevKeysDown = new Set(s.keysDown);
      s.prevPdown = s.pdown;
      s.pendingKey = '';
      s.wheelDelta = 0;
      if (!keep) s.open = false;
    };
    stateOut.surfaceKeyDown = (k) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (!s) return;
      const ks = String(k ?? '');
      s.keysDown.add(ks);
      s.pendingKey = ks;
    };
    stateOut.surfaceKeyUp = (k) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (s) s.keysDown.delete(String(k ?? ''));
    };
    stateOut.surfaceWheel = (dy) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (s && Number.isFinite(Number(dy))) s.wheelDelta += Number(dy);
    };
    stateOut.surfacePtrMove = (x, y) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); }
    };
    stateOut.surfacePtrDown = (x, y) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); s.pdown = true; }
    };
    stateOut.surfacePtrUp = (x, y) => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); s.pdown = false; }
    };
    stateOut.surfaceClose = () => {
      const s = getSurf(registeredRunArgs ? registeredRunArgs[0] : lastSurfH);
      if (s) s.open = false;
    };
  }

  return {
    write_line_int(v) { writeOutStr(String(v) + '\\n'); },
    write_int(v) { writeOutStr(String(v)); },
    write_line_float(v) { writeOutStr(String(v) + '\\n'); },
    write_float(v) { writeOutStr(String(v)); },
    write_line_bool(v) { writeOutStr((v ? 'true' : 'false') + '\\n'); },
    write_bool(v) { writeOutStr(v ? 'true' : 'false'); },
    write_line_str(ptr, len) { writeOutStr(readStr(ptr, len) + '\\n'); },
    write_str(ptr, len) { writeOutBytes(new Uint8Array(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)))); },
    error_line_str(ptr, len) { writeErrLine(readStr(ptr, len)); },
    read_int() {
      const tok = nextToken();
      if (!tok) return 0n;
      try { return BigInt(tok); } catch { return 0n; }
    },
    read_float() {
      const tok = nextToken();
      const n = Number(tok);
      return Number.isFinite(n) ? n : 0;
    },
    read_bool() {
      const tok = nextToken();
      return tok === 'true' || tok === '1' ? 1 : 0;
    },
    read_line() { return allocString(nextLine()); },
    read_all() {
      const rest = stdinStr.slice(stdinOff);
      stdinOff = stdinStr.length;
      return allocString(rest);
    },
    io_args() { return allocHandle((getArgs ? getArgs() : []).map(mkStrRef)); },
    io_exit(code) { if (onExit) onExit(Number(code)); },
    proc_cwd() { return allocConstString(getCwd ? getCwd() : '/'); },
    sha256_text(p, l) { return allocString(sha256Bytes(u8().subarray(p >>> 0, (p >>> 0) + (l >>> 0)))); },
    int_to_text(v) { return allocString(String(v)); },
    float_to_text(v) { return allocString(String(v)); },
    bool_to_text(v) { return allocConstString(v ? 'true' : 'false'); },
    floor_div(a, b) {
      const ba = BigInt(a);
      const bb = BigInt(b);
      if (bb === 0n) return 0n;
      let q = ba / bb;
      const r = ba % bb;
      if (r !== 0n && ((ba < 0n) !== (bb < 0n))) q -= 1n;
      return q;
    },
    floor_rem(a, b) {
      const ba = BigInt(a);
      const bb = BigInt(b);
      if (bb === 0n) return 0n;
      let r = ba % bb;
      if (r !== 0n && ((ba < 0n) !== (bb < 0n))) r += bb;
      return r;
    },
    int_pow(a, b) {
      let base = BigInt(a);
      let exp = BigInt(b);
      if (exp < 0n) return 0n;
      let res = 1n;
      while (exp > 0n) {
        if ((exp & 1n) !== 0n) res = BigInt.asIntN(64, res * base);
        base = BigInt.asIntN(64, base * base);
        exp >>= 1n;
      }
      return res;
    },
    float_pow(a, b) {
      return Math.pow(Number(a), Number(b));
    },
    fs_kind(p, l) {
      const k = fsApi && fsApi.fsKind ? fsApi.fsKind(readStr(p, l)) : 0;
      return allocConstString(k === 1 ? 'file' : k === 2 ? 'dir' : k === 3 ? 'other' : 'none');
    },
    fs_read_text_ok(p, l) {
      const pathStr = readStr(p, l);
      const bytes = fsApi && fsApi.fsReadBytes ? fsApi.fsReadBytes(pathStr) : null;
      if (!bytes) { lastFsBytes = null; lastFsErr = 'read failed: ' + pathStr; return 0; }
      lastFsBytes = bytes;
      lastFsErr = '';
      return 1;
    },
    fs_last_text() {
      if (!lastFsBytes || lastFsBytes.length === 0) return [0, 0];
      const m = getMem();
      const allocFn = getAlloc();
      if (!m || typeof allocFn !== 'function') return [0, 0];
      const ptr = Number(allocFn(lastFsBytes.length)) >>> 0;
      new Uint8Array(m.buffer, ptr, lastFsBytes.length).set(lastFsBytes);
      return [ptr, lastFsBytes.length | 0];
    },
    fs_last_err() { return allocString(lastFsErr); },
    fs_make_dir_ok(p, l) {
      const ok = fsApi && fsApi.fsMkdir ? fsApi.fsMkdir(readStr(p, l)) === 0 : false;
      lastFsErr = ok ? '' : 'mkdir failed';
      return ok ? 1 : 0;
    },
    fs_write_text_ok(p, l, tp, tl) {
      const pathStr = readStr(p, l);
      const raw = new Uint8Array(u8().subarray(tp >>> 0, (tp >>> 0) + (tl >>> 0)));
      const res = fsApi && fsApi.fsWriteBytes ? fsApi.fsWriteBytes(pathStr, raw) : { ok: false, err: 'unsupported' };
      lastFsErr = res.ok ? '' : (res.err || 'write failed');
      return res.ok ? 1 : 0;
    },
    fs_write_bytes_ok(p, l, listHandle) {
      const pathStr = readStr(p, l);
      const arr = getHandle(listHandle, []);
      const bytes = new Uint8Array(arr.length);
      for (let i = 0; i < arr.length; i += 1) bytes[i] = Number(arr[i]) & 0xff;
      const res = fsApi && fsApi.fsWriteBytes ? fsApi.fsWriteBytes(pathStr, bytes) : { ok: false, err: 'unsupported' };
      lastFsErr = res.ok ? '' : (res.err || 'write failed');
      return res.ok ? 1 : 0;
    },
    fs_copy_ok(sp, sl, dp, dl) {
      const res = fsApi && fsApi.fsCopy ? fsApi.fsCopy(readStr(sp, sl), readStr(dp, dl)) : { ok: false, err: 'unsupported' };
      lastFsErr = res.ok ? '' : (res.err || 'copy failed');
      return res.ok ? 1 : 0;
    },
    fs_symlink_ok(_tp, _tl, _lp, _ll) {
      lastFsErr = 'unsupported';
      return 0;
    },
    fs_remove_ok(p, l) {
      const ok = fsApi && fsApi.fsRemove ? fsApi.fsRemove(readStr(p, l)) === 0 : false;
      lastFsErr = ok ? '' : 'remove failed';
      return ok ? 1 : 0;
    },
    fs_list_dir(p, l) {
      const items = fsApi && fsApi.fsListDirArr ? fsApi.fsListDirArr(readStr(p, l)) : [];
      return allocHandle(items.map(mkStrRef));
    },
    str_eq(p1, l1, p2, l2) {
      const n1 = l1 >>> 0, n2 = l2 >>> 0;
      if (n1 !== n2) return 0;
      if (n1 === 0) return 1;
      const a = p1 >>> 0, b = p2 >>> 0;
      if (a === b) return 1;
      const memU8 = u8();
      for (let i = 0; i < n1; i += 1) { if (memU8[a + i] !== memU8[b + i]) return 0; }
      return 1;
    },
    str_cmp(p1, l1, p2, l2) {
      const n1 = l1 >>> 0, n2 = l2 >>> 0;
      const a = p1 >>> 0, b = p2 >>> 0;
      const mn = n1 < n2 ? n1 : n2;
      const memU8 = u8();
      for (let i = 0; i < mn; i += 1) {
        const ca = memU8[a + i], cb = memU8[b + i];
        if (ca !== cb) return ca < cb ? -1n : 1n;
      }
      return n1 < n2 ? -1n : (n1 > n2 ? 1n : 0n);
    },
    str_concat(p1, l1, p2, l2) {
      const n1 = l1 >>> 0, n2 = l2 >>> 0;
      if (n1 === 0) return [p2 >>> 0, n2 | 0];
      if (n2 === 0) return [p1 >>> 0, n1 | 0];
      const tot = n1 + n2;
      const m = getMem();
      const allocFn = getAlloc();
      if (!m || typeof allocFn !== 'function') return [0, 0];
      const ptr = Number(allocFn(tot)) >>> 0;
      const memU8 = new Uint8Array(m.buffer);
      memU8.set(memU8.subarray(p1 >>> 0, (p1 >>> 0) + n1), ptr);
      memU8.set(memU8.subarray(p2 >>> 0, (p2 >>> 0) + n2), ptr + n1);
      return [ptr, tot | 0];
    },
    str_trim(p, l) {
      const base = p >>> 0, n = l >>> 0;
      if (n === 0) return [0, 0];
      const memU8 = u8();
      let st = base, en = base + n;
      while (st < en) { const b = memU8[st]; if (b === 32 || b === 9 || b === 10 || b === 13) st += 1; else break; }
      while (en > st) { const b = memU8[en - 1]; if (b === 32 || b === 9 || b === 10 || b === 13) en -= 1; else break; }
      if (st === en) return [0, 0];
      if (memU8[st] < 0x80 && memU8[en - 1] < 0x80) return [st, (en - st) | 0];
      return allocString(getStrEntry(p, l).str.trim());
    },
    str_to_lower(p, l) { return allocString(getStrEntry(p, l).str.toLowerCase()); },
    str_to_upper(p, l) { return allocString(getStrEntry(p, l).str.toUpperCase()); },
    str_scalar_len(p, l) {
      const e = getStrEntry(p, l);
      return BigInt(e.isAscii ? e.len : getCps(e).length);
    },
    str_utf8_len(p, l) { return BigInt(l >>> 0); },
    str_utf8_encode(p, l) {
      const n = l >>> 0, st = p >>> 0;
      const memU8 = u8();
      const out = new Array(n);
      for (let i = 0; i < n; i += 1) out[i] = memU8[st + i];
      return allocHandle(out);
    },
    str_at(p, l, idx) {
      const e = getStrEntry(p, l);
      const i = Number(idx);
      if (e.isAscii) return i >= 0 && i < e.len ? [(p >>> 0) + i, 1] : [0, 0];
      const cps = getCps(e);
      return allocString(i >= 0 && i < cps.length ? cps[i] : '');
    },
    str_slice(p, l, start, end) {
      const e = getStrEntry(p, l);
      if (e.isAscii) {
        const st = Math.max(0, Number(start));
        const en = Math.min(e.len, Number(end));
        return st < en ? [(p >>> 0) + st, (en - st) | 0] : [0, 0];
      }
      const cps = getCps(e);
      const st = Math.max(0, Number(start));
      const en = Math.min(cps.length, Number(end));
      return allocString(st < en ? cps.slice(st, en).join('') : '');
    },
    str_starts_with_at(p1, l1, idx, p2, l2) {
      const subLen = l2 >>> 0;
      if (subLen === 0) return Number(idx) >= 0 ? 1 : 0;
      const e = getStrEntry(p1, l1);
      const i = Number(idx);
      if (i < 0) return 0;
      const sub = getStrEntry(p2, l2).str;
      if (e.isAscii) return e.str.startsWith(sub, i) ? 1 : 0;
      const cps = getCps(e);
      if (i >= cps.length) return 0;
      return cps.slice(i, i + Array.from(sub).length).join('') === sub ? 1 : 0;
    },
    str_skip_name(p, l, start) {
      const e = getStrEntry(p, l);
      let i = Math.max(0, Number(start));
      if (e.isAscii) {
        const s = e.str;
        while (i < s.length) {
          const cc = s.charCodeAt(i);
          if (!((cc >= 65 && cc <= 90) || (cc >= 97 && cc <= 122) || (cc >= 48 && cc <= 57) || cc === 95)) break;
          i += 1;
        }
        return BigInt(i);
      }
      const cps = getCps(e);
      while (i < cps.length && isNameCh(cps[i])) i += 1;
      return BigInt(i);
    },
    str_pad_left(ptr, len, width) {
      const s = getStrEntry(ptr, len).str;
      const w = Number(width);
      const cur = [...s].length;
      return allocString(cur >= w ? s : ' '.repeat(w - cur) + s);
    },
    str_pad_right(ptr, len, width) {
      const s = getStrEntry(ptr, len).str;
      const w = Number(width);
      const cur = [...s].length;
      return allocString(cur >= w ? s : s + ' '.repeat(w - cur));
    },
    str_contains(p1, l1, p2, l2) { return getStrEntry(p1, l1).str.includes(getStrEntry(p2, l2).str) ? 1 : 0; },
    str_starts_with(p1, l1, p2, l2) { return getStrEntry(p1, l1).str.startsWith(getStrEntry(p2, l2).str) ? 1 : 0; },
    str_ends_with(p1, l1, p2, l2) { return getStrEntry(p1, l1).str.endsWith(getStrEntry(p2, l2).str) ? 1 : 0; },
    str_index_of(p1, l1, p2, l2, from) {
      const e = getStrEntry(p1, l1);
      const sub = getStrEntry(p2, l2).str;
      const f = Math.max(0, Number(from));
      if (e.isAscii) return BigInt(e.str.indexOf(sub, f));
      const cps = getCps(e);
      if (sub === '') return f <= cps.length ? BigInt(f) : -1n;
      const subCps = Array.from(sub);
      outer: for (let i = f; i + subCps.length <= cps.length; i += 1) {
        for (let j = 0; j < subCps.length; j += 1) { if (cps[i + j] !== subCps[j]) continue outer; }
        return BigInt(i);
      }
      return -1n;
    },
    str_split(p1, l1, p2, l2) {
      const e = getStrEntry(p1, l1);
      const sep = getStrEntry(p2, l2).str;
      return allocHandle((sep === '' ? [...e.str] : e.str.split(sep)).map(mkStrRef));
    },
    str_replace(p1, l1, p2, l2, p3, l3) {
      const s = getStrEntry(p1, l1).str;
      const pat = getStrEntry(p2, l2).str;
      const rep = getStrEntry(p3, l3).str;
      return pat ? allocString(s.split(pat).join(rep)) : allocString(s);
    },
    str_to_codepoints(ptr, len) {
      const s = getStrEntry(ptr, len).str;
      return allocHandle([...s].map((ch) => BigInt(ch.codePointAt(0) || 0)));
    },
    str_from_codepoints(h) {
      const arr = getHandle(h, []);
      let out = '';
      for (const cp of arr) out += String.fromCodePoint(Number(cp));
      return allocString(out);
    },
    str_is_ws(p, l) { const s = getStrEntry(p, l).str; return s.length > 0 && /^[ \\t\\r\\n]+$/.test(s) ? 1 : 0; },
    str_is_digit(p, l) { const s = getStrEntry(p, l).str; return s.length > 0 && /^[0-9]+$/.test(s) ? 1 : 0; },
    str_digit_val(p, l) {
      if ((l >>> 0) !== 1) return 9n;
      const b = u8()[p >>> 0];
      return b >= 48 && b <= 57 ? BigInt(b - 48) : 9n;
    },
    str_is_ascii_letter(p, l) {
      if ((l >>> 0) !== 1) return 0;
      const b = u8()[p >>> 0];
      return (b >= 65 && b <= 90) || (b >= 97 && b <= 122) ? 1 : 0;
    },
    str_is_name_start(p, l) {
      const n = l >>> 0;
      if (n === 0) return 0;
      const b = u8()[p >>> 0];
      if (n === 1) return (b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b === 95 ? 1 : 0;
      return b >= 0x80 ? 1 : 0;
    },
    str_is_name_cont(p, l) {
      const n = l >>> 0;
      if (n === 0) return 0;
      const memU8 = u8();
      const st = p >>> 0;
      for (let i = 0; i < n; i += 1) {
        const b = memU8[st + i];
        if (b < 0x80 && !((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b === 95)) return 0;
      }
      return 1;
    },
    str_from_cp_ok(cp) {
      const n = BigInt(cp);
      return n >= 0n && n <= 0x10FFFFn && !(n >= 0xD800n && n <= 0xDFFFn) ? 1 : 0;
    },
    str_from_cp_text(cp) {
      const n = BigInt(cp);
      if (n < 0n || n > 0x10FFFFn || (n >= 0xD800n && n <= 0xDFFFn)) return [0, 0];
      return allocString(String.fromCodePoint(Number(n)));
    },
    str_to_int_ok(ptr, len) {
      const s = getStrEntry(ptr, len).str;
      if (!/^[+-]?[0-9]+$/.test(s)) return 0;
      try { const v = BigInt(s); return v >= -9223372036854775808n && v <= 9223372036854775807n ? 1 : 0; } catch { return 0; }
    },
    str_to_int_val(ptr, len) {
      const s = getStrEntry(ptr, len).str;
      if (!/^[+-]?[0-9]+$/.test(s)) return 0n;
      try { return BigInt(s); } catch { return 0n; }
    },
    list_i64_new: li64.newFn, list_i64_push: li64.pushFn, list_i64_push_front: li64.pushFrontFn,
    list_i64_pop: li64.popFn, list_i64_pop_front: li64.popFrontFn, list_i64_len: li64.lenFn,
    list_i64_get: li64.getFn, list_i64_set: li64.setFn, list_i64_clone: li64.cloneFn,
    list_i64_clear: li64.clearFn, list_i64_contains: li64.containsFn, list_i64_index_of: li64.indexOfFn,
    list_i64_slice: li64.sliceFn,
    list_i64_sort(h) {
      const a = [...getHandle(h, [])];
      a.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
      return allocHandle(a);
    },
    list_i64_to_text(h) { return allocString('[' + getHandle(h, []).map((v) => String(v)).join(', ') + ']'); },
    list_i32_new: li32.newFn, list_i32_push: li32.pushFn, list_i32_push_front: li32.pushFrontFn,
    list_i32_pop: li32.popFn, list_i32_pop_front: li32.popFrontFn, list_i32_len: li32.lenFn,
    list_i32_get: li32.getFn, list_i32_set: li32.setFn, list_i32_clone: li32.cloneFn,
    list_i32_clear: li32.clearFn, list_i32_contains: li32.containsFn, list_i32_index_of: li32.indexOfFn,
    list_i32_slice: li32.sliceFn,
    list_bool_new: lbool.newFn, list_bool_push: lbool.pushFn, list_bool_push_front: lbool.pushFrontFn,
    list_bool_pop: lbool.popFn, list_bool_pop_front: lbool.popFrontFn, list_bool_len: lbool.lenFn,
    list_bool_get: lbool.getFn, list_bool_set: lbool.setFn, list_bool_clone: lbool.cloneFn,
    list_bool_clear: lbool.clearFn, list_bool_contains: lbool.containsFn, list_bool_index_of: lbool.indexOfFn,
    list_bool_slice: lbool.sliceFn,
    list_f64_new: lf64.newFn, list_f64_push: lf64.pushFn, list_f64_push_front: lf64.pushFrontFn,
    list_f64_pop: lf64.popFn, list_f64_pop_front: lf64.popFrontFn, list_f64_len: lf64.lenFn,
    list_f64_get: lf64.getFn, list_f64_set: lf64.setFn, list_f64_clone: lf64.cloneFn,
    list_f64_clear: lf64.clearFn, list_f64_contains: lf64.containsFn, list_f64_index_of: lf64.indexOfFn,
    list_f64_slice: lf64.sliceFn,
    list_str_new() { return allocHandle([]); },
    list_str_push(h, p, l) { getHandle(h, []).push(mkRef(p, l)); },
    list_str_push_front(h, p, l) { getHandle(h, []).unshift(mkRef(p, l)); },
    list_str_pop(h) { const a = getHandle(h, []); return a.length ? retRef(a.pop()) : [0, 0]; },
    list_str_pop_front(h) { const a = getHandle(h, []); return a.length ? retRef(a.shift()) : [0, 0]; },
    list_str_len(h) { return BigInt(getHandle(h, []).length); },
    list_str_get(h, idx) { const a = getHandle(h, []); const i = Number(idx); return i >= 0 && i < a.length ? retRef(a[i]) : [0, 0]; },
    list_str_set(h, idx, p, l) { const a = getHandle(h, []); const i = Number(idx); if (i >= 0 && i < a.length) a[i] = mkRef(p, l); },
    list_str_clone(h) { return allocHandle([...getHandle(h, [])]); },
    list_str_clear(h) { getHandle(h, []).length = 0; },
    list_str_contains(h, p, l) {
      const target = readStr(p, l);
      const a = getHandle(h, []);
      for (let i = 0; i < a.length; i += 1) { if (refStr(a[i]) === target) return 1; }
      return 0;
    },
    list_str_index_of(h, p, l) {
      const target = readStr(p, l);
      const a = getHandle(h, []);
      for (let i = 0; i < a.length; i += 1) { if (refStr(a[i]) === target) return BigInt(i); }
      return -1n;
    },
    list_str_join(h, p, l) {
      const a = getHandle(h, []);
      if (a.length === 0) return [0, 0];
      const sep = readStr(p, l);
      const parts = new Array(a.length);
      for (let i = 0; i < a.length; i += 1) parts[i] = refStr(a[i]);
      return allocString(parts.join(sep));
    },
    list_str_slice(h, s, e) {
      const a = getHandle(h, []);
      const st = Math.max(0, Number(s)), en = Math.min(a.length, Number(e));
      return allocHandle(st < en ? a.slice(st, en) : []);
    },
    list_str_sort(h) {
      const a = [...getHandle(h, [])];
      a.sort((x, y) => { const sx = refStr(x), sy = refStr(y); return sx < sy ? -1 : sx > sy ? 1 : 0; });
      return allocHandle(a);
    },
    map_si_new() { return allocHandle(new Map()); },
    map_si_set(h, p, l, v) { getHandle(h, new Map()).set(readStr(p, l), BigInt(v)); },
    map_si_get(h, p, l) { const m = getHandle(h, null); const k = readStr(p, l); return m && m.has(k) ? m.get(k) : 0n; },
    map_si_get_or(h, p, l, d) { const m = getHandle(h, null); const k = readStr(p, l); return m && m.has(k) ? m.get(k) : BigInt(d); },
    map_si_has(h, p, l) { const m = getHandle(h, null); return m && m.has(readStr(p, l)) ? 1 : 0; },
    map_si_remove(h, p, l) { const m = getHandle(h, null); return m && m.delete(readStr(p, l)) ? 1 : 0; },
    map_si_size(h) { const m = getHandle(h, null); return BigInt(m ? m.size : 0); },
    map_si_keys(h) { const m = getHandle(h, null); return allocHandle(m ? Array.from(m.keys(), mkStrRef) : []); },
    map_si_clear(h) { const m = getHandle(h, null); if (m) m.clear(); },
    map_ss_new() { return allocHandle(new Map()); },
    map_ss_set(h, kp, kl, vp, vl) { getHandle(h, new Map()).set(readStr(kp, kl), mkRef(vp, vl)); },
    map_ss_get(h, kp, kl) { const m = getHandle(h, null); const k = readStr(kp, kl); return m && m.has(k) ? retRef(m.get(k)) : [0, 0]; },
    map_ss_get_or(h, kp, kl, dp, dl) { const m = getHandle(h, null); const k = readStr(kp, kl); return m && m.has(k) ? retRef(m.get(k)) : [dp >>> 0, dl | 0]; },
    map_ss_has(h, kp, kl) { const m = getHandle(h, null); return m && m.has(readStr(kp, kl)) ? 1 : 0; },
    map_ss_remove(h, kp, kl) { const m = getHandle(h, null); return m && m.delete(readStr(kp, kl)) ? 1 : 0; },
    map_ss_size(h) { const m = getHandle(h, null); return BigInt(m ? m.size : 0); },
    map_ss_keys(h) { const m = getHandle(h, null); return allocHandle(m ? Array.from(m.keys(), mkStrRef) : []); },
    map_ss_clear(h) { const m = getHandle(h, null); if (m) m.clear(); },
    map_ii_new() { return allocHandle(new Map()); },
    map_ii_set(h, k, v) { getHandle(h, new Map()).set(BigInt(k), BigInt(v)); },
    map_ii_get(h, k) { const m = getHandle(h, null); const bk = BigInt(k); return m && m.has(bk) ? m.get(bk) : 0n; },
    map_ii_get_or(h, k, d) { const m = getHandle(h, null); const bk = BigInt(k); return m && m.has(bk) ? m.get(bk) : BigInt(d); },
    map_ii_has(h, k) { const m = getHandle(h, null); return m && m.has(BigInt(k)) ? 1 : 0; },
    map_ii_remove(h, k) { const m = getHandle(h, null); return m && m.delete(BigInt(k)) ? 1 : 0; },
    map_ii_size(h) { const m = getHandle(h, null); return BigInt(m ? m.size : 0); },
    map_ii_keys(h) { const m = getHandle(h, null); return allocHandle(m ? Array.from(m.keys()) : []); },
    map_ii_clear(h) { const m = getHandle(h, null); if (m) m.clear(); },
    set_i64_new() { return allocHandle(new Set()); },
    set_i64_add(h, v) { getHandle(h, new Set()).add(BigInt(v)); },
    set_i64_has(h, v) { const s = getHandle(h, null); return s && s.has(BigInt(v)) ? 1 : 0; },
    set_i64_remove(h, v) { const s = getHandle(h, null); return s && s.delete(BigInt(v)) ? 1 : 0; },
    set_i64_size(h) { const s = getHandle(h, null); return BigInt(s ? s.size : 0); },
    set_i64_clear(h) { const s = getHandle(h, null); if (s) s.clear(); },
    set_str_new() { return allocHandle(new Set()); },
    set_str_add(h, p, l) { getHandle(h, new Set()).add(readStr(p, l)); },
    set_str_has(h, p, l) { const s = getHandle(h, null); return s && s.has(readStr(p, l)) ? 1 : 0; },
    set_str_remove(h, p, l) { const s = getHandle(h, null); return s && s.delete(readStr(p, l)) ? 1 : 0; },
    set_str_size(h) { const s = getHandle(h, null); return BigInt(s ? s.size : 0); },
    io_flush_stream() { return 1; },
    io_write_stream(h, p, l) {
      const raw = new Uint8Array(u8().subarray(p >>> 0, (p >>> 0) + (l >>> 0)));
      if (Number(h) === 2) writeErrLine(td.decode(raw));
      else writeOutBytes(raw);
      return 1;
    },
    io_reader_ok() { return 1; },
    io_reader_at_eof() { return stdinOff >= stdinStr.length ? 1 : 0; },
    io_reader_read(h, maxBytes) {
      const n = Math.max(0, Number(maxBytes));
      const sliceStr = stdinStr.slice(stdinOff, stdinOff + n);
      stdinOff += sliceStr.length;
      const bytes = te.encode(sliceStr);
      const out = new Array(bytes.length);
      for (let i = 0; i < bytes.length; i += 1) out[i] = bytes[i];
      return allocHandle(out);
    },
    io_reader_read_line_ok() {
      if (stdinOff >= stdinStr.length) { lastStrTxt = ''; return 0; }
      lastStrTxt = nextLine();
      return 1;
    },
    io_reader_last_line() { return allocString(lastStrTxt); },
    io_reader_last_err() { return allocString(''); },
    set_str_keys(h) { const s = getHandle(h, null); return allocHandle(s ? Array.from(s.values(), mkStrRef) : []); },
    set_i64_keys(h) { const s = getHandle(h, null); return allocHandle(s ? Array.from(s.values()) : []); },
    str_last_text() { return allocString(lastStrTxt); },
    str_last_err() { return allocString(lastStrErr); },
    str_repeat(p, l, n) { const c = Number(n); return allocString(c > 0 ? getStrEntry(p, l).str.repeat(c) : ''); },
    str_pad_left_with(p, l, width, fp, fl) {
      const s = getStrEntry(p, l).str;
      const w = Number(width);
      const cur = [...s].length;
      if (cur >= w) return allocString(s);
      const fill = getStrEntry(fp, fl).str || ' ';
      const fillCps = [...fill];
      let pref = '';
      for (let i = 0; i < w - cur; i += 1) pref += fillCps[i % fillCps.length];
      return allocString(pref + s);
    },
    str_trim_start(p, l) { return allocString(getStrEntry(p, l).str.trimStart()); },
    str_trim_end(p, l) { return allocString(getStrEntry(p, l).str.trimEnd()); },
    str_skip_spaces(p, l, start) {
      const s = getStrEntry(p, l).str;
      const cps = [...s];
      let i = Math.max(0, Number(start));
      while (i < cps.length && (cps[i] === ' ' || cps[i] === '\\t' || cps[i] === '\\r' || cps[i] === '\\n')) i += 1;
      return BigInt(i);
    },
    str_earliest_index(a, b) {
      const ba = BigInt(a), bb = BigInt(b);
      if (ba < 0n) return bb;
      if (bb < 0n) return ba;
      return ba < bb ? ba : bb;
    },
    str_code_point_at(p, l, idx) {
      const s = getStrEntry(p, l).str;
      const arr = Array.from(s);
      const i = Number(idx);
      return i >= 0 && i < arr.length ? BigInt(arr[i].codePointAt(0)) : -1n;
    },
    str_from_utf8_lossy(lh) {
      const a = li64.getRaw(lh);
      const b = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i += 1) b[i] = Number(a[i]) & 0xff;
      return allocString(new TextDecoder('utf-8', { fatal: false }).decode(b));
    },
    str_from_utf8_ok(lh) {
      const a = li64.getRaw(lh);
      const b = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i += 1) b[i] = Number(a[i]) & 0xff;
      try {
        lastStrTxt = new TextDecoder('utf-8', { fatal: true }).decode(b);
        lastStrErr = '';
        return 1;
      } catch {
        lastStrTxt = '';
        lastStrErr = 'invalid utf-8';
        return 0;
      }
    },
    str_from_utf16_ok(lh) {
      const a = li64.getRaw(lh);
      let out = '';
      for (let i = 0; i < a.length; i += 1) {
        const u = Number(a[i]);
        if (u < 0 || u > 0xffff) { lastStrTxt = ''; lastStrErr = 'invalid utf-16'; return 0; }
        if (u >= 0xd800 && u <= 0xdbff) {
          if (i + 1 >= a.length) { lastStrTxt = ''; lastStrErr = 'invalid utf-16'; return 0; }
          const u2 = Number(a[++i]);
          if (u2 < 0xdc00 || u2 > 0xdfff) { lastStrTxt = ''; lastStrErr = 'invalid utf-16'; return 0; }
          out += String.fromCodePoint(0x10000 + (((u - 0xd800) << 10) | (u2 - 0xdc00)));
        } else if (u >= 0xdc00 && u <= 0xdfff) {
          lastStrTxt = ''; lastStrErr = 'invalid utf-16'; return 0;
        } else {
          out += String.fromCharCode(u);
        }
      }
      lastStrTxt = out;
      lastStrErr = '';
      return 1;
    },
    sha256_bytes(lh) {
      const a = li64.getRaw(lh);
      const b = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i += 1) b[i] = Number(a[i]) & 0xff;
      return allocString(sha256Bytes(b));
    },
    sha256_file_ok(p, l) {
      const pathStr = readStr(p, l);
      const bytes = fsApi && fsApi.fsReadBytes ? fsApi.fsReadBytes(pathStr) : null;
      if (!bytes) { lastFsBytes = null; lastFsErr = 'read failed: ' + pathStr; return 0; }
      lastFsBytes = te.encode(sha256Bytes(bytes));
      lastFsErr = '';
      return 1;
    },
    fs_read_bytes(p, l) {
      const bytes = fsApi && fsApi.fsReadBytes ? fsApi.fsReadBytes(readStr(p, l)) : null;
      if (!bytes) return allocHandle([]);
      const out = new Array(bytes.length);
      for (let i = 0; i < bytes.length; i += 1) out[i] = bytes[i];
      return allocHandle(out);
    },
    fs_make_temp_dir_ok(p, l) {
      const prefix = readStr(p, l).replace(/[^a-zA-Z0-9._-]/g, '_') || 'lite-';
      const dirPath = '/tmp/' + prefix + (tmpDirSeq++);
      if (fsApi && fsApi.fsMkdir) fsApi.fsMkdir(dirPath);
      lastFsBytes = te.encode(dirPath);
      lastFsErr = '';
      return 1;
    },
    fs_real_path_ok(p, l) {
      const rp = normPosix(getCwd ? getCwd() : '/', readStr(p, l));
      lastFsBytes = te.encode(rp);
      lastFsErr = '';
      return 1;
    },
    time_monotonic_ns() {
      const ms = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return BigInt(Math.round(ms * 1000000));
    },
    time_epoch_ns() { return BigInt(Date.now()) * 1000000n; },
    time_sleep_ms() {},
    time_local_date() {
      const d = new Date();
      const y = String(d.getFullYear()).padStart(4, '0');
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return allocString(y + '-' + m + '-' + day);
    },
    proc_env_get_found(p, l) {
      const k = readStr(p, l);
      const val = env && Object.prototype.hasOwnProperty.call(env, k) ? env[k] : undefined;
      if (val === undefined || val === null) { lastEnvVal = ''; return 0; }
      lastEnvVal = String(val);
      return 1;
    },
    proc_env_get_val() { return allocString(lastEnvVal); },
    env_get_ok(p, l) {
      const k = readStr(p, l);
      const val = env && Object.prototype.hasOwnProperty.call(env, k) ? env[k] : undefined;
      if (val === undefined || val === null) { lastEnvVal = ''; return 0; }
      lastEnvVal = String(val);
      return 1;
    },
    env_get_val() { return allocString(lastEnvVal); },
    proc_entry_path() { return allocConstString((getCwd ? getCwd() : '/project') + '/playground.lts'); },
    proc_exec_path() { return allocConstString('/usr/bin/lite'); },
    proc_run_exec() { return -1n; },
    proc_run_bytes_exec() { return -1n; },
    proc_last_stdout() { return [0, 0]; },
    proc_last_stderr() { return [0, 0]; },
    proc_last_err() { return allocConstString('process execution unsupported in wasm runtime'); },
    pool_cpu_count() { return 1n; },
    pool_run_json() { return allocConstString('[]'); },
    vm_arena_create(cap) { const n = Number(cap); return n > 0 ? allocHandle(new Uint8Array(n)) : 0n; },
    vm_arena_write_byte(h, off, val) {
      const buf = getHandle(h, null); const o = Number(off);
      if (!buf || o < 0 || o >= buf.length) return 0;
      buf[o] = Number(val) & 0xff; return 1;
    },
    vm_arena_read_byte(h, off) {
      const buf = getHandle(h, null); const o = Number(off);
      if (!buf || o < 0 || o >= buf.length) return -1n;
      return BigInt(buf[o]);
    },
    vm_arena_write_i32(h, off, val) {
      const buf = getHandle(h, null); const o = Number(off);
      if (!buf || o < 0 || o + 4 > buf.length) return 0;
      new DataView(buf.buffer, buf.byteOffset, buf.byteLength).setInt32(o, Number(val) | 0, true);
      return 1;
    },
    vm_arena_read_i32(h, off) {
      const buf = getHandle(h, null); const o = Number(off);
      if (!buf || o < 0 || o + 4 > buf.length) return 0n;
      return BigInt(new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getInt32(o, true));
    },
    vm_arena_reset(h) { const buf = getHandle(h, null); if (buf) buf.fill(0); },
    vm_arena_destroy() {},
    surf_open(tp, tl, w, h) {
      const sw = Math.max(1, Number(w) | 0);
      const sh = Math.max(1, Number(h) | 0);
      const id = nextSurfH++;
      lastSurfH = id;
      surfaces.set(id, {
        w: sw, h: sh, title: readStr(tp, tl) || 'Lite', pixels: new Uint8Array(sw * sh * 4),
        open: true, clip: null, targetFps: 60,
        px: 0, py: 0, pdown: false, prevPdown: false,
        keysDown: new Set(), prevKeysDown: new Set(), pendingKey: '',
        wheelDelta: 0, dtMs: 16, runRegistered: false,
      });
      return id;
    },
    surf_close(h) {
      const s = getSurf(h);
      if (!s) return;
      if (inStart && s.runRegistered) return;
      s.open = false;
    },
    surf_present() {},
    surf_resize(h, w, h2) {
      const s = getSurf(h);
      if (!s) return;
      const nw = Math.max(1, Number(w) | 0);
      const nh = Math.max(1, Number(h2) | 0);
      s.w = nw; s.h = nh; s.pixels = new Uint8Array(nw * nh * 4); s.clip = null;
    },
    surf_set_target_fps(h, fps) { const s = getSurf(h); if (s && Number(fps) > 0) s.targetFps = Number(fps); },
    surf_set_fullscreen() {},
    surf_clear(h, r, g, b, a) {
      const s = getSurf(h);
      if (!s) return;
      const cr = clampByte(r), cg = clampByte(g), cb = clampByte(b), ca = clampByte(a);
      const px = s.pixels;
      for (let i = 0; i < px.length; i += 4) { px[i] = cr; px[i + 1] = cg; px[i + 2] = cb; px[i + 3] = ca; }
    },
    surf_set_clip(h, x, y, w, ch) {
      const s = getSurf(h);
      if (!s) return;
      const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(s.w, Math.ceil(x + w)), y1 = Math.min(s.h, Math.ceil(y + ch));
      s.clip = [x0, y0, x1, y1];
    },
    surf_clear_clip(h) { const s = getSurf(h); if (s) s.clip = null; },
    surf_fill_rect(h, x, y, w, ch, r, g, b, a) {
      fillRectPx(getSurf(h), x, y, w, ch, clampByte(r), clampByte(g), clampByte(b), clampByte(a));
    },
    surf_stroke_rect(h, x, y, w, ch, lw, r, g, b, a) {
      const s = getSurf(h);
      if (!s) return;
      const t = Math.max(1, Number(lw) || 1);
      const cr = clampByte(r), cg = clampByte(g), cb = clampByte(b), ca = clampByte(a);
      fillRectPx(s, x, y, w, t, cr, cg, cb, ca);
      fillRectPx(s, x, y + ch - t, w, t, cr, cg, cb, ca);
      fillRectPx(s, x, y, t, ch, cr, cg, cb, ca);
      fillRectPx(s, x + w - t, y, t, ch, cr, cg, cb, ca);
    },
    surf_fill_circle(h, cx, cy, rad, r, g, b, a) {
      const s = getSurf(h);
      if (!s || rad <= 0) return;
      const ca = clampByte(a);
      if (ca <= 0) return;
      const cr = clampByte(r), cg = clampByte(g), cb = clampByte(b);
      const rr = rad * rad;
      const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(s.w - 1, Math.ceil(cx + rad));
      const y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(s.h - 1, Math.ceil(cy + rad));
      for (let py = y0; py <= y1; py += 1) {
        const dy = py + 0.5 - cy;
        for (let px = x0; px <= x1; px += 1) {
          const dx = px + 0.5 - cx;
          if (dx * dx + dy * dy <= rr) blendPixel(s, px, py, cr, cg, cb, ca);
        }
      }
    },
    surf_stroke_line(h, x0, y0, x1, y1, lw, r, g, b, a) {
      const s = getSurf(h);
      if (!s) return;
      const ca = clampByte(a);
      if (ca <= 0) return;
      const cr = clampByte(r), cg = clampByte(g), cb = clampByte(b);
      const rad = Math.max(0.5, (Number(lw) || 1) * 0.5);
      const rr = rad * rad;
      const minX = Math.max(0, Math.floor(Math.min(x0, x1) - rad - 1));
      const maxX = Math.min(s.w - 1, Math.ceil(Math.max(x0, x1) + rad + 1));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1) - rad - 1));
      const maxY = Math.min(s.h - 1, Math.ceil(Math.max(y0, y1) + rad + 1));
      const abx = x1 - x0, aby = y1 - y0, abLen2 = abx * abx + aby * aby;
      for (let py = minY; py <= maxY; py += 1) {
        for (let px = minX; px <= maxX; px += 1) {
          const cx = px + 0.5, cy = py + 0.5;
          let t = abLen2 > 0 ? ((cx - x0) * abx + (cy - y0) * aby) / abLen2 : 0;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          const dx = cx - (x0 + t * abx), dy = cy - (y0 + t * aby);
          if (dx * dx + dy * dy <= rr) blendPixel(s, px, py, cr, cg, cb, ca);
        }
      }
    },
    surf_draw_text(h, tp, tl, x, y, sz, r, g, b, a) {
      drawGlyphs(getSurf(h), readStr(tp, tl), x, y, sz, clampByte(r), clampByte(g), clampByte(b), clampByte(a));
    },
    surf_fill_triangle(h, x0, y0, x1, y1, x2, y2, r, g, b, a) {
      const s = getSurf(h);
      if (!s) return;
      const ca = clampByte(a);
      if (ca <= 0) return;
      const cr = clampByte(r), cg = clampByte(g), cb = clampByte(b);
      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
      const maxX = Math.min(s.w - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      const maxY = Math.min(s.h - 1, Math.ceil(Math.max(y0, y1, y2)));
      const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
      if (area === 0) return;
      const sgn = area > 0 ? 1 : -1;
      for (let py = minY; py <= maxY; py += 1) {
        const cy = py + 0.5;
        for (let px = minX; px <= maxX; px += 1) {
          const cx = px + 0.5;
          const e0 = ((x1 - x0) * (cy - y0) - (y1 - y0) * (cx - x0)) * sgn;
          const e1 = ((x2 - x1) * (cy - y1) - (y2 - y1) * (cx - x1)) * sgn;
          const e2 = ((x0 - x2) * (cy - y2) - (y0 - y2) * (cx - x2)) * sgn;
          if (e0 >= 0 && e1 >= 0 && e2 >= 0) blendPixel(s, px, py, cr, cg, cb, ca);
        }
      }
    },
    surf_play_tone(h, freq, durMs, vol) {
      const f = Number(freq), d = Number(durMs), v = Number(vol);
      if (f >= 20 && f <= 20000 && d > 0 && d <= 3000 && v > 0 && v <= 100) {
        surfTones.push(f, d, v);
      }
    },
    surf_poll_open(h) { const s = getSurf(h); return s && s.open ? 1 : 0; },
    surf_poll_width(h) { const s = getSurf(h); return BigInt(s ? s.w : 0); },
    surf_poll_height(h) { const s = getSurf(h); return BigInt(s ? s.h : 0); },
    surf_poll_px(h) { const s = getSurf(h); return s ? s.px : 0; },
    surf_poll_py(h) { const s = getSurf(h); return s ? s.py : 0; },
    surf_poll_pdown(h) { const s = getSurf(h); return s && s.pdown ? 1 : 0; },
    surf_poll_key(h) { const s = getSurf(h); return allocString(s ? s.pendingKey : ''); },
    surf_poll_dt(h) { const s = getSurf(h); return BigInt(s ? s.dtMs : 16); },
    surf_run_register(...args) {
      const s = args.length > 0 ? getSurf(args[0]) : null;
      if (s) s.runRegistered = true;
      registeredRunArgs = args;
      return interactiveSurface ? 1 : 0;
    },
    surf_is_key_down(h, p, l) { const s = getSurf(h); return s && s.keysDown.has(readStr(p, l)) ? 1 : 0; },
    surf_is_key_pressed(h, p, l) { const s = getSurf(h); const k = readStr(p, l); return s && s.keysDown.has(k) && !s.prevKeysDown.has(k) ? 1 : 0; },
    surf_is_key_released(h, p, l) { const s = getSurf(h); const k = readStr(p, l); return s && !s.keysDown.has(k) && s.prevKeysDown.has(k) ? 1 : 0; },
    surf_is_ptr_pressed(h) { const s = getSurf(h); return s && s.pdown && !s.prevPdown ? 1 : 0; },
    surf_is_ptr_released(h) { const s = getSurf(h); return s && !s.pdown && s.prevPdown ? 1 : 0; },
    surf_wheel_delta(h) { const s = getSurf(h); return s ? s.wheelDelta : 0; },
    tex_create(w, h) {
      const tw = Math.max(1, Number(w) | 0), th = Math.max(1, Number(h) | 0);
      const id = nextTexH++;
      textures.set(id, { w: tw, h: th, pixels: new Uint8Array(tw * th * 4) });
      return id;
    },
    tex_set_pixel(th, x, y, r, g, b, a) {
      const t = textures.get(BigInt(th));
      const ix = Number(x) | 0, iy = Number(y) | 0;
      if (!t || ix < 0 || iy < 0 || ix >= t.w || iy >= t.h) return;
      const off = (iy * t.w + ix) * 4;
      t.pixels[off] = clampByte(r); t.pixels[off + 1] = clampByte(g);
      t.pixels[off + 2] = clampByte(b); t.pixels[off + 3] = clampByte(a);
    },
    tex_destroy(th) { textures.delete(BigInt(th)); },
    surf_blit(sh, th, dx, dy) {
      const s = getSurf(sh), t = textures.get(BigInt(th));
      if (!s || !t) return;
      const ox = Math.floor(dx), oy = Math.floor(dy);
      for (let y = 0; y < t.h; y += 1) {
        for (let x = 0; x < t.w; x += 1) {
          const i = (y * t.w + x) * 4;
          blendPixel(s, ox + x, oy + y, t.pixels[i], t.pixels[i + 1], t.pixels[i + 2], t.pixels[i + 3]);
        }
      }
    },
    surf_blit_scaled(sh, th, dx, dy, dw, dh) {
      const s = getSurf(sh), t = textures.get(BigInt(th));
      if (!s || !t || dw <= 0 || dh <= 0) return;
      const x0 = Math.max(0, Math.floor(dx)), y0 = Math.max(0, Math.floor(dy));
      const x1 = Math.min(s.w, Math.ceil(dx + dw)), y1 = Math.min(s.h, Math.ceil(dy + dh));
      for (let py = y0; py < y1; py += 1) {
        const sy = Math.min(t.h - 1, Math.max(0, Math.floor(((py - dy) / dh) * t.h)));
        for (let px = x0; px < x1; px += 1) {
          const sx = Math.min(t.w - 1, Math.max(0, Math.floor(((px - dx) / dw) * t.w)));
          const i = (sy * t.w + sx) * 4;
          blendPixel(s, px, py, t.pixels[i], t.pixels[i + 1], t.pixels[i + 2], t.pixels[i + 3]);
        }
      }
    },
    surf_capture() { return 0; },
    surf_noop() {},
    surf_bool_false() { return 0; },
    surf_f64_zero() { return 0; },
    surf_scratch_mark() { return 0n; },
    surf_scratch_rewind() {},
  };
}

export async function createDirectWasmSession(bytes, opts = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!WebAssembly.validate(u8)) {
    return { ok: false, exitCode: 1, error: 'WebAssembly validation failed', value: undefined, stdout: '', stderr: '', files: [], play: null, staticFrame: null, tones: [], exports: null, memory: null };
  }
  const userImports = opts.imports || {};
  const cwd = opts.cwd || '/project';
  const fsApi = opts.fsApi || createMemVfs(cwd, opts.vfs || null);
  let memory = null;
  let allocFn = null;
  const stdoutChunks = [];
  const stderrChunks = [];
  const hostState = {};
  const defaultLiteHost = createLiteHost({
    getMem: () => memory,
    getAlloc: () => allocFn,
    stdin: typeof opts.stdin === 'string' ? opts.stdin : '',
    writeOutStr: (s) => stdoutChunks.push(s),
    writeOutBytes: (b) => stdoutChunks.push(td.decode(b)),
    writeErrLine: (s) => stderrChunks.push(s + '\\n'),
    getArgs: () => Array.isArray(opts.args) ? opts.args : [],
    getCwd: () => cwd,
    fsApi,
    onExit: (code) => { throw new WasmExitSignal(code); },
    env: opts.env || null,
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
  allocFn = exports.__lite_alloc || null;
  const entry = opts.entry !== undefined ? opts.entry : '_start';
  let value = undefined;
  let exitCode = 0;
  let ok = true;
  let error = '';
  if (entry && typeof exports[entry] === 'function') {
    hostState.setInStart(true);
    try {
      const raw = entry === '_start' ? exports[entry]() : exports[entry](...(opts.args || []));
      if (opts.decodeString && Array.isArray(raw) && raw.length >= 2) {
        value = decodeWasmString(memory, raw[0], raw[1]);
      } else {
        value = raw;
      }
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
  const runArgs = hostState.getRegisteredRunArgs();
  const lastSurf = hostState.getLastSurface();
  const hasPlayCanvas = typeof exports.__lite_play_canvas_width === 'function';
  const drainPlayAudio = () => (
    typeof exports.__lite_play_audio_drain === 'function'
      ? hostState.readNumList(exports.__lite_play_audio_drain())
      : []
  );
  if (runArgs && lastSurf && typeof exports.__lite_surf_step === 'function') {
    const readSurfFrame = () => ({
      width: lastSurf.w,
      height: lastSurf.h,
      title: lastSurf.title,
      playing: Boolean(lastSurf.open),
      hasUpdate: true,
      rgba: new Uint8Array(lastSurf.pixels),
    });
    const stepSurface = (dtMs) => {
      if (!lastSurf.open) return 1;
      hostState.surfaceBeforeStep(dtMs);
      const keep = Boolean(exports.__lite_surf_step(...runArgs));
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
      drainTones() { return hostState.drainTones().concat(drainPlayAudio()); },
    };
  } else if (lastSurf && lastSurf.w > 0 && lastSurf.h > 0) {
    staticFrame = {
      width: lastSurf.w,
      height: lastSurf.h,
      title: lastSurf.title,
      playing: false,
      rgba: new Uint8Array(lastSurf.pixels),
    };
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
    if (fnInit) {
      try { fnInit(); } catch {}
    }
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
      const pixels = typeof exports.__lite_play_canvas_pixels === 'function'
        ? hostState.readNumList(exports.__lite_play_canvas_pixels())
        : null;
      const ops = typeof exports.__lite_play_canvas_take_ops === 'function'
        ? hostState.readNumList(exports.__lite_play_canvas_take_ops())
        : null;
      return {
        width: w,
        height: h,
        title,
        playing: alive,
        hasUpdate: Boolean(fnUpdate),
        pixels,
        ops,
      };
    };
    const sendPlayKey = (fn, k) => {
      if (!fn || typeof allocFn !== 'function' || !memory) return;
      const b = te.encode(String(k ?? ''));
      const ptr = Number(allocFn(Math.max(1, b.length))) >>> 0;
      if (b.length > 0) new Uint8Array(memory.buffer, ptr, b.length).set(b);
      fn(ptr, b.length);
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
      pointerMove(x, y) {
        if (fnPtrMove) fnPtrMove(BigInt(Math.trunc(Number(x ?? 0))), BigInt(Math.trunc(Number(y ?? 0))));
      },
      pointerDown(x, y, btn) {
        if (fnPtrDown) {
          fnPtrDown(BigInt(Math.trunc(Number(x ?? 0))), BigInt(Math.trunc(Number(y ?? 0))), BigInt(Math.trunc(Number(btn ?? 0))));
        }
      },
      pointerUp(x, y, btn) {
        if (fnPtrUp) {
          fnPtrUp(BigInt(Math.trunc(Number(x ?? 0))), BigInt(Math.trunc(Number(y ?? 0))), BigInt(Math.trunc(Number(btn ?? 0))));
        }
      },
      wheel() {},
      stop() { canvasPlaying = false; },
      drainTones: drainPlayAudio,
    };
  }

  const files = [];
  if (fsApi && fsApi.writtenPaths && fsApi.fileMap) {
    for (const p of fsApi.writtenPaths) {
      const data = fsApi.fileMap.get(p);
      if (!data) continue;
      let isText = true;
      const lim = Math.min(data.length, 4096);
      for (let i = 0; i < lim; i += 1) { if (data[i] === 0) { isText = false; break; } }
      files.push({
        path: p,
        size: data.length,
        isText,
        text: isText ? td.decode(data) : '',
      });
    }
  }

  const initialTones = play
    ? play.drainTones()
    : (typeof exports.__lite_play_audio_drain === 'function'
      ? hostState.readNumList(exports.__lite_play_audio_drain())
      : hostState.drainTones());
  return {
    ok,
    exitCode,
    error,
    value,
    get stdout() { return stdoutChunks.join(''); },
    get stderr() { return stderrChunks.join(''); },
    files,
    play,
    staticFrame,
    tones: initialTones,
    exports,
    memory,
  };
}

export async function runDirectWasm(bytes, opts = {}) {
  return createDirectWasmSession(bytes, opts);
}

class WasmExitSignal {
  constructor(code) {
    this.code = code | 0;
  }
}

function normPosix(cwd, raw) {
  const base = !raw || !String(raw).startsWith('/') ? (cwd || '/') + '/' + (raw || '') : String(raw);
  const out = [];
  for (const p of base.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return '/' + out.join('/');
}

export async function runCompilerWasm(wasmBytes, vfsMap, argv = ['compiler.wasm'], opts = {}) {
  const cwd = normPosix('/', opts.cwd || '/project');
  const fileMap = new Map();
  const dirSet = new Set(['/', cwd]);
  const addParents = (p) => {
    let cur = p;
    while (cur.length > 1) {
      const idx = cur.lastIndexOf('/');
      cur = idx <= 0 ? '/' : cur.slice(0, idx);
      dirSet.add(cur);
    }
  };
  const entries = vfsMap instanceof Map ? Array.from(vfsMap.entries()) : Object.entries(vfsMap || {});
  for (const [k, v] of entries) {
    const np = normPosix(cwd, k);
    const b = typeof v === 'string' ? te.encode(v) : (v instanceof Uint8Array ? new Uint8Array(v) : new Uint8Array(0));
    fileMap.set(np, b);
    addParents(np);
  }

  const fds = new Map();
  let nextFd = 3;
  const stdinBytes = typeof opts.stdin === 'string' ? te.encode(opts.stdin) : new Uint8Array(opts.stdin || 0);
  let stdinPos = 0;

  let mem = null;
  let allocFn = null;
  const u8 = () => new Uint8Array(mem.buffer);
  const dv = () => new DataView(mem.buffer);
  const readStr = (ptr, len) => td.decode(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)));
  const writeBuf = (outPtr, outCap, srcBytes) => {
    const cap = outCap >>> 0;
    if (srcBytes.length <= cap) u8().set(srcBytes, outPtr >>> 0);
    return srcBytes.length | 0;
  };

  const outChunks = [];
  const errChunks = [];
  let panicMsg = '';
  const encodedArgs = (Array.isArray(argv) ? argv : ['compiler.wasm']).map((a) => te.encode(String(a) + '\\0'));
  let totalArgBytes = 0;
  for (const b of encodedArgs) totalArgBytes += b.length;

  const fsKind = (rawPath) => {
    const np = normPosix(cwd, rawPath);
    if (fileMap.has(np)) return 1;
    if (dirSet.has(np)) return 2;
    const pref = np === '/' ? '/' : np + '/';
    for (const k of fileMap.keys()) { if (k.startsWith(pref)) return 2; }
    return 0;
  };
  const fsListDirArr = (rawPath) => {
    const np = normPosix(cwd, rawPath);
    const pref = np === '/' ? '/' : np + '/';
    const items = new Set();
    let found = dirSet.has(np);
    for (const k of fileMap.keys()) {
      if (k.startsWith(pref)) {
        found = true;
        const rest = k.slice(pref.length);
        if (!rest) continue;
        const sl = rest.indexOf('/');
        items.add(sl < 0 ? rest : rest.slice(0, sl));
      }
    }
    for (const d of dirSet) {
      if (d.startsWith(pref)) {
        found = true;
        const rest = d.slice(pref.length);
        if (!rest) continue;
        const sl = rest.indexOf('/');
        items.add(sl < 0 ? rest : rest.slice(0, sl));
      }
    }
    return found ? Array.from(items).sort() : [];
  };
  const fsApi = {
    fsKind,
    fsReadBytes(rawPath) {
      const np = normPosix(cwd, rawPath);
      return fileMap.get(np) || null;
    },
    fsWriteBytes(rawPath, bytes) {
      const np = normPosix(cwd, rawPath);
      addParents(np);
      fileMap.set(np, bytes instanceof Uint8Array ? new Uint8Array(bytes) : new Uint8Array(bytes || 0));
      return { ok: true, err: '' };
    },
    fsCopy(src, dst) {
      const ns = normPosix(cwd, src);
      const nd = normPosix(cwd, dst);
      const data = fileMap.get(ns);
      if (!data) return { ok: false, err: 'ENOENT: ' + src };
      addParents(nd);
      fileMap.set(nd, new Uint8Array(data));
      return { ok: true, err: '' };
    },
    fsMkdir(rawPath) {
      const np = normPosix(cwd, rawPath);
      dirSet.add(np); addParents(np);
      return 0;
    },
    fsRemove(rawPath) {
      const np = normPosix(cwd, rawPath);
      fileMap.delete(np); dirSet.delete(np);
      const pref = np === '/' ? '/' : np + '/';
      for (const k of Array.from(fileMap.keys())) { if (k.startsWith(pref)) fileMap.delete(k); }
      for (const d of Array.from(dirSet)) { if (d.startsWith(pref)) dirSet.delete(d); }
      return 0;
    },
    fsListDirArr,
  };

  const liteHost = createLiteHost({
    getMem: () => mem,
    getAlloc: () => allocFn,
    stdin: typeof opts.stdin === 'string' ? opts.stdin : td.decode(stdinBytes),
    writeOutStr: (s) => outChunks.push(te.encode(s)),
    writeOutBytes: (b) => outChunks.push(new Uint8Array(b)),
    writeErrLine: (s) => errChunks.push(te.encode(s + '\\n')),
    getArgs: () => (Array.isArray(argv) ? argv.slice(1).map(String) : []),
    getCwd: () => cwd,
    fsApi,
    onExit: (code) => { throw new WasmExitSignal(code); },
  });

  const wasmTarget = wasmBytes instanceof WebAssembly.Module || wasmBytes instanceof Uint8Array ? wasmBytes : new Uint8Array(wasmBytes);
  const instResult = await WebAssembly.instantiate(wasmTarget, {
    lite_host: liteHost,
    env: {
      lt_wasm_write(fd, ptr, len) {
        const copy = new Uint8Array(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)));
        if (fd === 2) errChunks.push(copy);
        else outChunks.push(copy);
        return len | 0;
      },
      lt_wasm_read(fd, ptr, cap) {
        if (fd !== 0 || stdinPos >= stdinBytes.length) return 0;
        const take = Math.min(cap >>> 0, stdinBytes.length - stdinPos);
        u8().set(stdinBytes.subarray(stdinPos, stdinPos + take), ptr >>> 0);
        stdinPos += take;
        return take | 0;
      },
      lt_wasm_exit(code) { throw new WasmExitSignal(code | 0); },
      lt_wasm_panic(ptr, len) { panicMsg = readStr(ptr, len); errChunks.push(te.encode(panicMsg)); },
      lt_wasm_clock_ns() { return BigInt(Math.round(performance.now() * 1000000)); },
      lt_wasm_args_sizes_get(argcPtr, bufSzPtr) {
        const v = dv();
        v.setUint32(argcPtr >>> 0, encodedArgs.length >>> 0, true);
        v.setUint32(bufSzPtr >>> 0, totalArgBytes >>> 0, true);
        return 0;
      },
      lt_wasm_args_get(argvPtr, bufPtr) {
        const v = dv();
        const m = u8();
        let off = 0;
        for (let i = 0; i < encodedArgs.length; i += 1) {
          const b = encodedArgs[i];
          const addr = (bufPtr >>> 0) + off;
          v.setUint32((argvPtr >>> 0) + i * 4, addr >>> 0, true);
          m.set(b, addr);
          off += b.length;
        }
        return 0;
      },
      lt_wasm_fs_open(pPtr, pLen, mode) {
        const np = normPosix(cwd, readStr(pPtr, pLen));
        if ((mode | 0) === 0) {
          const data = fileMap.get(np);
          if (!data) return -1;
          const fd = nextFd++;
          fds.set(fd, { path: np, mode: 0, buf: data, pos: 0 });
          return fd;
        }
        addParents(np);
        const existing = (mode | 0) === 2 ? fileMap.get(np) : undefined;
        const fd = nextFd++;
        fds.set(fd, { path: np, mode: mode | 0, chunks: existing ? [existing] : [] });
        return fd;
      },
      lt_wasm_fs_read(fd, bufPtr, cap) {
        if ((fd | 0) === 0) {
          if (stdinPos >= stdinBytes.length) return 0;
          const take = Math.min(cap >>> 0, stdinBytes.length - stdinPos);
          u8().set(stdinBytes.subarray(stdinPos, stdinPos + take), bufPtr >>> 0);
          stdinPos += take;
          return take | 0;
        }
        const st = fds.get(fd | 0);
        if (!st || st.mode !== 0) return -1;
        const take = Math.min(cap >>> 0, st.buf.length - st.pos);
        if (take <= 0) return 0;
        u8().set(st.buf.subarray(st.pos, st.pos + take), bufPtr >>> 0);
        st.pos += take;
        return take | 0;
      },
      lt_wasm_fs_write(fd, bufPtr, len) {
        const st = fds.get(fd | 0);
        if (!st || st.mode === 0) return -1;
        const copy = new Uint8Array(u8().subarray(bufPtr >>> 0, (bufPtr >>> 0) + (len >>> 0)));
        st.chunks.push(copy);
        return copy.length | 0;
      },
      lt_wasm_fs_close(fd) {
        const st = fds.get(fd | 0);
        if (!st) return -1;
        if (st.mode !== 0) {
          let tot = 0; for (const c of st.chunks) tot += c.length;
          const joined = new Uint8Array(tot); let o = 0;
          for (const c of st.chunks) { joined.set(c, o); o += c.length; }
          fileMap.set(st.path, joined);
        }
        fds.delete(fd | 0);
        return 0;
      },
      lt_wasm_fs_kind(pPtr, pLen) { return fsKind(readStr(pPtr, pLen)); },
      lt_wasm_fs_list_dir(pPtr, pLen, outPtr, outCap) {
        const np = normPosix(cwd, readStr(pPtr, pLen));
        const kind = fsKind(np);
        if (kind !== 2) return -1;
        return writeBuf(outPtr, outCap, te.encode(fsListDirArr(np).join('\\n')));
      },
      lt_wasm_fs_realpath(pPtr, pLen, outPtr, outCap) {
        return writeBuf(outPtr, outCap, te.encode(normPosix(cwd, readStr(pPtr, pLen))));
      },
      lt_wasm_fs_mkdir(pPtr, pLen) { return fsApi.fsMkdir(readStr(pPtr, pLen)); },
      lt_wasm_fs_remove(pPtr, pLen) { return fsApi.fsRemove(readStr(pPtr, pLen)); },
      lt_wasm_proc_cwd(outPtr, outCap) { return writeBuf(outPtr, outCap, te.encode(cwd)); },
      lt_wasm_proc_env(nPtr, nLen, outPtr, outCap) {
        const nm = readStr(nPtr, nLen);
        const val = opts.env ? opts.env[nm] : undefined;
        if (val === undefined || val === null) return -1;
        return writeBuf(outPtr, outCap, te.encode(String(val)));
      },
    },
  });
  const instance = wasmTarget instanceof WebAssembly.Module ? instResult : instResult.instance;
  mem = instance.exports.memory;
  allocFn = instance.exports.__lite_alloc || null;
  let exitCode = 0;
  try {
    if (typeof instance.exports.lt_wasm_main === 'function') {
      exitCode = instance.exports.lt_wasm_main() | 0;
    } else if (typeof instance.exports._start === 'function') {
      const r = instance.exports._start();
      exitCode = typeof r === 'number' ? (r | 0) : 0;
    }
  } catch (e) {
    if (e instanceof WasmExitSignal) exitCode = e.code;
    else { exitCode = 1; if (!panicMsg) errChunks.push(te.encode(String(e))); }
  }
  const concat = (arr) => {
    let n = 0; for (const c of arr) n += c.length;
    const b = new Uint8Array(n); let o = 0;
    for (const c of arr) { b.set(c, o); o += c.length; }
    return td.decode(b);
  };
  return { exitCode, stdout: concat(outChunks), stderr: concat(errChunks), files: fileMap };
}
`;
