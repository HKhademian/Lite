/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "2f95854048d1f9412294517eea4a2e32404650f103f3f5b179e5b7565d77cc95",
  "artifactSha256": "17bb6eba2fe621ab86da9abcd22e7d78dda42ca899f14119add95be61dd0fbfd",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "17bb6eba2fe621ab86da9abcd22e7d78dda42ca899f14119add95be61dd0fbfd",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "74308130a4187c41f750fd4611e42de748a293319982a8d6e2746354f5976677",
} as const;
