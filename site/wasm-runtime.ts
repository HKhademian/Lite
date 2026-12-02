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

function createLiteHost(opts) {
  const { getMem, getAlloc, writeOutStr, writeOutBytes, writeErrLine, getArgs, getCwd, fsApi, onExit } = opts;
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
  const li64 = listApi((v) => BigInt(v), (v) => v, 0n);
  const li32 = listApi((v) => Number(v) | 0, (v) => v | 0, 0);
  const lbool = listApi((v) => Boolean(v), (v) => (v ? 1 : 0), 0);
  const lf64 = listApi((v) => Number(v), (v) => v, 0);

  let lastFsBytes = null;
  let lastFsErr = '';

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
      for (let i = 0; i < n; i += 1) out[i] = BigInt(memU8[st + i]);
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
    set_str_clear(h) { const s = getHandle(h, null); if (s) s.clear(); },
  };
}

export async function runDirectWasm(bytes, opts = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!WebAssembly.validate(u8)) {
    return { ok: false, error: 'WebAssembly validation failed', value: undefined, stdout: '', exports: null, memory: null };
  }
  const userImports = opts.imports || {};
  let memory = null;
  let allocFn = null;
  const stdoutChunks = [];
  const defaultLiteHost = createLiteHost({
    getMem: () => memory,
    getAlloc: () => allocFn,
    stdin: typeof opts.stdin === 'string' ? opts.stdin : '',
    writeOutStr: (s) => stdoutChunks.push(s),
    writeOutBytes: (b) => stdoutChunks.push(td.decode(b)),
    writeErrLine: () => {},
    getArgs: () => Array.isArray(opts.args) ? opts.args : [],
    getCwd: () => opts.cwd || '/project',
    fsApi: null,
    onExit: null,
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
  const entry = opts.entry || '';
  let value = undefined;
  if (entry && typeof exports[entry] === 'function') {
    const raw = exports[entry](...(opts.args || []));
    if (opts.decodeString && Array.isArray(raw) && raw.length >= 2) {
      value = decodeWasmString(memory, raw[0], raw[1]);
    } else {
      value = raw;
    }
  }
  return { ok: true, error: '', value, stdout: stdoutChunks.join(''), exports, memory };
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
