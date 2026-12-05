/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-05",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "05c2b0955597fa21464911e9acbc88068ccbc51d1d00523638df33818450e7b1",
  "artifactSha256": "53e3c6d8a0c07eae2a073c4ac1a8e52319c769373d7edf501eda5673c758c2e3",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "53e3c6d8a0c07eae2a073c4ac1a8e52319c769373d7edf501eda5673c758c2e3",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "2f20c420555f31c6bf419ae36e94a2eba96a80c8fd2f722583518dead1f2f5de",
} as const;
