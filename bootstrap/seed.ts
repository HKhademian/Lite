/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-05",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "6791a6d8cbc6d3fab94406be0c5ae2f11be2845de980804bd2226a5a66e4b591",
  "artifactSha256": "0de064cf1245e013312e90279a9d0463fd5792b648d6eac9358bf02aa52cdbe8",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "0de064cf1245e013312e90279a9d0463fd5792b648d6eac9358bf02aa52cdbe8",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "490ac96eda334052439ad6950ff3a242ee3c1707002c41ea6fe578f95829669b",
} as const;
