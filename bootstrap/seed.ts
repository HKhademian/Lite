/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "75aa68a46866a197f8a3c2568220929d040e1a8ce8de106213d73364a4252dae",
  "artifactSha256": "91f38035f66bd6b78ab6c4accaa90487a06160fd1ba2bfa4c82c976883345886",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "91f38035f66bd6b78ab6c4accaa90487a06160fd1ba2bfa4c82c976883345886",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "dae1307df2e38a78d9935319528ae70bb7e2b9a4e9bf2b2163de0bae27e80308",
} as const;
