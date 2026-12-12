/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-12",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "81eda256f36fcd8fd7c73556c4c3e2166ba579069050c427b1c51ce689b09778",
  "artifactSha256": "6f455d27f2bfe33264c0c62c7fa2b58b5633fb151a3f90e127851bfe82b31b5c",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "6f455d27f2bfe33264c0c62c7fa2b58b5633fb151a3f90e127851bfe82b31b5c",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "8312697320fbeff703e6119f652564182a1a23ee035857377abff2540f9ba564",
} as const;
