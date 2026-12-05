#include "pair.h"

const Pair pairOfC = {1, 2};
Pair counted;
int total;

int sumOf(const Pair *pair) { return pair->a + pair->b; }

void countAll(void) { total = sumOf(&counted); }
