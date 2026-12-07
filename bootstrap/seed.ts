/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "e07c20a93481aff28c842d2837b219a088dd7a18fd62fa5613a1beee0add417f",
  "artifactSha256": "be89d862a929e68f38d7ea9b8aa833bdbbeea5708560e0edf8b681c293691318",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "be89d862a929e68f38d7ea9b8aa833bdbbeea5708560e0edf8b681c293691318",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "43aa767172f46c63d74a5474e18d5de03841479aab402760dc25eb52d67c3b50",
} as const;
