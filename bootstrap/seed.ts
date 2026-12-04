/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "c21a6324a51cca2273022482c2ae5d141aa19e85cfeb7d58373423c971b8d8f6",
  "artifactSha256": "2f9d8a1cb861fb1d9c1637179c1b3a4f27f80dd6e5ca2d2bafb0081636d1c79e",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "2f9d8a1cb861fb1d9c1637179c1b3a4f27f80dd6e5ca2d2bafb0081636d1c79e",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "c4d6a817e31b188fc5cacfb1b2656b19e9ea692fa902191e42ce5fbb47b350dc",
} as const;
