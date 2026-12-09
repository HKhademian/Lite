/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "4cfa6fc57a22c6ea7d4b7baf6d119ec3036e4df0f8812d1cfb2cfc71222b0059",
  "artifactSha256": "1950356c97ee0bbeddf2de30f307d4036eaa1268023d71ddcfc5f2b341e95e38",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "1950356c97ee0bbeddf2de30f307d4036eaa1268023d71ddcfc5f2b341e95e38",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "129bb63a05a2a96981222b65fd8f39fa49ff3a667121cc40b8b95ff53a961b65",
} as const;
