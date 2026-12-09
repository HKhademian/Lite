/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "b87b287ff87113d91b69edda86cdb499b70cd362c5b4dbe560aececeba255037",
  "artifactSha256": "4511c5258c04eb80cb9f5f45b2d8d53c3963442708671c5b9bef7fadc42a2e7a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "4511c5258c04eb80cb9f5f45b2d8d53c3963442708671c5b9bef7fadc42a2e7a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "dd8bc60e79b0f19a69381897a0d1f4575b686f1958a7d426eb4f4e8ee9b08b09",
} as const;
