/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "52ed905a2582cd6028f3954cb64a7127af06eafc5ea76aaf0a6a95a1314bace2",
  "artifactSha256": "564859d9cd9df41b63bd0b4e0f84e61ac90b6ed8151796510f576fb5790954ef",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "564859d9cd9df41b63bd0b4e0f84e61ac90b6ed8151796510f576fb5790954ef",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "1c387e671f9d6b1bc11c7d5684e4e46b607368e21c2ddc001d232d2955659e38",
} as const;
