/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "6b475409b6e9e81033815f92d39aa238a95ff591c474f6d76b782bb526c0e3b7",
  "artifactSha256": "0d53c2f28abfc7046cd87d6588ea0510df79ad566d4f7da7570eeeebe86282e9",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "0d53c2f28abfc7046cd87d6588ea0510df79ad566d4f7da7570eeeebe86282e9",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "5ce05f97e399c2a9753b0a7609348bfc417f84aee3a11562652ecc62cf59222f",
} as const;
