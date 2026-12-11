#!/usr/bin/env node
// Host runtime adapters (Node FS CLI + browser-worker-compatible in-memory Virtual FS) for self-hosted `compiler.wasm`.

import {
  normalizePosix,
  createMemVfs,
  createLiteHostCore,
  attachLegacyCompilerShims,
} from "./lite-wasm-host-core.ts";

export { normalizePosix };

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

/** Pure in-memory Virtual FS host (zero Node/OS imports at call time; browser Web Worker safe). */
export function createVirtualFsHost({ files = {}, args = ["compiler.wasm"], cwd = "/workspace", env = {}, stdin = "" } = {}) {
  const vfs = createMemVfs(cwd, files, { stdin, strictRealpath: true });
  return Object.assign(vfs, {
    args: Array.isArray(args) ? args.map(String) : ["compiler.wasm"],
    env,
  });
}

/** Node.js host filesystem adapter for `compiler.wasm`. */
export async function createNodeFsHost({ args = ["compiler.wasm"], cwd = process.cwd(), env = process.env, stdin = new Uint8Array(0) } = {}) {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const os = await import("node:os");
  const stdinBytes = typeof stdin === "string" ? te.encode(stdin) : new Uint8Array(stdin || 0);
  let stdinPos = 0;
  const openFds = new Set();
  const fdPositions = new Map();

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
      try {
        const fd = fs.openSync(path.resolve(cwd, p), mode === 0 ? "r" : (mode === 2 ? "a" : "w"));
        openFds.add(fd);
        return fd;
      } catch { return -1; }
    },
    fsRead(fd, cap) {
      if (fd === 0) return this.readStdin(cap);
      try {
        const buf = Buffer.allocUnsafe(cap >>> 0);
        const n = fs.readSync(fd, buf, 0, buf.length, null);
        return new Uint8Array(buf.buffer, buf.byteOffset, n);
      } catch { return null; }
    },
    fsWrite(fd, bytes) { try { return fs.writeSync(fd, bytes); } catch { return -1; } },
    fsClose(fd) {
      try {
        if (openFds.has(fd)) { fs.closeSync(fd); openFds.delete(fd); }
        return 0;
      } catch { return -1; }
    },
    fsKind(p) {
      try {
        const st = fs.statSync(path.resolve(cwd, p));
        return st.isFile() ? 1 : (st.isDirectory() ? 2 : 3);
      } catch { return 0; }
    },
    fsListDir(p) {
      try { return fs.readdirSync(path.resolve(cwd, p)).filter((n) => n !== "." && n !== "..").sort().join("\n"); }
      catch { return null; }
    },
    fsRealpath(p) { try { return fs.realpathSync(path.resolve(cwd, p)); } catch { return null; } },
    fsMkdir(p) { try { fs.mkdirSync(path.resolve(cwd, p), { recursive: true }); return 0; } catch { return -1; } },
    fsRemove(p) { try { fs.rmSync(path.resolve(cwd, p), { recursive: true, force: true }); return 0; } catch { return -1; } },
    sysOpen(p, flags, mode) {
      try {
        const C = fs.constants;
        let of = (flags & 3) === 3 ? C.O_RDWR : ((flags & 2) ? C.O_WRONLY : C.O_RDONLY);
        if (flags & 4) of |= C.O_CREAT;
        if (flags & 8) of |= C.O_TRUNC;
        if (flags & 16) of |= C.O_APPEND;
        if (flags & 32) of |= C.O_CREAT | C.O_EXCL;
        const fd = fs.openSync(path.resolve(cwd, p), of, mode > 0 ? mode : 0o644);
        openFds.add(fd);
        fdPositions.set(fd, (flags & 16) !== 0 ? fs.fstatSync(fd).size : 0);
        return fd;
      } catch (e) { return mapNodeErrCode(e); }
    },
    sysRead(fd, cap) {
      if (fd === 0) return this.readStdin(cap);
      try {
        const pos = fdPositions.has(fd) ? fdPositions.get(fd) : null;
        const buf = Buffer.allocUnsafe(cap >>> 0);
        const n = fs.readSync(fd, buf, 0, buf.length, pos);
        if (pos !== null) fdPositions.set(fd, pos + n);
        return new Uint8Array(buf.buffer, buf.byteOffset, n);
      } catch (e) { return mapNodeErrCode(e); }
    },
    sysWrite(fd, bytes) {
      try {
        const pos = fdPositions.has(fd) ? fdPositions.get(fd) : null;
        const n = fs.writeSync(fd, bytes, 0, bytes.length, pos);
        if (pos !== null) fdPositions.set(fd, pos + n);
        return n;
      } catch (e) { return mapNodeErrCode(e); }
    },
    sysSeek(fd, offset, whence) {
      try {
        const cur = fdPositions.get(fd) || 0;
        const next = whence === 1 ? cur + offset : (whence === 2 ? fs.fstatSync(fd).size + offset : offset);
        if (next < 0) return -6;
        fdPositions.set(fd, next);
        return next;
      } catch (e) { return mapNodeErrCode(e); }
    },
    sysClose(fd) {
      try {
        if (openFds.has(fd)) { fs.closeSync(fd); openFds.delete(fd); }
        fdPositions.delete(fd);
        return 0;
      } catch (e) { return mapNodeErrCode(e); }
    },
    sysStat(p) {
      try {
        const st = fs.statSync(path.resolve(cwd, p));
        return { kind: st.isFile() ? 1 : (st.isDirectory() ? 2 : 4), size: st.size, mtimeNs: Math.round(st.mtimeMs * 1000000) };
      } catch (e) { return { kind: mapNodeErrCode(e), size: 0, mtimeNs: 0 }; }
    },
    sysMkdir(p, recursive) { try { fs.mkdirSync(path.resolve(cwd, p), { recursive: Boolean(recursive) }); return 0; } catch (e) { return mapNodeErrCode(e); } },
    sysRemove(p, recursive) {
      const resolved = path.resolve(cwd, p);
      try {
        if (recursive) { fs.rmSync(resolved, { recursive: true, force: true }); return 0; }
        const st = fs.lstatSync(resolved);
        if (st.isDirectory()) fs.rmdirSync(resolved); else fs.unlinkSync(resolved);
        return 0;
      } catch (e) { return mapNodeErrCode(e); }
    },
    sysSymlink(target, link) { try { fs.symlinkSync(target, path.resolve(cwd, link)); return 0; } catch (e) { return mapNodeErrCode(e); } },
    sysMktempDir(prefix) { try { return fs.mkdtempSync(path.join(os.tmpdir(), String(prefix || "lt-"))); } catch { return null; } },
  };
}

/** Instantiates and runs `compiler.wasm` against either Node FS or Virtual FS host. */
export async function runCompilerWasm(wasmSource, host) {
  let mem = null;
  let legacyAllocFn = null;
  const u8 = () => new Uint8Array(mem.buffer);
  const dv = () => new DataView(mem.buffer);
  const readStr = (ptr, len) => td.decode(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)));
  const writeBytes = (outPtr, outCap, srcBytes) => {
    if (srcBytes.length <= (outCap >>> 0)) u8().set(srcBytes, outPtr >>> 0);
    return srcBytes.length | 0;
  };
  const outChunks = [];
  const errChunks = [];
  let panicMsg = "";
  const encodedArgs = (host.args || ["compiler.wasm"]).map((a) => te.encode(String(a) + "\0"));
  let totalArgBytes = 0;
  for (const b of encodedArgs) totalArgBytes += b.length;

  const getEnv = (k) => (host.env && Object.prototype.hasOwnProperty.call(host.env, k) ? host.env[k] : process.env[k]);
  const liteHost = attachLegacyCompilerShims(createLiteHostCore({
    getMem: () => mem,
    writeOutBytes: (b) => outChunks.push(b),
    writeErrBytes: (b) => errChunks.push(b),
    getArgs: () => (Array.isArray(host.args) ? host.args.slice(1).map(String) : []),
    getCwd: () => host.cwd || "/",
    getEnv,
    hostFs: host,
    onExit: (code) => { throw new WasmExit(code); },
  }), { getMem: () => mem, getAlloc: () => legacyAllocFn, getCwd: () => host.cwd || "/", getEnv });

  const mod = wasmSource instanceof WebAssembly.Module ? wasmSource : await WebAssembly.compile(wasmSource);
  const inst = await WebAssembly.instantiate(mod, {
    lite_host: liteHost,
    /* Legacy clang-wasm32 C-backend `env.lt_wasm_*` bridge (used only by `c-compiler-wasm.test.lts`). */
    env: {
      lt_wasm_write(fd, ptr, len) {
        const copy = new Uint8Array(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)));
        (fd === 2 ? errChunks : outChunks).push(copy);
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
        dv().setUint32(argcPtr >>> 0, encodedArgs.length >>> 0, true);
        dv().setUint32(bufSzPtr >>> 0, totalArgBytes >>> 0, true);
        return 0;
      },
      lt_wasm_args_get(argvPtr, bufPtr) {
        const v = dv(), m = u8();
        let off = 0;
        for (let i = 0; i < encodedArgs.length; i++) {
          const b = encodedArgs[i], addr = (bufPtr >>> 0) + off;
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
      lt_wasm_fs_write(fd, bufPtr, len) { return host.fsWrite(fd | 0, u8().subarray(bufPtr >>> 0, (bufPtr >>> 0) + (len >>> 0))) | 0; },
      lt_wasm_fs_close(fd) { return host.fsClose(fd | 0) | 0; },
      lt_wasm_fs_kind(pPtr, pLen) { return host.fsKind(readStr(pPtr, pLen)) | 0; },
      lt_wasm_fs_list_dir(pPtr, pLen, outPtr, outCap) {
        const text = host.fsListDir(readStr(pPtr, pLen));
        return text === null ? -1 : writeBytes(outPtr, outCap, te.encode(text));
      },
      lt_wasm_fs_realpath(pPtr, pLen, outPtr, outCap) {
        const rp = host.fsRealpath(readStr(pPtr, pLen));
        return rp === null ? -1 : writeBytes(outPtr, outCap, te.encode(rp));
      },
      lt_wasm_fs_mkdir(pPtr, pLen) { return host.fsMkdir(readStr(pPtr, pLen)) | 0; },
      lt_wasm_fs_remove(pPtr, pLen) { return host.fsRemove(readStr(pPtr, pLen)) | 0; },
      lt_wasm_proc_cwd(outPtr, outCap) { return writeBytes(outPtr, outCap, te.encode(host.cwd || "/")); },
      lt_wasm_proc_env(nPtr, nLen, outPtr, outCap) {
        const val = host.env ? host.env[readStr(nPtr, nLen)] : undefined;
        return val === undefined || val === null ? -1 : writeBytes(outPtr, outCap, te.encode(String(val)));
      },
    },
  });
  mem = inst.exports.memory;
  legacyAllocFn = inst.exports.__lite_alloc || null;

  let exitCode = 0;
  try {
    if (typeof inst.exports.lt_wasm_main === "function") exitCode = inst.exports.lt_wasm_main() | 0;
    else if (typeof inst.exports._start === "function") {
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
  const host = await createNodeFsHost({ args: [wasmPath, ...args] });
  const res = await runCompilerWasm(fs.readFileSync(wasmPath), host);
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  process.exit(res.exitCode);
}
