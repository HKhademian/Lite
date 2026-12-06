/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "cd450cacf8bd86af1d70d8edeafea23738d519e1766ce1dad5aa811568fb828b",
  "artifactSha256": "18a37134cc4c0d55f8395a43fcd9bbdd4652bc30f6eae044d0a521839234e114",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "18a37134cc4c0d55f8395a43fcd9bbdd4652bc30f6eae044d0a521839234e114",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "c3c6fd26d249aaa9208cfe87936c7e8ff78d080d256d0328ebc48037f8333e13",
} as const;
