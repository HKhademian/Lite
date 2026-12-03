/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/v2/v2-root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "8cda6be2555979a1f4f109a8f4aab48e7fe50d3150b9614139333f7e99cbb9bd",
  "artifactSha256": "a2a7b014fb946e6033da18501bd2d9b8e4c8f7e01d48b79164fb508eed5e435c",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a2a7b014fb946e6033da18501bd2d9b8e4c8f7e01d48b79164fb508eed5e435c",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "8da44acde5f1f57e4e1f000135aaa6e28693da454dab281477ed356055f30f4d",
} as const;
