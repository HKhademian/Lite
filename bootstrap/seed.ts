/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-10",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "03e001585c447683cba71b5745ef4b79678b952a45f8918fe4490b50e7b60c0c",
  "artifactSha256": "02b8e4a460a08b5f0b5cd9230f023bfa9638b9fa8381216eeb9c517b437ce91a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "02b8e4a460a08b5f0b5cd9230f023bfa9638b9fa8381216eeb9c517b437ce91a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "de02843f1cea24ba0231f8ddf2a2668fd317f4b561c6e7ded96c99a4941c349c",
} as const;
