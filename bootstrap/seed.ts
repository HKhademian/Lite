/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "f172321309e854e89012212f8d519c171303640bd1befc0fe40940da3105ed26",
  "artifactSha256": "e5bd9cb10087ba4a35db7e478bc69b328809fec618da6577fd83639442d6ef24",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "e5bd9cb10087ba4a35db7e478bc69b328809fec618da6577fd83639442d6ef24",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "e752b5e9f60a614c483114bede6f7d5f889a034d3d3ac5a6ed65ac6e4e9688de",
} as const;
