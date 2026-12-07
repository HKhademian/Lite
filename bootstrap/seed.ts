/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "f8b6be2314de5ba357cbb79c505cdc21cd69a89418cba62372d89f8e1d3d404c",
  "artifactSha256": "edb9829e0eb163799414eec8c9583153020ca8821b728cb80e684dd28397f270",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "edb9829e0eb163799414eec8c9583153020ca8821b728cb80e684dd28397f270",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "7e3aa2e6cb3bcfe0de972255c7a9a662dade2934136e49904d9a3cbb411e9fbe",
} as const;
