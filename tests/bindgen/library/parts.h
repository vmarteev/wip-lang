// The part of the library's that its header includes.
#define PARTS_LIMIT 8

typedef struct Generic {
    void *data;
    int kind;
} Generic;

// Named here, and defined by the header that includes this one.
typedef struct Node *NodeRef;
