typedef struct {
    int a, b;
} Pair;

extern const Pair pairOfC;
extern Pair counted;
extern int total;

int sumOf(const Pair *pair);
void countAll(void);
