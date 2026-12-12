/* Lite standard library hosted C11 fd/fs/dir/args/exit primitives (`lib/core/internal/c/sys_io.c`). */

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
#include <sys/stat.h>
#include <dirent.h>
#include <fcntl.h>
#endif

#ifndef LT_HEAP_CLASSES

#if defined(LITE_MULTI_INSTANCE) && !defined(__STDC_NO_THREADS__) && !defined(__wasm__)
extern _Thread_local int lt_argc;
extern _Thread_local char **lt_argv;
#else
extern int lt_argc;
extern char **lt_argv;
#endif

void sys_exit(int64_t code) {
#if !defined(__wasm__) && !defined(LT_FREESTANDING)
    (void)fflush(stdout);
    (void)fflush(stderr);
    exit((int)code);
#else
    (void)code;
    __builtin_trap();
#endif
}

int64_t sys_arg_count(void) {
    return lt_argc > 1 ? (int64_t)(lt_argc - 1) : 0;
}

int64_t sys_arg_at(int64_t idx, void *dst, int64_t cap) {
    if (idx < 0 || idx + 1 >= (int64_t)lt_argc || !lt_argv || !lt_argv[idx + 1]) {
        return -1;
    }
    const char *s = lt_argv[idx + 1];
    size_t n = strlen(s);
    if (dst && cap > 0) {
        size_t c = (size_t)cap < n ? (size_t)cap : n;
        if (c > 0u) {
            memcpy(dst, s, c);
        }
    }
    return (int64_t)n;
}

#if !defined(__wasm__) && !defined(LT_FREESTANDING) && !defined(_WIN32)

static int64_t lt_sysio_errno(int e) {
    switch (e) {
        case ENOENT: return -1;
        case EACCES: case EPERM: return -2;
        case EEXIST: return -3;
        case EAGAIN:
#if defined(EWOULDBLOCK) && EWOULDBLOCK != EAGAIN
        case EWOULDBLOCK:
#endif
        case EINPROGRESS: return -4;
        case EINTR: return -5;
        case EINVAL: case EBADF: case ERANGE: case ENAMETOOLONG: return -6;
        case EPIPE: case ECONNRESET: return -7;
        case ETIMEDOUT: return -8;
        case EISDIR: return -9;
        case ENOTDIR: return -10;
        case ENOTEMPTY: return -11;
        case ECONNREFUSED: return -12;
        case EADDRINUSE: return -13;
        case ENOSYS:
#ifdef ENOTSUP
        case ENOTSUP:
#endif
#if defined(EOPNOTSUPP) && (!defined(ENOTSUP) || EOPNOTSUPP != ENOTSUP)
        case EOPNOTSUPP:
#endif
        return -14;
        default: return -16;
    }
}

static char *lt_sysio_path(const void *ptr, int64_t len, char *sbuf, size_t scap) {
    if (len < 0) {
        return NULL;
    }
    size_t n = (size_t)len;
    char *p = (n + 1u <= scap) ? sbuf : (char *)malloc(n + 1u);
    if (!p) {
        return NULL;
    }
    if (n > 0u && ptr) {
        memcpy(p, ptr, n);
    }
    p[n] = '\0';
    return p;
}

static void lt_sysio_path_free(char *p, char *sbuf) {
    if (p && p != sbuf) {
        free(p);
    }
}

int64_t sys_fd_read(int64_t fd, void *dst, int64_t cap) {
    if (cap <= 0 || !dst) {
        return 0;
    }
    ssize_t n = read((int)fd, dst, (size_t)cap);
    return n < 0 ? lt_sysio_errno(errno) : (int64_t)n;
}

int64_t sys_fd_write(int64_t fd, void *src, int64_t len) {
    if (len <= 0 || !src) {
        return 0;
    }
    if (fd == 1) {
        (void)fflush(stdout);
    } else if (fd == 2) {
        (void)fflush(stderr);
    }
    ssize_t n = write((int)fd, src, (size_t)len);
    return n < 0 ? lt_sysio_errno(errno) : (int64_t)n;
}

int64_t sys_fd_flush(int64_t fd) {
    if (fd == 1) {
        return fflush(stdout) == 0 ? 0 : lt_sysio_errno(errno);
    }
    if (fd == 2) {
        return fflush(stderr) == 0 ? 0 : lt_sysio_errno(errno);
    }
    if (fsync((int)fd) == 0) {
        return 0;
    }
    int e = errno;
    if (e == EINVAL || e == EROFS || e == ENOTSUP) {
        return 0;
    }
    return lt_sysio_errno(e);
}

int64_t sys_fd_seek(int64_t fd, int64_t off, int64_t whence) {
    int w = whence == 1 ? SEEK_CUR : (whence == 2 ? SEEK_END : SEEK_SET);
    off_t r = lseek((int)fd, (off_t)off, w);
    return r < 0 ? lt_sysio_errno(errno) : (int64_t)r;
}

int64_t sys_fd_close(int64_t fd) {
    if (fd < 0) {
        return 0;
    }
    return close((int)fd) == 0 ? 0 : lt_sysio_errno(errno);
}

int64_t sys_fd_set_nonblock(int64_t fd, int64_t en) {
    int fl = fcntl((int)fd, F_GETFL, 0);
    if (fl < 0) {
        return lt_sysio_errno(errno);
    }
    fl = en ? (fl | O_NONBLOCK) : (fl & ~O_NONBLOCK);
    return fcntl((int)fd, F_SETFL, fl) == 0 ? 0 : lt_sysio_errno(errno);
}

int64_t sys_fs_open(void *pptr, int64_t plen, int64_t flags, int64_t mode) {
    char sbuf[1024];
    char *p = lt_sysio_path(pptr, plen, sbuf, sizeof(sbuf));
    if (!p) {
        return -6;
    }
    int of = 0;
    if ((flags & 3) == 3) {
        of = O_RDWR;
    } else if (flags & 2) {
        of = O_WRONLY;
    } else {
        of = O_RDONLY;
    }
    if (flags & 4) { of |= O_CREAT; }
    if (flags & 8) { of |= O_TRUNC; }
    if (flags & 16) { of |= O_APPEND; }
    if (flags & 32) { of |= (O_CREAT | O_EXCL); }
    if (flags & 64) { of |= O_NONBLOCK; }
#ifdef O_CLOEXEC
    of |= O_CLOEXEC;
#endif
    int fd = open(p, of, mode > 0 ? (mode_t)mode : (mode_t)0644);
    int e = errno;
    lt_sysio_path_free(p, sbuf);
    return fd < 0 ? lt_sysio_errno(e) : (int64_t)fd;
}

int64_t sys_fs_stat(void *pptr, int64_t plen, void *outSize, void *outMtimeNs) {
    char sbuf[1024];
    char *p = lt_sysio_path(pptr, plen, sbuf, sizeof(sbuf));
    if (!p) {
        return -6;
    }
    struct stat st;
    int rc = stat(p, &st);
    int e = errno;
    lt_sysio_path_free(p, sbuf);
    if (rc != 0) {
        return lt_sysio_errno(e);
    }
    if (outSize) {
        int64_t sz = (int64_t)st.st_size;
        memcpy(outSize, &sz, sizeof(sz));
    }
#ifdef __APPLE__
    int64_t mt = (int64_t)st.st_mtimespec.tv_sec * INT64_C(1000000000) + (int64_t)st.st_mtimespec.tv_nsec;
#else
    int64_t mt = (int64_t)st.st_mtim.tv_sec * INT64_C(1000000000) + (int64_t)st.st_mtim.tv_nsec;
#endif
    if (outMtimeNs) {
        memcpy(outMtimeNs, &mt, sizeof(mt));
    }
    if (S_ISREG(st.st_mode)) { return 1; }
    if (S_ISDIR(st.st_mode)) { return 2; }
    return 4;
}

int64_t sys_fs_mkdir(void *pptr, int64_t plen, int64_t rec) {
    char sbuf[1024];
    char *p = lt_sysio_path(pptr, plen, sbuf, sizeof(sbuf));
    if (!p) {
        return -6;
    }
    size_t n = (size_t)plen;
    if (rec) {
        for (size_t i = 1u; i < n; i++) {
            if (p[i] == '/') {
                p[i] = '\0';
                if (mkdir(p, 0755) != 0 && errno != EEXIST) {
                    int e = errno;
                    lt_sysio_path_free(p, sbuf);
                    return lt_sysio_errno(e);
                }
                p[i] = '/';
            }
        }
        int rc = (n == 0u || mkdir(p, 0755) == 0 || errno == EEXIST) ? 0 : -1;
        int e = errno;
        lt_sysio_path_free(p, sbuf);
        return rc == 0 ? 0 : lt_sysio_errno(e);
    }
    int rc = mkdir(p, 0755);
    int e = errno;
    lt_sysio_path_free(p, sbuf);
    return rc == 0 ? 0 : lt_sysio_errno(e);
}

static int64_t lt_sysio_rm_rec(const char *path) {
    struct stat st;
    if (lstat(path, &st) != 0) {
        return errno == ENOENT ? 0 : lt_sysio_errno(errno);
    }
    if (S_ISLNK(st.st_mode) || !S_ISDIR(st.st_mode)) {
        return unlink(path) == 0 ? 0 : lt_sysio_errno(errno);
    }
    DIR *d = opendir(path);
    if (!d) {
        return lt_sysio_errno(errno);
    }
    struct dirent *ent;
    while ((ent = readdir(d)) != NULL) {
        if ((ent->d_name[0] == '.' && ent->d_name[1] == '\0') ||
            (ent->d_name[0] == '.' && ent->d_name[1] == '.' && ent->d_name[2] == '\0')) {
            continue;
        }
        size_t lp = strlen(path);
        size_t le = strlen(ent->d_name);
        char *sub = (char *)malloc(lp + le + 2u);
        if (!sub) {
            closedir(d);
            return -16;
        }
        memcpy(sub, path, lp);
        sub[lp] = '/';
        memcpy(sub + lp + 1u, ent->d_name, le + 1u);
        int64_t r = lt_sysio_rm_rec(sub);
        free(sub);
        if (r < 0) {
            closedir(d);
            return r;
        }
    }
    closedir(d);
    return rmdir(path) == 0 ? 0 : lt_sysio_errno(errno);
}

int64_t sys_fs_remove(void *pptr, int64_t plen, int64_t rec) {
    char sbuf[1024];
    char *p = lt_sysio_path(pptr, plen, sbuf, sizeof(sbuf));
    if (!p) {
        return -6;
    }
    int64_t r = 0;
    if (rec) {
        r = lt_sysio_rm_rec(p);
    } else {
        struct stat st;
        if (lstat(p, &st) != 0) {
            r = lt_sysio_errno(errno);
        } else if (!S_ISLNK(st.st_mode) && S_ISDIR(st.st_mode)) {
            r = rmdir(p) == 0 ? 0 : lt_sysio_errno(errno);
        } else {
            r = unlink(p) == 0 ? 0 : lt_sysio_errno(errno);
        }
    }
    lt_sysio_path_free(p, sbuf);
    return r;
}

int64_t sys_fs_symlink(void *tptr, int64_t tlen, void *lptr, int64_t llen) {
    char tb[1024];
    char lb[1024];
    char *tp = lt_sysio_path(tptr, tlen, tb, sizeof(tb));
    char *lp = lt_sysio_path(lptr, llen, lb, sizeof(lb));
    if (!tp || !lp) {
        lt_sysio_path_free(tp, tb);
        lt_sysio_path_free(lp, lb);
        return -6;
    }
    int rc = symlink(tp, lp);
    int e = errno;
    lt_sysio_path_free(tp, tb);
    lt_sysio_path_free(lp, lb);
    return rc == 0 ? 0 : lt_sysio_errno(e);
}

int64_t sys_fs_realpath(void *pptr, int64_t plen, void *dst, int64_t cap) {
    char sbuf[1024];
    char *p = lt_sysio_path(pptr, plen, sbuf, sizeof(sbuf));
    if (!p) {
        return -6;
    }
    char rbuf[4096];
    char *rp = realpath(p, rbuf);
    int e = errno;
    lt_sysio_path_free(p, sbuf);
    if (!rp) {
        return lt_sysio_errno(e);
    }
    size_t n = strlen(rp);
    if (dst && cap > 0) {
        size_t c = (size_t)cap < n ? (size_t)cap : n;
        if (c > 0u) {
            memcpy(dst, rp, c);
        }
    }
    return (int64_t)n;
}

int64_t sys_fs_mktemp_dir(void *pptr, int64_t plen, void *dst, int64_t cap) {
    const char *td = getenv("TMPDIR");
    if (!td || !td[0]) {
        td = "/tmp";
    }
    size_t tdl = strlen(td);
    while (tdl > 1u && td[tdl - 1u] == '/') {
        tdl--;
    }
    char pbuf[256];
    char *pfx = lt_sysio_path(pptr, plen, pbuf, sizeof(pbuf));
    const char *up = (pfx && pfx[0]) ? pfx : "lt-";
    size_t upl = strlen(up);
    size_t need = tdl + 1u + upl + 7u;
    char *tmpl = (char *)malloc(need);
    if (!tmpl) {
        lt_sysio_path_free(pfx, pbuf);
        return -16;
    }
    memcpy(tmpl, td, tdl);
    tmpl[tdl] = '/';
    memcpy(tmpl + tdl + 1u, up, upl);
    memcpy(tmpl + tdl + 1u + upl, "XXXXXX", 7u);
    lt_sysio_path_free(pfx, pbuf);
    char *res = mkdtemp(tmpl);
    if (!res) {
        int e = errno;
        free(tmpl);
        return lt_sysio_errno(e);
    }
    size_t n = strlen(res);
    if (dst && cap > 0) {
        size_t c = (size_t)cap < n ? (size_t)cap : n;
        if (c > 0u) {
            memcpy(dst, res, c);
        }
    }
    free(tmpl);
    return (int64_t)n;
}

int64_t sys_dir_open(void *pptr, int64_t plen) {
    char sbuf[1024];
    char *p = lt_sysio_path(pptr, plen, sbuf, sizeof(sbuf));
    if (!p) {
        return -6;
    }
    DIR *d = opendir(p);
    int e = errno;
    lt_sysio_path_free(p, sbuf);
    return d ? (int64_t)(intptr_t)d : lt_sysio_errno(e);
}

int64_t sys_dir_next(int64_t h, void *dst, int64_t cap) {
    if (h <= 0) {
        return -6;
    }
    DIR *d = (DIR *)(intptr_t)h;
    struct dirent *ent;
    while ((ent = readdir(d)) != NULL) {
        if ((ent->d_name[0] == '.' && ent->d_name[1] == '\0') ||
            (ent->d_name[0] == '.' && ent->d_name[1] == '.' && ent->d_name[2] == '\0')) {
            continue;
        }
        size_t n = strlen(ent->d_name);
        if (dst && cap > 0) {
            size_t c = (size_t)cap < n ? (size_t)cap : n;
            if (c > 0u) {
                memcpy(dst, ent->d_name, c);
            }
        }
        return (int64_t)n;
    }
    return 0;
}

int64_t sys_dir_close(int64_t h) {
    if (h <= 0) {
        return 0;
    }
    return closedir((DIR *)(intptr_t)h) == 0 ? 0 : lt_sysio_errno(errno);
}

#else

int64_t sys_fd_read(int64_t fd, void *dst, int64_t cap) {
    if (fd == 0 && dst && cap > 0) {
        return (int64_t)fread(dst, 1u, (size_t)cap, stdin);
    }
    return -14;
}

int64_t sys_fd_write(int64_t fd, void *src, int64_t len) {
    if ((fd == 1 || fd == 2) && src && len > 0) {
        FILE *f = (fd == 2) ? stderr : stdout;
        return fwrite(src, 1u, (size_t)len, f) == (size_t)len ? len : -16;
    }
    if (len <= 0) {
        return 0;
    }
    return -14;
}

int64_t sys_fd_flush(int64_t fd) {
    if (fd == 1) { return fflush(stdout) == 0 ? 0 : -16; }
    if (fd == 2) { return fflush(stderr) == 0 ? 0 : -16; }
    return -14;
}

int64_t sys_fd_seek(int64_t fd, int64_t o, int64_t w) { (void)fd; (void)o; (void)w; return -14; }
int64_t sys_fd_close(int64_t fd) { (void)fd; return 0; }
int64_t sys_fd_set_nonblock(int64_t fd, int64_t en) { (void)fd; (void)en; return -14; }
int64_t sys_fs_open(void *p, int64_t l, int64_t f, int64_t m) { (void)p; (void)l; (void)f; (void)m; return -14; }
int64_t sys_fs_stat(void *p, int64_t l, void *s, void *mt) { (void)p; (void)l; (void)s; (void)mt; return -14; }
int64_t sys_fs_mkdir(void *p, int64_t l, int64_t r) { (void)p; (void)l; (void)r; return -14; }
int64_t sys_fs_remove(void *p, int64_t l, int64_t r) { (void)p; (void)l; (void)r; return -14; }
int64_t sys_fs_symlink(void *t, int64_t tl, void *l, int64_t ll) { (void)t; (void)tl; (void)l; (void)ll; return -14; }
int64_t sys_fs_realpath(void *p, int64_t l, void *d, int64_t c) { (void)p; (void)l; (void)d; (void)c; return -14; }
int64_t sys_fs_mktemp_dir(void *p, int64_t l, void *d, int64_t c) { (void)p; (void)l; (void)d; (void)c; return -14; }
int64_t sys_dir_open(void *p, int64_t l) { (void)p; (void)l; return -14; }
int64_t sys_dir_next(int64_t h, void *d, int64_t c) { (void)h; (void)d; (void)c; return -14; }
int64_t sys_dir_close(int64_t h) { (void)h; return 0; }

#endif

#endif /* !LT_HEAP_CLASSES */
