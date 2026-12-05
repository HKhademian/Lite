/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-05",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "f45e1328e05b6491dc09dad6612193141a9cb2a23bee5c3685156e353993f2aa",
  "artifactSha256": "a771928801220117faf767f82cc4c5ba58a6e1a7e4b76ce17197244673943470",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a771928801220117faf767f82cc4c5ba58a6e1a7e4b76ce17197244673943470",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "475f4e40d1c9aef013a91ac74a2512855b36e8402de1f6a5d24ef187ed3b511f",
} as const;
