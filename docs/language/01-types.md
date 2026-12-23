# 1. Values and types

This page describes Wip's types: numbers, `bool` and `char`, text,
arrays and slices, tuples, structs, enums, aliases and generic types.

Every value has a type, and the compiler knows every type at the point
where the value is written. Wip never converts a value implicitly in a way
that could change it. The one implicit conversion of a number is
*widening*: an integer converts to a wider integer type that can hold all
of its values. You write every other conversion of a number with `as`.

## Numbers

The signed integer types are `i8`, `i16`, `i32`, `i64`, `i128` and
`isize`, and the unsigned ones are `u8`, `u16`, `u32`, `u64`, `u128` and
`usize`. The floating-point types are `f32` and `f64`. None of these names
is a keyword.

Each integer type has the constants `MIN` and `MAX`, its smallest and
largest values, and `BITS`, its width in bits. `BITS` has the integer
type itself, as the bit counts below do, so you can compare it with a
shift amount directly. `isize` and `usize` are 64 bits wide on every
platform Wip builds for. Each float type has these constants:

- `INFINITY` and `NAN`;
- `MAX`, its largest finite value;
- `MIN`, the negative of `MAX`;
- `EPSILON`, the distance from 1 to the next larger value.

```wip,run
assert(i64::MAX == 9223372036854775807 && u8::MAX == 255 && i8::MIN == -128)
assert(i64::MAX +% 1 == i64::MIN)
assert(u8::BITS == 8 && i128::BITS == 128 && usize::BITS == 64)
assert(f64::INFINITY > f64::MAX && f32::NAN.isNaN())
assert(1.0 + f64::EPSILON > 1.0 && 1.0 + f64::EPSILON / 2.0 == 1.0)
```

A literal takes the type expected of it, its *expected type*. Next to an
operator, that is the type of the other operand. In an `if`, it is the type
of the other branch ([page 4](04-expressions.md)). If nothing expects a
particular type, an integer literal is an `i64`:

```wip,run
val count = 3 // i64, since nothing says otherwise
val small: u8 = 3 // the literal is a u8 here
val ratio: f32 = 1.0 / 60.0
assert(count == 3)
assert(small == 3)
assert(ratio > 0.0)
```

An integer literal can take an expected float type in the same way, as
long as the float type holds the literal's value exactly. An `f32` holds
every whole number up to 2²⁴, and an `f64` every whole number up to 2⁵³.
Past those limits, a float type holds only some whole numbers without
rounding. An integer literal that would be rounded is an error. If you
write it as a float literal instead, such as `16777217.0`, you state that
rounding is acceptable.

Arithmetic on literals is done in the expected type, so `1 / 3` as an
`f32` is a third, just as `1.0 / 3.0` is. When literals take their type
from each other (the branches of an `if`, the elements of a list, or the
two operands of an operator) and one of them is a float, the integer
literals become floats too:

```wip,run
struct Color {
    r: f32
    a: f32
}

fn main() = {
    val c = Color(r: 255, a: 255)
    val half = c.r / 2 // the literal is an f32
    val third: f32 = 1 / 3
    val shade = if half > 100.0 then 1 else 0.5 // an f64
    assert(half == 127.5 && third > 0.33 && third < 0.34 && shade == 1.0)
}
```

The same applies, on either side of an operator, to any expression that
takes its type the way a literal does: a literal in parentheses, or an
`if`, a `match` or a block made of literals. `(if c then 1.0 else -1.0) * x`
has the type of `x`, and so does `x * (if c then 1.0 else -1.0)`.

A variable initialized with such a literal stays untyped until its first
use. It then takes the type the literal would take at that use: next to
another operand, as an argument, as a field, in a `return`, as a place
passed by reference, or with a value assigned to the variable. So giving a
number a name does not change its type. If the first use implies no type,
the variable is an `i64` or an `f64`. That is the case for a method called
on it, a shift amount, a use in a lambda, and an integer that widens to
the other operand's type. A later use that requires another type is then
an error, and the message points to where the first use was:

```wip,run
fn half(x: f32): f32 = x / 2

fn main() = {
    val width: f32 = 4.0
    var sum = 0.0
    for x in [width, 1.0] {
        sum += x // an f32: what is added to it says so
    }
    val side = if sum > 0.0 then 1.0 else -1.0
    val reach = side * width // an f32 too
    val size = 3.0
    assert(half(size) == 1.5 && reach == 4.0 && sum == 5.0)
}
```

An integer constant behaves like the literal it stands for. Where an
integer of another type is expected, or the other operand of an operator
is one, the constant takes that type if its value fits, and is an error
if it does not. Here, a constant is a top-level `val`, or an expression of
constants and literals using the arithmetic, bitwise and shift operators.
A value computed by `@comptime` code does not count, and neither does an
`as` expression, which already states its type.

A constant's value cannot change, so the conversion cannot lose anything,
and an `as` would tell the reader nothing they need. When the program
computes a value, `as` still marks where the value changes type. A
constant where no type is expected keeps its own type. Unlike a literal,
an integer constant does not become a float where a float is expected:
you convert it with `as`.

```wip,run
val GRAPHICS: i32 = 1
val TRANSFER: i32 = 4

fn main() = {
    val usage: u32 = GRAPHICS | TRANSFER
    val queues: u32 = 5
    assert(usage == 5 && queues & GRAPHICS != 0)
    val plain = GRAPHICS // an i32
    assert(plain as i64 == 1)
}
```

An integer that the program computes converts to a wider integer type
with no `as`, if that type holds all of its values. An unsigned type
widens to a wider unsigned or signed type, and a signed type widens to a
wider signed type. Widening happens in three situations:

- Where a type is expected (an argument, a field, an element, an
  assignment, a `return`), the integer widens to that type.
- Next to a wider operand of an operator, the integer widens, and the
  operation is done in the wider type.
- The branches of an `if`, the arms of a `match` and the elements of an
  array take the type that holds them all.

Nothing widens in these cases:

- from a signed type to an unsigned one;
- between two types of the same width (`i64` and `u64`);
- from an integer to a float;
- to a `usize` or an `isize` from a type of more than 32 bits, the width
  an address may have.

Each of these needs `as`, which marks a conversion that may lose
information.

```wip,run
fn area(width: i64, height: i64): i64 = width * height

fn main() = {
    val side: u8 = 200
    val count: u32 = 70000
    assert(area(side, 3) == 600)
    val total: i64 = count
    assert(total + side == 70200 && side < total)
    val sizes = [side, 1000 as u16] // a [u16; 2]
    assert(sizes[0] == 200)
}
```

An operation is done in the type of its operands, whatever type is
expected of its result. If `count` is a `u8`, `val total: i64 = count * 2`
multiplies as `u8` values and then widens the product. The compiler warns
when it widens an operator's result this way (E0366). The fix widens an
operand instead, so that the operation is done in the wider type. If you
do mean the narrow operation, cast the result to say so.

```wip,run
val count: u8 = 200
val total: i64 = (count as i64) * 2
assert(total == 400)
```

```wip,error=E0301
val n: i64 = -1
val size: u64 = n
```

Arithmetic whose result does not fit in its type panics. If you want
wrapping arithmetic, as for a hash or a random number, write `+%`, `-%`
and `*%`:

```wip,run
var state: u64 = 14695981039346656037
state = state *% 1099511628211
assert(state != 0)
```

The compiler computes a constant at compile time, where it is written,
and gets the value the program would compute. So the compiler rejects a
constant whose arithmetic overflows (E0310), just as it rejects one that
divides by zero:

```wip,error=E0310
val LAST: u8 = 250
val NEXT: u8 = LAST + 10

fn main() = {}
```

If a program needs to check whether a result fits, every integer type
has two families of methods:

- `checkedAdd`, `checkedSub`, `checkedMul`, `checkedDiv`, `checkedRem`,
  `checkedNeg` and `checkedShl` return nothing (`.None`) where the
  operator would panic, including on a division by zero.
- `saturatingAdd`, `saturatingSub` and `saturatingMul` return the
  smallest or the largest value of the type instead.

```wip,run
val count: u8 = 200
assert(count.checkedAdd(100) == .None && count.checkedAdd(50) == 250)
assert(count.saturatingAdd(100) == 255 && (3 as u8).saturatingSub(5) == 0)
assert((7 as i64).checkedDiv(0) == .None)
```

`as` converts between number types. Converting an integer to another
integer type keeps the same number. If the target type cannot hold it,
because the type is too narrow or has the other sign, the program panics
and reports the value, as it does for arithmetic that does not fit. The
compiler rejects a constant that does not fit where it is written
(E0310). A conversion to a float rounds to the nearest value the type
holds. A float converted to an integer drops its fraction and stops at the
type's smallest or largest value, and `NaN` converts to 0:

```wip,run
val n = 200
assert(n as u8 == 200)
assert(65 as u8 as char == 'A')
assert(3.7 as i64 == 3)
assert(1e20 as i64 == 9223372036854775807)
```

```wip,error=E0310
val small = 300 as u8
```

A cast to the type a value already has converts nothing. The compiler
warns about it (E0490), and the fix removes the cast. The warning applies
only where the value states its type itself: a variable, a field, a call,
or an operator applied to one of these. It does not apply where the cast
decides the type. A cast literal or constant takes its type from the cast,
and without the cast it would take another type from its surroundings.

The warning also does not apply where the type may differ on another
target:

- a value of C's `long`, which is an `i64` on a Mac and an `i32` on
  Windows;
- a value of an alias of `long`, or of an alias that each target declares
  for itself;
- the result of a function that each target declares for itself.

The compiler warns about a value only if it can follow the value's type
back to where the type was written. So the cast stays on a call whose
return type names a type parameter (such as an element taken from a
`Vec`), on a block, and on a branch.

`as%` converts an integer, or a character, to another integer type by
keeping its low bits and reading them in that type. The result is the
value modulo 2 to the power of the type's width. Use it when you mean to
truncate, as when you take a byte out of a word or read the same bits with
the other sign. Like `+%` for arithmetic, it makes that intent visible
where it is written. If nothing can be truncated, because the target type
holds every value or the value is a constant that fits, the compiler warns
(E0371), and the fix writes `as`. A float has no bits to truncate, so the
compiler rejects `as%` on a float.

```wip,run
val n = 300
assert(n as% u8 == 44)
val word: u32 = 0xABCD
assert((word >> 8) as% u8 == 0xAB)
assert(-1 as% u64 == 18446744073709551615)
val all: u64 = 0xFFFF_FFFF_FFFF_FFFF
assert(all as% i64 == -1)
```

`x.toBits()` returns a float's bits as an unsigned integer of the same
width, and `f64::fromBits(bits)` converts them back; `f32` has the same
pair. The float methods, such as `sqrt`, `floor`, `round`, `abs` and
`min`, produce the same bits on every machine, and the same bits in a
`@comptime` constant as at run time:

```wip,run
assert((1.0).toBits() == 0x3FF0000000000000)
assert(f64::fromBits(0x4000000000000000) == 2.0)
assert((-2.5).round() == -3.0 && (2.0).sqrt() == 1.4142135623730951)
```

`x.mulAdd(a, b)` computes `x * a + b` with a single rounding, where the
two separate operations would round twice. It is the processor's fused
multiply-add. Because the results differ, the compiler never replaces one
form with the other:

```wip,run
assert((0.1).mulAdd(10.0, -1.0) == 5.551115123125783e-17)
assert(0.1 * 10.0 - 1.0 == 0.0)
```

Every integer type has methods that count, rotate and reorder its bits.
Each one compiles to a single processor instruction:

| Method | Returns |
|---|---|
| `x.countOnes()` | how many of its bits are one |
| `x.leadingZeros()`, `x.trailingZeros()` | how many zero bits come before its highest one bit, and after its lowest; `BITS`, for 0 |
| `x.rotateLeft(n)`, `x.rotateRight(n)` | its bits rotated by `n`, with the bits that leave one end coming in at the other |
| `x.swapBytes()`, `x.reverseBits()` | its bytes, and its bits, in reverse order |

Each method returns a value of the number's own type, even a count, so
that you can use a count directly as a shift amount. A rotation takes its
amount modulo the width, as a shift does. The bits of a signed number are
its two's complement representation:

```wip,run
val set: u64 = 0b1011_0000
assert(
    set.countOnes() == 3 &&
        set.trailingZeros() == 4 &&
        set.leadingZeros() == 56,
)
assert((0x12345678 as u32).swapBytes() == 0x78563412)
assert((0x81 as u8).rotateLeft(1) == 3 && (-1 as i8).countOnes() == 8)
val size: u64 = 1000
assert(1 << (u64::BITS - (size - 1).leadingZeros()) == 1024)
```

## `bool` and `char`

A `bool` is `true` or `false`, and is the type of the condition that `if`
and `while` take. A `char` is one Unicode scalar value, written in single
quotes. It is 32 bits wide:

```wip,run
val letter = 'A'
val emoji = '🙂'
assert(letter.isAsciiLetter())
assert(letter as u32 == 65)
assert(emoji as u32 == 128578)
```

The bytes of text are `u8` values. `b'x'` is the byte of an ASCII
character, and accepts the same escapes as a character literal. Its type
is `u8`. A character outside ASCII takes more than one byte, so you cannot
write it this way. If you convert a character literal to a byte, as in
`'/' as u8`, the compiler warns, and the fix writes `b'/'`, which states the
same in one token and cannot fail:

```wip,run
val path = "usr/bin"
assert(path[3] == b'/')
assert(path[0] - b'a' + b'A' == b'U')
```

## Text

Wip has two text types. `str` is a *view* (a value that borrows) of bytes
that belong to something else: a literal, or part of a `String`. A `str`
knows its length and is not zero-terminated. Copying a `str` copies the
view, not the bytes.

`String` owns its bytes and can grow. A literal with an expression written
between `\(` and `)` (interpolation) builds a `String`:

```wip,run
val name = "world"
var greeting = String::of("hello, ")
greeting.push(name)
assert(greeting == "hello, world")
assert(greeting.len() == 12)

val built = "\(greeting.len()) bytes"
assert(built == "12 bytes")
```

Text is copied into a new `String` where a `String` is expected. This
applies to a literal, just as a number literal takes its expected type,
and to any other `str`, such as a parameter, a piece of a line, or a
call's return value. A `String` is expected in these positions:

- a field;
- an argument;
- a function's return value;
- an element pushed onto a collection;
- a variable declared or assigned as a `String`.

Where nothing expects a `String`, text is a `str`, which costs nothing. So
`String::of(text)` where a `String` is expected repeats what the type
already states. The compiler warns about it (E0483), and the fix writes
the text alone. The compiler also warns about a literal's `toString()` in
that position, or where an `Option<String>` is expected (E0491); that fix
writes the literal alone. Where nothing else states the type, as in
`val name = String::of(line)`, the call is what makes the value a
`String`, so it stays.

```wip,run
struct Dialog {
    title: String
}

fn main() = {
    val dialog = Dialog(" Cannot edit ")
    var names: Vec<String> = Vec()
    names.push("first")
    for word in "second third".split(" ") do
        names.push(word)

    assert(dialog.title == " Cannot edit " && names[0] == "first")
    assert(names[2] == "third")
}
```

The copy owns its bytes, so it can outlive the text it was made from. If
the text is an entire `String` that the function no longer needs, the
`String` itself is moved instead, and the compiler warns about a copy
there.

You write text that spans several lines as a **text block**: the lines
between two `"""` delimiters. The opening `"""` ends its line, and the
closing `"""` begins its own. The compiler removes the closing
delimiter's indentation from every line, so you can indent the text along
with the code around it. Quotes need no escape, and `\(…)` interpolates as
in a string. The text does not include the line break after the opening
delimiter or the one before the closing delimiter. Nor does it include
space at the end of a line, unless an escape such as `\t` writes it:

```wip,run
val name = "pacman"
val json = """
    {
      "name": "\(name)"
    }
    """
assert(json == "{\n  \"name\": \"pacman\"\n}")
```

A `str` compares, hashes and prints as its bytes, and you can compare a
`String` with a `str` directly, as above. [Page 10](10-library.md)
describes what else they can do. `cstring`, the text type C uses, is on
[page 11](11-c.md).

## Arrays and slices

An array holds a fixed number of values, and its length is part of its
type: `[i64; 3]`. A slice, `&[T]`, is a view of a run of elements, with
its length stored beside the pointer. An array converts to a slice where a
slice is expected.

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn main() = {
    val numbers = [3, 1, 4]
    assert(numbers.len() == 3)
    assert(numbers[0] == 3)
    assert(total(numbers) == 8)
    // Part of an array is a slice too.
    assert(total(numbers[1..]) == 5)
}
```

An index can be an integer of any type, and so can the bounds of a range.
The program checks the index's value against the length, so a `u8` read
from one table can index the next table as it is. An index too large for
an `i64` is past every length, and is reported as such, with its value:

```wip,run
val SYMBOLS: [u16; 4] = [257, 258, 259, 260]
val EXTRA: [u8; 3] = [0, 1, 2]

fn main() = {
    val code: u8 = 2
    assert(SYMBOLS[code] == 259 && EXTRA[SYMBOLS[0] - 257] == 0)
    val table = SYMBOLS
    val count: u32 = 2
    assert(table[1..1 + count].len() == 2)
}
```

An index outside the length panics, which is the right outcome when the
index is a mistake. When going past the end is expected, as for a reader
at the end of its input, use `get(i)` instead. It returns the element by
reference, or nothing if there is none. A negative position also returns
nothing; it never counts from the end:

```wip,run
fn main() = {
    val numbers = [10, 20, 30]
    assert(numbers.get(1) == .Some(&20))
    assert(numbers.get(3).isNone() && numbers.get(-1).isNone())
    val line = [b' ', b'\t', b'x']
    var at = 0
    while line.get(at) is .Some(b' ' | b'\t') do
        at += 1

    assert(at == 2)
}
```

In a function that returns an `Option`, `x[i]?` means `x.get(i)?`. It
produces the element if there is one; if there is none, the function
returns nothing. This works with any container that has a `get`, such as
a map by its key or an arena by its handle ([page 9](09-errors.md)). If
the element is itself an `Option`, a second `?` unwraps it too:

```wip,run
fn third(numbers: &[i64]): Option<i64> = numbers[2]? + 1

fn shorter(
    names: &Vec<Option<String>>,
    at: i64,
): Option<i64> = names[at]??.len()

fn main() = {
    val three = [10, 20, 30]
    val one = [10]
    assert(third(three) == .Some(31) && third(one).isNone())
    val names = Vec::of([Option::Some("Ada".toString()), Option::None])
    assert(shorter(names, 0) == .Some(3))
    assert(shorter(names, 1).isNone() && shorter(names, 2).isNone())
}
```

A slice is a reference. You pass it to a call by reference, and you can
store it in a local variable, as you can a view, as long as what it views
does not change ([page 7](07-references.md#a-reference-kept-as-a-view)).

Some containers store their elements contiguously: a `Vec`, a `String`
(as its bytes), and anything that implements `Items`. Where a call expects
a slice, such a container passes its elements as one: `total(values)`
means `total(values.items())`. A `&var` slice parameter receives the
elements to write. A generic `&[T]` parameter infers its `T` from the
container too:

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn count<T>(values: &[T]): i64 = values.len()

fn main() = {
    val numbers: Vec<i64> = [3, 1, 4]
    assert(total(numbers) == 8)
    assert(count(String::of("abc")) == 3)
}
```

Arrays and slices can be compared if their elements can. Two are equal
if they have the same length and equal elements, and they are ordered
lexicographically, as a dictionary orders words. An array, a slice, a
buffer and a `Vec` with the same element type compare with each other, in
either order, element by element. A range of elements can be an operand
as it is, and nothing is built for the comparison. A `Vec<String>`
compares with a list of text, each `String` with the text in the same
position. Arrays and slices can also be hashed if their elements can, so
you can sort a `Vec` of arrays and store arrays in a `Set`.

```wip,run
val a = [1, 2, 3]
val b = [1, 2, 4]
assert(a != b && a < b)
var pairs: Vec<[i64; 2]> = [[2, 1], [1, 5]]
pairs.sort()
assert(pairs[0] == [1, 5])
val list: Vec<i64> = [1, 2, 3, 4]
assert(list == [1, 2, 3, 4] && list.items()[1..3] == [2, 3])
val names: Vec<String> = ["ann", "bob"]
assert(names == ["ann", "bob"])
```

`[value; count]` creates an array of one value repeated. The value is
copied into each element, so it is *plain data* (a value that owns no
memory). To create an array whose elements differ, or own memory, pass a
function of the index to `madeBy((i) => …)`. It calls the function for
each index in order, and the array's length and element type come from
the expected type:

```wip,run
val squares: [i64; 4] = madeBy((i) => i * i)
assert(squares == [0, 1, 4, 9])
var lists: [Vec<String>; 3] = madeBy((_) => Vec())
lists[1].push("one")
assert(lists[0].isEmpty() && lists[1].len() == 1)
```

A value can be at most 4 GiB, because its size is 32 bits. The compiler
rejects an array larger than that, or a struct whose fields add up to
more, wherever a value of that type appears (E0372). If an instance of a
generic function creates such a value, the error reports where the
instance was created. Store anything larger on the heap, as a `Vec`
stores its elements. A length is an `i64`, like an index, so the compiler
rejects a length larger than 9223372036854775807 where it is written
(E0310), however small its elements are.

```wip,error=E0372
fn main() = {
    val big: [u8; 5000000000] = [0; 5000000000]
}
```

If the number of values is known only at run time, write
`own [value; count]`. Its type is `own<[T]>`, a buffer on the heap:

```wip,run
val count = 4
val zeros = own [0; count]
assert(zeros.len() == 4)
assert(zeros[3] == 0)
```

If a list's length is decided while it is built, write statements among
its elements that `yield`. `yield` adds a value to the list being built.
`if` and `for` are ordinary statements, and they add whatever they yield.
You write a branch that only yields after `then`, just as you write a
branch that only returns. An array's length is part of its type and must
be known where the array is written, which is not possible for such a
list. So a list that yields is a `Vec<T>`, the growable list described
below:

```wip,run
fn main() = {
    val loud = true
    val names = [
        "title",
        if loud then yield "shouted",
        for i in 0..2 do
            yield if i == 0 then "first" else "second",
    ]
    assert(names.len() == 4)
    assert(names[1] == "shouted")
    assert(names[3] == "second")

    var evens = [
        for i in 0..10 do
            if i % 2 == 0 then
                yield i
    ]
    evens.push(10)
    assert(evens.len() == 6)
}
```

The elements are moved into the list. If you write `own [ … ]`, or
`own for` for the list of what one loop yields, the result is an
`own<[T]>` instead: a buffer that does not grow:

```wip,run
val evens = own for i in 0..10 do
    if i % 2 == 0 then
        yield i
assert(evens.len() == 5)
```

The compiler rejects a value next to a `yield`, such as the other branch
of an `if` or another arm of a `match` (E0477). The `if` is a statement,
so the value would be discarded. To yield either value, write
`yield if c then a else b`.

```wip,error=E0477
fn main() = {
    val signs = [for i in -2..2 { if i < 0 then yield -1 else 1 }]
}
```

`Vec<T>` is the growable list, and the usual choice;
[page 10](10-library.md) describes it. A list literal takes its expected
type, as text does:

- Where a `Vec<T>` is expected (a field, an argument, a function's return
  value, a variable declared as a `Vec`, the branches of an `if`), the
  list is a vector, and its values are moved in.
- Where an `own<[T]>` is expected, the list is built on the heap.

The compiler checks each element against the element type, so text in a
`Vec<String>` becomes a `String`. `[]` is an empty vector, and a repeated
value (`[value; count]`) and a list that yields are vectors too.

Where another collection is expected, one that implements the prelude's
`Collect<T>`, the list becomes that collection. Such collections include
`Set`, `Map` (from pairs), `Deque`, `PriorityQueue` (from pairs), `String`
(from characters), and types of your own. The collection is built by its
`collect` from the elements in the order they are written, so a `Set`
keeps the first of several equal elements, and a `Map` keeps the later
value for a key ([page 10](10-library.md#stdcollections)).

Where nothing expects a particular type, a list is an array, on the
stack. `Vec::of([1, 2, 3])` turns it into a vector, because `of` expects a
buffer. Where a `Vec` is expected, that call repeats what the list already
is, so the compiler warns (E0484), and the fix writes the list alone.
`v.intoBuffer()` returns a vector's values as an `own<[T]>`, without
moving any of them.

```wip,run
struct Call {
    args: Vec<i64>
    names: Vec<String>
}

fn sum(values: Vec<i64>): i64 = {
    var total = 0
    for value in values do
        total += value

    return total
}

fn main() = {
    val call = Call(args: [1, 2], names: ["a", "b"])
    assert(call.args == [1, 2] && call.names[1] == "b")
    assert(sum([1, 2, 3]) == 6)
    var grown: Vec<i64> = []
    grown.append([4, 5])
    val rows = [10, 20]
    val built: Vec<i64> = [
        1,
        for row in rows do
            yield row,
    ]
    assert(grown == [4, 5] && built == [1, 10, 20])
    val counted = Vec::of([1, 2, 3])
    assert(counted.len() == 3)
}
```

```wip,run
import std::collections::{Map, Set}

struct Person {
    name: String
    age: i64
}

fn main() = {
    val primes: Set<i64> = [2, 3, 5, 3]
    assert(primes.len() == 3 && primes.contains(5))
    val people = [Person(name: "ann", age: 30), Person(name: "bo", age: 12)]
    val adults: Map<String, i64> = [
        for p in people do
            if p.age >= 18 then
                yield (p.name.clone(), p.age)
    ]
    assert(adults.len() == 1 && adults.at("ann") == 30)
    val word: String = [
        for c in "a-b".chars() do
            if c != '-' then
                yield c
    ]
    assert(word == "ab")
}
```

A list cannot become a type that does not implement `Collect`:

```wip,error=E0301
import std::collections::{Arena}

fn main() = {
    val values: Arena<i64> = [1, 2]
}
```

## Tuples

A tuple groups two to four values of any types, written `(a, b)`. You
read its elements by their number, and a tuple pattern takes it apart:

```wip,run
val pair = (2, "two")
assert(pair.0 == 2)
assert(pair.1 == "two")

val (number, name) = pair
assert(number == 2 && name == "two")
```

A tuple is a struct that the prelude declares (`Tuple2<A, B>` and its
siblings), so everything true of a struct is true of a tuple, with one
exception: a pattern takes a tuple apart by position, and a struct by its
fields' names ([page 5](05-patterns.md)).

## Structs

A struct is a type made of named fields. You create a struct value the
way you create an enum variant: write the struct's name, and pass the
fields as arguments, following the rules for a call. If the struct has two
or more fields, you name each one. If a variable has the same name as the
field, you write the name once, followed by its colon:
`File(fileNo:, name: n)` means `fileNo: fileNo`
([page 3](03-functions.md#arguments)). A single field can be passed by
position or by name. A field is private to its module unless it is marked
`pub`. A field can have a default value, which a struct literal that
leaves the field out uses:

```wip,run
struct Ball {
    pub color: i64
    pub var age: i64 = 0
}

fn main() = {
    val fresh = Ball(color: 3)
    assert(fresh.age == 0)

    var older = Ball(color: 3, age: 7)
    older.age += 1
    assert(older.age == 8)

    // `..` takes the rest of the fields from another value.
    val same = Ball(age: 1, ..older)
    assert(same.color == 3 && same.age == 1)
}
```

A field can have a keyword as its name, such as `type`, `when` or `in`,
to match the name a file format or a C header uses. This works because
nothing else can appear where a field's name stands: in its declaration,
after `.`, and before the `:` of a value in a literal or a pattern. A
keyword cannot name anything else, so a pattern binds such a field under a
name of its own:

```wip,run
enum Kind {
    Key
    Mouse
}

struct Event {
    type: Kind
    when: i64
}

fn main() = {
    val event = Event(type: .Mouse, when: 120)
    assert(event.type is .Mouse && event.when == 120)
    val (when: at, ..) = event
    assert(at == 120)
}
```

You change a field through a `var` binding or a `&var` reference, as with
`age` above. The module that declares the type can read and write every
field. `var` on a field declares who else can write it: `pub var` lets any
module write the field, while `pub` alone lets other modules only read it
([page 2](02-modules.md#what-pub-means)). The compiler rejects `var` on a
private field (E0124), since nothing outside the module can reach it.

A default is evaluated where the literal is, each time the literal leaves
the field out. So a default can be code, such as an empty list or a piece
of text, as well as a constant:

```wip,run
struct Queue {
    name: String = "jobs"
    waiting: Vec<i64> = Vec()
}

fn main() = {
    var first = Queue()
    first.waiting.push(1)
    val second = Queue()
    assert(first.waiting.len() == 1 && second.waiting.len() == 0)
}
```

`..base` takes each field that the literal does not name from `base`, as
if the field were written out as `field: base.field`, before any default
applies. Plain data is copied, and a field that owns memory is moved out
of `base`; the fields the literal names stay in `base`. `base` can also be
a value that is not a *place* (a variable, field or element), such as a
call, `..defaults()`, or a copy, `..m.clone()`. The literal holds that
value while it takes the fields it needs, and drops it afterward:

```wip,run
struct Job {
    done: bool
    name: String
    steps: Vec<i64>
}

fn main() = {
    var job = Job(done: false, name: "parse", steps: [1, 2])
    job.done = true
    // `name` and `steps` are moved out of `job`; `done` was named.
    val retried = Job(done: false, ..job)
    assert(!retried.done && retried.name == "parse" && retried.steps.len() == 2)
    assert(job.done)

    val kept = Job(done: true, name: "link", steps: Vec())
    val again = Job(done: false, ..Job(steps: [3], ..kept))
    assert(again.steps.len() == 1 && again.name == "link")
}
```

You cannot move a field that owns memory out from behind a reference,
just as you cannot write `name: base.name` there. Build the literal from a
copy, `..base.clone()`, or from a value the function owns instead. Also,
building a value writes every field, so `..` takes only the fields that
the literal's module can write.

```wip,error=E0405
struct Job {
    done: bool
    name: String
}

fn retried(job: &Job): Job = Job(done: false, ..job)

fn main() = {}
```

A struct with no fields is declared as its name alone, as a variant with
no fields is. The declaration ends at the end of its line, and you create
its value as for any struct: `Csv()`. You use such a type to implement an
interface for its own sake, as with a format, a strategy or a marker:

```wip,run
interface Format {
    fn extension(): str
}

pub struct Csv
pub struct Markdown

extend Csv: Format {
    fn extension(): str = "csv"
}

extend Markdown: Format {
    fn extension(): str = "md"
}

fn main() = {
    assert(Csv().extension() == "csv" && Markdown().extension() == "md")
}
```

A `view struct` and an `extern struct` keep their braces even when they
have no fields: a struct with no fields borrows nothing, and C has no
struct without members.

A struct is laid out as C lays it out. Its fields come in the order
written, each at a multiple of its own alignment. The struct is as aligned
as its most aligned field, and its size is a multiple of that alignment.

Two annotations request a different layout, for something that reads the
bytes directly, such as a GPU, a file or a protocol. They change nothing
that a program computes from the fields.

- `@align(n)` on a field places the field at a multiple of `n`. On a
  struct, it gives the struct alignment `n`. `n` is a power of two up to
  4096. Wherever the value lives (a local, a field, an element of a `Vec`,
  an `own`), it lies at a multiple of `n`.
- `@packed` places each field directly after the previous one, with no
  padding, and gives the struct alignment 1:

```wip,run
import std::c

// What a shader reads: a matrix, a direction and an intensity, and a colour
// at 80, where its rules put a three-float vector at a multiple of 16.
struct Uniforms {
    model: [f32; 16]
    @align(16) lightDir: [f32; 3]
    intensity: f32
    @align(16) color: [f32; 4]
}

@packed
struct ChunkHeader {
    kind: u8
    length: u32
}

fn main() = {
    assert(c::offsetOf<Uniforms>("color") == 80 && c::sizeOf<Uniforms>() == 96)

    var header = ChunkHeader(kind: 1, length: 5)
    header.length += 1
    assert(c::sizeOf<ChunkHeader>() == 5 && header.length == 6)
}
```

A field of a packed struct can lie at any address, but a reference is
always aligned. So you cannot pass such a field as a mutable reference:
the compiler rejects `&var header.length`. Instead, copy the field out,
change it, and write it back. A shared `&header.length` passes a reference
to a copy. A packed struct holds only plain data (numbers, `bool`, `char`,
pointers, and structs of these), since a value that owns or borrows memory
is reached by reference. You cannot write both `@packed` and `@align` on
one struct.

```wip,error=E0453
@packed
struct ChunkHeader {
    kind: u8
    length: u32
}

fn grow(length: &var u32) = {
    length += 1
}

fn main() = {
    var header = ChunkHeader(kind: 1, length: 5)
    grow(header.length)
}
```

## Enums

An enum is a type whose value is one of several variants, each of which
can carry values. Where the type is known, you write a variant with a
leading dot, the same way you call a type's function that creates a value
([page 3](03-functions.md#methods)). Where no type is known, `.Some` and
`.None` are the variants of the prelude's `Option`:

```wip,run
enum Shape {
    Point
    Circle(radius: f64)
    Rect(width: f64, height: f64)
}

fn area(shape: &Shape): f64 = match shape {
    .Point => 0.0
    .Circle(radius) => 3.14159 * radius * radius
    .Rect(width, height) => width * height
}

fn main() = {
    assert(area(Shape::Rect(width: 2.0, height: 3.0)) == 6.0)
    assert(area(.Point) == 0.0)

    val shape: Shape = .Circle(radius: 1.0)
    assert(shape is .Circle(..))
}
```

Where an `Option` or a `Result` is expected, a value of the type it holds
becomes its `.Some` or its `.Ok`. A variant that the `Option` or the
`Result` does not have is looked up in the held type:
`return .Array(items)` where a `Result<Json, E>` is expected is the `.Ok`
of a `Json`. You write `.None` and `.Err(...)` explicitly. They always
mean the wrapper's variants, even if the held type has a `None` or an
`Err` of its own, and the compiler warns about that case
([page 9](09-errors.md#a-value-where-one-is-expected)).

A variant with one field, named by its path and not called, is a function
from its field to its enum, just as a type's function named by its path
is a value ([page 3](03-functions.md#functions-as-values)). For example,
`HttpError::Io` is `(error: IoError) => HttpError`, with its parameter
named after the field. You can use it wherever a function or a closure is
expected. A generic enum's type arguments come from the expected type:
`Option::Some` passed to a map over numbers is `Option<i64>::Some`. A
variant without fields is a value, and a variant with several fields is
built by naming each one, so neither is a function:

```wip,run
enum Failure {
    Io(code: i64)
    Parse(at: i64, line: i64)
}

fn main() = {
    val read: Result<i64, i64> = .Err(5)
    assert(read.mapErr(Failure::Io) is .Err(.Io(5)))
    assert([1, 2].copies().map(Option::Some).toVec() == [.Some(1), .Some(2)])
    val make: (code: i64) => Failure = Failure::Io
    assert(make(3) is .Io(3))
}
```

```wip,error=E0302
enum Failure {
    Parse(at: i64, line: i64)
}

fn main() = {
    val parsed = [1].copies().map(Failure::Parse).toVec()
}
```

If the expected function type declares the enum it returns, you can write
the variant with a dot, as where the enum itself is expected: `.Settings`
where an `own<(action: SettingsAction) => TimerAction>` is expected is
`TimerAction::Settings`. Where an `Option` of such a function is
expected, as for a parameter you may leave out, the dot looks first in
`Option`'s own variants and then in the function's return type. If the function's return type is still being
inferred, as `mapErr`'s is from the function passed to it, the dot has no
enum to refer to, and you write the variant by its path. The compiler
warns about a lambda that only wraps its parameter in such a variant, such
as `(action) => .Settings(action:)`, and the fix replaces the lambda with
the variant (E0478):

```wip,run
enum Inner {
    Add(by: i64)
}

enum Outer {
    Other
    Wrapped(action: Inner)
}

fn wraps(actions: own<(action: Inner) => Outer>): Outer = actions(.Add(by: 1))

fn maybeWraps(
    actions: Option<own<(action: Inner) => Outer>> = .None,
): Outer = match actions {
    .Some(wrap) => wrap(.Add(by: 2))
    .None => .Other
}

fn main() = {
    assert(wraps(.Wrapped) is .Wrapped(.Add(1)))
    assert(maybeWraps(actions: .Wrapped) is .Wrapped(.Add(2)))
    assert(maybeWraps() is .Other)
    val some: (x: i64) => Option<i64> = .Some
    assert(some(3) == 3)
}
```

```wip,error=E0315
enum Failure {
    Io(code: i64)
}

fn main() = {
    val read: Result<i64, i64> = .Err(5)
    val failed = read.mapErr(.Io)
}
```

A variant's field can have a default, which the variant takes when it is
built without that field, as a struct's field and a function's parameter
do. `()` takes every default:

```wip,run
enum Shape {
    Circle(radius: i64 = 1)
    Rect(width: i64 = 80, height: i64)
}

fn width(shape: &Shape): i64 = match shape {
    .Circle(radius) => radius * 2
    .Rect(width, ..) => width
}

fn main() = {
    assert(width(.Circle()) == 2)
    assert(width(.Rect(height: 3)) == 80)
    assert(width(.Rect(width: 5, height: 3)) == 5)
}
```

You can build a variant from another value the same way,
`.Rect(width: 5, ..shape)`, when `shape` is known to be that variant: in
the arm of a `match` on it whose pattern is the variant, or in the block
of an `is` test on it. Plain data is copied. If a field that owns memory
is taken, the whole of `shape` is moved, as a `move fn`'s `self` is
here:

```wip,run
enum Thing {
    Lamp(name: String, turn: i64)
    Door(name: String, turn: i64, open: bool)
    Rock
}

extend Thing {
    move fn turned(degrees: i64): Thing = match self {
        .Lamp(turn, ..) => .Lamp(turn: (turn + degrees) % 360, ..self)
        .Door(turn, ..) => .Door(turn: (turn + degrees) % 360, ..self)
        _ => self
    }
}

fn main() = {
    val door = Thing::Door(name: "gate", turn: 300, open: false)
    assert(door.turned(90) is .Door(name: "gate", turn: 30, open: false))
}
```

Elsewhere, the variant is not known, and the compiler rejects `..`
(E0130):

```wip,error=E0130
enum Thing {
    Lamp(name: String, turn: i64)
    Rock
}

fn turned(thing: Thing): Thing = .Lamp(turn: 90, ..thing)

fn main() = {}
```

An enum whose variants carry no values is numbered in the order the
variants are written. It can be compared and hashed by its variant without
a `@derive`, since the variant is all there is to compare. It also has the
methods `count()`, `fromIndex(n)` and `all()`, which returns every variant
as an array:

```wip,run
enum Colour {
    Red
    Green
    Blue
}

fn main() = {
    assert(Colour::count() == 3)
    assert(Colour::fromIndex(1) == .Green)
    assert(Colour::fromIndex(9).isNone())
    assert(Colour::all() == [Colour::Red, Colour::Green, Colour::Blue])
}
```

Such an enum also converts to and from text. `name()` returns the name the
variant is written with, as a `str` stored in the program, so it allocates
nothing. `fromName(text)` returns the variant whose name is exactly
`text`, or nothing. For a spelling of your own, build it from the name: a
lowercase label is `name().toLowercase()`. A derived `Text` still writes
the literal form, `.Green`:

```wip,run
enum Colour {
    Red
    Green
    Blue
}

fn main() = {
    assert(Colour::Green.name() == "Green")
    assert(Colour::fromName("Blue") == .Blue)
    assert(Colour::fromName("blue").isNone())
    val names = Colour::all().map((colour) => colour.name())
    assert(names == ["Red", "Green", "Blue"])
}
```

If a program declares a method with one of these names, its own method
is used. An enum whose variants carry values has none of these methods,
since a number or a name identifies only the variant, not the values it
holds.

An enum is stored as its tag plus room for its largest variant. If a
single variant carries a value and the others carry none, as with
`Option`, the enum needs no tag: it stores the other variants in values
that the carried type cannot have. These spare values are:

- the null of a reference, an `own` or a function;
- a `bool`'s byte values above 1;
- a `char`'s numbers past the last scalar value;
- the tags an enum does not use;
- for a struct or a tuple, those of the field that has the most of them.

So an `Option<&T>` is one pointer, with `.None` as its null, and an
`Option<bool>` is one byte. A value whose type is dropped through
`Destroy`, or that holds such a value (a `String`, a `Vec`), keeps its tag
beside it. This is because a program that checks its moves
([page 12](12-tools.md)) overwrites such a value where it was moved
from:

```wip,run
import std::c

struct Reading {
    at: i64
    taken: bool
}

fn main() = {
    assert(c::sizeOf<Option<&i64>>() == c::sizeOf<&i64>())
    assert(c::sizeOf<Option<bool>>() == 1 && c::sizeOf<Option<char>>() == 4)
    assert(c::sizeOf<Option<Reading>>() == c::sizeOf<Reading>())
    assert(c::sizeOf<Option<String>>() > c::sizeOf<String>())
}
```

[Page 5](05-patterns.md) shows how to take an enum apart.

## Aliases

`type` gives a name to a type, and an alias can take type parameters of
its own. An alias is the type it names, not a new type:

```wip,run
type Id = i64
type Pair<T> = (T, T)

fn main() = {
    val id: Id = 7
    assert(id == 7)
    val both: Pair<i64> = (1, 2)
    assert(both.0 + both.1 == 3)
}
```

## Generic types

A struct, an enum or a function can take type parameters, written after
its name. You can constrain a parameter by the interfaces its type must
implement, and by `copy` to require a type that is plain data:

```wip,run
struct Box<T> {
    value: T
}

fn largest<T: Ord>(values: &[T]): &T = {
    var best = 0
    var i = 1
    while i < values.len() {
        if values[i] > values[best] then
            best = i

        i += 1
    }
    lend values[best]
}

fn main() = {
    val boxed = Box("in here")
    assert(boxed.value == "in here")
    val numbers = [3, 9, 4]
    assert(largest(numbers) == 9)
}
```

The compiler checks a generic function once, and compiles it once for
each set of type arguments it is called with. [Page 8](08-interfaces.md)
covers interfaces and constraints.

The last type parameters of a struct or an enum can have defaults, which
a use that leaves them out receives. An interface's can too
([page 8](08-interfaces.md)). A default can name the parameters before
it. If nothing determines a parameter, it is inferred to be its default:

```wip,run
struct Tag<T> {
    number: i64
}

struct Pool<T, K = T> {
    items: Vec<T> = Vec()
}

extend Pool<T, K> {
    var fn add(value: T): Tag<K> keeps value = {
        self.items.push(value)
        return Tag(self.items.len())
    }
}

struct Names {
    unused: i64
}

fn main() = {
    var numbers: Pool<i64> = Pool() // Pool<i64, i64>
    val first: Tag<i64> = numbers.add(5)
    var words: Pool<String, Names> = Pool()
    val named: Tag<Names> = words.add("one")
    assert(first.number == 1 && named.number == 1)
}
```

A function's type parameters have no defaults: its type arguments are
inferred where it is called. An `extend` block names every parameter,
including those with defaults.

A parameter can be a length instead of a type: `val N`, an `i64` known at
compile time. It can appear wherever an array's length can, as in
`[T; N]`, and in code it is a value, the number each use supplies. A use
supplies a number, a constant's name or a length parameter of its own, or
leaves it to be inferred from an array, as with a type parameter:

```wip,run
val SIDE = 3

struct Ring<T, val N> {
    items: [T; N]
    at: i64 = 0
}

extend Ring<T: copy, N> {
    fn capacity(): i64 = N
    fn last(): T = self.items[N - 1]
}

fn filled<T: copy, val N>(value: T): [T; N] = [value; N]

fn total<val N>(numbers: [i64; N]): i64 = {
    var sum = 0
    for n in numbers do
        sum += n

    return sum
}

fn main() = {
    val small: Ring<f32, 2> = Ring(items: [0.5, 1.5])
    val square: Ring<u8, SIDE> = Ring(items: filled(7))
    assert(small.capacity() == 2 && small.last() == 1.5)
    assert(square.capacity() == 3 && square.last() == 7)
    assert(total([1, 2, 3, 4]) == 10)
}
```

A length is exactly the number it is given, and the compiler checks a
generic once, for every length. So a type cannot do arithmetic on a
length, as in `[T; N + 1]`: the compiler would have to prove such a type
equal to another without knowing the number. Code can do arithmetic on
it, since there `N` is a value. In a type, a length's argument is a
number. Among an expression's type arguments, you supply a length by a
constant's name, since `f(a < 3, b > (c))` is read as comparisons. An
interface takes only types. The prelude gives arrays methods of their own,
in `extend [T; N]`, which can return an array of the same length, and a
module can implement its own interface for every array the same way:

```wip,error=E0369
fn widened<val N>(numbers: [i64; N]): [i64; N + 1] = [0; N + 1]
```

An empty container, or a `.None`, does not show what it will hold. A
`val` or a `var` whose value leaves type arguments open takes them from
its first later use:

- a method called on it, whose arguments determine them, as a generic
  function's arguments determine its own;
- the type expected at that use, of an argument, a field or a `return`;
- a value assigned to it.

A type parameter that this use leaves open takes its default. The type is
then what it would be had you written it, and the language server shows
it. A variable that holds a number literal waits for its type the same way
([Numbers](#numbers)):

```wip,run
import std::collections::{Map}

struct Hit {
    at: f64
}

fn main() = {
    var small = Vec()
    var large = Vec()
    for n in 0..5 {
        if n < 2 then
            small.push(n)
        else
            large.push(n * 10) // Vec<i64>
    }
    var counts = Map()
    counts.put("one", 1) // Map<str, i64>
    var nearest = .None
    nearest = .Some(Hit(at: 2.5)) // Option<Hit>
    assert(small.len() == 2 && large.len() == 3 && counts.len() == 1)
    assert(nearest.isSome())
}
```

That first use must determine the type arguments. A test, a loop over the
variable, or a method whose arguments say nothing about them, such as
`len()` or `isEmpty()`, is an error there. In that case, write the type
where the variable is declared, which is also where a reader looks for it
when the next line does not show it:

```wip,error=E0315
fn main() = {
    var sizes = Vec()
    if sizes.isEmpty() { // nothing says what it holds
        sizes.push(1)
    }
}
```

## `own<T>` and views

`own<T>`, a *box*, owns a value of type `T` on the heap, which is dropped
when the box is. A `view struct` is a struct that can hold a `str` or a
reference, and a `view enum` is an enum whose variants can. You can keep
either only as long as what it borrows:

```wip
view struct Words {
    text: str
    at: i64
}
```

[Page 6](06-ownership.md) and [page 7](07-references.md) describe what
you can do with them.

## Nothing

A function that returns nothing returns `void`, whose value is written
`{}`. `void` is also the type of a block with no value, and a return type
`main` can have:

```wip,run
fn shout(text: str): void = {
    assert(text.len() > 0)
}

fn main() = {
    // A function that answers nothing is called for what it does.
    shout("hi")
    // `{}` is the value itself, where one is asked for.
    val nothing: void = {}
    assert(true)
}
```

`void` has exactly one value, written `{}`. So every `void` is equal to
every other, and none comes before another. A value that holds a `void`
can be compared if the rest of it can, so you can test a function that can
fail and returns nothing like any other. You write `.Ok({})` where nothing
else implies it. In a function that returns a `Result<void, E>`, `return`
alone and the end of the body both mean `.Ok({})`
([page 9](09-errors.md#a-value-where-one-is-expected)):

```wip,run
@derive(Eq, Text)
enum Missing {
    Item(index: i64)
}

fn markDone(index: i64): Result<void, Missing> =
    if index < 3 then .Ok({}) else .Err(.Item(index))

fn main() = {
    assert(markDone(2) == .Ok({}))
    assert(markDone(5) == .Err(.Item(5)))
    assert("\(markDone(2))" == ".Ok({})")
}
```
