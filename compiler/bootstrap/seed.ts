/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "1dc1ace75e3650186333c711db9616cb7a6f0b7e01dab366975c178afff74f47",
  "artifactSha256": "4b9b7fb7b6c01f3c8c1a119ef8c3c84de996e30ce23ff773d2d2d66d70225eac",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "4b9b7fb7b6c01f3c8c1a119ef8c3c84de996e30ce23ff773d2d2d66d70225eac",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "ca59713341d357ff4bd8a8d9f688b6c2432b9c4c925ad08c1451f1001c8c823c",
} as const;
