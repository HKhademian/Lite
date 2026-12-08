/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-08",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "32a4822daa076c2ce3b93d88bb142d9bd11c892b575c71657e67ac87ad83deeb",
  "artifactSha256": "17105875b679d3442b30d5d87d97d9b1e4bf36a1b2b12e821d2ea021fa750187",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "17105875b679d3442b30d5d87d97d9b1e4bf36a1b2b12e821d2ea021fa750187",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "f8180e8e4ba46e42c168f7070bedfbede058fbc013f22c97174cac5cfd97635d",
} as const;
