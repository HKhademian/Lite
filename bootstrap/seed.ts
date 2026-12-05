/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-05",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "6010704958510780e28ea0ba5f835016805654c369143bea09b5330fb3f0e8aa",
  "artifactSha256": "c4af2cde1c9c23a84fe2a71fbf2f8904960c2377fccc123bf5d20f6c31dba905",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c4af2cde1c9c23a84fe2a71fbf2f8904960c2377fccc123bf5d20f6c31dba905",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "4b039b4eda2f30309176fcc3e60a8976a93c4ce8318ee57b25874fa174848d3c",
} as const;
