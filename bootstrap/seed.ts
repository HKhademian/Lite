/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-12",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "acec5283411eff6922a0a976b5c39422662fc20ddf3a28678e7026dbd3270c38",
  "artifactSha256": "af6052985651fb643cd0fd3ced9f912806cbb6791353ccaae88d58ab813c3a16",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "af6052985651fb643cd0fd3ced9f912806cbb6791353ccaae88d58ab813c3a16",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "caf4a4206372ca365f10037a4c281bf805c53e3609889b718aea6df2cf74a1d9",
} as const;
