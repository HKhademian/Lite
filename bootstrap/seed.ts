/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "edf4e6d0485aa4365d993bc2aa3da0868ee4258a3bbd683721cd055c0dc1814d",
  "artifactSha256": "bfffd7e1272de8099c0df53289634bb6921c9bf2209d31ba3e38ad1eae3b5857",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "bfffd7e1272de8099c0df53289634bb6921c9bf2209d31ba3e38ad1eae3b5857",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "8c9a96b29a14f08d74eabcbe139d5ace8c698080f2cb4d7fd0455bacd14c4d53",
} as const;
