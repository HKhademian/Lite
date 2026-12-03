/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "b6d24b01ee38e169db0dd5f47567dd20d1532b476e3a3c3f4a920efa2a449642",
  "artifactSha256": "a8a16959b298e9c4df9308c2fb7aab7d2ebc485a18b8e878d81b5e99df9c65ee",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a8a16959b298e9c4df9308c2fb7aab7d2ebc485a18b8e878d81b5e99df9c65ee",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d9d961d5752bae799bbd8442b0b3f0cff7b47cf57c53f9833b2a24998b03d7b0",
} as const;
