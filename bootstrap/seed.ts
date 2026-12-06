/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "dbb94bebe338046e923d916a35c76bd066ec0f8ca38bec16446b94c28bf8d323",
  "artifactSha256": "75d4ac95db0341d2d0cc06bf8096ad1c6c5a896b1843ab53326a2e6e61262ab4",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "75d4ac95db0341d2d0cc06bf8096ad1c6c5a896b1843ab53326a2e6e61262ab4",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a5d6137f567dda982ac5cf5c2e3ef271896b7c2f1fd55429e6885c76fcf4cfcd",
} as const;
