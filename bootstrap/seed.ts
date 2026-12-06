/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "25e23e4c6da18776c8906b4d6d84c2b7348342bc5ecba38bb021260042ede77c",
  "artifactSha256": "088476751feb2ad07077f3e36eb144ecd6e916c9cee0f6e31f156c81080f14ea",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "088476751feb2ad07077f3e36eb144ecd6e916c9cee0f6e31f156c81080f14ea",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "990cf5089fd453e71ea69e6fdca8f38c30da37a24e73158fb0cb81a505ce6272",
} as const;
