/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "a07e0d6839aa5e5bb33b3055b40283deb812bb20374f221937058596a8838ecd",
  "artifactSha256": "d1fb33ed47796a5d138eb176119ffd21c0fe8a8f468480e8e9acbff311c0a0bd",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d1fb33ed47796a5d138eb176119ffd21c0fe8a8f468480e8e9acbff311c0a0bd",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "fed4d47367a6671a0186866f17c0d55e8b42b18b0217f1ce4c18abda8834637f",
} as const;
