/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "d2726a1a2385d229d43e5ed7e50c0985f1d9ca3516d6865d9622ede52b702dd0",
  "artifactSha256": "517c1a6d7ce425ef2d937077ac4caee3e0f7b8acf54bcf6e5b144bd5d314dff7",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "517c1a6d7ce425ef2d937077ac4caee3e0f7b8acf54bcf6e5b144bd5d314dff7",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "26a9e7df359e7ce7a6506893e9a05ab046c251ea0a2dc0c472d6e1a402ef29bb",
} as const;
