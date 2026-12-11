/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "d0761c1348c07c3e581b35fb956f1ddea0cec7ba88cb3f1b5722f26601ac86ab",
  "artifactSha256": "752b798385aaeb7ebcf9a4b280dcd6825745b89cd5078a8e8f33decfbde04ea2",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "752b798385aaeb7ebcf9a4b280dcd6825745b89cd5078a8e8f33decfbde04ea2",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a2b37d6239c706f82c1719277a3a2ffdbd783f8430d78e1913bec8e680156d6f",
} as const;
