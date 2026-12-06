/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "157342c4ac151d0ce5a2ecd4b67825b70abc3586adea84edf7afe2b98200fabe",
  "artifactSha256": "6d5fbe27a74694cac745f97c7af831d440349c19583c754d448e561f146161c7",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "6d5fbe27a74694cac745f97c7af831d440349c19583c754d448e561f146161c7",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "80698207463d4db9e312f2b01c6a8518811708ee447ac961186252d003448991",
} as const;
