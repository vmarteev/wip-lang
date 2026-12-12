# 3. Functions

## Declaring one

A function is `fn name(parameters): Result = body`. The body is one
expression, which is usually a block, and `return` gives the answer, at
the block's end or before it. A block's last expression is its value as
well ([page 4](04-expressions.md)), so `return` may be left off the last
line; the examples here write it.

```wip,run
fn double(n: i64): i64 = n * 2

fn describe(n: i64): str = {
    if n < 0 then
        return "negative"

    return if n == 0 then "zero" else "positive"
}

fn main() = {
    assert(double(21) == 42)
    assert(describe(-1) == "negative")
    assert(describe(0) == "zero")
}
```

A function that answers nothing leaves the result out, and a function that
never answers at all says `never` ([page 9](09-errors.md)).

## Arguments

Arguments are given by position, by name, or left to a default. A
parameter that has one may be left out, and its default runs at each call
that leaves it out — a constant, or code: `Vec()`. An argument given
by name may stand in any order after the positional ones:

```wip,run
fn line(length: i64, character: str = "-", indent: i64 = 0): i64 =
    length + character.len() + indent

fn main() = {
    assert(line(3) == 4)
    assert(line(3, "=") == 4)
    assert(line(3, indent: 2) == 6)
    assert(line(length: 3, indent: 2) == 6)
}
```

A name at the call is checked against the parameter's, so a call that names
the wrong one is refused rather than passed along.

A named argument whose value is the variable of its name is written once,
the name and its colon before a `,` or the `)`: `area(width:, height:)` is
`area(width: width, height: height)`. The value is the name as an
expression, a local, a parameter, a captured variable or a constant, and
the argument is named in every other way: in any order after the
positional ones, checked against the parameter's name and type, and moved
where it is the variable's last use. The colon is what names it, so a bare
variable stays an argument by position. Nothing is added: a reference is
still lent with its `&`, `values: &values`, written out.

```wip,run
val LIMIT = 8

struct Window {
    width: i64
    height: i64
    limit: i64
}

fn area(width: i64, height: i64): i64 = width * height

fn main() = {
    val width = 3
    val height = 4
    assert(area(height:, width:) == 12)
    val tall = [1, 2].map((extra) => Window(
        width:,
        height: height + extra,
        limit: LIMIT,
    ))
    assert(tall[1].height == 6 && tall[0].limit == 8)
}
```

A reference parameter has no default, since a value is not a place to
lend from (E0330), but for a closure lent for the call, `&(…) => R` or
`&var (…) => R`, whose default may be a lambda that captures nothing or a
function's name: what a call leaves out is that function, lent with
nothing behind it, as an argument naming it would be. A builder's
children, where most elements have none, say so once. In a generic
function, the default is a function's name:

```wip,run
struct Page {
    lines: Vec<String> = Vec()
}

extend Page {
    var fn section(
        title: str,
        body: &var (page: &var Page) => void = (_) => {},
    ) = {
        self.lines.push(title)
        body(self)
    }
}

fn main() = {
    var page = Page()
    page.section("Contents")
    page.section("Chapter", (p) => p.section("Verse"))
    assert(page.lines == ["Contents", "Chapter", "Verse"])
}
```

An argument by position goes where its position says, whatever it is
called. So `draw(height, width)`, for `draw(width: i64, height: i64)`, puts
the height in `width`, and nothing on the line says so: it is a warning
(E0361), wherever two arguments or more are the parameters' own names in
each other's places. Where that is meant, the arguments are named, and
the warning goes:

```wip,run
fn draw(width: i64, height: i64): i64 = width * 10 + height

fn turned(width: i64, height: i64): i64 = draw(width: height, height: width)

fn main() = {
    assert(turned(2, 3) == 32)
}
```

A variable named as another parameter, where that parameter is given
something else, is not a swap, and is not reported: `binary(.Mul, rhs,
size)`, for `binary(kind, lhs, rhs)`, puts `rhs` in `lhs` and a size in
`rhs`.

## Implicit parameters

A parameter marked `implicit` is filled, where a call leaves it out, from
the caller's implicit of the same name: one of the caller's own implicit
parameters, or an `implicit val` or `implicit var` in scope. What a
function needs is still said in its signature; what is not written again
is the same name at every call that only passes it on. An implicit
`&var` is lent as an argument is, and a shared one shared, so the borrow
rules see the call as if it were written; it may always be passed by
name:

```wip,run
struct Dice {
    next: i64
}

extend Dice {
    var fn roll(): i64 = {
        self.next = (self.next * 7 + 3) % 10
        return self.next
    }
}

fn twice(implicit dice: &var Dice): i64 = dice.roll() + dice.roll()

// Only passes it on: the calls write nothing for it.
fn round(implicit dice: &var Dice): i64 = twice() + twice()

fn main() = {
    implicit var dice = Dice(next: 1)
    val first = round()
    var other = Dice(next: 1)
    assert(round(dice: other) == first, "given by name")
}
```

- **By name and type.** An implicit is found by its name, and must then
  be of the type the parameter takes. Two implicits of one type do not
  collide, and a reader looking for where `dice` comes from looks for
  `dice`.
- **Only implicits fill implicits.** An ordinary variable of the name is
  not used, so that declaring one never changes what an unrelated call
  receives. Where nothing implicit has the name, the call is refused
  (E0455), with the two ways to declare one; but a `Location`, below, is
  filled with the place of the call.
- **Implicit parameters come after the others,** and are a reference, `&`
  or `&var`, or plain data, copied; a value that owns memory would be
  moved out of the caller at every call, and so a type parameter taken by
  value is one that is `copy`. They have no default (E0454).
- **In generic code, filled as if written.** An implicit's type may name
  type parameters, the function's and those of the type a method extends.
  A call fills it after the arguments that say their own type, so the
  call's type arguments are inferred from the implicit found as from any
  argument; where the receiver or another argument decides them already,
  the implicit must be of the type they say. An argument told its type,
  as a number literal is, is told it by the implicit too.
- **A lambda sees the implicits where it is written,** as it captures
  anything around it, and declares none of its own. A function with
  implicit parameters is not a value (E0456): it would be called somewhere
  else and filled from there, where a lambda that calls it, `(x) =>
  f(x)`, is filled where it is written.
- **An interface's method says its implicits,** and a call through the
  interface, a constraint, a `&dyn` or the type fills what it says. An
  implementation declares those it uses, by the interface's name and type,
  and may leave out the rest; what it leaves out, its body cannot name, so
  its signature still says what it reads.
- **`implicit` is a word only there,** before a parameter and before
  `val` or `var`. Elsewhere it is a name.

A view that never starts a timer leaves out the context its interface
passes, and one that does declares it and hands it on with nothing
written:

```wip,run
struct Timers {
    started: i64 = 0
}

interface View {
    fn render(implicit cx: &var Timers): String
}

struct Label {
    text: String
}

struct Clock {
    seconds: i64
}

extend Label: View {
    fn render(): String = self.text.clone()
}

fn tick(implicit cx: &var Timers) = cx.started += 1

extend Clock: View {
    fn render(implicit cx: &var Timers): String = {
        tick()
        return "\(self.seconds)s"
    }
}

fn shown<V: View>(view: &V, implicit cx: &var Timers): String = view.render()

fn main() = {
    implicit var cx = Timers()
    assert(shown(Label(text: "Focus")) == "Focus")
    assert(shown(Clock(seconds: 3)) == "3s")
    assert(cx.started == 1)
}
```

```wip,run
struct Draw<G> {
    width: i64
}

struct Writer<G> {
    scale: i64
}

extend Writer<G> {
    // `G` is the receiver's, and `draws` is checked against it.
    fn drawn(text: str, implicit draws: &var Vec<Draw<G>>) = {
        draws.push(Draw(width: text.len() * self.scale))
    }
}

// `G` is decided by the implicit alone.
fn line<G>(text: str, implicit draws: &var Vec<Draw<G>>) = {
    draws.push(Draw(width: text.len()))
}

fn page<G>(writer: &Writer<G>, implicit draws: &var Vec<Draw<G>>) = {
    line("title")
    writer.drawn("body")
}

fn main() = {
    implicit var draws: Vec<Draw<bool>> = Vec()
    val writer: Writer<bool> = Writer(scale: 2)
    page(writer)
    assert(draws.len() == 2 && draws[0].width + draws[1].width == 13)
}
```

```wip,error=E0455
struct Log {
    lines: i64
}

fn say(text: str, implicit log: &Log): i64 = log.lines + text.len()

fn main() = {
    val log = Log(lines: 0)
    say("not implicit, so not used")
}
```

### The caller's place

The prelude's `Location` is a place in a program: its `line` and
`column`, its `file()`, as a panic names it, and the `function()` it is
in, named as a panic's trace names it. Its text is `file:line:column`.
Its file and function are numbers into a table of names the program
holds, so a `Location` means something only in the program that made
it: written to a file and read by another, it names nothing.
An implicit parameter of type `Location`
is found by its name first, as any implicit is; where nothing of its name
is, it is filled with the place of the call, where the call's name is
written. So a function that takes one knows where it was called from, and
one that calls another hands its own on, so that the place is the first
call into the chain. `panic(message, at: place)` reports the place given
rather than its own:

```wip,run
fn expectEqual(actual: i64, expected: i64, implicit at: Location) = {
    if actual != expected then
        panic("expected \(expected), found \(actual)", at:)
}

// Hands its caller's place on, without a word.
fn expectZero(value: i64, implicit at: Location) = expectEqual(value, 0)

fn whereFrom(implicit at: Location): Location = at

fn main() = {
    expectZero(0)
    val here = whereFrom()
    assert(here.line == 13 && here.function() == "main")
    // Given by name, as any implicit may be.
    assert(whereFrom(at: here) == here)
}
```

A `Location` is plain data, kept wherever a number is: in a struct, a
`Vec` or a map's key, copied, and compared and hashed by the place it
names. What its file and its function answer is the program's own text,
which lasts as long as the program and holds nothing of the `Location`,
so it outlives it. Only the compiler makes one; its file and its
function are numbers into the program's table of names, which a program
cannot write:

```wip,run
import std::collections::{Map}

struct Made {
    name: String
    at: Location
}

fn made(name: str, implicit at: Location): Made = Made(
    name: name.toString(),
    at:,
)

fn fileOf(made: Made): str = made.at.file()

fn main() = {
    val first = made("first")
    val again: Vec<Made> = [made("second"), made("third")]
    var seen: Map<Location, String> = Map()
    seen.put(first.at, first.name.clone())
    assert(seen.get(first.at).isSome() && first.at != again[0].at)
    assert(fileOf(first).endsWith(".wip"))
}
```

A failed `expectZero` would panic at the line in `main` that called it,
not at the `panic`. Only `Location` is filled so: the place of the call is
the one value a reader always knows, since it is where the reader is
looking. A function that takes one, as any function with implicit
parameters, is not a value (E0456).

## A list in braces after the call

A function may declare a second list of parameters, after the first, that
holds one parameter: a call gives it a list in braces after the call's
parentheses, one element a line, as a tree of views or a menu's items is
written. The declaration is written as the call is, the parameter after
the others:

```wip,run
struct Node {
    name: String
    children: Vec<Node>
}

fn column(gap: i64 = 0)(children: Vec<Node> = Vec()): Node = Node(
    name: "column \(gap)",
    children:,
)

fn row()(children: Vec<Node> = Vec()): Node = Node(name: "row", children:)

fn text(name: str): Node = Node(name:, children: Vec())

fn main() = {
    val done = 2
    val tags = ["home", "work"]
    val page = column(gap: 8) {
        text("Today")
        row { text("\(done) done"), text("1 left") }
        val count = tags.len()
        text("\(count) tags")
        for tag in tags do
            yield text(tag)
        if done > 1 then yield text("well done")
    }
    assert(page.children.len() == 6)
    assert(page.children[1].children.len() == 2)
    assert(row().children.isEmpty())
}
```

- **The elements are a list literal's:** values, a `for` or an `if` that
  yields, and a block that yields, `{ val n = count(); yield text("\(n)")
  }`. They are separated by line breaks, or by `,` where two share a
  line.
- **A `val` line names a value for the lines below it,** worked out in
  its place among the elements, `val count = items.len()`, then
  `text("\(count) items")`. An element follows it; any other statement
  among them, a `var` or an assignment among them, is refused (E0506),
  and goes before the call. A line that begins with `-` is an
  element of its own; one that begins with `.` continues the element
  above it, so variants are written on one line, `{ .Light, .Dark }`.
- **After the parentheses, or after the name alone.** The braces stand on
  the line of the call's `)`, or after a function's name or path where it
  is given nothing else, `row { … }`, and with type arguments,
  `listOf<i64> { 1, 2 }`. A method keeps its parentheses, `menu.add() {
  … }`. A chain may follow the `}`: `row { a }.children.len()`.
- **One form.** A list literal given to the second list's parameter in the
  parentheses is refused, with a fix that writes it in braces (E0508); a
  list that is not a literal is given there, by name or by position,
  `column(gap: 8, children: built)`. Where the parameter's default is the
  empty list, a call that gives it none leaves the braces out, and `row
  {}` is refused, with a fix that writes `row()` (E0510); where it has no
  default, `{}` is the empty list.
- **In a condition, in parentheses.** A condition's `{` begins its block,
  so a call given braces is put in parentheses there, `if (row { a
  }).isEmpty() {`, or stands inside a call's, `if isEmpty(row { a }) {`.
  Braces followed on their line by `.`, `if row { a }.isEmpty() {`, are
  refused with a fix that adds the parentheses (E0511).
- **The second list holds one parameter,** not an implicit and not `...`,
  of any type, and its type as declared says what the braces hold: a
  list's elements for a `Vec`, an `own<[T]>` or an array, one lambda for
  a function, and one value for anything else (below), an `Option` held
  as what it holds; a C function has none (E0509). A function that declares none takes no
  braces, nor does a value of a function type, whose type has one list
  (E0507); a struct is built with a call, and braces after its name are
  refused as a struct written with braces is (E0133).
- **One function, one call.** The second list is not a second call: the
  parameter's place is after the first list's others and before its
  implicits, so a function taken as a value is called with every argument
  in its parentheses, `f(8, rows)`. A second pair of parentheses after a
  call that gives the parameter nothing, `column(gap: 8)(rows)`, is
  refused, with a fix that names it in the first, `column(gap: 8,
  children: rows)` (E0513); where the call answers a function, the pair
  calls it, as any call's answer is called.
- **An interface's method says it,** and its implementations declare the
  same parameter in their second list (E0341), so a call through the
  interface, a constraint or a `&dyn` is written as the interface says.

```wip,error=E0506
fn sum()(xs: Vec<i64>): i64 = xs.len()

fn main() = {
    val n = sum {
        var first = 1
        first
    }
}
```

```wip,error=E0508
fn sum()(xs: Vec<i64>): i64 = xs.len()

fn main() = {
    val n = sum(xs: [1, 2])
}
```

```wip,error=E0513
fn column(gap: i64 = 0)(children: Vec<i64> = Vec()): i64 = gap + children.len()

fn main() = {
    val rows: Vec<i64> = [1, 2]
    val n = column(gap: 8)(rows)
}
```

### A lambda in braces

Where the second list's parameter is a function, the braces hold the
lambda: its head ends the brace's line, and the rest of the braces is its
body, a block's statements without braces of their own. A scope a
function opens, work it runs elsewhere and a handler read as the blocks
they are:

```wip,run
struct Counter {
    value: i64
}

extend Counter {
    var fn with<R>()(body: &var (value: &var i64) => R): R = body(self.value)
}

fn each(items: &[i64])(work: &var (item: i64) => void) = {
    for i in items do
        work(i)
}

fn measure(name: str)(by: Option<(n: i64) => i64> = .None): i64 = match by {
    .Some(h) => h(name.len())
    .None => -1
}

fn main() = {
    var counter = Counter(value: 2)
    val next = counter.with() { (value) =>
        value += 1
        return value * 10
    }
    assert(next == 30 && counter.value == 3)
    var total = 0
    each([1, 2, 3]) { (item) => // one at a time
        total += item
    }
    assert(total == 6)
    assert(measure("abc") { (n) => n * 2 } == 6)
    assert(measure("abc") == -1)
}
```

- **The head says a function begins,** `(value) =>`, or `own () =>`, or
  with its result's type, `(x): i64 =>`, a comment allowed after it; a
  lambda of no parameters keeps it, `() =>`. The parser reads it by the
  line, with no types.
- **`return` and `?` leave the lambda,** not the function around the
  call, as they do in a lambda written in the parentheses; `break` and
  `continue` reach no loop outside it.
- **On one line,** `{ (n) => n * 2 }` is a list of one lambda,
  which a function takes as the lambda; `wip fmt` writes it so where its
  body is one expression that fits, and breaks after the head where it
  does not.
- **One form.** The lambda has no braces of its own, `{ (x) => {`, which
  is refused with a fix that takes them away; a named function, empty
  braces or two lambdas are refused too (E0514), and a named function is
  given in the parentheses, `each(items, work: show)`. A lambda written
  in the parentheses is refused, with a fix that moves it into the braces
  (E0508). A head that ends the brace's line where the parameter is a
  list makes the braces a body, and is refused (E0514): an element that
  is a lambda stands on the line after the `{`.
- **An `Option` of a function** takes the lambda as its `.Some`; leaving
  the braces out takes the default, `.None`.

```wip,error=E0514
fn each(items: &[i64])(work: &var (item: i64) => void) = {
    for i in items do
        work(i)
}

fn main() = {
    var total = 0
    each([1, 2]) { (item) => { total += item } }
}
```

### One value in braces

Where the second list's parameter is of any other type, a child, a layer,
the content a call wraps, the braces hold its one value: `val` lines, and
then one expression, an `if` with an `else` or a `match`.

```wip,run
struct Node {
    name: String
}

fn text(name: str): Node = Node(name:)

fn floating(attachTo: i64)(child: Node): String = "\(attachTo): \(child.name)"

fn badge()(child: Option<Node> = .None): String = match child {
    .Some(c) => c.name.clone()
    .None => "none"
}

fn wrap<T>()(value: T): T = value

fn main() = {
    val menu = text("menu")
    assert(floating(attachTo: 7) { menu } == "7: menu")
    val tip = floating(attachTo: 2) {
        val count = 3
        if count > 1 then text("\(count) items") else text("one item")
    }
    assert(tip == "2: 3 items")
    assert(badge { text("new") } == "new")
    assert(badge() == "none")
    assert(wrap { 5 } == 5)
    assert(wrap { (n: i64) => n + 1 }(2) == 3)
}
```

- **The declared type decides,** not the argument's: a parameter declared
  `T` takes one value even where a call makes `T` a list, and a lambda,
  written as a lambda in braces is, where it makes `T` a function.
- **One spelling.** The value is given in the braces whatever it is, a
  name, a call or a literal, and never in the parentheses, where it is
  refused, with a fix that writes it in the braces (E0508); so the call
  does not change when `self.menu` becomes `self.menu()`.
- **Exactly one value.** Two values, none, a `for`, an `if` without an
  `else` and a block that yields, which give none or many, are refused
  (E0514); `{}` too, whether the parameter has a default, taken by
  leaving the braces out, or has none.
- **An `Option`** takes the value as its `.Some`; leaving the braces out
  takes the default.
- **For what the call is about.** The form suits a parameter that is the
  call's content; an ordinary argument, a message to log or a count, reads
  better in the parentheses, where its name says what it is.

```wip,error=E0514
struct Node {
    name: i64
}

fn floating(attachTo: i64)(child: Node): i64 = attachTo

fn main() = {
    val names = [1, 2]
    val n = floating(attachTo: 1) {
        for name in names do
            yield Node(name:)
    }
}
```

## Methods

Methods are declared in the type's own body or in an `extend` block for it;
both may stand anywhere in the module that declares the type. The word
before `fn` says what the method does with `self`:

| Written | `self` is | For |
|---|---|---|
| `fn` | `&Self` | reading |
| `var fn` | `&var Self` | changing what it holds |
| `move fn` | `Self` | taking the value apart |
| `static fn` | nothing | making one, or anything that needs no value |
| `lend fn` | both, in turn | lending a place inside it ([page 7](07-references.md)) |

```wip,run
struct Counter {
    count: i64
    step: i64
}

extend Counter {
    static fn by(step: i64): Counter = Counter(count: 0, step:)

    fn count(): i64 = self.count

    var fn advance() = {
        self.count += self.step
    }

    move fn total(): i64 = self.count
}

fn main() = {
    var counter = Counter::by(3)
    counter.advance()
    counter.advance()
    assert(counter.count() == 6)
    assert(counter.total() == 6)
}
```

A method is called with a dot; a `static fn` is called through the type,
`Counter::by(3)`. A method may be `pub`, which exports it from the module
as any other name is exported.

Where the type is expected, as it is of a field, an argument or a `val`
with its type said, a `static fn` that answers the type is called with a
leading dot, the type's name left out, as a variant is written
([page 1](01-types.md#enums)): `.by(3)` is `Counter::by(3)` where a
`Counter` is expected. A generic type's arguments are the type expected's,
and of several functions of a name, as an interface's implementations
give, the arguments choose, as they do for `Type::name(…)`. A method, a
function that answers another type, and a name the type does not have are
refused; so is the function without its call, which `Counter::by` names:

```wip,run
struct Counter {
    count: i64 = 0
    step: i64 = 1

    static fn by(step: i64): Counter = Counter(step:)
}

struct Clocks {
    fast: Counter
    slow: Counter
}

fn main() = {
    val clocks = Clocks(fast: .by(3), slow: .by(1))
    var sizes: Vec<i64> = .withCapacity(8)
    sizes.push(clocks.fast.step)
    assert(clocks.slow.step == 1 && sizes == [3])
}
```

A field and a method may share a name, as `count` does here: `counter.count`
reads the field, and `counter.count()` calls the method. A field that holds
a function is called as a method is, so it may not share a method's name.

A `var fn` changes the place it is called on, which must be one that can be
written: a `var`, or one behind a `&var`. It may also be called on a value
made where it is called, such as what a call answers. That value is lent
`&var` for the call and ends with its statement, so what the method changed
goes with it, and what it answers is what is wanted:

```wip,run
fn main() = {
    val text = "first\nsecond"
    // An iterator made to be asked for one value needs no name.
    assert(text.lines().next() == "first")
    assert(Vec::of([1, 2, 3]).pop() == 3)
}
```

## Functions that yield

A function that answers `Iterator<T>` and hands its values over with
`yield` is a generator: calling it runs nothing, and each value is made
as it is asked for. [Page 4](04-expressions.md#generators)
has how it works.

Its type has no name, so it is walked or handed on where it is made. A
function of a module may name it, `as Name` after the result, and the
name is then a type as a struct's is: a field, a result or an argument
may be one, and another module imports it. Its type parameters are the
function's, in order; it is made only by calling the function, and is a
view where what it holds borrows, a `str` or a reference, so a struct
that keeps one is a `view struct` (E0466 where a name names nothing):

```wip,run
fn pieces(text: str, separator: str): Iterator<str> as Pieces = {
    var at = 0
    while true {
        val rest = text[at..text.len()]
        val .Some(offset) = rest.indexOf(separator) else {
            yield rest
            return
        }
        at += offset + separator.len()
        yield rest[0..offset]
    }
}

view struct Fields {
    parts: Pieces
    read: i64
}

extend Fields {
    var fn next(): Option<str> = {
        self.read += 1
        return self.parts.next()
    }
}

fn main() = {
    var fields = Fields(parts: pieces("a,b", ","), read: 0)
    assert(fields.next() == "a" && fields.next() == "b")
    assert(fields.next().isNone() && fields.read == 3)
}
```

## Functions as values

There are five ways to hand code to a function, and they differ in what the
code may carry with it:

| Written | Is | May capture |
|---|---|---|
| `(x: i64) => i64` | a function value: code alone | nothing |
| `&(x: i64) => i64` | a closure, lent for the call | what is around it, to read |
| `&var (x: i64) => i64` | a closure, lent for the call | what is around it, to read and change |
| `own<(x: i64) => i64>` | a closure that owns what it captured | its own copies, to read, and outlives the call |
| `own<var (x: i64) => i64>` | a closure that owns what it captured | its own copies, to read and change, from one call to the next |

A lambda is written `(x) => body`, and its parameter types come from what is
expected of it:

```wip,run
fn applied(value: i64, f: (x: i64) => i64): i64 = f(value)
fn appliedTo(value: i64, f: &(x: i64) => i64): i64 = f(value)

fn twice(x: i64): i64 = x * 2

fn main() = {
    // A function's name is a value; so is a lambda that captures nothing.
    assert(applied(21, twice) == 42)
    assert(applied(21, (x) => x + 1) == 22)

    val step = 10
    // A lambda that uses `step` is a closure, and the parameter says so.
    assert(appliedTo(1, (x) => x + step) == 11)
}
```

A type's function is a value too, written through the type, `Type::name`,
as a function of a module is by its name. A `static fn` is the function it
is; a method takes its receiver as its first parameter — `&Self`, `&var
Self` or `Self`, as it declares — so the value is called as the method is
called through its type:

```wip,run
struct Shape {
    side: i64

    fn area(): i64 = self.side * self.side
}

fn main() = {
    val shapes = [Shape(side: 2), Shape(side: 3)]
    assert(shapes.map(Shape::area) == [4, 9])
    val area: (shape: &Shape) => i64 = Shape::area
    assert(area(shapes[1]) == 9)
    val build: (text: str) => String = String::of
    assert(build("bc") == "bc")
}
```

So is a variant of one field, the function from its field to its enum,
`mapErr(HttpError::Io)` ([page 1](01-types.md#enums)); and so is a
projection that takes one reference, of a function type that lends a
place, `(s: &var Settings) => &var bool`, whose call is the place it
lends; a lambda whose body lends, `(s) => lend s.darkMode`; and a field's
path, `.darkMode`, which is that lambda written short
([page 7](07-references.md#a-function-value-that-lends-a-place)).

A lambda that only calls a function with its parameters, in their order,
each as it is or with the `&` that lends what it refers to, says no more
than the function's name, and is a warning whose fix writes the name in
its place (E0478, which `wip fix` applies). The fix is offered where the
name is a value of the lambda's type, and so takes its type arguments as
the call did: not where a parameter is of another type than the
function's, nor for a function that is not a value, nor where the lambda
writes its types. A method of the parameter, `(o) => o.isNone()`, is left
as it is: the lambda says what is asked of the value, where
`Option::isNone` would name a type it did not need to:

```wip,run
struct Shape {
    side: i64

    fn area(): i64 = self.side * self.side
}

fn doubled(x: i64): i64 = x * 2

fn main() = {
    val shapes = [Shape(side: 2), Shape(side: 3)]
    // Rather than `shapes.map((shape) => Shape::area(shape))`.
    assert(shapes.map(Shape::area) == [4, 9])
    // Rather than `.map((x) => doubled(x))`.
    assert([1, 2].copies().map(doubled).toVec() == [2, 4])
}
```

A generic type's arguments come from the type expected, as a generic
function's do, and where a type has one function of the name for each of
two interfaces, `Meters::from`, the type expected says which. `x.name` is
not a value, since it would hold `x`; and a projection, an `@inline`
function, and one the compiler writes where it is called, as `str::len`,
are not values either. Where one is wanted, a lambda that calls it stands
in for it:

```wip,error=E0337
struct Grid {
    cells: [i64; 4]

    fn total(): i64 = self.cells[0] + self.cells[1]
}

fn main() = {
    val grid = Grid(cells: [1, 2, 3, 4])
    val bound = grid.total
}
```

A parameter that is not used is written `_`, in a lambda, a function or a
function type, as many times as there are such parameters; it is passed,
and nothing can name it. One that is named and never read is a warning
whose fix is the `_`, where nothing calls it by its name ([page
12](12-tools.md#what-is-never-used)):

```wip,run
fn first(a: i64, _: i64): i64 = a

fn main() = {
    val failed: Result<i64, str> = .Err("no")
    assert(failed.unwrapOrElse((_) => 7) == 7)
    assert(first(1, 2) == 1)
}
```

What a lambda answers is what is expected of it, where something is; where
nothing is — the `R` of a generic function — it is what the lambda first
`return`s, or else its body's value, and a `?` before that is checked once
it is said ([page 9](09-errors.md)):

```wip,run
fn apply<R>(f: &() => R): R = f()

fn main() = {
    val size = apply(() => {
        val sides = 4
        return sides * 2
    })
    assert(size == 8)
}
```

A closure written in a closure captures what the one around it captured,
and one written in a method captures `self` as any other name.

A closure lent as `&var (…) => R` holds a `&var` to what it writes, and a
`&` to what it only reads. What it captures is checked as the call's
arguments are, so two closures lent to one call may both read a variable,
and only one may write it:

```wip,run
fn both(first: &var () => i64, second: &var () => i64): i64 = first() + second()

fn main() = {
    val step = 10
    var ran = 0
    var done = 0
    val total = both(
        () => {
            ran += 1
            return step
        },
        () => {
            done += 1
            return step * 2
        },
    )
    assert(total == 30 && ran == 1 && done == 1)
}
```

A lent closure, and one kept in a `val`, captures of a variable the parts
its body reaches, where it reaches the variable only through fields:
`self.handlers[row].rules` captures `self.handlers`, and nothing else of
`self`. So a callback in a method may read one field of `self` while
another is lent `&var` beside it, and two closures lent to one call may
each write a field of one struct. Of a part and a part inside it, the
outer is captured; a variable the body names whole, passing it or calling
its method, is captured whole, and so is what an owned closure captures:

```wip,run
struct Field {
    text: String = ""
    most: i64 = 2

    // The callback reads `self.most` while `self.text` is lent beside it.
    var fn typed(letter: str) = edit(self.text, (text) => {
        if text.len() < self.most then text.push(letter)
    })
}

fn edit(text: &var String, f: &var (text: &var String) => void) = f(text)

fn main() = {
    var field = Field()
    for letter in ["a", "b", "c"] do
        field.typed(letter)

    assert(field.text == "ab")
}
```

```wip,error=E0413
struct Counts {
    lines: i64 = 0
    words: i64 = 0
}

fn both(first: &var () => void, second: &var () => void) = {
    first()
    second()
}

fn main() = {
    var counts = Counts()
    both(() => counts.lines += 1, () => counts.words += 1)
    // Both write `counts.lines`.
    both(() => counts.lines += 1, () => counts.lines += 2)
}
```

What calls a closure one call at a time, in order — a slice's `map`,
`filter`, `fold`, `find` and `any`, an `Option`'s `map`, an iterator's
`fold` and `find` — takes `&var (…) => R`, so the closure may change what it
captures, `self` in a `var fn` among them. What shares one closure among
threads, `future::map`, takes `&(…) => R`, and a closure that writes is
refused there. A closure that reads goes where one that writes is taken,
since it writes nothing; not the other way round:

```wip,run
struct Interner {
    names: Vec<String>

    var fn intern(name: str): i64 = {
        self.names.push(name)
        return self.names.len() - 1
    }

    var fn ids(names: &[str]): Vec<i64> = names.map((name) => self.intern(name))
}

fn main() = {
    var interner = Interner(names: [])
    assert(interner.ids(["a", "b"]) == [0, 1])
    val first: Option<str> = "c"
    assert(first.map((name) => interner.intern(name)) == 2)
}
```

A lambda that is a `val`'s whole value is kept there, and may be called
and passed on for as long as the block goes on. What it only reads, it
reads where it is, as a view reads what it borrows, so that must not
change while the closure is still used. What it writes, it holds as a
`&var` is held, from the `val` to the closure's last use: nothing else
reads or changes it until then (E0414), and the closure is `&var (…) =>
R`, written so where its type is said:

```wip,run
fn twice(f: &var (x: i64) => void) = {
    f(1)
    f(2)
}

fn main() = {
    val names = Vec::of(["ann", "bartholomew", "cy"])
    val limit = 3
    val short = (name: &str) => name.len() <= limit
    assert(short(names[0]) && !short(names[1]))
    assert(names.items().countWhere(short) == 2)

    var seen = 0
    val note: &var (x: i64) => void = (x) => seen += x
    note(1)
    twice(note)
    assert(seen == 4)
}
```

```wip,error=E0414
fn main() = {
    var seen = 0
    val note = (x: i64) => seen += x
    note(1)
    val early = seen
    note(2)
}
```

It is the one `&var` a variable holds: a `var` holds no closure, since it
could be pointed at another while the first still held what it
captured.

A lambda that captures where a plain function value is expected is refused,
and says which name it captured. An iterator's adapter keeps the closure
it is lent, and is a view of what the closure captured: `words.filter((w)
=> w.startsWith(prefix))` borrows `prefix`, and is used while that stays
as it was, in its statement, its `val`'s block or its loop
([page 10](10-library.md)). A closure that must outlive the block it is
written in — one a struct owns, or another thread runs — is written `own`
where it captures something, since what it captured is moved to the heap:
`Future::run { own () => compute(input) }`. One that captures nothing is
an owned closure as it is written, `Future::run { () => 6 * 7 }`, and has
no
environment to allocate; `own` before it is a warning, whose fix takes it
away (E0489). A named function goes where either kind of closure is
expected, a module's or a type's, generic or not, since it captures
nothing: it is lent for a call, or owned with nothing to own. A
generic one takes its type arguments from the closure's type, as a lambda
takes its parameters' types, so `map(wrap)` for a generic `wrap` learns
what it wraps from what is mapped:

```wip,run
fn double(x: i64): i64 = x * 2

fn wrap<T>(value: T): Option<T> = Option::Some(value)

fn main() = {
    val words = "a bc".split(" ").map(String::of).toVec()
    assert(words == ["a", "bc"])
    val doubled = Vec::of([1, 2]).intoIterator().map(double).toVec()
    assert(doubled == [2, 4])
    val kept: own<(x: i64) => i64> = double
    assert(kept(21) == 42)
    val wrapped = [1, 2].copies().map(wrap).toVec()
    assert(wrapped == [.Some(1), .Some(2)])
}
```

An owned closure holds no reference, since it may outlive the call that
lent one. Plain data it names through a reference, a `for` binding, a
`match` or `is` binding, or a `&` parameter, it copies where it is made,
as it copies a local: a number, a handle, an enum or a struct of them.
What owns memory or holds a view, a `String` or a slice, is refused there,
and cloned into a local where a copy is meant. The copy is not the place,
so the closure may not change it:

```wip,run
enum Pick {
    Row(at: i64)
}

fn main() = {
    var rows = [10, 20]
    val shown: Vec<own<() => i64>> = [
        for row in rows do
            yield own () => row
    ]
    rows[0] = 11
    assert(shown[0]() == 10, "the value where the closure was made")

    val later = match Pick::Row(at: 1) {
        .Row(at) => own () => at * 2
    }
    assert(later() == 2)
}
```

An owned closure that changes what it captured is an `own<var (...) => R>`.
What it captured is its own copy, kept from one call to the next: a
count, a list moved into it, the state of the work a thread runs. Each
call changes it, so it is called only through a place that may be
written (a `var`, or a field or an element of one), as a `var fn` is,
and lent only as a `&var (...) => R`. What owns memory is moved into it,
its variable gone, and is the closure's to change; plain data is copied,
and a copy it changes is of a variable declared `var`, since that
variable is still there and a `val` never changes. An
owned closure that only reads goes where one that writes is expected, and
so does a named function, since neither changes anything; not the other
way round:

```wip,run
fn counter(): own<var () => i64> = {
    var count = 0
    return own () => {
        count += 1
        return count
    }
}

fn twice(step: &var () => i64): i64 = {
    step()
    return step()
}

fn main() = {
    var next = counter()
    assert(next() == 1 && next() == 2)
    assert(twice(next) == 4)

    // Moved in: the closure's to change, though it was a `val`.
    val names: Vec<String> = []
    var add: own<var (name: str) => i64> = own (name) => {
        names.push(name)
        return names.len()
    }
    add("ann")
    assert(add("cy") == 2)
}
```

```wip,error=E0412
fn counter(): own<var () => i64> = {
    var count = 0
    return own () => {
        count += 1
        return count
    }
}

fn main() = {
    val next = counter()
    next()
}
```

An `own<(...) => R>` reads what it captured: assigning it is refused
(E0304), and the message names the writing kind. What runs a closure it
owns, `Future::run` and `Lazy::of`, takes the writing kind, so either is
given.

A variable that holds a function value is captured as any variable is: a
closure reads it where it is, and one that writes may assign it.

```wip,run
fn each(n: i64, visit: &var (x: i64) => void) = {
    for i in 1..n + 1 do
        visit(i)
}

fn main() = {
    val scale = (x: i64) => x * 2
    var total = 0
    each(3, (x) => total += scale(x))
    assert(total == 12)
}
```

A function value is passed as it is where a function value is taken, and
is no closure: given where a closure is lent it is refused, and so is `&` or
`own` of one (E0450), which would have a closure's type, `&(…) => R` or
`own<(…) => R>`, since a closure is an environment and its code where a
function value is code alone. Where a closure is expected, a function's name
goes as it is, and a lambda that calls a value held in a variable is one:

```wip,error=E0301
fn apply(f: &(x: i64) => i64, x: i64): i64 = f(x)

fn main() = {
    val double = (x: i64) => x * 2
    assert(apply(double, 4) == 8)
}
```

```wip,error=E0450
fn double(x: i64): i64 = x * 2

fn main() = {
    val kept: own<(x: i64) => i64> = own double
}
```

The other way round, a closure is not handed to generic code as a
reference to a value. Where a generic function takes `&T` or `&var T`,
`T` is never a function type: a closure lives only as long as what it
captured, and the generic code may copy what it is lent, as `clone` does.
Behind `own<T>` it is an owned closure, which generic code may hold and
pass on, and it is refused only where the code could be taken out of it:
where `T` may be copied, or is taken or answered as a value, as `unbox`
answers it; and generic code that unboxes one inside is refused where it
unboxes, in the instance made for the closure. A closure goes where a
closure parameter is declared, and a function value goes as `T` itself:

```wip,error=E0450
fn copied<T: Clone>(value: &T): T = value.clone()

fn main() = {
    val base = 41
    val answer: own<() => i64> = own () => base + 1
    val code = copied(answer)
}
```

The same holds where the reference is the generic code's own: a walk that
lends each element, `forwards()`, `backwards()` or `indexed()`, lends a
`&T`, so a list of function values is not walked by it. A list of them is
walked by copy, `for f in fns`, or `for f in fns.copies()`:

```wip,error=E0450
fn double(x: i64): i64 = x * 2

fn main() = {
    val fns: Vec<(x: i64) => i64> = [double]
    for (i, f) in fns.indexed() do
        assert(f(i) == 0)
}
```

## Generic functions

A function may take type parameters, constrained by the interfaces its
arguments must implement. It is checked once, on
its own terms, and compiled once for each set of type arguments:

```wip,run
fn firstEqual<T: Eq>(values: &[T], wanted: &T): Option<i64> = {
    var i = 0
    while i < values.len() {
        if values[i] == wanted then
            return i

        i += 1
    }
    return .None
}

fn main() = {
    val numbers = [3, 9, 4]
    assert(firstEqual(numbers, 9) == 1)
    val words = ["a", "b"]
    assert(firstEqual(words, "c").isNone())
}
```

Type arguments are inferred from the arguments, from what the
arguments hold — a `T` from a `ptr<T>` or a `&[T]` — and from what an
argument's type implements: with `I: Iterator<(K, V)>`, an iterator that
hands out `(str, i64)` says `K` and `V`, as `Map::collect` is called with
no type written. A variable's are also inferred from the first place that
names it ([page 1](01-types.md#generic-types)): `var counts = Map()`, then
`counts.put(word, 1)`. A length parameter, `val N`, is inferred from the
length of an array given where `[T; N]` is taken: `total([1, 2, 3])` is
`total<3>`, which a call writes with a constant's name, `total<SIDE>(…)`.
Where they cannot be, they are written at the call: `firstEqual<i64>(…)`.
A generic type's static function is called through the type, and the
type's arguments are written after its name, `Pair<i64>::zero()`. The
function's own are inferred, or written after the function's name,
`Pair::of<char>(...)`, as after a method's; the type's are then inferred.
A path has one list of them, so one of the two is inferred.

```wip,run
interface Unit {
    static fn name(): str
}

struct Metres

extend Metres: Unit {
    static fn name(): str = "m"
}

struct Pair<T> {
    first: T
    second: T
}

extend Pair<T> {
    static fn of<U: copy>(a: T, b: T, tag: U): (Pair<T>, U) = (
        Pair(first: a, second: b),
        tag,
    )

    // `U` is in no parameter, so a call writes it.
    static fn measured<U: Unit>(a: T, b: T): (Pair<T>, str) = (
        Pair(first: a, second: b),
        U::name(),
    )
}

fn main() = {
    val (pair, tag) = Pair<i64>::of(1, 2, 'x')
    assert(pair.first + pair.second == 3 && tag == 'x')
    val (_, unit) = Pair::measured<Metres>(1.5, 2.5)
    assert(unit == "m")
}
```

An argument whose type is said by what is expected of it — a number
literal, a `.Variant`, a generic struct built without its type arguments
— is checked after the arguments that say their own, and is told the type
they decide. `Writer(scale: 10)` says nothing of its `G`; the draw beside
it does:

```wip,run
struct Metal {
    n: i64
}

struct Draw<G> {
    width: i64
}

struct Writer<G> {
    scale: i64
}

fn drawn<G>(writer: &Writer<G>, draw: Draw<G>): i64 = writer.scale * draw.width

fn main() = {
    val draw: Draw<Metal> = Draw(width: 3)
    assert(drawn(Writer(scale: 10), draw) == 30)
}
```

Among those, a lambda whose parameters' types name a type argument
nothing has decided yet waits for the others, which may decide it: a
lambda of no parameters says what it answers first. And a `.Variant`
given where a function is expected is found in what that function
answers, where that is known, its field then saying the type argument
for what comes after it. So a function that hands on what its work
answers reads the same whichever says the type, with the work in braces
after the call:

```wip,run
enum Event {
    Counted(n: i64)
    Saved(result: Result<i64, String>)
    Ignored
}

fn after<T>(done: &(value: T) => Event)(work: &() => T): Event = done(work())

fn main() = {
    // `() => 3` says that `T` is an `i64`, and then `(_)` is one.
    assert(after((_) => .Ignored) { () => 3 } is .Ignored)
    // `.Saved` says that `T` is a `Result<i64, String>`, so the work's
    // `.Err` needs no type of its own, and its number no `.Ok`.
    val written = 0
    val saved = after(.Saved) { () =>
        if written > 0 then written else .Err("nothing written")
    }
    assert(saved is .Saved(.Err(_)))
}
```

Two lambdas that each wait for the other are told nothing, and the type
is written at the call, `both<i64>(...)`:

```wip,error=E0349
fn both<T>(a: (x: T) => i64, b: (y: T) => i64): i64 = 0

fn main() = {
    val n = both((x) => 1, (y) => 2)
}
```

What the call's value is expected to be says them too, as a `val`'s type
does: `val numbers: Vec<i64> = json::decode(text)?`. The type expected
passes through `?` to what the `Option` or the `Result` holds, and through
a method called on the value to what that method answers, read in the
type the value is — `.unwrap()` answers a `Result<T, E>`'s `T` — where
the call's own arguments do not say. A method's own type arguments are
written after its name, `answer.read<Vec<i64>>()`:

```wip,run
import std::json
import std::json::{DecodeError}

struct Answer {
    text: String
}

extend Answer {
    fn read<T: Decode>(): Result<T, DecodeError> = json::decode(&self.text)
}

fn total(answer: &Answer): Result<i64, DecodeError> = {
    val numbers: Vec<i64> = answer.read()?
    return numbers.sum()
}

fn main() = {
    val answer = Answer(text: "[1, 2, 3]")
    assert(total(answer) == 6)
    val numbers: Vec<i64> = answer.read().unwrap()
    assert(numbers.len() == 3)
    val words = answer.read<Vec<String>>()
    assert(words.isErr())
}
```

A method that answers its receiver's type — `Self`, or the type with its
own parameters, as a builder's `move fn` that changes a field and hands
the value on — passes what is expected of it to its receiver whole, before
the receiver is checked, so it reaches the receiver's arguments as it
would without the method: the calls in a list, a variant said with a dot.
It does so through as many such methods as a chain has:

```wip,run
enum Act {
    Add
    Remove(id: i64)
}

struct Node<A> {
    children: Vec<Node<A>> = Vec()
    onPress: Option<A> = .None
    key: i64 = -1
}

extend Node<A> {
    move fn key(k: i64): Node<A> = Node(key: k, ..self)
    move fn pressable(): Node<A> = Node(..self)
}

fn row<A>(children: Vec<Node<A>> = Vec()): Node<A> = Node(children:)

fn button<A>(onPress: A): Node<A> = Node(onPress:)

// `Act` is said by the result, and reaches `button` through `key` and the list.
fn item(id: i64): Node<Act> = row(children: [
    button(onPress: .Add),
    button(onPress: .Remove(id:)).pressable(),
]).pressable().key(id)

fn main() = {
    val node = item(7)
    assert(node.key == 7 && node.children.len() == 2)
}
```

A generic function's signature may end with `assert(…)`: a fact about its
type and length parameters that its calls must meet, such as that a type
fits the room a buffer has for it. The fact reads what is known while the
program compiles — the type and length parameters, the function's and its
type's, constants, `c::sizeOf` and what else runs then — and never a
value parameter, which is known only when the call runs. It is checked
while the program compiles, once for each set of type arguments a call
gives, and a fact that does not hold is an error at that call (E0445),
naming the type arguments; through another generic, the error is at the
call that made its instance, and the generic's call is shown as the way
there. The body is still checked once, and assumes nothing of the fact.
An `assert` in a body is checked when it runs, and one at the top level
once ([page 9](09-errors.md#assert)):

```wip,run
import std::c

val ROOM: u64 = 16

fn stored<C: copy>(value: &C): u64
    assert(c::sizeOf<C>() <= ROOM, "a value fits the room") = c::sizeOf<C>()

struct Ring<val N> {
    length: i64
}

extend Ring<val N> {
    static fn new(): Ring<N>
        assert(N > 0 && (N & (N - 1)) == 0, "a power of two") = Ring(length: N)
}

fn main() = {
    assert(stored(42) == 8)
    val ring: Ring<8> = Ring::new()
    assert(ring.length == 8)
}
```

```wip,error=E0445
import std::c

fn stored<C: copy>(value: &C): u64
    assert(c::sizeOf<C>() <= 16, "a value fits the room") = c::sizeOf<C>()

fn main() = {
    val wide = stored((1, 2, 3))
}
```

## `@tailrec` and `@inline`

Two annotations say how a function is compiled:

- **`@tailrec`** — every call it makes to itself is a tail call, and each is
  compiled as a jump back to the top. A call that is not in tail position is
  an error, so a function that says it recurses in constant space does.
- **`@inline`** — every call to it is spliced into its caller, or the
  program does not compile.

```wip,run
@tailrec
fn sum(upto: i64, total: i64 = 0): i64 =
    if upto == 0 then total else sum(upto - 1, total + upto)

@inline
fn twice(n: i64): i64 = n * 2

fn main() = {
    assert(sum(100000) == 5000050000)
    assert(twice(21) == 42)
}
```

## `become`

`become f(args)` leaves the function and calls `f` in its place: the
function's frame is gone before `f` runs, and what `f` answers is answered
to the function's own caller. It stands where `return` may, followed by a
call, so two functions that call each other at the end use one frame
however deep they go:

```wip,run
fn isEven(n: u64): bool = {
    if n == 0 then
        return true

    become isOdd(n - 1)
}

fn isOdd(n: u64): bool = {
    if n == 0 then
        return false

    become isEven(n - 1)
}

fn main() = {
    assert(isEven(1_000_000) && !isOdd(1_000_000))
}
```

The call takes the frame, so it must fit in it:

- **The callee is a function called by its name** — a function, a method or
  a static function, not a closure, a function value, a `dyn` method, a C
  function or an `@inline` one — and `become` is not written in a lambda, a
  projection or a generator.
- **It takes what the function was given and answers what it answers:** its
  parameters, a method's receiver first, have the function's parameter
  types in their order, and its result is the function's.
- **Nothing of the frame is left:** no local still owns memory (E0422), no
  `defer` is waiting (E0422), and no argument refers into the frame — `&` of
  a local, or a closure lent for the call (E0421).
- **A struct, an enum, an array, a `str` or a slice is a parameter passed
  on.** Such a value is passed by the address of its place, and a place of
  the frame is gone before the call reads it (E0461); a parameter the
  function was given is in its caller's frame. An aggregate result is
  fine: it is written where the function's caller asked for its own.

A panic's calls, and a debugger's, show `isOdd` called from where `isEven`
was. `@tailrec` stays for a function's calls to itself, which it makes a
jump to its own top, with no rule on its signature.

```wip,error=E0460
fn add(n: i64, m: i64): i64 = n + m

fn one(n: i64): i64 = {
    become add(n, 1) // takes two, where `one` was given one
}
```
