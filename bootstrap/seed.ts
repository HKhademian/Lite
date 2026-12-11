/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "742f5d804e8c197364528092e3ddc27248ac012f71f59c2e2335a23a8f73a7b9",
  "artifactSha256": "1cd9e14a022efa5bb3c4317c4a9122b5dac1ccb2ec98aa03608eb43a279bb2e2",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "1cd9e14a022efa5bb3c4317c4a9122b5dac1ccb2ec98aa03608eb43a279bb2e2",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "87ce15eac026abe487e2918e12a908aec03455ac91fc8995f793c1e627668bdd",
} as const;
