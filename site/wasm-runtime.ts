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

  const packSsoOrExt = (str) => {
    const raw = te.encode(String(str ?? ''));
    const n = raw.length;
    if (n === 0) return [0n, 0n];
    if (n <= 14) {
      let w0 = 0n;
      let w1 = BigInt(n) << 56n;
      for (let i = 0; i < n; i += 1) {
        if (i < 8) w0 |= BigInt(raw[i]) << BigInt(i * 8);
        else w1 |= BigInt(raw[i]) << BigInt((i - 8) * 8);
      }
      return [BigInt.asIntN(64, w0), BigInt.asIntN(64, w1)];
    }
    const allocFn = getAlloc();
    if (!getMem() || typeof allocFn !== 'function') return [0n, 0n];
    const ptr = Number(allocFn(n + 1)) >>> 0;
    const mem8 = new Uint8Array(getMem().buffer);
    mem8.set(raw, ptr);
    mem8[ptr + n] = 0;
    const w0 = BigInt.asIntN(64, (BigInt(n >>> 0) << 32n) | BigInt(ptr >>> 0));
    const w1 = BigInt.asIntN(64, (1n << 63n) | 0x7fffffffn);
    return [w0, w1];
  };
  const allocLinearListStr = (arr) => {
    const allocFn = getAlloc();
    if (!getMem() || typeof allocFn !== 'function') return 0;
    const h = Number(allocFn(24)) >>> 0;
    const len = arr ? arr.length : 0;
    const dv0 = new DataView(getMem().buffer);
    dv0.setUint32(h + 0, 0, true);
    dv0.setUint32(h + 4, 0, true);
    dv0.setBigInt64(h + 8, 0n, true);
    dv0.setBigInt64(h + 16, 0n, true);
    if (len === 0) return h;
    const rcPtr = Number(allocFn(8)) >>> 0;
    const data = Number(allocFn(len * 16)) >>> 0;
    const pairs = new Array(len);
    for (let i = 0; i < len; i += 1) pairs[i] = packSsoOrExt(arr[i]);
    const dv = new DataView(getMem().buffer);
    dv.setBigInt64(rcPtr, 1n, true);
    dv.setUint32(h + 0, rcPtr, true);
    dv.setUint32(h + 4, data, true);
    dv.setBigInt64(h + 8, BigInt(len), true);
    dv.setBigInt64(h + 16, BigInt(len), true);
    for (let i = 0; i < len; i += 1) {
      dv.setBigInt64(data + i * 16, pairs[i][0], true);
      dv.setBigInt64(data + i * 16 + 8, pairs[i][1], true);
    }
    return h;
  };
  const allocLinearListI64 = (nums) => {
    const allocFn = getAlloc();
    if (!getMem() || typeof allocFn !== 'function') return 0;
    const h = Number(allocFn(24)) >>> 0;
    const len = nums ? nums.length : 0;
    const dv0 = new DataView(getMem().buffer);
    dv0.setUint32(h + 0, 0, true);
    dv0.setUint32(h + 4, 0, true);
    dv0.setBigInt64(h + 8, 0n, true);
    dv0.setBigInt64(h + 16, 0n, true);
    if (len === 0) return h;
    const rcPtr = Number(allocFn(8)) >>> 0;
    const data = Number(allocFn(len * 8)) >>> 0;
    const dv = new DataView(getMem().buffer);
    dv.setBigInt64(rcPtr, 1n, true);
    dv.setUint32(h + 0, rcPtr, true);
    dv.setUint32(h + 4, data, true);
    dv.setBigInt64(h + 8, BigInt(len), true);
    dv.setBigInt64(h + 16, BigInt(len), true);
    for (let i = 0; i < len; i += 1) dv.setBigInt64(data + i * 8, BigInt(nums[i]), true);
    return h;
  };
  const readLinearListI64 = (h) => {
    const ptr = Number(h) >>> 0;
    const m = getMem();
    if (!ptr || !m || ptr + 24 > m.buffer.byteLength) return [];
    const dv = new DataView(m.buffer);
    const data = dv.getUint32(ptr + 4, true);
    const len = Number(dv.getBigInt64(ptr + 8, true));
    if (!data || len <= 0 || data + len * 8 > m.buffer.byteLength) return [];
    const out = new Array(len);
    for (let i = 0; i < len; i += 1) out[i] = dv.getBigInt64(data + i * 8, true);
    return out;
  };

  const vmArenas = new Map();
  let nextArenaH = 1n;
  const getArena = (h) => vmArenas.get(BigInt(h)) || null;

  let lastFsBytes = null;
  let lastFsErr = '';
  let lastStrTxt = '';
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
    stateOut.readNumList = (h) => readLinearListI64(h).map((v) => Number(v));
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

  let lastDirItems = [];
  const stdinBytes = te.encode(stdinStr);
  let stdinByteOff = 0;
  const sysFds = new Map();
  let nextSysFd = 3;
  const sysDirs = new Map();
  let nextSysDir = 1;
  const writeBytesToDst = (bytes, dstPtr, cap) => {
    const n = bytes.length;
    const c = Math.max(0, Number(cap));
    const ptr = dstPtr >>> 0;
    if (ptr > 0 && c > 0 && n > 0) {
      const take = Math.min(c, n);
      u8().set(bytes.subarray(0, take), ptr);
    }
    return BigInt(n);
  };
  return {
    sys_fd_read(fd, dstPtr, cap) {
      const f = Number(fd), c = Math.max(0, Number(cap));
      if (c <= 0) return 0n;
      if (f === 0) {
        if (stdinByteOff >= stdinBytes.length) return 0n;
        const take = Math.min(c, stdinBytes.length - stdinByteOff);
        if (take > 0 && (dstPtr >>> 0) > 0) u8().set(stdinBytes.subarray(stdinByteOff, stdinByteOff + take), dstPtr >>> 0);
        stdinByteOff += take;
        return BigInt(take);
      }
      const st = sysFds.get(f);
      if (!st) return -6n;
      const take = Math.min(c, Math.max(0, st.buf.length - st.pos));
      if (take > 0 && (dstPtr >>> 0) > 0) u8().set(st.buf.subarray(st.pos, st.pos + take), dstPtr >>> 0);
      st.pos += take;
      return BigInt(take);
    },
    sys_fd_write(fd, srcPtr, len) {
      const f = Number(fd), n = Math.max(0, Number(len));
      if (n <= 0) return 0n;
      const raw = new Uint8Array(u8().subarray(srcPtr >>> 0, (srcPtr >>> 0) + n));
      if (f === 1) { writeOutBytes(raw); return BigInt(n); }
      if (f === 2) { writeErrLine(td.decode(raw)); return BigInt(n); }
      const st = sysFds.get(f);
      if (!st || (st.flags & 2) === 0) return -6n;
      const pos = (st.flags & 16) !== 0 ? st.buf.length : st.pos;
      const end = pos + raw.length;
      if (end > st.buf.length) {
        const nb = new Uint8Array(end);
        nb.set(st.buf, 0);
        st.buf = nb;
      }
      st.buf.set(raw, pos);
      st.pos = end;
      if (fsApi && fsApi.fsWriteBytes) fsApi.fsWriteBytes(st.path, st.buf);
      return BigInt(n);
    },
    sys_fd_flush() { return 0n; },
    sys_fd_seek(fd, off, whence) {
      const st = sysFds.get(Number(fd));
      if (!st) return -6n;
      const w = Number(whence);
      const base = w === 1 ? st.pos : (w === 2 ? st.buf.length : 0);
      const next = base + Number(off);
      if (next < 0) return -6n;
      st.pos = next;
      return BigInt(next);
    },
    sys_fd_close(fd) {
      const f = Number(fd);
      const st = sysFds.get(f);
      if (st && (st.flags & 2) !== 0 && fsApi && fsApi.fsWriteBytes) fsApi.fsWriteBytes(st.path, st.buf);
      sysFds.delete(f);
      return 0n;
    },
    sys_fd_set_nonblock() { return 0n; },
    sys_fs_open(p, l, flags) {
      if (!fsApi) return -14n;
      const pathStr = readStr(p, Number(l));
      const fl = Number(flags);
      const wantWrite = (fl & 2) !== 0;
      const wantCreate = (fl & 4) !== 0;
      const wantTrunc = (fl & 8) !== 0;
      const wantAppend = (fl & 16) !== 0;
      const wantCreateNew = (fl & 32) !== 0;
      const kind = fsApi.fsKind ? fsApi.fsKind(pathStr) : 0;
      if (kind === 2) return -9n;
      const existing = fsApi.fsReadBytes ? fsApi.fsReadBytes(pathStr) : null;
      if (wantCreateNew && existing) return -3n;
      let buf;
      if (!existing) {
        if (!wantCreate && !wantCreateNew) return -1n;
        buf = new Uint8Array(0);
        if (fsApi.fsWriteBytes) fsApi.fsWriteBytes(pathStr, buf);
      } else if (wantTrunc && wantWrite) {
        buf = new Uint8Array(0);
        if (fsApi.fsWriteBytes) fsApi.fsWriteBytes(pathStr, buf);
      } else {
        buf = new Uint8Array(existing);
      }
      const fd = nextSysFd++;
      sysFds.set(fd, { path: pathStr, flags: fl, buf, pos: wantAppend ? buf.length : 0 });
      return BigInt(fd);
    },
    sys_fs_stat(p, l, outSizePtr, outMtimePtr) {
      if (!fsApi || !fsApi.fsKind) return -14n;
      const pathStr = readStr(p, Number(l));
      const k = fsApi.fsKind(pathStr);
      if (k === 0) return -1n;
      const bytes = k === 1 && fsApi.fsReadBytes ? fsApi.fsReadBytes(pathStr) : null;
      const m = getMem();
      if (m) {
        const dv = new DataView(m.buffer);
        if ((outSizePtr >>> 0) > 0) dv.setBigInt64(outSizePtr >>> 0, BigInt(bytes ? bytes.length : 0), true);
        if ((outMtimePtr >>> 0) > 0) dv.setBigInt64(outMtimePtr >>> 0, 0n, true);
      }
      return BigInt(k === 1 ? 1 : (k === 2 ? 2 : 4));
    },
    sys_fs_mkdir(p, l, rec) {
      if (!fsApi || !fsApi.fsMkdir) return -14n;
      const pathStr = readStr(p, Number(l));
      const k = fsApi.fsKind ? fsApi.fsKind(pathStr) : 0;
      if (k === 1) return -3n;
      if (Number(rec) === 0 && k === 2) return -3n;
      return fsApi.fsMkdir(pathStr) === 0 ? 0n : -16n;
    },
    sys_fs_remove(p, l, rec) {
      if (!fsApi || !fsApi.fsRemove) return -14n;
      const pathStr = readStr(p, Number(l));
      const k = fsApi.fsKind ? fsApi.fsKind(pathStr) : 0;
      if (k === 0) return Number(rec) !== 0 ? 0n : -1n;
      if (Number(rec) === 0 && k === 2 && fsApi.fsListDirArr && fsApi.fsListDirArr(pathStr).length > 0) return -11n;
      return fsApi.fsRemove(pathStr) === 0 ? 0n : -16n;
    },
    sys_fs_symlink() { return -14n; },
    sys_fs_realpath(p, l, dstPtr, cap) {
      const rp = normPosix(getCwd ? getCwd() : '/', readStr(p, Number(l)));
      return writeBytesToDst(te.encode(rp), dstPtr, cap);
    },
    sys_fs_mktemp_dir(p, l, dstPtr, cap) {
      const prefix = readStr(p, Number(l)).replace(/[^a-zA-Z0-9._-]/g, '_') || 'lite-';
      const dirPath = '/tmp/' + prefix + (tmpDirSeq++);
      if (fsApi && fsApi.fsMkdir) fsApi.fsMkdir(dirPath);
      return writeBytesToDst(te.encode(dirPath), dstPtr, cap);
    },
    sys_dir_open(p, l) {
      if (!fsApi || !fsApi.fsListDirArr) return -14n;
      const pathStr = readStr(p, Number(l));
      if (fsApi.fsKind && fsApi.fsKind(pathStr) !== 2) return -1n;
      const items = fsApi.fsListDirArr(pathStr);
      const h = nextSysDir++;
      sysDirs.set(h, { items, idx: 0 });
      return BigInt(h);
    },
    sys_dir_next(h, dstPtr, cap) {
      const d = sysDirs.get(Number(h));
      if (!d) return -6n;
      if (d.idx >= d.items.length) return 0n;
      return writeBytesToDst(te.encode(d.items[d.idx++]), dstPtr, cap);
    },
    sys_dir_close(h) { sysDirs.delete(Number(h)); return 0n; },
    sys_net_tcp_connect() { return -14n; },
    sys_net_tcp_listen() { return -14n; },
    sys_net_tcp_accept() { return -14n; },
    sys_net_udp_bind() { return -14n; },
    sys_net_local_port() { return -14n; },
    sys_poll_wait() { return 0n; },
    sys_arg_count() { return BigInt(getArgs ? getArgs().length : 0); },
    sys_arg_at(idx, dstPtr, cap) {
      const a = getArgs ? getArgs() : [];
      const i = Number(idx);
      if (i < 0 || i >= a.length) return -1n;
      return writeBytesToDst(te.encode(String(a[i])), dstPtr, cap);
    },
    sys_exit(code) { if (onExit) onExit(Number(code)); },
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
    io_args() { return allocLinearListStr(getArgs ? getArgs() : []); },
    io_arg_count() { return BigInt(getArgs ? getArgs().length : 0); },
    io_arg_at(idx) {
      const a = getArgs ? getArgs() : [];
      const i = Number(idx);
      return allocString(i >= 0 && i < a.length ? a[i] : '');
    },
    crypto_random_bytes(count) {
      const n = Math.max(0, Number(count));
      const arr = new Array(n);
      for (let i = 0; i < n; i += 1) arr[i] = Math.floor(Math.random() * 256);
      return allocLinearListI64(arr);
    },
    crypto_random_fill(dstPtr, count) {
      const n = Math.max(0, Number(count));
      const memU8 = u8();
      const base = dstPtr >>> 0;
      for (let i = 0; i < n; i += 1) memU8[base + i] = Math.floor(Math.random() * 256) & 0xff;
    },
    io_exit(code) { if (onExit) onExit(Number(code)); },
    proc_cwd() { return allocConstString(getCwd ? getCwd() : '/'); },
    sha256_text(p, l) { return allocString(sha256Bytes(u8().subarray(p >>> 0, (p >>> 0) + (l >>> 0)))); },
    float_to_text(v) { return allocString(v === 0 ? '0' : String(v)); },
    float32_to_text(v) {
      if (v === 0) return allocString('0');
      if (!Number.isFinite(v)) return allocString(String(v));
      const f = Math.fround(v);
      for (let p = 1; p <= 9; p += 1) {
        const d = Number(f.toPrecision(p));
        if (Math.fround(d) === f) return allocString(String(d));
      }
      return allocString(String(f));
    },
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
      const arr = readLinearListI64(listHandle);
      const bytes = new Uint8Array(arr.length);
      for (let i = 0; i < arr.length; i += 1) bytes[i] = Number(arr[i]) & 0xff;
      const res = fsApi && fsApi.fsWriteBytes ? fsApi.fsWriteBytes(pathStr, bytes) : { ok: false, err: 'unsupported' };
      lastFsErr = res.ok ? '' : (res.err || 'write failed');
      return res.ok ? 1 : 0;
    },
    fs_write_bytes_ptr_ok(p, l, srcPtr, count) {
      const pathStr = readStr(p, l);
      const n = Math.max(0, Number(count));
      const bytes = new Uint8Array(u8().subarray(srcPtr >>> 0, (srcPtr >>> 0) + n));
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
      return allocLinearListStr(items);
    },
    fs_list_dir_count(p, l) {
      lastDirItems = fsApi && fsApi.fsListDirArr ? fsApi.fsListDirArr(readStr(p, l)) : [];
      return BigInt(lastDirItems.length);
    },
    fs_list_dir_at(idx) {
      const i = Number(idx);
      return allocString(i >= 0 && i < lastDirItems.length ? lastDirItems[i] : '');
    },
    io_flush_stream() { return 1; },
    io_write_stream(h, p, l) {
      const raw = new Uint8Array(u8().subarray(p >>> 0, (p >>> 0) + (l >>> 0)));
      if (Number(h) === 2) writeErrLine(td.decode(raw));
      else writeOutBytes(raw);
      return 1;
    },
    io_writer_len() { return 0n; },
    io_writer_copy() { return 0n; },
    io_writer_write_ptr(h, srcPtr, count) {
      const n = Math.max(0, Number(count));
      const raw = new Uint8Array(u8().subarray(srcPtr >>> 0, (srcPtr >>> 0) + n));
      if (Number(h) === 2) writeErrLine(td.decode(raw));
      else writeOutBytes(raw);
      return 1;
    },
    io_reader_ok() { return 1; },
    io_reader_at_eof() { return stdinOff >= stdinStr.length ? 1 : 0; },
    io_reader_from_ptr() { return 10n; },
    io_reader_read(h, maxBytes) {
      const n = Math.max(0, Number(maxBytes));
      const sliceStr = stdinStr.slice(stdinOff, stdinOff + n);
      stdinOff += sliceStr.length;
      const bytes = te.encode(sliceStr);
      return allocLinearListI64(bytes);
    },
    io_reader_read_ptr(_h, dstPtr, maxBytes) {
      const n = Math.max(0, Number(maxBytes));
      const sliceStr = stdinStr.slice(stdinOff, stdinOff + n);
      stdinOff += sliceStr.length;
      const bytes = te.encode(sliceStr);
      const take = Math.min(n, bytes.length);
      if (take > 0) u8().set(bytes.subarray(0, take), dstPtr >>> 0);
      return BigInt(take);
    },
    io_reader_read_line_ok() {
      if (stdinOff >= stdinStr.length) { lastStrTxt = ''; return 0; }
      lastStrTxt = nextLine();
      return 1;
    },
    io_reader_last_line() { return allocString(lastStrTxt); },
    io_reader_last_err() { return allocString(''); },
    sha256_bytes(lh) {
      const a = readLinearListI64(lh);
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
      return allocLinearListI64(bytes || []);
    },
    fs_read_bytes_len(p, l) {
      const bytes = fsApi && fsApi.fsReadBytes ? fsApi.fsReadBytes(readStr(p, l)) : null;
      lastFsBytes = bytes || null;
      return BigInt(bytes ? bytes.length : 0);
    },
    fs_last_bytes_copy(dstPtr, maxLen) {
      if (!lastFsBytes || Number(maxLen) <= 0) return 0n;
      const n = Math.min(Number(maxLen), lastFsBytes.length);
      u8().set(lastFsBytes.subarray(0, n), dstPtr >>> 0);
      return BigInt(n);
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
    vm_arena_create(cap) {
      const n = Number(cap);
      if (!(n > 0)) return 0n;
      const id = nextArenaH++;
      vmArenas.set(id, new Uint8Array(n));
      return id;
    },
    vm_arena_write_byte(h, off, val) {
      const buf = getArena(h); const o = Number(off);
      if (!buf || o < 0 || o >= buf.length) return 0;
      buf[o] = Number(val) & 0xff; return 1;
    },
    vm_arena_read_byte(h, off) {
      const buf = getArena(h); const o = Number(off);
      if (!buf || o < 0 || o >= buf.length) return -1n;
      return BigInt(buf[o]);
    },
    vm_arena_write_i32(h, off, val) {
      const buf = getArena(h); const o = Number(off);
      if (!buf || o < 0 || o + 4 > buf.length) return 0;
      new DataView(buf.buffer, buf.byteOffset, buf.byteLength).setInt32(o, Number(val) | 0, true);
      return 1;
    },
    vm_arena_read_i32(h, off) {
      const buf = getArena(h); const o = Number(off);
      if (!buf || o < 0 || o + 4 > buf.length) return 0n;
      return BigInt(new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getInt32(o, true));
    },
    vm_arena_reset(h) { const buf = getArena(h); if (buf) buf.fill(0); },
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

/** Step C4.3: Multiplexed Submit/Park JS/WASM host trampoline (\`Promise.race\` + \`AbortController\`).
    Zero Asyncify, zero main-thread blocking: Lite submits non-blocking fetches/timers via \`hostStartFetch\` /
    \`hostStartTimer\` and parks; JS races all in-flight Promises and resumes Lite with the winning \`reqId\`. */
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
      const p = new Promise((resolve) => {
        tid = setTimeout(() => resolve({ reqId, ok: true, payload: '' }), Math.max(0, ms | 0));
      });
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
