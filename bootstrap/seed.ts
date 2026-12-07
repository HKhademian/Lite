/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "a183c7191c994197196f7e5fff5afb65b2df5c7be04555182013f22c7f2b10c3",
  "artifactSha256": "fb5bf8dea8d842b2c3802641b7b124d8d4b75ebf06a9da24d85d0849554ebbea",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "fb5bf8dea8d842b2c3802641b7b124d8d4b75ebf06a9da24d85d0849554ebbea",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "70d5e3ca2d8a791d6bd1121f08c44f1698641785f9b7d9489e6390fbcfb74017",
} as const;
