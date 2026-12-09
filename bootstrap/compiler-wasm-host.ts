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
    for (let i = 0; i < 16; i++) w[i] = dvPad.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (let i = 0; i < 64; i++) {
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
  let hex = "";
  for (let i = 0; i < 8; i++) hex += h[i].toString(16).padStart(8, "0");
  return hex;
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
  const mkRef = (p, l) => {
    const n = l >>> 0;
    return n === 0 ? { p: 0, l: 0, s: "" } : { p: p >>> 0, l: n | 0, s: null };
  };
  const mkStrRef = (s) => (!s || s.length === 0 ? { p: 0, l: 0, s: "" } : { p: -1, l: 0, s: String(s) });
  const refStr = (r) => {
    if (!r) return "";
    if (r.s === null) r.s = readStr(r.p, r.l);
    return r.s;
  };
  const retRef = (r) => {
    if (!r || r.s === "") return [0, 0];
    if (r.p >= 0) return [r.p, r.l];
    const pair = allocString(r.s);
    r.p = pair[0];
    r.l = pair[1];
    return pair;
  };

  const strCache = new Array(8).fill(null);
  const getStrEntry = (ptr, len) => {
    const p = ptr >>> 0;
    const l = len >>> 0;
    if (l === 0) return { ptr: 0, len: 0, str: "", isAscii: true, cps: null };
    const slot = ((p >>> 3) ^ l) & 7;
    const c = strCache[slot];
    if (c && c.ptr === p && c.len === l) return c;
    const str = td.decode(u8().subarray(p, p + l));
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

  let usesNativeLists = false;
  const packSsoOrExt = (str) => {
    const raw = te.encode(String(str ?? ""));
    const n = raw.length;
    if (n === 0) return [0n, 0n];
    if (n <= 14) {
      let w0 = 0n;
      let w1 = BigInt(n) << 56n;
      for (let i = 0; i < n; i++) {
        if (i < 8) w0 |= BigInt(raw[i]) << BigInt(i * 8);
        else w1 |= BigInt(raw[i]) << BigInt((i - 8) * 8);
      }
      return [BigInt.asIntN(64, w0), BigInt.asIntN(64, w1)];
    }
    if (!mem || typeof allocFn !== "function") return [0n, 0n];
    const ptr = Number(allocFn(n + 1)) >>> 0;
    const mem8 = u8();
    mem8.set(raw, ptr);
    mem8[ptr + n] = 0;
    const w0 = BigInt.asIntN(64, (BigInt(n >>> 0) << 32n) | BigInt(ptr >>> 0));
    const w1 = BigInt.asIntN(64, (1n << 63n) | 0x7fffffffn);
    return [w0, w1];
  };
  const allocLinearListStr = (arr) => {
    if (!mem || typeof allocFn !== "function") return 0;
    const h = Number(allocFn(16)) >>> 0;
    const len = arr ? arr.length : 0;
    if (len === 0) return h;
    const data = Number(allocFn(len * 16)) >>> 0;
    const pairs = new Array(len);
    for (let i = 0; i < len; i++) pairs[i] = packSsoOrExt(arr[i]);
    const v = dv();
    v.setUint32(h + 0, data, true);
    v.setUint32(h + 4, len, true);
    v.setUint32(h + 8, len, true);
    v.setUint32(h + 12, 0, true);
    for (let i = 0; i < len; i++) {
      v.setBigInt64(data + i * 16, pairs[i][0], true);
      v.setBigInt64(data + i * 16 + 8, pairs[i][1], true);
    }
    return h;
  };
  const allocLinearListI64 = (nums) => {
    if (!mem || typeof allocFn !== "function") return 0;
    const h = Number(allocFn(16)) >>> 0;
    const len = nums ? nums.length : 0;
    if (len === 0) return h;
    const data = Number(allocFn(len * 8)) >>> 0;
    const v = dv();
    v.setUint32(h + 0, data, true);
    v.setUint32(h + 4, len, true);
    v.setUint32(h + 8, len, true);
    v.setUint32(h + 12, 0, true);
    for (let i = 0; i < len; i++) v.setBigInt64(data + i * 8, BigInt(nums[i]), true);
    return h;
  };
  const readLinearListI64 = (h) => {
    const ptr = Number(h) >>> 0;
    if (!ptr || !mem) return [];
    const v = dv();
    const data = v.getUint32(ptr + 0, true);
    const len = v.getUint32(ptr + 4, true);
    if (!data || !len) return [];
    const out = new Array(len);
    for (let i = 0; i < len; i++) out[i] = v.getBigInt64(data + i * 8, true);
    return out;
  };

  const handles = [null];
  const allocHandle = (v) => { handles.push(v); return (handles.length - 1) | 0; };
  const getHandle = (h, fallback) => {
    const idx = Number(h) >>> 0;
    return idx > 0 && idx < handles.length ? handles[idx] : fallback;
  };

  let stdinCache = null;
  const drainStdin = () => {
    if (stdinCache !== null) return stdinCache;
    const parts = [];
    while (true) {
      const ch = host.readStdin ? host.readStdin(65536) : new Uint8Array(0);
      if (!ch || ch.length === 0) break;
      parts.push(new Uint8Array(ch));
    }
    let tot = 0; for (const c of parts) tot += c.length;
    const merged = new Uint8Array(tot); let o = 0;
    for (const c of parts) { merged.set(c, o); o += c.length; }
    stdinCache = td.decode(merged);
    return stdinCache;
  };
  let stdinLines = null;
  let stdinLineIdx = 0;

  let lastFsBytes = null;
  let lastFsErr = "";
  let lastStrTxt = "";
  let lastStrErr = "";
  const outChunks = [];
  const errChunks = [];
  let panicMsg = "";
  const encodedArgs = (host.args || ["compiler.wasm"]).map((a) => te.encode(String(a) + "\0"));
  let totalArgBytes = 0;
  for (const b of encodedArgs) totalArgBytes += b.length;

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

  let lastDirItems: string[] = [];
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
    write_line_int(v) { outChunks.push(te.encode(String(v) + "\n")); },
    write_int(v) { outChunks.push(te.encode(String(v))); },
    write_line_float(v) { outChunks.push(te.encode(String(v) + "\n")); },
    write_float(v) { outChunks.push(te.encode(String(v))); },
    write_line_bool(v) { outChunks.push(te.encode((v ? "true" : "false") + "\n")); },
    write_bool(v) { outChunks.push(te.encode(v ? "true" : "false")); },
    write_line_str(p, l) { outChunks.push(te.encode(readStr(p, l) + "\n")); },
    write_str(p, l) { outChunks.push(new Uint8Array(u8().subarray(p >>> 0, (p >>> 0) + (l >>> 0)))); },
    error_line_str(p, l) { errChunks.push(te.encode(readStr(p, l) + "\n")); },
    read_all() { return allocString(drainStdin()); },
    read_line() {
      if (!stdinLines) stdinLines = drainStdin().split(/\r?\n/);
      return allocString(stdinLineIdx < stdinLines.length ? stdinLines[stdinLineIdx++] : "");
    },
    io_args() {
      const a = Array.isArray(host.args) ? host.args.slice(1).map((x) => String(x)) : [];
      return usesNativeLists ? allocLinearListStr(a) : allocHandle(a.map(mkStrRef));
    },
    io_arg_count() {
      const a = Array.isArray(host.args) ? host.args.slice(1) : [];
      return BigInt(a.length);
    },
    io_arg_at(idx) {
      const a = Array.isArray(host.args) ? host.args.slice(1).map((x) => String(x)) : [];
      const i = Number(idx);
      return allocString(i >= 0 && i < a.length ? a[i] : "");
    },
    crypto_random_bytes(count) {
      const n = Math.max(0, Number(count));
      const arr = new Array(n);
      for (let i = 0; i < n; i++) arr[i] = Math.floor(Math.random() * 256);
      return usesNativeLists ? allocLinearListI64(arr) : allocHandle(arr);
    },
    crypto_random_fill(dstPtr, count) {
      const n = Math.max(0, Number(count));
      const memU8 = u8();
      const base = dstPtr >>> 0;
      for (let i = 0; i < n; i++) memU8[base + i] = Math.floor(Math.random() * 256) & 0xff;
    },
    io_exit(code) { throw new WasmExit(Number(code)); },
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
    sha256_text(p, l) {
      const slice = u8().subarray(p >>> 0, (p >>> 0) + (l >>> 0));
      return allocString(sha256Bytes(slice));
    },
    sha256_bytes(lh) {
      const a = usesNativeLists ? readLinearListI64(lh) : getHandle(lh, []);
      const b = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i += 1) b[i] = Number(a[i]) & 0xff;
      return allocString(sha256Bytes(b));
    },
    int_to_text(v) { return allocString(String(v)); },
    float_to_text(v) { return allocString(String(v)); },
    bool_to_text(v) { return allocConstString(v ? "true" : "false"); },
    floor_div(a, b) {
      const ba = BigInt(a), bb = BigInt(b);
      if (bb === 0n) return 0n;
      let q = ba / bb; const r = ba % bb;
      if (r !== 0n && ((ba < 0n) !== (bb < 0n))) q -= 1n;
      return q;
    },
    floor_rem(a, b) {
      const ba = BigInt(a), bb = BigInt(b);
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
      const k = host.fsKind ? host.fsKind(readStr(p, l)) : 0;
      return allocConstString(k === 1 ? "file" : k === 2 ? "dir" : k === 3 ? "other" : "none");
    },
    fs_read_text_ok(p, l) {
      const pathStr = readStr(p, l);
      const bytes = host.fsReadBytes ? host.fsReadBytes(pathStr) : null;
      if (!bytes) { lastFsBytes = null; lastFsErr = "read failed: " + pathStr; return 0; }
      lastFsBytes = bytes;
      lastFsErr = "";
      return 1;
    },
    fs_read_bytes(p, l) {
      const bytes = host.fsReadBytes ? host.fsReadBytes(readStr(p, l)) : null;
      const arr = bytes ? Array.from(bytes) : [];
      return usesNativeLists ? allocLinearListI64(arr) : allocHandle(arr);
    },
    fs_read_bytes_len(p, l) {
      const bytes = host.fsReadBytes ? host.fsReadBytes(readStr(p, l)) : null;
      lastFsBytes = bytes || null;
      return BigInt(bytes ? bytes.length : 0);
    },
    fs_last_bytes_copy(dstPtr, maxLen) {
      if (!lastFsBytes || Number(maxLen) <= 0) return 0n;
      const n = Math.min(Number(maxLen), lastFsBytes.length);
      u8().set(lastFsBytes.subarray(0, n), dstPtr >>> 0);
      return BigInt(n);
    },
    fs_last_text() {
      if (!lastFsBytes || lastFsBytes.length === 0) return [0, 0];
      if (!mem || typeof allocFn !== "function") return [0, 0];
      const ptr = Number(allocFn(lastFsBytes.length)) >>> 0;
      u8().set(lastFsBytes, ptr);
      return [ptr, lastFsBytes.length | 0];
    },
    fs_last_err() { return allocString(lastFsErr); },
    fs_make_dir_ok(p, l) {
      const ok = host.fsMkdir ? host.fsMkdir(readStr(p, l)) === 0 : false;
      lastFsErr = ok ? "" : "mkdir failed";
      return ok ? 1 : 0;
    },
    fs_write_text_ok(p, l, tp, tl) {
      const pathStr = readStr(p, l);
      const raw = new Uint8Array(u8().subarray(tp >>> 0, (tp >>> 0) + (tl >>> 0)));
      const res = host.fsWriteBytes ? host.fsWriteBytes(pathStr, raw) : { ok: false, err: "unsupported" };
      lastFsErr = res.ok ? "" : (res.err || "write failed");
      return res.ok ? 1 : 0;
    },
    fs_write_bytes_ok(p, l, listHandle) {
      const pathStr = readStr(p, l);
      const arr = usesNativeLists ? readLinearListI64(listHandle) : getHandle(listHandle, []);
      const bytes = new Uint8Array(arr.length);
      for (let i = 0; i < arr.length; i++) bytes[i] = Number(arr[i]) & 0xff;
      const res = host.fsWriteBytes ? host.fsWriteBytes(pathStr, bytes) : { ok: false, err: "unsupported" };
      lastFsErr = res.ok ? "" : (res.err || "write failed");
      return res.ok ? 1 : 0;
    },
    fs_write_bytes_ptr_ok(p, l, srcPtr, count) {
      const pathStr = readStr(p, l);
      const n = Math.max(0, Number(count));
      const bytes = new Uint8Array(u8().subarray(srcPtr >>> 0, (srcPtr >>> 0) + n));
      const res = host.fsWriteBytes ? host.fsWriteBytes(pathStr, bytes) : { ok: false, err: "unsupported" };
      lastFsErr = res.ok ? "" : (res.err || "write failed");
      return res.ok ? 1 : 0;
    },
    fs_copy_ok(sp, sl, dp, dl) {
      const res = host.fsCopy ? host.fsCopy(readStr(sp, sl), readStr(dp, dl)) : { ok: false, err: "unsupported" };
      lastFsErr = res.ok ? "" : (res.err || "copy failed");
      return res.ok ? 1 : 0;
    },
    fs_remove_ok(p, l) {
      const ok = host.fsRemove ? host.fsRemove(readStr(p, l)) === 0 : false;
      lastFsErr = ok ? "" : "remove failed";
      return ok ? 1 : 0;
    },
    fs_list_dir(p, l) {
      const txt = host.fsListDir ? host.fsListDir(readStr(p, l)) : null;
      const arr = txt ? txt.split("\n") : [];
      return usesNativeLists ? allocLinearListStr(arr) : allocHandle(arr.map(mkStrRef));
    },
    fs_list_dir_count(p, l) {
      const txt = host.fsListDir ? host.fsListDir(readStr(p, l)) : null;
      lastDirItems = txt ? txt.split("\n") : [];
      return BigInt(lastDirItems.length);
    },
    fs_list_dir_at(idx) {
      const i = Number(idx);
      return allocString(i >= 0 && i < lastDirItems.length ? lastDirItems[i] : "");
    },
    str_eq(p1, l1, p2, l2) {
      const n1 = l1 >>> 0, n2 = l2 >>> 0;
      if (n1 !== n2) return 0;
      if (n1 === 0) return 1;
      const a = p1 >>> 0, b = p2 >>> 0;
      if (a === b) return 1;
      const memU8 = u8();
      for (let i = 0; i < n1; i++) { if (memU8[a + i] !== memU8[b + i]) return 0; }
      return 1;
    },
    str_cmp(p1, l1, p2, l2) {
      const n1 = l1 >>> 0, n2 = l2 >>> 0;
      const a = p1 >>> 0, b = p2 >>> 0;
      const mn = n1 < n2 ? n1 : n2;
      const memU8 = u8();
      for (let i = 0; i < mn; i++) {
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
      if (!mem || typeof allocFn !== "function") return [0, 0];
      const ptr = Number(allocFn(tot)) >>> 0;
      const memU8 = u8();
      memU8.set(memU8.subarray(p1 >>> 0, (p1 >>> 0) + n1), ptr);
      memU8.set(memU8.subarray(p2 >>> 0, (p2 >>> 0) + n2), ptr + n1);
      return [ptr, tot | 0];
    },
    str_trim(p, l) {
      const base = p >>> 0, n = l >>> 0;
      if (n === 0) return [0, 0];
      const memU8 = u8();
      let st = base, en = base + n;
      while (st < en) { const b = memU8[st]; if (b === 32 || b === 9 || b === 10 || b === 13) st++; else break; }
      while (en > st) { const b = memU8[en - 1]; if (b === 32 || b === 9 || b === 10 || b === 13) en--; else break; }
      if (st === en) return [0, 0];
      if (memU8[st] < 0x80 && memU8[en - 1] < 0x80) return [st, (en - st) | 0];
      return allocString(getStrEntry(p, l).str.trim());
    },
    str_trim_start(p, l) { return allocString(getStrEntry(p, l).str.trimStart()); },
    str_trim_end(p, l) { return allocString(getStrEntry(p, l).str.trimEnd()); },
    str_repeat(p, l, n) { const c = Number(n); return allocString(c > 0 ? getStrEntry(p, l).str.repeat(c) : ""); },
    str_skip_spaces(p, l, start) {
      const e = getStrEntry(p, l);
      let i = Math.max(0, Number(start));
      if (e.isAscii) {
        const s = e.str;
        while (i < s.length) {
          const cc = s.charCodeAt(i);
          if (!(cc === 32 || cc === 9 || cc === 10 || cc === 13)) break;
          i++;
        }
        return BigInt(i);
      }
      const cps = getCps(e);
      while (i < cps.length && (cps[i] === " " || cps[i] === "\t" || cps[i] === "\r" || cps[i] === "\n")) i++;
      return BigInt(i);
    },
    str_earliest_index(a, b) {
      const ba = BigInt(a), bb = BigInt(b);
      if (ba < 0n) return bb;
      if (bb < 0n) return ba;
      return ba < bb ? ba : bb;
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
      for (let i = 0; i < n; i++) out[i] = BigInt(memU8[st + i]);
      return allocHandle(out);
    },
    str_at(p, l, idx) {
      const e = getStrEntry(p, l);
      const i = Number(idx);
      if (e.isAscii) {
        return i >= 0 && i < e.len ? [(p >>> 0) + i, 1] : [0, 0];
      }
      const cps = getCps(e);
      return allocString(i >= 0 && i < cps.length ? cps[i] : "");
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
      return allocString(st < en ? cps.slice(st, en).join("") : "");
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
      return cps.slice(i, i + Array.from(sub).length).join("") === sub ? 1 : 0;
    },
    str_skip_name(p, l, start) {
      const e = getStrEntry(p, l);
      let i = Math.max(0, Number(start));
      if (e.isAscii) {
        const s = e.str;
        while (i < s.length) {
          const cc = s.charCodeAt(i);
          if (!((cc >= 65 && cc <= 90) || (cc >= 97 && cc <= 122) || (cc >= 48 && cc <= 57) || cc === 95)) break;
          i++;
        }
        return BigInt(i);
      }
      const cps = getCps(e);
      while (i < cps.length && isNameCh(cps[i])) i++;
      return BigInt(i);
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
      if (sub === "") return f <= cps.length ? BigInt(f) : -1n;
      const subCps = Array.from(sub);
      outer: for (let i = f; i + subCps.length <= cps.length; i++) {
        for (let j = 0; j < subCps.length; j++) { if (cps[i + j] !== subCps[j]) continue outer; }
        return BigInt(i);
      }
      return -1n;
    },
    str_split(p1, l1, p2, l2) {
      const e = getStrEntry(p1, l1);
      const sep = getStrEntry(p2, l2).str;
      return allocHandle((sep === "" ? [...e.str] : e.str.split(sep)).map(mkStrRef));
    },
    str_replace(p1, l1, p2, l2, p3, l3) {
      const s = getStrEntry(p1, l1).str;
      const pat = getStrEntry(p2, l2).str;
      const rep = getStrEntry(p3, l3).str;
      return pat ? allocString(s.split(pat).join(rep)) : allocString(s);
    },
    str_is_ws(p, l) { const s = getStrEntry(p, l).str; return s.length > 0 && /^[ \t\r\n]+$/.test(s) ? 1 : 0; },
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
      for (let i = 0; i < n; i++) {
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
    str_code_point_at(p, l, idx) {
      const s = getStrEntry(p, l).str;
      const arr = Array.from(s);
      const i = Number(idx);
      return i >= 0 && i < arr.length ? BigInt(arr[i].codePointAt(0)) : -1n;
    },
    str_to_int_ok(p, l) { const s = getStrEntry(p, l).str; return /^[+-]?[0-9]+$/.test(s) ? 1 : 0; },
    str_to_int_val(p, l) {
      const s = getStrEntry(p, l).str;
      if (!/^[+-]?[0-9]+$/.test(s)) return 0n;
      try { return BigInt(s); } catch { return 0n; }
    },
    list_i64_new: li64.newFn, list_i64_push: li64.pushFn, list_i64_push_front: li64.pushFrontFn,
    list_i64_pop: li64.popFn, list_i64_pop_front: li64.popFrontFn, list_i64_len: li64.lenFn,
    list_i64_get: li64.getFn, list_i64_set: li64.setFn, list_i64_clone: li64.cloneFn,
    list_i64_clear: li64.clearFn, list_i64_contains: li64.containsFn, list_i64_index_of: li64.indexOfFn,
    list_i64_slice: li64.sliceFn,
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
      for (let i = 0; i < a.length; i++) { if (refStr(a[i]) === target) return 1; }
      return 0;
    },
    list_str_index_of(h, p, l) {
      const target = readStr(p, l);
      const a = getHandle(h, []);
      for (let i = 0; i < a.length; i++) { if (refStr(a[i]) === target) return BigInt(i); }
      return -1n;
    },
    list_str_join(h, p, l) {
      const a = getHandle(h, []);
      if (a.length === 0) return [0, 0];
      const sep = readStr(p, l);
      const parts = new Array(a.length);
      for (let i = 0; i < a.length; i++) parts[i] = refStr(a[i]);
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
    set_str_new() { return allocHandle(new Set()); },
    set_str_add(h, p, l) { getHandle(h, new Set()).add(readStr(p, l)); },
    set_str_has(h, p, l) { const s = getHandle(h, null); return s && s.has(readStr(p, l)) ? 1 : 0; },
    set_str_remove(h, p, l) { const s = getHandle(h, null); return s && s.delete(readStr(p, l)) ? 1 : 0; },
    str_last_text() { return allocString(lastStrTxt); },
    str_last_err() { return allocString(lastStrErr); },
    str_from_utf8_ok(lh) {
      const a = usesNativeLists ? readLinearListI64(lh) : getHandle(lh, []);
      const u = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i++) u[i] = Number(a[i]) & 0xff;
      try {
        lastStrTxt = new TextDecoder("utf-8", { fatal: true }).decode(u);
        lastStrErr = "";
        return 1;
      } catch {
        lastStrTxt = "";
        lastStrErr = "invalid utf-8";
        return 0;
      }
    },
    str_from_utf8_lossy(lh) {
      const a = usesNativeLists ? readLinearListI64(lh) : getHandle(lh, []);
      const u = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i++) u[i] = Number(a[i]) & 0xff;
      return allocString(new TextDecoder("utf-8", { fatal: false }).decode(u));
    },
    io_flush_stream() { return 1; },
    io_write_stream(h, p, l) {
      const b = u8().subarray(p >>> 0, (p >>> 0) + (l >>> 0));
      const copy = new Uint8Array(b);
      if (Number(h) === 2) errChunks.push(copy);
      else outChunks.push(copy);
      return 1;
    },
    io_reader_ok() { return 1; },
    io_reader_at_eof() { return 1; },
    io_reader_from_ptr() { return 10n; },
    io_reader_read() { return usesNativeLists ? allocLinearListI64([]) : allocHandle([]); },
    io_reader_read_ptr() { return 0n; },
    io_writer_len() { return 0n; },
    io_writer_copy() { return 0n; },
    io_writer_write_ptr() { return 1; },
    io_reader_read_line_ok() { return 0; },
    io_reader_last_line() { return [0, 0]; },
    io_reader_last_err() { return [0, 0]; },
    set_str_size(h) { const s = getHandle(h, null); return BigInt(s ? s.size : 0); },
    set_str_clear(h) { const s = getHandle(h, null); if (s) s.clear(); },
    set_str_keys(h) { const s = getHandle(h, null); return allocHandle(s ? Array.from(s.values(), mkStrRef) : []); },
    set_i64_new() { return allocHandle(new Set()); },
    set_i64_add(h, v) { getHandle(h, new Set()).add(BigInt(v)); },
    set_i64_has(h, v) { const s = getHandle(h, null); return s && s.has(BigInt(v)) ? 1 : 0; },
    set_i64_remove(h, v) { const s = getHandle(h, null); return s && s.delete(BigInt(v)) ? 1 : 0; },
    set_i64_size(h) { const s = getHandle(h, null); return BigInt(s ? s.size : 0); },
    set_i64_clear(h) { const s = getHandle(h, null); if (s) s.clear(); },
    set_i64_keys(h) { const s = getHandle(h, null); return allocHandle(s ? Array.from(s.values()) : []); },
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
    surf_poll_key() { return writeStr(""); },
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
    surf_bool_false() { return 0; },
    surf_f64_zero() { return 0; },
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
  usesNativeLists = !WebAssembly.Module.imports(mod).some((im) => im.module === "lite_host" && (im.name === "list_i64_new" || im.name === "list_str_new"));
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
