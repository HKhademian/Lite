/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "24b1fda6e55117db73260bc3a6ab3b3676091013f1f70bd9f4536ad498f892e0",
  "artifactSha256": "915c6f9566ff3ae5fe774fde312f8074c915c627793815c69be3a660cc775f85",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "915c6f9566ff3ae5fe774fde312f8074c915c627793815c69be3a660cc775f85",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "852e7860ddcc8079da8736531ac85f693e5162eccad0155a8d7a53f74f837da0",
} as const;
