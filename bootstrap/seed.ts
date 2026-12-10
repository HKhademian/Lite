/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-10",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "7dd26d2fbb291ba8a94336dd194684eb27a2e79cbfe9301211cb43d473f8daca",
  "artifactSha256": "d0ba4fcc3fdf7e1753009e19710a6c82fa44671d21459f35f7656774820eee6a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d0ba4fcc3fdf7e1753009e19710a6c82fa44671d21459f35f7656774820eee6a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b931c333fc6d4248cf17e989f9534e69f72f8fb5d92301ebc437d886cdc6fb32",
} as const;
