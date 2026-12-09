/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "8c5b61907f6f8c6d0b51ed81a91c62c942d83c35ab15fab264c854fe22fa199f",
  "artifactSha256": "a1ee42acb35d80b7469ccc48a878b0d4ab40e117c2d9f787c12800987010b663",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a1ee42acb35d80b7469ccc48a878b0d4ab40e117c2d9f787c12800987010b663",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "85d69d3dbfa4bba40f46f076d22241e26c9ed15ce5f015df34578eb66a2ef516",
} as const;
