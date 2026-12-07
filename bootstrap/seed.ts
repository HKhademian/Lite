/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "9d7ff7c4047e2694bb74fffad3cac70ad7a3aa35d525f2dc7bb22f736849cce4",
  "artifactSha256": "5fe30866c7a6929412ec99dfd132fa6ee950b08079ccbd1d5c98864390fb2877",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "5fe30866c7a6929412ec99dfd132fa6ee950b08079ccbd1d5c98864390fb2877",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "1c47f8f93c666bb3c9e3f494a9f5790c3c4acc262f3ca0189c3c187345c73dd5",
} as const;
