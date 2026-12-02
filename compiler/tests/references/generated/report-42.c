#if !defined(__wasm__)
#include <stdio.h>
#endif
#include <stdint.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdalign.h>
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
#define LT_STR_SSO(s, len) ((lt_str){ .sso = { s, (uint8_t)(len) } })
#define LT_STR_LIT(s, cp) ((lt_str){ .ext = { .data = (s), .byte_len = (uint32_t)(sizeof(s) - 1u), .meta = UINT32_C(0x80000000) | (uint32_t)(cp) } })
#define LT_STR(s) ((lt_str){ .ext = { .data = (s), .byte_len = (uint32_t)(sizeof(s) - 1u), .meta = UINT32_C(0xFFFFFFFF) } })
#define LT_NULL_STR ((lt_str){ .ext = { .data = NULL, .byte_len = 0u, .meta = UINT32_C(0x80000000) } })
#define LT_EMPTY_STR ((lt_str){ .raw = { 0u, 0u } })
#if defined(__GNUC__) || defined(__clang__)
#define LT_INLINE static inline __attribute__((unused))
#else
#define LT_INLINE static inline
#endif
#if defined(__STDC_NO_THREADS__) || defined(__wasm__)
#define LT_THREAD_LOCAL static
#else
#define LT_THREAD_LOCAL static _Thread_local
#endif
LT_INLINE void *lt_memcpy(void *dst, const void *src, size_t n) {
#if (defined(__GNUC__) || defined(__clang__)) && !defined(__wasm__)
    return n > 0u ? __builtin_memcpy(dst, src, n) : dst;
#else
    unsigned char *d = (unsigned char *)dst;
    const unsigned char *s = (const unsigned char *)src;
    for (size_t i = 0u; i < n; i += 1u) {
        d[i] = s[i];
    }
    return dst;
#endif
}
LT_INLINE void *lt_memmove(void *dst, const void *src, size_t n) {
#if (defined(__GNUC__) || defined(__clang__)) && !defined(__wasm__)
    return n > 0u ? __builtin_memmove(dst, src, n) : dst;
#else
    unsigned char *d = (unsigned char *)dst;
    const unsigned char *s = (const unsigned char *)src;
    if (d == s || n == 0u) { return dst; }
    if ((uintptr_t)d < (uintptr_t)s) {
        for (size_t i = 0u; i < n; i += 1u) {
            d[i] = s[i];
        }
    } else {
        for (size_t i = n; i > 0u; i -= 1u) {
            d[i - 1u] = s[i - 1u];
        }
    }
    return dst;
#endif
}
LT_INLINE void *lt_memset(void *dst, int val, size_t n) {
#if (defined(__GNUC__) || defined(__clang__)) && !defined(__wasm__)
    return n > 0u ? __builtin_memset(dst, val, n) : dst;
#else
    unsigned char *d = (unsigned char *)dst;
    unsigned char b = (unsigned char)val;
    for (size_t i = 0u; i < n; i += 1u) {
        d[i] = b;
    }
    return dst;
#endif
}
LT_INLINE int lt_memcmp(const void *a, const void *b, size_t n) {
#if (defined(__GNUC__) || defined(__clang__)) && !defined(__wasm__)
    return n > 0u ? __builtin_memcmp(a, b, n) : 0;
#else
    const unsigned char *pa = (const unsigned char *)a;
    const unsigned char *pb = (const unsigned char *)b;
    for (size_t i = 0u; i < n; i += 1u) {
        if (pa[i] != pb[i]) { return (int)pa[i] - (int)pb[i]; }
    }
    return 0;
#endif
}
LT_INLINE void *lt_memchr(const void *s, int c, size_t n) {
    const unsigned char *p = (const unsigned char *)s;
    unsigned char uc = (unsigned char)c;
    for (size_t i = 0u; i < n; i += 1u) {
        if (p[i] == uc) { return (void *)(uintptr_t)(p + i); }
    }
    return NULL;
}
LT_INLINE size_t lt_strlen(const char *s) {
#if (defined(__GNUC__) || defined(__clang__)) && !defined(__wasm__)
    return __builtin_strlen(s);
#else
    size_t n = 0u;
    while (s[n] != '\0') {
        n += 1u;
    }
    return n;
#endif
}
LT_INLINE int lt_strcmp(const char *a, const char *b) {
    const unsigned char *pa = (const unsigned char *)a;
    const unsigned char *pb = (const unsigned char *)b;
    while (*pa != '\0' && *pa == *pb) {
        pa += 1;
        pb += 1;
    }
    return (int)*pa - (int)*pb;
}
LT_INLINE char *lt_strchr(const char *s, int c) {
    const unsigned char *p = (const unsigned char *)s;
    unsigned char uc = (unsigned char)c;
    for (;;) {
        if (*p == uc) { return (char *)(uintptr_t)p; }
        if (*p == '\0') { return NULL; }
        p += 1;
    }
}
LT_INLINE char *lt_strstr(const char *haystack, const char *needle) {
    if (needle[0] == '\0') { return (char *)(uintptr_t)haystack; }
    for (const char *h = haystack; *h != '\0'; h += 1) {
        size_t i = 0u;
        while (needle[i] != '\0' && h[i] == needle[i]) {
            i += 1u;
        }
        if (needle[i] == '\0') { return (char *)(uintptr_t)h; }
    }
    return NULL;
}
LT_INLINE bool lt_str_is_ext(lt_str s) { return (s.sso.tag & 0x80u) != 0u; }
LT_INLINE size_t lt_str_byte_len(lt_str s) {
    if (!lt_str_is_ext(s)) { return (size_t)(s.sso.tag & 0x0Fu); }
    if (s.ext.byte_len == UINT32_MAX) {
        return (size_t)((const lt_str_jumbo_hdr *)s.ext.data)[-1].byte_len;
    }
    return (size_t)s.ext.byte_len;
}
LT_INLINE int64_t lt_str_cp_len_known(lt_str s) {
    if (!lt_str_is_ext(s)) {
        return ((s.raw.w0 | s.raw.w1) & UINT64_C(0x8080808080808080)) == 0u ? (int64_t)(s.sso.tag & 0x0Fu) : -1;
    }
    if (s.ext.byte_len == UINT32_MAX) { return ((const lt_str_jumbo_hdr *)s.ext.data)[-1].cp_len; }
    uint32_t m = s.ext.meta & UINT32_C(0x7FFFFFFF);
    return (m == UINT32_C(0x7FFFFFFF)) ? -1 : (int64_t)m;
}
LT_INLINE uint32_t lt_str_pack_meta(int64_t cp_len) {
    if (cp_len < 0 || cp_len >= (int64_t)0x7FFFFFFF) { return UINT32_C(0xFFFFFFFF); }
    return UINT32_C(0x80000000) | (uint32_t)cp_len;
}
LT_INLINE const char *lt_str_data(const lt_str *s) {
    return lt_str_is_ext(*s) ? (s->ext.data != NULL ? s->ext.data : "") : s->sso.buf;
}
#define lt_text_cstr(s) lt_str_data((const lt_str[1]){ (s) })
LT_INLINE lt_str lt_str_from_sso(const char *src, size_t len) {
    lt_str r = LT_EMPTY_STR;
    if (len > 0u) { lt_memcpy(r.sso.buf, src, len); }
    r.sso.tag = (uint8_t)len;
    return r;
}
LT_INLINE lt_str lt_astr_make(const char *s, size_t n) {
    if (n <= 14u) { return lt_str_from_sso(s, n); }
    return (lt_str){ .ext = { .data = s, .byte_len = (uint32_t)n, .meta = lt_str_pack_meta((int64_t)n) } };
}
#define LT_ASTR(s) lt_astr_make((s), sizeof(s) - 1u)
LT_INLINE size_t lt_u64_to_str(uint64_t v, char *out) {
    char rev[24]; size_t n = 0u;
    do {
        rev[n++] = (char)('0' + (v % UINT64_C(10)));
        v /= UINT64_C(10);
    }
    while (v > 0u);
    for (size_t i = 0u; i < n; i += 1u) {
        out[i] = rev[n - 1u - i];
    }
    out[n] = '\0'; return n;
}
LT_INLINE size_t lt_i64_to_str(int64_t v, char *out) {
    size_t pos = 0u; uint64_t mag = (uint64_t)v;
    if (v < 0) {
        out[pos++] = '-';
        mag = UINT64_C(0) - mag;
    }
    return pos + lt_u64_to_str(mag, out + pos);
}
#if defined(__wasm32__) || defined(__wasm64__)
#define LT_WASM_IMPORT(name) __attribute__((import_module("env"), import_name(name)))
#define LT_WASI_IMPORT(name) __attribute__((import_module("wasi_snapshot_preview1"), import_name(name)))
#define LT_WASM_EXPORT(name) __attribute__((export_name(name)))
#else
#define LT_WASM_IMPORT(name)
#define LT_WASI_IMPORT(name)
#define LT_WASM_EXPORT(name)
#endif
#if defined(__wasm__) && defined(LITE_WASI)
typedef struct { uint32_t buf; uint32_t buf_len; } lt_wasi_iovec;
extern int32_t lt_wasi_fd_write(int32_t fd, const lt_wasi_iovec *iovs, uint32_t iovs_len, uint32_t *nwritten) LT_WASI_IMPORT("fd_write");
extern void lt_wasi_proc_exit(uint32_t code) LT_WASI_IMPORT("proc_exit");
LT_INLINE int lt_host_write(int fd, const void *ptr, size_t len) {
    if (len == 0u) { return 0; }
    const uint8_t *p = (const uint8_t *)ptr;
    size_t rem = len;
    while (rem > 0u) {
        lt_wasi_iovec iov = { (uint32_t)(uintptr_t)p, (uint32_t)rem };
        uint32_t nw = 0u;
        if (lt_wasi_fd_write((int32_t)fd, &iov, 1u, &nw) != 0 || nw == 0u) { return -1; }
        p += nw; rem -= (size_t)nw;
    }
    return 0;
}
LT_INLINE void lt_host_flush(int fd) { (void)fd; }
#elif defined(__wasm__)
extern int32_t lt_wasm_write(int32_t fd, const void *ptr, uint32_t len) LT_WASM_IMPORT("lt_wasm_write");
LT_INLINE int lt_host_write(int fd, const void *ptr, size_t len) {
    if (len == 0u) { return 0; }
    return lt_wasm_write((int32_t)fd, ptr, (uint32_t)len) < 0 ? -1 : 0;
}
LT_INLINE void lt_host_flush(int fd) { (void)fd; }
#else
LT_INLINE int lt_host_write(int fd, const void *ptr, size_t len) {
    if (len == 0u) { return 0; }
    FILE *f = (fd == 2) ? stderr : stdout;
    return fwrite(ptr, 1u, len, f) == len ? 0 : -1;
}
LT_INLINE void lt_host_flush(int fd) { (void)fflush((fd == 2) ? stderr : stdout); }
#endif
LT_INLINE int lt_print_cstr(const char *s) { return (s != NULL) ? lt_host_write(1, s, lt_strlen(s)) : 0; }
LT_INLINE int lt_print_char(char c) { return lt_host_write(1, &c, 1u); }
LT_INLINE int lt_print_i64(int64_t v) { char b[32]; size_t n = lt_i64_to_str(v, b); return lt_host_write(1, b, n); }
LT_INLINE int lt_print_u64(uint64_t v) { char b[32]; size_t n = lt_u64_to_str(v, b); return lt_host_write(1, b, n); }
LT_INLINE int lt_print_str(lt_str s) {
    size_t bl = lt_str_byte_len(s);
    if (bl == 0u) { return 0; }
    return lt_host_write(1, lt_str_data(&s), bl);
}
int main(void) {
    int status = 0;
    if (lt_print_i64((int64_t)(INT64_C(42))) < 0) { status = 1; }
    if (lt_print_char('\n') < 0) { status = 1; }
    return status;
}
#if defined(__wasm__) && defined(LITE_WASI)
void _start(void) LT_WASM_EXPORT("_start");
void _start(void) {
    int lt_rc = main();
    if (lt_rc != 0) { lt_wasi_proc_exit((uint32_t)lt_rc); }
}
#elif defined(__wasm__)
int32_t lt_wasm_main(void) LT_WASM_EXPORT("lt_wasm_main");
int32_t lt_wasm_main(void) { return (int32_t)main(); }
#endif
