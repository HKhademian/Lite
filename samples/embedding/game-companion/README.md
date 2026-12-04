# Game-Loop Companion (`liblitevm` Embedding Sample)

This standalone C11 sample demonstrates embedding LiteVM as a Lua-like scripting companion using [`lib/lite/vm/embed.lt`](lite://repo/lib/lite/vm/embed.lt) and [`lib/lite/vm/liblitevm.h`](lite://repo/lib/lite/vm/liblitevm.h).

## What It Verifies

1. **Ahead-of-time `.ltbc` compilation:** Compiles [`ai.lts`](lite://repo/samples/embedding/game-companion/ai.lts) to portable binary `.ltbc` bytecode (`--emit=ltbc`).
2. **Freestanding C11 VM library (`liblitevm.c`):** Emits `liblitevm.c` via `--emit=c --library` with zero compiler or OS/POSIX dependencies (compiles cleanly under both `-std=c11 -O3 -Wall -Wextra -Werror` and `-ffreestanding -D_LITE_FREESTANDING`).
3. **10,000-frame deterministic loop:** Invokes `on_tick(0.016)` across 10,000 frames with native C host callbacks (`get_player_x`, `spawn_particle`) and per-frame scratch reclamation (`lite_vm_reset_frame_state`).
4. **Bounded gas preemption & debugging:** Verifies `LITE_VM_OUT_OF_GAS` preemption on `infinite_spin()` and live breakpoint/single-step execution.

## Build & Run

```sh
./dist/bootstrap/litec --emit=ltbc --root . samples/embedding/game-companion/ai.lts -o /tmp/ai.ltbc
./dist/bootstrap/litec --emit=c --library --root . lib/lite/vm/embed.lt -o /tmp/liblitevm.c
cc -std=c11 -O3 -Wall -Wextra -Werror -Ilib/lite/vm samples/embedding/game-companion/host.c /tmp/liblitevm.c -o /tmp/game-companion
/tmp/game-companion /tmp/ai.ltbc
```
