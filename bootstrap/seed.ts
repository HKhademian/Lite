/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "2877e12f493f020dbfb23313b8c8944725f000c1e96c250d3c5ec3e4868643b7",
  "artifactSha256": "d259e06b0705c713b803a0d5dfee93b45e7da28d661aa75a6bdc6d10d2249501",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d259e06b0705c713b803a0d5dfee93b45e7da28d661aa75a6bdc6d10d2249501",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "87fafa1282a714f42084b612a8ad971d5c4f531b98213ae0d0cb1dc7469c4a03",
} as const;
