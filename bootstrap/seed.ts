/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "5327c3d278aac9bed4a05dbe874ae12490e27f4c1fb4605c259174855032384e",
  "artifactSha256": "79bf625b162ba1251b26950a175e3882c3cc3d2e84723e0ceec89f17170eae9a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "79bf625b162ba1251b26950a175e3882c3cc3d2e84723e0ceec89f17170eae9a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "28575045dfbcb241cee7cde651ce2ca4ed5687f58d33fa195e3256888939ae10",
} as const;
