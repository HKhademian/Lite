/* Lite standard library hosted C11 bounded subprocess worker pool (`lib/external/internal/c/pool.c`). */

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
#if !defined(__wasm__) && !defined(LT_FREESTANDING) && !defined(_WIN32)
#include <unistd.h>
#include <fcntl.h>
#include <poll.h>
#include <sys/wait.h>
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

static inline size_t lt_pool_str_len(lt_str s) {
    if ((s.sso.tag & 0x80u) == 0u) {
        return (size_t)(s.sso.tag & 0x0Fu);
    }
    if (s.ext.byte_len == UINT32_MAX) {
        return (size_t)((const lt_str_jumbo_hdr *)((uintptr_t)s.ext.data - sizeof(lt_str_jumbo_hdr)))->byte_len;
    }
    return (size_t)s.ext.byte_len;
}

static inline const char *lt_pool_str_data(const lt_str *s) {
    if ((s->sso.tag & 0x80u) == 0u) {
        return s->sso.buf;
    }
    return s->ext.data;
}

static inline lt_str lt_pool_str_from_sso(const char *src, size_t len) {
    lt_str r = { .raw = { 0u, 0u } };
    if (len > 0u && src) {
        memcpy(r.sso.buf, src, len);
    }
    r.sso.tag = (uint8_t)len;
    return r;
}

static inline lt_str lt_pool_str_from_malloc(char *buf, size_t blen) {
    lt_str empty = { .raw = { 0u, 0u } };
    if (!buf || blen == 0u) {
        free(buf);
        return empty;
    }
    if (blen <= 14u) {
        lt_str r = lt_pool_str_from_sso(buf, blen);
        free(buf);
        return r;
    }
    return (lt_str){ .ext = { .data = buf, .byte_len = (uint32_t)blen, .meta = UINT32_C(0xFFFFFFFF) } };
}

static char *lt_pool_cstr_dup(lt_str s) {
    size_t sl = lt_pool_str_len(s);
    char *p = (char *)malloc(sl + 1u);
    if (!p) {
        return NULL;
    }
    if (sl > 0u) {
        memcpy(p, lt_pool_str_data(&s), sl);
    }
    p[sl] = '\0';
    return p;
}

static char **lt_pool_cmds = NULL;
static char **lt_pool_args = NULL;
static int64_t lt_pool_count = 0;
static int64_t lt_pool_cap = 0;

void pool_reset(void) {
    for (int64_t i = 0; i < lt_pool_count; i++) {
        free(lt_pool_cmds[i]);
        free(lt_pool_args[i]);
    }
    lt_pool_count = 0;
}

void pool_push_job(lt_str cmd, lt_str argJson) {
    if (lt_pool_count >= lt_pool_cap) {
        int64_t nc = lt_pool_cap ? lt_pool_cap * 2 : 16;
        char **ncm = (char **)realloc(lt_pool_cmds, (size_t)nc * sizeof(char *));
        char **nar = (char **)realloc(lt_pool_args, (size_t)nc * sizeof(char *));
        if (!ncm || !nar) {
            return;
        }
        lt_pool_cmds = ncm;
        lt_pool_args = nar;
        lt_pool_cap = nc;
    }
    lt_pool_cmds[lt_pool_count] = lt_pool_cstr_dup(cmd);
    lt_pool_args[lt_pool_count] = lt_pool_cstr_dup(argJson);
    lt_pool_count++;
}

#if !defined(__wasm__) && !defined(LT_FREESTANDING) && !defined(_WIN32)

int64_t pool_cpu_count(void) {
    long n = sysconf(_SC_NPROCESSORS_ONLN);
    return n > 0 ? (int64_t)n : 1;
}

static void lt_pool_buf_append(uint8_t **buf, size_t *len, size_t *cap, const void *data, size_t n) {
    if (n == 0u) {
        return;
    }
    if (*len + n > *cap) {
        size_t nc = *cap ? *cap * 2u : 256u;
        while (nc < *len + n) {
            nc *= 2u;
        }
        uint8_t *nb = (uint8_t *)realloc(*buf, nc);
        if (!nb) {
            return;
        }
        *buf = nb;
        *cap = nc;
    }
    memcpy(*buf + *len, data, n);
    *len += n;
}

static char *lt_pool_strdup(const char *s) {
    size_t n = s ? strlen(s) : 0u;
    char *p = (char *)malloc(n + 1u);
    if (p && n) {
        memcpy(p, s, n);
    }
    if (p) {
        p[n] = '\0';
    }
    return p;
}

static int lt_pool_hex(unsigned char c) {
    if (c >= '0' && c <= '9') { return (int)(c - '0'); }
    if (c >= 'a' && c <= 'f') { return 10 + (int)(c - 'a'); }
    if (c >= 'A' && c <= 'F') { return 10 + (int)(c - 'A'); }
    return -1;
}

static void lt_pool_append_utf8(uint8_t **buf, size_t *len, size_t *cap, uint32_t cp) {
    uint8_t tmp[4];
    size_t n = 0u;
    if (cp < 0x80u) {
        tmp[0] = (uint8_t)cp;
        n = 1u;
    } else if (cp < 0x800u) {
        tmp[0] = (uint8_t)(0xC0u | (cp >> 6));
        tmp[1] = (uint8_t)(0x80u | (cp & 0x3Fu));
        n = 2u;
    } else if (cp < 0x10000u) {
        tmp[0] = (uint8_t)(0xE0u | (cp >> 12));
        tmp[1] = (uint8_t)(0x80u | ((cp >> 6) & 0x3Fu));
        tmp[2] = (uint8_t)(0x80u | (cp & 0x3Fu));
        n = 3u;
    } else {
        tmp[0] = (uint8_t)(0xF0u | (cp >> 18));
        tmp[1] = (uint8_t)(0x80u | ((cp >> 12) & 0x3Fu));
        tmp[2] = (uint8_t)(0x80u | ((cp >> 6) & 0x3Fu));
        tmp[3] = (uint8_t)(0x80u | (cp & 0x3Fu));
        n = 4u;
    }
    lt_pool_buf_append(buf, len, cap, tmp, n);
}

static const char *lt_pool_skip_ws(const char *p) {
    while (*p == ' ' || *p == '\t' || *p == '\n' || *p == '\r') {
        p++;
    }
    return p;
}

static char **lt_pool_parse_argv(const char *cmd, const char *json_arr) {
    const char *p = lt_pool_skip_ws(json_arr);
    size_t argc = 1u;
    size_t cap = 8u;
    char **argv = (char **)calloc(cap, sizeof(char *));
    if (!argv) {
        return NULL;
    }
    argv[0] = lt_pool_strdup(cmd);
    if (*p != '[') {
        return argv;
    }
    p = lt_pool_skip_ws(p + 1);
    if (*p != ']') {
        for (;;) {
            p = lt_pool_skip_ws(p);
            if (*p != '"') {
                break;
            }
            p++;
            uint8_t *sb = NULL;
            size_t sl = 0u;
            size_t sc = 0u;
            while (*p != '\0' && *p != '"') {
                if (*p == '\\') {
                    p++;
                    if (*p == '\0') {
                        break;
                    }
                    unsigned char ch = (unsigned char)*p;
                    uint8_t b1 = 0u;
                    if (ch == '"' || ch == '\\' || ch == '/') { b1 = ch; lt_pool_buf_append(&sb, &sl, &sc, &b1, 1u); p++; }
                    else if (ch == 'b') { b1 = '\b'; lt_pool_buf_append(&sb, &sl, &sc, &b1, 1u); p++; }
                    else if (ch == 'f') { b1 = '\f'; lt_pool_buf_append(&sb, &sl, &sc, &b1, 1u); p++; }
                    else if (ch == 'n') { b1 = '\n'; lt_pool_buf_append(&sb, &sl, &sc, &b1, 1u); p++; }
                    else if (ch == 'r') { b1 = '\r'; lt_pool_buf_append(&sb, &sl, &sc, &b1, 1u); p++; }
                    else if (ch == 't') { b1 = '\t'; lt_pool_buf_append(&sb, &sl, &sc, &b1, 1u); p++; }
                    else if (ch == 'u') {
                        int d0 = lt_pool_hex((unsigned char)p[1]);
                        int d1 = p[1] ? lt_pool_hex((unsigned char)p[2]) : -1;
                        int d2 = (p[1] && p[2]) ? lt_pool_hex((unsigned char)p[3]) : -1;
                        int d3 = (p[1] && p[2] && p[3]) ? lt_pool_hex((unsigned char)p[4]) : -1;
                        if (d0 >= 0 && d1 >= 0 && d2 >= 0 && d3 >= 0) {
                            uint32_t u = (uint32_t)((d0 << 12) | (d1 << 8) | (d2 << 4) | d3);
                            p += 5;
                            if (u >= 0xD800u && u <= 0xDBFFu && p[0] == '\\' && p[1] == 'u') {
                                int l0 = lt_pool_hex((unsigned char)p[2]);
                                int l1 = p[2] ? lt_pool_hex((unsigned char)p[3]) : -1;
                                int l2 = (p[2] && p[3]) ? lt_pool_hex((unsigned char)p[4]) : -1;
                                int l3 = (p[2] && p[3] && p[4]) ? lt_pool_hex((unsigned char)p[5]) : -1;
                                if (l0 >= 0 && l1 >= 0 && l2 >= 0 && l3 >= 0) {
                                    uint32_t lw = (uint32_t)((l0 << 12) | (l1 << 8) | (l2 << 4) | l3);
                                    if (lw >= 0xDC00u && lw <= 0xDFFFu) {
                                        u = 0x10000u + (((u - 0xD800u) << 10) | (lw - 0xDC00u));
                                        p += 6;
                                    }
                                }
                            }
                            lt_pool_append_utf8(&sb, &sl, &sc, u);
                        } else {
                            p++;
                        }
                    } else {
                        uint8_t bc = (uint8_t)ch;
                        lt_pool_buf_append(&sb, &sl, &sc, &bc, 1u);
                        p++;
                    }
                } else {
                    uint8_t b1 = (uint8_t)*p;
                    lt_pool_buf_append(&sb, &sl, &sc, &b1, 1u);
                    p++;
                }
            }
            if (*p == '"') {
                p++;
            }
            uint8_t z = 0u;
            lt_pool_buf_append(&sb, &sl, &sc, &z, 1u);
            if (argc + 2u > cap) {
                cap *= 2u;
                argv = (char **)realloc(argv, cap * sizeof(char *));
            }
            argv[argc++] = (char *)sb;
            p = lt_pool_skip_ws(p);
            if (*p == ',') {
                p++;
                continue;
            }
            break;
        }
    }
    argv[argc] = NULL;
    return argv;
}

static void lt_pool_free_argv(char **argv) {
    if (!argv) {
        return;
    }
    for (size_t i = 0u; argv[i]; i++) {
        free(argv[i]);
    }
    free(argv);
}

static void lt_pool_json_append_str(uint8_t **buf, size_t *len, size_t *cap, const uint8_t *s, size_t slen) {
    lt_pool_buf_append(buf, len, cap, "\"", 1u);
    for (size_t i = 0u; i < slen; i++) {
        unsigned char c = s[i];
        if (c == '"') { lt_pool_buf_append(buf, len, cap, "\\\"", 2u); }
        else if (c == '\\') { lt_pool_buf_append(buf, len, cap, "\\\\", 2u); }
        else if (c == '\b') { lt_pool_buf_append(buf, len, cap, "\\b", 2u); }
        else if (c == '\f') { lt_pool_buf_append(buf, len, cap, "\\f", 2u); }
        else if (c == '\n') { lt_pool_buf_append(buf, len, cap, "\\n", 2u); }
        else if (c == '\r') { lt_pool_buf_append(buf, len, cap, "\\r", 2u); }
        else if (c == '\t') { lt_pool_buf_append(buf, len, cap, "\\t", 2u); }
        else if (c < 0x20u) {
            char esc[7];
            snprintf(esc, sizeof(esc), "\\u%04x", (unsigned int)c);
            lt_pool_buf_append(buf, len, cap, esc, 6u);
        } else {
            lt_pool_buf_append(buf, len, cap, &c, 1u);
        }
    }
    lt_pool_buf_append(buf, len, cap, "\"", 1u);
}

typedef struct {
    int64_t status;
    uint8_t *out;
    size_t out_len;
    size_t out_cap;
    uint8_t *err;
    size_t err_len;
    size_t err_cap;
    char *error;
} lt_pool_res;

typedef struct {
    bool active;
    int64_t job_idx;
    pid_t pid;
    int out_fd;
    int err_fd;
    int exec_err;
} lt_pool_slot;

lt_str pool_run_flat(lt_str cwd, int64_t maxJobs) {
    int64_t total = lt_pool_count;
    if (total <= 0) {
        return lt_pool_str_from_sso("[]", 2u);
    }
    int64_t limit = maxJobs > 0 ? maxJobs : pool_cpu_count();
    if (limit < 1) { limit = 1; }
    if (limit > total) { limit = total; }
    char *cwd_cstr = lt_pool_cstr_dup(cwd);
    lt_pool_res *results = (lt_pool_res *)calloc((size_t)total, sizeof(lt_pool_res));
    lt_pool_slot *slots = (lt_pool_slot *)calloc((size_t)limit, sizeof(lt_pool_slot));
    struct pollfd *pfds = (struct pollfd *)malloc((size_t)(limit * 2) * sizeof(struct pollfd));
    int64_t next = 0;
    int64_t active = 0;
    int64_t done = 0;
    uint8_t tmp[16384];
    while (done < total) {
        while (active < limit && next < total) {
            int64_t job = next++;
            const char *cmd = lt_pool_cmds[job] ? lt_pool_cmds[job] : "";
            const char *jarr = lt_pool_args[job] ? lt_pool_args[job] : "[]";
            char **argv = lt_pool_parse_argv(cmd, jarr);
            int out_p[2] = { -1, -1 };
            int err_p[2] = { -1, -1 };
            int exec_p[2] = { -1, -1 };
            if (!argv || pipe(out_p) != 0 || pipe(err_p) != 0 || pipe(exec_p) != 0) {
                results[job].status = -1;
                results[job].error = lt_pool_strdup(strerror(errno));
                if (out_p[0] >= 0) { close(out_p[0]); close(out_p[1]); }
                if (err_p[0] >= 0) { close(err_p[0]); close(err_p[1]); }
                if (exec_p[0] >= 0) { close(exec_p[0]); close(exec_p[1]); }
                lt_pool_free_argv(argv);
                done++;
                continue;
            }
            (void)fcntl(exec_p[1], F_SETFD, FD_CLOEXEC);
            (void)fflush(stdout);
            (void)fflush(stderr);
            pid_t pid = fork();
            if (pid < 0) {
                results[job].status = -1;
                results[job].error = lt_pool_strdup(strerror(errno));
                close(out_p[0]); close(out_p[1]);
                close(err_p[0]); close(err_p[1]);
                close(exec_p[0]); close(exec_p[1]);
                lt_pool_free_argv(argv);
                done++;
                continue;
            }
            if (pid == 0) {
                close(exec_p[0]);
                int dn = open("/dev/null", O_RDONLY);
                if (dn >= 0) { dup2(dn, 0); close(dn); }
                dup2(out_p[1], 1);
                dup2(err_p[1], 2);
                close(out_p[0]); close(out_p[1]);
                close(err_p[0]); close(err_p[1]);
                if (cwd_cstr && cwd_cstr[0] != '\0' && chdir(cwd_cstr) != 0) {
                    int e = errno;
                    ssize_t w = write(exec_p[1], &e, sizeof(e));
                    (void)w;
                    _exit(127);
                }
                execvp(cmd, argv);
                int e = errno;
                ssize_t w = write(exec_p[1], &e, sizeof(e));
                (void)w;
                _exit(127);
            }
            lt_pool_free_argv(argv);
            close(out_p[1]);
            close(err_p[1]);
            close(exec_p[1]);
            int exec_err = 0;
            if (read(exec_p[0], &exec_err, sizeof(exec_err)) != (ssize_t)sizeof(exec_err)) {
                exec_err = 0;
            }
            close(exec_p[0]);
            (void)fcntl(out_p[0], F_SETFL, O_NONBLOCK);
            (void)fcntl(err_p[0], F_SETFL, O_NONBLOCK);
            int64_t s = 0;
            while (s < limit && slots[s].active) { s++; }
            slots[s].active = true;
            slots[s].job_idx = job;
            slots[s].pid = pid;
            slots[s].out_fd = out_p[0];
            slots[s].err_fd = err_p[0];
            slots[s].exec_err = exec_err;
            active++;
        }
        int nfds = 0;
        for (int64_t s = 0; s < limit; s++) {
            if (!slots[s].active) { continue; }
            if (slots[s].out_fd >= 0) {
                pfds[nfds].fd = slots[s].out_fd;
                pfds[nfds].events = POLLIN;
                pfds[nfds].revents = 0;
                nfds++;
            }
            if (slots[s].err_fd >= 0) {
                pfds[nfds].fd = slots[s].err_fd;
                pfds[nfds].events = POLLIN;
                pfds[nfds].revents = 0;
                nfds++;
            }
        }
        if (nfds > 0) {
            int pr = poll(pfds, (nfds_t)nfds, -1);
            if (pr < 0 && errno != EINTR) { break; }
            for (int64_t s = 0; s < limit; s++) {
                if (!slots[s].active) { continue; }
                int64_t j = slots[s].job_idx;
                if (slots[s].out_fd >= 0) {
                    for (;;) {
                        ssize_t r = read(slots[s].out_fd, tmp, sizeof(tmp));
                        if (r > 0) {
                            lt_pool_buf_append(&results[j].out, &results[j].out_len, &results[j].out_cap, tmp, (size_t)r);
                        } else if (r == 0 || (errno != EAGAIN && errno != EWOULDBLOCK && errno != EINTR)) {
                            close(slots[s].out_fd);
                            slots[s].out_fd = -1;
                            break;
                        } else if (errno == EAGAIN || errno == EWOULDBLOCK) {
                            break;
                        }
                    }
                }
                if (slots[s].err_fd >= 0) {
                    for (;;) {
                        ssize_t r = read(slots[s].err_fd, tmp, sizeof(tmp));
                        if (r > 0) {
                            lt_pool_buf_append(&results[j].err, &results[j].err_len, &results[j].err_cap, tmp, (size_t)r);
                        } else if (r == 0 || (errno != EAGAIN && errno != EWOULDBLOCK && errno != EINTR)) {
                            close(slots[s].err_fd);
                            slots[s].err_fd = -1;
                            break;
                        } else if (errno == EAGAIN || errno == EWOULDBLOCK) {
                            break;
                        }
                    }
                }
            }
        }
        for (int64_t s = 0; s < limit; s++) {
            if (slots[s].active && slots[s].out_fd < 0 && slots[s].err_fd < 0) {
                int64_t j = slots[s].job_idx;
                int wst = 0;
                while (waitpid(slots[s].pid, &wst, 0) < 0 && errno == EINTR) {}
                if (slots[s].exec_err != 0) {
                    results[j].status = -1;
                    results[j].error = lt_pool_strdup(strerror(slots[s].exec_err));
                } else if (WIFSIGNALED(wst)) {
                    char sm[64];
                    snprintf(sm, sizeof(sm), "terminated by signal %d", WTERMSIG(wst));
                    results[j].status = -1;
                    results[j].error = lt_pool_strdup(sm);
                } else {
                    results[j].status = WIFEXITED(wst) ? (int64_t)WEXITSTATUS(wst) : -1;
                    results[j].error = lt_pool_strdup("");
                }
                slots[s].active = false;
                active--;
                done++;
            }
        }
    }
    uint8_t *jbuf = NULL;
    size_t jlen = 0u;
    size_t jcap = 0u;
    lt_pool_buf_append(&jbuf, &jlen, &jcap, "[", 1u);
    for (int64_t i = 0; i < total; i++) {
        if (i > 0) {
            lt_pool_buf_append(&jbuf, &jlen, &jcap, ",", 1u);
        }
        char hdr[64];
        int hn = snprintf(hdr, sizeof(hdr), "{\"status\":%lld,\"stdout\":", (long long)results[i].status);
        lt_pool_buf_append(&jbuf, &jlen, &jcap, hdr, (size_t)hn);
        lt_pool_json_append_str(&jbuf, &jlen, &jcap, results[i].out, results[i].out_len);
        lt_pool_buf_append(&jbuf, &jlen, &jcap, ",\"stderr\":", 10u);
        lt_pool_json_append_str(&jbuf, &jlen, &jcap, results[i].err, results[i].err_len);
        lt_pool_buf_append(&jbuf, &jlen, &jcap, ",\"error\":", 9u);
        const char *es = results[i].error ? results[i].error : "";
        lt_pool_json_append_str(&jbuf, &jlen, &jcap, (const uint8_t *)es, strlen(es));
        lt_pool_buf_append(&jbuf, &jlen, &jcap, "}", 1u);
        free(results[i].out);
        free(results[i].err);
        free(results[i].error);
    }
    lt_pool_buf_append(&jbuf, &jlen, &jcap, "]", 1u);
    uint8_t z = 0u;
    lt_pool_buf_append(&jbuf, &jlen, &jcap, &z, 1u);
    free(results);
    free(slots);
    free(pfds);
    free(cwd_cstr);
    return lt_pool_str_from_malloc((char *)jbuf, jlen - 1u);
}

#else

int64_t pool_cpu_count(void) { return 1; }

lt_str pool_run_flat(lt_str cwd, int64_t maxJobs) {
    (void)cwd;
    (void)maxJobs;
    return lt_pool_str_from_sso("[]", 2u);
}

#endif

#endif /* !LT_HEAP_CLASSES */
