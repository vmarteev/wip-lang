# 3. Functions

This page covers functions: how you declare and call them, implicit
parameters, lists passed in braces after a call, methods, generators,
functions and closures as values, generic functions, and the annotations
and the `become` keyword that control how calls are compiled.

## Declaring a function

You declare a function with `fn name(parameters): Result = body`. The
body is a single expression, usually a block. `return` gives the
function's return value, either at the end of the block or earlier. A
block's last expression is also its value ([page 4](04-expressions.md)),
so you can leave `return` off the last line; the examples on this page
write it.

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

A function that returns nothing omits the result type. A function that
never returns at all declares `never` as its result type
([page 9](09-errors.md)).

## Arguments

You can pass an argument by position or by name, or leave it to its
default value. If a parameter has a default, a call can omit it, and the
default is evaluated at each call that omits it. A default can be a
constant or code, such as `Vec()`. Named arguments can appear in any
order after the positional ones:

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

The compiler checks each name in a call against the parameter's name, so
it rejects a call that uses the wrong name instead of passing the
argument along.

If a named argument's value is a variable with the same name, you can
write the name once, followed by its colon, before a `,` or the `)`:
`area(width:, height:)` means `area(width: width, height: height)`. The
value is the name used as an expression: a local, a parameter, a captured
variable or a constant. In every other way the argument is an ordinary
named argument:

- it can appear in any order after the positional ones;
- the compiler checks it against the parameter's name and type;
- it is moved if this is the variable's last use.

The colon is what makes the argument named, so a bare variable is still a
positional argument. The shorthand adds nothing else: to pass a
reference, you still write the `&`, as in `values: &values`.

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

A reference parameter cannot have a default, since a value is not a
*place* to borrow from (E0330). A place is something you can name, borrow
and write: a variable, a field, an element, or what a reference points
to. The exception is a closure lent for the call (passed by reference for
the duration of the call), `&(…) => R` or `&var (…) => R`. Its default can
be a lambda that captures nothing, or a function's name. A call that
omits the argument passes that function, lent with nothing captured, as
an argument naming the function would. This lets a builder declare once
that an element's children are optional, when most elements have none.
In a generic function, the default is a function's name:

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

A positional argument goes to the parameter at its position, whatever
the argument is called. For `draw(width: i64, height: i64)`, the call
`draw(height, width)` puts the height in `width`, and nothing on the line
shows it. The compiler warns about this (E0361) whenever two or more
arguments are variables named like the parameters but in each other's
positions. If you mean it, name the arguments, and the warning goes away:

```wip,run
fn draw(width: i64, height: i64): i64 = width * 10 + height

fn turned(width: i64, height: i64): i64 = draw(width: height, height: width)

fn main() = {
    assert(turned(2, 3) == 32)
}
```

A variable named like a different parameter is not a swap if that
parameter receives something else, and the compiler does not report it.
For `binary(kind, lhs, rhs)`, the call `binary(.Mul, rhs, size)` puts
`rhs` in `lhs` and a size in `rhs`, with no warning.

## Implicit parameters

Implicit parameters let a function receive context without every caller
passing it along by hand. If a call omits a parameter marked `implicit`,
the compiler fills it from the caller's implicit of the same name. That
is either one of the caller's own implicit parameters, or an
`implicit val` or `implicit var` in scope.

The function's signature still declares what it needs. What you no
longer write is the same name at every call that only passes it on. An
implicit `&var` is lent as a mutable reference, as an explicit argument
would be, and an implicit `&` is lent as a shared reference, so the
borrow rules see the call as if the argument were written. You can always
pass an implicit argument by name:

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

- **By name and type.** The compiler finds an implicit by its name, and
  then requires it to have the parameter's type. Two implicits of the same
  type do not collide, and a reader looking for where `dice` comes from
  searches for `dice`.
- **Only implicits fill implicit parameters.** An ordinary variable with
  the same name is not used, so declaring one never changes what an
  unrelated call receives. If nothing implicit has the name, the compiler
  rejects the call (E0455) and shows the two ways to declare one. The
  exception is a `Location` parameter, described below, which is filled
  with the location of the call.
- **Implicit parameters come after the others.** Each is a reference
  (`&` or `&var`) or plain data, which is copied. Plain data is a value
  that owns no memory, such as a number or a struct of numbers. A value
  that owns memory would be moved out of the caller at every call, so a
  type parameter taken by value must be `copy`. Implicit parameters
  cannot have a default (E0454).
- **In generic code, an implicit is filled as if it were written.** An
  implicit's type can name type parameters: the function's own, and those
  of the type a method extends. A call fills the implicit after the
  arguments whose types are known on their own, so the call's type
  arguments are inferred from the implicit it finds, as from any argument.
  If the receiver or another argument already decides them, the implicit
  must have the type they specify. An argument whose type comes from
  context, such as a number literal, also takes its type from the
  implicit.
- **A lambda sees the implicits in scope where it is written,** as it
  captures anything around it, and it declares none of its own. A
  function with implicit parameters cannot be used as a value (E0456): it
  would be called somewhere else and filled from there. A lambda that
  calls it, `(x) => f(x)`, is filled where the lambda is written.
- **An interface method declares its implicit parameters,** and a call
  through the interface (through a constraint, a `&dyn` or the type)
  fills the ones the interface declares. An implementation declares the
  implicits it uses, with the interface's names and types, and can omit
  the rest. Its body cannot name an implicit it omits, so its signature
  still shows what it reads.
- **`implicit` is a keyword only in those positions:** before a
  parameter, and before `val` or `var`. Elsewhere it is an ordinary name.

In the next example, a `View` that never starts a timer omits the context
its interface passes. A `View` that does start one declares the context
and passes it on without writing anything:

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

Implicits work the same way in generic code, where they can decide a
type argument:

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

An ordinary variable never fills an implicit parameter:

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

An implicit parameter of type `Location` gives a function the place in
the source it was called from, which is useful in assertions and error
reports.

The prelude's `Location` is a position in a program: its `line` and
`column`, its `file()` as a panic names it, and the `function()` it is
in, named as a panic's stack trace names it. Its text form is
`file:line:column`. Its file and function are indexes into a table of
names that the program holds, so a `Location` is meaningful only in the
program that created it. Written to a file and read by another program,
it names nothing.

The compiler looks up an implicit `Location` parameter by name first, as
it does any implicit. If nothing of that name is in scope, it fills the
parameter with the place of the call, where the call's name is written.
So a function that takes a `Location` knows where it was called from. A
function that takes one and calls another passes its own on, so the
place is that of the first call into the chain. `panic(message, at: place)`
reports the given place instead of its own:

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

A `Location` is plain data, so you can store it wherever you can store a
number: in a struct, in a `Vec` or as a map's key. It is copied, and it
is compared and hashed by the place it names. The text that its file and
function return is the program's own text, which lasts as long as the
program and does not depend on the `Location`, so it outlives the
`Location`. Only the compiler creates a `Location`: its file and function
are indexes into the program's table of names, which a program cannot
write:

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
not at the `panic`. Only `Location` is filled this way, because the place
of the call is the one value a reader always knows: it is where the
reader is looking. Like any function with implicit parameters, a function
that takes a `Location` cannot be used as a value (E0456).

## A list in braces after the call

Code that builds a tree, such as a tree of user-interface views or a
menu's items, reads best with one child per line. For this, a function
can declare a second parameter list, after the first, that holds a single
parameter. A call passes that parameter as a list in braces after the
call's parentheses, one element per line. The declaration looks like the
call, with the parameter after the others:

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

- **The elements are those of a list literal:** values, a `for` or an
  `if` that yields, and a block that yields,
  `{ val n = count(); yield text("\(n)") }`. Line breaks separate them, or
  a `,` where two share a line.
- **A `val` line names a value for the lines below it.** It is evaluated
  at its position among the elements: `val count = items.len()`, then
  `text("\(count) items")`. An element must follow it. The compiler
  rejects any other statement among the elements, such as a `var` or an
  assignment (E0506); move it before the call. A line that begins with
  `-` is an element of its own. A line that begins with `.` continues the
  element above it, so you write variants on one line, `{ .Light, .Dark }`.
- **The braces follow the parentheses, or the name alone.** They go on
  the line of the call's `)`, or directly after a function's name or path
  when the call passes nothing else, `row { … }`, also with type
  arguments, `listOf<i64> { 1, 2 }`. A method call keeps its parentheses:
  `menu.add() { … }`. A chain can follow the `}`:
  `row { a }.children.len()`.
- **There is one form.** The compiler rejects a list literal passed to
  the second list's parameter inside the parentheses, and offers a fix
  that writes it in braces (E0508). A list that is not a literal goes in
  the parentheses, by name or by position:
  `column(gap: 8, children: built)`. If the parameter's default is the
  empty list, a call that passes no elements leaves the braces out: the
  compiler rejects `row {}` and offers a fix that writes `row()` (E0510).
  If the parameter has no default, `{}` is the empty list.
- **In a condition, the call goes in parentheses.** A condition's `{`
  begins its block, so a call with braces goes in parentheses there,
  `if (row { a }).isEmpty() {`, or inside another call's parentheses,
  `if isEmpty(row { a }) {`. The compiler rejects braces followed on
  their line by `.`, as in `if row { a }.isEmpty() {`, and offers a fix
  that adds the parentheses (E0511).
- **The second list holds one parameter.** It cannot be an implicit
  parameter or `...`, but it can have any type. Its declared type
  determines what the braces hold:
  - a list's elements, for a `Vec`, an `own<[T]>` or an array;
  - one lambda, for a function;
  - one value, for anything else (see below);
  - for an `Option`, what the `Option` holds.

  A C function cannot have a second list (E0509). A function that
  declares no second list takes no braces, and neither does a value of a
  function type, whose type has one list (E0507). You create a struct with
  a call, and the compiler rejects braces after a struct's name, as it
  rejects a struct written with braces (E0133).
- **One function, one call.** The second list is not a second call. The
  parameter's position is after the first list's other parameters and
  before its implicit ones, so when you call the function as a value, you
  pass every argument in its parentheses: `f(8, rows)`. The compiler
  rejects a second pair of parentheses after a call that passes the
  parameter nothing, `column(gap: 8)(rows)`, and offers a fix that names
  the argument in the first pair, `column(gap: 8, children: rows)`
  (E0513). If the call returns a function, the second pair calls it, as it
  would call any call's return value.
- **An interface method declares the second list,** and its
  implementations must declare the same parameter in theirs (E0341). A
  call through the interface, a constraint or a `&dyn` is then written as
  the interface declares.

The compiler rejects a statement other than `val` among the elements
(E0506), a list literal in the parentheses (E0508), and a second pair of
parentheses (E0513):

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

If the second list's parameter is a function, the braces hold a lambda.
The lambda's head ends the line of the opening brace, and the rest of the
braces is its body: a block's statements, without braces of their own.
This way, a scope that a function opens, work that it runs elsewhere, and
a handler all read as the blocks they are:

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

- **The head shows that a function begins:** `(value) =>`, `own () =>`,
  or with a result type, `(x): i64 =>`. A comment may follow it. A lambda
  with no parameters keeps its head, `() =>`. The parser recognizes the
  head by its line, without types.
- **`return` and `?` leave the lambda,** not the function around the
  call, as they do in a lambda written in the parentheses. `break` and
  `continue` cannot reach a loop outside it.
- **On one line,** `{ (n) => n * 2 }` is a list of one lambda, which a
  function receives as the lambda. `wip fmt` writes it this way when its
  body is one expression that fits, and breaks the line after the head
  when it does not.
- **There is one form.** The compiler rejects a lambda with braces of its
  own, `{ (x) => {`, and offers a fix that removes them. It also rejects
  a named function, empty braces and two lambdas (E0514); pass a named
  function in the parentheses instead, `each(items, work: show)`. It
  rejects a lambda written in the parentheses, and offers a fix that moves
  it into the braces (E0508). If the parameter is a list, a head that ends
  the brace's line would make the braces a body, so the compiler rejects
  it (E0514): put an element that is a lambda on the line after the `{`.
- **An `Option` of a function** takes the lambda as its `.Some`. Leaving
  the braces out passes the default, `.None`.

Here the lambda has braces of its own, which the compiler rejects:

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

If the second list's parameter has any other type, such as a child, a
layer, or the content that a call wraps, the braces hold its single
value: any `val` lines, then one expression, which can be an `if` with an
`else` or a `match`.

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

- **The declared type decides,** not the argument's type. A parameter
  declared `T` takes one value even when a call makes `T` a list. When a
  call makes `T` a function, the parameter takes a lambda, written as in a
  lambda in braces.
- **One spelling.** The value always goes in the braces, whether it is a
  name, a call or a literal, and never in the parentheses: the compiler
  rejects it there and offers a fix that moves it into the braces (E0508).
  So the call does not change when `self.menu` becomes `self.menu()`.
- **Exactly one value.** The compiler rejects two values, no value, a
  `for`, an `if` without an `else`, and a block that yields, since these
  give none or many (E0514). It also rejects `{}`, whether the parameter
  has a default (which you get by leaving the braces out) or has none.
- **An `Option`** takes the value as its `.Some`. Leaving the braces out
  passes the default.
- **Use it for what the call is about.** The form suits a parameter that
  is the call's content. An ordinary argument, such as a message to log
  or a count, reads better in the parentheses, where its name says what
  it is.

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

Methods are functions that belong to a type. You declare them in the
type's own body or in an `extend` block for it, and either can appear
anywhere in the module that declares the type. The keyword before `fn`
declares what the method does with `self`:

| Written | `self` is | For |
|---|---|---|
| `fn` | `&Self` | reading |
| `var fn` | `&var Self` | changing what it holds |
| `move fn` | `Self` | taking the value apart |
| `static fn` | nothing | creating a value, or anything that needs no value |
| `lend fn` | both, in turn | lending out a place inside it ([page 7](07-references.md)) |

A `lend fn` defines a lending pair: two methods of one name, one that
returns a `&` to a place inside the value and one that returns a `&var`,
and the call decides which one runs.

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

You call a method with a dot, and a `static fn` through the type:
`Counter::by(3)`. A method can be `pub`, which exports it from the module
like any other name.

Among a type's own members, `Self` names the type, so `Self::by(3)` means
`Counter::by(3)`. You can reach every member that the type's name
reaches: a static function, a constant, and a variant, which you can
build, pass as a function or match. This works in a method, in a lambda
inside one, in a constant of the type and in a field's default:

```wip,run
enum Shape {
    Circle(radius: i64)
    Square(side: i64)

    static fn unit(): Self = Self::Circle(radius: 1)
}

extend Shape {
    fn grown(): Self = match self {
        Self::Circle(radius) => Self::Circle(radius: radius + 1)
        Self::Square(side) => Self::Square(side: side + 1)
    }

    fn size(): i64 = match self {
        Self::Circle(radius) => radius
        Self::Square(side) => side
    }

    static fn squares(sides: Vec<i64>): Vec<Self> = sides.copies()
        .map(Self::Square)
        .toVec()
}

fn main() = {
    assert(Shape::unit().grown().size() == 2)
    assert(Shape::squares([3, 4])[1].size() == 4)
}
```

In a generic type's block, `Self` is the type with the block's own type
arguments. In `extend Pair<T>`, `Self::of(a, b)` means
`Pair<T>::of(a, b)`, with the block's `T`. To make a `Pair` of another
type, you name the type, as in `Pair::of(1, 2)`, and the compiler infers
its type arguments as usual. `Self` takes no type arguments of its own
(E0211):

```wip,error=E0211
struct Pair<T> {
    a: T
    b: T
}

extend Pair<T> {
    static fn of(a: T, b: T): Pair<T> = Pair(a:, b:)

    fn numbers(): Pair<i64> = Self<i64>::of(1, 2)
}

fn main() = {}
```

Outside a type's methods, constants and field defaults, there is no type
for `Self` to name, and the compiler rejects it (E0336). That includes a
field's type.

If the type is expected, as it is for a field, an argument or a `val`
with a declared type, you can call a `static fn` that returns the type
with a leading dot and without the type's name, as you write an enum
variant ([page 1](01-types.md#enums)). Where a `Counter` is expected,
`.by(3)` means `Counter::by(3)`. A generic type's type arguments come
from the expected type. If the type has several functions of the name, as
implementations of different interfaces can provide, the arguments choose
among them, as they do for `Type::name(…)`. The compiler rejects a
method, a function that returns another type, and a name the type does
not have. It also rejects the function without its call (the function
itself is named `Counter::by`):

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

A field and a method can share a name, as `count` does here:
`counter.count` reads the field, and `counter.count()` calls the method.
A field that holds a function is called like a method, so it cannot share
a method's name.

A `var fn` changes the place it is called on, so that place must be
writable: a `var`, or a place behind a `&var`. You can also call a
`var fn` on a temporary value created at the call, such as a call's
return value. That value is lent as `&var` for the call and is dropped at
the end of its statement, so the changes the method made are dropped
with it, and the method's return value is what you want:

```wip,run
fn main() = {
    val text = "first\nsecond"
    // An iterator made to be asked for one value needs no name.
    assert(text.lines().next() == "first")
    assert(Vec::of([1, 2, 3]).pop() == 3)
}
```

## Functions that yield

A function that returns `Iterator<T>` and produces its values with
`yield` is a generator. Calling it runs nothing, and it produces each
value when the iterator is asked for it.
[Page 4](04-expressions.md#generators) explains how generators work.

A generator's type has no name, so you normally iterate over a generator,
or pass it on, where it is created. A function of a module can name the
type with `as Name` after the result type. The name is then a type, like a
struct's name: a field, a result or an argument can have that type, and
another module can import it. Its type parameters are the function's, in
order. Only a call to the function creates a value of the type. The type
is a view (a value that borrows) if what the generator holds borrows,
such as a `str` or a reference, so a struct that stores one must be a
`view struct`. The compiler rejects an `as Name` that names no generator
(E0466):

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

There are five ways to pass code to a function, and they differ in what
the code can carry with it:

| Written | Is | May capture |
|---|---|---|
| `(x: i64) => i64` | a function value: code alone | nothing |
| `&(x: i64) => i64` | a closure, lent for the call | what is around it, to read |
| `&var (x: i64) => i64` | a closure, lent for the call | what is around it, to read and change |
| `own<(x: i64) => i64>` | a closure that owns what it captured | its own copies, to read, and outlives the call |
| `own<var (x: i64) => i64>` | a closure that owns what it captured | its own copies, to read and change, from one call to the next |

A closure *lent* for the call is passed by reference and exists only for
the duration of the call. You write a lambda as `(x) => body`, and its
parameter types come from the type expected for it:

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

If a lambda is expected to take one tuple, you can name the tuple's
elements instead of the whole. Write one name for each element, as you
would in a `for` loop over the same values:

```wip,run
fn main() = {
    val rows = [("Kind", "file"), ("Size", "12")]
    assert(rows.any((name, value) => name == "Kind" && value == "file"))
    // `_` passes over an element.
    assert(rows.any((name, _) => name == "Size"))
    // One name is the whole tuple.
    assert(rows.any((row) => row.0 == "Size"))
}
```

The names mean what they would mean in a `match` on the tuple. If the
function lends the tuple to be written, as `&var`, assigning to a name
writes the element in place. If it gives the tuple by value, a name takes
its element:

```wip,run
fn change(pairs: &var [(str, i64)], f: &(pair: &var (str, i64)) => void) = {
    for i in 0..pairs.len() do
        f(pairs[i])
}

fn main() = {
    var counts = [("a", 1), ("bcd", 2)]
    // `count` refers to the second element of the pair in `counts`.
    change(counts, (name, count) => count += name.len())
    assert(counts[0].1 == 2 && counts[1].1 == 5)
}
```

The expected type decides which form you get, so the names have no types
of their own. It works for tuples only: the fields of a struct already
have names. A function that takes two parameters does not take a pair, so
call it from a lambda, `pairs.map((a, b) => add(a, b))`. The number of names
must match the number of elements:

```wip,error=E0349
fn main() = {
    val pairs = [(1, 2)]
    assert(pairs.any((a, b, c) => a == b))
}
```

A type's function is also a value, written through the type as
`Type::name`, as a module's function is written by its name. A
`static fn` is the function itself. A method takes its receiver as its
first parameter (`&Self`, `&var Self` or `Self`, as the method
declares), so you call the value as you would call the method through its
type:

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

These are function values too:

- an enum variant with one field, which is a function from its field to
  its enum: `mapErr(HttpError::Io)` ([page 1](01-types.md#enums));
- a projection that takes one reference. A projection is a function that
  returns a reference into one of its own reference parameters. Its type
  is a function type that lends a place, `(s: &var Settings) => &var bool`,
  and its call is the place it lends;
- a lambda whose body lends, `(s) => lend s.darkMode`;
- a field's path, `.darkMode`, which is a short way to write that lambda
  ([page 7](07-references.md#a-function-value-that-lends-a-place)).

A lambda that only calls a function with its own parameters, in order,
each passed as it is or with the `&` that lends what it refers to, adds
nothing to the function's name. The compiler warns about it (E0478), with a
fix that writes the function's name in its place, which `wip fix`
applies. The fix is offered only when the name is a value of the lambda's
type, so that it takes its type arguments as the call did. It is not
offered:

- when a parameter's type differs from the function's;
- when the lambda's names are the elements of a tuple;
- for a function that cannot be a value;
- when the lambda writes its parameter types.

A lambda that calls a method of its parameter, `(o) => o.isNone()`, is
left as it is: the lambda states what it asks of the value, while
`Option::isNone` would name a type it does not need to:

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

A generic type's type arguments come from the expected type, as a generic
function's do. If a type has one function of a name for each of two
interfaces, such as `Meters::from`, the expected type decides which one
you mean. Some functions cannot be values:

- `x.name`, since it would hold `x`;
- a projection;
- an `@inline` function;
- a function the compiler writes where it is called, such as `str::len`.

Where you need one of them as a value, use a lambda that calls it:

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

Write a parameter you do not use as `_`, in a lambda, a function or a
function type, as many times as there are such parameters. The argument
is still passed, but nothing can name it. A named parameter that is never
read gets a warning whose fix renames it to `_`, unless a call passes it
by its name ([page 12](12-tools.md#what-is-never-used)):

```wip,run
fn first(a: i64, _: i64): i64 = a

fn main() = {
    val failed: Result<i64, str> = .Err("no")
    assert(failed.unwrapOrElse((_) => 7) == 7)
    assert(first(1, 2) == 1)
}
```

A lambda's return type is the type expected of it, if something is
expected. If nothing is, as with the `R` of a generic function, the
return type is the type of the lambda's first `return`, or otherwise of
its body's value. A `?` before that point is checked once the type is
known ([page 9](09-errors.md)):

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

A closure written inside a closure captures what the outer closure
captured, and a closure written in a method captures `self` like any
other name.

A closure lent as `&var (…) => R` holds a `&var` to what it writes, and a
`&` to what it only reads. The compiler checks its captures as it checks
a call's arguments, so two closures lent to the same call can both read a
variable, but only one can write it:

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

A closure that is lent, or stored in a `val`, captures only the parts of
a variable that its body reaches, if it reaches the variable only through
fields. `self.handlers[row].rules` captures `self.handlers`, and nothing
else of `self`. So a callback in a method can read one field of `self`
while another field is lent as `&var` beside it, and two closures lent to
the same call can each write a field of one struct. If the body reaches a
part and a part inside it, the closure captures the outer part. A
variable that the body names whole, by passing it or calling its method,
is captured whole, and so is everything an owned closure captures:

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

Two closures that write the same field are still rejected:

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

A function that calls a closure one call at a time, in order, takes
`&var (…) => R`, so the closure can change what it captures, including
`self` in a `var fn`. These functions include a slice's `map`, `filter`,
`fold`, `find` and `any`, an `Option`'s `map`, and an iterator's `fold`
and `find`. A function that shares one closure among threads, such as
`future::map`, takes `&(…) => R`, and the compiler rejects a closure that
writes there. A closure that only reads can go where one that writes is
accepted, since it writes nothing, but not the other way round:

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

A lambda that is a `val`'s whole value is stored there, and you can call
it and pass it on until the end of the block. It reads what it only reads
in place, as a view reads what it borrows, so that value must not change
while the closure is still in use. It holds what it writes as a `&var` is
held, from the `val` to the closure's last use: nothing else can read or
change that value until then (E0414). Its type is `&var (…) => R`, which
is what you write if you declare its type:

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

This is the one `&var` that a variable can hold. A `var` cannot hold a
closure, since it could be reassigned to another closure while the first
still held what it captured.

The compiler rejects a lambda that captures something where a plain
function value is expected, and the error names what it captured.

An iterator adapter stores the closure it is lent, and is a view of what
the closure captured. `words.filter((w) => w.startsWith(prefix))`
borrows `prefix`, and you can use it while `prefix` stays unchanged: in
its statement, in its `val`'s block or in its loop
([page 10](10-library.md)).

A closure that must outlive the block it is written in, such as one that
a struct owns or one that another thread runs, is written with `own` if it
captures something, since what it captured moves to the heap:
`Future::run { own () => compute(input) }`. A closure that captures
nothing is an owned closure as written, `Future::run { () => 6 * 7 }`,
and has no environment to allocate. The compiler warns about an `own`
before it, with a fix that removes it (E0489).

A named function can go wherever either kind of closure is expected,
whether it is a module's or a type's, generic or not, since it captures
nothing: it is lent for a call, or owned with nothing to own. A generic
function takes its type arguments from the closure's type, as a lambda
takes its parameter types, so in `map(wrap)` a generic `wrap` learns what
it wraps from what is being mapped:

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
lent it one. If it names plain data through a reference (a `for` binding,
a `match` or `is` binding, or a `&` parameter), it copies that data when
it is created, as it copies a local. Such plain data is a number, a
handle, an enum or a struct of them. The compiler rejects this for a value
that owns memory or holds a view, such as a `String` or a slice; if you
want a copy, clone the value into a local. The copy is not the original
place, so the closure cannot change it:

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

An owned closure that changes what it captured has the type
`own<var (...) => R>`. What it captured is its own copy, kept from one
call to the next: a count, a list moved into it, or the state of the work
that a thread runs. Each call changes that state, so you can call the
closure only through a writable place (a `var`, or a field or an element
of one), as with a `var fn`, and lend it only as a `&var (...) => R`.

A captured value that owns memory is moved into the closure, its variable
can no longer be used, and the closure may change the value. Plain data
is copied, and the closure may change its copy only if the variable was
declared `var`, since that variable still exists and a `val` never
changes. An owned closure that only reads can go where one that writes is
expected, and so can a named function, since neither changes anything,
but not the other way round:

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

Calling such a closure through a `val` is rejected:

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

An `own<(...) => R>` only reads what it captured: the compiler rejects an
assignment in it (E0304), and the message names the writing kind. The
functions that run a closure they own, `Future::run` and `Lazy::of`, take
the writing kind, so you can pass either kind.

A variable that holds a function value is captured like any other
variable: a closure reads it in place, and a closure that writes can
assign it.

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

A function value is passed as it is where a function value is accepted,
and it is not a closure. The compiler rejects a function value passed
where a closure is lent. It also rejects `&` or `own` applied to a
function value (E0450), which would have a closure's type, `&(…) => R` or
`own<(…) => R>`: a closure is an environment plus its code, while a
function value is code alone. Where a closure is expected, you can pass a
function's name as it is, and a lambda that calls a function value held
in a variable is a closure:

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

In the other direction, you cannot pass a closure to generic code as a
reference to a value. Where a generic function takes `&T` or `&var T`,
`T` is never a function type: a closure lives only as long as what it
captured, and the generic code might copy what it is lent, as `clone`
does. Behind `own<T>`, `T` can be an owned closure, which generic code
can hold and pass on. The compiler rejects it only where the code could
be taken out of it: where `T` may be copied, or is taken or returned by
value, as `unbox` returns it. Generic code that unboxes one internally is
rejected where it unboxes, in the instance created for the closure. Pass
a closure where a closure parameter is declared, and a function value as
`T` itself:

```wip,error=E0450
fn copied<T: Clone>(value: &T): T = value.clone()

fn main() = {
    val base = 41
    val answer: own<() => i64> = own () => base + 1
    val code = copied(answer)
}
```

The same holds where the reference is the generic code's own. An
iteration that lends each element, `forwards()`, `backwards()` or
`indexed()`, lends a `&T`, so it cannot iterate over a list of function
values. Iterate over such a list by copy instead, with `for f in fns` or
`for f in fns.copies()`:

```wip,error=E0450
fn double(x: i64): i64 = x * 2

fn main() = {
    val fns: Vec<(x: i64) => i64> = [double]
    for (i, f) in fns.indexed() do
        assert(f(i) == 0)
}
```

## Generic functions

A function can take type parameters, constrained by the interfaces its
arguments must implement. The compiler checks a generic function once, on
its own terms, and compiles it once for each set of type arguments:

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

The compiler infers type arguments from:

- the arguments;
- what the arguments hold: a `T` from a `ptr<T>` or a `&[T]`;
- what an argument's type implements: with `I: Iterator<(K, V)>`, an
  iterator that produces `(str, i64)` determines `K` and `V`, which is why
  you can call `Map::collect` with no types written.

A variable's type arguments are also inferred from the first place that
names it ([page 1](01-types.md#generic-types)): `var counts = Map()`, then
`counts.put(word, 1)`. A length parameter, `val N`, is inferred from the
length of an array passed where `[T; N]` is taken: `total([1, 2, 3])` is
`total<3>`. A call can also write it with a constant's name,
`total<SIDE>(…)`.

When type arguments cannot be inferred, you write them at the call:
`firstEqual<i64>(…)`. You call a generic type's static function through
the type, and write the type's arguments after its name:
`Pair<i64>::zero()`. The function's own type arguments are inferred, or
written after the function's name, `Pair::of<char>(...)`, as after a
method's name; the type's arguments are then inferred. A path has only
one list of type arguments, so one of the two is always inferred.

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

Some arguments get their type from what is expected of them: a number
literal, a `.Variant`, or a generic struct created without its type
arguments. The compiler checks these after the arguments whose types are
known on their own, and gives them the types those arguments decide.
`Writer(scale: 10)` does not determine its `G`; the draw beside it does:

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

Where the other arguments decide only some of a generic struct's type
arguments, the struct is given those, and its own fields decide the
rest. In `count(Labelled(items: Vec(), label: "none"))`, the parameter
says the items are `i64`s, which `Vec()` alone cannot, and the label says
that `L` is a `str`:

```wip,run
struct Labelled<T, L> {
    items: Vec<T>
    label: L
}

fn count<L>(numbers: Labelled<i64, L>): i64 = numbers.items.len()

fn main() = {
    assert(count(Labelled(items: Vec(), label: "none")) == 0)
}
```

Among these, a lambda whose parameter types name a type argument that
nothing has decided yet waits for the other arguments, which may decide
it. A lambda with no parameters determines its return type first. A
`.Variant` passed where a function is expected is looked up in that
function's return type, if that is known, and its field then determines
the type argument for the arguments after it. So a function that passes
on what its work returns reads the same whichever argument determines the
type, with the work in braces after the call:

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

Two lambdas that each wait for the other learn nothing, and you must
write the type at the call, `both<i64>(...)`:

```wip,error=E0349
fn both<T>(a: (x: T) => i64, b: (y: T) => i64): i64 = 0

fn main() = {
    val n = both((x) => 1, (y) => 2)
}
```

The type expected of the call's value also determines type arguments, as
a `val`'s declared type does: `val numbers: Vec<i64> = json::decode(text)?`.
This applies when the call's own arguments do not determine them:

- the expected type passes through `?` to what the `Option` or the
  `Result` holds;
- it passes through a method called on the value to what that method
  returns, read in the value's type: `.unwrap()` returns a
  `Result<T, E>`'s `T`.

A method's own type arguments are written after its name:
`answer.read<Vec<i64>>()`:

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

Some methods return their receiver's type: `Self`, or the type with its
own parameters, such as a builder's `move fn` that changes a field and
passes the value on. Such a method passes the type expected of it to its
receiver whole, before the receiver is checked. The expected type
therefore reaches the receiver's arguments as it would without the
method: the calls in a list, or a variant written with a leading dot. This
works through any number of such methods in a chain:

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

## What a call requires

Some functions only make sense for some arguments: an index within a
vector, a range that is not empty. You state that demand in the
function's signature with `requires(condition)`, after the result type
and before the body. The compiler checks it at every call, before the
body runs:

```wip,run
fn twice(x: i64): i64
    requires(x > 0) = x * 2

fn floatIn(low: f64, high: f64): f64
    requires(low < high, "a float is chosen from an empty range")
    requires(low.isFinite() && high.isFinite()) = (low + high) / 2

fn main() = {
    assert(twice(4) == 8)
    assert(floatIn(1.0, 3.0) == 2.0)
}
```

Each `requires` goes on its own line, and you can write as many as you
need. `wip fmt` puts each on its own line, even where the signature would
fit with it on one. The parentheses are required. The second argument is an optional
note, as an `assert`'s is: it says what went wrong in words, and it can
read the arguments, `"\(low)..\(high) is empty"`.

A call that breaks a condition panics at the caller's line, not inside
the function, since the caller is the one to fix. The message names the
function and the condition:

```
panicked: a float is chosen from an empty range: `floatIn` requires `low < high`
  at main.wip:8:17
```

The check runs in every build, as an `assert` does, and nothing removes
it. If a check costs too much to ship, say so in the condition itself:
`requires(!DEBUG_BUILD || isSorted(values))`.

If every argument of a call is fixed as written, the compiler checks the
condition at compile time instead, and a call that breaks it does not
compile (E0517). An argument is fixed when it is made only of literals,
constants, and type or length arguments that don't depend on the
enclosing generic's parameters. A call that reads a local variable is
checked when the program runs, even if the variable never changes:

```wip,error=E0517
val SLOTS: i64 = 4

fn slot(index: i64): i64
    requires(index < SLOTS, "slot \(index) of \(SLOTS)") = index

fn main() = {
    val last = slot(SLOTS)
}
```

A call checked at compile time is not checked again when the program
runs. If the compiler can't work the condition out, because it calls C,
for example, the call is checked at run time like any other.

A condition reads the function's parameters, `self`, implicit parameters,
and parameters left to their defaults, which are filled in first. It
reads each of them through `&`, whatever the function takes them as, so a
condition cannot change what it reads: calling a `var` method on a
parameter there is an error (E0412).

A `pub` function's condition reads only what is `pub`. A caller sees the
condition in the signature and in the panic, and
must be able to read it and to test for it before the call. So a
condition written in terms of a private field is an error (E0516); a
`pub` method that says the same thing reads well instead. The note is
not held to this rule, since it only describes the failure:

```wip,error=E0516
pub struct Shelf {
    items: Vec<i64>
}

extend Shelf {
    pub fn len(): i64 = self.items.len()

    // `self.len()` would do.
    pub fn at(index: i64): i64
        requires(index < self.items.len()) = self.items[index]
}

fn main() = {}
```

A function can also be entered without a call you can see: you pass it as
a function value, C calls it through a function pointer, or C calls it
by name because it is exported with `@export("C")`. The compiler checks
the conditions there too, as the function is entered. With no call to
blame, the panic names the function's own signature:

```
panicked: twice -1: `twice` requires `x > 0`
  at main.wip:26:1
  in twice (main.wip:26)
  in apply (main.wip:29)
```

Use `requires` for what the caller must get right, stated in terms of the
arguments before any work is done. A check that comes out of the work
itself, such as a parser finding bad input, stays in the body.

An interface's method can have a `requires` too. Every implementation of
the method then has it, and every call checks it: a call of the
implementation, a call through a constraint, and a call through `&dyn`,
which names the call's own line:

```wip,run
interface Shelf {
    fn len(): i64
    fn at(index: i64): i64
        requires(index >= 0 && index < self.len())
}

struct Row {
    items: Vec<i64>
}

extend Row: Shelf {
    fn len(): i64 = self.items.len()
    fn at(index: i64): i64 = self.items[index]
}

fn second<S: Shelf>(shelf: &S): i64 = shelf.at(1)

fn main() = {
    val row = Row(items: [4, 5])
    val shelf: &dyn Shelf = &row
    assert(second(row) == 5 && shelf.at(0) == 4)
}
```

The prelude's `Sequence` states its `at` this way, so `v[i]` past the end
of a vector panics at the line of `v[i]`. A write, `v[i] = x`, is checked
the same way: the writing half of a `lend fn` requires what its reading
half does, since both lend the same place.

Some functions cannot have a `requires` (E0515). A C function's
declaration cannot, since the compiler does not call it through Wip: a
function in Wip that wraps it states what it requires. A method that
implements an interface's method cannot either. A caller through the
interface knows only what the interface asks, so the method checks
anything more in its body. Neither can `main` or a test: the program's
start and `wip test` call them, and pass them nothing to check.

### Conditions on type arguments

A generic function's `requires` can state a fact about its type and
length parameters alone, such as that a type fits the space a buffer has
for it.

- A condition that reads no value parameter is the same for every call
  with the same type arguments. The compiler checks it at compile time,
  once for each set of type arguments a call gives, and never at run
  time. A fact that does not hold is an error at that call (E0445), which
  names the type arguments. If the call comes through another generic
  function, the error is at the call that created that instance, and the
  generic function's call is shown as the way there.
- The fact can read the type and length parameters (the function's and
  its type's), constants, `c::sizeOf`, and anything else that runs at
  compile time.
- The check holds even where the call sits under an `if` that rules the
  instance out, since the instance itself is wrong. A generic function
  that guards such a call states the guard as its own `requires`, which
  moves the error to where the instance is chosen.
- The body is still checked only once, and assumes nothing from the fact.

```wip,run
import std::c

val ROOM: u64 = 16

fn stored<C: copy>(value: &C): u64
    requires(c::sizeOf<C>() <= ROOM, "a value fits the room") = c::sizeOf<C>()

struct Ring<val N> {
    length: i64
}

extend Ring<val N> {
    static fn new(): Ring<N>
        requires(N > 0 && (N & (N - 1)) == 0, "a power of 2") = Ring(length: N)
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
    requires(c::sizeOf<C>() <= 16, "a value fits the room") = c::sizeOf<C>()

fn main() = {
    val wide = stored((1, 2, 3))
}
```

An `assert` in a body is checked when it runs, and one at the top level
is checked once ([page 9](09-errors.md#assert)). An `assert` after a
signature is an error (E0465): what every call requires is written
`requires`, and `wip fix` changes the word for you.

```wip,error=E0465
fn twice(x: i64): i64
    assert(x > 0) = x * 2

fn main() = {}
```

## `@tailrec` and `@inline`

Two annotations control how a function is compiled:

- **`@tailrec`**: every call the function makes to itself must be a tail
  call, and each is compiled as a jump back to the start of the function.
  A call that is not in tail position is an error, so a function marked
  `@tailrec` is guaranteed to recurse in constant space.
- **`@inline`**: every call to the function is inlined into its caller,
  or the program does not compile.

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

`become f(args)` leaves the current function and calls `f` in its place.
The function's frame is gone before `f` runs, and `f`'s return value goes
to the function's own caller. You can write `become` wherever `return` is
allowed, followed by a call. As a result, two functions that call each
other at the end use one frame however deep the recursion goes:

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

The call reuses the frame, so it must fit in it:

- **The callee is a function called by its name:** a function, a method
  or a static function. It cannot be a closure, a function value, a `dyn`
  method, a C function or an `@inline` function. You cannot write
  `become` in a lambda, a projection or a generator.
- **The callee takes what the function was given and returns what it
  returns:** its parameters, with a method's receiver first, have the
  function's parameter types in the same order, and its result type is
  the function's.
- **Nothing of the frame remains:** no local still owns memory (E0422),
  no `defer` is pending (E0422), and no argument refers into the frame,
  such as a `&` of a local or a closure lent for the call (E0421).
- **A struct, an enum, an array, a `str` or a slice must be a parameter
  passed on.** Such a value is passed by the address of its place, and a
  place in the frame is gone before the call reads it (E0461). A
  parameter the function was given is in its caller's frame. A result of
  such an aggregate type is fine: it is written where the function's
  caller asked for its own result.

A panic's stack trace, and a debugger, show `isOdd` called from where
`isEven` was called. `@tailrec` remains for a function's calls to itself,
which it turns into a jump to the function's own start, with no
requirement on its signature.

A callee whose parameters differ from the function's is rejected:

```wip,error=E0460
fn add(n: i64, m: i64): i64 = n + m

fn one(n: i64): i64 = {
    become add(n, 1) // takes two, where `one` was given one
}
```
