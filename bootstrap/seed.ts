/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "5cf71ca9c71c2ad114c0c7836722000365e608d53196a7bcc8f33650b121b1db",
  "artifactSha256": "a0a055ee958153d597eec3db690d73a4bc671600c5114c1c7d5ea0796609435b",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a0a055ee958153d597eec3db690d73a4bc671600c5114c1c7d5ea0796609435b",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "5c1673e36f7641eaf6b774782e61cb64f167c7ec3f81a8f99870348663efa8a9",
} as const;
