/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "8765b770a74ca3ac1b14ffc65b3e92d96c0c541f887e8d510066e3fc8549997c",
  "artifactSha256": "67971bbf5c929b6995f7ac346cc29fdb9a313f369a04e9d363281a3cfc331199",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "67971bbf5c929b6995f7ac346cc29fdb9a313f369a04e9d363281a3cfc331199",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a54b330698ca3b1c4f97f53e928a9d18f73aa7f1d31bf6ce2b87cdadb4004e3b",
} as const;
