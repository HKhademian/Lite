/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "4aad533b953c069f42cd8711635845278b06fc4dcf188d91a8c7d1462aaac52a",
  "artifactSha256": "10f440a2eb2b0db4c6da21a20c49d5a51b705fe926fc4e6ca45153f6883151e5",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "10f440a2eb2b0db4c6da21a20c49d5a51b705fe926fc4e6ca45153f6883151e5",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "f2f914bb3219f9f90a56fbbfa01c04a3370876d6683451d1611c59037acb0b95",
} as const;
