/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "4ab087d6cebe31f26eb825146be6317a5f744ca7c192e8fd8f75d4db0dd51bec",
  "artifactSha256": "b02c0b65c5b2cb241b85150983a2fe5bc23c0a13c6469baff5790c904d756528",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "b02c0b65c5b2cb241b85150983a2fe5bc23c0a13c6469baff5790c904d756528",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "f61ea5a58995e8efa198633915225fdf3898a40b353595232b676a4a5b4565db",
} as const;
