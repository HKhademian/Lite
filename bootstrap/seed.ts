/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "4c93b152170e3dd0447b8e16ca25a21fc97b10719d52945ecdee672e30918b71",
  "artifactSha256": "bf3959cc67173b2ce63e8c1d9283fcbf8afe634eebf1931d5eb3f632d3fb3157",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "bf3959cc67173b2ce63e8c1d9283fcbf8afe634eebf1931d5eb3f632d3fb3157",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b2fae6847d6c734e4917b0fa2035304109b3079ce06fe66cd9262d2f46bc583d",
} as const;
