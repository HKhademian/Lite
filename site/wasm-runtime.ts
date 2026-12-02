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

  const u8Wasm = wasmBytes instanceof Uint8Array ? wasmBytes : new Uint8Array(wasmBytes);
  const { instance } = await WebAssembly.instantiate(u8Wasm, {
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
  return { exitCode, stdout: concat(outChunks), stderr: concat(errChunks) };
}
`;
