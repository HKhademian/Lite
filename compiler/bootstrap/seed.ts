/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "593885b1347cf6ceeb97687d60c60dbc71479d36fcb502afdf41b69ee804875c",
  "sourceSha256": "5cf76617926ace25883544499b0f94afdece0dbaca063cc4949a5f2a3fb43cf9",
  "artifactSha256": "aff1fdc203444602b9740d43e7f3f54b57d5eb645a8e0e273c56b01553d02682",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "aff1fdc203444602b9740d43e7f3f54b57d5eb645a8e0e273c56b01553d02682",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d79f4e80d13722e65941542877477df13c0d2d55a751adddcccbec8ae3a98ff1",
} as const;
