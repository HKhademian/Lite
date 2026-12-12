/* Lite standard library hosted C11 clock & sleep primitives (`lib/core/internal/c/time.c`). */

#ifndef _POSIX_C_SOURCE
#define _POSIX_C_SOURCE 200809L
#endif
#ifndef _DARWIN_C_SOURCE
#define _DARWIN_C_SOURCE 1
#endif

#include <stddef.h>
#include <stdint.h>
#include <stdbool.h>
#include <errno.h>
#include <time.h>

#ifndef LT_HEAP_CLASSES

#if !defined(__wasm__) && !defined(LT_FREESTANDING)

static int64_t lt_time_clock_ns(bool realtime) {
    struct timespec ts;
    if (clock_gettime(realtime ? CLOCK_REALTIME : CLOCK_MONOTONIC, &ts) != 0) {
        return 0;
    }
    return (int64_t)ts.tv_sec * INT64_C(1000000000) + (int64_t)ts.tv_nsec;
}

static int64_t lt_time_days_from_civil(int64_t y, int64_t m, int64_t d) {
    y -= (m <= 2) ? 1 : 0;
    int64_t era = (y >= 0 ? y : y - 399) / 400;
    int64_t yoe = y - era * 400;
    int64_t doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
    int64_t doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    return era * 146097 + doe - 719468;
}

int64_t time_monotonic_ns(void) {
    return lt_time_clock_ns(false);
}

int64_t time_epoch_ns(void) {
    return lt_time_clock_ns(true);
}

void time_sleep_ms(int64_t ms) {
    if (ms <= 0) {
        return;
    }
    struct timespec ts;
    ts.tv_sec = ms / 1000;
    ts.tv_nsec = (ms % 1000) * 1000000L;
    while (nanosleep(&ts, &ts) < 0 && errno == EINTR) {}
}

int64_t time_utc_offset_sec(void) {
    time_t t = time(NULL);
    struct tm lt_val;
    struct tm gt_val;
    if (!localtime_r(&t, &lt_val) || !gmtime_r(&t, &gt_val)) {
        return 0;
    }
    int64_t ld = lt_time_days_from_civil((int64_t)lt_val.tm_year + 1900, (int64_t)lt_val.tm_mon + 1, (int64_t)lt_val.tm_mday);
    int64_t gd = lt_time_days_from_civil((int64_t)gt_val.tm_year + 1900, (int64_t)gt_val.tm_mon + 1, (int64_t)gt_val.tm_mday);
    return (ld - gd) * 86400 + ((int64_t)lt_val.tm_hour - (int64_t)gt_val.tm_hour) * 3600 +
        ((int64_t)lt_val.tm_min - (int64_t)gt_val.tm_min) * 60 + ((int64_t)lt_val.tm_sec - (int64_t)gt_val.tm_sec);
}

#else

int64_t time_monotonic_ns(void) { return 0; }
int64_t time_epoch_ns(void) { return 0; }
void time_sleep_ms(int64_t ms) { (void)ms; }
int64_t time_utc_offset_sec(void) { return 0; }

#endif

#endif /* !LT_HEAP_CLASSES */
