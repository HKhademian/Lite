/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-10",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "6812177033dd41cab4699ddc793d35728436513cf02dbd48192f9155d7d782c6",
  "sourceSha256": "56acd5db0ae94d8c4e00676297182cf137113cc279aeef806e4349980431f053",
  "artifactSha256": "e9254b4b8495733065340065f79abd7d2e6a819589524136283f87a4b360a539",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "e9254b4b8495733065340065f79abd7d2e6a819589524136283f87a4b360a539",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "c6eb9dda17bcb896f65ebd079d4eb0dbfaa154c37b86550d7fa3d0965c3297bf",
} as const;
