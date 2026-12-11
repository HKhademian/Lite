/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "a79f766fd794a137d5e1dc109b10ab6dce6e87b1bf7b5eaded57bea6e3a2b1e7",
  "artifactSha256": "588f9c2575a87a7f9b84d0b2ef07edf70759867eb4c634c6973f4c46346196dd",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "588f9c2575a87a7f9b84d0b2ef07edf70759867eb4c634c6973f4c46346196dd",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b019add76e4f1990cf6c8a785766077b2320b3abfdeff5780fdba05f34a1ed11",
} as const;
