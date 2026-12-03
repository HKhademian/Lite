/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "2731a2fbc9c8f95eacf7de3b4ebe9032cca27a21e95124dd39304db47ec77078",
  "artifactSha256": "b17f5c63b1a7f5a22253370057889af3a95509fd15c923d0b551df39dacc6d0a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "b17f5c63b1a7f5a22253370057889af3a95509fd15c923d0b551df39dacc6d0a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "9532032e326c21bf74547443aa365fc9aed8d60cfc0de6fb6290564b06f06f36",
} as const;
