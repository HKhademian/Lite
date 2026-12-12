/* Lite standard library hosted C11 memory allocator (`lib/core/internal/c/alloc.c`).
   Provides both the runtime allocator symbols (`lt_alloc`/`lt_calloc`/`lt_realloc`/`lt_free`)
   and the `lite_host` FFI bindings (`rt_*_bytes`, `rt_arena_*`). Supports default system malloc
   (ASan/UBSan-clean), `-DLITE_USE_ARENA` superblock/span mode, and `-DLITE_MULTI_INSTANCE`. */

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
#if !defined(__wasm__) && !defined(LT_FREESTANDING)
#if defined(_WIN32)
#include <windows.h>
#elif defined(__unix__) || defined(__APPLE__)
#include <sys/mman.h>
#include <unistd.h>
#endif
#endif

#ifndef LT_HEAP_CLASSES

#if defined(__GNUC__) || defined(__clang__)
#define LT_ALLOC_LIKELY(x) __builtin_expect(!!(x), 1)
#else
#define LT_ALLOC_LIKELY(x) (x)
#endif

#if defined(LITE_MULTI_INSTANCE) && !defined(__STDC_NO_THREADS__) && !defined(__wasm__)
#define LT_ALLOC_TLS static _Thread_local
#else
#define LT_ALLOC_TLS static
#endif

#if !defined(__wasm__) && !defined(LT_FREESTANDING) && (defined(__unix__) || defined(__APPLE__))
#ifdef MAP_ANONYMOUS
#define LT_ALLOC_MAP_ANON MAP_ANONYMOUS
#else
#define LT_ALLOC_MAP_ANON MAP_ANON
#endif
#endif

static _Noreturn void lt_alloc_oom(void) {
#if !defined(__wasm__) && !defined(LT_FREESTANDING)
    static const char msg[] = "MemoryFault: out of memory\n";
    (void)fflush(stdout);
    (void)fwrite(msg, 1u, sizeof(msg) - 1u, stderr);
    (void)fflush(stderr);
    exit(1);
#else
    __builtin_trap();
#endif
}

#define LT_ALLOC_HEAP_CLASSES 12
#define LT_ALLOC_SB_RESERVE ((size_t)(2u * 1024u * 1024u))
#define LT_ALLOC_SB_HDR_SZ ((size_t)64u)
#define LT_ALLOC_SPAN_HDR_SZ ((size_t)32u)

typedef struct {
    uint32_t cls;
    uint32_t pad;
    uint64_t size;
} lt_alloc_blk_hdr;

typedef struct lt_alloc_sb {
    struct lt_alloc_sb *prev_all;
    size_t reserve;
    size_t committed;
    size_t pos;
} lt_alloc_sb;

typedef struct lt_alloc_span {
    struct lt_alloc_span *prev;
    struct lt_alloc_span *next;
    size_t map_size;
    size_t pad;
} lt_alloc_span;

_Static_assert(sizeof(lt_alloc_blk_hdr) == 16, "lt_alloc_blk_hdr");
_Static_assert(sizeof(lt_alloc_span) <= 32, "lt_alloc_span");

typedef struct {
    lt_alloc_sb *all_sbs;
    lt_alloc_sb *cur_sb[LT_ALLOC_HEAP_CLASSES];
    void *free_heads[LT_ALLOC_HEAP_CLASSES];
    lt_alloc_span *spans;
    lt_alloc_span *free_spans;
    size_t page_sz;
    uint64_t arena_gen;
    int64_t live_bytes;
} lt_alloc_heap;

LT_ALLOC_TLS lt_alloc_heap lt_alloc_tl_heap;

#if !defined(__wasm__) && !defined(LT_FREESTANDING) && (!defined(LITE_USE_ARENA) || defined(LITE_ALLOC_SYSTEM))

void lt_mark_str_buf(void *p) {
    (void)p;
}

void *lt_alloc(size_t n) {
    size_t req = n > 0u ? n : 1u;
    void *p = malloc(req);
    if (p == NULL) {
        lt_alloc_oom();
    }
    lt_alloc_tl_heap.live_bytes += (int64_t)req;
    return p;
}

void *lt_calloc(size_t count, size_t elem_size) {
    if (count > 0u && elem_size > SIZE_MAX / count) {
        lt_alloc_oom();
    }
    size_t total = count * elem_size;
    void *p = calloc(count > 0u ? count : 1u, elem_size > 0u ? elem_size : 1u);
    if (p == NULL) {
        lt_alloc_oom();
    }
    lt_alloc_tl_heap.live_bytes += (int64_t)total;
    return p;
}

void lt_free(void *p) {
    if (p == NULL) {
        return;
    }
    lt_alloc_tl_heap.arena_gen += UINT64_C(1);
    free(p);
}

void *lt_realloc(void *p, size_t new_n) {
    if (p == NULL) {
        return lt_alloc(new_n);
    }
    if (new_n == 0u) {
        lt_free(p);
        return NULL;
    }
    void *np = realloc(p, new_n);
    if (np == NULL) {
        lt_alloc_oom();
    }
    lt_alloc_tl_heap.arena_gen += UINT64_C(1);
    return np;
}

void lite_arena_reset(void) {
    lt_alloc_tl_heap.arena_gen += UINT64_C(1);
    lt_alloc_tl_heap.live_bytes = 0;
}

size_t lite_arena_used(void) {
    return lt_alloc_tl_heap.live_bytes > 0 ? (size_t)lt_alloc_tl_heap.live_bytes : 0u;
}

#else

void lt_mark_str_buf(void *p) {
    if (p != NULL) {
        (((lt_alloc_blk_hdr *)p) - 1)->pad = 1u;
    }
}

static inline uint32_t lt_alloc_heap_cls(size_t n) {
    size_t cap = 16u;
    for (uint32_t c = 0u; c < (uint32_t)LT_ALLOC_HEAP_CLASSES; c += 1u) {
        if (n <= cap) {
            return c;
        }
        cap <<= 1;
    }
    return UINT32_MAX;
}

static void *lt_alloc_heap_slow(lt_alloc_heap *h, uint32_t cls, size_t n) {
    if (h->page_sz == 0u) {
#if defined(_WIN32)
        SYSTEM_INFO si;
        GetSystemInfo(&si);
        h->page_sz = (size_t)si.dwPageSize;
#elif defined(__unix__) || defined(__APPLE__)
        long psz = sysconf(_SC_PAGESIZE);
        h->page_sz = psz > 0 ? (size_t)psz : (size_t)4096u;
#else
        h->page_sz = (size_t)4096u;
#endif
    }
    if (cls == UINT32_MAX) {
        size_t total = LT_ALLOC_SPAN_HDR_SZ + sizeof(lt_alloc_blk_hdr) + n;
        size_t map_sz = ((total + h->page_sz - 1u) / h->page_sz) * h->page_sz;
#if defined(_WIN32)
        char *mem = (char *)VirtualAlloc(NULL, map_sz, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE);
        if (mem == NULL) { lt_alloc_oom(); }
#elif defined(__unix__) || defined(__APPLE__)
        void *rmem = mmap(NULL, map_sz, PROT_READ | PROT_WRITE, MAP_PRIVATE | LT_ALLOC_MAP_ANON, -1, 0);
        if (rmem == MAP_FAILED) { lt_alloc_oom(); }
        char *mem = (char *)rmem;
#else
        char *mem = (char *)malloc(map_sz);
        if (mem == NULL) { lt_alloc_oom(); }
#endif
        lt_alloc_span *sp = (lt_alloc_span *)mem;
        sp->prev = NULL;
        sp->next = h->spans;
        sp->map_size = map_sz;
        sp->pad = 0u;
        if (h->spans != NULL) { h->spans->prev = sp; }
        h->spans = sp;
        lt_alloc_blk_hdr *hdr = (lt_alloc_blk_hdr *)(mem + LT_ALLOC_SPAN_HDR_SZ);
        hdr->cls = UINT32_MAX;
        hdr->pad = (uint32_t)h->arena_gen;
        hdr->size = (uint64_t)n;
        h->live_bytes += (int64_t)n;
        return (void *)(hdr + 1);
    }
    size_t class_sz = (size_t)16u << cls;
    size_t stride = sizeof(lt_alloc_blk_hdr) + class_sz;
    lt_alloc_sb *sb = h->cur_sb[cls];
    if (sb != NULL && sb->pos + stride <= sb->reserve) {
        size_t need = sb->pos + stride;
        size_t step = (size_t)65536u;
        if (step < h->page_sz) { step = h->page_sz; }
        size_t new_com = ((need + step - 1u) / step) * step;
        if (new_com > sb->reserve) { new_com = sb->reserve; }
#if defined(_WIN32)
        if (VirtualAlloc((char *)sb + sb->committed, new_com - sb->committed, MEM_COMMIT, PAGE_READWRITE) == NULL) {
            lt_alloc_oom();
        }
#elif defined(__unix__) || defined(__APPLE__)
        if (mprotect((char *)sb + sb->committed, new_com - sb->committed, PROT_READ | PROT_WRITE) != 0) {
            lt_alloc_oom();
        }
#endif
        sb->committed = new_com;
        char *slot = (char *)sb + sb->pos;
        sb->pos = need;
        lt_alloc_blk_hdr *hdr = (lt_alloc_blk_hdr *)slot;
        hdr->cls = cls;
        hdr->pad = (uint32_t)h->arena_gen;
        hdr->size = (uint64_t)n;
        h->live_bytes += (int64_t)n;
        return (void *)(hdr + 1);
    }
    size_t reserve = LT_ALLOC_SB_RESERVE;
    size_t init_com = (size_t)65536u;
    if (init_com < h->page_sz) { init_com = h->page_sz; }
    if (LT_ALLOC_SB_HDR_SZ + stride > init_com) {
        init_com = ((LT_ALLOC_SB_HDR_SZ + stride + h->page_sz - 1u) / h->page_sz) * h->page_sz;
    }
    if (init_com > reserve) { init_com = reserve; }
#if defined(_WIN32)
    char *mem = (char *)VirtualAlloc(NULL, reserve, MEM_RESERVE, PAGE_NOACCESS);
    if (mem == NULL || VirtualAlloc(mem, init_com, MEM_COMMIT, PAGE_READWRITE) == NULL) { lt_alloc_oom(); }
#elif defined(__unix__) || defined(__APPLE__)
    void *rmem = mmap(NULL, reserve, PROT_NONE, MAP_PRIVATE | LT_ALLOC_MAP_ANON, -1, 0);
    if (rmem == MAP_FAILED) { lt_alloc_oom(); }
    char *mem = (char *)rmem;
    if (mprotect(mem, init_com, PROT_READ | PROT_WRITE) != 0) {
        munmap(mem, reserve);
        lt_alloc_oom();
    }
#else
    reserve = init_com;
    char *mem = (char *)malloc(init_com);
    if (mem == NULL) { lt_alloc_oom(); }
#endif
    sb = (lt_alloc_sb *)mem;
    sb->prev_all = h->all_sbs;
    h->all_sbs = sb;
    sb->reserve = reserve;
    sb->committed = init_com;
    sb->pos = LT_ALLOC_SB_HDR_SZ;
    h->cur_sb[cls] = sb;
    char *slot = (char *)sb + sb->pos;
    sb->pos += stride;
    lt_alloc_blk_hdr *hdr = (lt_alloc_blk_hdr *)slot;
    hdr->cls = cls;
    hdr->pad = (uint32_t)h->arena_gen;
    hdr->size = (uint64_t)n;
    h->live_bytes += (int64_t)n;
    return (void *)(hdr + 1);
}

void *lt_alloc(size_t n) {
    size_t req = n > 0u ? n : 1u;
    lt_alloc_heap *h = &lt_alloc_tl_heap;
    if (LT_ALLOC_LIKELY(req <= (size_t)32768u)) {
        uint32_t cls = lt_alloc_heap_cls(req);
        void *fp = h->free_heads[cls];
        if (LT_ALLOC_LIKELY(fp != NULL)) {
            h->free_heads[cls] = *(void **)fp;
            lt_alloc_blk_hdr *hdr = ((lt_alloc_blk_hdr *)fp) - 1;
            hdr->cls = cls;
            hdr->pad = (uint32_t)h->arena_gen;
            hdr->size = (uint64_t)req;
            h->live_bytes += (int64_t)req;
            return fp;
        }
        size_t stride = sizeof(lt_alloc_blk_hdr) + ((size_t)16u << cls);
        lt_alloc_sb *sb = h->cur_sb[cls];
        if (LT_ALLOC_LIKELY(sb != NULL && sb->pos + stride <= sb->committed)) {
            char *slot = (char *)sb + sb->pos;
            sb->pos += stride;
            lt_alloc_blk_hdr *hdr = (lt_alloc_blk_hdr *)slot;
            hdr->cls = cls;
            hdr->pad = (uint32_t)h->arena_gen;
            hdr->size = (uint64_t)req;
            h->live_bytes += (int64_t)req;
            return (void *)(hdr + 1);
        }
        return lt_alloc_heap_slow(h, cls, req);
    }
    return lt_alloc_heap_slow(h, UINT32_MAX, req);
}

void *lt_calloc(size_t count, size_t elem_size) {
    if (count > 0u && elem_size > SIZE_MAX / count) {
        lt_alloc_oom();
    }
    size_t total = count * elem_size;
    void *p = lt_alloc(total);
    if (total > 0u) {
        memset(p, 0, total);
    }
    return p;
}

void lt_free(void *p) {
    if (p == NULL) {
        return;
    }
    lt_alloc_blk_hdr *hdr = ((lt_alloc_blk_hdr *)p) - 1;
    lt_alloc_heap *h = &lt_alloc_tl_heap;
    if (hdr->pad != (uint32_t)h->arena_gen) {
        return;
    }
    h->live_bytes -= (int64_t)hdr->size;
    if (LT_ALLOC_LIKELY(hdr->cls < (uint32_t)LT_ALLOC_HEAP_CLASSES)) {
        *(void **)p = h->free_heads[hdr->cls];
        h->free_heads[hdr->cls] = p;
        return;
    }
    lt_alloc_span *sp = (lt_alloc_span *)((char *)hdr - LT_ALLOC_SPAN_HDR_SZ);
    if (sp->prev != NULL) { sp->prev->next = sp->next; } else { h->spans = sp->next; }
    if (sp->next != NULL) { sp->next->prev = sp->prev; }
#if defined(_WIN32)
    VirtualFree(sp, 0, MEM_RELEASE);
#elif defined(__unix__) || defined(__APPLE__)
    munmap(sp, sp->map_size);
#else
    free(sp);
#endif
}

void *lt_realloc(void *p, size_t new_n) {
    if (p == NULL) {
        return lt_alloc(new_n);
    }
    if (new_n == 0u) {
        lt_free(p);
        return NULL;
    }
    lt_alloc_blk_hdr *hdr = ((lt_alloc_blk_hdr *)p) - 1;
    size_t cur_n = (size_t)hdr->size;
    if (hdr->cls < (uint32_t)LT_ALLOC_HEAP_CLASSES) {
        size_t cap_sz = (size_t)16u << hdr->cls;
        if (new_n <= cap_sz) {
            lt_alloc_tl_heap.live_bytes += (int64_t)new_n - (int64_t)cur_n;
            hdr->size = (uint64_t)new_n;
            return p;
        }
    }
    void *np = lt_alloc(new_n);
    size_t cp = cur_n < new_n ? cur_n : new_n;
    if (cp > 0u) {
        memcpy(np, p, cp);
    }
    lt_free(p);
    return np;
}

void lite_arena_reset(void) {
    uint64_t next_gen = lt_alloc_tl_heap.arena_gen + UINT64_C(1);
    memset(&lt_alloc_tl_heap, 0, sizeof(lt_alloc_tl_heap));
    lt_alloc_tl_heap.arena_gen = next_gen;
}

size_t lite_arena_used(void) {
    return lt_alloc_tl_heap.live_bytes > 0 ? (size_t)lt_alloc_tl_heap.live_bytes : 0u;
}

#endif

void *rt_alloc_bytes(int64_t n) {
    return lt_alloc((size_t)(n > 0 ? n : 1));
}

void *rt_calloc_bytes(int64_t c, int64_t s) {
    return lt_calloc((size_t)(c > 0 ? c : 1), (size_t)(s > 0 ? s : 1));
}

void *rt_realloc_bytes(void *p, int64_t old_n, int64_t new_n) {
    (void)old_n;
    return lt_realloc(p, (size_t)(new_n > 0 ? new_n : 0));
}

void rt_free_bytes(void *p) {
    lt_free(p);
}

void rt_arena_reset(void) {
    lite_arena_reset();
}

int64_t rt_arena_used_bytes(void) {
    return (int64_t)lite_arena_used();
}

#endif /* !LT_HEAP_CLASSES */
