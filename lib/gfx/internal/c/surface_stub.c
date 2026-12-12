/* Lite standard library headless C11 surface & audio host stubs (`lib/gfx/internal/c/surface_stub.c`). */

#include <stddef.h>
#include <stdint.h>
#include <stdbool.h>
#include <string.h>

#ifndef LT_HEAP_CLASSES

typedef struct {
    bool open;
    int64_t w;
    int64_t h;
} lt_surf_slot;

static lt_surf_slot lt_surf_slots[16];

int64_t host_surf_open(void *tp, int64_t tl, int64_t w, int64_t h) {
    (void)tp;
    (void)tl;
    for (int64_t i = 1; i < 16; i++) {
        if (!lt_surf_slots[i].open) {
            lt_surf_slots[i].open = true;
            lt_surf_slots[i].w = w > 0 ? w : 640;
            lt_surf_slots[i].h = h > 0 ? h : 480;
            return i;
        }
    }
    return 1;
}

void host_surf_resize(int64_t h, int64_t w, int64_t h2) {
    if (h > 0 && h < 16) {
        lt_surf_slots[h].w = w > 0 ? w : 1;
        lt_surf_slots[h].h = h2 > 0 ? h2 : 1;
    }
}

void host_surf_present_rgba(int64_t h, void *rgba, int64_t w, int64_t h2) {
    (void)h;
    (void)rgba;
    (void)w;
    (void)h2;
}

int64_t host_surf_poll(int64_t h, void *dst, int64_t cap) {
    if (!dst || cap < 48 || h <= 0 || h >= 16) {
        return 0;
    }
    uint8_t *out = (uint8_t *)dst;
    memset(out, 0, 48u);
    uint32_t flags = lt_surf_slots[h].open ? 1u : 0u;
    int32_t w = (int32_t)lt_surf_slots[h].w;
    int32_t ht = (int32_t)lt_surf_slots[h].h;
    int32_t dt = 16;
    memcpy(out + 0, &flags, 4u);
    memcpy(out + 4, &w, 4u);
    memcpy(out + 8, &ht, 4u);
    memcpy(out + 12, &dt, 4u);
    return 48;
}

void host_surf_close(int64_t h) {
    if (h > 0 && h < 16) {
        lt_surf_slots[h].open = false;
    }
}

void host_audio_tone(int64_t freq, int64_t dur, int64_t vol) {
    (void)freq;
    (void)dur;
    (void)vol;
}

#endif /* !LT_HEAP_CLASSES */
