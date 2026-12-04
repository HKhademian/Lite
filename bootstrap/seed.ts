/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "fb981c9201c7f0f0b3d13d3081def0afb62d1485d56aff8b1c42266904d72f78",
  "artifactSha256": "786a5168c3ffc11cdbedff416bd6e58c2726856eab481e570bd077ebda39adc3",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "786a5168c3ffc11cdbedff416bd6e58c2726856eab481e570bd077ebda39adc3",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "e5c8092605c92f76d7a3feea0374612f29f1c3fa2b28758c8624974b912252fe",
} as const;
