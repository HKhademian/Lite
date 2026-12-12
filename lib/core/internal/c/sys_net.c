/* Lite standard library hosted C11 network & poll primitives (`lib/core/internal/c/sys_net.c`). */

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
#include <string.h>
#include <errno.h>
#if !defined(__wasm__) && !defined(LT_FREESTANDING) && !defined(_WIN32)
#include <unistd.h>
#include <fcntl.h>
#include <poll.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <netdb.h>
#endif

#ifndef LT_HEAP_CLASSES

#if !defined(__wasm__) && !defined(LT_FREESTANDING) && !defined(_WIN32)

static int64_t lt_sysnet_errno(int e) {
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

static char *lt_sysnet_path(const void *ptr, int64_t len, char *sbuf, size_t scap) {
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

static void lt_sysnet_path_free(char *p, char *sbuf) {
    if (p && p != sbuf) {
        free(p);
    }
}

static int lt_sysnet_resolve_ipv4(const char *host, int64_t port, struct sockaddr_in *out) {
    memset(out, 0, sizeof(*out));
    out->sin_family = AF_INET;
    out->sin_port = htons((uint16_t)(port & 0xFFFF));
    if (!host || host[0] == '\0' || strcmp(host, "0.0.0.0") == 0) {
        out->sin_addr.s_addr = htonl(INADDR_ANY);
        return 0;
    }
    if (strcmp(host, "localhost") == 0) {
        host = "127.0.0.1";
    }
    if (inet_pton(AF_INET, host, &out->sin_addr) == 1) {
        return 0;
    }
    struct addrinfo hints;
    memset(&hints, 0, sizeof(hints));
    hints.ai_family = AF_INET;
    struct addrinfo *res = NULL;
    if (getaddrinfo(host, NULL, &hints, &res) != 0 || !res) {
        return -1;
    }
    struct sockaddr_in *sa = (struct sockaddr_in *)res->ai_addr;
    out->sin_addr = sa->sin_addr;
    freeaddrinfo(res);
    return 0;
}

int64_t sys_net_tcp_listen(void *hptr, int64_t hlen, int64_t port, int64_t nonblock) {
    char hbuf[256];
    char *hp = lt_sysnet_path(hptr, hlen, hbuf, sizeof(hbuf));
    if (!hp) {
        return -6;
    }
    struct sockaddr_in sa;
    int rc = lt_sysnet_resolve_ipv4(hp, port, &sa);
    lt_sysnet_path_free(hp, hbuf);
    if (rc != 0) {
        return -6;
    }
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) {
        return lt_sysnet_errno(errno);
    }
    int one = 1;
    (void)setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
    if (nonblock) {
        int fl = fcntl(fd, F_GETFL, 0);
        if (fl >= 0) {
            (void)fcntl(fd, F_SETFL, fl | O_NONBLOCK);
        }
    }
    if (bind(fd, (struct sockaddr *)&sa, sizeof(sa)) != 0 || listen(fd, 128) != 0) {
        int e = errno;
        close(fd);
        return lt_sysnet_errno(e);
    }
    return (int64_t)fd;
}

int64_t sys_net_tcp_accept(int64_t lfd, int64_t nonblock) {
    int fd = accept((int)lfd, NULL, NULL);
    if (fd < 0) {
        return lt_sysnet_errno(errno);
    }
    if (nonblock) {
        int fl = fcntl(fd, F_GETFL, 0);
        if (fl >= 0) {
            (void)fcntl(fd, F_SETFL, fl | O_NONBLOCK);
        }
    }
    return (int64_t)fd;
}

int64_t sys_net_tcp_connect(void *hptr, int64_t hlen, int64_t port, int64_t nonblock) {
    char hbuf[256];
    char *hp = lt_sysnet_path(hptr, hlen, hbuf, sizeof(hbuf));
    if (!hp) {
        return -6;
    }
    struct sockaddr_in sa;
    int rc = lt_sysnet_resolve_ipv4(hp, port, &sa);
    lt_sysnet_path_free(hp, hbuf);
    if (rc != 0) {
        return -6;
    }
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) {
        return lt_sysnet_errno(errno);
    }
    if (nonblock) {
        int fl = fcntl(fd, F_GETFL, 0);
        if (fl >= 0) {
            (void)fcntl(fd, F_SETFL, fl | O_NONBLOCK);
        }
    }
    if (connect(fd, (struct sockaddr *)&sa, sizeof(sa)) != 0) {
        int e = errno;
        if (nonblock && (e == EINPROGRESS || e == EAGAIN || e == EWOULDBLOCK)) {
            return (int64_t)fd;
        }
        close(fd);
        return lt_sysnet_errno(e);
    }
    return (int64_t)fd;
}

int64_t sys_net_udp_bind(void *hptr, int64_t hlen, int64_t port, int64_t nonblock) {
    char hbuf[256];
    char *hp = lt_sysnet_path(hptr, hlen, hbuf, sizeof(hbuf));
    if (!hp) {
        return -6;
    }
    struct sockaddr_in sa;
    int rc = lt_sysnet_resolve_ipv4(hp, port, &sa);
    lt_sysnet_path_free(hp, hbuf);
    if (rc != 0) {
        return -6;
    }
    int fd = socket(AF_INET, SOCK_DGRAM, 0);
    if (fd < 0) {
        return lt_sysnet_errno(errno);
    }
    int one = 1;
    (void)setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
    if (nonblock) {
        int fl = fcntl(fd, F_GETFL, 0);
        if (fl >= 0) {
            (void)fcntl(fd, F_SETFL, fl | O_NONBLOCK);
        }
    }
    if (bind(fd, (struct sockaddr *)&sa, sizeof(sa)) != 0) {
        int e = errno;
        close(fd);
        return lt_sysnet_errno(e);
    }
    return (int64_t)fd;
}

int64_t sys_net_local_port(int64_t fd) {
    struct sockaddr_in sa;
    socklen_t sl = (socklen_t)sizeof(sa);
    memset(&sa, 0, sizeof(sa));
    if (getsockname((int)fd, (struct sockaddr *)&sa, &sl) != 0) {
        return lt_sysnet_errno(errno);
    }
    return (int64_t)ntohs(sa.sin_port);
}

int64_t sys_poll_wait(int64_t fd, int64_t events, int64_t timeout_ms) {
    int tmo = timeout_ms < 0 ? -1 : (timeout_ms > 60000 ? 60000 : (int)timeout_ms);
    if (fd < 0) {
        int rc = poll(NULL, 0, tmo);
        return rc < 0 ? lt_sysnet_errno(errno) : 0;
    }
    struct pollfd pfd;
    pfd.fd = (int)fd;
    pfd.events = 0;
    pfd.revents = 0;
    if (events & 1) { pfd.events |= POLLIN; }
    if (events & 2) { pfd.events |= POLLOUT; }
    int rc = poll(&pfd, 1, tmo);
    if (rc < 0) {
        return lt_sysnet_errno(errno);
    }
    if (rc == 0) {
        return 0;
    }
    int64_t out = 0;
    if (pfd.revents & POLLIN) { out |= 1; }
    if (pfd.revents & POLLOUT) { out |= 2; }
    if (pfd.revents & (POLLERR | POLLHUP | POLLNVAL)) { out |= 4; }
    return out;
}

#else

int64_t sys_net_tcp_listen(void *h, int64_t l, int64_t p, int64_t nb) { (void)h; (void)l; (void)p; (void)nb; return -14; }
int64_t sys_net_tcp_accept(int64_t fd, int64_t nb) { (void)fd; (void)nb; return -14; }
int64_t sys_net_tcp_connect(void *h, int64_t l, int64_t p, int64_t nb) { (void)h; (void)l; (void)p; (void)nb; return -14; }
int64_t sys_net_udp_bind(void *h, int64_t l, int64_t p, int64_t nb) { (void)h; (void)l; (void)p; (void)nb; return -14; }
int64_t sys_net_local_port(int64_t fd) { (void)fd; return -14; }
int64_t sys_poll_wait(int64_t fd, int64_t ev, int64_t tmo) { (void)fd; (void)ev; (void)tmo; return 0; }

#endif

#endif /* !LT_HEAP_CLASSES */
