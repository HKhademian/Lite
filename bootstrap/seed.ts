/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-10",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "a6cdb9bf17b8e5a0de57a2212576a0ff290326ddf95a1133a3a56cac2092a67a",
  "artifactSha256": "7af253a07bf4651020cd84c204b1d74d4a42d8b3a133a331cf2a460dbcb09f06",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "7af253a07bf4651020cd84c204b1d74d4a42d8b3a133a331cf2a460dbcb09f06",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "5fba5b9a015e077e014e2fe1b07dd268455cef72dd49e3b0c3a9c67c84e41670",
} as const;
