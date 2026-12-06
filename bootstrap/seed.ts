/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "2e8d4fc998b83e077779e68512c35d32cdb9a9bd94d5761d513f5349e0e19b0d",
  "artifactSha256": "91b11aab666d11ae84c67f32abd380a72cc2bffb2284b4152fe4e4f0ccb05f07",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "91b11aab666d11ae84c67f32abd380a72cc2bffb2284b4152fe4e4f0ccb05f07",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "8abb13c5ca4b1a374ce680022fb603ed483c9f60196d4b1d9d7f67e6b19c25f0",
} as const;
