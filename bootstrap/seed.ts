/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-10",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "d4f2a5cb03e6311d448d301d65344ff7c995a223f40ca884c7752f43de53763a",
  "artifactSha256": "296b3c2b24679bd0221b559211cbcbc4dd5b72834adad9fb68997fe3fff3039c",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "296b3c2b24679bd0221b559211cbcbc4dd5b72834adad9fb68997fe3fff3039c",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "6449fb14be4233addc0b0fce8fe2503ba97bc51e5a62bee1cfbee1991f9446cc",
} as const;
