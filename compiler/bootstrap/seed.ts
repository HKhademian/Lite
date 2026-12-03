/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "06f84b3d54777edcba48bab9b3ab3a3f6a95f1d2a054958e322df3a04b6f3bc3",
  "artifactSha256": "6233f4778ebb4c45db1eed259b3cb01d7af4c6d7b4f5635a16c0c745f70aca7c",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "6233f4778ebb4c45db1eed259b3cb01d7af4c6d7b4f5635a16c0c745f70aca7c",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "fe9e5eb1c2831ce5893e51dd6640377d2869a24f15bf7dee4996ae8ac27d2e66",
} as const;
