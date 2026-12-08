# 7. References and lending

## References

A reference is a parameter's type, which says what a call lends. A `&var`
reference exists only while the call it was passed to is running: it is
never a variable's type, a field's, or what a function answers, except for a
projection, below. A `&` reference may also be kept where a view is kept,
which the section on views says.

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn bump(value: &var i64) = {
    value += 1
}

fn main() = {
    val numbers = [1, 2, 3]
    assert(total(numbers) == 6)

    var count = 1
    bump(count)
    assert(count == 2)
}
```

A parameter declared `&T` is lent what it is given to read, and one
declared `&var T` to read and write, so an argument is written as itself:
a variable, a field or an element, as a literal or a call's answer is. The
type as declared decides, before a generic's type arguments are known. A
place lent to write must be one that may change, a `var` or a part of one,
or a `&var` parameter (E0412). The call does not show which of its
arguments it writes: an editor draws `var` before each, and says, over
one, the parameter it is lent to. An argument with no place of its own, a
literal or a call's answer, is lent where it is used, whether the call
makes a value or lends a place (a projection, below), so a caller is
written without knowing which:

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn main() = {
    assert(total([1, 2, 3]) == 6)
    val numbers: Vec<i64> = [4, 5]
    assert(total(numbers.items()) == 9) // `items()` lends the elements
}
```

`&` before an argument a reference parameter takes is refused, since the
parameter's type says it already, and `wip fix` takes it away (E0494); so
is `&` before a call's answer (E0493), and `var` after an `&`, which is
not written anywhere (E0494). `&` is the operator that
makes a reference value, where one is kept or given as a value: a `val`
that holds one, a view's field, a variant's payload, and an argument of a
parameter declared `T`, as `kept.push(&node)` gives a `Vec<&Node>` its
element. An element is a place, though its type's `at` may be called to
find it: `&numbers[0]` makes a reference to it, as `&numbers` does.

```wip,error=E0494
fn bump(value: &var i64) = {
    value += 1
}

fn main() = {
    var count = 1
    bump(&count)
}
```


```wip,error=E0493
fn total(values: &[i64]): i64 = values.len()

fn main() = {
    val numbers: Vec<i64> = [4, 5]
    assert(total(&numbers.items()) == 2)
}
```

A call's answer given where a `&var` is taken is lent to write, as a place
is: `fill(image.pixels())`.

A reference stands for what it refers to, so passing one on lends what it
refers to, and is written as passing a place of one's own is: a reference
parameter, a name a pattern binds behind a reference, and an element a
`for` walks are each given as themselves, and a reader does not have to
know how a name was made to know what a call lends. A closure is passed on
by its name, as a function is:

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn average(values: &[i64]): i64 = total(values) / values.len()

fn largest(rows: &[Vec<i64>], measure: &(row: &[i64]) => i64): i64 = {
    var most = 0
    for row in rows do
        most = most.max(measure(row))

    return most
}

fn main() = {
    assert(average([2, 4]) == 3)
    assert(largest([[1, 2], [5]], average) == 5)
}
```

A block that is an argument is lent as the argument would be: its value,
once it has left the block, is what is lent, so a `String` it answers is
passed where a `str` is taken, and a value where a `&` is. An `&` written
as a block's value borrows what the block holds, and is refused where it
would outlive it:

```wip,run
fn total(values: &[i64]): i64 = {
    var sum = 0
    for value in values do
        sum += value

    return sum
}

fn main() = {
    val sum = total({
        val first = 1
        [first, 2, 3]
    })
    assert(sum == 6)
}
```

This is what makes ownership cheap to check: since no `&var` outlives the
call it was made for, two writers of one place are only ever two arguments
of one call, and there is no lifetime to write down.

One thing besides a projection holds a `&var` past a call's start: a
closure kept in a `val` that writes what it captures. It holds its `&var`s
in its own block, to its last use, and is never copied ([page
3](03-functions.md#functions-as-values)), so it is the one writer of what
it captures while it lives.

## What may happen while a place is lent

While a place is lent for writing, nothing else may read or write it; while
it is lent for reading, nothing may write it. The check is on the place, so
lending two different fields of one struct at once is fine, and lending the
same one twice is not:

```wip,error=E0413
fn twice(a: &var i64, b: &var i64) = {
    a += b
}

fn main() = {
    var count = 1
    twice(count, count)
}
```

A place given to a call is lent when the call starts, once every argument
is worked out, in the order written. So a later argument may change it:
a method's receiver may be changed by the method's own argument.

```wip,run
struct Counter {
    items: Vec<i64> = Vec()
    seen: i64 = 0
}

extend Counter {
    var fn add(n: i64): i64 = {
        self.items.push(n)
        return self.items.len()
    }

    var fn record(n: i64) = {
        self.seen = n
    }
}

fn main() = {
    var counter = Counter()
    counter.record(counter.add(7))
    assert(counter.seen == 1)
}
```

What borrows where it is made — a `str`, a view, a closure — borrows from
there, so a later argument may not change what it borrows; and one that
moves a place an earlier argument names leaves nothing to lend:

```wip,error=E0414
struct Tag {
    name: String
}

extend Tag {
    var fn rename(): i64 = {
        self.name = String::of("renamed")
        return 0
    }
}

fn show(text: str, n: i64) = {}

fn main() = {
    var tag = Tag(String::of("first"))
    show(tag.name.toStr(), tag.rename())
}
```

## Projections: lending a place out of a call

A function may answer a reference where that reference is a place inside one
of its own reference parameters. The body says which place with `lend`, and
the caller gets a reference that lives as long as the call it stands in:

```wip,run
struct Board {
    cells: Vec<i64>
}

extend Board {
    fn at(index: i64): &i64 = lend self.cells[index]

    var fn at(index: i64): &var i64 = lend self.cells[index]
}

fn main() = {
    var board = Board([1, 2, 3])
    assert(board.at(0) == 1)
    board.at(0) = 10
    board.at(0) += 5
    assert(board.at(0) == 15)
}
```

A projection may also lend a constant table — a top-level `val` that is an
array, a struct, a tuple or a variant — or part of one, for reading. A
table lives as long as the program and nothing writes it, so a call that
lends only tables holds nothing of its arguments:

```wip,run
val LOW: [i64; 2] = [1, 2]
val HIGH: [i64; 2] = [30, 40]

struct Mode {
    high: bool = false
}

fn levels(mode: &Mode): &[i64] = if mode.high then lend HIGH else lend LOW

fn raise(mode: &var Mode, seen: &[i64]) = {
    mode.high = seen[0] < 10
}

fn main() = {
    var mode = Mode()
    // `levels` holds nothing of `mode`, which may be lent as `&var` beside it.
    raise(mode, levels(mode))
    assert(mode.high && levels(mode)[1] == 40)
}
```

A projection that lends a parameter's place on any path holds that
argument, as before; a number has no place to lend, and is answered by
value.

The two declarations above are a **lending pair**: one for reading, one for
writing, and where the call stands decides which is called. A `Vec`'s `at`,
a `Map`'s `at` and `values` are written this way.

## `lend fn`: the pair from one body

Where both halves would say the same thing, `lend fn` declares them both
from one body. `self` is `&Self` in one half and `&var Self` in the other,
and the result `&T` in one and `&var T` in the other; the body is checked
twice, once each way:

```wip,run
struct Board {
    cells: Vec<i64>
}

extend Board {
    lend fn at(index: i64): &i64 = lend self.cells[index]
}

fn main() = {
    var board = Board([1, 2, 3])
    assert(board.at(2) == 3)
    board.at(2) = 30
    assert(board.at(2) == 30)
}
```

Its result is written `&T`: a result that is not a reference lends nothing,
and one written `&var T` is told that the writing half makes it `&var` by
itself.

Generic code writes through `&var [T]` rather than through `c[i]`, because
the interfaces that answer `at` ask for the reading half alone; an
interface that asks for both halves of a lending pair is still to come.

## A function value that lends a place

A function type may answer a reference, as a projection does: `(s: &var
Settings) => &var bool` lends a place to write, `(s: &Settings) => &bool`
one to read. It takes exactly one reference, the one its place is in — the
type says which argument a call of it holds — and a `&var` place is lent
from a `&var` one. A projection that takes one reference is a value of it,
by its name or as `Type::name`; a `lend fn` gives its reading half, or its
writing half where a place to write is expected.

The value is code, as any function value is, and holds no reference: it is
kept in a field, a local, a list, and called later on whatever it is given.
Its call is a place, as a projection's call is — read, written, lent on —
and holds its reference argument until the statement ends. So a control can
keep the place it changes, and change it in the state it is given when it
is pressed:

```wip,run
struct Settings {
    darkMode: bool = false
    volume: i64 = 5
}

extend Settings {
    lend fn volume(): &i64 = lend self.volume
}

fn darkMode(s: &var Settings): &var bool = lend s.darkMode

// A control that keeps the place it changes.
struct Toggle<S> {
    place: (s: &var S) => &var bool
}

fn press<S>(toggle: &Toggle<S>, state: &var S) = {
    val now = toggle.place(state)
    toggle.place(state) = !now
}

fn main() = {
    var settings = Settings()
    val toggle = Toggle(place: darkMode)
    press(toggle, settings)
    assert(settings.darkMode)

    val louder: (s: &var Settings) => &var i64 = Settings::volume
    louder(settings) += 2
    assert(settings.volume == 7)
}
```

A projection that takes two references, `fn larger(a: &Grid, b: &Grid):
&i64`, is not a value of either type: which argument its place is in is
said only by its body (E0208). Call it where the place is used, or write a
projection of one.

A lambda is a value of it too, where one is expected: its body is a
projection's, `(s) => lend s.audio.volume`, and every path through it
lends a place of what it is given, never of what it captured.

### A field's path

Where a function that lends a place is expected, a chain of fields and
indices that begins with a dot is that lambda written short: `.darkMode`
is `(s) => lend s.darkMode`, and `.audio.volume` is `(s) => lend
s.audio.volume`. It is the same leading dot as `.Some` and `.grow()`,
which look a name up in the type expected: here, in what the function
expected is given. Anywhere else the chain is what it always was.

A path reads nothing where it is written; the place is found when it is
called, in what it is given then. An index is the one thing it keeps, its
value worked out where the path is written: a name's value, or any other
index's but a literal's, worked out once, left to right, so
`.rows[pick()]` names the row `pick()` answered then, however often the
path is called. A path that keeps one is an owned closure, `own<(s: &var
S) => &var T>`, and is written with `own` as an owned lambda that captures
is. One that keeps nothing is an owned closure where one is expected as it
is, so a control that takes one is given `.darkMode` alone:

```wip,run
struct Audio {
    volume: i64 = 5
}

struct Item {
    done: bool = false
}

struct Settings {
    darkMode: bool = false
    audio: Audio = Audio()
    items: Vec<Item> = Vec()
}

// It takes an owned one, which may keep an index; `.darkMode` keeps none.
fn turnOn(state: &var Settings, at: own<(s: &var Settings) => &var bool>) = {
    at(state) = true
}

fn raise(state: &var Settings, at: (s: &var Settings) => &var i64) = {
    at(state) += 1
}

fn main() = {
    var settings = Settings()
    settings.items.push(Item())
    turnOn(settings, .darkMode)
    raise(settings, .audio.volume)
    assert(settings.darkMode && settings.audio.volume == 6)

    // A path that keeps an index, called later.
    val at = 0
    val first: own<(s: &var Settings) => &var bool> = own .items[at].done
    first(settings) = true
    assert(settings.items[0].done)

    // An index worked out where the path is written, `1`, and kept.
    var row = 0
    val next: own<(s: &var Settings) => &var bool> = own .items[row + 1].done
    row += 1
    settings.items.push(Item())
    next(settings) = true
    assert(settings.items[1].done && row == 1)
}
```

A path takes its type from what is expected of it, as `.Some` does: with
nothing expected it is refused (E0315), and so is one that keeps an index
where only a plain function is expected (E0350). One that works an index
out is refused too where a closure lent for one call is expected, which
holds only references to what is around it, and the value the path works
out is nowhere else (E0350):

```wip,error=E0350
struct Sheet {
    rows: Vec<i64> = Vec()
}

fn pick(): i64 = 0

fn raise(s: &var Sheet, at: &(s: &var Sheet) => &var i64) = {
    at(s) += 1
}

fn main() = {
    var sheet = Sheet()
    sheet.rows.push(0)
    // Worked out first, `val row = pick()`, and indexed by `row`, it is one.
    raise(sheet, .rows[pick()])
}
```

A dot and a capital alone, `.None`, is always a variant.

Given to a generic function, a path waits for the other arguments, as a
lambda does, and where they say what it is a path of, its steps say the
type of its place: a field's type, what an index lends, what an `Option`
holds. A type argument named only there need not be written:

```wip,run
struct Screen {
    count: i64 = 3
    rows: Vec<String> = ["a", "b"]
}

// What it shows of a place, of whatever type.
fn shown<S, T>(
    s: &S,
    at: lend (s: &S) => &T,
    show: (t: &T) => String,
): String = show(at(s))

fn main() = {
    val screen = Screen()
    // `S` is `Screen`, by `&screen`; `T` is `i64`, then `String`, by the path.
    assert(shown(screen, .count, (n) => "\(n)") == "3")
    assert(shown(screen, .rows[1], (row) => row.clone()) == "b")
}
```

What it begins from is never worked out from the path, as a field's name
says nothing of the types that have one: where nothing else says it, the
path is refused (E0315).

### Both halves: a lending pair

A function that lends a place to write needs a `&var` to be called at all,
so it cannot be read through where only a `&` is held. `lend (s: &S) => &T`
is both halves in one value, as a `lend fn` is both in one declaration:
written as the half that reads, called with a `&` it reads, and called
with a `&var` it writes. A `lend fn` is a value of it by its name, and so
are a path and a lambda that lends, each half checked as its own; `own<lend
…>` holds two owned closures, each with its own copy of what it keeps, so
it keeps values that copy, the half of a captured pair that it calls,
and a share each of a captured `Shared`:

```wip,run
struct Settings {
    darkMode: bool = false
    volume: i64 = 5
}

extend Settings {
    lend fn volume(): &i64 = lend self.volume
}

// A control that shows its place from a `&` and changes it from a `&var`.
struct Toggle<S> {
    place: lend (s: &S) => &bool
}

fn shown<S>(toggle: &Toggle<S>, state: &S): bool = toggle.place(state)

fn press<S>(toggle: &Toggle<S>, state: &var S) = {
    val now = toggle.place(state)
    toggle.place(state) = !now
}

fn main() = {
    var settings = Settings()
    val dark: Toggle<Settings> = Toggle(place: .darkMode)
    assert(!shown(dark, settings))
    press(dark, settings)
    assert(shown(dark, settings))

    val level: lend (s: &Settings) => &i64 = Settings::volume
    level(settings) += level(settings)
    assert(settings.volume == 10)
}
```

A projection that only reads is no pair, nor is a lambda that lends
nothing: each has no half that writes.

### Passed on and joined

A call of a function value that lends is a place of the argument its type
names, since the value lends from that alone. So a body that lends may lend
one's call: a projection given a path passes it on, and a lambda that calls
two it captured, the second on what the first lends, joins them into one
path. A pair called where the body lends, and each pair called to make that
call's argument, is called in the half the body is checked as: written
once, read in the half that reads and written in the half that writes, as
a `lend fn`'s body is.

```wip,run
struct Audio {
    volume: i64 = 5
}

struct Settings {
    audio: Audio = Audio()
}

// A path given, its call passed on.
fn via(
    settings: &var Settings,
    place: (s: &var Settings) => &var i64,
): &var i64 = lend place(settings)

// Two paths joined into one.
fn joined<A, B, C>(
    outer: own<lend (a: &A) => &B>,
    inner: own<lend (b: &B) => &C>,
): own<lend (a: &A) => &C> = own (a: &A) => lend inner(outer(a))

fn main() = {
    var settings = Settings()
    via(settings, .audio.volume) = 6

    val volume = joined<Settings, Audio, i64>(.audio, .volume)
    volume(settings) += 1
    assert(volume(settings) == 7)
}
```

What the call is given decides what the body lends, as for a projection's
call. A lambda that calls a captured value on something it captured lends
what it captured, and a call on a temporary lends what ends with the call;
both are refused (E0418).

### A place that may not be there

A palette shown only while it is open, `palette: Option<Palette>`, or the
draft of a screen in one of its modes, has a place that is not always
there. `lend (s: &S) => Option<&T>` is the pair of one: called with a `&`
it answers a view of the place, or nothing, as a map's `get` does; called
with a `&var` and a function, it lends the place to the function where it
is there and answers whether it was. No `&var` is answered that a value
could keep: the place is lent for the call, as an argument always is.

A path says with `?` where its place may be missing: after a step that is
an `Option`, `.palette?.chosen`, and after a variant's name before the
field of it the path goes on to, `.mode.Editing?.draft`. A path with no
`?` is one too, its place always there:

```wip,run
struct Palette {
    chosen: i64 = 0
}

struct Draft {
    words: i64 = 0
}

enum Mode {
    Browsing
    Editing(draft: Draft)
}

struct Screen {
    palette: Option<Palette> = .None
    mode: Mode = .Browsing
    count: i64 = 0
}

// A control that shows its place where it is there, and changes it.
fn shown(at: lend (s: &Screen) => Option<&i64>, screen: &Screen): i64 =
    if at(screen) is .Some(n) then n else -1

fn bump(at: lend (s: &Screen) => Option<&i64>, screen: &var Screen): bool = {
    val changed = at(screen, (n) => n += 1)
    return changed
}

fn main() = {
    var screen = Screen()
    assert(shown(.palette?.chosen, screen) == -1)
    assert(!bump(.palette?.chosen, screen))

    screen.palette = Palette()
    assert(bump(.palette?.chosen, screen))
    assert(shown(.palette?.chosen, screen) == 1)

    screen.mode = .Editing(draft: Draft())
    assert(bump(.mode.Editing?.draft.words, screen))
    assert(bump(.count, screen))
}
```

A path given the enum itself begins with the variant, `.Editing?.draft`,
as a lambda's chain may, `(m) => lend m.Editing?.draft`:

```wip,run
struct Draft {
    words: i64 = 0
}

enum Mode {
    Browsing
    Editing(draft: Draft)
}

fn bump(at: lend (m: &Mode) => Option<&i64>, mode: &var Mode): bool = {
    val changed = at(mode, (n) => n += 1)
    return changed
}

fn main() = {
    var mode = Mode::Editing(draft: Draft())
    assert(bump(.Editing?.draft.words, mode))
    var browsing = Mode::Browsing
    assert(!bump(.Editing?.draft.words, browsing))
}
```

An index followed by `?` is a lookup, as in an expression: `.documents[id]?`
reads the element by the container's `get`, and writes it through
`x[k]` where `get` finds it, both with the value the path keeps, so the
element written is the one `get` found. A view kept in an arena is
reached so by its handle, and once it is removed the path finds nothing.
The path keeps the handle, so it is owned:

```wip,run
import std::collections::{Arena}

struct Document {
    words: i64 = 0
}

struct Notes {
    documents: Arena<Document> = Arena()
}

fn grow<S>(s: &var S, at: own<lend (s: &S) => Option<&i64>>): bool = {
    val grew = at(s, (n) => n += 1)
    return grew
}

fn main() = {
    var notes = Notes()
    val id = notes.documents.add(Document())
    assert(grow(notes, own .documents[id]?.words))
    assert(notes.documents[id].words == 1)
    notes.documents.remove(id)
    assert(!grow(notes, own .documents[id]?.words))
}
```

A path with `?` is refused where a place always there is expected, and so
is a `?` after a step that is no `Option`, and a variant that holds
nothing. A pair of a `lend fn` is not one of a place that may not be
there: written as a path, it is.

What a pair answers to a `&` is a view of a place in its argument, and of
nothing in the pair, which is made from its parameter and never from what
it captured. So a function given pairs and the state they reach says
`from` the state alone, whether the state's type is known or a type
parameter, and what holds the pairs may change while the answer is read.
A function value that is no pair, though its type answers the same, may
answer what it captured, and its call borrows the value as well:

```wip,run
struct Screen {
    title: String = "Notes"
    subtitle: Option<String> = .None
}

type Place<S, T> = own<lend (s: &S) => Option<&T>>

// The place of row `at`, in whatever state the rows reach.
fn text<S>(
    rows: &Vec<Place<S, String>>,
    state: &S,
    at: i64,
): Option<&String> from state = rows[at](state)

fn main() = {
    val screen = Screen()
    var rows: Vec<Place<Screen, String>> = [.title, .subtitle?]
    assert(text(rows, screen, 1).isNone())
    val title = text(rows, screen, 0)
    rows.clear()
    assert(title is .Some(t) && t == "Notes")
}
```

A lambda is one where it lends through a chain from its parameter, with
`?` where the chain may end: its half that reads is the chain as written,
and its half that writes is made from the same chain, each pair in it
called with a `&var`, and one whose place may not be there given the rest
of the chain as its function. So a path that may end is joined to the
place inside, and a pair whose place always is is handed on as one,
`(s) => lend total(s)`:

```wip,run
struct Palette {
    chosen: i64 = 0
}

struct Screen {
    palette: Option<Palette> = .None
    count: i64 = 0
}

// `place`, in what `path` reaches.
fn through<P, C, T>(
    path: own<lend (s: &P) => Option<&C>>,
    place: own<lend (c: &C) => Option<&T>>,
): own<lend (s: &P) => Option<&T>> = own (s: &P) => lend place(path(s)?)?

fn main() = {
    val chosen = through<Screen, Palette, i64>(.palette?, .chosen)
    var screen = Screen()
    assert(!chosen(screen, (n) => n += 1))

    screen.palette = Palette()
    assert(chosen(screen, (n) => n += 1))
    assert(chosen(screen) is .Some(1))

    val count: own<lend (s: &Screen) => &i64> = .count
    val maybe: own<lend (s: &Screen) => Option<&i64>> = own (s: &Screen) =>
        lend count(s)
    assert(maybe(screen, (n) => n = 5))
    assert(screen.count == 5)
}
```

The half that writes is made of the chain, so the body is one: a body
that chooses between places, a `?` on a call that answers a value, and a
step through what the lambda captured are refused (E0349, E0418). So is
an index that is not a name, a literal or a field of one, `s.rows[pick()]?`:
a lambda is code run at each call, and its half that writes works a place
out more than once, so the index would be asked again. One worked out
before the lambda, `val at = pick()`, is indexed by `at`; one read at each
call is a field of what the lambda is given, `s.rows[s.selected]?`
(E0349).

## Views

A `str` is a view of bytes that belong to something else, and so is a
`view struct` — a struct that may hold a `str` or a reference. A view is
checked against what it borrows: where the owner changes, the view is stale,
and using it is refused. A C string made from a `String` is checked the
same way ([page 11](11-c.md)), though it may be held wherever a `cstring`
may:

```wip,error=E0436
fn main() = {
    var text = String::of("hello")
    val view = text.toStr()
    text.push(" again")
    assert(view.len() == 5)
}
```

A view struct is declared with `view` before `struct`, and may be used
wherever the thing it borrows outlives it:

```wip,run
view struct Words {
    text: str
    at: i64
}

extend Words {
    static fn of(text: str): Words = Words(text:, at: 0)

    fn rest(): str = self.text[self.at..]
}

fn main() = {
    val whole = "one two"
    val words = Words::of(whole)
    assert(words.rest() == "one two")
}
```

Whether a type borrows is read from its fields. A struct that is not a
view cannot hold a `str`, a reference or a view, nor a generic type given
one for a parameter its fields hold — an `Option<str>`, a `Vec<str>` — and
is refused with the fix that makes it one (E0427). A generic type that
names its parameter without holding a value of it is plain data whatever
it is given: a `Handle<str>` is a slot and a generation, which name text
in an `Arena` and hold none of it, and is kept anywhere:

```wip,run
import std::collections::{Arena, Handle}

struct Named {
    at: Handle<str>
}

fn main() = {
    var names: Arena<str> = Arena()
    val named = Named(at: names.add("pear"))
    assert(names[named.at] == "pear")
}
```

```wip,error=E0427
struct Named {
    label: Option<str>
}

fn main() = {}
```

What a call answers borrows an argument only where the argument's type
can hold what the answer refers to, by the callee's signature: a `&Node`
cannot point into a `str`, so a lookup by name borrows the tree and not
the name. A reference argument whose type holds it as
its own lends its place; one that reaches it through a borrow lends what
it borrows, so `words.next()` borrows the text and not `words`. A closure
it is given lends only what calling it may give back — its result, and what
it writes through a `&var` it is passed — so a test answering `bool`
lends nothing it captured, and `self.nodes.find((node) => node.name ==
name)` borrows `self` and not `name`:

```wip,run
struct Node {
    size: i64
    name: String
}

struct Tree {
    nodes: Vec<Node>
}

view struct Found {
    node: &Node
}

extend Tree {
    fn first(name: str): Found = Found(node: &self.nodes[0])

    fn named(name: str): Option<&Node> from self = self.nodes.find((node) =>
        node.name == name)
}

fn main() = {
    val tree = Tree([Node(size: 3, name: "root")])
    var name = String::of("a")
    val found = tree.first(name.toStr())
    name.clear()
    assert(found.node.size == 3)
    var wanted = String::of("root")
    val root = tree.named(wanted.toStr())
    wanted.clear()
    assert(root is .Some(node) && node.size == 3)
}
```

A `view enum` is an enum whose variants may borrow, as a view struct's
fields may. It is checked the same way, and what a `match`
binds from one borrows what the enum borrowed:

```wip,run
view enum Token {
    Word(text: str)
    Number(value: i64)
    End
}

fn first(text: str): Token = {
    val trimmed = text.trim()
    if trimmed.isEmpty() then
        return .End

    return match trimmed.toInt() {
        .Ok(value) => .Number(value)
        .Err(..) => .Word(trimmed)
    }
}

fn main() = {
    val line = String::of("  hello ")
    val word = match first(line.toStr()) {
        .Word(text) => text
        _ => ""
    }
    assert(word == "hello")
}
```

A tree of views — a screen's, built from a model for one frame — is a
`view enum` whose variants hold the others in a `Vec`, and the model
cannot change while the tree is in use.

## A reference kept as a view

A `&` reference is a view. It may be a type argument — `Option<&Node>`,
`Vec<&Node>` — a local, a view's field and a variant's payload, and it
borrows what it points into, as a `str` borrows its bytes. `&place` is
written wherever a reference is expected: a local's value, an assignment to
one, a variant's payload. A local whose whole value is `&place` holds a
reference without its type written, and so does one whose whole value is
an `if` or a `match` each branch of which ends in one — `val shown = if
lit then &bright else &dim`; a `&` that is part of a value — a tuple's
element — needs the type said. A slice has nothing of fixed size to
copy, so a local or an array given a slice read through a reference — a
parameter `bytes: &[u8]`, a constant of embedded bytes or a list, a call
that lends one — holds the reference: `val all = bytes`, `[bytes, rest]`,
`val view = list.items()`, which borrows `list` as `&list.items()` would. A
`var` holding one may be pointed somewhere else. Reading it reads what it
refers to, as reading a reference parameter does:

```wip,run
struct Node {
    size: i64
}

struct Tree {
    nodes: Vec<Node>
}

extend Tree {
    fn find(size: i64): Option<&Node> = {
        for i in 0..self.nodes.len() do
            if self.nodes[i].size == size then
                return &self.nodes[i]

        return .None
    }
}

fn main() = {
    val tree = Tree([Node(size: 1), Node(size: 2)])
    val found = tree.find(2)
    assert(found.isSome())
    var at = &tree.nodes[0]
    assert(at.size == 1)
    at = &tree.nodes[1]
    assert(at.size == 2)
    val first = tree.nodes[0].size
    val larger = if first > 1 then &tree.nodes[0] else &tree.nodes[1]
    assert(larger.size == 2)
}
```

What it points into must not change while it is used, and it cannot
leave the function or block that holds that place (E0436, E0437):

```wip,error=E0436
struct Node {
    size: i64
}

fn main() = {
    var nodes = Vec::of([Node(size: 1)])
    val first = &nodes[0]
    nodes.clear()
    assert(first.size == 1)
}
```

A block's locals end where the block does, or where a `break` or a
`continue` leaves it, and what borrows one is not used past there. A
closure lent for a call refers to what it captured, so one that captured
a local of a block is not the block's value, nor an `if`'s or an arm's
(E0437); one that captured a local of a block around it is:

```wip,error=E0437
fn call(f: &() => i64): i64 = f()

fn main() = {
    val base = 1
    assert(call({ () => base + 1 }) == 2)
    call({
        val step = 2
        () => base + step
    })
}
```

A lambda written in a loop makes its closure in the same place on every
pass, so a closure kept from a pass would refer to what a later pass
captured: it is not used once the pass that made it has ended, at the end
of the body or at a `continue` (E0436). One kept past a `break` is still
good, since no pass makes it again:

```wip,error=E0436
fn pick(old: Option<&() => i64>, new: Option<&() => i64>): Option<&() => i64> =
    if old.isSome() then old else new

fn main() = {
    val values = [10, 20, 30]
    var first: Option<&() => i64> = .None
    for value in values do
        first = pick(first, .Some(() => value))
}
```

What a call answers lives until the end of the statement that made it,
wherever in the statement that is, a branch of an `if` or an arm of a
`match` too, so a view a branch answers is read whole by what the
statement does with it:

```wip,run
fn shown(text: str): i64 = text.len()

fn main() = {
    val name = String::of("Ada")
    for loud in [false, true] {
        val length = shown(if loud then "say \(name)".toStr() else name.toStr())
        assert(length == if loud then 7 else 3)
    }
}
```

A reference into it lives no longer than the statement: a `val` that keeps one is refused
(E0437), whether it names it or takes it apart, with an `else` or as a
tuple. An `is` and a `match` keep what they look at while they last, and
a value bound first lives as long as its block:

```wip,error=E0437
fn names(): Vec<String> = ["Ada".toString()]

fn main() = {
    if names().first() is .Some(name) then
        assert(name == "Ada")

    val held = names()
    val .Some(first) = held.first() else return
    assert(first == "Ada")
    val .Some(gone) = names().first() else return
    assert(gone == "Ada")
}
```

A reference passes on as the value it is: `?` on an
`Option<&T>` answers the `&T`, a method of `T` is given the reference
itself, and what is reached through one kept in a variable — the elements
of a `&Vec<T>`, walked — borrows what that variable points into. What a
function a call is given makes of a reference borrows what the reference
did: `map` on an `Option<&String>`, making a `str` of it, answers an
`Option<str>` that borrows the `String`. So a chain of
lookups, and a list of references gathered from one, leave the function
that received the reference:

```wip,run
import std::json
import std::json::{Json}

fn kind(node: &Json): Option<str> = node.get("kind")?.asText()

fn named(node: &Json, wanted: str): Vec<&Json> = {
    var found: Vec<&Json> = Vec()
    if node.get("inner").flatMap((inner) => inner.asArray()) is .Some(nodes) {
        for child in nodes.items() do
            if kind(child) == wanted then
                found.push(&child)
    }
    return found
}

fn main() = {
    val .Ok(tree) = json::parse(
        "{\"inner\": [{\"kind\": \"Fn\"}, {\"kind\": \"Var\"}]}",
    ) else {
        return
    }
    assert(named(tree, "Fn").len() == 1)
}
```

A place read through a view's `&` field — `self.ast.names[0]` in a
checker that holds the syntax tree it checks — borrows what that field
borrows, not the view. A view holds no `&var`, so nothing done to the view
changes what its `&` points at: in its own methods that is the caller's,
as a reference parameter's referent is, so an element read through the
field is kept across a call that writes the view, given to one, or walked
while the view changes, and text read through it is answered as the
view's. A place the view owns is part of it, as before:

```wip,run
struct Ast {
    names: Vec<String>
}

view struct Lowerer {
    ast: &Ast
    errors: Vec<String>
}

extend Lowerer {
    var fn report(text: str) = self.errors.push("unknown: \(text)")

    var fn check() = {
        for name in self.ast.names.items() do
            if name.isEmpty() then
                self.report(self.ast.names[0].toStr())

        val first = &self.ast.names[0]
        self.errors.clear()
        assert(first == "a")
    }
}

fn main() = {
    val ast = Ast(names: ["a", ""])
    var lowerer = Lowerer(ast: &ast, errors: Vec())
    lowerer.check()
}
```

A `&var` is kept nowhere: a view may be copied, and two copies of a
`&var` would each write one place. A struct or an enum that holds a `&`
is declared `view`, as one that holds a `str` is.

Nor is what a `&var` reaches kept by another argument: a
call that writes a context — a parser stepped with the machine it fills —
leaves a view argument borrowing what it borrowed, and the caller goes on
writing the context. A body that would keep a view of it is refused
(E0447); a value argument, and what a `&` reaches, may be kept where the
signature says so, as the next section shows:

```wip,run
struct Vm {
    names: Vec<String>
}

view struct Parser {
    source: str
    at: i64
}

extend Parser {
    var fn step(vm: &var Vm) = {
        vm.names.push(self.source[self.at..self.at + 1])
        self.at += 1
    }
}

fn main() = {
    var vm = Vm(names: Vec())
    val text = String::of("ab")
    var parser = Parser(source: text.toStr(), at: 0)
    parser.step(vm)
    parser.step(vm)
    assert(vm.names.len() == 2)
}
```

## What a signature says about borrows

What a call does with what borrows is read from the callee's signature
alone, so a caller never looks into a body. Unless it says otherwise, a
call's result borrows every argument whose type can hold what it refers
to, a call keeps nothing of its arguments, and a method leaves its
receiver borrowing what it borrowed. Three clauses after the signature
say otherwise, and the body is held to each, so a caller relies on the
signature, and changing a body never breaks one:

| Clause | What it overrides | The body is held to |
|---|---|---|
| `: T from a, self.field` | the result borrows every argument whose type can hold what it refers to | answering nothing else (E0437) |
| `keeps a, self` | a call keeps nothing in its `&var` arguments | storing nothing else (E0449) |
| `empties` | the receiver goes on borrowing what it borrowed | every field that can hold a view emptied, on every path (E0463) |

They are written in that order, after the result type, and combine: a
method that empties a list of views and fills it from what it is given
says both, and a call leaves the list borrowing that alone:

```wip,run
view struct Words {
    words: Vec<str> = Vec()
}

extend Words {
    var fn refill(line: str) keeps line empties = {
        self.words = Vec()
        for word in line.split(" ") do
            self.words.push(word)
    }
}

fn main() = {
    var line = String()
    var words = Words()
    var count = 0
    for text in ["a b", "c d e"] {
        line.clear()
        line.push(text)
        words.refill(line.toStr())
        count += words.words.len()
    }
    assert(count == 5)
}
```

Each is a word only there, so a method may still be named `from`, `keeps`
or `empties`. A body that stores what its `keeps` does not name is refused
with the fix that names it (E0449). A view refused because what it borrows
changed (E0436), where it borrows through a function of the program that
could have said less — a result with no `from`, a method that empties with
no `empties` — is offered the word, with its fix, where saying it would
have kept the view good.

### `from`: what a call answers

What a call answers borrows what its arguments' types can hold, which is
read from the signature alone; a helper of a view that owns as well as
borrows answers what borrows the whole view, and a function of two texts
answers what borrows both. `from` after the result type says what it
borrows instead, and nothing else: a parameter, whose place and what it
borrows, or `self.ast`, a `&`, `str` or view field of one, what the
parameter borrows and not its place. The body is held to it (E0437), and
the caller keeps only what it names:

```wip,run
struct Ast {
    names: Vec<String>
}

view struct Lowerer {
    ast: &Ast
    errors: Vec<String>
}

extend Lowerer {
    fn text(i: i64): str from self.ast = self.ast.names[i].toStr()
}

fn label(name: str, fallback: str): str from name =
    if name.isEmpty() then "?" else name

fn main() = {
    val ast = Ast(names: ["ab"])
    var lowerer = Lowerer(ast: &ast, errors: Vec())
    val text = lowerer.text(0)
    lowerer.errors.push("the view changes; the text is the tree's")
    assert(text == "ab")
    var fallback = String::of("none")
    val named = label("given", fallback.toStr())
    fallback.push("!")
    assert(named == "given")
}
```

A `str` field is named as a `&` field is, since its bytes are never what
holds it: a reader that holds its source answers the source's text, which
stays good while the reader changes and goes bad where the source does:

```wip,run
view struct Reader {
    source: str
    notes: Vec<String>
}

extend Reader {
    fn text(lo: i64, hi: i64): str from self.source = self.source[lo..hi]
}

fn main() = {
    val source = String::of("fn main")
    var reader = Reader(source: source.toStr(), notes: Vec())
    val word = reader.text(0, 2)
    reader.notes.push("the reader changes; the text is the source's")
    assert(word == "fn")
}
```

### `keeps`: what a call stores

A call keeps nothing of its arguments unless its signature says `keeps`
and the parameters whose values it may keep in its `&var` arguments, the
receiver of a `var fn` among them. A view's method given text it only
reads leaves the view borrowing what it borrowed, so the text may end
while the view goes on; a method that keeps says so, and what it is given
stays borrowed by what keeps it:

```wip,run
view struct Printer {
    src: str
    out: String
}

extend Printer {
    var fn line(text: str) = self.out.push(text)
}

view struct Words {
    words: Vec<str>
}

extend Words {
    var fn add(word: str) keeps word = self.words.push(word)
}

fn main() = {
    val source = String::of("a b")
    var printer = Printer(src: source.toStr(), out: String())
    var words = Words(words: Vec())
    for part in source.toStr().split(" ") {
        // `text` ends with each turn, and nothing kept it.
        val text = String::of(part)
        printer.line(text.toStr())
        // `part` borrows `source`, which lasts.
        words.add(part)
    }
    assert(printer.out == "ab" && words.words.len() == 2)
}
```

The body is held to it: one that stores a parameter its `keeps` does not
name in a `&var` parameter's place, by assignment or by a call that keeps
it, is refused, with a fix that names it (E0449). So is one that stores a
reference made from what a parameter refers to — `&thing.name` of a
`thing: &Thing`, a view a method of `thing` answers, an element a `for`
over it binds — since that borrows what the parameter borrows. A value of
a type parameter counts, since an instance may make it a `str`, which is
why `Vec`'s `push` says `keeps value`; so does a value of a type that
holds one, and a call's result, of the arguments its signature says it
borrows. A `Handle<T>` holds no `T`, so a method that takes a value out by
its handle and keeps the value keeps nothing of the handle:

```wip,run
import std::collections::{Arena, Handle}

struct Shelf<T> {
    items: Arena<T> = Arena()
    taken: Vec<T> = Vec()
}

extend Shelf<T> {
    var fn put(item: T): Handle<T> keeps item = self.items.add(item)

    var fn take(handle: Handle<T>) = {
        if self.items.remove(handle) is .Some(item) then
            self.taken.push(item)
    }
}

fn main() = {
    var shelf: Shelf<str> = Shelf()
    val pear = shelf.put("pear")
    shelf.take(pear)
    assert(shelf.taken == ["pear"] && shelf.items.isEmpty())
}
```

A generic body that keeps a `T` and does not say so is refused:

```wip,error=E0449
struct Bag<T> {
    items: Vec<T>
}

extend Bag<T> {
    var fn put(item: T) = self.items.push(item)
}

fn main() = {}
```

A closure stores what its body stores. One that stores what it captured
in what else it captured, `() => names.push(name.toStr())`, stores it
from where it is made, wherever it is called: the variable it stores in
borrows what was stored from there, as an assignment's would (E0436), a
reference into a captured variable among it, and what it stores through
a `&var` parameter goes to the caller, so it may borrow only what a
reference parameter refers to (E0437):

```wip,error=E0436
fn run(f: &var () => void) = f()

fn main() = {
    var names: Vec<str> = Vec()
    {
        val name = "ann".repeat(2)
        run(() => names.push(name.toStr()))
    }
    assert(names.len() == 1)
}
```

`keeps` names parameters that are not `&var`, in a function that has a
`&var` parameter to keep them in. A method's receiver is named `self`,
where it is `&` or a value — a `fn` or a `move fn`, not a `var fn`, whose
receiver is lent for writing: a
method that fills a list with views of what it holds keeps `self`, and
the list then borrows the receiver. An interface's method says what it
keeps, and an implementation keeps no more; a call through a function
value says nothing, and is taken to keep every argument:

```wip,run
struct Shelf {
    names: Vec<String>
}

view struct Label {
    text: str
}

extend Shelf {
    fn labelled(labels: &var Vec<Label>) keeps self = {
        labels.clear()
        for name in self.names do
            labels.push(Label(text: name.toStr()))
    }
}

fn main() = {
    val shelf = Shelf(names: ["apple", "pear"])
    var labels: Vec<Label> = Vec()
    shelf.labelled(labels)
    assert(labels.len() == 2 && labels[1].text == "pear")
}
```

### `empties`: what a call leaves

A list of views borrows what its views borrow, until it is given a new
value, which borrows what that value does. A method may say after its
signature that it does the same, `empties`: a call leaves the receiver
holding no view, so it borrows nothing from then on, until something is
put in it again. The library's containers say it of `clear`
and `takeAll`, so a list kept from one line to the next, for its room, is
cleared and filled while the line it borrowed changes:

```wip,run
fn main() = {
    var line = String()
    var words: Vec<str> = Vec()
    var count = 0
    for text in ["a b", "c d e"] {
        words.clear()
        line.clear()
        line.push(text)
        for word in line.toStr().split(" ") do
            words.push(word)

        count += words.len()
    }
    assert(count == 5)
}
```

A program's own container says it in one word:

```wip
view struct Words {
    words: Vec<str> = Vec()
    count: i64 = 0
}

extend Words {
    var fn clear() empties = {
        self.words.clear()
        self.count = 0
    }
}
```

Only a `var fn` says it, since only it changes its receiver (E0462), and
the body is held to it: each field of `self` that can hold a view is, at
every way out, assigned a value that borrows nothing of `self`, or emptied
by a call that empties, after the last thing of `self` put in it (E0463).
An interface's method may say it, and then each implementation does:

```wip,error=E0463
view struct Words {
    words: Vec<str> = Vec()
    count: i64 = 0
}

extend Words {
    var fn reset() empties = {
        self.count = 0
    }
}

fn main() = {
    var words = Words()
    words.reset()
}
```

A view taken from the receiver before the call is the receiver's no
longer, and still borrows what it did.

## What a thread may borrow

A reference lives for the call it is lent to, so a thread may borrow
where the call that starts it does not answer until it has ended:
`future::both`, `each` and `map`. The closures they
run are checked as a call's arguments are, which is what keeps threads
from racing: a place one writes, no other reaches, and a place several
reach, all only read. The one way to change a place through a `&` is
`std::sync`'s `Atomic` and `Mutex`, each safe from any number of threads.
