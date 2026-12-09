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
  "artifactSha256": "24254f987ee4445392bf7e9d5947adf60bc328fa46ac28ddb4f242989118d07c",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "24254f987ee4445392bf7e9d5947adf60bc328fa46ac28ddb4f242989118d07c",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "4ccb231b319aa8f7021dc2db01a9173166443c24465245c7cfc0ad829feeb25c",
} as const;
