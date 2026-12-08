/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-08",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "bad660777accf842ef626ed4e73f3cf5fe0acf46c5979279dc4d82da6b07d41f",
  "artifactSha256": "c4d107962013b08a5fff92492438802dfa6eb0b22c31a4761ed708dd53f323e7",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c4d107962013b08a5fff92492438802dfa6eb0b22c31a4761ed708dd53f323e7",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "ad3318f4452bb6793c5516c9e50627982346ad019e1d11cd28b03ca80238b0e3",
} as const;
