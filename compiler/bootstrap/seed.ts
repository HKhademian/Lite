/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/v2/v2-root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "5cf182fac7bab6bf17bcd973e7e4b8477233e65b05eace0b5490fcd71baf7af9",
  "artifactSha256": "80d9fd807dd707cd8e1ee3326ca3fd48687a3b3a8b715ec62a0db0e03167b1c5",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "80d9fd807dd707cd8e1ee3326ca3fd48687a3b3a8b715ec62a0db0e03167b1c5",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "3ffcf03008bd2694cfb66fb532f715898646096b911740697eebef3ebeaaed1b",
} as const;
