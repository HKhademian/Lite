/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "3765f245b1f646402f6a57e5d5a735ac2583b5177ed7e90c3dd5a27d1059997b",
  "artifactSha256": "741614d3effdda05eb0908191c2bf6413ba1e5ab4d33a7696ad8247dd85d75b4",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "741614d3effdda05eb0908191c2bf6413ba1e5ab4d33a7696ad8247dd85d75b4",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "003da693c4fbb2a8021bdad7b69ee51ce89a770e789cc1be3d1c2b7147878f32",
} as const;
