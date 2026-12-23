# 8. Interfaces

An interface is a set of methods that a type can implement, like a trait
in Rust or a protocol in Swift. Generic code uses interfaces to state
what it needs from a type, and a reference to an interface lets you call
the methods of a value whose type is not known.

## Declaring and implementing an interface

You declare an interface with `interface`, and implement it for a type in
an `extend Type: Interface` block. A method in an interface can have a
default body:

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

An `extend Type: Interface` block holds exactly the interface's methods.
Each method is as visible as the interface, so none of them is marked
`pub`. An `extend Type` block without an interface holds the type's own
methods ([page 3](03-functions.md)).

You declare each method as the interface declares it, with `Self` read as
the implementing type. It has the same receiver, parameters and result,
and the same type parameters, with no further constraints on them. If the
implementation does not use an implicit parameter that the interface's
method declares, it can leave the parameter out, and the parameter is
then not in scope
([page 3](03-functions.md#implicit-parameters)). A call through the
interface checks only what the interface requires. So if the interface
declares `fn show<T>`, the compiler rejects an implementation's `fn
show<T: Ord>` (E0341):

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

Two default methods can each be written in terms of the other, so that a
type implements whichever one is natural for it. Name them with `@oneOf`
on the interface. The compiler then rejects a type that implements none
of them, instead of letting each call the other until the stack runs out:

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

`@oneOf` names two or more of the interface's methods, each with a
default. An interface can use it more than once, each time for a separate
group. The prelude's `Text` is an example: a type implements `toString`
or `appendTo` ([page 4](04-expressions.md)).

## One block for several types

When several types implement an interface with the same code, you can
write one `extend` block for all of them. You list the types between
commas, before the interface:

```wip,run
interface Describe {
    fn describe(): String
}

extend i8, i16, i32: Describe {
    fn describe(): String = "\(self) is small"
}

fn main() = {
    val a: i8 = 3
    val b: i32 = 70000
    assert(a.describe() == "3 is small")
    assert(b.describe() == "70000 is small")
}
```

The compiler treats the block as one block for each type, as if you had
written it out for each of them. Inside the body, `Self` names the type of
each block. A block without an interface works the same way, and gives
each type its own methods and constants:

```wip,run
struct Meters {
    value: i64
}

struct Feet {
    value: i64
}

extend Meters, Feet {
    val STEP: i64 = 1

    fn twice(): Self = Self(value: self.value * 2)
}

fn main() = {
    assert(Meters(value: 4).twice().value == 8)
    assert(Feet(value: 5).twice().value == 10)
    assert(Feet::STEP == 1)
}
```

Because `Self` is each type, `Self::` reaches each type's own static
functions and constants. One body can use `Self::MAX` and get `i8::MAX`
for `i8` and `i16::MAX` for `i16`:

```wip,run
interface Bounded {
    fn top(): i64
}

extend i8, i16, u8: Bounded {
    fn top(): i64 = Self::MAX as i64
}

fn main() = {
    val small: i8 = 1
    val byte: u8 = 1
    assert(small.top() == 127 && byte.top() == 255)
}
```

A doc comment and annotations before the block apply to each type's block.
So `@target(family = "unix")` before a list keeps or drops all of its
blocks together ([page 2](02-modules.md#a-file-may-be-for-one-target)).

The compiler checks the body once for each type, at the place where it is
written. If the body is wrong for some of the types, you get one error,
worded for the first of those types, with a note that names each type it
was found for:

```wip,error=E0301
interface Scaled {
    fn scaled(by: i64): i64
}

// `f32 * i64` is not defined, so the compiler reports the error once,
// for `f32` and `f64`.
extend i32, f32, i64, f64: Scaled {
    fn scaled(by: i64): i64 = self * by
}

fn main() = {}
```

A list names each type once. The compiler compares the types themselves,
so it rejects a list that names a type twice, even through another name
for it such as C's `c_int` for `i32` (E0520). It also rejects a type that
takes type parameters, such as `Vec<T>` (E0518), since every type in the
list shares one body and none can bring parameters and bounds of its own.
And it rejects an interface in the list (E0519): a block that extends an
interface gives methods to every type that implements it, which is a
different kind of block ([below](#methods-for-every-implementer-where-its-types-allow)).

```wip,error=E0520
interface Size {
    fn size(): i64
}

extend i32, c_int: Size {
    fn size(): i64 = 4
}

fn main() = {}
```

A type in a list implements the interface there, so a separate block of
the same interface for that type implements it twice (E0340).

## Constraints

A constraint on a type parameter states which interfaces its type must
implement, as a trait bound does in Rust. The code inside can then call
those interfaces' methods, and nothing else:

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

An interface can take type parameters of its own, as `From<T>`,
`Items<Item>` and `Iterator<Item>` do, and a constraint supplies them:
`C: Items<i64>` above. You join several constraints with `+`: `<K: Hash
+ Eq>`.

A type can implement such an interface once for each set of type
arguments, such as `From<ParseError>` alongside `From<IoError>`, but
never twice for the same set. If two implementations for a generic type
would have the same type arguments for some choice of the type's
parameters, the compiler rejects the second where it is declared
(E0340), since both would apply to that choice:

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

The choice of parameters is the same for both blocks, since each block's
`T` is the type's own. So `Conv<T>` alongside `Conv<Vec<T>>` is two
implementations, because no `Wrapper<X>` makes `X` and `Vec<X>` the same.

The last type parameters of an interface can have defaults. A default can
name `Self`, the implementing type, and the parameters before it. The
operator interfaces are declared as `interface Add<Rhs = Self, Out =
Self>`, so `extend Money: Add` means `Add<Money, Money>`, and so does the
constraint `T: Add`, while `extend Vec2: Multiply<f32>` scales a vector.

Every built-in number type implements the operator interfaces, each one
implemented by the operator itself and checked as the operator is. Each
also implements `Zero` and `One`, the values that addition and
multiplication start from. `a + b` between two numbers still compiles to
the machine's instruction; the implementations are what code reaches
through a type parameter. So you write code that is generic over numbers
once:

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

`copy` is also a constraint. It holds for a type that is *plain data*,
one that owns no memory and needs no cleanup: `fn pair<T: copy>(value:
T): (T, T) = (value, value)`.

## Associated types: types an implementation decides

Some of an interface's type parameters are not for the code that uses the
interface to choose. A container has one kind of element, and its
implementation determines which. These play the role of associated types
in Rust and Swift. The interface marks such a parameter with `type`, and
each implementation decides it where it names the interface, as it names
any other type argument:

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

- **A constraint can leave it out.** `S: Shelf` accepts a shelf of
  anything; `S: Shelf<i64>` pins what it holds, by position. That is why
  decided types must come after the parameters a constraint names
  (E0365).
- **It can have a default,** which an implementation that leaves it out
  decides. Given `interface Shows<type Action: Clone = never>`, `extend
  Still: Shows` decides `never`. A constraint that leaves it out still
  accepts any type, so `S: Shows` means any `Shows`. The compiler checks
  the default against the header's bound where the interface is
  declared. The default can name `Self` and the parameters before it, as
  an ordinary parameter's default can. If an implementation leaves the
  type out but writes a method for a type other than the default, the
  compiler reports that the type took the default (E0341).
- **You refer to it as `S::Book`,** wherever a type can be written, by the
  name the interface gives it. For a concrete type, it is what the
  implementation declares: `Range::Book` is `i64`, and `Chars::Item` is
  `char`. If a parameter is constrained by two interfaces that each
  decide a `Book`, `S::Book` is ambiguous, and the compiler rejects it
  (E0365).
- **A type implements the interface only once.** It is the same
  implementation whatever it decides, so the compiler rejects a second
  one that decides another type, where it is declared (E0340). Which
  implementation applies is never in question.
- **What every implementation guarantees is declared in the header.** A
  bound on a decided type, such as `type Book: Clone`, is checked where
  each implementation decides the type, and is then known wherever the
  type is used. `S::Book` of an `S: Shelf` meets it. So does a parameter
  that pins it, `B` in `S: Shelf<B>`, with nothing written beside `B`,
  since the implementation chose it and was checked. Calling the
  interface's methods through `S` requires nothing further. A bound can
  be anything a constraint on a parameter can be: interfaces joined by
  `+`, with their arguments, and `copy`.
- **Any further requirement goes on a parameter.** You write a constraint
  on a parameter, never on `S::Book`. So code that needs more of the
  element than the header promises gives it a name, as in `fn largest<I:
  Iterator<T>, T: Ord>(values: I)`, while code that only passes it on
  uses `I::Item`.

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

The compiler rejects an implementation whose decided type does not meet
the bound, at the point where it decides the type:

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

It also rejects a second implementation that decides another type
(E0340):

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

In the prelude, `Iterator`, `Items`, `Sequence`, `IntoIterator` and
`Index` each leave the element type for the implementation to decide. So
an adapter's type names only the iterator it was made from: `it.map(f)`
is a `Mapped<I, U>`, where `f` takes an `I::Item`. `IntoIterator<type
Iter: Iterator>` declares that what it returns is an iterator, so the
compiler rejects a type that returns something else, where the type
declares it.

### A method no value can reach

Suppose one of a method's parameters has a type with no values, once the
implementation's types are filled in. Then the method can never be
called, and the implementation leaves it out. A type with no values is
`never`, an enum with no variants, or a reference to either. In the
example below, a UI view with nothing to do decides its actions as
`never`, which the interface makes the default, and writes no `perform`:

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

A UI view with actions names their type. If it leaves the type out but
writes a `perform` for its actions, the compiler reports that the type
took the default:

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

- **A method that can be reached is still required,** so the compiler
  rejects an implementation with actions that leaves out `perform`
  (E0341). The implementation's own types decide what is reachable:
  `extend Wrapper<A: Clone>: Shows<A>` writes `perform`, since an `A` may
  have values, even though one of its uses is `Wrapper<never>`.
- **A method left out still belongs to the interface.** A call through a
  constraint reaches a body the compiler supplies in its place, which
  panics. Only unchecked code can make a value of a type that has none.
- **If you write the method anyway, the compiler rejects a `never`
  parameter** (E0347), as it rejects a parameter of type `never`
  anywhere, and an alias of `never` too. For a method that takes an enum
  with no variants, the compiler warns (E0512), and `wip fix` removes the
  method. So such a method has one spelling: left out.

**`never` implements an interface without an implementation being
written** if the interface has a method, and each of its methods without
a default takes `self` or a `Self`. None of those methods can be called
without a value of `never`, and there is none. `never` decides `never`
for each decided type, which must meet its bound by the same rule; the
interface's ordinary parameters can be anything. So generic code can be
given `never`, and the compiler checks and compiles it for `never`,
though it never runs:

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

An interface with a static method or a constant that has no default
needs a value of the type to return, and an interface with no methods
promises something about the type's values. So `never` implements
neither (E0342). A static method or a constant with a default is
satisfied by its default:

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

The compiler can write the implementations of seven interfaces for you,
field by field and variant by variant, when a type asks for them with
`@derive`. The code it writes belongs to the type's module, and is
checked like the rest of the program:

| Derived | Provides |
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

`compare` returns the prelude's `Ordering`, which is `.Less`, `.Same` or
`.More`. It compares, hashes and prints as a derived enum does:

```wip,run
fn main() = {
    assert(1.compare(2) == .Less)
    assert("\(2.compare(1))" == ".More")
}
```

An enum whose variants carry no data implements `Eq` and `Hash` without
`@derive`. A variant equals only itself and hashes as its number, so you
can compare it with `==` and use it as a map key as soon as it is
declared. You still ask for ordering and text, with `@derive(Ord)` and
`@derive(Text)`, because the order in which variants are written is not
always an order, and a type may want to print differently. An
implementation you write by hand replaces the one the compiler provides.
If you write equality by hand, the enum is no longer hashed unless you
ask for it, since a hash of which variant it is matches only an equality
of which variant it is:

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

Each field compares by whatever its type implements, such as a
`Vec<String>` or an array. Two values of an enum are ordered first by the
order in which its variants are written, and then by their fields.

A derived implementation requires of a generic type's parameters what
its fields need of them, determined through each field's type. A
`Pair<T>` that derives `Eq` can be compared when `T` can, since its
fields are `T`s, and a `Vec<T>` field requires of `T` what `Vec` does. A
parameter that no field needs anything of has no requirement, so an id
whose fields are numbers compares whatever type it names. If a use does not meet a
requirement, the error says which field requires it.

A field whose type an implementation decides, such as `G::Texture`,
needs nothing if the interface's header promises what it needs, as in
`type Texture: Clone`. Otherwise it needs something that cannot be
stated as a constraint on a parameter, and the compiler reports it where
the field is written:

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

Deriving `Hash` needs `Eq` beside it, since a map goes wrong as soon as
two equal values hash differently. A type whose equality is not that of
its fields writes `extend …: Eq` itself instead.

`clone()` returns a copy that owns what it holds. Each field is cloned in
turn, so a `String`'s bytes and a `Vec`'s elements are copied, and
changing the copy leaves the original as it was.

A value that owns no memory is its own clone without being declared so:
a number, a `bool`, a `char`, a `str`, a plain struct, or a tuple or an
array of them. Its clone is a copy, and it is accepted wherever `Clone`
is required. `@derive(Clone)` on such a type does nothing, and the
compiler warns about it, with a fix that removes it. A generic type keeps
it if some type argument it may take owns memory.

A generic type can be cloned when its fields can, so a `Vec<T>` field
can be cloned when `T` can. Each field is cloned as a value of its own
type, with the prelude's `cloneOf(self.field)`. So a view's field that
is a `&T` is cloned by copying the reference, which requires nothing of
`T`, and what the view owns is cloned. The compiler reports a field whose
type cannot be cloned, including an `own<T>` of a type that cannot, where
the field is written:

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

`Encode` and `Decode`, which the prelude declares, convert a value to a
format and back. A format can be JSON, a binary format, or an editor's
panel. A format is a type that implements `Encoder` and `Decoder`, and it
sees a value as one of a few shapes:

- a number;
- a `bool`;
- text;
- a sequence;
- a map;
- a record of named fields;
- a variant of an enum.

`@derive(Encode, Decode)` writes both from a type's fields. A struct is a
record of its fields, in the order written. An enum's variant is its
name, together with a record of its fields if it has any. The prelude's
types (the numbers, `bool`, `char`, `String`, `Vec`, `Option`, `own` and
tuples) and `Map` and `Set` implement both if what they hold does.

Decoding reads a record's fields by name, in any order. A field in the
input that the type does not have is skipped. A field that the input
lacks takes its default, or is `.None` if it is an `Option`; otherwise
it is the format's error. Derived implementations never skip or rename a
field: a type that needs that writes the two methods itself. The
compiler reports a field whose type cannot be encoded, or decoded, where
the field is written (E0457, E0458). A reference or a view can be
encoded but not decoded, since what it borrows has nowhere to come from.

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

## Conditional implementations

You can write an implementation for a generic type that applies only
when its type arguments meet a condition, like a conditional conformance
in Swift. `Option<T>` can be compared when `T` can, and not otherwise:

```wip,ignore
extend Option<T: Eq>: Eq {
    fn equals(other: &Option<T>): bool = …
}
```

When the condition does not hold, the type does not implement the
interface, and the error at the operator or call that needed it names the
type argument that is in the way:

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

You can extend an interface that takes type parameters with methods that
apply under a condition on those parameters. The block's methods belong
to every implementer whose type arguments meet the condition, and to no
other. The prelude uses this to give an iterator `sum` when its elements
can be added, and `max` when they are ordered:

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

The body is written like a default method's, with the condition in
scope: `self` is whatever implements the interface, and `T::zero()` and
`+` are what `T: Add + Zero` promises. `Self::name(...)` calls a static
function the interface declares, as in a default method, with the
interface's own type arguments: in `extend Holder<T: Clone>`,
`Self::empty()` is the `empty` of `Holder<T>`, with that `T`. If you call the method on a type
whose type arguments do not meet the condition, the error says which one
lacks what. The same happens for a call through a constraint that does
not promise it.

- **It adds methods, and implements nothing.** No type comes to implement
  an interface because of it, so a constraint requires what it always
  required.
- **It is written in the interface's module,** as an implementation is
  written with its type or its interface. A method comes with its type or
  its interface, and is never imported on its own.
- **It has a condition.** A method that every implementer has is a
  default, and is written in the interface.
- **Its names are its own.** The compiler rejects a method that the
  interface or another of its extensions already has, whatever the
  conditions. An implementation does not write its own version of one:
  it is the same for every implementer.
- **A type's own method of the same name is the one called,** as it is
  over a default. If two interfaces give a type the same name, each
  through a default or an extension, the compiler does not choose between
  them: it rejects the call and says which they are (E0363).

## What a reference implements

A `&T` behaves as `T` does wherever only the value matters. For an
interface whose methods use `Self` only through `&`, such as `Eq`, `Ord`,
`Hash` and `Text`, a `&T` uses `T`'s implementation, applied to what the
reference points to. Two references to equal values are equal, wherever
they point, and a `Vec<&Node>` sorts, searches and prints as its nodes
do. A reference is also `Clone`, as all plain data is: its clone is the
reference. An interface that takes a `Self` by value, changes it, or
returns one, as `Add` does, is not about the value alone, and a
reference does not implement it.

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

`&dyn Interface` is a reference to a value of any type that implements
the interface, like `&dyn Trait` in Rust. A call through it goes through
a table of the type's methods, built once, at compile time:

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

`&dyn` is a reference like any other. You can lend it to a call, or
store it as you store a view: in a local, a view's field or a type
argument, as long as what it points to does not change ([page
7](07-references.md)). A generic type parameter is the other way to write
the same thing, and compiles to a direct call for each type; `&dyn`
compiles to one function for all of them.

A `dyn` type can appear only behind `&`, `&var` or `own`, wherever a
type is written. A value of unknown type has no size of its own, so a
`dyn Shape` on its own cannot be stored:

```wip,error=E0344
interface Shape {
    fn area(): i64
}

struct Scene {
    shape: dyn Shape
}
```

## An owned `dyn`

`own<dyn Interface>` owns a value on the heap, of some type that
implements the interface, like `Box<dyn Trait>` in Rust. It holds a
pointer to the value and the table of its type's methods, with that
type's drop alongside them. You can store it wherever an `own` can go,
such as a field, a vector, an `Option` or a map, so a program can keep
values it knows only by what they do:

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

- **You make one from an `own<T>`** where an `own<dyn Interface>` is
  expected, as a `&T` becomes a `&dyn`. The box (the heap value the `own`
  holds) stays where it is, and the table joins it.
- **You call it as you call a `&dyn`,** each method through the table,
  and a `var fn` if the owned `dyn` is in a place that can be written.
  Taking `&` or `&var` of it gives the `&dyn` or `&var dyn` a call takes.
- **It is dropped as an `own` of its type is:** wherever the owned `dyn`
  is dropped, that type's `Destroy` runs through the table.
- **It holds no view.** The compiler rejects a type that borrows, and a
  type parameter, which an instance may make one (E0505). An owned `dyn`
  is stored where the type it was made from is no longer known, so
  nothing would state what the view borrows.
- **You can call through it what you can call through a `&dyn`:** no
  `static fn`, no `move fn`, and no method with type parameters of its
  own or with `Self` in its signature (E0343). So it cannot be cloned,
  and comparing two of them needs a method of the interface's own.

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

Which to use:

- **an enum,** when the kinds are known: a `match` over it is checked for
  the kinds it leaves out, and its calls are direct;
- **a type parameter,** when the caller chooses one kind;
- **an owned `dyn`,** when the kinds are left open, for code not yet
  written to add to.

## Another module's interface

You import a `pub interface` by name, and refer to it by its path, as you
do a type: in a constraint, behind `dyn`, and as the interface an
`extend` block implements. A type implements an interface in the type's
own module, whichever module declares the interface, so that each type's
methods are found where the type is. Calling those methods needs no
import, since a method comes with its type ([page 3](03-functions.md));
only naming the interface does:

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

The compiler rejects an interface that is private to its module, as it
rejects a private type, whether you name it in an import or by a path:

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

Every file can use these interfaces without an import:

| Interface | For |
|---|---|
| `Eq`, `Ord` | `==` and `<` and their siblings |
| `Hash` | keys of `Map` and `Set` |
| `Text` | `\(value)`, printing, and `toString()`: a type writes `toString` or `appendTo` |
| `Clone` | `clone()`, a copy that owns what it holds |
| `Destroy` | what to do when a value is dropped ([page 6](06-ownership.md)) |
| `Items<type Item>` | a container iterated over as a slice: `for x in container` |
| `Iterator<type Item>` | values one at a time, with the adapters ([page 10](10-library.md)) |
| `IntoIterator<type Iter: Iterator>` | a container that gives up its elements, as the iterator `Iter`: `for x in move container` ([page 4](04-expressions.md)) |
| `Sequence<type Item>` | `len()` and `at(i)`, both constant time, `at` requiring `i` from 0 to below `len()`: `x[i]` and `for` |
| `Index<K, type V>` | a lookup whose key is not a position |
| `Collect<T>` | a collection that a list literal builds where one is expected ([page 1](01-types.md#arrays-and-slices)) |
| `Template` | what an interpolated literal builds where one is expected ([page 4](04-expressions.md#the-type-a-literal-produces)) |
| `Encode`, `Decode` | a value written to a format and read back, through an `Encoder` and a `Decoder` (above) |
| `From<T>` | a value made from another, which `?` uses ([page 9](09-errors.md)) |
| `Add`, `Subtract`, `Multiply`, `Divide`, `Remainder` | `+`, `-`, `*`, `/` and `%`, with the type of the right-hand operand and of the result: every number implements them, and a type of your own can |
| `Negate`, `Not` | `-x` and `!x`: every signed number and float implements `Negate` |
| `Zero`, `One` | the values that addition and multiplication start from: every number implements them, and `sum` and `product` require them |
