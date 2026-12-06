/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "b7268f3ed4d2ceeec5da77b717c671ebbeff1f52b57783b88e446def03865732",
  "artifactSha256": "93216aafdba28e7e11d41966c6fbad7f38fcae136b9b0764c08b87c1dcb78e51",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "93216aafdba28e7e11d41966c6fbad7f38fcae136b9b0764c08b87c1dcb78e51",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "30e325ee9a05255a5e1660ee17dff0aef6ac27f08256c8c105bd7febd3eca3a0",
} as const;
