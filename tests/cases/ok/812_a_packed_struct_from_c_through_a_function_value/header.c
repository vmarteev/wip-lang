#include <stdint.h>

struct __attribute__((packed)) Header {
    uint8_t kind;
    uint32_t length;
    uint8_t flags;
};

struct Header makeHeader(void) {
    struct Header h = { 1, 0x01020304, 7 };
    return h;
}
