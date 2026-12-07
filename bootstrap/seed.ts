/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "b59f6be4b973dd06577094c7e0605182c906e54f15ba3c92ea2a875a5474203a",
  "artifactSha256": "9349be107da8bff3f01b197d771af49587724cb7834840db18287d71f00c7bf8",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "9349be107da8bff3f01b197d771af49587724cb7834840db18287d71f00c7bf8",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b5e2d8d52089ecf592b1134408b8645c0edcb9a3dbad68c1cce70d791ff2b3b5",
} as const;
