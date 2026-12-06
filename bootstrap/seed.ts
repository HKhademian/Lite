/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "a43ed27e3a380699772c7e8623fdac17827e1b09e166004368c2189e86443d18",
  "artifactSha256": "b551804ac2ecd4cfd453a974e3fa10502f9ccc89a758282ef8f5ed792c2d35fe",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "b551804ac2ecd4cfd453a974e3fa10502f9ccc89a758282ef8f5ed792c2d35fe",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "757897d6a44419eb888fafb86653dbde8ba20cb657262eebdce7988963f08617",
} as const;
