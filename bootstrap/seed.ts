/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "9b612a3d165089326ed45475a1167810bc70629489923f2dd69cdddf563ace7a",
  "artifactSha256": "d6bbb85fd5d43c8ecd4b5dcd179214048ea947cf8abd7080b943299a8603da03",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d6bbb85fd5d43c8ecd4b5dcd179214048ea947cf8abd7080b943299a8603da03",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "fd4cf4965e6dccb9d0b91143e9e68a5cb683c7115c90138216f5666773e5d0e5",
} as const;
