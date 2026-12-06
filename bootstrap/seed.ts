/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "33b622c3db74b45b7d852812e0cd27e2596cf9acb8a380814832cba082dc650a",
  "artifactSha256": "e927f8d2a22c6df8312488ee00fe83c909692c821ac2b8f2fb367c1c3a1a0239",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "e927f8d2a22c6df8312488ee00fe83c909692c821ac2b8f2fb367c1c3a1a0239",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "9e681986081994d71b9e79e2a17a51bd528840c7a5e0c34954384eefc1e6bc2b",
} as const;
