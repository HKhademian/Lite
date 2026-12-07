/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "67d9f6874c99af1def0c5baf09849b9f09c47aca459d964e3748ec56b1b543cf",
  "artifactSha256": "70064b861153bf4b81bdab87c7eae451190b6722517f08768d36566e7addf476",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "70064b861153bf4b81bdab87c7eae451190b6722517f08768d36566e7addf476",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "0f6680feff6fd124047929b1f7eb34afdd0c1665630f9678bdaa190cde66c595",
} as const;
