/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "07c224b4bdcbf557eb2028cab80ea46b700c90530cff869dbb8f6b8ab30ad261",
  "artifactSha256": "4136f23d17f7dbf5e9799727b2b50d4cfc3ecb38a27acb3c35101f7bbbeeb9e6",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "4136f23d17f7dbf5e9799727b2b50d4cfc3ecb38a27acb3c35101f7bbbeeb9e6",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "db4b2c45458e5c76769be97abb82c8543eb07813e2fd909976a31df41b664d24",
} as const;
