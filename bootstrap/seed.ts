/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "b19b37ea9e38948908236405f202c5838d1417f1d427af0e77128e218ec43a51",
  "artifactSha256": "0594c26ca98e106459c5b13bb52076467c08d1618bf0475dd3a34ea5acb54169",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "0594c26ca98e106459c5b13bb52076467c08d1618bf0475dd3a34ea5acb54169",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "18d0832363c365ca7f57e7eb3216cf03f605596c3814b50613a99d3ed761a145",
} as const;
