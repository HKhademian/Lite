/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-12",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "29484fccfb89262efbce2152837d351494ecd6335b1d418f9c417310b794b06f",
  "artifactSha256": "dc956bbefebf56639b559a25882efa8bc77bfb7040572de4fb1c565b45fb0149",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "dc956bbefebf56639b559a25882efa8bc77bfb7040572de4fb1c565b45fb0149",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "9903cbdc9e47876374a98879cbb10a5c1a294f0fce262418a1b3f1f8960555ab",
} as const;
