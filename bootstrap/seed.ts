/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "b2135368046cc565b45de24e129814117b75747f5f26f889726f9e3966597466",
  "artifactSha256": "7d1bdc7e5d26c6f2c2377f983b1aad83f5050012bd6f2fc355bdab4841e2b270",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "7d1bdc7e5d26c6f2c2377f983b1aad83f5050012bd6f2fc355bdab4841e2b270",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "1ca5dcee2344c36710e4000636318ae70e73b1e76bed72516ddd1a92328d6c41",
} as const;
