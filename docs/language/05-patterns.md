# 5. Patterns

A pattern describes the shape of a value and gives names to its parts. The
same patterns work everywhere a pattern can appear:

- in a `match` arm;
- in an `is` test;
- in a `val` or a `var`, with or without `else`;
- in the binding of a `for` loop.

## What a pattern can be

The *scrutinee* is the value being matched.

| Pattern | Matches |
|---|---|
| `_` | anything, and binds nothing |
| `name` | anything, and binds it to `name` |
| `7`, `'x'`, `b'x'`, `"text"`, `true` | a value the scrutinee must equal |
| `OP_ADD`, a constant's name | the value the constant stands for |
| `'a'..='z'`, `0..10`, `..0`, `10..` | an integer or a character between two ends |
| `.Some(n)`, `Shape::Round(radius)` | that variant, and binds what it carries |
| `.Round(..)` | that variant, whatever it carries |
| `.Some(_)` | a variant with one field, whatever it holds: the same as `..` for that one field |
| `(x, y)`, `(x: across, ..)` | a struct, by field name, with a field renamed or the rest skipped |
| `(a, b)` | a tuple, by position |
| `[a, b]`, `[first, ..rest]`, `[.., last]` | an array or a slice, by its elements, counted from either end |
| `a \| b` | either pattern; each must bind the same names |
| `.Some(.None)`, `(.Int(a), .Float(b))` | a pattern inside a pattern, to any depth |

```wip,run
enum Shape {
    Round(radius: i64)
    Square(side: i64)
    Empty
}

fn describe(shape: &Shape): str = match shape {
    .Round(radius) if radius > 10 => "a big circle"
    .Round(..) => "a circle"
    .Square(..) | .Empty => "not a circle"
}

fn main() = {
    assert(describe(Shape::Round(radius: 20)) == "a big circle")
    assert(describe(Shape::Round(radius: 1)) == "a circle")
    assert(describe(.Empty) == "not a circle")
}
```

A variant declares names for its fields, so a pattern can name the field it
binds: `.Round(radius: r)`. A variant with one field needs no name. If a
variant has several fields and a pattern names none of them, the compiler
asks you to say which field you mean.

Alternatives joined with `|` can bind names, provided each alternative binds
the same names and each name has one type in all of them. Whichever
alternative matched supplies the arm's bindings. To join fields with
different names, rename them to one name. If an arm's alternatives do not
fit on its line, `wip fmt` puts as many on each line as fit, and begins each
line after the first with `|`:

```wip,run
enum View {
    Text(size: i64, text: String)
    Label(size: i64, text: String)
    Column(size: i64)
    Row(size: i64)
    Over
}

fn sizeOf(view: &View): i64 = match view {
    .Text(size, ..) | .Label(size, ..) | .Column(size) | .Row(size) => size
    .Over => 1
}

fn textOf(view: View): String = match move view {
    .Text(text, ..) | .Label(text, ..) => text
    _ => String()
}

fn main() = {
    assert(sizeOf(View::Row(size: 3)) == 3 && sizeOf(.Over) == 1)
    assert(textOf(View::Label(size: 1, text: "taken")) == "taken")
    val round = Shape::Round(radius: 4)
    assert(round is .Round(radius: n) | .Square(side: n) && n == 4)
}

enum Shape {
    Round(radius: i64)
    Square(side: i64)
    Empty
}
```

A binding behaves as it would in an arm of its own. When you match a place
(a variable, a field, an element, or what a reference points to), the
binding is an alias of the field that matched. Under `match move`, the
binding takes the field, and the rest of the value is dropped. An `is` test
and a `val … else` bind the same way. `|` also binds inside a pattern as it
does at the top level: `.Some(.Named(name) | .Tag(name))`.

A text pattern matches a `str`, and matches a `String` by the text it holds,
the same way `==` compares them. So you can match a `String` against the
words a program accepts, and test a value that stores a name in a `String`
of its own by its fields. Text has unlimited possible values, so a `match`
on text ends with `_`:

```wip,run
enum Problem {
    Unknown(word: String)
    Empty
}

fn run(word: String): i64 = match word {
    "add" => 1
    "remove" => 2
    _ => 0
}

fn main() = {
    assert(run("remove") == 2)
    val problem = Problem::Unknown("frob")
    assert(problem is .Unknown("frob"))
}
```

## Ranges

A range pattern matches the integers or characters between its ends.
`lo..=hi` includes both ends, and `lo..hi` leaves out `hi`, as `..` does in
a `for` loop. You can leave either end off: `..0` matches every value below
zero, and `10..` every value from ten up. The ends must be literals or
constants of the type being matched. The compiler rejects a range with
nothing in it, such as `'9'..='0'` or `5..5`:

```wip,run
val LIMIT: i64 = 100

fn class(c: char): str = match c {
    '0'..='9' => "digit"
    'a'..='f' | 'A'..='F' => "hex letter"
    _ => "other"
}

fn size(n: i64): str = match n {
    ..0 => "negative"
    0 => "zero"
    1..LIMIT => "some"
    LIMIT.. => "many"
}

fn main() = {
    assert(class('7') == "digit")
    assert(class('B') == "hex letter")
    assert(class('z') == "other")
    assert(size(-3) == "negative")
    assert(size(99) == "some")
    assert(size(100) == "many")
}
```

## Constants

In a pattern, the name of a constant stands for the constant's value, as it
does at a range's end. It does not introduce a new binding. This holds for
the module's own constants, the constants it imports, and those the prelude
exports. The constant can be an integer, a character, a `bool` or a `str`,
of the type being matched. A local variable with the same name hides the
constant everywhere else, so the compiler rejects a pattern that uses that
name:

```wip,run
val OP_CONSTANT: u8 = 0
val OP_ADD: u8 = 1

fn name(op: u8): str = match op {
    OP_CONSTANT => "constant"
    OP_ADD => "add"
    _ => "unknown"
}

fn main() = {
    assert(name(1) == "add")
    assert(name(9) == "unknown")
}
```

## Arrays and slices

`[a, b]` matches exactly two elements. `..` stands for any number of
elements between those the pattern names: `[first, ..]` matches one or more
elements, `[.., last]` the same counted from the end, and `[]` matches none.
`..rest` binds the elements in between as a slice of them where they lie.

An element binds as a field does. When you match a place, the binding
refers to its element. When you match a temporary (a value made where it is
matched), the binding takes the element.

```wip,run
fn sum(xs: &[i64]): i64 = match xs {
    [] => 0
    [first, ..rest] => first + sum(rest)
}

fn command(words: &[str]): str = match words {
    ["wip", "run", ..] => "runs"
    ["wip", ..] => "another of wip's"
    _ => "not wip"
}

fn main() = {
    assert(sum([1, 2, 3, 4]) == 10)
    assert(command(["wip", "run", "x"]) == "runs")

    // An array has its one length, so this cannot fail.
    val [a, b] = [3, 4]
    assert(a + b == 7)

    // A `Vec` is matched through the slice it lends.
    val words = Vec::of(["a", "b", "c"])
    val [.., last] = words.items() else return
    assert(last == "c")
}
```

A `match` on a slice must cover every length: each length its arms name,
and every length longer than all of them. A `..rest` borrows, so the value
matched must be a place (a variable, or what a reference refers to), not a
temporary. After `..`, a constant's name forms a range, because a
constant's name stands for its value anywhere in a pattern: `[..LIMIT]` is
one element below `LIMIT`.

```wip,error=E0311
fn first(xs: &[i64]): i64 = match xs {
    [] => 0
    [only] => only
}
```

A buffer, `own<[T]>`, is matched as the slice it holds, wherever the
pattern meets it: as the value matched, or as a field inside a variant or a
struct. An array whose length is a generic parameter, `[T; N]`, may have any
length, so it is matched as a slice is, and a `match` on it must cover
every length:

```wip,run
enum Tree {
    Leaf(value: i64)
    Node(children: own<[Tree]>)
}

fn leaves(tree: &Tree): i64 = match tree {
    .Leaf(..) => 1
    .Node(children: []) => 0
    .Node(children: [first, ..rest]) => leaves(first) + rest.len()
}

fn firstOf<T: copy, val N>(items: [T; N]): Option<T> = match items {
    [] => .None
    [first, ..] => first
}

fn main() = {
    val pair = Vec::of([Tree::Leaf(value: 1), Tree::Leaf(value: 2)])
    val tree = Tree::Node(children: pair.intoBuffer())
    assert(leaves(tree) == 2)
    assert(firstOf([4, 5]) == .Some(4))
    val none: [i64; 0] = []
    assert(firstOf(none).isNone())
}
```

## Guards

A guard is an `if` condition after a pattern. The arm matches only if the
pattern matches *and* the guard is true. An arm with a guard covers nothing
on its own, because it might not match. A `match` whose only arm for a
variant has a guard is still missing that variant:

```wip,run
fn size(n: i64): str = match n {
    0 | 1 | 2 => "small"
    n if n < 0 => "negative"
    n if n < 100 => "middling"
    _ => "large"
}

fn main() = {
    assert(size(1) == "small")
    assert(size(-5) == "negative")
    assert(size(50) == "middling")
    assert(size(1000) == "large")
}
```

A guard is a condition, so the names that an `is` test binds in it are
visible in the rest of the guard and in the arm, as the names an `if`
condition binds are visible in its block. A binding into a place holds the
place while the arm runs. If the guard fails, a value the guard owns is
dropped at that point, before the next arm is tried:

```wip,run
enum Mark {
    Quote
    Comma
    Other
}

fn named(mark: Mark): Option<str> = match mark {
    .Quote => "quote"
    .Comma => "unquote"
    .Other => .None
}

fn word(token: Option<Mark>): str = match token {
    .Some(mark) if named(mark) is .Some(name) => name
    .Some(_) => "a mark of no name"
    .None => "the end"
}

fn main() = {
    assert(word(.Some(.Comma)) == "unquote")
    assert(word(.Some(.Other)) == "a mark of no name")
    assert(word(.None) == "the end")
}
```

## Exhaustiveness: every value is covered

A `match` must be exhaustive: it must cover every value its scrutinee can
have. If a value is left out, the compiler names it, such as `.Some(.None)`
or `(.Green, .Green)`, instead of saying only that something is missing. The
compiler reports an arm as unreachable if it can match nothing that the
arms before it leave:

```wip,error=E0311
enum Colour {
    Red
    Green
}

fn name(colour: Colour): str = match colour {
    .Red => "red"
}
```

For numbers and characters, the compiler checks coverage by interval. The
arms of `size` above cover every `i64`, and `0..=127` with `128..=255`
cover every `u8`, with no `_`. A missing value is named as a range ("`10..`
is not covered"). An arm that lies inside the ranges of the arms above it,
such as `'a'..='f'` after `'a'..='z'`, is unreachable:

```wip,error=E0311
fn sign(n: i64): str = match n {
    ..0 => "negative"
    0..=9 => "small"
}
```

Both checks, for missing values and for unreachable arms, come down to one
question: whether a pattern is useful, given the patterns before it. The
compiler answers it with Maranget's algorithm, which `rustc` and OCaml also
use.

### A case no value can reach

Some types have no values: `never`, an enum with no variants, and a
reference to either. A variant with a field of such a type can never be
made, so a `match` does not need an arm for it. The `.Err` of a
`Result<T, never>` is one, and `.Ok` alone covers the type. A pattern in
`val` that leaves out only such variants always matches, and needs no
`else`:

```wip,run
struct Meters {
    value: i64
}

fn meters(value: i64): Result<Meters, never> = Meters(value:)

fn main() = {
    val long = match meters(3) {
        .Ok(m) => m.value
    }
    val .Ok(short) = meters(1)
    assert(long + short.value == 4)
}
```

A `match` on a type with no values needs no arm at all. Its type is
`never`, which fits wherever a value is expected:

```wip
enum Nothing {}

fn absurd(n: Nothing): i64 = match n {}
```

If you write an arm for such a case anyway, the compiler warns that it is
unreachable (E0312), and `wip fix` removes it. It says nothing if the type
may be different on another target, where the arm may be needed.

The types written in the function decide which cases can be left out. In a
generic function, `Result<T, E>` still needs an arm for `.Err`, even if
every caller uses `never` for `E`. The rule also does not look inside a
struct or a tuple that holds a value of such a type:

```wip,error=E0311
fn value<T, E>(result: Result<T, E>): T = match move result {
    .Ok(v) => v
}
```

Only memory written by C can hold a value that its type rules out. If a
`match` or a `val` receives one, the program panics.

## `val`, and `val … else`

A `val` can take a value apart if the pattern always matches, as a struct
pattern, a tuple pattern or a name does. You take apart both structs and
tuples with parentheses, and the type being matched decides which is meant.
A tuple pattern binds by position. A struct pattern binds by field name, so
reordering a struct's fields changes nothing that a pattern binds. You do
not write the struct's name, since there is nothing to test: a struct has
only one shape.

```wip,run
struct Point {
    x: i64
    y: i64
}

fn main() = {
    val here = Point(x: 1, y: 2)
    val (x, y) = here
    assert(x + y == 3)

    val (x: across, ..) = here
    assert(across == 1)

    val (first, second) = (10, 20)
    assert(first + second == 30)
}
```

`self` is a place, and you take it apart like any other place. The compiler
rejects a struct pattern written with the struct's name, and its fix
removes the name:

```wip,run
struct Size {
    width: i64
    height: i64

    fn area(): i64 = {
        val (width, height) = self
        return width * height
    }
}

fn main() = {
    assert(Size(width: 3, height: 4).area() == 12)
}
```

```wip,error=E0452
struct Point {
    x: i64
    y: i64
}

fn main() = {
    val here = Point(x: 1, y: 2)
    val Point(x, y) = here
}
```

If the pattern can fail, write `else` after it, followed by what to do
instead. That code must exit with `return`, `break`, `continue` or a panic:

```wip,run
fn firstBig(values: &[i64]): i64 = {
    val .Some(at) = firstIndexOver(values, 10) else return -1
    return values[at]
}

fn firstIndexOver(values: &[i64], least: i64): Option<i64> = {
    var i = 0
    while i < values.len() {
        if values[i] > least then
            return i

        i += 1
    }
    return .None
}

fn main() = {
    val numbers = [3, 99, 4]
    assert(firstBig(numbers) == 99)
    val small = [1, 2]
    assert(firstBig(small) == -1)
}
```

After `else` comes either a block or a single jump or expression, as after
an `if`'s `then`. Either way, it must exit. The compiler rejects an
expression that can continue, such as a call that returns. `wip fmt` writes
a single jump or expression on the `val`'s line if it fits there. It uses
braces if it does not fit, or if there is more than one statement:

```wip,run
fn firstWord(text: str): str = {
    val .Some(end) = text.indexOf(" ") else return text
    return text[0..end]
}

fn total(lines: &[str]): i64 = {
    var sum = 0
    for line in lines {
        val .Ok(n) = line.toInt() else continue
        sum += n
    }
    return sum
}

fn main() = {
    assert(firstWord("two words") == "two" && firstWord("one") == "one")
    assert(total(["1", "x", "2"]) == 3)
}
```

## `var`

`var` takes a value apart into independent variables. Each name holds its
part, as `var x = …` holds its value, and you can assign to it without
changing anything else. How each part gets there depends on where it comes
from:

- A temporary moves its parts into the variables.
- From a place, plain data (a value that owns no memory) is copied out, and
  the place keeps its own copy.
- A part that owns memory is never copied, so the place gives it up, as it
  does for `var x = place`.

`else` works as it does for `val`:

```wip,run
struct Point {
    x: i64
    y: i64
}

fn parse(text: str): Option<i64> = if text == "7" then 7 else .None

fn main() = {
    var (count, label) = (0, String::of("seen"))
    count += 1
    label.push(" once")
    assert(count == 1 && label == "seen once")

    val here = Point(x: 1, y: 2)
    var (x, y) = here
    x += y
    assert(x == 3 && here.x == 1)

    var .Some(n) = parse("7") else return
    n *= 2
    assert(n == 14)
}
```

Every name in the pattern is a variable. If you assign to only some of
them, the others are variables that never change. A part that owns memory
is never copied, so the variable takes it, and the place gives it up, as it
does for `var x = place`:

```wip,run
fn main() = {
    val pair = (1, String::of("a"))
    var (n, text) = pair // `pair` is given to the variables
    n += text.len()
    assert(n == 2)
}
```

```wip,error=E0404
fn main() = {
    val pair = (1, String::of("a"))
    var (n, text) = pair
    assert(pair.1 == "a") // given above
}
```

## What a binding is

A binding from a pattern is the place it matched, not a copy. Assigning
through it writes into the value that was matched. The bindings of a `var`
pattern, described above, are the exception: they are independent
variables. An owned closure that names a binding of plain data stores a
copy of it ([page 3](03-functions.md#functions-as-values)). Writing through
a binding is what `match` and `for` bindings are for:

```wip,run
enum Counter {
    Counting(n: i64)
    Stopped
}

fn main() = {
    var counter: Counter = .Counting(1)
    match counter {
        .Counting(n) => n += 1
        .Stopped => {}
    }
    assert(counter is .Counting(2))
}
```

You can assign through a binding wherever you could assign to what it
matched. A binding matched through an element, as in `items[at]`, writes
through the element's writing half (the part of a `lend fn` accessor that
lends the element for writing), as `items[at].note = …` would. It then
refers into the container for writing, so the container cannot change while
the binding still might:

```wip,run
struct Note {
    text: String = ""
}

struct Item {
    note: Option<Note> = .None
}

fn exclaim(items: &var Vec<Item>, at: i64) = match items[at].note {
    .Some(n) => n.text.push("!")
    _ => {}
}

fn main() = {
    var items: Vec<Item> = [Item(note: Note(text: "hi"))]
    exclaim(items, 0)
    assert(items[0].note is .Some(n) && n.text == "hi!")
}
```

A binding of plain data that is only read is a copy instead. "Only read"
means it is never assigned through, borrowed as `&var`, or passed by
reference. Because it is a copy, the place it came from can change while
the binding is in scope. A binding that is written through holds its place
until its arm or block ends:

```wip,run
struct Game {
    fruit: Option<i64> = 500
    score: i64 = 0
}

fn main() = {
    var game = Game()
    if game.fruit is .Some(points) {
        game.fruit = .None
        game.score += points
    }
    assert(game.score == 500 && game.fruit.isNone())
}
```

A binding also holds its place until its arm or block ends in two more
cases:

- It is borrowed where the borrow may be stored: in a view (a value that
  borrows), or by a call whose return value borrows. The borrow then points
  into the place after the arm.
- Another binding refers into it while that other binding is a place. In
  `.Some(n) => match n.inner { .Some(p) => &p.chosen … }`, `n` is such a
  binding.

A binding passed by reference to a call whose return value borrows nothing
is still a copy:

```wip,run
enum Shape {
    Circle(radius: f64)
    Square(side: f64)
}

view struct Size {
    measure: &f64
}

extend Shape {
    fn size(): Size = match self {
        .Circle(radius) => Size(measure: &radius)
        .Square(side) => Size(measure: &side)
    }
}

fn main() = {
    val shape = Shape::Square(side: 4.0)
    assert(shape.size().measure == 4.0)
}
```

A `val … else` goes further. A binding whose type is plain data takes a
copy, so the place it came from is free for the rest of the block. A
payload that owns memory is still bound as the place itself. The compiler
rejects writing through a copied binding, since that would change only the
copy:

```wip,run
struct Board {
    selected: Option<i64>
}

fn main() = {
    var board = Board(selected: 7)
    val .Some(id) = board.selected else {
        assert(false, "something is selected")
        return
    }
    // The place is free again: `id` is a copy of the number.
    board.selected = .None
    assert(id == 7)
    assert(board.selected.isNone())
}
```

A binding that owns memory, or holds a view, cannot be copied cheaply, so it
remains the place. If it is only read, it holds the place until its last
use, as a `str` holds its bytes, not until the end of its arm or block.
After its last use, you can assign to the place, move it, or pass it as
`&var`. This fits a common shape of code: a step that reads a value out of
its own state, makes a decision, and then changes the state:

```wip,run
struct Talk {
    who: String
}

struct Game {
    talking: Option<Talk>
    said: String
}

extend Game {
    var fn say(text: str) = {
        self.said = text
    }
}

fn main() = {
    var game = Game(talking: Talk(who: "Ada"), said: "")
    if game.talking is .Some(talk) {
        val greeting = "hello, \(talk.who)"
        game.say(greeting.toStr()) // `talk` is not used again
        game.talking = .None
    }
    assert(game.said == "hello, Ada" && game.talking.isNone())
}
```

The compiler rejects a use of the binding after the place has changed, and
points at that use, since it would read what is no longer there:

```wip,error=E0436
fn main() = {
    var slot: Option<String> = .Some(String::of("slot1.json"))
    if slot is .Some(path) {
        slot = .None
        assert(path.len() > 0) // `slot` changed above
    }
}
```

### Two things matched together

When you write a tuple as a `match`'s scrutinee, the compiler does not
build the tuple. It matches each element where it is, as a `match` on that
element alone would. So two references are matched through what they refer
to, a local variable is matched in place, and nothing is copied or moved
except what `move` takes:

```wip,run
enum Shape {
    Circle(radius: i64)
    Named(name: String)
}

fn same(a: &Shape, b: &Shape): bool = match (a, b) {
    (.Circle(x), .Circle(y)) => x == y
    (.Named(x), .Named(y)) => x == y
    _ => false
}

fn main() = {
    val one = Shape::Named("one")
    assert(same(one, one))
    assert(!same(one, Shape::Circle(radius: 1)))
}
```

The arms must be tuple patterns, `(p, q)`, or `_`. The compiler rejects a
name for the whole scrutinee, such as `pair => …`, because there is no
tuple to bind. A tuple held in a variable is an ordinary value, and is
matched as one.

### Through a reference

A pattern that tests a value (a variant, a number, a range, text, a slice,
or a tuple or struct taken apart) looks through every reference it meets,
at any depth, and tests what the reference refers to, as a `match` on the
reference itself would. A lookup returns an `Option<&T>`, and you match it
as the value it refers to:

```wip,run
enum Token {
    Word(text: String)
    Space
}

fn width(token: Option<&Token>): i64 = match token {
    .Some(.Word(text)) => text.len()
    .Some(.Space) => 1
    .None => 0
}

fn main() = {
    val tokens: Vec<Token> = [Token::Word(text: "hello"), Token::Space]
    assert(width(tokens.first()) == 5 && width(tokens.last()) == 1)
    assert("x7".chars().peekable().peek() is .Some('a'..='z'))
}
```

The `match` covers every case of what the reference refers to, so it needs
no `_`. A name in the position of the reference binds the reference itself:
`.Some(token)` gives `token: &Token`. A name below the reference is an
alias of what it names there, for reading only:

- You cannot assign through it.
- `match move` takes nothing from behind a reference.
- It borrows what the reference borrows, so you cannot use it after that
  changes.

### Through a box

A pattern that tests a value looks through a box (`own<T>`) in the same
way, at any depth, so a single pattern can take apart a tree whose children
are boxed. What a box holds belongs to the value that owns the box, so a
name below the box binds as a field's name would. If the value matched is a
place, the name is an alias into it. Under `match move`, the name takes its
part, and the `match` drops what the arm leaves and frees the box:

```wip,run
enum Tree {
    Leaf(value: i64)
    Named(name: String)
    Node(left: own<Tree>, right: own<Tree>)
}

fn leftmost(tree: &Tree): i64 = match tree {
    .Node(left: .Leaf(value), ..) => value
    .Node(left: .Node(left: .Leaf(value), ..), ..) => value
    _ => 0
}

fn leftName(tree: Tree): String = match move tree {
    .Node(left: .Named(name), ..) => name
    _ => String()
}

fn main() = {
    val tree = Tree::Node(left: own .Leaf(value: 1), right: own .Leaf(value: 2))
    assert(leftmost(tree) == 1)
    assert(tree is .Node(left: .Leaf(1), right: .Leaf(2)))
    val named = Tree::Node(left: own .Named("ann"), right: own .Leaf(value: 0))
    assert(leftName(named) == "ann")
}
```

As with a reference, the `match` covers every case of what the box holds,
and a name in the position of the box binds the box itself:
`.Node(left, ..)` gives `left: own<Tree>`.

## `var` before a name

Writing `var` before a name in any pattern (a `match` arm, an `is` test, a
`val` or a `for` loop) makes that name an independent variable. It holds its
part as `var name = part` would, and you can assign to it without changing
anything else. The pattern's other names are what they would be without
it. A temporary moves its part into the variable. From a place, plain data
is copied out, and the place keeps its own:

```wip,run
struct Point {
    x: i64
    y: i64
}

fn opened(count: i64): Result<Vec<i64>, str> =
    if count > 0 then [count] else .Err("none")

fn grow(list: &var Vec<i64>) = list.push(list.len())

fn main() = {
    val size = match opened(3) {
        .Ok(var list) => {
            grow(list)
            list.len()
        }
        .Err(..) => 0
    }
    assert(size == 2)

    if opened(2) is .Ok(var more) {
        more.push(9)
        assert(more.len() == 2)
    }

    val (count, var label) = (2, String::of("seen"))
    label.push(" twice")
    assert(count == 2 && label == "seen twice")

    val points = [Point(x: 1, y: 2), Point(x: 3, y: 4)]
    var total = 0
    for (x, var y) in points {
        y *= 10
        total += x + y
    }
    assert(total == 64 && points[1].y == 4)
}
```

A part that owns memory is never copied, so the variable takes it, and the
place it was in gives it up, as it does for `var x = place`. Through a
reference, nothing can be given up, so the compiler rejects such an arm;
bind the part for reading instead, and clone what you need to change. Such
an arm also cannot have a guard, because a guard that failed would leave
the value half taken.

```wip,error=E0404
enum Shape {
    Named(label: String)
    Dot
}

fn main() = {
    val shape = Shape::Named(label: String::of("tri"))
    match shape {
        .Named(var label) => label.push("angle")
        .Dot => {}
    }
    assert(shape is .Dot) // given to `label` above
}
```

In a `var` pattern, every name is already a variable, so the compiler
rejects `var` before a name, and its fix removes it:

```wip,error=E0136
fn main() = {
    var (a, var b) = (1, 2)
    a += b
}
```

## Patterns that must always match

A `val` without `else` and the binding of a `for` loop take apart every
value they receive, so their patterns cannot test anything:

```wip,error=E0434
fn main() = {
    val found: Option<i64> = .Some(1)
    val .Some(n) = found
    assert(n == 1)
}
```
