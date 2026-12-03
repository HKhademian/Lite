/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "5821730fe7c2abdd28602ffd2cd9ed5184668c6f141fdde7308df02b30133264",
  "sourceSha256": "17198ecdba8fcf117cb29073fbfe407d3b857b06e11d785331d0d02d841a66b7",
  "artifactSha256": "e2cb2f78de10b711763da666235dc75926a5a733d860785b7348012c4833be32",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "e2cb2f78de10b711763da666235dc75926a5a733d860785b7348012c4833be32",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "5c1048077d3e0902495ad83f1b3c952f914d539719cd2adabe6c8c2cb598152c",
} as const;
