/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-08",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "aec1532ba711ef8ea6538f911a3c364c4da7cdf5b7ed66536ac03bd2c72af40b",
  "artifactSha256": "405d6b5ed1c517ff76f7bb24f58fdfa65aa4389426569e969a380a3acfa6ea35",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "405d6b5ed1c517ff76f7bb24f58fdfa65aa4389426569e969a380a3acfa6ea35",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b1755b5278c972ff0f64947c38131b470ceb1362cb6f82d324b520a08dda8c85",
} as const;
