/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-08",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "54e0e578258e0c74ebaf28032d11905cee21e592f5bd6ccbc538daae37eb69bd",
  "artifactSha256": "43b1d68ed1662b1ac7c2ec91075dee5dac84a4baa495012ba7b04aab5c1a1235",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "43b1d68ed1662b1ac7c2ec91075dee5dac84a4baa495012ba7b04aab5c1a1235",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "3065f1d684a7f744fafb14b5e9a8e0fd331e2af0c16713a32475403cb2097aac",
} as const;
