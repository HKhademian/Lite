/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "cdbcdc42d4fcc90ca753491b35f0d25430bb5e18e834f06d758c19f4b481e55f",
  "artifactSha256": "3260d53cdf65a8c87bf2269e2aff0999448a8e9eacce4920b71e4f454a606e48",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "3260d53cdf65a8c87bf2269e2aff0999448a8e9eacce4920b71e4f454a606e48",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "e64f16bf39de5a35a02e3385800778e9babf56ab99fc6fbbe2a5f74493cb8867",
} as const;
