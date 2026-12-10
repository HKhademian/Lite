/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-10",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "95ffead1edd0561f35a29b27def7bf8e6a09177c5d3a6e1818c50dec26b66f3f",
  "artifactSha256": "2247959cfd4b96e7c2826bb8687a5e83929fb0b9e6f15573bd8f5820414e1463",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "2247959cfd4b96e7c2826bb8687a5e83929fb0b9e6f15573bd8f5820414e1463",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "6aa2fd85709398ae8b3ad285f6d612fdd4e8b15dbadb16c6bb8c0ee46e473a7a",
} as const;
