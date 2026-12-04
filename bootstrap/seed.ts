/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-05",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "cc42a5b52edcc3827c8d73838712a26ba286751a923407f31a3b2f8057017950",
  "artifactSha256": "c65d14d95b7ef8a7771c5c0f1c2f5608cc787379397678aa5519806f04702b37",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c65d14d95b7ef8a7771c5c0f1c2f5608cc787379397678aa5519806f04702b37",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "85ba962d79d74e6b3ababc644bb2d611ea5c5ffdd388d437096dcf65a81ac6a6",
} as const;
