/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/v2/v2-root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "3f0c92191ff08e9d656ffb724553997bdb86b115a98d57e66aa3f34c98eb4a35",
  "artifactSha256": "56fe7f4641b7315959df4e240062db48ee1b731a3b413492d212315e02284187",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "56fe7f4641b7315959df4e240062db48ee1b731a3b413492d212315e02284187",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "c66bab5c708bf11fe96282eb88a8f03d5dc36de511d8d04eb649108cbc1fe198",
} as const;
