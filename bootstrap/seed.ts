/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "b87383114f66255337d395518f64b84e71993b0872543af821d491b9e7cd5335",
  "artifactSha256": "d4c2fe438b34bbfecd1bd95e49ddc774c65bb50e9966274ff834e8c69c04f875",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d4c2fe438b34bbfecd1bd95e49ddc774c65bb50e9966274ff834e8c69c04f875",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b863621e34e30c34d2cb83e4b742dda9a5ba2741b7b1b3fff5e49dbdc1231802",
} as const;
