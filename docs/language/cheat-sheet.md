# Cheat sheet

This page covers the whole of Wip, with one example for each part of the
language. Like every example in this reference, each one compiles and
runs. For the rules behind an example, follow the link to its page. The
[glossary](glossary.md) defines the terms Wip uses in a sense of its own.

## Values and bindings

```wip,run
val answer = 42 // an `i64`: a whole number is one unless something says
var count: u8 = 3 // `var` may be assigned again
count += 1
val ratio = 1.5 // an `f64`
val scale: f32 = 2 // a whole number where a float is expected is one
val ok = true
val letter = 'w'
val name = "wip" // a `str`; it becomes a `String` where one is expected
val point = (3, 4) // a tuple
val primes = [2, 3, 5, 7] // an array, `[i64; 4]`
val total: i64 = count // a `u8` widens to a type that holds it
val small = 300 as% u8 // `as%` keeps the low bits: 44
assert(answer == 42 && count == 4 && primes[1] == 3 && point.1 == 4)
assert(total + count == 8 && small == 44)
assert(ratio > 1.0 && scale == 2.0 && ok && letter != 'x' && name.len() == 3)
assert("\(name) has \(name.len()) letters" == "wip has 3 letters")
```

[Page 1](01-types.md), [page 4](04-expressions.md).

## Functions

```wip,run
fn area(width: i64, height: i64 = 1): i64 = width * height

fn describe(n: i64): str = {
    if n < 0 then
        return "negative"

    return if n == 0 then "zero" else "positive"
}

// Checked at every call; a call that breaks it panics at the caller's line.
fn percent(part: i64, whole: i64): i64
    requires(whole > 0, "of nothing") = part * 100 / whole

fn main() = {
    assert(area(3) == 3 && area(3, height: 4) == 12)
    assert(describe(-2) == "negative")
    assert(percent(1, 4) == 25)
}
```

A function written as `= expression` returns the value of that
expression. A function whose body is a block ends with `return`.
`requires(condition)` after the signature states what every call must
satisfy.
[Page 3](03-functions.md)

## Choices

```wip,run
fn classify(c: char): str = when {
    c.isDigit() => "digit"
    c.isLetter() => "letter"
    else => "other"
}

fn main() = {
    val n = 7
    val parity = if n % 2 == 0 then "even" else "odd"
    val size = match n {
        0 => "none"
        1..=9 => "small"
        _ => "large"
    }
    assert(parity == "odd" && size == "small" && classify('7') == "digit")
}
```

Use `if` with `then` when each branch is one expression, and braces when
a branch is a block. Use `when` to pick the first of several conditions
that holds, and `match` to choose by the value of one expression.
[Page 4](04-expressions.md)

## Loops

```wip,run
var total = 0
for i in 0..5 do
    total += i // 0, 1, 2, 3, 4

for (at, x) in [10, 20].indexed() {
    assert(at < 2)
    total += x
}

var n = 3
while n > 0 do
    n -= 1

outer: for i in 0..3 {
    for j in 0..3 do
        if i * j == 2 then
            break outer
}
assert(total == 40 && n == 0)
```

Write `do` before a loop body of one statement. Use braces for a longer
body, or for a body that is itself a loop. `indexed()` iterates over a
list together with each element's position.
[Page 4](04-expressions.md#loops)

## Structs and enums

```wip,run
@derive(Eq)
struct Point {
    x: f64
    y: f64

    fn length(): f64 = (self.x * self.x + self.y * self.y).sqrt()
}

enum Shape {
    Circle(radius: f64)
    Rect(width: f64, height: f64)
    Empty
}

fn area(shape: &Shape): f64 = match shape {
    .Circle(radius) => 3.0 * radius * radius
    .Rect(width, height) => width * height
    .Empty => 0.0
}

fn main() = {
    val p = Point(x: 3.0, y: 4.0) // two fields or more are named
    assert(p.length() == 5.0)
    val y = 4.0
    assert(Point(x: 3.0, y:) == p) // `y:` is `y: y`
    assert(area(.Rect(width: 2.0, height: 3.0)) == 6.0)
    val shape = Shape::Circle(radius: 1.0) // nothing expected: the enum's name
    assert(shape is .Circle(..) && area(shape) == 3.0)
}
```

[Page 1](01-types.md#structs), [page 5](05-patterns.md)

## Methods

```wip,run
struct Counter {
    count: i64 = 0
}

extend Counter {
    static fn starting(at: i64): Counter = Counter(count: at)

    fn current(): i64 = self.count // reads: `self` is `&Counter`

    var fn bump() = {
        self.count += 1 // writes: `self` is `&var Counter`
    }

    move fn finish(): i64 = self.count // takes the value
}

fn main() = {
    var counter = Counter::starting(5)
    counter.bump()
    assert(counter.current() == 6)
    assert(counter.finish() == 6)
    val again: Counter = .starting(1) // a type's function, where the type is expected
    assert(again.current() == 1)
}
```

Only the module that declares a type can write its fields. Mark a field
`pub` to let other modules read it, and `pub var` to let them write it.
[Page 3](03-functions.md#methods)

## Ownership

```wip,run
fn shout(text: String): String = "\(text)!"

fn main() = {
    val numbers = [1, 2, 3]
    val copy = numbers // plain data is copied
    assert(numbers[0] == copy[0])

    val text = String::of("hey")
    val loud = shout(text) // a `String` moves: `text` is given away
    assert(loud == "hey!")

    val boxed = own Point(x: 1, y: 2) // a box on the heap
    assert(boxed.x == 1)
    val point = unbox(boxed) // the value back out, the box freed
    assert(point.y == 2)
}

struct Point {
    x: i64
    y: i64
}
```

A value that owns memory moves when you use it as a value, and it is
dropped when its owner goes out of scope. [Page 6](06-ownership.md)

## References

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn double(value: &var i64) = {
    value *= 2
}

fn main() = {
    val numbers = [1, 2, 3]
    assert(total(numbers) == 6) // lent for reading
    var n = 4
    double(n) // lent for writing, for the call
    assert(n == 8)
}
```

A `&var` (mutable reference) lasts only for the call it is passed to. A
`&` (shared reference) can also be stored in a view. You write an argument
as itself, as in `total(values)`: the parameter's type declares whether
the call borrows it for reading or for writing. You pass on a reference
the same way, and a closure by its name. [Page 7](07-references.md)

## Views, projections, `from`, `keeps`, `empties`

```wip,run
struct Board {
    cells: Vec<i64>

    lend fn at(i: i64): &i64 = lend self.cells[i] // reads or writes
}

view struct Word {
    text: str // a view: it borrows the text
}

struct Words {
    names: Vec<String>

    // What it puts in `into` borrows `self`, and says so.
    fn into(into: &var Vec<Word>) keeps self = {
        for name in self.names do
            into.push(Word(text: name.toStr()))
    }
}

view struct Line {
    text: str
    seen: i64 = 0

    // What it answers borrows the text, not the line.
    fn start(): str from self.text = self.text[0..1]
}

view struct Found {
    words: Vec<str> = Vec()

    // A call leaves it borrowing nothing.
    var fn clear() empties = {
        self.words.clear()
    }
}

fn main() = {
    var board = Board(cells: [1, 2])
    board.at(0) = 10
    assert(board.at(0) == 10)

    val words = Words(names: ["a", "b"])
    var found: Vec<Word> = Vec()
    words.into(found)
    assert(found[1].text == "b")

    var line = Line(text: "a b")
    val start = line.start()
    line.seen += 1
    var found = Found()
    found.words.push(start)
    found.clear()
    assert(start == "a" && found.words.isEmpty())
}
```

[Page 7](07-references.md#projections-lending-a-place-out-of-a-call), and [what a signature says about borrows](07-references.md#what-a-signature-says-about-borrows)

## Places as values

```wip,run
struct Palette {
    chosen: i64 = 0
}

struct Settings {
    darkMode: bool = false
    volume: i64 = 5
    palette: Option<Palette> = .None
}

// A control keeps the place it changes: it reads it from a `&` and
// writes it from a `&var`, in whatever state it is given.
struct Toggle<S> {
    place: lend (s: &S) => &bool
}

fn press<S>(toggle: &Toggle<S>, state: &var S) = {
    val now = toggle.place(state)
    toggle.place(state) = !now
}

fn raise(state: &var Settings, at: (s: &var Settings) => &var i64) = {
    at(state) += 1
}

fn main() = {
    var settings = Settings()
    val dark: Toggle<Settings> = Toggle(place: .darkMode) // a field's path
    press(dark, settings)
    raise(settings, .volume)
    raise(settings, (s) => lend s.volume) // the same, as a lambda
    assert(settings.darkMode && settings.volume == 7)

    // `?` where the place may not be there: changed only where it is.
    val chosen: lend (s: &Settings) => Option<&i64> = .palette?.chosen
    assert(!chosen(settings, (n) => n += 1))
    settings.palette = Palette()
    assert(chosen(settings, (n) => n += 1))
    assert(settings.palette is .Some(palette) && palette.chosen == 1)
}
```

A function value can return a reference to a place (a variable, field or
element) inside its one reference argument. A call to such a function is
itself a place: you can read it, write it and pass it on by reference. A
path that begins with a dot, such as `.darkMode` or `.items[at].done`, is
a short way to write such a function.
[Page 7](07-references.md#a-function-value-that-lends-a-place)

## Errors

```wip,run
import std::collections::{Map}

struct Person {
    nickname: Option<String> = .None
}

// `x[k]?`: the element, or nothing.
fn nickname(
    people: &Map<str, Person>,
    key: str,
): Option<i64> = people[key]?.nickname?.len()

fn parse(text: str): Result<i64, str> = {
    val n = text.toInt().mapErr((_) => "not a number")?
    if n < 0 then
        return .Err("negative")

    return n // .Ok(n)
}

fn firstWord(text: str): Option<str> = {
    val .Some(word) = text.split(" ").next() else return .None
    return word // .Some(word)
}

fn save(text: str): Result<void, str> = {
    if text.isEmpty() then
        return .Err("nothing to save")
} // .Ok() at the end, as `return` alone is

fn main() = {
    assert(parse("12") == 12 && parse("x") == .Err("not a number"))
    assert(firstWord("a b") == "a")
    assert(save("a").isOk())
    val sure = parse("3").unwrap() // a panic where it holds an error
    assert(sure == 3)
    var people: Map<str, Person> = Map()
    people.put("bo", Person(nickname: "Bobby")) // made a `String`, then `.Some`
    assert(nickname(people, "bo") == 5)
}
```

Where an `Option` or a `Result` is expected, a plain value becomes its
`.Some` or its `.Ok`. If the option or result holds a `String`, a literal
first becomes a `String`. You write `.None` and `.Err(...)` explicitly.
`?` passes an error up to the caller. `panic` and `assert` stop the
program, for conditions that must never happen. A helper that takes
`implicit at: Location` receives its caller's location, and
`panic(message, at: at)` reports the panic there. [Page 9](09-errors.md)

## Interfaces and generics

```wip,run
interface Shape {
    fn area(): f64
}

@derive(Eq, Text)
struct Square {
    side: f64
}

extend Square: Shape {
    fn area(): f64 = self.side * self.side
}

fn largest<T: Shape>(shapes: &[T]): f64 = {
    var best = 0.0
    for shape in shapes do
        best = best.max(shape.area())

    return best
}

fn areaOf(shape: &dyn Shape): f64 = shape.area()

fn main() = {
    val squares = [Square(side: 2.0), Square(side: 3.0)]
    assert(largest(squares) == 9.0)
    assert(areaOf(squares[0]) == 4.0)
    assert(squares[0] != squares[1] && "\(squares[0])" == "Square(side: 2)")
}
```

[Page 8](08-interfaces.md), [page 3](03-functions.md#generic-functions)

## Closures

```wip,run
fn apply(x: i64, f: (x: i64) => i64): i64 = f(x) // code alone
fn applyLent(x: i64, f: &(x: i64) => i64): i64 = f(x) // may capture

fn main() = {
    assert(apply(4, (x) => x * 2) == 8)
    val step = 10
    assert(applyLent(1, (x) => x + step) == 11)
    // An adapter keeps the closure it is lent, as a view of what it read.
    val shifted = [1, 2].copies().map((x) => x + step).toVec()
    assert(shifted == [11, 12])
    // `map` calls its closure one call at a time, so it may write.
    var calls = 0
    val tens = [1, 2].map((x) => {
        calls += 1
        return x * step
    })
    assert(tens == [10, 20])
    // A closure kept in a `val` may write, to its last use.
    val count = () => calls += 1
    count()
    assert(calls == 3)
}
```

[Page 3](03-functions.md#functions-as-values)

## Collections and text

```wip,run
import std::collections::{Map}

fn main() = {
    var list: Vec<i64> = [3, 1, 2]
    list.push(4)
    list.sort()
    assert(list == [1, 2, 3, 4])

    var counts = Map<str, i64>()
    for word in "a b a".split(" ") do
        counts.atOrPut(word, 0) += 1

    assert(counts.at("a") == 2 && counts.get("z").isNone())

    var text = String::of("wip")
    text.push(" lang")
    assert(text.toUppercase() == "WIP LANG" && text.contains("lang"))
    val evens = list.copies().filter((n) => n % 2 == 0).toVec()
    assert(evens == [2, 4])
    val odds = [
        for n in list do
            if n % 2 == 1 then
                yield n
    ] // a Vec
    assert(odds == [1, 3])
}
```

[Page 10](10-library.md)

## Modules

```wip,run
import geometry::{Point, origin}

fn main() = {
    var p = origin()
    p.y = 5 // `pub var`: any module writes it
    val q = Point(x: 0, y: 5) // every field seen here: built here too
    assert(p.x == q.x && p.y == q.y)
}

// file: geometry/geometry.wip
pub struct Point {
    pub x: i64 // `pub`: read anywhere, written here
    pub var y: i64
}

pub fn origin(): Point = Point(x: 0, y: offset())

// `package`: seen by the modules of this package, and no other's.
package fn offset(): i64 = 0
```

A directory is a module, and `pub` marks what it exports. `package`
marks what the modules of one package share with each other.
[Page 2](02-modules.md)

## The tools

| Command | Does |
|---|---|
| `wip run main.wip` | builds and runs a program |
| `wip build --release main.wip` | writes an optimized executable |
| `wip test .` | runs the `@test` functions of `*.test.wip` files |
| `wip check main.wip` | checks without building |
| `wip fmt .` | formats the code |
| `wip fix .` | applies the fixes that do not change meaning: removing a needless `clone()`, `move` or cast |
| `wip doc .` | generates documentation for what a module exports |
| `wip bindgen header.h` | generates a module that calls a C library |
| `wip debug main` | starts the debugger on a debug build |
| `wip cache` | shows where builds are cached, and how much space they take |

[Page 12](12-tools.md)
