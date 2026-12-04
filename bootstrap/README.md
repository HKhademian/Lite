# Generated bootstrap compilers (`compiler.c` and `compiler.wasm`)

This directory tracks **two** Lite-generated v2 bootstrap seeds in version control alongside their lightweight host shims:

1. **`compiler.c`** — Checked-in standalone C11 bootstrap compiler generated directly from [`lib/lite/compiler/root.lts`](lite://repo/lib/lite/compiler/root.lts). Any standard C11 compiler (`cc -std=c11 -Wall -Wextra -Werror -O2 bootstrap/compiler.c -o dist/bootstrap/litec`) builds the native v2 compiler binary (`litec`) with **zero Node.js dependency** and **zero `-lm` dependency**.
2. **`compiler.wasm`** — Checked-in standalone Direct `.wasm` bootstrap compiler generated from the same Lite source graph, runnable under Node.js via [`compiler-wasm-host.ts`](lite://repo/bootstrap/compiler-wasm-host.ts) and inside the browser Playground.
3. **`igniter.ts`** — Thin Node.js bootstrap launcher that compiles `compiler.c` into `dist/bootstrap/litec` (or runs `compiler.wasm`) and ignites all native CLI tools in `dist/tools/`.

[seed.ts](lite://repo/bootstrap/seed.ts) records the SHA-256 provenance for `compiler.c`, `compiler.wasm`, and the compiler source graph hash. Both native C11 and Direct `.wasm` bootstrap paths reach a byte-identical 3-generation self-hosting fixed point.

Running `./bin/lite-wipe` (or `./bin/lite-ignite --wipe`) wipes untracked and ignored artifacts cleanly and re-ignites `dist/` from the checked-in seeds. Edit compiler behavior in `lib/lite/compiler/` and `lib/internal/` / `lib/type/` / `lib/core/`, never in generated seeds.

## Routine bootstrap commands

```sh
./bin/lite bootstrap verify
./bin/lite bootstrap promote
./bootstrap/build-native-cli.sh
./bootstrap/self-host-c.sh --out /tmp/lite-selfhost-c
node igniter/node_modules/typescript/bin/tsc -p bootstrap/tsconfig.json
```

`./bin/lite bootstrap verify` runs strict `tsc`, 3-generation native C11 and Direct `.wasm` self-hosting fixed points, `igniter.ts --check`, and `seed.ts` provenance validation. `./bin/lite bootstrap promote` rebuilds and verifies the 3-generation ladders before atomically refreshing `compiler.c`, `compiler.wasm`, and `seed.ts`.
