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
    addParents,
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
  const { getMem, getAlloc, writeOutBytes, writeErrLine, getArgs, getCwd, fsApi, onExit, env, interactiveSurface, stateOut } = opts;
  const stdinStr = typeof opts.stdin === 'string' ? opts.stdin : '';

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

  let lastEnvVal = '';
  let tmpDirSeq = 1;
  let inStart = false;

  const surfaces = new Map();
  let nextSurfH = 1n;
  let lastSurfH = 0n;
  let registeredRunHandle = 0n;
  const surfTones = [];
  const getSurf = (h) => surfaces.get(BigInt(h)) || null;
  if (stateOut) {
    stateOut.setInStart = (v) => { inStart = Boolean(v); };
    stateOut.getRegisteredRunHandle = () => registeredRunHandle;
    stateOut.getLastSurface = () => getSurf(lastSurfH);
    stateOut.drainTones = () => surfTones.splice(0, surfTones.length);
    stateOut.surfaceBeforeStep = (dtMs) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s) s.dtMs = Math.max(0, Number(dtMs) | 0);
      return s;
    };
    stateOut.surfaceAfterStep = (keep) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (!s) return;
      if (!keep) s.open = false;
    };
    stateOut.surfaceKeyDown = (k) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s) s.events.push([1, String(k ?? '')]);
    };
    stateOut.surfaceKeyUp = (k) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s) s.events.push([2, String(k ?? '')]);
    };
    stateOut.surfaceWheel = (dy) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s && Number.isFinite(Number(dy))) s.wheelDelta += Number(dy);
    };
    stateOut.surfacePtrMove = (x, y) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); }
    };
    stateOut.surfacePtrDown = (x, y) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); s.pdown = true; }
    };
    stateOut.surfacePtrUp = (x, y) => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); s.pdown = false; }
    };
    stateOut.surfaceClose = () => {
      const s = getSurf(registeredRunHandle || lastSurfH);
      if (s) s.open = false;
    };
  }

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
    crypto_random_fill(dstPtr, count) {
      const n = Math.max(0, Number(count));
      if (n === 0) return;
      const csprng = globalThis.crypto;
      if (!csprng || typeof csprng.getRandomValues !== 'function') {
        throw new Error('CSPRNG unavailable: globalThis.crypto.getRandomValues is required');
      }
      const memU8 = u8();
      const base = dstPtr >>> 0;
      for (let off = 0; off < n; off += 65536) {
        const take = Math.min(65536, n - off);
        csprng.getRandomValues(memU8.subarray(base + off, base + off + take));
      }
    },
    proc_cwd() { return allocConstString(getCwd ? getCwd() : '/'); },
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
    proc_entry_path() { return allocConstString((getCwd ? getCwd() : '/project') + '/playground.lts'); },
    proc_exec_path() { return allocConstString('/usr/bin/lite'); },
    proc_last_stdout() { return [0, 0]; },
    proc_last_stderr() { return [0, 0]; },
    proc_last_err() { return allocConstString('process execution unsupported in wasm runtime'); },
    pool_cpu_count() { return 1n; },
    host_surf_open(tp, tl, w, h) {
      const sw = Math.max(1, Number(w) | 0);
      const sh = Math.max(1, Number(h) | 0);
      const id = nextSurfH++;
      lastSurfH = id;
      surfaces.set(id, {
        w: sw, h: sh, title: readStr(tp, Number(tl)) || 'Lite', pixels: new Uint8Array(sw * sh * 4),
        open: true, fullscreen: false, px: 0, py: 0, pdown: false,
        events: [], wheelDelta: 0, dtMs: 16, runRegistered: false,
      });
      return id;
    },
    host_surf_resize(h, w, h2) {
      const s = getSurf(h);
      if (!s) return;
      const nw = Math.max(1, Number(w) | 0);
      const nh = Math.max(1, Number(h2) | 0);
      s.w = nw; s.h = nh; s.pixels = new Uint8Array(nw * nh * 4);
    },
    host_surf_present_rgba(h, rgbaPtr, w, h2) {
      const s = getSurf(h);
      if (!s) return;
      const nw = Math.max(1, Number(w) | 0);
      const nh = Math.max(1, Number(h2) | 0);
      const byteLen = nw * nh * 4;
      const ptr = Number(rgbaPtr) >>> 0;
      const memU8 = u8();
      if (ptr + byteLen > memU8.length) return;
      if (s.w !== nw || s.h !== nh || s.pixels.length !== byteLen) {
        s.w = nw; s.h = nh; s.pixels = new Uint8Array(byteLen);
      }
      s.pixels.set(memU8.subarray(ptr, ptr + byteLen));
    },
    host_surf_poll(h, dstPtr, cap) {
      const s = getSurf(h);
      const c = Math.max(0, Number(cap));
      const base = Number(dstPtr) >>> 0;
      if (!s || c < 48 || base === 0) return 0n;
      const m = getMem();
      if (!m || base + 48 > m.buffer.byteLength) return 0n;
      const dv = new DataView(m.buffer);
      const memU8 = u8();
      const flags = (s.open ? 1 : 0) | (s.pdown ? 2 : 0) | (s.fullscreen ? 4 : 0);
      dv.setUint32(base + 0, flags >>> 0, true);
      dv.setInt32(base + 4, s.w | 0, true);
      dv.setInt32(base + 8, s.h | 0, true);
      dv.setInt32(base + 12, s.dtMs | 0, true);
      dv.setFloat64(base + 16, s.px, true);
      dv.setFloat64(base + 24, s.py, true);
      dv.setFloat64(base + 32, s.wheelDelta, true);
      let pos = 48;
      let evCount = 0;
      for (let i = 0; i < s.events.length; i += 1) {
        const [kind, key] = s.events[i];
        const kb = te.encode(key);
        const kl = Math.min(255, kb.length);
        if (pos + 2 + kl > c || base + pos + 2 + kl > memU8.length) break;
        memU8[base + pos] = kind & 0xff;
        memU8[base + pos + 1] = kl & 0xff;
        if (kl > 0) memU8.set(kb.subarray(0, kl), base + pos + 2);
        pos += 2 + kl;
        evCount += 1;
      }
      dv.setUint32(base + 40, evCount >>> 0, true);
      dv.setUint32(base + 44, 0, true);
      s.events.length = 0;
      s.wheelDelta = 0;
      return BigInt(pos);
    },
    host_surf_close(h) {
      const s = getSurf(h);
      if (!s) return;
      if (inStart && s.runRegistered) return;
      s.open = false;
    },
    host_audio_tone(freq, durMs, vol) {
      const f = Number(freq), d = Number(durMs), v = Number(vol);
      if (f >= 20 && f <= 20000 && d > 0 && d <= 3000 && v > 0 && v <= 100) {
        surfTones.push(f, d, v);
      }
    },
    host_surf_run_register(h) {
      const bid = BigInt(h);
      const s = getSurf(bid);
      if (s) s.runRegistered = true;
      registeredRunHandle = bid;
      return interactiveSurface ? 1 : 0;
    },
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
  const runHandle = hostState.getRegisteredRunHandle();
  const lastSurf = hostState.getLastSurface();
  const hasPlayCanvas = typeof exports.__lite_play_canvas_width === 'function';
  if (runHandle && lastSurf && typeof exports.__lite_surf_step === 'function') {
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
      const flushed = typeof exports.__lite_play_canvas_flush === 'function'
        ? Boolean(exports.__lite_play_canvas_flush())
        : false;
      const surf = flushed ? hostState.getLastSurface() : null;
      return {
        width: w,
        height: h,
        title,
        playing: alive,
        hasUpdate: Boolean(fnUpdate),
        rgba: surf ? new Uint8Array(surf.pixels) : null,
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
      drainTones() { return hostState.drainTones(); },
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

  const initialTones = play ? play.drainTones() : hostState.drainTones();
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
  const fsApi = createMemVfs(cwd, vfsMap || null);
  const { fileMap, addParents, fsKind, fsListDirArr } = fsApi;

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

  const liteHost = createLiteHost({
    getMem: () => mem,
    getAlloc: () => allocFn,
    stdin: typeof opts.stdin === 'string' ? opts.stdin : td.decode(stdinBytes),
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
