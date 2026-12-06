/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "bf095e98705fcfd9ea61123ce84422b3f989a1160bdc94b0964810a6933053ad",
  "artifactSha256": "06869928f48b296d7611cd59812d7106bc18c4d06da70d29f6514c47ce37067e",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "06869928f48b296d7611cd59812d7106bc18c4d06da70d29f6514c47ce37067e",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "f499bf27e55a2639b91a7c896d1d74f7ff6682faf3725c730f865fe7c93ac82c",
} as const;
