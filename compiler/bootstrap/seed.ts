/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "2b5f50bdd205573f5f4c364c7a03717c2c54bde549eceb493b7a946985435bbd",
  "artifactSha256": "c51d8499b27a64a59edf38bf86ab946621b98bfe10c9116cb07130972bc4208a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c51d8499b27a64a59edf38bf86ab946621b98bfe10c9116cb07130972bc4208a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "0f00a4d4c1db687159b139bd274dac0cc4e99173e811e3d89c57ff261b8c73b8",
} as const;
