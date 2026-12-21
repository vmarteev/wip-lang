# 4. Expressions and statements

This page covers how statements end, what expressions evaluate to, the
conditional forms (`if`, `when` and `match`), operators, string
interpolation, `is` tests, loops, generators and indexing.

## Statements, and where they end

A line break ends a statement, so you do not write semicolons. A statement
is a binding, an assignment, or an expression evaluated for its side
effects.

A line that starts with `.` continues the expression on the line above, as
if both were on one line. So you continue a long chain of calls by starting
each line with a `.`, or by putting the chain inside parentheses, where a
line break ends nothing. The compiler rejects a line that ends with `.`
(E0113), and its fix moves the `.` to the start of the next line. This
leaves one way to wrap a chain, and it is the one the eye looks for.

If nothing above is left unfinished (at the start of a block, after `=>` or
`=`, or after a loop), a `.` at the start of a line begins a variant. Among
a `match`'s arms, a line that reads as a pattern followed by `=>` is the
next arm. If you mean a variant on a line below an expression, such as a
block's value below a statement, write it with its type: `Option::None`.
Written as `.None` there, it would be a member of what the line above
evaluates to, so the compiler rejects it, with a fix that writes the type
(E0126).

When a chain does not fit on one line, the formatter writes one call per
line, each line starting with its `.`:

```wip,run
val words = ["wip", "is", "short", "and", "plain"]
val lengths = words.copies()
    .filter((word) => word.len() > 2)
    .map((word) => word.len())
    .toVec()
assert(lengths == [3, 5, 3, 5])
```

```wip,error=E0113
val words = ["wip", "is"]
val count = words.copies().
    count()
```

When you break a long expression at a binary operator, the operator goes at
the end of the line, which is how the formatter writes an expression too
long for its line. The compiler rejects a line that starts with a binary
operator (E0113), with a fix that joins it to the line above.

A `-` can also begin an expression, as a negation, so a line that starts
with `-` is a statement of its own. For example, `- discount` below
`val total = price` would negate the discount and drop the result, and
leave `total` equal to the price. A statement that negates a value and
drops it is never what was meant, so the compiler rejects it too, with the
same error and the same fix. The formatter indents such a line as a new
statement, which shows what it is:

```wip,run
val (subtotalBeforeTaxes, salesTaxForTheRegion, loyaltyDiscount) = (100, 20, 15)
val total =
    subtotalBeforeTaxes +
    salesTaxForTheRegion -
    loyaltyDiscount -
    subtotalBeforeTaxes / 10
assert(total == 95)
```

```wip,error=E0113
val (price, discount) = (100, 15)
val total = price
-discount
```

`val` binds a name to a value. `var` binds a name to a variable that you
can assign again:

```wip,run
val fixed = 3
var running = 0
running += fixed
running = running * 2
assert(running == 6)
```

The compiler rejects an assignment to a `val` instead of letting it pass.
You can write the type if the value does not determine it:
`val count: u8 = 3`.

A program can nest up to ten thousand levels deep. Each expression,
`else if`, type and pattern inside another counts as a level, and so does
each call, field access, index or operator in a chain. That is far beyond
what people write or programs generate, and every phase of the compiler
descends as deep as the program nests. If a program goes past the limit,
the compiler reports it once (E0137), at the point where it happens, and
does not read what follows. To fix it, give a deep part a name, with a
`val` before it or as a function, and continue from there.

## Everything is an expression

A block is an expression. Its value is its last expression; if the block
ends with a statement instead, it evaluates to nothing. `if` and `match`
are expressions too, so Wip has no ternary operator and no separate
statement form of either:

```wip,run
val n = 7
val name = if n % 2 == 0 then "even" else "odd"
assert(name == "odd")

val size = match n {
    0 => "none"
    1 => "one"
    _ => "many"
}
assert(size == "many")

val computed = {
    val doubled = n * 2
    doubled + 1
}
assert(computed == 15)
```

You write each branch of an `if` in one of two forms:

- **`if condition then a else b`**, when a branch is a single expression: a
  value, a call, an assignment, a `match`, or `return`, `break`, `continue`
  or `yield`.
- **`if condition { … } else { … }`**, when a branch is a block of
  statements.

The branches of one `if` can use different forms, as a `when`'s arms can.
`if xs.isEmpty() then return .None else { … }` returns early next to a
body, and `if cached { … } else 0` puts a short value next to a block.
`then` marks where the condition ends, which is all that braces would do,
so a block takes no `then`. The `else` branch takes the rest of the
expression, as a lambda's body does, so `if c then a else b + 1` means
`else (b + 1)`. A chain of `else if` is one `if` with several branches. A
long chain breaks before each `else`, and a line that ends in `then`
continues on the next line:

```wip,run
fn sign(x: i64): i64 = if x < 0 then -1 else if x == 0 then 0 else 1

fn describe(count: i64): String =
    if count == 0 then "nothing"
    else if count == 1 then "one item"
    else "\(count) items"

fn firstOf(xs: &[i64]): Option<i64> = {
    if xs.isEmpty() then
        return .None

    return xs[0]
}

fn doubledFirst(xs: &[i64]): Option<i64> = {
    if xs.isEmpty() then
        return .None
    else {
        val n = xs[0]
        return n * 2
    }
}

fn main() = {
    assert(sign(-3) == -1 && sign(0) == 0)
    assert(describe(2) == "2 items")
    assert(firstOf([4, 5]) == 4 && doubledFirst([4, 5]) == 8)

    val n = 7
    val total = if n > 3 {
        val half = n / 2
        half * 3
    } else 0
    assert(total == 9)
}
```

All branches of an `if` have one type. It is the type expected of the `if`
or, if none is expected, the type of the first branch that determines one.
A branch that takes its type from what is expected of it (a number,
`.None`, a constant) takes the type of the other branch, whichever comes
first, as a literal takes the type of the other operand. The same holds for
a `match`'s arms and an array's elements. If every branch is a number
literal and one of them is a float, the integers become floats:
`if c then 1 else 0.5` is an `f64`.

```wip,run
fn main() = {
    val width: i64 = 3
    val height: i64 = 2
    val aspect = if height == 0 then 1.0 else width as f32 / height as f32
    val small: u8 = 7
    val bound = if width > 5 then 0 else small
    val pair = [1.0, aspect]
    val f: f32 = pair[0] + aspect
    val b: u8 = bound
    assert(f == 2.5 && b == 7)
}
```

In an array of tuples, the compiler types the tuples one position at a
time: each position takes the type of the first element there that
determines one. So the literals in a table of tuples take their types from
the values beside them, whatever the order of the rows. Tuples in the
branches of an `if` or the arms of a `match` are not typed this way,
because each branch's parts are checked in the branch's own scope; there,
you write the type:

```wip,run
fn main() = {
    val reach: f32 = 12.0
    var count = 0
    for (x, z) in [(0.0, -reach), (-reach, 0.0)] {
        val across: f32 = x + z
        if across == -reach then
            count += 1
    }
    assert(count == 2)
}
```

The compiler rejects `if c then { ... }` (E0101), with a fix that drops
`then`. As a result, a reader never has to wonder whether a `{` after
`then` begins a block or a value: braces after a condition always mean a
block. `wip fmt` writes the `then`
form when every branch is a single expression. It writes braces when any
branch is more than that, or when a condition is too long to stay on one
line with its `then`.

An `if` without `else` evaluates to nothing, so you use it as a statement,
as in `if done then return`, and the branch's value is discarded. A `yield`
can also be a branch there, as in `if x > 0 then yield x`, and so can a
`match` arm that is a statement, as in `.Leaf(value) => yield value`. Such
an `if` or `match` stays a statement and never becomes a value. A branch
beside it that produces a value would have that value dropped, so the
compiler rejects it (E0477).

To choose among several conditions, use `when`. Each arm is a condition (a
`bool`), then `=>` and the arm's body. The first arm whose condition is
true runs, and the conditions after it are not evaluated. `else =>` is the
last arm, which runs if no condition held. A `when` that evaluates to a
value needs an `else` arm, as an `if` does. An `is` test in a condition
binds names for its own arm only. Arms that are single expressions and arms
that are blocks can be mixed, as in a `match`, and an arm can be `return`,
`break` or `continue`:

```wip,run
fn kind(c: char): str = when {
    c.isAsciiLetter() || c == '_' => "a name"
    c.isDigit() => "a number"
    c == '"' => {
        val opened = "text"
        opened
    }
    else => "a sign"
}

fn main() = {
    assert(
        kind('x') == "a name" && kind('7') == "a number" && kind('"') == "text",
    )
    val maybe: Option<i64> = 12
    val size = when {
        maybe is .Some(n) && n > 10 => n
        maybe is .Some(n) => n * 10
        else => 0
    }
    assert(size == 12)
}
```

In short: for two branches, use `if`. For a choice among several
conditions, use `when`. For a choice among the values of one thing, use a
`match` on it. A `when` takes no value to match, so the compiler rejects
`when x { … }`, with a fix that writes `match x { … }` (E0101).

An arm's value can also be `return`, `break` or `continue`. That case ends
the function or the loop, and the arm's type is `never`, which fits any
other arm's type:

```wip,run
fn doubled(text: str): Result<i64, str> = {
    val n = match text.toInt() {
        .Ok(n) => n
        .Err(..) => return .Err("not a number")
    }
    return n * 2
}

fn main() = {
    assert(doubled("21") == 42)
    assert(doubled("x").isErr())
}
```

## Operators

| Operators | On |
|---|---|
| `+` `-` `*` `/` `%` | numbers, and types that implement `Add` and its siblings |
| `+%` `-%` `*%` | integers, wrapping instead of panicking |
| `==` `!=` | numbers, `bool`, and types that implement `Eq` |
| `<` `<=` `>` `>=` | numbers, and types that implement `Ord` |
| `&&` `\|\|` `!` | `bool`; `&&` and `\|\|` stop as soon as the result is known |
| `&` `\|` `^` `<<` `>>` | integers |
| `as` | between number types, and between `char` and a number |

Arithmetic panics if the result does not fit in its type, and `/` and `%`
panic on division by zero. Both operands of an operator on numbers have the
same type, unless one is an integer whose type the other's type can hold;
that one widens to the other's type. For example, `byte + total`, with a
`u8` and an `i64`, adds `i64`s ([page 1](01-types.md)). The compiler
rejects two integer types where neither can hold the other, such as `i64`
and `u64`, and an integer variable next to a float; use `as` to convert one
of them. An integer literal next to a float becomes a float of that type,
as in `width / 2`.

```wip,run
val byte: u8 = 200
val total: i64 = 1000
assert(byte + total == 1200 && byte < total)
```

```wip,error=E0303
val signed: i64 = -1
val unsigned: u64 = 1
val mixed = signed + unsigned
```

A compound assignment, `a op= b`, evaluates the place `a` once and is
checked as `op` is. So `+=` also panics if the result does not fit, while
`+%=`, `-%=` and `*%=` wrap, as `+%` does. A narrower integer `b` widens to
`a`'s type:

```wip,run
var hash: u32 = 2166136261
for byte in "wip".items() {
    hash ^= byte
    hash *%= 16777619
}
assert(hash == 0x25F7F447)
```

### The order of an assignment

An assignment `place = value` is evaluated in this order:

1. what the place expression computes, such as an index or the arguments
   of a projection;
2. the value;
3. the place itself, located last, where the value is written.

So the value can change the container the place is in, and the write goes
wherever the place is at that moment. This lets you fill in a list with
what is made next, written in the order it reads, even though making the
value moves the list:

```wip,run
struct Node {
    value: i64
    next: i64 = -1
}

fn main() = {
    var nodes = Vec()
    nodes.push(Node(value: 1))
    nodes[0].next = {
        nodes.push(Node(value: 2))
        nodes.len() - 1
    }
    assert(nodes[0].next == 1 && nodes[1].value == 2)
}
```

The index is read before the value, so a value that changes the index
variable changes nothing already read. The bounds check happens when the
place is located, after the value:

```wip,run
var xs = [0, 0, 0]
var i = 0
xs[i] = {
    i = 2
    7
}
assert(xs[0] == 7 && xs[2] == 0)
```

A compound assignment `a op= b` reads `a` before it evaluates `b`, so it
locates its place first, and `b` must not change what `a` is in:

```wip,error=E0414
var n = 1
n += {
    n = 10
    1
}
```

The amount of a shift can be an integer of any type, and the result has the
type of the value shifted. The shift takes the amount modulo the width of
the value, so shifting a `u8` by 8 leaves it unchanged, and so does
shifting a `u64` by 64. C promotes a `u8` to `int` before shifting it, so in
C the same `x >> 8` is `0`; when you port C code, shift in a type wide
enough for the amount. The compiler rejects a constant amount that is at
least the width (E0367), since that is never what was meant, and its fix
widens the value first.

```wip,run
val byte: u8 = 0xF0
val eight = 8
assert(byte >> eight == 0xF0 && byte >> 4 == 0x0F)
assert(((byte as u32) >> 8) as u8 == 0)
val buffer: u64 = 1
val count: u32 = 12
assert(buffer << count == 4096)
```

```wip,error=E0367
val byte: u8 = 0xF0
val gone = byte >> 8
```

```wip,error=E0303
val count: i64 = 1
val mixed = count + 2.5
```

A type you define specifies what it accepts as the other operand, and what
the operator returns, through its implementation of the operator's
interface. `a op b` looks up, on the type of `a`, the implementation whose
other operand has the type of `b`. A number next to it takes the type that
implementation accepts. For a number on the left, the operator uses the
built-in type's implementation, which you write in the module of the type
on the right:

```wip,run
struct Vec2 {
    x: f32
    y: f32
}

extend Vec2: Add {
    fn add(other: &Vec2): Vec2 = Vec2(x: self.x + other.x, y: self.y + other.y)
}

extend Vec2: Multiply<f32> {
    fn multiply(other: &f32): Vec2 = Vec2(x: self.x * other, y: self.y * other)
}

extend f32: Multiply<Vec2, Vec2> {
    fn multiply(other: &Vec2): Vec2 = other * self
}

fn main() = {
    val step = Vec2(x: 1.0, y: 2.0)
    var at = step * 0.5 + 2.0 * step
    at *= 2.0
    assert(at.x == 5.0 && at.y == 10.0)
}
```

`a op= b` means `a = a op b`, so it needs an implementation that returns
the type of `a`.

Comparisons of your own types go through `Eq` and `Ord`, which `@derive`
can implement for you ([page 8](08-interfaces.md)):

```wip,run
@derive(Eq, Ord)
struct Version {
    major: i64
    minor: i64
}

fn main() = {
    val old = Version(major: 1, minor: 2)
    val new = Version(major: 1, minor: 9)
    assert(old != new)
    assert(old < new)
}
```

## Interpolated text

A string literal can contain expressions between `\(` and `)`, called its
*holes*. Unless another type is expected, the result is a `String`, and
each hole's value is written through its `Text` implementation:

```wip,run
val name = "world"
val count = 2
val greeting = "hello \(name), \(count * 2) times"
assert(greeting == "hello world, 4 times")
```

A hole can specify a width after a comma. `width:` is the minimum number of
characters, padded with `fill:` (a space by default). `align:` is `.Left`,
`.Right` or `.Center`. By default, a number is aligned right and anything
else left, and a number padded with `0` keeps its sign in front. Text that
is already at least as wide is not truncated:

```wip,run
val name = "OP_ADD"
val offset = 7
assert("\(name, width: 10)|" == "OP_ADD    |")
assert("\(offset, width: 4)|\(offset, width: 4, fill: '0')" == "   7|0007")
assert("\(-5, width: 4, fill: '0')" == "-005")
assert("[\("mid", width: 7, align: .Center)]" == "[  mid  ]")
```

A hole can also specify how a number is written:

- `precision:` is the number of digits a float has after its decimal
  point. The exact value is rounded once to the nearest, with a tie going
  to the even digit, as C's `%.3f` does. With `0`, there is no decimal
  point.
- `radix:` writes an integer in a base from 2 to 36, in lowercase, with a
  leading `-` if it is negative, in the form `toInt(radix:)` reads back.
  With `upper: true`, digits above 9 are uppercase.

Either option can be combined with a width. `withPrecision` and `inRadix`
produce the same formatted value for a program to store:

```wip,run
val seconds = 0.0567
assert("\(seconds, precision: 3) s" == "0.057 s")
assert("\(2.5, precision: 0) \(3.5, precision: 0)" == "2 4")
val byte: u8 = 15
assert("\(byte, radix: 16, width: 2, fill: '0')" == "0f")
assert("\(-255, radix: 16)" == "-ff")
assert("\(byte, radix: 16, upper: true)" == "F")
assert(1.5.withPrecision(2).toString() == "1.50")
```

To make your own type printable, implement `Text` with one of two methods:

- `toString` returns the text as a `String` of its own. It is the simplest
  choice when a value has one thing to say.
- `appendTo` appends the text to a `String` passed to it by reference. It
  is cheaper when a value writes a lot, or writes parts that are `Text`
  themselves, as a list does.

Each method is implemented in terms of the other, so a type writes one and
gets both. `x.toString()` is available for every `Text` type, numbers
included:

```wip,run
enum Failure {
    NotFound(path: String)
    Denied
}

extend Failure: Text {
    fn toString(): String = match self {
        .NotFound(path) => "no such file: \(path)"
        .Denied => "permission denied"
    }
}

fn main() = {
    val failure = Failure::NotFound("a.txt")
    assert("error: \(failure)" == "error: no such file: a.txt")
    assert(Failure::Denied.toString() == "permission denied")
    assert(42.toString() == "42")
}
```

### The type a literal produces

If a type that implements the prelude's `Template` interface is expected,
an interpolated literal builds that type instead of a `String`:

- The literal's own text goes, as written, to the type's `pushLiteral`.
- Each hole's value goes, by reference, to its `pushValue`, with the hole's
  options as named arguments.
- A hole whose value has the template's own type goes to `pushBuilt`, which
  joins it as it is.

So the type decides what each value becomes, and the literal reads like any
other. A literal with no holes also builds the template if one is expected.
So does a literal where a reference to a template is expected: it builds a
temporary and passes a reference to it. A function that reads a page or a
URL therefore accepts a literal as it accepts a variable.

`String` is itself a template, the one built when no other is expected. Its
`pushValue` accepts any `Text`, with the options `width`, `fill` and
`align`. A template you define accepts what its methods declare. Here is a
query that binds each value as a parameter and never writes it into its
text:

```wip,run
struct Query {
    text: String = String()
    bound: Vec<String> = Vec()
}

extend Query: Template {
    static fn withCapacity(capacity: i64): Query = Query(
        text: .withCapacity(capacity),
    )

    var fn pushLiteral(text: str) = self.text.push(text)

    var fn pushBuilt(built: &Query, implicit at: Location) = {
        self.text.push(built.text.toStr())
        for value in built.bound do
            self.bound.push(value.clone())
    }
}

extend Query {
    pub var fn pushValue<T: Text>(value: &T) = {
        self.text.push("?")
        self.bound.push("\(value)")
    }
}

fn main() = {
    val name = "O'Brien"
    val query: Query = "select * from users where name = \(name)"
    assert(query.text == "select * from users where name = ?")
    assert(query.bound == ["O'Brien"].toVec())
}
```

Nothing else converts to a template. A `str` or a `String` where a template
is expected is a type mismatch, so outside text enters a template only
through a hole, in the form its `pushValue` writes. The compiler rejects, at
the hole, an option that the type's `pushValue` does not accept, and a value
it does not accept. If no type is written, a literal is a `String`:
`val row = "<li>\(name)</li>"` is text, while `val row: Html = …` declares
HTML, which `std::markup` builds
([page 10.3](10-library-formats.md#html-and-xml-stdmarkup)).

A template can reject a literal based on the literal's own text, with a
static function of its own named `refusal`. The compiler runs it at compile
time for each literal that builds the type, as it runs a `@comptime`
constant's code. A literal that the function rejects is a compile error,
which the editor shows as you type the line. The function receives:

- the literal's text between its holes, as pieces, one more piece than
  there are holes;
- for each hole, whether its value has the template's own type.

It returns an `Option<Refusal>`. `.Hole(index:, why:)` rejects a hole, and
`.Text(piece:, at:, why:)` rejects the byte `at` of a piece; the error
points at that byte as it appears in the source. This query rejects a hole
that would bind a value inside a quoted string:

```wip,error=E0486
struct Query {
    text: String = String()
}

extend Query: Template {
    static fn withCapacity(capacity: i64): Query = Query(
        text: .withCapacity(capacity),
    )

    var fn pushLiteral(text: str) = self.text.push(text)

    var fn pushBuilt(built: &Query, implicit at: Location) = self.text.push(
        built.text.toStr(),
    )
}

extend Query {
    pub var fn pushValue<T: Text>(value: &T) = self.text.push("?")

    /// A hole inside a quoted string, which a parameter cannot be.
    pub static fn refusal(pieces: &[str], joined: &[bool]): Option<Refusal> = {
        var quoted = false
        for (i, piece) in pieces.indexed() {
            for byte in piece do
                if byte == b'\'' then
                    quoted = !quoted

            if quoted && i < joined.len() then
                return .Hole(index: i, why: "inside a quoted string")
        }
        return .None
    }
}

fn main() = {
    val name = "Ada"
    val query: Query = "select * from users where name = '\(name)'"
}
```

The compiler does not check what depends on run-time values. A template
built by a function rather than a literal, a hole of the template's own
type built elsewhere, and a direct call to `pushValue` are checked when the
program runs, by the template's own code.

A template can also finish what a literal built, with a method
`move fn finished(): Self`. At the end of the literal, `finished` receives
what the pieces built, and its return value becomes the literal's value. If
it takes a `Location`, it receives the literal's. `Regex` compiles its
pattern in `finished`, once the pattern is complete
([page 10.3](10-library-formats.md#regular-expressions-stdregex)).

## `is`

`value is pattern` tests whether the value matches the pattern, and
evaluates to a `bool`. The names the pattern binds are in scope wherever the
test is known to be true:

- in the rest of its `&&` chain, wherever the chain is;
- in the first branch of an `if`, the body of a `while`, the arm of a
  `when`, or the arm of a `match`, if the test is its condition or guard.

```wip,run
val found: Option<i64> = 7
val doubled = if found is .Some(n) && n > 3 then n * 2 else 0
assert(doubled == 14)
val small = found is .Some(n) && n < 10
assert(small && found is .Some(m) && m == 7)
```

`value !is pattern` means `!(value is pattern)`, written as one operator, as
`!=` is. It binds nothing: a name in its pattern would be bound only where
the value does not match, so the compiler rejects it (E0333).

```wip,run
val waiting: Option<i64> = .None
assert(waiting !is .Some(_) && waiting !is .Some(1) | .Some(2))
```

A chain inside `||` or `!` stands on its own: in `(p && q) || r`, what `p`
binds is visible in `q` and nowhere else. A test that is the last of its
chain, outside a condition, would bind a name that nothing can use, so the
compiler rejects it (E0333); `(..)` tests without binding. What a test on a
place binds refers into the place until the chain or the block ends, and
you cannot write to the place before then.

The pattern can be any `match` pattern that can fail: a variant, a value, a
range, alternatives, or a struct with a field that tests something. A
pattern that matches every value (`_`, a name, or a struct taken apart)
would always be true, so the compiler rejects it:

```wip,run
fn isHex(c: char): bool = c is '0'..='9' | 'a'..='f' | 'A'..='F'

fn main() = {
    assert(isHex('b'))
    assert(!isHex('g'))
    val sign = '-'
    assert(sign is '-' | '+')
}
```

## Loops

A `while` loop takes a condition. A `for` loop iterates over anything
iterable: an array, a slice, a `Vec`, a range, a map, or an iterator:

```wip,run
var total = 0
for n in 0..5 do
    total += n

assert(total == 10)

val numbers = [3, 1, 4]
var largest = 0
for n in numbers do
    if n > largest then
        largest = n

assert(largest == 4)

var countdown = 3
var steps = 0
while countdown > 0 {
    countdown -= 1
    steps += 1
}
assert(steps == 3)
```

You can write a body of one statement after `do`, without braces, as you
write a single-expression branch after `then`. The statement can be a call,
an assignment, a `yield`, a jump, or an `if … then` without an `else`. It
means what it would mean in braces: a `?` returns from the function, and
`break` and `continue` belong to the loop. The body goes on the line below
the `do`, indented one level, and a blank line follows it, ending it where
a `}` would have. A statement's `then` branch is laid out the same way.

Use braces for:

- a body of more than one statement;
- a body that is itself a loop, since on one line the words would not show
  which loop is the outer one;
- an `if` with an `else`;
- a `match`.

Without them, the compiler reports E0101, with a fix that adds the braces:

```wip,run
val words = ["a", "bc", "def"]
var letters = 0
for word in words do
    letters += word.len()

assert(letters == 6)

val long = [
    for word in words do
        if word.len() > 1 then
            yield word
]
assert(long == ["bc", "def"])

var described = Vec()
for (index, word) in words.indexed() do
    described.push("word \(index) of the list is `\(word)`, of \(word.len()) letters")

assert(described.len() == 3)
```

```wip,error=E0101
fn main() = {
    for row in [Vec::of([1, 2])] do for n in row do assert(n > 0)
}
```

A range `lo..hi` excludes `hi`, and `lo..=hi` includes it, in a loop and in
a slice alike. A range up to the largest value its type can hold stops
there instead of stepping past it:

```wip,run
var sum = 0
for i in 1..=4 do
    sum += i

assert(sum == 10)

var bytes = 0
for b in 0 as u8..=255 do
    bytes += 1

assert(bytes == 256)
```

A range is also a value of its own, a `Range<T>` of the integers it counts.
It is an iterator, so it has every method an iterator has: `(0..4).any(…)`
asks whether any of the first four numbers qualifies, without a loop and a
flag. A range binds more loosely than every operator except assignment, so
`0..n + 1` counts to `n + 1`, and you call a method on a range by putting
the range in parentheses. Its `start` is the next value it produces, and
`end` and `inclusive` state where it stops:

```wip,run
val pressed = [false, true, false, false]
assert((0..4).any((i) => pressed[i]))
assert((1..=10).sum() == 55)
assert((1..=4).map((n) => n * n).toVec() == [1, 4, 9, 16])

val n = 3
val counted = 0..n + 1
assert(counted.count() == 4 && counted.end == 4 && !counted.inclusive)
```

`break` exits a loop, and `continue` starts its next iteration. You can
label a loop, and then `break` and `continue` can name the loop they mean:

```wip,run
var found = 0
rows: for r in 0..5 {
    for c in 0..5 {
        if r * c == 6 {
            found = r * 10 + c
            break rows
        }
    }
}
assert(found == 23)
```

A `for` loop's binding is the element itself, so assigning through it
writes into the collection being iterated over. If the element is plain
data, an owned closure made in the loop that names the binding stores a
copy of it ([page 3](03-functions.md#functions-as-values)):

```wip,run
var numbers = Vec::of([1, 2, 3])
for n in numbers do
    n *= 10

assert(numbers == [10, 20, 30])
```

You iterate over part of an array or a slice the same way as over the
whole. The loop borrows that range of elements for as long as it runs, and
can write through them wherever it could write to the whole.

```wip,run
val numbers = [1, 2, 3, 4, 5]
var middle = 0
for n in numbers[1..4] do
    middle += n

assert(middle == 9)

var cells = [0, 0, 0, 0]
for cell in cells[1..3] do
    cell = 7

assert(cells[0] == 0 && cells[1] == 7 && cells[2] == 7 && cells[3] == 0)
```

A loop can also take ownership of the elements, so that it can keep them.
`for x in move c` iterates over `c.intoIterator()`, and the loop owns each
element. A `Vec`, a `Deque`, a `Set` and a `Map` give up their elements in
their own order. If the loop stops early, the elements it did not reach are
dropped with it. A temporary already belongs to the loop, so the loop takes
a list made in its head without `move`:

```wip,run
var words: Vec<String> = Vec()
words.push("one")
words.push("two")
var kept: Vec<String> = Vec()
for word in move words do
    kept.push(word)

assert(kept.len() == 2 && kept[0] == "one")
```

What a loop's head makes lives until the loop ends, whatever the loop
iterates over: a list returned by a call, and an iterator over that list or
over what one of its methods lends. An iterator stored in a variable has no
loop to live for, so the compiler rejects borrowing a temporary there
(E0437):

```wip,run
val PRIMES: [i64; 4] = [2, 3, 5, 7]

fn names(): Vec<String> = ["ada", "bob"]

fn main() = {
    var sum = 0
    for (i, p) in PRIMES.indexed() do
        sum += i * p

    var letters = 0
    for (i, name) in names().items().indexed() do
        letters += i + name.len()

    assert(sum == 34 && letters == 7)
}
```

## Generators

A loop that yields, written where a value is expected, is a generator: an
`Iterator` whose loop runs only as its values are requested, and which
allocates nothing. `yield` hands over a value and waits until the next one
is requested. A function that returns `Iterator<T>` is a generator too, and
none of its body runs until the first value is requested:

```wip,run
fn words(text: str): Iterator<str> = {
    var start = 0
    for i in 0..text.len() {
        if text[i] == b' ' {
            yield text[start..i]
            start = i + 1
        }
    }
    yield text[start..]
}

fn evens(xs: &[i64]): Iterator<i64> = for x in xs do
    if x % 2 == 0 then
        yield x

fn main() = {
    val xs = [1, 2, 3, 4, 5, 6]
    var squares = for x in xs do
        yield x * x
    assert(squares.next() == 1)
    assert(squares.take(2).toVec() == [4, 9])

    assert(evens(xs).count() == 3)
    assert(words("a bb ccc").toVec() == ["a", "bb", "ccc"])
}
```

A list that yields, `[for x in xs { yield x }]`, collects everything the
loop yields right away: it is the same generator run to its end, into a
`Vec` ([page 1](01-types.md)). With brackets, you get the list, built now.
Without them, you get the generator, which produces values as they are
read.

A generator loop borrows what it names, as a view (a value that borrows)
does, so what it names must not change while the generator is in use. A
generator function borrows what it was given by reference. `return` ends a
generator function, and `break` ends a generator loop. A generator yields
values, not places; to lend elements where they lie, use `Items`
([page 10](10-library.md)).

A generator stores its local variables inside itself between values, and
it can be moved while it waits. So nothing can point into its locals across
a `yield`: the compiler rejects iterating over one of the generator's own
arrays, or over a `str` of one of its own `String`s. Data on the heap stays
where it is, so iterating over a `Vec` the generator owns is allowed, and
so is iterating over something outside it, by reference. A generator that
iterates over another call of itself would contain itself, so the inner
generator goes on the heap:

```wip,run
enum Tree {
    Leaf(value: i64)
    Node(children: own<[Tree]>)
}

fn leaves(tree: &Tree): Iterator<i64> = {
    match tree {
        .Leaf(value) => yield value
        .Node(children) => {
            for child in children {
                for value in own leaves(child) do
                    yield value
            }
        }
    }
}

fn main() = {
    val tree = Tree::Node(children: [
        .Leaf(1),
        .Node(children: [.Leaf(2), .Leaf(3)]),
    ])
    assert(leaves(tree).toVec() == [1, 2, 3])
}
```

## Indexing

`x[i]` reads the element at a position, and writes it if the container
allows. Indexing works on arrays, slices, `Vec`, and any type that
implements `Sequence`. An index outside the container panics, and the
panic names the line of the index. For a `Sequence`, this is because
`Sequence.at` requires an index from 0 to below `len()`, which every
call checks (see [what a call requires](03-functions.md#what-a-call-requires)):

```
panicked: index 5 is out of bounds for length 1: `Sequence.at` requires `i >= 0 && i < self.len()`
  at main.wip:14:2
```

A range outside the container panics too, with the range and the length:
`range 0..9 is out of bounds for length 6`. A range that starts after it
ends panics with `range 3..1 starts after it ends`.

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn main() = {
    var numbers = Vec::of([1, 2, 3])
    assert(numbers[0] == 1)
    numbers[0] = 10
    assert(numbers[0] == 10)

    // Part of an array is a slice, from one position up to another.
    val part = [1, 2, 3, 4]
    assert(total(part[1..3]) == 5)
}
```

A lookup by a key that is not a position, as in a map, uses `at`;
[page 10](10-library.md) describes it.
