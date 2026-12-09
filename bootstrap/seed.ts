/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "5b6e4b53dd18b5b600e68fbaa28089273e0ae8eb9516916402462399b7c217d9",
  "artifactSha256": "d43a2e5a3f800aaa277e51a3bd4ac4e67d7e531e78b2b26395cbaef1a261db23",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d43a2e5a3f800aaa277e51a3bd4ac4e67d7e531e78b2b26395cbaef1a261db23",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d23bf304e72989914c7dc8790e473aed8c986990d490497d1b62fed3a8fdfd85",
} as const;
