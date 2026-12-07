/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "89dbe4f404eb8aa61267334561fc4dc2a8cf1eaef7025d55ba53d0ae3c0c3fd8",
  "artifactSha256": "c3129ec01e08e91a1a8b4056e203ba0089b0a518c30dc3e2d969566265a49a45",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c3129ec01e08e91a1a8b4056e203ba0089b0a518c30dc3e2d969566265a49a45",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "cf18832e5444711820b868a74cad410feed806d15a1e5e81451f7057a2ca6a1d",
} as const;
