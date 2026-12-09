/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "21884333f1d8d5d74b1621351fbc334fedd73d15982303527c8fd4b56a7c3d45",
  "artifactSha256": "10a340260d95f23578d41e11e3af13b81cdc80ea3920e7da54d01da0aab9984a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "10a340260d95f23578d41e11e3af13b81cdc80ea3920e7da54d01da0aab9984a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "e894b3dba5c71d668d44278c68cb8f5cdd82d1969ea933a6f4c94e4505ca7cbe",
} as const;
