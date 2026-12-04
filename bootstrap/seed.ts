/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "af5a3bc531d34681f1831cd7cb41b9e219978e11c537797e3a935a85f47abc61",
  "artifactSha256": "caccca7ad7a68728f3db9011bc5c473288b4b921df09c2b7f00d4eb53e71d6c8",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "caccca7ad7a68728f3db9011bc5c473288b4b921df09c2b7f00d4eb53e71d6c8",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "41092d9d3ff0f5fa621b3afcedcc5a0e2a8985dea5d0c83b18de2c807b93fd17",
} as const;
