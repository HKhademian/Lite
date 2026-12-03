/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "18db31120a9324ee4185403b189b66265eeed8d006a1abe97f8b557fd3eb7918",
  "artifactSha256": "3a8bc5193a50d77eed4025650ea1530c54a4498b0ef5f9b5c7393812065b4591",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "3a8bc5193a50d77eed4025650ea1530c54a4498b0ef5f9b5c7393812065b4591",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "5c9cfd3ef7cf7af3bea47faec7f1678063a79d2f70d74516e7f68af217843839",
} as const;
