/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "c3cc416baa8108362a7991b77a5e1247f931af87d748c701426e0f6e0880a2ed",
  "artifactSha256": "f37c1ba462c47613e88148f28faafd373b2a4e7a468ef42eb149f10b34e8f9a3",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "f37c1ba462c47613e88148f28faafd373b2a4e7a468ef42eb149f10b34e8f9a3",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "02bf80c7fca8693f680651a42111a2f241e67cdc34a1bc1a227379fea669ee65",
} as const;
