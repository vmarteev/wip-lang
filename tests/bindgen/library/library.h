// A library whose header holds a struct another of its headers declares,
// as FreeType's face holds its `FT_Generic`: what `--within` reads as one.
#include "parts.h"

#define LIBRARY_VERSION 3

typedef struct Holder {
    Generic generic;
    int count;
} Holder;

int counted(const Holder *holder);

// Defined here, named in the other header before; and named again after
// its definition.
struct Node {
    int value;
    NodeRef next;
};

struct Generic;

int valueOf(NodeRef node);
