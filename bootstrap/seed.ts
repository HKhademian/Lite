/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "7d2f4e55a50ac9d1ed002de6b20547377264706b07f1d2fe9aa3616c64ff8cf7",
  "artifactSha256": "a1d08bd740b0c6a79d435e3a2ec19d4b6ab9b593b7c82f5c64243c7e3e6a8a3b",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a1d08bd740b0c6a79d435e3a2ec19d4b6ab9b593b7c82f5c64243c7e3e6a8a3b",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "dcb3f7078652b1d510c1123a0aef30f3b67c7eda3627f9d4a094081289567182",
} as const;
