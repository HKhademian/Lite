/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-11",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "859a7d3a8dc9c565f35d579dc53deef1dc88b79a4b14f351a76444f4eabfd6f8",
  "artifactSha256": "91e96e060fd4c957ae20f266a6006e66361902076d7fd0815feee429bab14aa1",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "91e96e060fd4c957ae20f266a6006e66361902076d7fd0815feee429bab14aa1",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d880f430cab5ff830fd2a8bbad322aab540ed9c6e48b7c17ded19576f5832bc5",
} as const;
