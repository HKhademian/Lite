/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "2464af45905452caf7eb2a72b11538d0ddd134644bb7a4f715a2f603924d2c82",
  "artifactSha256": "46e08e3809f969dd4326923f21eb405eab8655f4430660ab71bb390901cf4b2f",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "46e08e3809f969dd4326923f21eb405eab8655f4430660ab71bb390901cf4b2f",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "ada6bb60562ec0a791d61d73450cd7208a1c6c5cef520047d5d7e2be637b41f2",
} as const;
