/** Browser/Worker Direct `.wasm` & `compiler.wasm` host runtime module emitted as `wasm-runtime.js`. */

export const wasmRuntimeJs = `const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: false });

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

export async function runDirectWasm(bytes, opts = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!WebAssembly.validate(u8)) {
    return { ok: false, error: 'WebAssembly validation failed', value: undefined, stdout: '', exports: null, memory: null };
  }
  const userImports = opts.imports || {};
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

  let memory = null;
  let allocFn = null;
  const stdoutChunks = [];
  const allocString = (str) => {
    const raw = te.encode(str);
    if (!memory || typeof allocFn !== 'function') return [0, 0];
    const ptr = Number(allocFn(raw.length > 0 ? raw.length : 1)) >>> 0;
    new Uint8Array(memory.buffer, ptr, raw.length).set(raw);
    return [ptr, raw.length | 0];
  };
  const handles = [null];
  const allocHandle = (v) => { handles.push(v); return (handles.length - 1) >>> 0; };
  const getHandle = (h, fallback) => {
    const idx = Number(h) >>> 0;
    return idx > 0 && idx < handles.length ? handles[idx] : fallback;
  };

  const defaultLiteHost = {
    write_line_int(v) { stdoutChunks.push(String(v) + '\\n'); },
    write_int(v) { stdoutChunks.push(String(v)); },
    write_line_float(v) { stdoutChunks.push(String(v) + '\\n'); },
    write_float(v) { stdoutChunks.push(String(v)); },
    write_line_bool(v) { stdoutChunks.push((v ? 'true' : 'false') + '\\n'); },
    write_bool(v) { stdoutChunks.push(v ? 'true' : 'false'); },
    write_line_str(ptr, len) { stdoutChunks.push(decodeWasmString(memory, ptr, len) + '\\n'); },
    write_str(ptr, len) { stdoutChunks.push(decodeWasmString(memory, ptr, len)); },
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
    str_concat(p1, l1, p2, l2) {
      return allocString(decodeWasmString(memory, p1, l1) + decodeWasmString(memory, p2, l2));
    },
    str_eq(p1, l1, p2, l2) {
      return decodeWasmString(memory, p1, l1) === decodeWasmString(memory, p2, l2) ? 1 : 0;
    },
    int_to_text(v) { return allocString(String(v)); },
    float_to_text(v) { return allocString(Number.isInteger(v) ? String(v) : String(v)); },
    bool_to_text(v) { return allocString(v ? 'true' : 'false'); },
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
    str_trim(ptr, len) { return allocString(decodeWasmString(memory, ptr, len).trim()); },
    str_scalar_len(ptr, len) { return BigInt([...decodeWasmString(memory, ptr, len)].length); },
    str_utf8_len(ptr, len) { return BigInt(len >>> 0); },
    str_at(ptr, len, idx) {
      const cps = [...decodeWasmString(memory, ptr, len)];
      const i = Number(idx);
      return allocString(i >= 0 && i < cps.length ? cps[i] : '');
    },
    str_slice(ptr, len, start, end) {
      const cps = [...decodeWasmString(memory, ptr, len)];
      const s = Math.max(0, Number(start));
      const e = Math.min(cps.length, Number(end));
      return allocString(s < e ? cps.slice(s, e).join('') : '');
    },
    str_pad_left(ptr, len, width) {
      const s = decodeWasmString(memory, ptr, len);
      const w = Number(width);
      const cur = [...s].length;
      return allocString(cur >= w ? s : ' '.repeat(w - cur) + s);
    },
    str_pad_right(ptr, len, width) {
      const s = decodeWasmString(memory, ptr, len);
      const w = Number(width);
      const cur = [...s].length;
      return allocString(cur >= w ? s : s + ' '.repeat(w - cur));
    },
    str_contains(p1, l1, p2, l2) {
      return decodeWasmString(memory, p1, l1).includes(decodeWasmString(memory, p2, l2)) ? 1 : 0;
    },
    str_starts_with(p1, l1, p2, l2) {
      return decodeWasmString(memory, p1, l1).startsWith(decodeWasmString(memory, p2, l2)) ? 1 : 0;
    },
    str_ends_with(p1, l1, p2, l2) {
      return decodeWasmString(memory, p1, l1).endsWith(decodeWasmString(memory, p2, l2)) ? 1 : 0;
    },
    str_index_of(p1, l1, p2, l2, from) {
      const s = decodeWasmString(memory, p1, l1);
      const sub = decodeWasmString(memory, p2, l2);
      return BigInt(s.indexOf(sub, Number(from)));
    },
    str_split(p1, l1, p2, l2) {
      const s = decodeWasmString(memory, p1, l1);
      const sep = decodeWasmString(memory, p2, l2);
      return allocHandle(sep === '' ? [...s] : s.split(sep));
    },
    str_to_codepoints(ptr, len) {
      const s = decodeWasmString(memory, ptr, len);
      return allocHandle([...s].map(ch => BigInt(ch.codePointAt(0) || 0)));
    },
    str_from_codepoints(h) {
      const arr = getHandle(h, []);
      let out = '';
      for (const cp of arr) out += String.fromCodePoint(Number(cp));
      return allocString(out);
    },
    list_i64_new() { return allocHandle([]); },
    list_i64_push(h, v) { getHandle(h, []).push(BigInt(v)); },
    list_i64_pop(h) { const a = getHandle(h, []); return a.length ? a.pop() : 0n; },
    list_i64_len(h) { return BigInt(getHandle(h, []).length); },
    list_i64_get(h, idx) { const a = getHandle(h, []); const i = Number(idx); return i >= 0 && i < a.length ? a[i] : 0n; },
    list_i64_set(h, idx, v) { const a = getHandle(h, []); const i = Number(idx); if (i >= 0 && i < a.length) a[i] = BigInt(v); },
    list_i64_clone(h) { return allocHandle([...getHandle(h, [])]); },
    list_i64_push_front(h, v) { getHandle(h, []).unshift(BigInt(v)); },
    list_i64_index_of(h, v) { const a = getHandle(h, []); const bv = BigInt(v); return BigInt(a.indexOf(bv)); },
    list_i64_to_text(h) { return allocString('[' + getHandle(h, []).map(v => String(v)).join(', ') + ']'); },
    list_str_new() { return allocHandle([]); },
    list_str_push(h, p, l) { getHandle(h, []).push(decodeWasmString(memory, p, l)); },
    list_str_push_front(h, p, l) { getHandle(h, []).unshift(decodeWasmString(memory, p, l)); },
    list_str_pop(h) { const a = getHandle(h, []); return allocString(a.length ? a.pop() : ''); },
    list_str_len(h) { return BigInt(getHandle(h, []).length); },
    list_str_get(h, idx) { const a = getHandle(h, []); const i = Number(idx); return allocString(i >= 0 && i < a.length ? a[i] : ''); },
    list_str_set(h, idx, p, l) { const a = getHandle(h, []); const i = Number(idx); if (i >= 0 && i < a.length) a[i] = decodeWasmString(memory, p, l); },
    list_str_clone(h) { return allocHandle([...getHandle(h, [])]); },
    list_str_index_of(h, p, l) { return BigInt(getHandle(h, []).indexOf(decodeWasmString(memory, p, l))); },
    list_str_join(h, p, l) { return allocString(getHandle(h, []).join(decodeWasmString(memory, p, l))); },
    list_bool_new() { return allocHandle([]); },
    list_bool_push(h, v) { getHandle(h, []).push(Boolean(v)); },
    list_bool_push_front(h, v) { getHandle(h, []).unshift(Boolean(v)); },
    list_bool_pop(h) { const a = getHandle(h, []); return a.length ? (a.pop() ? 1 : 0) : 0; },
    list_bool_len(h) { return BigInt(getHandle(h, []).length); },
    list_bool_get(h, idx) { const a = getHandle(h, []); const i = Number(idx); return i >= 0 && i < a.length && a[i] ? 1 : 0; },
    list_bool_set(h, idx, v) { const a = getHandle(h, []); const i = Number(idx); if (i >= 0 && i < a.length) a[i] = Boolean(v); },
    list_bool_clone(h) { return allocHandle([...getHandle(h, [])]); },
    list_bool_index_of(h, v) { return BigInt(getHandle(h, []).indexOf(Boolean(v))); },
    list_i32_new() { return allocHandle([]); },
    list_i32_push(h, v) { getHandle(h, []).push(Number(v) | 0); },
    list_i32_push_front(h, v) { getHandle(h, []).unshift(Number(v) | 0); },
    list_i32_pop(h) { const a = getHandle(h, []); return a.length ? (a.pop() | 0) : 0; },
    list_i32_len(h) { return BigInt(getHandle(h, []).length); },
    list_i32_get(h, idx) { const a = getHandle(h, []); const i = Number(idx); return i >= 0 && i < a.length ? (a[i] | 0) : 0; },
    list_i32_set(h, idx, v) { const a = getHandle(h, []); const i = Number(idx); if (i >= 0 && i < a.length) a[i] = Number(v) | 0; },
    list_i32_clone(h) { return allocHandle([...getHandle(h, [])]); },
    list_i32_index_of(h, v) { return BigInt(getHandle(h, []).indexOf(Number(v) | 0)); },
    str_starts_with_at(p1, l1, idx, p2, l2) {
      const cps = [...decodeWasmString(memory, p1, l1)];
      const i = Number(idx);
      const sub = decodeWasmString(memory, p2, l2);
      if (i < 0 || i > cps.length) return 0;
      return cps.slice(i).join('').startsWith(sub) ? 1 : 0;
    },
    str_is_ws(ptr, len) {
      const s = decodeWasmString(memory, ptr, len);
      return s.length > 0 && /^[ \\t\\r\\n]+$/.test(s) ? 1 : 0;
    },
    str_is_name_cont(ptr, len) {
      const s = decodeWasmString(memory, ptr, len);
      return s.length > 0 && /^[A-Za-z0-9_]+$/.test(s) ? 1 : 0;
    },
    str_is_digit(ptr, len) {
      const s = decodeWasmString(memory, ptr, len);
      return s.length > 0 && /^[0-9]+$/.test(s) ? 1 : 0;
    },
    str_to_lower(ptr, len) { return allocString(decodeWasmString(memory, ptr, len).toLowerCase()); },
    str_to_upper(ptr, len) { return allocString(decodeWasmString(memory, ptr, len).toUpperCase()); },
    str_to_int_ok(ptr, len) {
      const s = decodeWasmString(memory, ptr, len);
      if (!/^[+-]?[0-9]+$/.test(s)) return 0;
      try { const v = BigInt(s); return v >= -9223372036854775808n && v <= 9223372036854775807n ? 1 : 0; } catch { return 0; }
    },
    str_to_int_val(ptr, len) {
      const s = decodeWasmString(memory, ptr, len);
      if (!/^[+-]?[0-9]+$/.test(s)) return 0n;
      try { return BigInt(s); } catch { return 0n; }
    },
    map_si_new() { return allocHandle(new Map()); },
    map_si_set(h, p, l, v) { getHandle(h, new Map()).set(decodeWasmString(memory, p, l), BigInt(v)); },
    map_si_get(h, p, l) { const m = getHandle(h, new Map()); const k = decodeWasmString(memory, p, l); return m.has(k) ? m.get(k) : 0n; },
    map_si_get_or(h, p, l, def) { const m = getHandle(h, new Map()); const k = decodeWasmString(memory, p, l); return m.has(k) ? m.get(k) : BigInt(def); },
    map_si_has(h, p, l) { return getHandle(h, new Map()).has(decodeWasmString(memory, p, l)) ? 1 : 0; },
    map_si_size(h) { return BigInt(getHandle(h, new Map()).size); },
    map_ii_new() { return allocHandle(new Map()); },
    map_ii_set(h, k, v) { getHandle(h, new Map()).set(BigInt(k), BigInt(v)); },
    map_ii_get(h, k) { const m = getHandle(h, new Map()); const bk = BigInt(k); return m.has(bk) ? m.get(bk) : 0n; },
    map_ii_get_or(h, k, def) { const m = getHandle(h, new Map()); const bk = BigInt(k); return m.has(bk) ? m.get(bk) : BigInt(def); },
    map_ii_has(h, k) { return getHandle(h, new Map()).has(BigInt(k)) ? 1 : 0; },
    map_ii_size(h) { return BigInt(getHandle(h, new Map()).size); },
    set_i64_new() { return allocHandle(new Set()); },
    set_i64_add(h, v) { getHandle(h, new Set()).add(BigInt(v)); },
    set_i64_has(h, v) { return getHandle(h, new Set()).has(BigInt(v)) ? 1 : 0; },
    set_i64_size(h) { return BigInt(getHandle(h, new Set()).size); },
    set_str_new() { return allocHandle(new Set()); },
    set_str_add(h, p, l) { getHandle(h, new Set()).add(decodeWasmString(memory, p, l)); },
    set_str_has(h, p, l) { return getHandle(h, new Set()).has(decodeWasmString(memory, p, l)) ? 1 : 0; },
    set_str_size(h) { return BigInt(getHandle(h, new Set()).size); },
  };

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

  const wasmTarget = wasmBytes instanceof WebAssembly.Module || wasmBytes instanceof Uint8Array ? wasmBytes : new Uint8Array(wasmBytes);
  const instResult = await WebAssembly.instantiate(wasmTarget, {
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
      lt_wasm_fs_kind(pPtr, pLen) {
        const np = normPosix(cwd, readStr(pPtr, pLen));
        if (fileMap.has(np)) return 1;
        if (dirSet.has(np)) return 2;
        return 0;
      },
      lt_wasm_fs_list_dir(pPtr, pLen, outPtr, outCap) {
        const np = normPosix(cwd, readStr(pPtr, pLen));
        if (!dirSet.has(np)) return -1;
        const pref = np === '/' ? '/' : np + '/';
        const items = new Set();
        for (const k of fileMap.keys()) {
          if (k.startsWith(pref)) {
            const rest = k.slice(pref.length);
            const sl = rest.indexOf('/');
            items.add(sl < 0 ? rest : rest.slice(0, sl));
          }
        }
        return writeBuf(outPtr, outCap, te.encode(Array.from(items).sort().join('\\n')));
      },
      lt_wasm_fs_realpath(pPtr, pLen, outPtr, outCap) {
        return writeBuf(outPtr, outCap, te.encode(normPosix(cwd, readStr(pPtr, pLen))));
      },
      lt_wasm_fs_mkdir(pPtr, pLen) {
        const np = normPosix(cwd, readStr(pPtr, pLen));
        dirSet.add(np); addParents(np);
        return 0;
      },
      lt_wasm_fs_remove(pPtr, pLen) {
        const np = normPosix(cwd, readStr(pPtr, pLen));
        fileMap.delete(np); dirSet.delete(np);
        return 0;
      },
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
  let exitCode = 0;
  try {
    exitCode = instance.exports.lt_wasm_main() | 0;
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
