/* Freestanding ISO C11 Embedding API for LiteVM (`lib/lite/vm/liblitevm.h`).
 * Link against `liblitevm.c` generated via `litec --emit=c --library lib/lite/vm/embed.lt -o liblitevm.c`.
 * Zero libc/OS header dependencies: includes only <stdint.h>, <stdbool.h>, <stddef.h>. */

#ifndef LITE_LIBLITEVM_H
#define LITE_LIBLITEVM_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Status codes returned by `lite_vm_call` and `lite_vm_step` */
#define LITE_VM_ERR        (-1)
#define LITE_VM_OK           0
#define LITE_VM_HOST_CALL    1
#define LITE_VM_OUT_OF_GAS   2
#define LITE_VM_BREAKPOINT   3
#define LITE_VM_RUNNING      4

/* Value kind tags matching `LvmValKind` */
typedef enum {
    LITE_VAL_UNIT   = 0,
    LITE_VAL_BOOL   = 1,
    LITE_VAL_INT    = 2,
    LITE_VAL_FLOAT  = 3,
    LITE_VAL_STRING = 4,
    LITE_VAL_RECORD = 5,
    LITE_VAL_ENUM   = 6
} lite_val_kind;

typedef struct {
    lite_val_kind kind;
    int64_t int_val;
    double float_val;
    bool bool_val;
    const char *str_val;
    size_t str_len;
} lite_val;

static inline lite_val lite_val_unit(void) {
    lite_val v = { LITE_VAL_UNIT, 0, 0.0, false, NULL, 0u };
    return v;
}
static inline lite_val lite_val_int(int64_t x) {
    lite_val v = { LITE_VAL_INT, x, 0.0, false, NULL, 0u };
    return v;
}
static inline lite_val lite_val_float(double x) {
    lite_val v = { LITE_VAL_FLOAT, 0, x, false, NULL, 0u };
    return v;
}
static inline lite_val lite_val_bool(bool b) {
    lite_val v = { LITE_VAL_BOOL, b ? 1 : 0, 0.0, b, NULL, 0u };
    return v;
}
static inline lite_val lite_val_cstr(const char *s) {
    size_t n = 0u;
    if (s != NULL) { while (s[n] != '\0') { n += 1u; } }
    lite_val v = { LITE_VAL_STRING, 0, 0.0, false, s, n };
    return v;
}

/* Native host callback signature (game-engine hooks, ECS, audio, async Submit/Park) */
typedef int (*lite_host_fn)(
    void *userdata,
    const char *name,
    const lite_val *args,
    int argc,
    lite_val *out
);

#ifndef LITE_VM_MAX_HOSTS
#define LITE_VM_MAX_HOSTS 64
#endif

typedef struct {
    int64_t handle;
    lite_host_fn host_cbs[LITE_VM_MAX_HOSTS];
    void *host_ud[LITE_VM_MAX_HOSTS];
    const char *host_names[LITE_VM_MAX_HOSTS];
    int host_count;
} lite_vm;

/* Low-level pure-scalar symbols exported by `liblitevm.c` (`lib/lite/vm/embed.lt`) */
extern void lite_vm_buf_reset(void);
extern void lite_vm_buf_push(int64_t byte_val);
extern void lite_vm_str_reset(void);
extern void lite_vm_str_push(int64_t byte_val);
extern int64_t lite_vm_err_len(void);
extern int64_t lite_vm_err_byte(int64_t idx);
extern int64_t lite_vm_load_from_buf(void);
extern int64_t lite_vm_destroy(int64_t vm_id);
extern int64_t lite_vm_register_host_from_str(int64_t vm_id);
extern int64_t lite_vm_arg_clear(int64_t vm_id);
extern int64_t lite_vm_arg_push_int(int64_t vm_id, int64_t v);
extern int64_t lite_vm_arg_push_float(int64_t vm_id, double v);
extern int64_t lite_vm_arg_push_bool(int64_t vm_id, int64_t v);
extern int64_t lite_vm_arg_push_str_from_buf(int64_t vm_id);
extern int64_t lite_vm_call_begin_from_str(int64_t vm_id);
extern int64_t lite_vm_run_budget(int64_t vm_id, int64_t gas_limit);
extern int64_t lite_vm_step(int64_t vm_id);
extern int64_t lite_vm_set_breakpoint(int64_t vm_id, int64_t pc);
extern int64_t lite_vm_clear_breakpoints(int64_t vm_id);
extern int64_t lite_vm_reset_frame(int64_t vm_id);
extern int64_t lite_vm_pc(int64_t vm_id);
extern int64_t lite_vm_steps(int64_t vm_id);
extern int64_t lite_vm_pending_host_id(int64_t vm_id);
extern int64_t lite_vm_pending_host_argc(int64_t vm_id);
extern int64_t lite_vm_pending_host_arg_kind(int64_t vm_id, int64_t idx);
extern int64_t lite_vm_pending_host_arg_int(int64_t vm_id, int64_t idx);
extern double  lite_vm_pending_host_arg_float(int64_t vm_id, int64_t idx);
extern int64_t lite_vm_pending_host_arg_bool(int64_t vm_id, int64_t idx);
extern int64_t lite_vm_resume_host_unit(int64_t vm_id);
extern int64_t lite_vm_resume_host_int(int64_t vm_id, int64_t v);
extern int64_t lite_vm_resume_host_float(int64_t vm_id, double v);
extern int64_t lite_vm_resume_host_bool(int64_t vm_id, int64_t v);
extern int64_t lite_vm_resume_host_str_from_buf(int64_t vm_id);
extern int64_t lite_vm_res_kind(int64_t vm_id);
extern int64_t lite_vm_res_int(int64_t vm_id);
extern double  lite_vm_res_float(int64_t vm_id);
extern int64_t lite_vm_res_bool(int64_t vm_id);
extern int64_t lite_vm_res_str_len(int64_t vm_id);
extern int64_t lite_vm_res_str_byte(int64_t idx);
extern int64_t lite_vm_stdout_len(int64_t vm_id);
extern int64_t lite_vm_stdout_byte(int64_t idx);

static inline void lite_vm__feed_cstr(const char *s, size_t n) {
    lite_vm_str_reset();
    for (size_t i = 0u; i < n; i += 1u) {
        lite_vm_str_push((int64_t)(unsigned char)s[i]);
    }
}

static inline void lite_vm__feed_zstr(const char *s) {
    size_t n = 0u;
    if (s != NULL) { while (s[n] != '\0') { n += 1u; } }
    lite_vm__feed_cstr(s, n);
}

/** Loads a binary `.ltbc` buffer into `vm_out`. Returns `LITE_VM_OK` (0) or `LITE_VM_ERR` (-1). */
static inline int lite_vm_load_ltbc(lite_vm *vm_out, const uint8_t *buf, size_t len) {
    if (vm_out == NULL || buf == NULL || len == 0u) { return LITE_VM_ERR; }
    vm_out->handle = -1;
    vm_out->host_count = 0;
    for (int i = 0; i < LITE_VM_MAX_HOSTS; i += 1) {
        vm_out->host_cbs[i] = NULL;
        vm_out->host_ud[i] = NULL;
        vm_out->host_names[i] = NULL;
    }
    lite_vm_buf_reset();
    for (size_t i = 0u; i < len; i += 1u) {
        lite_vm_buf_push((int64_t)buf[i]);
    }
    int64_t h = lite_vm_load_from_buf();
    if (h < 0) { return LITE_VM_ERR; }
    vm_out->handle = h;
    return LITE_VM_OK;
}

/** Registers a native C host callback for `#extern` hook `name`. */
static inline int lite_vm_register_host(lite_vm *vm, const char *name, lite_host_fn cb, void *userdata) {
    if (vm == NULL || vm->handle < 0 || name == NULL || cb == NULL) { return LITE_VM_ERR; }
    lite_vm__feed_zstr(name);
    int64_t id = lite_vm_register_host_from_str(vm->handle);
    if (id < 0 || id >= LITE_VM_MAX_HOSTS) { return LITE_VM_ERR; }
    vm->host_cbs[id] = cb;
    vm->host_ud[id] = userdata;
    vm->host_names[id] = name;
    if ((int)id >= vm->host_count) { vm->host_count = (int)id + 1; }
    return LITE_VM_OK;
}

/** Invokes `fn_name(args[0..argc])` with bounded `gas_limit` (`0` = unlimited), dispatching registered host hooks inline. */
static inline int lite_vm_call(
    lite_vm *vm,
    const char *fn_name,
    const lite_val *args,
    int argc,
    int64_t gas_limit,
    lite_val *out
) {
    if (vm == NULL || vm->handle < 0 || fn_name == NULL) { return LITE_VM_ERR; }
    (void)lite_vm_arg_clear(vm->handle);
    for (int i = 0; i < argc; i += 1) {
        switch (args[i].kind) {
            case LITE_VAL_INT:   (void)lite_vm_arg_push_int(vm->handle, args[i].int_val); break;
            case LITE_VAL_FLOAT: (void)lite_vm_arg_push_float(vm->handle, args[i].float_val); break;
            case LITE_VAL_BOOL:  (void)lite_vm_arg_push_bool(vm->handle, args[i].bool_val ? 1 : 0); break;
            case LITE_VAL_STRING:
                lite_vm__feed_cstr(args[i].str_val, args[i].str_len);
                (void)lite_vm_arg_push_str_from_buf(vm->handle);
                break;
            default:
                (void)lite_vm_arg_push_int(vm->handle, args[i].int_val);
                break;
        }
    }
    lite_vm__feed_zstr(fn_name);
    if (lite_vm_call_begin_from_str(vm->handle) != LITE_VM_OK) { return LITE_VM_ERR; }

    for (;;) {
        int status = (int)lite_vm_run_budget(vm->handle, gas_limit);
        if (status == LITE_VM_HOST_CALL) {
            int64_t hid = lite_vm_pending_host_id(vm->handle);
            if (hid < 0 || hid >= LITE_VM_MAX_HOSTS || vm->host_cbs[hid] == NULL) {
                return LITE_VM_ERR;
            }
            int hargc = (int)lite_vm_pending_host_argc(vm->handle);
            if (hargc > 16) { hargc = 16; }
            lite_val hargs[16];
            for (int a = 0; a < hargc; a += 1) {
                lite_val_kind k = (lite_val_kind)lite_vm_pending_host_arg_kind(vm->handle, a);
                hargs[a] = lite_val_unit();
                hargs[a].kind = k;
                if (k == LITE_VAL_INT || k == LITE_VAL_ENUM) { hargs[a].int_val = lite_vm_pending_host_arg_int(vm->handle, a); }
                else if (k == LITE_VAL_FLOAT) { hargs[a].float_val = lite_vm_pending_host_arg_float(vm->handle, a); }
                else if (k == LITE_VAL_BOOL) { hargs[a].bool_val = lite_vm_pending_host_arg_bool(vm->handle, a) != 0; }
            }
            lite_val hres = lite_val_unit();
            int cb_rc = vm->host_cbs[hid](vm->host_ud[hid], vm->host_names[hid], hargs, hargc, &hres);
            if (cb_rc != 0) { return LITE_VM_ERR; }
            switch (hres.kind) {
                case LITE_VAL_INT:    (void)lite_vm_resume_host_int(vm->handle, hres.int_val); break;
                case LITE_VAL_FLOAT:  (void)lite_vm_resume_host_float(vm->handle, hres.float_val); break;
                case LITE_VAL_BOOL:   (void)lite_vm_resume_host_bool(vm->handle, hres.bool_val ? 1 : 0); break;
                case LITE_VAL_STRING:
                    lite_vm__feed_cstr(hres.str_val, hres.str_len);
                    (void)lite_vm_resume_host_str_from_buf(vm->handle);
                    break;
                default:
                    (void)lite_vm_resume_host_unit(vm->handle);
                    break;
            }
            continue;
        }
        if (status == LITE_VM_OK && out != NULL) {
            lite_val rv = lite_val_unit();
            rv.kind = (lite_val_kind)lite_vm_res_kind(vm->handle);
            if (rv.kind == LITE_VAL_INT || rv.kind == LITE_VAL_ENUM) { rv.int_val = lite_vm_res_int(vm->handle); }
            else if (rv.kind == LITE_VAL_FLOAT) { rv.float_val = lite_vm_res_float(vm->handle); }
            else if (rv.kind == LITE_VAL_BOOL) { rv.bool_val = lite_vm_res_bool(vm->handle) != 0; }
            *out = rv;
        }
        return status;
    }
}

/** Resets per-frame scratch stack/locals/heap while preserving persistent script globals. */
static inline int lite_vm_reset_frame_state(lite_vm *vm) {
    if (vm == NULL || vm->handle < 0) { return LITE_VM_ERR; }
    return (int)lite_vm_reset_frame(vm->handle);
}

/** Copies the last VM error message into `out` (NUL-terminated). */
static inline size_t lite_vm_last_error(char *out, size_t cap) {
    int64_t n = lite_vm_err_len();
    if (out == NULL || cap == 0u) { return (size_t)n; }
    size_t copy_n = (size_t)n < (cap - 1u) ? (size_t)n : (cap - 1u);
    for (size_t i = 0u; i < copy_n; i += 1u) {
        out[i] = (char)lite_vm_err_byte((int64_t)i);
    }
    out[copy_n] = '\0';
    return copy_n;
}

static inline void lite_vm_close(lite_vm *vm) {
    if (vm != NULL && vm->handle >= 0) {
        (void)lite_vm_destroy(vm->handle);
        vm->handle = -1;
    }
}

#ifdef __cplusplus
}
#endif

#endif /* LITE_LIBLITEVM_H */
