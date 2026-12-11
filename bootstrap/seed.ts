/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "90d8548234e6eee423acf81853ecbc4f9b389aa7d23b4bd519b296d5314e20f9",
  "artifactSha256": "ceee520667ebdfe1e0430219f6acf7e7feb8e2a20ef2b29283128c8ef6374855",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "ceee520667ebdfe1e0430219f6acf7e7feb8e2a20ef2b29283128c8ef6374855",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "c8ac9458300f33dddc8c97325bb7d6063643e8a5188d62ad8a6c2b540c86e512",
} as const;
