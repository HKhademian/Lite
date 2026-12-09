/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-09",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "3688850dbbbcd2e273870eaa91c6a866f584fca45d9498a7f6178e8db88afda0",
  "artifactSha256": "9bc6453daaf253aa34f0fafe8d5e2fdffe75205036ac8f43a7edfa68f4ba7058",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "9bc6453daaf253aa34f0fafe8d5e2fdffe75205036ac8f43a7edfa68f4ba7058",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "2f0c395a08a80b4b90b9e8b010a30ced9ba2ac454d008f07d88e8c22c8a5e681",
} as const;
