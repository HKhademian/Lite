/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "5337c1149c4303db5e54aed34ddcc81051ec8b0ab02009167678a17aa997d899",
  "artifactSha256": "e0f99de74ea59f2d6462999e6e465824ff5885788c916aa42e02117f4bb7233d",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "e0f99de74ea59f2d6462999e6e465824ff5885788c916aa42e02117f4bb7233d",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "0afdc23973514060b8847c86f3dd7ebd5fcc7aaff2be3090e363a1199ebeaf58",
} as const;
