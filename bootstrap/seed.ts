/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "3dd04392b6ed5d0eb3e92bcc7c46784730c794d0c69431042745aff2c9cbf0be",
  "artifactSha256": "bfe36d9aa45ebef9c0c8e5e62b5e45d1c9af42fc74bffea003d11b7f7f86e206",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "bfe36d9aa45ebef9c0c8e5e62b5e45d1c9af42fc74bffea003d11b7f7f86e206",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "3e590ce6b18103f891a48ef7bf534e82c8023df1ce1421471b58aaceddf96686",
} as const;
