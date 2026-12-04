/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "593885b1347cf6ceeb97687d60c60dbc71479d36fcb502afdf41b69ee804875c",
  "sourceSha256": "837a9d787b9ac47c6eee21df1d9983311d033240320a9b890db8918f04244021",
  "artifactSha256": "442b8602c1f3dbf6af97a26da2adcda8b62608c8b1ad898db9428011b80a92ec",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "442b8602c1f3dbf6af97a26da2adcda8b62608c8b1ad898db9428011b80a92ec",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "09e495514aef0e56a417b4915d0ad85fa4b6c0eb55bc9c55d2e17f66809bc068",
} as const;
