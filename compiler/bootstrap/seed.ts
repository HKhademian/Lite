/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "1ba45f918885b2c078f93012f7e69dc94c8ad976f96c60f9aba3662792af467c",
  "artifactSha256": "a3f52ede445f7110b1548436e832f1fef0f121d27cdc14f264cc378038f90404",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a3f52ede445f7110b1548436e832f1fef0f121d27cdc14f264cc378038f90404",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "80f169fe1783867f53e9877bf640d3ddebfd2774e58dafee0a98dffb2972452c",
} as const;
