/** Shared zero-algorithm, ABI-opaque `lite_host` & in-memory VFS core for browser (`site/wasm-runtime.ts`) and Node (`bootstrap/compiler-wasm-host.ts`). */

const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: false });

export function normalizePosix(cwd, raw) {
  const base = !raw || !String(raw).startsWith('/') ? (cwd || '/') + '/' + (raw || '') : String(raw);
  const out = [];
  for (const p of base.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') { if (out.length > 0) out.pop(); }
    else out.push(p);
  }
  return '/' + out.join('/');
}

export function createMemVfs(cwd, initialFiles, opts) {
  const normCwd = normalizePosix('/', cwd || '/');
  const strictRealpath = Boolean(opts && opts.strictRealpath);
  const stdinBytes = opts && opts.stdin
    ? (typeof opts.stdin === 'string' ? te.encode(opts.stdin) : new Uint8Array(opts.stdin))
    : new Uint8Array(0);
  let stdinPos = 0;
  const fileMap = new Map();
  const dirSet = new Set(['/', normCwd]);
  const writtenPaths = new Set();
  const fds = new Map();
  let nextFd = 3;
  let tmpDirSeq = 1;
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
      const np = normalizePosix(normCwd, k);
      const b = typeof v === 'string' ? te.encode(v) : (v instanceof Uint8Array ? new Uint8Array(v) : new Uint8Array(0));
      fileMap.set(np, b);
      addParents(np);
    }
  }
  const fsKind = (rawPath) => {
    const np = normalizePosix(normCwd, rawPath);
    if (fileMap.has(np)) return 1;
    if (dirSet.has(np)) return 2;
    const pref = np === '/' ? '/' : np + '/';
    for (const k of fileMap.keys()) { if (k.startsWith(pref)) return 2; }
    return 0;
  };
  const fsListDirArr = (rawPath) => {
    const np = normalizePosix(normCwd, rawPath);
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
    return found ? Array.from(items).sort() : null;
  };
  const readStdin = (cap) => {
    if (stdinPos >= stdinBytes.length) return new Uint8Array(0);
    const take = Math.min(cap >>> 0, stdinBytes.length - stdinPos);
    const slice = stdinBytes.subarray(stdinPos, stdinPos + take);
    stdinPos += take;
    return slice;
  };
  return {
    cwd: normCwd,
    fileMap,
    dirSet,
    writtenPaths,
    addParents,
    readStdin,
    fsKind,
    fsListDir(p) {
      const arr = fsListDirArr(p);
      return arr === null ? null : arr.join('\n');
    },
    fsRealpath(p) {
      const np = normalizePosix(normCwd, p);
      if (strictRealpath && fsKind(np) === 0) return null;
      return np;
    },
    fsOpen(p, mode) {
      const np = normalizePosix(normCwd, p);
      if (mode === 0) {
        const data = fileMap.get(np);
        if (!data) return -1;
        const fd = nextFd++;
        fds.set(fd, { path: np, mode: 0, buf: data, pos: 0 });
        return fd;
      }
      addParents(np);
      const existing = mode === 2 ? fileMap.get(np) : undefined;
      const fd = nextFd++;
      fds.set(fd, { path: np, mode, chunks: existing ? [existing] : [] });
      return fd;
    },
    fsRead(fd, cap) {
      if (fd === 0) return readStdin(cap);
      const st = fds.get(fd);
      if (!st || st.mode !== 0) return null;
      const take = Math.min(cap >>> 0, st.buf.length - st.pos);
      if (take <= 0) return new Uint8Array(0);
      const slice = st.buf.subarray(st.pos, st.pos + take);
      st.pos += take;
      return slice;
    },
    fsWrite(fd, bytes) {
      const st = fds.get(fd);
      if (!st || st.mode === 0) return -1;
      st.chunks.push(new Uint8Array(bytes));
      return bytes.length;
    },
    fsClose(fd) {
      const st = fds.get(fd);
      if (!st) return -1;
      fds.delete(fd);
      if (st.mode !== 0) {
        let total = 0;
        for (const c of st.chunks) total += c.length;
        const merged = new Uint8Array(total);
        let off = 0;
        for (const c of st.chunks) { merged.set(c, off); off += c.length; }
        fileMap.set(st.path, merged);
        writtenPaths.add(st.path);
      }
      return 0;
    },
    fsMkdir(p) {
      const np = normalizePosix(normCwd, p);
      dirSet.add(np); addParents(np);
      return 0;
    },
    fsRemove(p) {
      const np = normalizePosix(normCwd, p);
      fileMap.delete(np); dirSet.delete(np);
      const pref = np === '/' ? '/' : np + '/';
      for (const k of Array.from(fileMap.keys())) { if (k.startsWith(pref)) fileMap.delete(k); }
      for (const d of Array.from(dirSet)) { if (d.startsWith(pref)) dirSet.delete(d); }
      return 0;
    },
    snapshotTextFiles() {
      const obj = {};
      for (const [k, v] of fileMap.entries()) obj[k] = td.decode(v);
      return obj;
    },
    sysOpen(p, flags) {
      const np = normalizePosix(normCwd, p);
      const wantWrite = (flags & 2) !== 0;
      const wantCreate = (flags & 4) !== 0;
      const wantTrunc = (flags & 8) !== 0;
      const wantAppend = (flags & 16) !== 0;
      const wantCreateNew = (flags & 32) !== 0;
      if (fsKind(np) === 2) return -9;
      const existing = fileMap.get(np);
      if (wantCreateNew && existing) return -3;
      let buf;
      if (!existing) {
        if (!wantCreate && !wantCreateNew) return -1;
        addParents(np);
        buf = new Uint8Array(0);
        fileMap.set(np, buf);
        writtenPaths.add(np);
      } else if (wantTrunc && wantWrite) {
        buf = new Uint8Array(0);
        fileMap.set(np, buf);
        writtenPaths.add(np);
      } else {
        buf = new Uint8Array(existing);
      }
      const fd = nextFd++;
      fds.set(fd, { path: np, sys: true, flags, buf, pos: wantAppend ? buf.length : 0 });
      return fd;
    },
    sysRead(fd, cap) {
      if (fd === 0) return readStdin(cap);
      const st = fds.get(fd);
      if (!st || !st.sys) return -6;
      const take = Math.min(cap >>> 0, Math.max(0, st.buf.length - st.pos));
      const slice = st.buf.subarray(st.pos, st.pos + take);
      st.pos += take;
      return slice;
    },
    sysWrite(fd, bytes) {
      const st = fds.get(fd);
      if (!st || !st.sys || (st.flags & 2) === 0) return -6;
      const pos = (st.flags & 16) !== 0 ? st.buf.length : st.pos;
      const end = pos + bytes.length;
      if (end > st.buf.length) {
        const nb = new Uint8Array(end);
        nb.set(st.buf, 0);
        st.buf = nb;
      }
      st.buf.set(bytes, pos);
      st.pos = end;
      fileMap.set(st.path, new Uint8Array(st.buf));
      writtenPaths.add(st.path);
      return bytes.length;
    },
    sysSeek(fd, offset, whence) {
      const st = fds.get(fd);
      if (!st || !st.sys) return -6;
      const base = whence === 1 ? st.pos : (whence === 2 ? st.buf.length : 0);
      const next = base + offset;
      if (next < 0) return -6;
      st.pos = next;
      return next;
    },
    sysClose(fd) {
      const st = fds.get(fd);
      if (!st) return 0;
      if (st.sys && (st.flags & 2) !== 0) {
        fileMap.set(st.path, new Uint8Array(st.buf));
        writtenPaths.add(st.path);
      }
      fds.delete(fd);
      return 0;
    },
    sysStat(p) {
      const np = normalizePosix(normCwd, p);
      const k = fsKind(np);
      if (k === 0) return { kind: -1, size: 0, mtimeNs: 0 };
      const data = k === 1 ? fileMap.get(np) : null;
      return { kind: k === 1 ? 1 : (k === 2 ? 2 : 4), size: data ? data.length : 0, mtimeNs: 0 };
    },
    sysMkdir(p, recursive) {
      const np = normalizePosix(normCwd, p);
      if (fileMap.has(np)) return -3;
      if (!recursive && dirSet.has(np)) return -3;
      dirSet.add(np); addParents(np);
      return 0;
    },
    sysRemove(p, recursive) {
      const np = normalizePosix(normCwd, p);
      const k = fsKind(np);
      if (k === 0) return recursive ? 0 : -1;
      if (!recursive && k === 2) {
        const items = fsListDirArr(np);
        if (items && items.length > 0) return -11;
      }
      return this.fsRemove(np);
    },
    sysMktempDir(prefix) {
      const safe = String(prefix || 'lite-').replace(/[^a-zA-Z0-9._-]/g, '_') || 'lite-';
      const dp = '/tmp/' + safe + (tmpDirSeq++);
      this.fsMkdir(dp);
      return dp;
    },
  };
}

export function createLiteHostCore(opts) {
  const { getMem, writeOutBytes, writeErrBytes, getArgs, getCwd, getEntryPath, getExecPath, getEnv, hostFs, onExit, interactiveSurface, stateOut } = opts;
  const u8 = () => new Uint8Array(getMem().buffer);
  const readStr = (ptr, len) => {
    const m = getMem();
    if (!m) return '';
    return td.decode(new Uint8Array(m.buffer, Number(ptr) >>> 0, Number(len) >>> 0));
  };
  const writeBytesToDst = (bytes, dstPtr, cap) => {
    const n = bytes.length;
    const c = Math.max(0, Number(cap));
    const ptr = dstPtr >>> 0;
    if (ptr > 0 && c > 0 && n > 0) u8().set(bytes.subarray(0, Math.min(c, n)), ptr);
    return BigInt(n);
  };
  const sysDirs = new Map();
  let nextSysDir = 1;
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
    stateOut.surfaceBeforeStep = (dtMs) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s) s.dtMs = Math.max(0, Number(dtMs) | 0); return s; };
    stateOut.surfaceAfterStep = (keep) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s && !keep) s.open = false; };
    stateOut.surfaceKeyDown = (k) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s) s.events.push([1, String(k ?? '')]); };
    stateOut.surfaceKeyUp = (k) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s) s.events.push([2, String(k ?? '')]); };
    stateOut.surfaceWheel = (dy) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s && Number.isFinite(Number(dy))) s.wheelDelta += Number(dy); };
    stateOut.surfacePtrMove = (x, y) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); } };
    stateOut.surfacePtrDown = (x, y) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); s.pdown = true; } };
    stateOut.surfacePtrUp = (x, y) => { const s = getSurf(registeredRunHandle || lastSurfH); if (s) { s.px = Number(x ?? 0); s.py = Number(y ?? 0); s.pdown = false; } };
    stateOut.surfaceClose = () => { const s = getSurf(registeredRunHandle || lastSurfH); if (s) s.open = false; };
  }
  return {
    sys_fd_read(fd, dstPtr, cap) {
      const f = Number(fd), c = Math.max(0, Number(cap));
      if (c <= 0) return 0n;
      const res = hostFs && hostFs.sysRead ? hostFs.sysRead(f, c) : (f === 0 && hostFs && hostFs.readStdin ? hostFs.readStdin(c) : -14);
      if (typeof res === 'number') return BigInt(res);
      if (!res) return -16n;
      if (res.length > 0 && (dstPtr >>> 0) > 0) u8().set(res, dstPtr >>> 0);
      return BigInt(res.length);
    },
    sys_fd_write(fd, srcPtr, len) {
      const f = Number(fd), n = Math.max(0, Number(len));
      if (n <= 0) return 0n;
      const raw = new Uint8Array(u8().subarray(srcPtr >>> 0, (srcPtr >>> 0) + n));
      if (f === 1) { writeOutBytes(raw); return BigInt(n); }
      if (f === 2) { writeErrBytes(raw); return BigInt(n); }
      return hostFs && hostFs.sysWrite ? BigInt(hostFs.sysWrite(f, raw)) : -14n;
    },
    sys_fd_flush() { return 0n; },
    sys_fd_seek(fd, off, whence) { return hostFs && hostFs.sysSeek ? BigInt(hostFs.sysSeek(Number(fd), Number(off), Number(whence))) : -14n; },
    sys_fd_close(fd) { const f = Number(fd); return f <= 2 ? 0n : (hostFs && hostFs.sysClose ? BigInt(hostFs.sysClose(f)) : 0n); },
    sys_fd_set_nonblock() { return 0n; },
    sys_fs_open(p, l, flags, mode) { return hostFs && hostFs.sysOpen ? BigInt(hostFs.sysOpen(readStr(p, Number(l)), Number(flags), Number(mode || 0))) : -14n; },
    sys_fs_stat(p, l, outSizePtr, outMtimePtr) {
      const st = hostFs && hostFs.sysStat ? hostFs.sysStat(readStr(p, Number(l))) : { kind: -14, size: 0, mtimeNs: 0 };
      if (st.kind < 0) return BigInt(st.kind);
      const m = getMem();
      if (m) {
        const dv = new DataView(m.buffer);
        if ((outSizePtr >>> 0) > 0) dv.setBigInt64(outSizePtr >>> 0, BigInt(st.size || 0), true);
        if ((outMtimePtr >>> 0) > 0) dv.setBigInt64(outMtimePtr >>> 0, BigInt(st.mtimeNs || 0), true);
      }
      return BigInt(st.kind);
    },
    sys_fs_mkdir(p, l, rec) {
      const pathStr = readStr(p, Number(l));
      if (hostFs && hostFs.sysMkdir) return BigInt(hostFs.sysMkdir(pathStr, Number(rec) !== 0));
      return hostFs && hostFs.fsMkdir && hostFs.fsMkdir(pathStr) === 0 ? 0n : -14n;
    },
    sys_fs_remove(p, l, rec) {
      const pathStr = readStr(p, Number(l));
      if (hostFs && hostFs.sysRemove) return BigInt(hostFs.sysRemove(pathStr, Number(rec) !== 0));
      return hostFs && hostFs.fsRemove && hostFs.fsRemove(pathStr) === 0 ? 0n : -14n;
    },
    sys_fs_symlink(tp, tl, lp, ll) { return hostFs && hostFs.sysSymlink ? BigInt(hostFs.sysSymlink(readStr(tp, Number(tl)), readStr(lp, Number(ll)))) : -14n; },
    sys_fs_realpath(p, l, dstPtr, cap) {
      const rp = hostFs && hostFs.fsRealpath ? hostFs.fsRealpath(readStr(p, Number(l))) : normalizePosix(getCwd ? getCwd() : '/', readStr(p, Number(l)));
      if (!rp) return -1n;
      return writeBytesToDst(te.encode(rp), dstPtr, cap);
    },
    sys_fs_mktemp_dir(p, l, dstPtr, cap) {
      const dp = hostFs && hostFs.sysMktempDir ? hostFs.sysMktempDir(readStr(p, Number(l))) : null;
      if (!dp) return -16n;
      return writeBytesToDst(te.encode(dp), dstPtr, cap);
    },
    sys_dir_open(p, l) {
      const txt = hostFs && hostFs.fsListDir ? hostFs.fsListDir(readStr(p, Number(l))) : null;
      if (txt === null || txt === undefined) return -1n;
      const h = nextSysDir++;
      sysDirs.set(h, { items: txt.length > 0 ? txt.split('\n') : [], idx: 0 });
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
    time_monotonic_ns() {
      if (typeof process !== 'undefined' && process.hrtime && typeof process.hrtime.bigint === 'function') return process.hrtime.bigint();
      return BigInt(Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) * 1000000));
    },
    time_epoch_ns() { return BigInt(Date.now()) * 1000000n; },
    time_sleep_ms() {},
    time_utc_offset_sec() { return BigInt(-new Date().getTimezoneOffset() * 60); },
    proc_cwd_buf(dstPtr, cap) { return writeBytesToDst(te.encode(getCwd ? getCwd() : '/'), dstPtr, cap); },
    proc_entry_path_buf(dstPtr, cap) {
      const p = getEntryPath ? getEntryPath() : ((getCwd ? getCwd() : '/project') + '/playground.lts');
      return writeBytesToDst(te.encode(p), dstPtr, cap);
    },
    proc_exec_path_buf(dstPtr, cap) { return writeBytesToDst(te.encode(getExecPath ? getExecPath() : '/usr/bin/lite'), dstPtr, cap); },
    proc_env_get_buf(np, nl, dstPtr, cap) {
      const val = getEnv ? getEnv(readStr(np, Number(nl))) : undefined;
      if (val === undefined || val === null) return -1n;
      return writeBytesToDst(te.encode(String(val)), dstPtr, cap);
    },
    proc_last_stdout_buf() { return 0n; },
    proc_last_stderr_buf() { return 0n; },
    proc_last_err_buf(dstPtr, cap) { return writeBytesToDst(te.encode('process execution unsupported in wasm runtime'), dstPtr, cap); },
    pool_cpu_count() { return 1n; },
    host_surf_open(tp, tl, w, h) {
      const sw = Math.max(1, Number(w) | 0), sh = Math.max(1, Number(h) | 0);
      const id = nextSurfH++;
      lastSurfH = id;
      surfaces.set(id, { w: sw, h: sh, title: readStr(tp, Number(tl)) || 'Lite', pixels: new Uint8Array(sw * sh * 4), open: true, fullscreen: false, px: 0, py: 0, pdown: false, events: [], wheelDelta: 0, dtMs: 16, runRegistered: false });
      return id;
    },
    host_surf_resize(h, w, h2) {
      const s = getSurf(h);
      if (!s) return;
      const nw = Math.max(1, Number(w) | 0), nh = Math.max(1, Number(h2) | 0);
      s.w = nw; s.h = nh; s.pixels = new Uint8Array(nw * nh * 4);
    },
    host_surf_present_rgba(h, rgbaPtr, w, h2) {
      const s = getSurf(h);
      if (!s) return;
      const nw = Math.max(1, Number(w) | 0), nh = Math.max(1, Number(h2) | 0), byteLen = nw * nh * 4;
      const ptr = Number(rgbaPtr) >>> 0, memU8 = u8();
      if (ptr + byteLen > memU8.length) return;
      if (s.w !== nw || s.h !== nh || s.pixels.length !== byteLen) { s.w = nw; s.h = nh; s.pixels = new Uint8Array(byteLen); }
      s.pixels.set(memU8.subarray(ptr, ptr + byteLen));
    },
    host_surf_poll(h, dstPtr, cap) {
      const s = getSurf(h), c = Math.max(0, Number(cap)), base = Number(dstPtr) >>> 0, m = getMem();
      if (!s || c < 48 || base === 0 || !m || base + 48 > m.buffer.byteLength) return 0n;
      const dv = new DataView(m.buffer), memU8 = u8();
      dv.setUint32(base + 0, ((s.open ? 1 : 0) | (s.pdown ? 2 : 0) | (s.fullscreen ? 4 : 0)) >>> 0, true);
      dv.setInt32(base + 4, s.w | 0, true);
      dv.setInt32(base + 8, s.h | 0, true);
      dv.setInt32(base + 12, s.dtMs | 0, true);
      dv.setFloat64(base + 16, s.px, true);
      dv.setFloat64(base + 24, s.py, true);
      dv.setFloat64(base + 32, s.wheelDelta, true);
      let pos = 48, evCount = 0;
      for (let i = 0; i < s.events.length; i += 1) {
        const [kind, key] = s.events[i], kb = te.encode(key), kl = Math.min(255, kb.length);
        if (pos + 2 + kl > c || base + pos + 2 + kl > memU8.length) break;
        memU8[base + pos] = kind & 0xff;
        memU8[base + pos + 1] = kl & 0xff;
        if (kl > 0) memU8.set(kb.subarray(0, kl), base + pos + 2);
        pos += 2 + kl; evCount += 1;
      }
      dv.setUint32(base + 40, evCount >>> 0, true);
      dv.setUint32(base + 44, 0, true);
      s.events.length = 0; s.wheelDelta = 0;
      return BigInt(pos);
    },
    host_surf_close(h) { const s = getSurf(h); if (s && !(inStart && s.runRegistered)) s.open = false; },
    host_audio_tone(freq, durMs, vol) {
      const f = Number(freq), d = Number(durMs), v = Number(vol);
      if (f >= 20 && f <= 20000 && d > 0 && d <= 3000 && v > 0 && v <= 100) surfTones.push(f, d, v);
    },
    host_surf_run_register(h) {
      const bid = BigInt(h), s = getSurf(bid);
      if (s) s.runRegistered = true;
      registeredRunHandle = bid;
      return interactiveSurface ? 1 : 0;
    },
  };
}

/** Temporary pre-promote shims for the 5 legacy imports in tracked `bootstrap/compiler.wasm` ONLY.
    TODO(post-73.3-promote): delete this helper once `bootstrap/compiler.wasm` is re-promoted on Wave 073. */
export function attachLegacyCompilerShims(liteHost, opts) {
  const { getMem, getAlloc, getCwd, getEnv } = opts;
  let lastEnv = '';
  const putStr = (str) => {
    if (!str) return [0, 0];
    const raw = te.encode(str), m = getMem(), allocFn = getAlloc();
    if (!raw.length || !m || typeof allocFn !== 'function') return [0, 0];
    const ptr = Number(allocFn(raw.length)) >>> 0;
    new Uint8Array(m.buffer, ptr, raw.length).set(raw);
    return [ptr, raw.length | 0];
  };
  return Object.assign(liteHost, {
    proc_cwd() { return putStr(getCwd ? getCwd() : '/'); },
    proc_exec_path() { return putStr('/usr/bin/lite'); },
    proc_entry_path() { return putStr(''); },
    time_local_date() { return putStr('1970-01-01'); },
    proc_env_get_found(p, l) {
      const m = getMem();
      const k = m ? td.decode(new Uint8Array(m.buffer, Number(p) >>> 0, Number(l) >>> 0)) : '';
      const val = getEnv ? getEnv(k) : undefined;
      if (val === undefined || val === null) { lastEnv = ''; return 0; }
      lastEnv = String(val);
      return 1;
    },
    proc_env_get_val() { return putStr(lastEnv); },
    float_to_text(v) { return putStr(v === 0 ? '0' : String(v)); },
    float32_to_text(v) {
      if (v === 0) return putStr('0');
      if (!Number.isFinite(v)) return putStr(String(v));
      const f = Math.fround(v);
      for (let p = 1; p <= 9; p += 1) { const d = Number(f.toPrecision(p)); if (Math.fround(d) === f) return putStr(String(d)); }
      return putStr(String(f));
    },
  });
}
