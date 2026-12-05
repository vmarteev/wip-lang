/* What C gives each value and type, which the binding writes as C has it. */
#ifndef WIP_VALUES_H
#define WIP_VALUES_H

/* An enum is stored as the integer it is declared with, or else as the one
   its enumerators need, which may be wider than an `int`: a field or a
   parameter of one is that integer, as its enumerators are. Microsoft's C
   keeps every enum an `int`. */
typedef enum Small : unsigned char { SMALL_A, SMALL_B } Small;
typedef Small Tiny;
struct Sized {
    Small small;
    Tiny tiny;
    char after;
};
void values_small(Small small);
#ifndef _WIN32
typedef enum { WIDE_A = 0x100000000 } Wide;
enum Wider { WIDER_A = 0x100000000 };
struct Widened {
    Wide wide;
    enum Wider wider;
};
#endif

/* An enumerator past what an `i64` holds, of an enum stored as a 64-bit
   unsigned integer, is worth what C makes it, as is one counted on from
   the one before. */
enum Bits : unsigned long long {
    BITS_HIGH = 0x7FFFFFFFFFFFFFFFULL,
    BITS_TOP,
    BITS_ALL = 0xFFFFFFFFFFFFFFFFULL
};
void values_bits(enum Bits bits);

/* A function answering a function pointer, written as C allows without a
   second name for its type, and one by a second name, either of which may
   be null; one answering what Wip has no type for, a pointer to an array;
   and one that never returns, whose type says so after its parameters. */
void (*values_handler(int signal))(int);
typedef int (*values_function)(const char *name);
values_function values_lookup(const char *name);
int (*values_row(void))[4];
__attribute__((noreturn)) void values_stop(int code);

/* A struct named as one of Wip's keywords, which is declared under another
   name, and named by it wherever it is used, a constant of it too. */
struct match {
    int at;
};
struct type;
struct Matches {
    struct match first;
    struct match *rest;
};
void values_match(const struct match *m, struct type *t);
#define VALUES_NO_MATCH ((struct match){ -1 })

/* A struct with a name, defined inside another, is declared beside it, as
   C declares it, and its holder holds one. */
struct Outer {
    struct Inner {
        int depth;
    } inner;
    int after;
};
void values_inner(struct Inner *inner);

/* A macro defined again is the last definition, and one undefined is
   gone, as they are to a program that includes the header. */
#define VALUES_LIMIT 10
#undef VALUES_LIMIT
#define VALUES_LIMIT 20
#define VALUES_TWICE (VALUES_LIMIT * 2)
#undef VALUES_TWICE
#define VALUES_TWICE (VALUES_LIMIT * 3)
#define VALUES_GONE 5
#undef VALUES_GONE

/* A setting the header is read with, which holds quotes: the module says
   it as it was given, and a string made of it is joined. */
#ifndef VALUES_VERSION
#define VALUES_VERSION "0"
#endif
#define VALUES_LABEL "v" VALUES_VERSION

/* A number in octal, as a file's mode is written, and in binary. */
#define VALUES_MODE 0755
#define VALUES_BITS 0b1010

/* A string's escapes in hexadecimal and octal are bytes of its UTF-8, so
   they are written as the character they make, and a string whose bytes
   make none, which a Wip string cannot hold, is left out. */
#define VALUES_ACUTE "caf\xc3\xa9"
#define VALUES_GRAVE "\303\250"
#define VALUES_ESCAPE "\x1b[m"
#define VALUES_BYTE "\xff"

/* Strings side by side, which C joins into one. */
#define VALUES_JOINED "abc" "def"
#define VALUES_SURROUNDED "<" VALUES_JOINED ">"

/* A float worked out as C works it out: a whole number made a float is one,
   but whole numbers divided are divided as whole numbers, and a cast to
   one cuts the fraction off, which a float of Wip's would not. */
#define VALUES_STEP (1.0f / 60)
#define VALUES_NEGATIVE (-(2) * 0.5)
#define VALUES_HALF ((float)(1 / 2) + 0.0f)
#define VALUES_TRUNCATED ((double)(int)2.7)
#define VALUES_THIRD (1.0 * (7 / 2))

/* A float by a second name, which a `typedef` gives it, is a float still. */
typedef float values_real;
typedef double values_double;
#define VALUES_REAL_HALF ((values_real)0.5)
#define VALUES_DOUBLE_TWO ((values_double)2)

/* A `static const` number is a constant of the value C gives it: worked
   out, and made the variable's type. */
static const int VALUES_MINUS_ONE = -1;
static const int VALUES_SHIFTED = 1 << 4;
static const unsigned char VALUES_NARROWED = (unsigned char)0x1FF;
static const unsigned long long VALUES_TOP = 0x8000000000000000ULL;
static const float VALUES_SCALE = 2;
static const double VALUES_RATIO = 3 / 2;
static const values_real VALUES_REAL_QUARTER = 0.25;

#endif
