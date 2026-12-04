/* Standalone ISO C11 game-engine host embedding LiteVM (`liblitevm.h` + `liblitevm.c`).
 * Demonstrates:
 *  - Loading precompiled `.ltbc` bytecode with zero compiler dependencies
 *  - Registering native C host callbacks (`get_player_x`, `spawn_particle`)
 *  - Running `on_tick(dt)` across 10,000 simulated game frames with `lite_vm_reset_frame_state`
 *  - Deterministic gas-limit preemption on runaway scripts (`LITE_VM_OUT_OF_GAS`)
 *  - Live breakpoint & single-step debugging (`lite_vm_set_breakpoint`, `lite_vm_step`). */

#include <math.h>
#include <stdio.h>
#include <stdlib.h>

#include "liblitevm.h"

typedef struct {
    double player_x;
    int particles_spawned;
    double last_particle_x;
    int last_particle_tick;
} game_world;

static int cb_get_player_x(void *ud, const char *name, const lite_val *args, int argc, lite_val *out) {
    (void)name;
    (void)args;
    (void)argc;
    game_world *w = (game_world *)ud;
    *out = lite_val_float(w->player_x);
    return 0;
}

static int cb_spawn_particle(void *ud, const char *name, const lite_val *args, int argc, lite_val *out) {
    (void)name;
    game_world *w = (game_world *)ud;
    if (argc >= 2) {
        w->last_particle_tick = (int)args[0].int_val;
        w->last_particle_x = args[1].float_val;
    }
    w->particles_spawned += 1;
    *out = lite_val_int((int64_t)w->particles_spawned);
    return 0;
}

static uint8_t *read_entire_file(const char *path, size_t *out_len) {
    FILE *f = fopen(path, "rb");
    if (f == NULL) { return NULL; }
    if (fseek(f, 0, SEEK_END) != 0) { fclose(f); return NULL; }
    long sz = ftell(f);
    if (sz <= 0) { fclose(f); return NULL; }
    if (fseek(f, 0, SEEK_SET) != 0) { fclose(f); return NULL; }
    uint8_t *buf = (uint8_t *)malloc((size_t)sz);
    if (buf == NULL) { fclose(f); return NULL; }
    size_t nr = fread(buf, 1u, (size_t)sz, f);
    fclose(f);
    if (nr != (size_t)sz) { free(buf); return NULL; }
    *out_len = (size_t)sz;
    return buf;
}

int main(int argc, char **argv) {
    if (argc < 2) {
        fprintf(stderr, "Usage: %s <ai.ltbc>\n", argv[0]);
        return 2;
    }

    size_t len = 0u;
    uint8_t *bytes = read_entire_file(argv[1], &len);
    if (bytes == NULL) {
        fprintf(stderr, "host: failed to read %s\n", argv[1]);
        return 1;
    }

    lite_vm vm;
    if (lite_vm_load_ltbc(&vm, bytes, len) != LITE_VM_OK) {
        char err[256];
        lite_vm_last_error(err, sizeof(err));
        fprintf(stderr, "host: load_ltbc failed: %s\n", err);
        free(bytes);
        return 1;
    }
    free(bytes);

    game_world world = { 100.0, 0, 0.0, 0 };
    if (lite_vm_register_host(&vm, "get_player_x", cb_get_player_x, &world) != LITE_VM_OK ||
        lite_vm_register_host(&vm, "spawn_particle", cb_spawn_particle, &world) != LITE_VM_OK) {
        fprintf(stderr, "host: failed to register host callbacks\n");
        lite_vm_close(&vm);
        return 1;
    }

    /* 1. Run 10,000 simulated 60 FPS game frames with per-frame scratch reset */
    const int total_frames = 10000;
    double last_x = 0.0;
    for (int frame = 0; frame < total_frames; frame += 1) {
        lite_val arg = lite_val_float(0.016);
        lite_val res = lite_val_unit();
        int rc = lite_vm_call(&vm, "on_tick", &arg, 1, 10000, &res);
        if (rc != LITE_VM_OK || res.kind != LITE_VAL_FLOAT) {
            char err[256];
            lite_vm_last_error(err, sizeof(err));
            fprintf(stderr, "host: frame %d failed (rc=%d kind=%d): %s\n", frame, rc, (int)res.kind, err);
            lite_vm_close(&vm);
            return 1;
        }
        last_x = res.float_val;
        (void)lite_vm_reset_frame_state(&vm);
    }

    if (world.particles_spawned != 100) {
        fprintf(stderr, "host: expected 100 particles, got %d\n", world.particles_spawned);
        lite_vm_close(&vm);
        return 1;
    }
    if (fabs(last_x - 100.0) > 1e-6) {
        fprintf(stderr, "host: expected enemy_x to converge to 100.0, got %.6f\n", last_x);
        lite_vm_close(&vm);
        return 1;
    }

    /* 2. Verify deterministic gas-limit preemption on runaway script */
    lite_val spin_out = lite_val_unit();
    int spin_rc = lite_vm_call(&vm, "infinite_spin", NULL, 0, 500, &spin_out);
    if (spin_rc != LITE_VM_OUT_OF_GAS) {
        fprintf(stderr, "host: expected LITE_VM_OUT_OF_GAS (%d), got %d\n", LITE_VM_OUT_OF_GAS, spin_rc);
        lite_vm_close(&vm);
        return 1;
    }

    /* 3. Verify live single-step & breakpoint hook */
    (void)lite_vm_arg_clear(vm.handle);
    (void)lite_vm_arg_push_float(vm.handle, 0.016);
    lite_vm__feed_zstr("on_tick");
    if (lite_vm_call_begin_from_str(vm.handle) != LITE_VM_OK) {
        fprintf(stderr, "host: step call_begin failed\n");
        lite_vm_close(&vm);
        return 1;
    }
    int64_t entry_pc = lite_vm_pc(vm.handle);
    (void)lite_vm_set_breakpoint(vm.handle, entry_pc + 1);
    int st0 = (int)lite_vm_step(vm.handle);
    int st1 = (int)lite_vm_run_budget(vm.handle, 1000);
    if ((st0 != LITE_VM_RUNNING && st0 != LITE_VM_HOST_CALL) || st1 != LITE_VM_BREAKPOINT) {
        fprintf(stderr, "host: unexpected step/bp status (%d, %d)\n", st0, st1);
        lite_vm_close(&vm);
        return 1;
    }
    (void)lite_vm_clear_breakpoints(vm.handle);
    lite_vm_close(&vm);

    printf("frames=%d particles=%d final_x=%.2f gas_preempt=ok step_bp=ok\n",
        total_frames, world.particles_spawned, last_x);
    return 0;
}
