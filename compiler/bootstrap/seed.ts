/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "6124fa6ff7d00874b198f9e1cec1cf8ebf27358443ea6a7e3639f9d60ff9580f",
  "artifactSha256": "22363e2166753937bdd204df31cfe15c04047de035082f1409d86706b54cd2a2",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "22363e2166753937bdd204df31cfe15c04047de035082f1409d86706b54cd2a2",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b669e11b7f4a5cdd01bdf6cb6880e3f7bc610f2492829e79a84011a0d8c19832",
} as const;
