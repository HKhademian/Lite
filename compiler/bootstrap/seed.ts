/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "593885b1347cf6ceeb97687d60c60dbc71479d36fcb502afdf41b69ee804875c",
  "sourceSha256": "5347e0c0bf136398daf487a2244732114ebe55ebfb937240118cc77cbe783554",
  "artifactSha256": "c6c54c2a26eaea865ec3feb05f6cb3c537c55b2718e59de6cefd013c132a621a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c6c54c2a26eaea865ec3feb05f6cb3c537c55b2718e59de6cefd013c132a621a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a44e8123dacec3a347ce4ef5a37fd811d5f035ab6c0bae7185ce967d68b0409b",
} as const;
