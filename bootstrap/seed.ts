/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-08",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "8502f7d3eba4edca749c4f93c4b978230549d56f647fb0994188e1bc5f96b4a2",
  "artifactSha256": "5bd6ee1e787fea7e7f5c1d7ce991e148a2ae389d9bed980c03bd1183d5cca27a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "5bd6ee1e787fea7e7f5c1d7ce991e148a2ae389d9bed980c03bd1183d5cca27a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "66c3229ecefc7c886515e0bde642710c2e0b0e2807e0406017542fb5abf30ca8",
} as const;
