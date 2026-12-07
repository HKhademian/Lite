/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "998eb67d1fd3e192c3d2179ef94801b082f00cc9f594c48085b3653df56cdc38",
  "artifactSha256": "ec61218ab4a7df0e3e595ef38d65d0711e47c8a145ad3351739397c3b0c594cd",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "ec61218ab4a7df0e3e595ef38d65d0711e47c8a145ad3351739397c3b0c594cd",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "9b5c11aa230e93bdf0d72c77dded567b550dabb703316538460cf29e348fad7c",
} as const;
