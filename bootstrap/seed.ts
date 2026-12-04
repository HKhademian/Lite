/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "c84b8d5cb9e9f764fa4cb85a0797e0a5c5a9a785613551ae0a8f07c688183eab",
  "artifactSha256": "094bae368b6f967f9c20f32dc351d4a80ae20ce89d3a803169fb92c1feb3b0b9",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "094bae368b6f967f9c20f32dc351d4a80ae20ce89d3a803169fb92c1feb3b0b9",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a78bfea4df5c47f800dd64d40133842390db0b5cc7c3d9f0759122240d516922",
} as const;
