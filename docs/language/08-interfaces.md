# 8. Interfaces

An interface is a set of methods a type may implement. It is how generic
code says what it needs of a type, and how a value of some unknown type is
called through a reference.

## Declaring and implementing one

```wip,run
interface Shape {
    fn area(): i64

    // A method may have a body, which a type takes unless it writes
    // its own.
    fn label(): i64 = self.area() + 100
}

struct Rect {
    width: i64
    height: i64
}

struct Circle {
    radius: i64
}

extend Rect: Shape {
    fn area(): i64 = self.width * self.height
}

extend Circle: Shape {
    fn area(): i64 = self.radius * 3
    fn label(): i64 = 1
}

fn main() = {
    val rect = Rect(width: 2, height: 3)
    assert(rect.area() == 6)
    assert(rect.label() == 106)
    assert(Circle(radius: 2).label() == 1)
}
```

An `extend Type: Interface` block holds exactly the interface's methods:
each is as visible as the interface, so none of them says `pub`. An
`extend Type` block without an interface holds methods of the type's own
([page 3](03-functions.md)).

Each method is declared as the interface declares it, with `Self` read as
the type: the same receiver, parameters and result, and the same type
parameters, asking no more of them. An implicit parameter the interface's
method declares may be left out where the implementation does not use it,
and is then not in its scope
([page 3](03-functions.md#implicit-parameters)). A call through the interface checks
only what the interface asks, so an implementation's `fn show<T: Ord>`,
where the interface's is `fn show<T>`, is refused (E0341):

```wip,error=E0341
interface Show {
    fn show<T>(x: T): i64
}

struct Plain

extend Plain: Show {
    fn show<T: Ord>(x: T): i64 = if x < x then 1 else 2
}

fn main() = {}
```

Two defaults may each be written with the other, so that a type writes
whichever is natural for it. `@oneOf` on the interface names them, and a
type that writes none of them is refused, rather than calling one from
the other until the stack runs out:

```wip,run
@oneOf(area, side)
interface Square {
    fn area(): i64 = self.side() * self.side()
    fn side(): i64 = {
        var side = 0
        while side * side < self.area() do
            side += 1

        return side
    }
}

struct Tile {
    length: i64
}

struct Plot {
    size: i64
}

extend Tile: Square {
    fn side(): i64 = self.length
}

extend Plot: Square {
    fn area(): i64 = self.size
}

fn main() = {
    assert(Tile(length: 3).area() == 9)
    assert(Plot(size: 16).side() == 4)
}
```

`@oneOf` names two of the interface's methods or more, each with a
default; an interface may say it more than once, each a group of its own.
`Text` is the prelude's: a type writes `toString` or `appendTo`
([page 4](04-expressions.md)).

## Constraints

A type parameter says which interfaces its type must implement. The code
inside may then call those methods, and nothing else:

```wip,run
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

fn counted<C: Items<i64>>(container: &C): i64 = {
    var count = 0
    for value in container.items() do
        count += value

    return count
}

fn main() = {
    val numbers = [3, 9, 4]
    assert(largest(numbers) == 9)
    assert(counted(Vec::of([1, 2, 3])) == 6)
}
```

An interface may take types of its own — `From<T>`, `Items<Item>`,
`Iterator<Item>` — and a constraint names them: `C: Items<i64>` above.
Several are joined with `+`: `<K: Hash + Eq>`.

A type may implement such an interface once for each set of its types,
`From<ParseError>` beside `From<IoError>`, and never twice for one. Two
implementations for a generic type whose types are the same for some
choice of its parameters are refused where the second is declared
(E0340), since both would be the one for that choice:

```wip,error=E0340
interface Conv<T> {
    fn conv(x: T): i64
}

struct Wrapper<T> {
    value: T
}

extend Wrapper<T>: Conv<T> {
    fn conv(x: T): i64 = 1
}

// `Wrapper<i64>` would meet `Conv<i64>` through both.
extend Wrapper<T>: Conv<i64> {
    fn conv(x: i64): i64 = 2
}

fn main() = {}
```

The choice is one for both, since each block's `T` is the type's own:
`Conv<T>` beside `Conv<Vec<T>>` is two implementations, as no
`Wrapper<X>` makes `X` and `Vec<X>` the same.

The last of an interface's types may have defaults, which may name `Self`,
the type that implements it, and the types before them: the operators'
interfaces are declared `interface Add<Rhs = Self, Out = Self>`, so
`extend Money: Add` is `Add<Money, Money>`, and so is the constraint
`T: Add`, while `extend Vec2: Multiply<f32>` scales a vector.

Every built-in number implements the operators' interfaces, each answered
by the operator itself and checked as it is, and `Zero` and `One`, what
adding and multiplying start from. `a + b` between two numbers is still
the machine's instruction; the implementations are what a type parameter
reaches, so code generic over numbers is written once:

```wip,run
fn total<T: Add + Zero + copy>(items: &[T]): T = {
    var sum = T::zero()
    for x in items do
        sum = sum + x

    return sum
}

fn main() = {
    val counts = [1, 2, 3]
    val weights = [0.5, 0.25]
    assert(total(counts) == 6 && total(weights) == 0.75)
}
```

`copy` is a constraint too, and holds for a type that is plain data:
`fn pair<T: copy>(value: T): (T, T) = (value, value)`.

## Types an implementation decides

Some of an interface's types are not for whoever names it to choose: a
container has one kind of element, and its implementation says which. The
interface marks such a type `type`, and each implementation decides it
where it names the interface, as it names any other type:

```wip,run
interface Shelf<type Book> {
    fn first(): Book
}

struct Range {
    from: i64
    to: i64
}

extend Range: Shelf<i64> {
    fn first(): i64 = self.from
}

// Any shelf: what it holds is read as `S::Book`.
fn firstOf<S: Shelf>(shelf: &S): S::Book = shelf.first()

// A shelf of numbers, pinned, so that it can be added to.
fn firstPlusOne<S: Shelf<i64>>(shelf: &S): i64 = shelf.first() + 1

fn main() = {
    val range = Range(from: 3, to: 9)
    assert(firstOf(range) == 3)
    assert(firstPlusOne(range) == 4)
    val book: Range::Book = 7
    assert(book == 7)
}
```

- **A constraint may leave it out.** `S: Shelf` asks for a shelf of
  anything; `S: Shelf<i64>` pins what it holds, positionally. So decided
  types come after the ones a constraint names (E0365).
- **It may have a default,** which an implementation that leaves it out
  decides: `interface Shows<type Action: Clone = never>`, and `extend
  Still: Shows` decides `never`. A constraint that leaves it out still
  asks for any, so `S: Shows` is any `Shows`, and the default is checked
  against the header's bound where the interface is declared. Its default
  may name `Self` and the parameters before it, as an ordinary
  parameter's may. A method written for another type than the default,
  where the type was left out, is told that it took the default (E0341).
- **It is read as `S::Book`,** wherever a type is written, by the name the
  interface gives it; a concrete type's is what its implementation says:
  `Range::Book` is `i64`, and `Chars::Item` is `char`. Where two interfaces
  a parameter is constrained by each decide a `Book`, which one `S::Book`
  means is in question, and it is refused (E0365).
- **A type implements the interface once.** It is the same implementation
  whatever it decides, so a second, deciding another type, is refused where
  it is declared (E0340): which one applies is never in question.
- **What every implementation has is said in the header.** A bound
  written on a decided type, `type Book: Clone`, is checked where each
  implementation decides the type, and is then known wherever the type is
  read: `S::Book` of an `S: Shelf` meets it, and so does a parameter that
  pins it, `B` of `S: Shelf<B>`, with nothing written beside `B`, since the
  implementation chose it and was checked. Calling the interface's methods
  through `S` asks nothing again. A bound is what a constraint on a
  parameter may be: interfaces joined by `+`, with their arguments, and
  `copy`.
- **Anything more is said of a parameter.** A constraint is written on a
  parameter, never on `S::Book`, so code that needs the element to be more
  than the header promises names it, `fn largest<I: Iterator<T>, T:
  Ord>(values: I)`, where code that only passes it on reads `I::Item`.

```wip,run
interface Shelf<type Book: Clone> {
    fn first(): Book
}

struct Titles {
    names: Vec<String>
}

extend Titles: Shelf<String> {
    fn first(): String = self.names[0].clone()
}

// Every shelf's books clone, so any shelf's may be.
fn twice<S: Shelf>(shelf: &S): (S::Book, S::Book) = {
    val book = shelf.first()
    return (book.clone(), book)
}

// Pinned, the parameter is the decided type, and clones too.
fn pinned<S: Shelf<B>, B>(shelf: &S): (B, B) = {
    val book = shelf.first()
    return (book.clone(), book)
}

fn main() = {
    val titles = Titles(names: ["Emma", "Persuasion"])
    val (a, b) = twice(titles)
    val (c, _) = pinned(titles)
    assert(a == "Emma" && b == "Emma" && c == "Emma")
}
```

An implementation whose decided type does not meet the bound is refused
where it decides it:

```wip,error=E0342
interface Shelf<type Book: Clone> {
    fn first(): Book
}

struct Owned {
    name: String
}

struct Box

extend Box: Shelf<Owned> {
    fn first(): Owned = Owned(name: "box")
}

fn main() = {}
```

```wip,error=E0340
interface Shelf<type Book> {
    fn count(): i64
}

struct Library

extend Library: Shelf<String> {
    fn count(): i64 = 0
}

extend Library: Shelf<i64> {
    fn count(): i64 = 1
}

fn main() = {}
```

The prelude's `Iterator`, `Items`, `Sequence`, `IntoIterator` and
`Index` decide their element, so what an adapter holds names only the
iterator it was made from: `it.map(f)` is a `Mapped<I, U>`, with `f`
taking an `I::Item`. `IntoIterator<type Iter: Iterator>` says that what it
answers is an iterator, so a type that answers something else is refused
where it says so.

### A method no value can reach

A method one of whose parameters has no values, once an implementation's
types are put in, cannot be called, and the implementation leaves it out.
A type with no values is `never`, or an enum with no variants, or a
reference to either. A view of nothing to do decides its actions `never`,
which the interface makes the default, and writes no `perform`:

```wip,run
interface Shows<type Action: Clone = never> {
    fn show(): str
    var fn perform(action: Action)
}

struct Still

extend Still: Shows {
    fn show(): str = "still"
}

fn shown<S: Shows>(s: &S): str = s.show()

fn main() = {
    assert(shown(Still()) == "still")
}
```

A view with actions names them, and a `perform` written for them where
they were left out is told that they took the default:

```wip,error=E0341
interface Shows<type Action: Clone = never> {
    fn show(): str
    var fn perform(action: Action)
}

enum TimerAction {
    Start
}

struct Timer

// `Action` is `never` here: `Shows<TimerAction>` was meant.
extend Timer: Shows {
    fn show(): str = "timer"
    var fn perform(action: TimerAction) = {}
}

fn main() = {}
```

- **A method that can be reached is still asked for,** so one with actions
  that leaves out `perform` is refused (E0341). What is reachable is
  decided by the implementation's own types: `extend Wrapper<A: Clone>:
  Shows<A>` writes `perform`, since an `A` may have values, though one of
  its uses is `Wrapper<never>`.
- **Left out, it is still the interface's.** A call through a constraint
  reaches what the compiler gives in its place, which panics, since only
  unchecked code makes a value of a type that has none.
- **Written, a `never` is refused** (E0347), as a parameter of `never` is
  anywhere, and so is an alias of it. A method that takes an enum with no
  variants is warned of (E0512), and `wip fix` takes it away, so the
  method has one spelling, left out.

**`never` implements an interface with no implementation written** where
the interface has a method, and each of its methods with no default takes
`self` or a `Self`: none can be called without a value of it, and it has
none. It decides `never` for each decided type, which must meet its bound
by the same rule; the interface's ordinary parameters may be anything. So
generic code may be given `never`, and is checked and compiled for it,
where it is never run:

```wip
interface Seq<type Item> {
    var fn next(): Option<Item>
}

fn first<T: Seq>(t: &var T): Option<T::Item> = t.next()

pub fn neverRuns(n: &var never) = {
    first<never>(n)
    assert(n.clone() == n)
}
```

An interface with a static method or a constant that has no default needs
a value of the type to answer, and one with no methods promises something
of the type's values, so `never` implements neither (E0342). A static
method or a constant with a default is met by its default:

```wip,error=E0342
interface Made {
    static fn made(): Self
}

fn make<T: Made>(): T = T::made()

fn main() = {
    make<never>()
}
```

## `@derive`

Seven interfaces are written by the compiler, field by field and variant by
variant, where a type asks for them. What it writes is code of the module's
own, checked as the program's is:

| Derived | Gives |
|---|---|
| `Eq` | `==` and `!=` |
| `Ord` | `<`, `<=`, `>`, `>=`, and sorting |
| `Hash` | a key for `Map` and `Set` |
| `Text` | what `\(value)` appends, and what printing uses |
| `Clone` | `clone()`: a copy that owns what it holds |
| `Encode` | the value written into a format: `json::encode(value)` |
| `Decode` | the value read back from one: `json::decode<T>(text)` |

```wip,run
@derive(Eq, Ord, Hash, Text)
struct Version {
    major: i64
    minor: i64
}

fn main() = {
    val old = Version(major: 1, minor: 2)
    val new = Version(major: 1, minor: 9)
    assert(old < new)
    assert("\(old)" == "Version(major: 1, minor: 2)")
}
```

What `compare` answers is the prelude's `Ordering` — `.Less`, `.Same` or
`.More` — which compares, hashes and prints as a derived enum does:

```wip,run
fn main() = {
    assert(1.compare(2) == .Less)
    assert("\(2.compare(1))" == ".More")
}
```

An enum whose variants carry nothing implements `Eq` and `Hash` without
`@derive`: a variant equals only itself and hashes as its number, so it
is compared with `==` and is a key of a map as it is declared. Order and
text are still asked for, `@derive(Ord)` and `@derive(Text)`, since the
order variants are written in is not always an order, and a type may want
to print otherwise. An implementation written by hand takes the place of
the one the compiler gives, and one whose equality is written by hand is
not hashed without asking, since a hash of which name it is matches only
the equality of which name it is:

```wip,run
import std::collections::{Map}

enum Mode {
    Fit
    Grow
}

fn main() = {
    var counts: Map<Mode, i64> = Map()
    counts.put(.Grow, 2)
    val grow = Mode::Grow
    assert(counts.get(grow).isSome())
    assert(Mode::Fit != .Grow)
}
```

A field compares by whatever its type implements — a `Vec<String>`, an
array — and two values of an enum are ordered by the order its variants
are written in, and then by their fields.

What a derived implementation asks of a generic type's parameters is what
its fields need of them, worked out through each field's type: a
`Pair<T>` that derives `Eq` is equal where `T` is, since its fields are
`T`s, and a `Vec<T>` field asks of `T` what `Vec` does. A parameter no
field needs anything of is asked nothing, so an id of two numbers
compares whatever it names. A use that does not meet what is asked is told
which field asks it. A field whose type an implementation decides,
`G::Texture`, needs nothing where the interface's header promises what it
needs, `type Texture: Clone`, and otherwise needs what cannot be said of a
parameter, and is reported where it is written:

```wip,run
import std::collections::{Map}

@derive(Eq, Hash)
struct Id<T> {
    number: u32
}

@derive(Eq)
struct Pair<T> {
    first: T
    second: T
}

// A value that does not compare.
struct Node {
    name: String
}

fn main() = {
    var names: Map<Id<Node>, String> = Map()
    names.put(Id(number: 1), "root")
    val root: Id<Node> = Id(number: 1)
    assert(names.get(root).isSome())
    assert(Pair(first: 1, second: 2) == Pair(first: 1, second: 2))
}
```

`Eq` is needed beside `Hash`, since a map is wrong the moment two equal
values hash differently. A type whose equality is not its fields writes
`extend …: Eq` itself instead.

`clone()` answers a copy that owns what it holds: each field cloned in
turn, a `String`'s bytes and a `Vec`'s elements copied, so that changing
the copy leaves the original as it was. What owns no memory — a number,
a `bool`, a `char`, a `str`, a plain struct, a tuple or an array of them —
is its own clone without being told: its clone is a copy, and it is taken
where `Clone` is asked for. `@derive(Clone)` on such a type says nothing,
and is warned of with the fix that takes it away; a generic type keeps it
where some argument it may take owns memory. A generic type clones where
its fields do, so a `Vec<T>` field clones where `T` does. Each field is
cloned as a value of its own type — `cloneOf(self.field)`, which the
prelude has — so a view's field that is a `&T` is the reference copied,
which asks nothing of `T`, and what the view owns is cloned. A field whose
type does not clone — an `own<T>` of what does not, among them — is
reported where it is written:

```wip,run
@derive(Clone)
struct Row {
    name: String
    tags: Vec<String>
}

fn main() = {
    var tags: Vec<String> = Vec()
    tags.push("new")
    val row = Row(name: "a", tags:)
    var copy = row.clone()
    copy.tags.push("changed")
    assert(row.tags.len() == 1 && copy.tags.len() == 2)
}
```

### Values written to a format and read back

`Encode` and `Decode`, which the prelude declares, are how a value becomes
a format and comes back — JSON, a binary one, an editor's panel. A format
is a type that implements `Encoder` and `Decoder`, and sees a value as a
few shapes: a number, a `bool`, text, a sequence, a map, a record of named
fields, and a variant of an enum. `@derive(Encode, Decode)` writes both
from a type's fields: a struct is a record of its fields, in the order
written; an enum's variant is its name, and a record of its fields where
it has any. The prelude's types — the numbers, `bool`, `char`, `String`,
`Vec`, `Option`, `own` and tuples — and `Map` and `Set` implement both
where what they hold does.

Decoding reads a record's fields by name, in any order: a field the type
does not have is passed over, and one the input does not have takes its
default, or is nothing where it is an `Option`, or else is the format's
error. Nothing is left out or renamed: a type that needs that writes the
two methods itself. A field whose type does not encode, or decode, is
reported where it is written (E0457, E0458); a reference or a view encodes
and does not decode, since what it borrows has nowhere to come from.

```wip,run
import std::collections::{Map}
import std::json

@derive(Encode, Decode, Eq)
enum Key {
    Letter(char: char)
    Mouse(button: i64)
}

@derive(Encode, Decode, Eq)
struct Settings {
    volume: f32 = 0.8
    bindings: Map<String, Key>
    player: Option<String>
}

fn main() = {
    var bindings: Map<String, Key> = Map()
    bindings.put("jump", .Letter(char: 'w'))
    val settings = Settings(bindings:, player: .None)
    val text = json::encode(settings)
    assert(text.startsWith("{\"volume\":0.8,\"bindings\":{\"jump\":"))
    assert(text.endsWith("{\"Letter\":{\"char\":\"w\"}}}}"), "no player")
    assert(json::decode<Settings>(text).unwrap() == settings)

    // What the input lacks takes its default; what it says wrong is an error.
    val older = json::decode<Settings>("{\"bindings\": {}}").unwrap()
    assert(older.volume == 0.8 && older.player.isNone())
    val .Err(wrong) = json::decode<Key>("{\"Kick\": {}}") else return
    assert(wrong.message == "`Kick` is no variant of `Key`")
}
```

## Implementations that hold only sometimes

An implementation may be written for a generic type under a condition on its
arguments. `Option<T>` compares where `T` compares, and no further:

```wip,ignore
extend Option<T: Eq>: Eq {
    fn equals(other: &Option<T>): bool = …
}
```

Where the condition does not hold, the type does not implement the
interface, and the operator or the call that wanted it says which argument
is in the way:

```wip,error=E0303
struct Wrong {
    count: i64
}

fn main() = {
    val a: Option<Wrong> = .None
    val b: Option<Wrong> = .None
    assert(a == b)
}
```

## Methods for every implementer, where its types allow

An interface that takes types may be extended under a condition on them:
the block's methods are every implementer's whose types meet it, and no
other's. The prelude gives an iterator `sum` where its element adds up and
`max` where it is ordered this way:

```wip,run
interface Source<T> {
    var fn take(): Option<T>
}

extend Source<T: Add + Zero> {
    var fn total(): T = {
        var sum = T::zero()
        while self.take() is .Some(x) do
            sum = sum + x

        return sum
    }
}

struct Countdown {
    left: i64
}

extend Countdown: Source<i64> {
    var fn take(): Option<i64> = {
        if self.left == 0 then
            return .None

        self.left -= 1
        return self.left + 1
    }
}

fn through<S: Source<i64>>(source: &var S): i64 = source.total()

fn main() = {
    var countdown = Countdown(3)
    assert(countdown.total() == 6)
    var more = Countdown(4)
    assert(through(more) == 10)
}
```

The body is a default's, with the condition in scope: `self` is whatever
implements the interface, and `T::zero()` and `+` are what `T: Add + Zero`
promises. A call on a type whose types do not meet the condition says
which lacks what, and so does one through a constraint that does not
promise it.

- **It adds methods, and implements nothing.** No type comes to implement
  an interface by it, so a constraint asks what it always asked.
- **It is written in the interface's module,** as an implementation is
  written with its type or its interface: a method comes with its type or
  its interface, and is never imported on its own.
- **It has a condition.** A method every implementer has is a default, and
  is written in the interface.
- **Its names are its own.** A method the interface or another of its
  extensions has is refused, whatever the conditions, and an
  implementation does not write one: it is the same for every implementer.
- **A type's own method of the name is its own,** as it is over a default.
  A name that two interfaces give a type, each a default or an extension,
  is not chosen between: the call is refused, and says which (E0363).

## What a reference implements

A `&T` answers what `T` answers about itself: an interface whose methods
read `Self` through `&` alone — `Eq`, `Ord`, `Hash`, `Text` — is `T`'s
implementation, given what the reference points to. Two references to equal
values are equal, wherever they point, and a `Vec<&Node>` sorts, searches
and prints as its nodes do. A reference is also `Clone`, as all plain data
is: its clone is the reference. An interface that takes a `Self` by value,
changes it or answers one, as `Add` does, is not about the value alone, and
a reference does not implement it.

```wip,run
fn same<T: Eq>(a: &T, b: &T): bool = a == b

fn main() = {
    val one = 1
    val also = 1
    val first: &i64 = &one
    val second: &i64 = &also
    assert(same<&i64>(first, second))
    val found: Option<&i64> = &one
    assert(found == .Some(&also))
}
```

## `&dyn`

`&dyn Interface` is a reference to a value of some type that implements it,
whichever type that is. The call is made through a table of the type's
methods, made once, at compile time:

```wip,run
interface Shape {
    fn area(): i64
}

struct Rect {
    width: i64
    height: i64
}

struct Circle {
    radius: i64
}

extend Rect: Shape {
    fn area(): i64 = self.width * self.height
}

extend Circle: Shape {
    fn area(): i64 = self.radius * 3
}

fn areaOf(shape: &dyn Shape): i64 = shape.area()

fn main() = {
    assert(areaOf(Rect(width: 2, height: 3)) == 6)
    assert(areaOf(Circle(radius: 2)) == 6)
}
```

`&dyn` is a reference like any other: lent to a call, or kept as a view
is, in a local, a view's field or a type's arguments, while what it points
at stays as it is ([page 7](07-references.md)). A generic parameter is the
other way to write the same thing, and compiles to a direct call per type;
`&dyn` compiles to one function for all of them.

A `dyn` is only ever behind `&`, `&var` or `own`, wherever a type is
written. A value of unknown type has no size of its own, so a `dyn Shape`
alone cannot be stored:

```wip,error=E0344
interface Shape {
    fn area(): i64
}

struct Scene {
    shape: dyn Shape
}
```

## An owned `dyn`

`own<dyn Interface>` is a value on the heap, of some type that implements
the interface, which it owns: a pointer to the value and the table of its
type's methods, and that type's drop beside them. It is kept wherever an
`own` is — a field, a vector, an `Option`, a map — so a program can keep
things it knows only by what they do:

```wip,run
interface Output {
    var fn write(line: str)
    fn written(): i64
}

struct Counted {
    count: i64 = 0
}

extend Counted: Output {
    var fn write(line: str) = self.count += 1
    fn written(): i64 = self.count
}

struct Kept {
    lines: Vec<String> = Vec()
}

extend Kept: Output {
    var fn write(line: str) = self.lines.push(line)
    fn written(): i64 = self.lines.len()
}

struct Logger {
    outputs: Vec<own<dyn Output>>
}

fn writtenBy(output: &dyn Output): i64 = output.written()

fn main() = {
    var logger = Logger(outputs: Vec())
    logger.outputs.push(own Counted())
    logger.outputs.push(own Kept())
    for output in logger.outputs do
        output.write("started")

    logger.outputs[1].write("again")
    assert(writtenBy(logger.outputs[0]) == 1)
    assert(writtenBy(logger.outputs[1]) == 2)
}
```

- **It is made from an `own<T>`** where an `own<dyn Interface>` is
  expected, as a `&T` becomes a `&dyn`: the box stays where it is, and the
  table joins it.
- **It is called as a `&dyn` is,** each method through the table, a `var
  fn` where the owned `dyn` is in a place that may be written; and `&` or
  `&var` of it is the `&dyn` or `&var dyn` a call takes.
- **It ends as an `own` of its type does,** that type's `Destroy` run
  through the table, wherever the owned `dyn` ends.
- **It holds no view.** A type that borrows, or a type parameter, which an
  instance may make one, is refused (E0505): the owned `dyn` is kept where
  the type it was made of is no longer known, and nothing would say what
  the view borrows.
- **What can be called through it is what `&dyn` calls:** no `static fn`,
  no `move fn`, no method with type parameters of its own or `Self` in its
  signature (E0343). So it does not clone; comparing two of them is a
  method of the interface's own.

```wip,error=E0505
interface Shape {
    fn area(): i64
}

view struct Label {
    text: str
}

extend Label: Shape {
    fn area(): i64 = self.text.len()
}

fn main() = {
    val text = "abc"
    val label: own<dyn Shape> = own Label(text:)
}
```

Which to write: an enum, where the kinds are known — a `match` over it is
checked for the kinds it leaves out, and its calls are direct; a type
parameter, where the caller chooses one kind; and an owned `dyn`, where
the kinds are left open, for code not yet written to add to.

## Another module's interface

A `pub interface` is imported by name, and named by its path, as a type
is: in a constraint, behind `dyn`, and as the interface an `extend` block
implements. A type a program declares implements an interface in the
type's own module, whichever module declares the interface, so that each
type's methods are where the type is. Calling them takes no import, since a
method comes with its type ([page 3](03-functions.md)); only naming the
interface does:

```wip,run
import shapes
import shapes::{Area}

struct Rect {
    width: i64
    height: i64
}

extend Rect: shapes::Area {
    fn area(): i64 = self.width * self.height
}

fn twice<T: Area>(shape: &T): i64 = shape.area() * 2

fn main() = {
    val rect = Rect(width: 2, height: 3)
    assert(twice(rect) == 12)
    assert(shapes::described(rect) == "6")
    assert(rect.area() == 6)
}

// file: shapes/shapes.wip
pub interface Area {
    fn area(): i64
}

pub fn described(shape: &dyn Area): String = "\(shape.area())"
```

An interface its module keeps to itself is refused as a private type is,
by an import or by a path:

```wip,error=E0210
import shapes

fn measured<T: shapes::Measured>(shape: &T): i64 = 0

fn main() = {}

// file: shapes/shapes.wip
interface Measured {
    fn size(): i64
}
```

## The interfaces the prelude declares

| Interface | For |
|---|---|
| `Eq`, `Ord` | `==` and `<` and their siblings |
| `Hash` | keys of `Map` and `Set` |
| `Text` | `\(value)`, printing, and `toString()`: a type writes `toString` or `appendTo` |
| `Clone` | `clone()`, a copy that owns what it holds |
| `Destroy` | what to do when a value ends ([page 6](06-ownership.md)) |
| `Items<type Item>` | a container walked as a slice: `for x in container` |
| `Iterator<type Item>` | values one at a time, with the adapters ([page 10](10-library.md)) |
| `IntoIterator<type Iter: Iterator>` | a container that gives its elements up, as the iterator `Iter`: `for x in move container` ([page 4](04-expressions.md)) |
| `Sequence<type Item>` | `len()` and `at(i)`, both constant time: `x[i]` and `for` |
| `Index<K, type V>` | a lookup whose key is not a position |
| `Collect<T>` | a collection a list literal makes where one is expected ([page 1](01-types.md#arrays-and-slices)) |
| `Template` | what an interpolated literal builds where one is expected ([page 4](04-expressions.md#what-a-literal-builds)) |
| `Encode`, `Decode` | a value written to a format and read back, through an `Encoder` and a `Decoder` (above) |
| `From<T>` | a value made from another, which `?` uses ([page 9](09-errors.md)) |
| `Add`, `Subtract`, `Multiply`, `Divide`, `Remainder` | `+`, `-`, `*`, `/` and `%`, with what is on the other side and what the answer is: every number has them, and a type of a program's own may |
| `Negate`, `Not` | `-x` and `!x`: every signed number and float negates |
| `Zero`, `One` | what adding and multiplying start from: every number has them, and `sum` and `product` ask for them |
