/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "8144ce0cac212cbd428e1ab454e66a64f8d7f41937c722a206fea790d41fff67",
  "artifactSha256": "b8513a270bb1ba287bab6eb4187a8502c304d0f0087b5bce49ceca985fd88cd6",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "b8513a270bb1ba287bab6eb4187a8502c304d0f0087b5bce49ceca985fd88cd6",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "674d18fdeaa96d8d68828542ab7b407f47d95ad52d11dcf6ac9bf32808e63d5d",
} as const;
