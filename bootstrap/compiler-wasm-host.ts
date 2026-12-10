#!/usr/bin/env node
// Host runtime adapters (Node FS CLI + browser-worker-compatible in-memory Virtual FS) for self-hosted `compiler.wasm`.

const te = new TextEncoder();
const td = new TextDecoder();

function mapNodeErrCode(err) {
  const c = err && err.code ? String(err.code) : "";
  switch (c) {
    case "ENOENT": return -1;
    case "EACCES": case "EPERM": return -2;
    case "EEXIST": return -3;
    case "EAGAIN": case "EWOULDBLOCK": case "EINPROGRESS": return -4;
    case "EINTR": return -5;
    case "EINVAL": case "EBADF": case "ERANGE": case "ENAMETOOLONG": return -6;
    case "EPIPE": case "ECONNRESET": return -7;
    case "ETIMEDOUT": return -8;
    case "EISDIR": return -9;
    case "ENOTDIR": return -10;
    case "ENOTEMPTY": return -11;
    case "ECONNREFUSED": return -12;
    case "EADDRINUSE": return -13;
    case "ENOSYS": case "ENOTSUP": case "EOPNOTSUPP": return -14;
    default: return -16;
  }
}

class WasmExit extends Error {
  constructor(code, panicMsg = "") {
    super(panicMsg || `exit:${code}`);
    this.code = code | 0;
    this.panicMsg = panicMsg;
  }
}

export function normalizePosix(cwd, raw) {
  const base = !raw || !raw.startsWith("/") ? (cwd || "/") + "/" + (raw || "") : raw;
  const parts = base.split("/");
  const out = [];
  for (const p of parts) {
    if (!p || p === ".") continue;
    if (p === "..") {
      if (out.length > 0) out.pop();
    } else {
      out.push(p);
    }
  }
  return "/" + out.join("/");
}

/** Pure in-memory Virtual FS host (zero Node/OS imports at call time; browser Web Worker safe). */
export function createVirtualFsHost({ files = {}, args = ["compiler.wasm"], cwd = "/workspace", env = {}, stdin = "" } = {}) {
  const normCwd = normalizePosix("/", cwd);
  const fileMap = new Map();
  const dirSet = new Set(["/", normCwd]);
  const addParentDirs = (p) => {
    let cur = p;
    while (cur.length > 1) {
      const idx = cur.lastIndexOf("/");
      cur = idx <= 0 ? "/" : cur.slice(0, idx);
      dirSet.add(cur);
    }
  };
  const entries = files instanceof Map ? Array.from(files.entries()) : Object.entries(files);
  for (const [k, v] of entries) {
    const np = normalizePosix(normCwd, k);
    const bytes = typeof v === "string" ? te.encode(v) : (v instanceof Uint8Array ? new Uint8Array(v) : new Uint8Array(0));
    fileMap.set(np, bytes);
    addParentDirs(np);
  }
  const fds = new Map();
  let nextFd = 3;
  let tmpDirSeq = 1;
  const stdinBytes = typeof stdin === "string" ? te.encode(stdin) : new Uint8Array(stdin || 0);
  let stdinPos = 0;

  return {
    args: Array.isArray(args) ? args.map(String) : ["compiler.wasm"],
    cwd: normCwd,
    env,
    readStdin(cap) {
      if (stdinPos >= stdinBytes.length) return new Uint8Array(0);
      const take = Math.min(cap >>> 0, stdinBytes.length - stdinPos);
      const slice = stdinBytes.subarray(stdinPos, stdinPos + take);
      stdinPos += take;
      return slice;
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
      addParentDirs(np);
      const existing = mode === 2 ? fileMap.get(np) : undefined;
      const chunks = existing ? [existing] : [];
      const fd = nextFd++;
      fds.set(fd, { path: np, mode, chunks });
      return fd;
    },
    fsRead(fd, cap) {
      if (fd === 0) {
        if (stdinPos >= stdinBytes.length) return new Uint8Array(0);
        const take = Math.min(cap >>> 0, stdinBytes.length - stdinPos);
        const slice = stdinBytes.subarray(stdinPos, stdinPos + take);
        stdinPos += take;
        return slice;
      }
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
      }
      return 0;
    },
    fsKind(p) {
      const np = normalizePosix(normCwd, p);
      if (fileMap.has(np)) return 1;
      if (dirSet.has(np)) return 2;
      const pref = np === "/" ? "/" : np + "/";
      for (const k of fileMap.keys()) {
        if (k.startsWith(pref)) return 2;
      }
      return 0;
    },
    fsListDir(p) {
      const np = normalizePosix(normCwd, p);
      const pref = np === "/" ? "/" : np + "/";
      const out = new Set();
      let found = dirSet.has(np);
      for (const k of fileMap.keys()) {
        if (k.startsWith(pref)) {
          found = true;
          const rest = k.slice(pref.length);
          if (!rest) continue;
          const sl = rest.indexOf("/");
          out.add(sl >= 0 ? rest.slice(0, sl) : rest);
        }
      }
      for (const d of dirSet) {
        if (d.startsWith(pref)) {
          const rest = d.slice(pref.length);
          if (!rest) continue;
          const sl = rest.indexOf("/");
          out.add(sl >= 0 ? rest.slice(0, sl) : rest);
        }
      }
      return found ? Array.from(out).sort().join("\n") : null;
    },
    fsRealpath(p) {
      const np = normalizePosix(normCwd, p);
      return this.fsKind(np) !== 0 ? np : null;
    },
    fsMkdir(p) {
      const np = normalizePosix(normCwd, p);
      dirSet.add(np);
      addParentDirs(np);
      return 0;
    },
    fsRemove(p) {
      const np = normalizePosix(normCwd, p);
      fileMap.delete(np);
      dirSet.delete(np);
      const pref = np === "/" ? "/" : np + "/";
      for (const k of Array.from(fileMap.keys())) { if (k.startsWith(pref)) fileMap.delete(k); }
      for (const d of Array.from(dirSet)) { if (d.startsWith(pref)) dirSet.delete(d); }
      return 0;
    },
    fsReadBytes(p) {
      const np = normalizePosix(normCwd, p);
      return fileMap.get(np) || null;
    },
    fsWriteBytes(p, bytes) {
      const np = normalizePosix(normCwd, p);
      addParentDirs(np);
      fileMap.set(np, bytes instanceof Uint8Array ? new Uint8Array(bytes) : new Uint8Array(bytes || 0));
      return { ok: true, err: "" };
    },
    fsCopy(src, dst) {
      const ns = normalizePosix(normCwd, src);
      const nd = normalizePosix(normCwd, dst);
      const data = fileMap.get(ns);
      if (!data) return { ok: false, err: `ENOENT: ${src}` };
      addParentDirs(nd);
      fileMap.set(nd, new Uint8Array(data));
      return { ok: true, err: "" };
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
      const exists = fileMap.has(np);
      if (dirSet.has(np)) return -9;
      if (wantCreateNew && exists) return -3;
      if (!exists) {
        if (!wantCreate && !wantCreateNew) return -1;
        addParentDirs(np);
        fileMap.set(np, new Uint8Array(0));
      } else if (wantTrunc && wantWrite) {
        fileMap.set(np, new Uint8Array(0));
      }
      const cur = fileMap.get(np) || new Uint8Array(0);
      const buf = new Uint8Array(cur);
      const fd = nextFd++;
      fds.set(fd, { path: np, sys: true, flags, buf, pos: wantAppend ? buf.length : 0 });
      return fd;
    },
    sysRead(fd, cap) {
      if (fd === 0) return this.readStdin(cap);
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
      if (st.sys && (st.flags & 2) !== 0) fileMap.set(st.path, new Uint8Array(st.buf));
      fds.delete(fd);
      return 0;
    },
    sysStat(p) {
      const np = normalizePosix(normCwd, p);
      if (fileMap.has(np)) return { kind: 1, size: fileMap.get(np).length, mtimeNs: 0 };
      if (this.fsKind(np) === 2) return { kind: 2, size: 0, mtimeNs: 0 };
      return { kind: -1, size: 0, mtimeNs: 0 };
    },
    sysMkdir(p, recursive) {
      const np = normalizePosix(normCwd, p);
      if (fileMap.has(np)) return -3;
      if (!recursive && dirSet.has(np)) return -3;
      dirSet.add(np);
      addParentDirs(np);
      return 0;
    },
    sysRemove(p, recursive) {
      const np = normalizePosix(normCwd, p);
      const k = this.fsKind(np);
      if (k === 0) return recursive ? 0 : -1;
      if (!recursive && k === 2) {
        const items = this.fsListDir(np);
        if (items && items.length > 0) return -11;
      }
      return this.fsRemove(np);
    },
    sysMktempDir(prefix) {
      const safe = String(prefix || "lt-").replace(/[^a-zA-Z0-9._-]/g, "_") || "lt-";
      const dp = "/tmp/" + safe + (tmpDirSeq++);
      this.fsMkdir(dp);
      return dp;
    },
  };
}

/** Node.js host filesystem adapter for `compiler.wasm`. */
export async function createNodeFsHost({ args = ["compiler.wasm"], cwd = process.cwd(), env = process.env, stdin = new Uint8Array(0) } = {}) {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const stdinBytes = typeof stdin === "string" ? te.encode(stdin) : new Uint8Array(stdin || 0);
  let stdinPos = 0;
  const openFds = new Set();
  const fdPositions = new Map();
  const os = await import("node:os");

  return {
    args: Array.isArray(args) ? args.map(String) : ["compiler.wasm"],
    cwd: path.resolve(cwd),
    env,
    readStdin(cap) {
      if (stdinPos >= stdinBytes.length) return new Uint8Array(0);
      const take = Math.min(cap >>> 0, stdinBytes.length - stdinPos);
      const slice = stdinBytes.subarray(stdinPos, stdinPos + take);
      stdinPos += take;
      return slice;
    },
    fsOpen(p, mode) {
      const resolved = path.resolve(cwd, p);
      try {
        const flags = mode === 0 ? "r" : (mode === 2 ? "a" : "w");
        const fd = fs.openSync(resolved, flags);
        openFds.add(fd);
        return fd;
      } catch {
        return -1;
      }
    },
    fsRead(fd, cap) {
      if (fd === 0) return this.readStdin(cap);
      try {
        const buf = Buffer.allocUnsafe(cap >>> 0);
        const n = fs.readSync(fd, buf, 0, buf.length, null);
        return new Uint8Array(buf.buffer, buf.byteOffset, n);
      } catch {
        return null;
      }
    },
    fsWrite(fd, bytes) {
      try {
        return fs.writeSync(fd, bytes);
      } catch {
        return -1;
      }
    },
    fsClose(fd) {
      try {
        if (openFds.has(fd)) { fs.closeSync(fd); openFds.delete(fd); }
        return 0;
      } catch {
        return -1;
      }
    },
    fsKind(p) {
      try {
        const st = fs.statSync(path.resolve(cwd, p));
        if (st.isFile()) return 1;
        if (st.isDirectory()) return 2;
        return 3;
      } catch {
        return 0;
      }
    },
    fsListDir(p) {
      try {
        return fs.readdirSync(path.resolve(cwd, p)).filter((n) => n !== "." && n !== "..").sort().join("\n");
      } catch {
        return null;
      }
    },
    fsRealpath(p) {
      try {
        return fs.realpathSync(path.resolve(cwd, p));
      } catch {
        return null;
      }
    },
    fsMkdir(p) {
      try {
        fs.mkdirSync(path.resolve(cwd, p), { recursive: true });
        return 0;
      } catch {
        return -1;
      }
    },
    fsRemove(p) {
      try {
        fs.rmSync(path.resolve(cwd, p), { recursive: true, force: true });
        return 0;
      } catch {
        return -1;
      }
    },
    fsReadBytes(p) {
      try {
        const buf = fs.readFileSync(path.resolve(cwd, p));
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      } catch {
        return null;
      }
    },
    fsWriteBytes(p, bytes) {
      try {
        const resolved = path.resolve(cwd, p);
        fs.mkdirSync(path.dirname(resolved), { recursive: true });
        fs.writeFileSync(resolved, bytes);
        return { ok: true, err: "" };
      } catch (e) {
        return { ok: false, err: String(e?.message || e) };
      }
    },
    fsCopy(src, dst) {
      try {
        const rs = path.resolve(cwd, src);
        const rd = path.resolve(cwd, dst);
        fs.mkdirSync(path.dirname(rd), { recursive: true });
        fs.copyFileSync(rs, rd);
        return { ok: true, err: "" };
      } catch (e) {
        return { ok: false, err: String(e?.message || e) };
      }
    },
    sysOpen(p, flags, mode) {
      const resolved = path.resolve(cwd, p);
      try {
        const C = fs.constants;
        let of = 0;
        if ((flags & 3) === 3) of = C.O_RDWR;
        else if (flags & 2) of = C.O_WRONLY;
        else of = C.O_RDONLY;
        if (flags & 4) of |= C.O_CREAT;
        if (flags & 8) of |= C.O_TRUNC;
        if (flags & 16) of |= C.O_APPEND;
        if (flags & 32) of |= C.O_CREAT | C.O_EXCL;
        const fd = fs.openSync(resolved, of, mode > 0 ? mode : 0o644);
        openFds.add(fd);
        const st = (flags & 16) !== 0 ? fs.fstatSync(fd) : null;
        fdPositions.set(fd, st ? st.size : 0);
        return fd;
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysRead(fd, cap) {
      if (fd === 0) return this.readStdin(cap);
      try {
        const pos = fdPositions.has(fd) ? fdPositions.get(fd) : null;
        const buf = Buffer.allocUnsafe(cap >>> 0);
        const n = fs.readSync(fd, buf, 0, buf.length, pos);
        if (pos !== null) fdPositions.set(fd, pos + n);
        return new Uint8Array(buf.buffer, buf.byteOffset, n);
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysWrite(fd, bytes) {
      try {
        const pos = fdPositions.has(fd) ? fdPositions.get(fd) : null;
        const n = fs.writeSync(fd, bytes, 0, bytes.length, pos);
        if (pos !== null) fdPositions.set(fd, pos + n);
        return n;
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysSeek(fd, offset, whence) {
      try {
        const cur = fdPositions.get(fd) || 0;
        let next = offset;
        if (whence === 1) next = cur + offset;
        else if (whence === 2) next = fs.fstatSync(fd).size + offset;
        if (next < 0) return -6;
        fdPositions.set(fd, next);
        return next;
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysClose(fd) {
      try {
        if (openFds.has(fd)) { fs.closeSync(fd); openFds.delete(fd); }
        fdPositions.delete(fd);
        return 0;
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysStat(p) {
      try {
        const st = fs.statSync(path.resolve(cwd, p));
        const kind = st.isFile() ? 1 : (st.isDirectory() ? 2 : 4);
        return { kind, size: st.size, mtimeNs: Math.round(st.mtimeMs * 1000000) };
      } catch (e) {
        return { kind: mapNodeErrCode(e), size: 0, mtimeNs: 0 };
      }
    },
    sysMkdir(p, recursive) {
      try {
        fs.mkdirSync(path.resolve(cwd, p), { recursive: Boolean(recursive) });
        return 0;
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysRemove(p, recursive) {
      const resolved = path.resolve(cwd, p);
      try {
        if (recursive) {
          fs.rmSync(resolved, { recursive: true, force: true });
          return 0;
        }
        const st = fs.lstatSync(resolved);
        if (st.isDirectory()) fs.rmdirSync(resolved);
        else fs.unlinkSync(resolved);
        return 0;
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysSymlink(target, link) {
      try {
        fs.symlinkSync(target, path.resolve(cwd, link));
        return 0;
      } catch (e) {
        return mapNodeErrCode(e);
      }
    },
    sysMktempDir(prefix) {
      try {
        const pfx = path.join(os.tmpdir(), String(prefix || "lt-"));
        return fs.mkdtempSync(pfx);
      } catch {
        return null;
      }
    },
  };
}

/** Instantiates and runs `compiler.wasm` against either Node FS or Virtual FS host. */
export async function runCompilerWasm(wasmSource, host) {
  let mem = null;
  let allocFn = null;
  const u8 = () => new Uint8Array(mem.buffer);
  const dv = () => new DataView(mem.buffer);
  const readStr = (ptr, len) => td.decode(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)));
  const writeBytes = (outPtr, outCap, srcBytes) => {
    const cap = outCap >>> 0;
    const p = outPtr >>> 0;
    if (srcBytes.length <= cap) u8().set(srcBytes, p);
    return srcBytes.length | 0;
  };
  const allocString = (str) => {
    if (!str || str.length === 0) return [0, 0];
    const raw = te.encode(str);
    if (raw.length === 0) return [0, 0];
    if (!mem || typeof allocFn !== "function") return [0, 0];
    const ptr = Number(allocFn(raw.length)) >>> 0;
    u8().set(raw, ptr);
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

  const handles = [null];
  const allocHandle = (v) => { handles.push(v); return (handles.length - 1) | 0; };
  const getHandle = (h, fallback) => {
    const idx = Number(h) >>> 0;
    return idx > 0 && idx < handles.length ? handles[idx] : fallback;
  };

  const outChunks = [];
  const errChunks = [];
  let panicMsg = "";
  const encodedArgs = (host.args || ["compiler.wasm"]).map((a) => te.encode(String(a) + "\0"));
  let totalArgBytes = 0;
  for (const b of encodedArgs) totalArgBytes += b.length;

  const sysDirs = new Map();
  let nextSysDirH = 1;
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
  const liteHost = {
    sys_fd_read(fd, dstPtr, cap) {
      const f = Number(fd), c = Math.max(0, Number(cap));
      if (c <= 0) return 0n;
      const res = host.sysRead ? host.sysRead(f, c) : (f === 0 && host.readStdin ? host.readStdin(c) : -14);
      if (typeof res === "number") return BigInt(res);
      if (!res) return -16n;
      if (res.length > 0 && (dstPtr >>> 0) > 0) u8().set(res, dstPtr >>> 0);
      return BigInt(res.length);
    },
    sys_fd_write(fd, srcPtr, len) {
      const f = Number(fd), n = Math.max(0, Number(len));
      if (n <= 0) return 0n;
      const copy = new Uint8Array(u8().subarray(srcPtr >>> 0, (srcPtr >>> 0) + n));
      if (f === 1) { outChunks.push(copy); return BigInt(n); }
      if (f === 2) { errChunks.push(copy); return BigInt(n); }
      if (host.sysWrite) return BigInt(host.sysWrite(f, copy));
      return -14n;
    },
    sys_fd_flush(fd) {
      const f = Number(fd);
      if (f === 1 || f === 2) return 0n;
      return 0n;
    },
    sys_fd_seek(fd, off, whence) {
      if (host.sysSeek) return BigInt(host.sysSeek(Number(fd), Number(off), Number(whence)));
      return -14n;
    },
    sys_fd_close(fd) {
      const f = Number(fd);
      if (f <= 2) return 0n;
      if (host.sysClose) return BigInt(host.sysClose(f));
      return 0n;
    },
    sys_fd_set_nonblock() { return 0n; },
    sys_fs_open(p, l, flags, mode) {
      const pathStr = readStr(p, Number(l));
      if (host.sysOpen) return BigInt(host.sysOpen(pathStr, Number(flags), Number(mode)));
      return -14n;
    },
    sys_fs_stat(p, l, outSizePtr, outMtimePtr) {
      const pathStr = readStr(p, Number(l));
      const st = host.sysStat ? host.sysStat(pathStr) : { kind: -14, size: 0, mtimeNs: 0 };
      if (st.kind < 0) return BigInt(st.kind);
      const dv = new DataView(mem.buffer);
      if ((outSizePtr >>> 0) > 0) dv.setBigInt64(outSizePtr >>> 0, BigInt(st.size || 0), true);
      if ((outMtimePtr >>> 0) > 0) dv.setBigInt64(outMtimePtr >>> 0, BigInt(st.mtimeNs || 0), true);
      return BigInt(st.kind);
    },
    sys_fs_mkdir(p, l, rec) {
      const pathStr = readStr(p, Number(l));
      if (host.sysMkdir) return BigInt(host.sysMkdir(pathStr, Number(rec) !== 0));
      return host.fsMkdir && host.fsMkdir(pathStr) === 0 ? 0n : -16n;
    },
    sys_fs_remove(p, l, rec) {
      const pathStr = readStr(p, Number(l));
      if (host.sysRemove) return BigInt(host.sysRemove(pathStr, Number(rec) !== 0));
      return host.fsRemove && host.fsRemove(pathStr) === 0 ? 0n : -16n;
    },
    sys_fs_symlink(tp, tl, lp, ll) {
      if (host.sysSymlink) return BigInt(host.sysSymlink(readStr(tp, Number(tl)), readStr(lp, Number(ll))));
      return -14n;
    },
    sys_fs_realpath(p, l, dstPtr, cap) {
      const rp = host.fsRealpath ? host.fsRealpath(readStr(p, Number(l))) : null;
      if (!rp) return -1n;
      return writeBytesToDst(te.encode(rp), dstPtr, cap);
    },
    sys_fs_mktemp_dir(p, l, dstPtr, cap) {
      const dp = host.sysMktempDir ? host.sysMktempDir(readStr(p, Number(l))) : null;
      if (!dp) return -16n;
      return writeBytesToDst(te.encode(dp), dstPtr, cap);
    },
    sys_dir_open(p, l) {
      const txt = host.fsListDir ? host.fsListDir(readStr(p, Number(l))) : null;
      if (txt === null || txt === undefined) return -1n;
      const items = txt.length > 0 ? txt.split("\n") : [];
      const h = nextSysDirH++;
      sysDirs.set(h, { items, idx: 0 });
      return BigInt(h);
    },
    sys_dir_next(h, dstPtr, cap) {
      const d = sysDirs.get(Number(h));
      if (!d) return -6n;
      if (d.idx >= d.items.length) return 0n;
      const name = d.items[d.idx++];
      return writeBytesToDst(te.encode(name), dstPtr, cap);
    },
    sys_dir_close(h) {
      sysDirs.delete(Number(h));
      return 0n;
    },
    sys_net_tcp_connect() { return -14n; },
    sys_net_tcp_listen() { return -14n; },
    sys_net_tcp_accept() { return -14n; },
    sys_net_udp_bind() { return -14n; },
    sys_net_local_port() { return -14n; },
    sys_poll_wait() { return 0n; },
    sys_arg_count() {
      const a = Array.isArray(host.args) ? host.args.slice(1) : [];
      return BigInt(a.length);
    },
    sys_arg_at(idx, dstPtr, cap) {
      const a = Array.isArray(host.args) ? host.args.slice(1).map((x) => String(x)) : [];
      const i = Number(idx);
      if (i < 0 || i >= a.length) return -1n;
      return writeBytesToDst(te.encode(a[i]), dstPtr, cap);
    },
    sys_exit(code) { throw new WasmExit(Number(code)); },
    crypto_random_fill(dstPtr, count) {
      const n = Math.max(0, Number(count));
      if (n === 0) return;
      const csprng = globalThis.crypto;
      if (!csprng || typeof csprng.getRandomValues !== "function") {
        throw new Error("CSPRNG unavailable: globalThis.crypto.getRandomValues is required");
      }
      const memU8 = u8();
      const base = dstPtr >>> 0;
      for (let off = 0; off < n; off += 65536) {
        const take = Math.min(65536, n - off);
        csprng.getRandomValues(memU8.subarray(base + off, base + off + take));
      }
    },
    time_monotonic_ns() {
      return typeof process !== "undefined" && process.hrtime && typeof process.hrtime.bigint === "function"
        ? process.hrtime.bigint()
        : BigInt(Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) * 1000000));
    },
    time_epoch_ns() { return BigInt(Date.now()) * 1000000n; },
    time_sleep_ms() {},
    time_local_date() {
      const d = new Date();
      const y = String(d.getFullYear()).padStart(4, "0");
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return allocString(y + "-" + m + "-" + day);
    },
    proc_cwd() { return allocConstString(host.cwd || "/"); },
    proc_env_get_found(p, l) {
      const k = readStr(p, l);
      const val = host.env && Object.prototype.hasOwnProperty.call(host.env, k) ? host.env[k] : process.env[k];
      if (val === undefined || val === null) { host._lastEnvVal = ""; return 0; }
      host._lastEnvVal = String(val);
      return 1;
    },
    proc_env_get_val() { return allocString(host._lastEnvVal || ""); },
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
    surf_open() { return 1n; },
    surf_close() {},
    surf_present() {},
    surf_resize() {},
    surf_set_target_fps() {},
    surf_set_fullscreen() {},
    surf_clear() {},
    surf_set_clip() {},
    surf_clear_clip() {},
    surf_fill_rect() {},
    surf_stroke_rect() {},
    surf_fill_circle() {},
    surf_stroke_line() {},
    surf_draw_text() {},
    surf_fill_triangle() {},
    surf_play_tone() {},
    surf_poll_open() { return 0; },
    surf_poll_width() { return 0n; },
    surf_poll_height() { return 0n; },
    surf_poll_px() { return 0; },
    surf_poll_py() { return 0; },
    surf_poll_pdown() { return 0; },
    surf_poll_key() { return [0, 0]; },
    surf_poll_dt() { return 16n; },
    surf_run_register() { return 0; },
    surf_is_key_down() { return 0; },
    surf_is_key_pressed() { return 0; },
    surf_is_key_released() { return 0; },
    surf_is_ptr_pressed() { return 0; },
    surf_is_ptr_released() { return 0; },
    surf_wheel_delta() { return 0; },
    surf_blit() {},
    surf_blit_scaled() {},
    tex_create() { return 1n; },
    tex_set_pixel() {},
    tex_destroy() {},
    surf_capture() { return 0; },
    surf_noop() {},
    surf_scratch_mark() { return 0n; },
    surf_scratch_rewind() {},
    vm_arena_create(cap) {
      const n = Number(cap);
      if (!(n > 0)) return 0n;
      return allocHandle(new Uint8Array(n));
    },
    vm_arena_write_byte(h, off, val) {
      const buf = getHandle(h, null);
      const o = Number(off);
      if (!buf || o < 0 || o >= buf.length) return 0;
      buf[o] = Number(val) & 0xff;
      return 1;
    },
    vm_arena_read_byte(h, off) {
      const buf = getHandle(h, null);
      const o = Number(off);
      if (!buf || o < 0 || o >= buf.length) return -1n;
      return BigInt(buf[o]);
    },
    vm_arena_write_i32(h, off, val) {
      const buf = getHandle(h, null);
      const o = Number(off);
      if (!buf || o < 0 || o + 4 > buf.length) return 0;
      new DataView(buf.buffer, buf.byteOffset, buf.byteLength).setInt32(o, Number(val) | 0, true);
      return 1;
    },
    vm_arena_read_i32(h, off) {
      const buf = getHandle(h, null);
      const o = Number(off);
      if (!buf || o < 0 || o + 4 > buf.length) return 0n;
      return BigInt(new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getInt32(o, true));
    },
    vm_arena_reset(h) {
      const buf = getHandle(h, null);
      if (buf) buf.fill(0);
    },
    vm_arena_destroy() {},
  };

  const mod = wasmSource instanceof WebAssembly.Module ? wasmSource : await WebAssembly.compile(wasmSource);
  const inst = await WebAssembly.instantiate(mod, {
    lite_host: liteHost,
    env: {
      lt_wasm_write(fd, ptr, len) {
        const copy = new Uint8Array(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)));
        if (fd === 2) errChunks.push(copy);
        else outChunks.push(copy);
        return len | 0;
      },
      lt_wasm_read(fd, ptr, cap) {
        if (fd !== 0) return 0;
        const data = host.readStdin(cap >>> 0);
        if (data.length > 0) u8().set(data, ptr >>> 0);
        return data.length | 0;
      },
      lt_wasm_exit(code) { throw new WasmExit(code | 0); },
      lt_wasm_panic(ptr, len) { panicMsg = readStr(ptr, len); errChunks.push(te.encode(panicMsg)); },
      lt_wasm_clock_ns(rt) {
        return rt ? BigInt(Date.now()) * 1000000n : (typeof process !== "undefined" && process.hrtime ? process.hrtime.bigint() : BigInt(Math.round(performance.now() * 1000000)));
      },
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
        for (let i = 0; i < encodedArgs.length; i++) {
          const b = encodedArgs[i];
          const addr = (bufPtr >>> 0) + off;
          v.setUint32((argvPtr >>> 0) + i * 4, addr >>> 0, true);
          m.set(b, addr);
          off += b.length;
        }
        return 0;
      },
      lt_wasm_fs_open(pPtr, pLen, mode) { return host.fsOpen(readStr(pPtr, pLen), mode | 0) | 0; },
      lt_wasm_fs_read(fd, bufPtr, cap) {
        const data = host.fsRead(fd | 0, cap >>> 0);
        if (!data) return -1;
        if (data.length > 0) u8().set(data, bufPtr >>> 0);
        return data.length | 0;
      },
      lt_wasm_fs_write(fd, bufPtr, len) {
        return host.fsWrite(fd | 0, u8().subarray(bufPtr >>> 0, (bufPtr >>> 0) + (len >>> 0))) | 0;
      },
      lt_wasm_fs_close(fd) { return host.fsClose(fd | 0) | 0; },
      lt_wasm_fs_kind(pPtr, pLen) { return host.fsKind(readStr(pPtr, pLen)) | 0; },
      lt_wasm_fs_list_dir(pPtr, pLen, outPtr, outCap) {
        const text = host.fsListDir(readStr(pPtr, pLen));
        if (text === null) return -1;
        return writeBytes(outPtr, outCap, te.encode(text));
      },
      lt_wasm_fs_realpath(pPtr, pLen, outPtr, outCap) {
        const rp = host.fsRealpath(readStr(pPtr, pLen));
        if (rp === null) return -1;
        return writeBytes(outPtr, outCap, te.encode(rp));
      },
      lt_wasm_fs_mkdir(pPtr, pLen) { return host.fsMkdir(readStr(pPtr, pLen)) | 0; },
      lt_wasm_fs_remove(pPtr, pLen) { return host.fsRemove(readStr(pPtr, pLen)) | 0; },
      lt_wasm_proc_cwd(outPtr, outCap) { return writeBytes(outPtr, outCap, te.encode(host.cwd || "/")); },
      lt_wasm_proc_env(nPtr, nLen, outPtr, outCap) {
        const name = readStr(nPtr, nLen);
        const val = host.env ? host.env[name] : undefined;
        if (val === undefined || val === null) return -1;
        return writeBytes(outPtr, outCap, te.encode(String(val)));
      },
    },
  });
  mem = inst.exports.memory;
  allocFn = inst.exports.__lite_alloc || null;

  let exitCode = 0;
  try {
    if (typeof inst.exports.lt_wasm_main === "function") {
      exitCode = inst.exports.lt_wasm_main() | 0;
    } else if (typeof inst.exports._start === "function") {
      const r = inst.exports._start();
      exitCode = typeof r === "number" ? (r | 0) : 0;
    }
  } catch (e) {
    if (e instanceof WasmExit) exitCode = e.code;
    else { exitCode = 1; if (!panicMsg) errChunks.push(te.encode(String(e?.stack || e))); }
  }
  const concat = (arr) => {
    let n = 0; for (const c of arr) n += c.length;
    const b = new Uint8Array(n); let o = 0;
    for (const c of arr) { b.set(c, o); o += c.length; }
    return td.decode(b);
  };
  return { exitCode, stdout: concat(outChunks), stderr: concat(errChunks) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fs = await import("node:fs");
  const wasmPath = process.argv[2];
  const args = process.argv.slice(3);
  if (!wasmPath) {
    console.error("Usage: compiler-wasm-host.ts <compiler.wasm> [args...]");
    process.exit(2);
  }
  const wasmBytes = fs.readFileSync(wasmPath);
  const host = await createNodeFsHost({ args: [wasmPath, ...args] });
  const res = await runCompilerWasm(wasmBytes, host);
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  process.exit(res.exitCode);
}
