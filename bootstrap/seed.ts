/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "2681f2ecd19fde938612a78af5cc01b8690d9071d5f316587a8a20e0f27f0f1b",
  "artifactSha256": "3a8535f3f6d04441e8fec74420f201a39ad9729ebec1b73495baa8438a52f476",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "3a8535f3f6d04441e8fec74420f201a39ad9729ebec1b73495baa8438a52f476",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "86573e6c0613193f8660bdcda80f18ae765c23f651cdf7a89b7bb38bac6f7623",
} as const;
