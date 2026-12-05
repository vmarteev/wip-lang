#include <string.h>

typedef int (*operation)(int);

static int twice(int n) { return n * 2; }
static int negated(int n) { return -n; }

operation lookup(const char *name) {
    if (strcmp(name, "twice") == 0) return twice;
    if (strcmp(name, "negated") == 0) return negated;
    return 0;
}
