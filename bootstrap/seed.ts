/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "0d28c3462934404907ebe28cef0b4e6356fa0cdf9f2a4e8a7eacfe71c8c1ff9f",
  "artifactSha256": "7fb060ecb39c2228af14a7d12a2c21b1861db816249a94679752a4c75a73ec8a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "7fb060ecb39c2228af14a7d12a2c21b1861db816249a94679752a4c75a73ec8a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "f9735475a494deaaa0fdbf8f3a6d3e67d2c06bd9dce12a4d5452723a210489b7",
} as const;
