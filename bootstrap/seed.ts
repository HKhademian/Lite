/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-04",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "b43d67374d7730d8b6a35f59d02801cd10af91adf6ba8042a7ebe9048eba3a1c",
  "artifactSha256": "5b3ff68212cef800eb18673cb4c3c2d6499e079fc0b69a0a3ee87606dac1e867",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "5b3ff68212cef800eb18673cb4c3c2d6499e079fc0b69a0a3ee87606dac1e867",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a32fd74be6e51a039f2bb98aec048708c3266fa3740e82c491690058ecae889f",
} as const;
