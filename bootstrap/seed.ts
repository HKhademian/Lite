/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-07",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "df80671b544d246ebe9188bf2b4faf9347982c3ab87a5700b7fc6ed28fece38d",
  "artifactSha256": "354cc097f37bd56a2b7208276b2ba38e0a1efef60328f90795ce2bd607ef6bca",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "354cc097f37bd56a2b7208276b2ba38e0a1efef60328f90795ce2bd607ef6bca",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a3bcc9930ec3e044c32ad7b32d646479c08e96a7c87bb48e88682344172a8349",
} as const;
