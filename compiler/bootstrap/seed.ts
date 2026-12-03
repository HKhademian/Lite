/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/v2/v2-root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "e52d05b26acdc9be79de09d7ccf7c265e6c70f22a599e7cea4c4068874f2cd12",
  "artifactSha256": "48a484b19a05c787c0b08379146c4ade05c3241aab1c79dc943cb2f2b60146cb",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "48a484b19a05c787c0b08379146c4ade05c3241aab1c79dc943cb2f2b60146cb",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "ed36c8414c6b87a6fd88e0bb4bfbb22011f038e2c7cc20f3151459592f88be69",
} as const;
