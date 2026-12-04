/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-05",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "d0e7a7470bd9fe71950dde5eb22398d3cc0d1be73e439aeb014e70aebae9ea69",
  "artifactSha256": "af2267bb0af96bad69228ac0917259297fb7721a51c737c5fe3de8945c779958",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "af2267bb0af96bad69228ac0917259297fb7721a51c737c5fe3de8945c779958",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "42002266581a27a554ead391ca6fd1946d5e9647954b7e5513eec97d4a294a35",
} as const;
