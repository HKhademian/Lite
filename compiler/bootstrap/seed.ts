/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/v2/v2-root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-03",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "7d56429a617379cec166dd176ace44cd0d043599dcffea34b82b18451fea550a",
  "sourceSha256": "e0bddfe1a49b2fdaf27835001fa6260f2c84b19e3f293948d28c2cff4c891a89",
  "artifactSha256": "07c786694099e4ac09bc90cc195d49c8d141b8eb0c1450e7901d65e816f0c67a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "07c786694099e4ac09bc90cc195d49c8d141b8eb0c1450e7901d65e816f0c67a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "8f66b573d90e65f0d58e80cb05f754693eb9bc0bc251a75f172fdc82282b5f90",
} as const;
