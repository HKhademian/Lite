/* Lite standard library hosted C11 process execution primitives (`lib/core/internal/c/process.c`). */

#ifndef _POSIX_C_SOURCE
#define _POSIX_C_SOURCE 200809L
#endif
#ifndef _DARWIN_C_SOURCE
#define _DARWIN_C_SOURCE 1
#endif

#include <stddef.h>
#include <stdint.h>
#include <stdbool.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <errno.h>
#include <time.h>
#if !defined(__wasm__) && !defined(LT_FREESTANDING) && !defined(_WIN32)
#include <unistd.h>
#include <fcntl.h>
#include <signal.h>
#include <sys/wait.h>
#ifdef __APPLE__
#include <mach-o/dyld.h>
#endif
#endif

#ifndef LT_HEAP_CLASSES

#ifndef LT_STR_DEFINED
#define LT_STR_DEFINED 1
typedef struct { uint64_t byte_len; int64_t cp_len; } lt_str_jumbo_hdr;
typedef union {
    struct { char buf[15]; uint8_t tag; } sso;
    struct {
        const char *data;
#if UINTPTR_MAX <= 0xffffffffu
        uint32_t _ptr_pad;
#endif
        uint32_t byte_len;
        uint32_t meta;
    } ext;
    struct { uint64_t w0; uint64_t w1; } raw;
} lt_str;
_Static_assert(sizeof(lt_str) == 16, "lt_str must be 16 bytes");
#endif

#if defined(LITE_MULTI_INSTANCE) && !defined(__STDC_NO_THREADS__) && !defined(__wasm__)
extern _Thread_local int lt_argc;
extern _Thread_local char **lt_argv;
#else
extern int lt_argc;
extern char **lt_argv;
#endif

static inline size_t lt_proc_str_len(lt_str s) {
    if ((s.sso.tag & 0x80u) == 0u) {
        return (size_t)(s.sso.tag & 0x0Fu);
    }
    if (s.ext.byte_len == UINT32_MAX) {
        return (size_t)((const lt_str_jumbo_hdr *)((uintptr_t)s.ext.data - sizeof(lt_str_jumbo_hdr)))->byte_len;
    }
    return (size_t)s.ext.byte_len;
}

static inline const char *lt_proc_str_data(const lt_str *s) {
    if ((s->sso.tag & 0x80u) == 0u) {
        return s->sso.buf;
    }
    return s->ext.data;
}

static char *lt_proc_last_out = NULL;
static size_t lt_proc_last_out_len = 0u;
static char *lt_proc_last_err = NULL;
static size_t lt_proc_last_err_len = 0u;
static char *lt_proc_last_msg = NULL;
static size_t lt_proc_last_msg_len = 0u;
static char **lt_proc_args = NULL;
static int64_t lt_proc_argc = 0;
static int64_t lt_proc_argcap = 0;
static char **lt_proc_envs = NULL;
static int64_t lt_proc_envc = 0;
static int64_t lt_proc_envcap = 0;

static void lt_proc_set_buf(char **slot, size_t *slot_len, const char *src, size_t len) {
    free(*slot);
    *slot = NULL;
    *slot_len = 0u;
    if (!src || len == 0u) {
        return;
    }
    char *cp = (char *)malloc(len + 1u);
    if (!cp) {
        return;
    }
    memcpy(cp, src, len);
    cp[len] = '\0';
    *slot = cp;
    *slot_len = len;
}

static void lt_proc_set_cstr(char **slot, size_t *slot_len, const char *s) {
    if (!s) {
        lt_proc_set_buf(slot, slot_len, NULL, 0u);
        return;
    }
    lt_proc_set_buf(slot, slot_len, s, strlen(s));
}

static char *lt_proc_cstr_dup(lt_str s) {
    size_t sl = lt_proc_str_len(s);
    char *p = (char *)malloc(sl + 1u);
    if (!p) {
        return NULL;
    }
    if (sl > 0u) {
        memcpy(p, lt_proc_str_data(&s), sl);
    }
    p[sl] = '\0';
    return p;
}

static int64_t lt_proc_copy_to_buf(const char *s, size_t n, void *dst, int64_t cap) {
    if (dst && cap > 0 && n > 0u && s) {
        size_t take = (size_t)cap < n ? (size_t)cap : n;
        memcpy(dst, s, take);
    }
    return (int64_t)n;
}

int64_t proc_last_stdout_buf(void *dst, int64_t cap) {
    return lt_proc_copy_to_buf(lt_proc_last_out, lt_proc_last_out_len, dst, cap);
}

int64_t proc_last_stderr_buf(void *dst, int64_t cap) {
    return lt_proc_copy_to_buf(lt_proc_last_err, lt_proc_last_err_len, dst, cap);
}

int64_t proc_last_err_buf(void *dst, int64_t cap) {
    return lt_proc_copy_to_buf(lt_proc_last_msg, lt_proc_last_msg_len, dst, cap);
}

void proc_reset(void) {
    for (int64_t i = 0; i < lt_proc_argc; i++) {
        free(lt_proc_args[i]);
    }
    lt_proc_argc = 0;
    for (int64_t i = 0; i < lt_proc_envc; i++) {
        free(lt_proc_envs[i]);
    }
    lt_proc_envc = 0;
}

void proc_push_arg(lt_str a) {
    if (lt_proc_argc >= lt_proc_argcap) {
        int64_t nc = lt_proc_argcap ? lt_proc_argcap * 2 : 16;
        char **na = (char **)realloc(lt_proc_args, (size_t)nc * sizeof(char *));
        if (!na) {
            return;
        }
        lt_proc_args = na;
        lt_proc_argcap = nc;
    }
    lt_proc_args[lt_proc_argc++] = lt_proc_cstr_dup(a);
}

void proc_push_env(lt_str e) {
    if (lt_proc_envc >= lt_proc_envcap) {
        int64_t nc = lt_proc_envcap ? lt_proc_envcap * 2 : 8;
        char **ne = (char **)realloc(lt_proc_envs, (size_t)nc * sizeof(char *));
        if (!ne) {
            return;
        }
        lt_proc_envs = ne;
        lt_proc_envcap = nc;
    }
    lt_proc_envs[lt_proc_envc++] = lt_proc_cstr_dup(e);
}

#if !defined(__wasm__) && !defined(LT_FREESTANDING) && !defined(_WIN32)

int64_t proc_cwd_buf(void *dst, int64_t cap) {
    char buf[4096];
    if (!getcwd(buf, sizeof(buf))) {
        return 0;
    }
    return lt_proc_copy_to_buf(buf, strlen(buf), dst, cap);
}

int64_t proc_entry_path_buf(void *dst, int64_t cap) {
    if (lt_argc <= 0 || !lt_argv || !lt_argv[0]) {
        return 0;
    }
    const char *a0 = lt_argv[0];
    if (a0[0] == '/') {
        return lt_proc_copy_to_buf(a0, strlen(a0), dst, cap);
    }
    char cwd[4096];
    if (getcwd(cwd, sizeof(cwd))) {
        size_t cl = strlen(cwd);
        size_t al = strlen(a0);
        if (cl + 1u + al < sizeof(cwd)) {
            cwd[cl] = '/';
            memcpy(cwd + cl + 1u, a0, al + 1u);
            return lt_proc_copy_to_buf(cwd, cl + 1u + al, dst, cap);
        }
    }
    return lt_proc_copy_to_buf(a0, strlen(a0), dst, cap);
}

int64_t proc_exec_path_buf(void *dst, int64_t cap) {
    char buf[4096];
#ifdef __APPLE__
    uint32_t sz = (uint32_t)sizeof(buf);
    if (_NSGetExecutablePath(buf, &sz) == 0) {
        char rb[4096];
        char *rp = realpath(buf, rb);
        const char *res = rp ? rp : buf;
        return lt_proc_copy_to_buf(res, strlen(res), dst, cap);
    }
#else
    ssize_t nl = readlink("/proc/self/exe", buf, sizeof(buf) - 1u);
    if (nl > 0) {
        buf[nl] = '\0';
        return lt_proc_copy_to_buf(buf, (size_t)nl, dst, cap);
    }
#endif
    return proc_entry_path_buf(dst, cap);
}

int64_t proc_env_get_buf(void *name_ptr, int64_t name_len, void *dst, int64_t cap) {
    if (name_len < 0) {
        return -1;
    }
    size_t nl = (size_t)name_len;
    char sbuf[256];
    char *cn = nl < sizeof(sbuf) ? sbuf : (char *)malloc(nl + 1u);
    if (!cn) {
        return -1;
    }
    if (nl > 0u && name_ptr) {
        memcpy(cn, name_ptr, nl);
    }
    cn[nl] = '\0';
    const char *v = getenv(cn);
    if (cn != sbuf) {
        free(cn);
    }
    if (!v) {
        return -1;
    }
    return lt_proc_copy_to_buf(v, strlen(v), dst, cap);
}

static void lt_proc_read_fd_into(int fd, char **slot, size_t *slot_len) {
    free(*slot);
    *slot = NULL;
    *slot_len = 0u;
    if (fd < 0) {
        return;
    }
    if (lseek(fd, 0, SEEK_SET) < 0) {
        return;
    }
    size_t cap = 4096u;
    size_t len = 0u;
    char *buf = (char *)malloc(cap);
    if (!buf) {
        return;
    }
    for (;;) {
        if (len + 4096u + 1u > cap) {
            cap *= 2u;
            char *nb = (char *)realloc(buf, cap);
            if (!nb) {
                free(buf);
                return;
            }
            buf = nb;
        }
        ssize_t nr = read(fd, buf + len, 4096u);
        if (nr < 0) {
            if (errno == EINTR) {
                continue;
            }
            break;
        }
        if (nr == 0) {
            break;
        }
        len += (size_t)nr;
    }
    buf[len] = '\0';
    *slot = buf;
    *slot_len = len;
}

static int lt_proc_open_unlinked_tmp(const char *pfx) {
    const char *td = getenv("TMPDIR");
    if (!td || !td[0]) {
        td = "/tmp";
    }
    size_t tdl = strlen(td);
    while (tdl > 1u && td[tdl - 1u] == '/') {
        tdl--;
    }
    size_t pl = strlen(pfx);
    char *p = (char *)malloc(tdl + 1u + pl + 8u);
    if (!p) {
        return -1;
    }
    memcpy(p, td, tdl);
    p[tdl] = '/';
    memcpy(p + tdl + 1u, pfx, pl);
    memcpy(p + tdl + 1u + pl, "XXXXXX", 7u);
    int fd = mkstemp(p);
    if (fd >= 0) {
        unlink(p);
    }
    free(p);
    return fd;
}

static int64_t lt_proc_exec_flat_common(
    lt_str cmd, lt_str cwd, bool capture, const char *stdin_ptr, size_t stdin_len,
    int64_t timeout_ms, lt_str out_path, lt_str err_path
) {
    lt_proc_set_buf(&lt_proc_last_out, &lt_proc_last_out_len, NULL, 0u);
    lt_proc_set_buf(&lt_proc_last_err, &lt_proc_last_err_len, NULL, 0u);
    lt_proc_set_buf(&lt_proc_last_msg, &lt_proc_last_msg_len, NULL, 0u);
    char *ccmd = lt_proc_cstr_dup(cmd);
    if (!ccmd) {
        lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, "oom");
        return -1;
    }
    int64_t ac = lt_proc_argc;
    char **argv = (char **)calloc((size_t)(ac + 2), sizeof(char *));
    if (!argv) {
        free(ccmd);
        lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, "oom");
        return -1;
    }
    argv[0] = ccmd;
    for (int64_t i = 0; i < ac; i++) {
        argv[i + 1] = lt_proc_args[i] ? lt_proc_args[i] : (char *)"";
    }
    char *ccwd = (lt_proc_str_len(cwd) > 0u) ? lt_proc_cstr_dup(cwd) : NULL;
    char *coutp = (lt_proc_str_len(out_path) > 0u) ? lt_proc_cstr_dup(out_path) : NULL;
    char *cerrp = (lt_proc_str_len(err_path) > 0u) ? lt_proc_cstr_dup(err_path) : NULL;
    int out_fd = capture ? lt_proc_open_unlinked_tmp("lt_po_") : (coutp ? open(coutp, O_WRONLY | O_CREAT | O_TRUNC, 0644) : -1);
    int err_fd = capture ? lt_proc_open_unlinked_tmp("lt_pe_") : (cerrp ? open(cerrp, O_WRONLY | O_CREAT | O_TRUNC, 0644) : -1);
    int in_fd = -1;
    if (stdin_ptr != NULL && stdin_len > 0u) {
        in_fd = lt_proc_open_unlinked_tmp("lt_pi_");
        if (in_fd >= 0) {
            size_t off = 0u;
            while (off < stdin_len) {
                ssize_t nw = write(in_fd, stdin_ptr + off, stdin_len - off);
                if (nw < 0) {
                    if (errno == EINTR) { continue; }
                    break;
                }
                off += (size_t)nw;
            }
            (void)lseek(in_fd, 0, SEEK_SET);
        }
    }
    int exec_p[2] = { -1, -1 };
    if (pipe(exec_p) == 0) {
        (void)fcntl(exec_p[1], F_SETFD, FD_CLOEXEC);
    }
    (void)fflush(stdout);
    (void)fflush(stderr);
    pid_t pid = fork();
    if (pid < 0) {
        lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, strerror(errno));
        if (out_fd >= 0) { close(out_fd); }
        if (err_fd >= 0) { close(err_fd); }
        if (in_fd >= 0) { close(in_fd); }
        if (exec_p[0] >= 0) { close(exec_p[0]); close(exec_p[1]); }
        free(ccwd); free(coutp); free(cerrp); free(ccmd); free(argv);
        return -1;
    }
    if (pid == 0) {
        if (exec_p[0] >= 0) { close(exec_p[0]); }
        if (in_fd >= 0) {
            dup2(in_fd, STDIN_FILENO);
            close(in_fd);
        } else if (capture || coutp || cerrp) {
            int dn = open("/dev/null", O_RDONLY);
            if (dn >= 0) { dup2(dn, STDIN_FILENO); close(dn); }
        }
        if (out_fd >= 0) { dup2(out_fd, STDOUT_FILENO); close(out_fd); }
        if (err_fd >= 0) { dup2(err_fd, STDERR_FILENO); close(err_fd); }
        if (ccwd && chdir(ccwd) != 0) {
            int e = errno;
            if (exec_p[1] >= 0) { ssize_t w = write(exec_p[1], &e, sizeof(e)); (void)w; }
            _exit(127);
        }
        for (int64_t ei = 0; ei < lt_proc_envc; ei++) {
            char *kv = lt_proc_envs[ei];
            if (kv) {
                if (kv[0] == '=') {
                    unsetenv(kv + 1);
                } else {
                    char *eq = strchr(kv, '=');
                    if (eq) {
                        *eq = '\0';
                        setenv(kv, eq + 1, 1);
                    }
                }
            }
        }
        execvp(ccmd, argv);
        int e = errno;
        if (exec_p[1] >= 0) { ssize_t w = write(exec_p[1], &e, sizeof(e)); (void)w; }
        _exit(127);
    }
    if (in_fd >= 0) { close(in_fd); }
    if (exec_p[1] >= 0) { close(exec_p[1]); }
    if (!capture) {
        if (out_fd >= 0) { close(out_fd); }
        if (err_fd >= 0) { close(err_fd); }
        out_fd = -1;
        err_fd = -1;
    }
    int exec_err = 0;
    if (exec_p[0] >= 0) {
        if (read(exec_p[0], &exec_err, sizeof(exec_err)) != (ssize_t)sizeof(exec_err)) {
            exec_err = 0;
        }
        close(exec_p[0]);
    }
    int wst = 0;
    bool timed_out = false;
    if (timeout_ms > 0) {
        struct timespec t0;
        clock_gettime(CLOCK_MONOTONIC, &t0);
        for (;;) {
            pid_t w = waitpid(pid, &wst, WNOHANG);
            if (w == pid) { break; }
            if (w < 0 && errno != EINTR) { break; }
            struct timespec tn;
            clock_gettime(CLOCK_MONOTONIC, &tn);
            int64_t el = (int64_t)(tn.tv_sec - t0.tv_sec) * 1000 + (int64_t)(tn.tv_nsec - t0.tv_nsec) / 1000000;
            if (el >= timeout_ms) {
                timed_out = true;
                kill(pid, SIGKILL);
                while (waitpid(pid, &wst, 0) < 0 && errno == EINTR) {}
                break;
            }
            struct timespec sl = { 0, 1000000L };
            nanosleep(&sl, NULL);
        }
    } else {
        while (waitpid(pid, &wst, 0) < 0 && errno == EINTR) {}
    }
    if (capture) {
        lt_proc_read_fd_into(out_fd, &lt_proc_last_out, &lt_proc_last_out_len);
        lt_proc_read_fd_into(err_fd, &lt_proc_last_err, &lt_proc_last_err_len);
        if (out_fd >= 0) { close(out_fd); }
        if (err_fd >= 0) { close(err_fd); }
    }
    free(ccwd); free(coutp); free(cerrp); free(ccmd); free(argv);
    if (exec_err != 0) {
        lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, strerror(exec_err));
        return -1;
    }
    if (timed_out) {
        lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, "timed out");
        return -1;
    }
    if (WIFSIGNALED(wst)) {
        char buf[64];
        snprintf(buf, sizeof(buf), "terminated by signal %d", WTERMSIG(wst));
        lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, buf);
        return -1;
    }
    return WIFEXITED(wst) ? (int64_t)WEXITSTATUS(wst) : -1;
}

int64_t proc_run_exec_flat(lt_str cmd, lt_str cwd, bool capture, lt_str stdinTxt) {
    lt_str empty = { .raw = { 0u, 0u } };
    return lt_proc_exec_flat_common(
        cmd, cwd, capture, lt_proc_str_data(&stdinTxt), lt_proc_str_len(stdinTxt), 0, empty, empty
    );
}

int64_t proc_run_bytes_exec_flat(
    lt_str cmd, lt_str cwd, int64_t timeoutMs, void *stdinPtr, int64_t stdinLen, lt_str outPath, lt_str errPath
) {
    return lt_proc_exec_flat_common(
        cmd, cwd, false, (const char *)stdinPtr, (size_t)(stdinLen > 0 && stdinPtr ? stdinLen : 0),
        timeoutMs, outPath, errPath
    );
}

#else

int64_t proc_cwd_buf(void *dst, int64_t cap) { (void)dst; (void)cap; return 0; }
int64_t proc_entry_path_buf(void *dst, int64_t cap) { (void)dst; (void)cap; return 0; }
int64_t proc_exec_path_buf(void *dst, int64_t cap) { (void)dst; (void)cap; return 0; }
int64_t proc_env_get_buf(void *np, int64_t nl, void *dst, int64_t cap) { (void)np; (void)nl; (void)dst; (void)cap; return -1; }
int64_t proc_run_exec_flat(lt_str cmd, lt_str cwd, bool capture, lt_str stdinTxt) {
    (void)cmd; (void)cwd; (void)capture; (void)stdinTxt;
    lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, "unsupported");
    return -1;
}
int64_t proc_run_bytes_exec_flat(
    lt_str cmd, lt_str cwd, int64_t timeoutMs, void *stdinPtr, int64_t stdinLen, lt_str outPath, lt_str errPath
) {
    (void)cmd; (void)cwd; (void)timeoutMs; (void)stdinPtr; (void)stdinLen; (void)outPath; (void)errPath;
    lt_proc_set_cstr(&lt_proc_last_msg, &lt_proc_last_msg_len, "unsupported");
    return -1;
}

#endif

#endif /* !LT_HEAP_CLASSES */
