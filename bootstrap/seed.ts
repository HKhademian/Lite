/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "6d9befbe82da6495469db2df3f53b4bc9d80cf80213b6ce2809757e223f460a3",
  "artifactSha256": "b3a6cfff48d95698957b1ca87f427b5c34b7071d3606f880e79d124a3c28f183",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "b3a6cfff48d95698957b1ca87f427b5c34b7071d3606f880e79d124a3c28f183",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "1f10ceff01fd2b17a158ec6ba33811f0555602a8687d50bfeb3a6969c443c78c",
} as const;
