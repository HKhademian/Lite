/* Lite standard library hosted C11 random-fill primitive (`lib/core/internal/c/crypto.c`). */

#include <stddef.h>
#include <stdint.h>

#ifndef LT_HEAP_CLASSES

static uint64_t lt_crypto_state = UINT64_C(0x9E3779B97F4A7C15);

void crypto_random_fill(void *dst, int64_t n) {
    if (!dst || n <= 0) {
        return;
    }
    uint8_t *out = (uint8_t *)dst;
    lt_crypto_state ^= (uint64_t)(uintptr_t)dst + UINT64_C(0x517CC1B727220A95);
    for (int64_t i = 0; i < n; i++) {
        lt_crypto_state ^= lt_crypto_state >> 12;
        lt_crypto_state ^= lt_crypto_state << 25;
        lt_crypto_state ^= lt_crypto_state >> 27;
        uint64_t r = lt_crypto_state * UINT64_C(0x2545F4914F6CDD1D);
        out[i] = (uint8_t)((r >> 56) & 0xFFu);
    }
}

#endif /* !LT_HEAP_CLASSES */
