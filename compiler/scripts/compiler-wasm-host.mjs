#!/usr/bin/env node
// Host runtime adapters (Node FS CLI + browser-worker-compatible in-memory Virtual FS) for self-hosted `compiler.wasm`.

const te = new TextEncoder();
const td = new TextDecoder();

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
    snapshotTextFiles() {
      const obj = {};
      for (const [k, v] of fileMap.entries()) obj[k] = td.decode(v);
      return obj;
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
  };
}

/** Instantiates and runs `compiler.wasm` against either Node FS or Virtual FS host. */
export async function runCompilerWasm(wasmSource, host) {
  let mem = null;
  const u8 = () => new Uint8Array(mem.buffer);
  const dv = () => new DataView(mem.buffer);
  const readStr = (ptr, len) => td.decode(u8().subarray(ptr >>> 0, (ptr >>> 0) + (len >>> 0)));
  const writeBytes = (outPtr, outCap, srcBytes) => {
    const cap = outCap >>> 0;
    const p = outPtr >>> 0;
    if (srcBytes.length <= cap) u8().set(srcBytes, p);
    return srcBytes.length | 0;
  };

  const outChunks = [];
  const errChunks = [];
  let panicMsg = "";
  const encodedArgs = (host.args || ["compiler.wasm"]).map((a) => te.encode(String(a) + "\0"));
  let totalArgBytes = 0;
  for (const b of encodedArgs) totalArgBytes += b.length;

  const mod = wasmSource instanceof WebAssembly.Module ? wasmSource : await WebAssembly.compile(wasmSource);
  const inst = await WebAssembly.instantiate(mod, {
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

  let exitCode = 0;
  try {
    exitCode = inst.exports.lt_wasm_main() | 0;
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
    console.error("Usage: compiler-wasm-host.mjs <compiler.wasm> [args...]");
    process.exit(2);
  }
  const wasmBytes = fs.readFileSync(wasmPath);
  const host = await createNodeFsHost({ args: [wasmPath, ...args] });
  const res = await runCompilerWasm(wasmBytes, host);
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  process.exit(res.exitCode);
}
