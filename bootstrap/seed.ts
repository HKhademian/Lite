/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-12",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "26522eeb7e65613b738341df233bb6abbca2e7c35922ec5286525a837201062c",
  "artifactSha256": "952d5529ecac9b4a3723454fe945f8bca085d5877c20b87887469f8f8aaf01a2",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "952d5529ecac9b4a3723454fe945f8bca085d5877c20b87887469f8f8aaf01a2",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "11d58c7d0c27c3adf69367c47e57423695cc7ba2f2eeca693d33cd468358f24d",
} as const;
