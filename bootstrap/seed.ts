/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-06",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "54fba2ddcc768aadaf582eb1c714f6fa6c870941ac191e6aef26a83c8d4fa73a",
  "sourceSha256": "56197d41afe9adbeba98ce8ebfeed5f3c039a5d6b1d0378462fadf834f7cc7c5",
  "artifactSha256": "1e658d4ac2b91d5afa027d6e2b1dec61bcb8955711722adb9640ded0812dd91e",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "1e658d4ac2b91d5afa027d6e2b1dec61bcb8955711722adb9640ded0812dd91e",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "37597eccb76329dec4affe031e699abd45e7d529a04275e7f8d6fea2fc841b34",
} as const;
