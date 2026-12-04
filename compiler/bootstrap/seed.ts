/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "593885b1347cf6ceeb97687d60c60dbc71479d36fcb502afdf41b69ee804875c",
  "sourceSha256": "f3dec889c64c3f04fab649ca29039d1ede3a82611fce891a699db54ffba3451d",
  "artifactSha256": "c47a97b89fa28c06c6915b012bb6356993e3d19817784bc4da01776e451165f7",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c47a97b89fa28c06c6915b012bb6356993e3d19817784bc4da01776e451165f7",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "9d1f9308828a91c003b08ca9eb4f3fc85eda4ebfc4e1a33ecf4f19cc0a4ba644",
} as const;
