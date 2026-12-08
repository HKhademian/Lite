/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-08",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "7a336649876635bcae816c663668694878ab27bade064b990e1211b5bfc5091b",
  "artifactSha256": "f9cbf074ce88181fa9d37e05f70b68777bc9af75b57f978554a24240954c2b62",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "f9cbf074ce88181fa9d37e05f70b68777bc9af75b57f978554a24240954c2b62",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "0b80acbdf65fb4a4741d20762034187f522205ff22870ba0001963482f1911ba",
} as const;
