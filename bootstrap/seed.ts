/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "97a3a9dc645295c43f1f76ba62d5460ad00c9cac852827b58f587c0709b4cd5e",
  "artifactSha256": "930e4a8b28546a6dd552ec6d23dc1d42012ab71a0d671626f94be2b6d369afe0",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "930e4a8b28546a6dd552ec6d23dc1d42012ab71a0d671626f94be2b6d369afe0",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a2a88ed4c078d466fed5723fc60c18f84461d2f27a69e665e493e46a45a88afa",
} as const;
