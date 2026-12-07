/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "887b0dfc0440934e4bbd69ecb351067e1036f29816d6708a6f63df95da78e540",
  "artifactSha256": "40047c9b517e215ae1de10a55f7d7c35058395d62d65c3e342f0072836151f4a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "40047c9b517e215ae1de10a55f7d7c35058395d62d65c3e342f0072836151f4a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d451ecae0d26089ef524c874cd4edaabf5c4550a4347e1744a895fd74ca01a3c",
} as const;
