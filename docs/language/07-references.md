# 7. References and lending

This page explains how a Wip program refers to a value without owning it.
If you know Rust, much of it will look familiar. There are shared
references, written `&T`, and mutable references, written `&var T`. The
compiler checks that no reference outlives the value it points to, and
that nothing reads a value while something else writes it. The difference
is that you never write a lifetime. Wip makes that possible with two
rules:

- **A mutable reference is second-class.** A `&var` exists only as a
  parameter, for the duration of one call. You cannot store it in a
  variable or a field, or return it from a function. (The one exception,
  projections, is described below.)
- **A shared reference can be stored.** You can keep a `&` in a local
  variable, in a field, or in a type such as `Option<&Node>`. A stored
  reference is a *view*. The compiler tracks what each view borrows from,
  and rejects any use of a view after the value it borrows from has
  changed.

Throughout this page, a *place* is anything you can name, pass by
reference, and assign to: a variable, a field, an element of a container,
or what a reference points to. It corresponds to a place expression in
Rust. Passing a place to a call by reference is called *lending* it.

## References

A reference type is usually the type of a parameter. It declares what a
call borrows from its caller: `&T` to read, and `&var T` to read and
write. A `&var` reference exists only while the call it was passed to is
running. It is never the type of a variable or a field, and a function
never returns one, except for a projection (described below). A `&`
reference can also be stored, wherever a view can be, as the section on
views explains.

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

You pass an argument to a reference parameter by writing the argument
itself, with no `&` in front of it. The parameter alone decides how the
argument is borrowed: a parameter declared `&T` borrows it for reading,
and a parameter declared `&var T` borrows it for reading and writing. So
you pass a variable, a field or an element the same way you pass a
literal or the return value of a call. The parameter's type as declared
decides this, before a generic function's type arguments are known.

A place passed to a `&var` parameter must be mutable: a `var`, part of a
`var`, or a `&var` parameter. Otherwise the compiler rejects the call
(E0412).

Nothing at the call site marks which arguments a call writes to. An
editor shows it for you instead: it draws `var` before each such
argument, and hovering over one shows the parameter it is passed to.

An argument that has no place of its own, such as a literal or the return
value of a call, is borrowed where it is used. This is the same whether
the call produces a value or lends a place (a projection, described
below), so you can write the caller without knowing which:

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

Writing `&` before an argument to a reference parameter is a compile
error, because the parameter's type already states it (E0494); `wip fix`
removes it. The compiler also rejects `&` before a call's return value
(E0493), and `var` after an `&`, which is not valid anywhere (E0494).

You use the `&` operator when a reference is a value in its own right,
one that is stored or moved somewhere:

- in a `val` that holds a reference;
- in a view's field;
- in a variant's payload;
- as the argument to a parameter declared `T`, as in `kept.push(&node)`,
  which gives a `Vec<&Node>` its element.

An element is a place, even though finding it may call its type's `at`
method. So `&numbers[0]` makes a reference to the element, as `&numbers`
makes one to the whole.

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

A call's return value passed to a `&var` parameter is lent for writing,
in the same way as a place: `fill(image.pixels())`.

A reference stands for the value it refers to. When you pass a reference
on to another call, the call borrows that value, and you write it the
same way as passing a place you own. Each of these is passed as itself:

- a reference parameter;
- a name that a pattern binds behind a reference;
- an element that a `for` loop iterates over.

So you do not need to know how a name was introduced to see what a call
borrows. You pass a closure on by its name, as you pass a function:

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

A block used as an argument is lent the same way as any other argument.
What the call borrows is the block's value, after it has left the block.
So a block that evaluates to a `String` can be passed where a `str` is
expected, and a block that evaluates to a value can be passed where a `&`
is expected. An `&` written as a block's value borrows from what the
block holds, and the compiler rejects it if it would outlive the block:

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

These rules are what make ownership cheap to check. No `&var` outlives
the call it was created for, so the only way to have two mutable
references to one place is as two arguments of the same call, where the
compiler can see both. There is no lifetime to write down.

Besides a projection, one other thing holds a `&var` beyond the start of
a call: a closure stored in a `val` that writes to what it captures. It
holds its `&var` references within its own block, up to its last use,
and it is never copied ([page 3](03-functions.md#functions-as-values)).
So while it exists, it is the only writer of what it captures.

## What may happen while a place is borrowed

The rule is the one Rust enforces: many readers or one writer. While a
place is lent for writing, nothing else may read or write it. While it is
lent for reading, nothing may write it. The compiler checks this for each
place separately, so you can lend two different fields of one struct at
the same time, but not the same field twice:

```wip,error=E0413
fn twice(a: &var i64, b: &var i64) = {
    a += b
}

fn main() = {
    var count = 1
    twice(count, count)
}
```

A place passed to a call is lent when the call starts, after every
argument has been evaluated in the order written. So a later argument can
still change the place. For example, a method's own argument can change
the method's receiver:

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

A value that borrows from the moment it is created, such as a `str`, a
view or a closure, borrows from that point on. So a later argument may
not change what an earlier one borrows. And a later argument that moves
a place an earlier argument names leaves nothing to lend. The compiler
rejects this:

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

Sometimes a function needs to give its caller access to a place inside
one of its arguments, as an accessor or an indexing method does. Such a
function is a *projection*: it returns a reference to a place inside one
of its own reference parameters. The body names the place with a `lend`
expression. The caller gets a reference that lives as long as the call
expression it appears in, and the call is itself a place, which you can
read or assign to:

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

A projection can also lend a constant table, or part of one, for
reading. A constant table is a top-level `val` that holds an array, a
struct, a tuple or a variant. A table lives as long as the program and
nothing writes to it, so a call that lends only tables holds on to none
of its arguments:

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

A projection that lends a place in a parameter on any path holds that
argument, as before. A constant that is a number is not a table: it has no
place to lend, so a function returns it by value.

The two `at` declarations in the first example form a **lending pair**:
one for reading and one for writing. Where the call appears decides which
of the two is called. `Vec`'s `at`, and `Map`'s `at` and `values`, are
written this way.

## `lend fn`: the pair from one body

When both halves of a pair would have the same body, `lend fn` declares
both of them from one. In the reading half, `self` is `&Self` and the
result is `&T`. In the writing half, `self` is `&var Self` and the result
is `&var T`. The compiler checks the body twice, once for each half:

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

You write the result type as `&T`. A result that is not a reference would
lend nothing. If you write `&var T`, the compiler tells you that the
writing half makes it `&var` on its own.

Generic code writes through a `&var [T]` rather than through `c[i]`,
because the interfaces that provide `at` require only the reading half.
An interface that requires both halves of a lending pair is not available
yet.

## A function value that lends a place

You can store a projection as a function value, so that code decides
later which place to read or change. A function type can return a
reference, as a projection does: `(s: &var Settings) => &var bool` lends
a place for writing, and `(s: &Settings) => &bool` lends one for reading.
Such a type takes exactly one reference, the one that contains the
place, so the type itself states which argument a call holds. A `&var`
place is lent only from a `&var` reference.

A projection that takes one reference is a value of such a type. You
refer to it by its name, or as `Type::name`. A `lend fn` gives its
reading half, or its writing half where a place to write is expected.

The value is code, like any function value, and holds no reference. You
can store it in a field, a local or a list, and call it later on
whatever you pass it. Its call is a place, as a projection's call is: you
can read it, assign to it, or lend it on. The call holds its reference
argument until the end of the statement. This lets a UI control store the
place it changes, and change that place in whatever state it is given
when it is pressed:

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

A projection that takes two references, such as `fn larger(a: &Grid, b:
&Grid): &i64`, is not a value of either type, because only its body determines
which argument contains its place (E0208). Call it directly where you use
the place, or write a projection that takes one reference.

A lambda can also be a value of such a type, where one is expected. Its
body is written like a projection's, `(s) => lend s.audio.volume`, and
every path through it lends a place in its argument, never in what it
captured.

### A field's path

For a lambda that only follows fields and indices, Wip has a shorthand,
called a *path*. Where a function that lends a place
is expected, a chain of fields and indices that begins with a dot is
short for that lambda: `.darkMode` means `(s) => lend s.darkMode`, and
`.audio.volume` means `(s) => lend s.audio.volume`. It is the same
leading dot as in `.Some` and `.grow()`, which look up a name in the
expected type. Here, the name is looked up in the type of the expected
function's argument. Anywhere else, the chain means what it always does.

A path reads nothing where it is written. It finds the place each time it
is called, in the value it is given then. The only thing a path stores is
an index, whose value is computed where the path is written. A name's
value, or any other index expression except a literal, is evaluated once,
left to right. So `.rows[pick()]` names the row that `pick()` returned at
that moment, however often the path is called.

A path that stores an index is an owned closure (one that owns what it
captures), `own<(s: &var S) => &var T>`. You write `own` before it, as
you do before an owned lambda that captures. A path that stores nothing
can be used as an owned closure as it is, so a control that takes one is
given `.darkMode` alone:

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

A path takes its type from the type expected of it, as `.Some` does. The
compiler rejects a path:

- where no type is expected (E0315);
- that stores an index, where only a plain function is expected (E0350);
- that computes an index, where a closure lent for one call is expected
  (E0350). Such a closure holds only references to the values around it,
  and the index the path computes would exist nowhere else.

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

A dot followed by a capitalized name alone, such as `.None`, is always a
variant.

When you pass a path to a generic function, the compiler waits for the
other arguments before typing it, as it does with a lambda. Once they
determine the type the path starts from, the path's steps determine the
type of its place: a field's type, what an index lends, or what an
`Option` holds. A type argument that appears only there need not be
written:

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

The type a path starts from is never inferred from the path itself,
because a field's name says nothing about which types have that field. If
nothing else determines it, the compiler rejects the path (E0315).

### Both halves: a lending pair

A function that lends a place for writing needs a `&var` to be called at
all, so you cannot read through it when you hold only a `&`. The type
`lend (s: &S) => &T` holds both halves in one value, as a `lend fn`
declares both in one declaration. You write the type as the reading
half. Called with a `&`, the value reads; called with a `&var`, it
writes. These are values of this type, each half checked on its own:

- a `lend fn`, by its name;
- a path;
- a lambda that lends.

An `own<lend …>` holds two owned closures, each with its own copy of what
it stores. So each copy holds values that can be copied, only the half of
a captured pair that it calls, and a share of its own of a captured
`Shared`:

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

A projection that only reads is not a pair, and neither is a lambda that
lends nothing: neither has a writing half.

### Passed on and joined

A call of a function value that lends is a place in the argument its type
names, since the value lends from that argument alone. So a body that
lends can lend such a call. This lets you pass paths on and combine them:

- a projection that is given a path can pass it on;
- a lambda that calls two pairs it captured, the second on what the first
  lends, joins them into one path.

When a body lends the call of a pair, that pair, and each pair called to
produce that call's argument, is called in the half the body is being
checked as. You write the call once. It reads in the reading half and
writes in the writing half, as a `lend fn`'s body does.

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

As with a projection's call, the argument decides what the body lends.
So a lambda that calls a captured value on something it captured would
lend what it captured, and a call on a temporary would lend something
dropped when the call ends. The compiler rejects both (E0418).

### A place that may not be there

Some places are not always there: a palette that exists only while it is
open, `palette: Option<Palette>`, or the draft that a screen has only in
one of its modes. The type `lend (s: &S) => Option<&T>` is the pair for
such a place:

- Called with a `&`, it returns a view of the place, or nothing, as a
  map's `get` does.
- Called with a `&var` and a function, it lends the place to the function
  if the place is there, and returns whether it was.

It never returns a `&var` that a value could store: the place is lent for
the duration of the call, as an argument always is.

In a path, `?` marks a step where the place may be missing. It goes after
a step that is an `Option`, as in `.palette?.chosen`, and after a
variant's name, before the field of that variant the path continues to,
as in `.mode.Editing?.draft`. A path with no `?` is also a value of this
type, with a place that is always there:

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

A path applied to the enum itself begins with the variant,
`.Editing?.draft`, as a lambda's chain can, `(m) => lend
m.Editing?.draft`:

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

An index followed by `?` is a lookup, as it is in an expression.
`.documents[id]?` reads the element with the container's `get`, and, if
`get` finds it, writes it through `x[k]`. Both use the index value the
path stores, so the element written is the one `get` found. This is how
you reach a value stored in an arena, by its handle: once it is removed,
the path finds nothing. The path stores the handle, so it is owned:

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

The compiler rejects a path with `?` where a place that is always there
is expected. It also rejects a `?` after a step that is not an `Option`,
and after a variant that holds nothing. A `lend fn`'s pair is not a pair
for a place that may be missing, but a path to the same place is.

What a pair returns when called with a `&` is a view of a place in its
argument, and of nothing in the pair itself. A pair builds the place from
its parameter, never from what it captured. So a function that is given
pairs and the state they reach can declare that its result borrows `from`
the state alone (`from` names what a result borrows; it is described
later on this page). This works whether the state's type is known or a
type parameter, and whatever holds the pairs may change while the result
is in use. A function value that is not a pair, even if its type returns
the same thing, may return something it captured, so its call borrows the
function value as well:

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

A lambda is such a pair if it lends through a chain that starts at its
parameter, with `?` where the chain may end. Its reading half is the
chain as written. Its writing half is built from the same chain: each
pair in it is called with a `&var`, and a pair whose place may be missing
is given the rest of the chain as its function. So you can join a path
that may end to the place inside it, and pass on a pair whose place is
always there as a pair whose place may be missing, `(s) => lend
total(s)`:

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

Because the writing half is built from the chain, the body must be a
single chain. The compiler rejects a body that chooses between places, a
`?` on a call that returns a value, and a step through what the lambda
captured (E0349, E0418).

It also rejects an index that is not a name, a literal or a field of one,
such as `s.rows[pick()]?` (E0349). A lambda is code that runs at each
call, and its writing half finds the place more than once, so the index
expression would be evaluated again. Compute the index before the lambda,
`val at = pick()`, and index by `at`. For an index read at each call, use
a field of the lambda's argument, `s.rows[s.selected]?`.

## Views

A *view* is a value that borrows. A `str` is a view of bytes that belong
to something else, and so is a `view struct`, a struct that can hold a
`str` or a reference. The compiler checks each view against what it
borrows. If the owner changes, the view becomes *stale*, and the compiler
rejects any use of it. A C string made from a `String` is checked the
same way ([page 11](11-c.md)), although it can be held anywhere a
`cstring` can:

```wip,error=E0436
fn main() = {
    var text = String::of("hello")
    val view = text.toStr()
    text.push(" again")
    assert(view.len() == 5)
}
```

You declare a view struct by writing `view` before `struct`. You can use
it anywhere that what it borrows outlives it:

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

The compiler decides whether a type borrows by looking at its fields. A
struct that is not a view cannot hold a `str`, a reference or a view. Nor
can it hold a generic type given one of those for a parameter its fields
hold, such as `Option<str>` or `Vec<str>`. The compiler rejects such a
struct and offers the fix that makes it a view (E0427).

A generic type that names its type parameter without holding a value of
it is *plain data* whatever it is given, and you can store it anywhere.
For example, a `Handle<str>` is a slot and a generation, which name text
in an `Arena` but hold none of it:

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

A call's result borrows an argument only if the argument's type, as the
callee's signature declares it, can hold what the result refers to. A `&Node`
cannot point into a `str`, so the result of a lookup by name borrows the
tree, not the name. In more detail:

- A reference argument whose type holds what the result refers to as its
  own lends its place. An argument that reaches it through a borrow lends
  what it borrows instead, so `words.next()` borrows the text, not
  `words`.
- A closure passed to the call lends only what calling it can give back:
  its return value, and what it writes through a `&var` it is passed. So
  a test that returns `bool` lends nothing it captured, and
  `self.nodes.find((node) => node.name == name)` borrows `self`, not
  `name`:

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

A `view enum` is an enum whose variants can borrow, as a view struct's
fields can. The compiler checks it the same way, and what a `match` binds
from one borrows what the enum borrowed:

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

A tree of views, such as the one a screen builds from a model for one
frame, is a `view enum` whose variants hold the others in a `Vec`. The
model cannot change while the tree is in use.

## A reference kept as a view

Unlike a `&var`, a `&` reference can be stored, and a stored `&` is a
view. It can be:

- a type argument, as in `Option<&Node>` or `Vec<&Node>`;
- a local variable;
- a view's field;
- a variant's payload.

It borrows what it points into, as a `str` borrows its bytes.

You write `&place` wherever a reference is expected: a local's value, an
assignment to a local, or a variant's payload. A local whose whole value
is `&place` holds a reference without its type written. So does a local
whose whole value is an `if` or a `match` in which every branch ends in
one: `val shown = if lit then &bright else &dim`. A `&` that is only part
of a value, such as an element of a tuple, needs the type written.

A slice has nothing of fixed size to copy. So a local or an array given a
slice read through a reference holds the reference itself. Such a slice
may come from a parameter `bytes: &[u8]`, a constant of embedded bytes or
a list, or a call that lends one: `val all = bytes`, `[bytes, rest]`, and
`val view = list.items()`, which borrows `list` as `&list.items()` would.

You can point a `var` that holds a reference somewhere else. Reading it
reads what it refers to, as reading a reference parameter does:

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

What a stored reference points into must not change while the reference
is in use, and the reference cannot leave the function or block that
holds that place (E0436, E0437):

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

A block's locals are dropped where the block ends, or where a `break` or
a `continue` leaves it, and nothing that borrows one may be used after
that point. A closure lent for a call refers to what it captured. So a
closure that captured a local of a block cannot be that block's value,
nor the value of an `if` or a `match` arm (E0437). A closure that captured
a local of an enclosing block can:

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

A lambda written in a loop creates its closure in the same place on every
iteration, so a closure stored from one iteration would refer to what a
later iteration captured. The compiler therefore rejects any use of the
closure once the iteration that created it has ended, at the end of the
body or at a `continue` (E0436). A closure kept past a `break` is still
valid, since no later iteration creates it again:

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

A call's return value lives until the end of the statement that made it,
wherever in the statement the call is, including a branch of an `if` or
an arm of a `match`. So a view that a branch evaluates to stays valid for
everything the statement does with it:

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

A reference into such a value lives no longer than the statement. The
compiler rejects a `val` that stores one (E0437), whether the `val` names
it or destructures it, with an `else` or as a tuple. An `is` and a
`match` keep the value they examine alive for as long as they last, and a
value bound to a variable first lives as long as its block:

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

A reference keeps what it borrows as it is passed on:

- `?` on an `Option<&T>` produces the `&T`;
- a method of `T` is given the reference itself;
- what you reach through a reference stored in a variable, such as the
  elements of a `&Vec<T>` you iterate over, borrows what that variable
  points into.

What a function passed to a call makes of a reference borrows what the
reference did. For example, `map` on an `Option<&String>` that makes a
`str` of the string returns an `Option<str>` that borrows the `String`.
So a chain of lookups, and a list of references gathered from one, can
leave the function that received the reference:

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

A place read through a view's `&` field, such as `self.ast.names[0]` in a
type checker that holds the syntax tree it checks, borrows what that
field borrows, not the view. A view holds no `&var`, so nothing done to
the view changes what its `&` field points to. In the view's own methods,
that value belongs to the caller, as a reference parameter's referent
does. So an element read through the field can be kept across a call
that writes to the view, passed to such a call, or iterated over while
the view changes, and text read through the field can be returned as the
view's. A place the view owns is part of the view, as before:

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

A `&var`, by contrast, cannot be stored anywhere: a view can be copied,
and two copies of a `&var` would both write to one place. A struct or an
enum that holds a `&` must be declared `view`, as one that holds a `str`
must.

Nor can another argument store what a `&var` reaches. A call that writes
to a context, such as a parser stepped with the machine it fills, leaves
a view argument borrowing what it borrowed before, and the caller can go
on writing to the context. The compiler rejects a body that would store a
view of the context (E0447). A value argument, and what a `&` reaches,
can be stored if the signature declares it, as the next section shows:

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

The compiler works out what a call does with borrowed values from the
callee's signature alone, so it never looks into a body to check a
caller. Unless the signature says otherwise:

- a call's result borrows every argument whose type can hold what the
  result refers to;
- a call stores nothing of its arguments;
- a method leaves its receiver borrowing what it borrowed before.

Three clauses written after the signature override these defaults. The
compiler holds the body to each one, checking that the body does no more
than the clause allows. So a caller can rely on the signature, and
changing a function's body never breaks a caller:

| Clause | What it overrides | What the compiler requires of the body |
|---|---|---|
| `: T from a, self.field` | the result borrows every argument whose type can hold what it refers to | the result borrows nothing else (E0437) |
| `keeps a, self` | a call stores nothing in its `&var` arguments | it stores nothing else (E0449) |
| `empties` | the receiver goes on borrowing what it borrowed | every field that can hold a view is emptied, on every path (E0463) |

You write them in that order, after the result type, and you can combine
them. A method that empties a list of views and fills it from its
argument declares both, and after a call the list borrows only that
argument:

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

Each of these words is a keyword only in this position, so a method can
still be named `from`, `keeps` or `empties`. If a body stores something
its `keeps` does not name, the compiler rejects it and offers a fix that
names it (E0449).

When the compiler rejects a view because what it borrows changed (E0436),
and the view borrows through a function of your program that could have
declared less, the error suggests the clause, with a fix, if declaring it
would have kept the view valid. That applies to a result with no `from`,
and to a method that empties its receiver without declaring `empties`.

### `from`: what a result borrows

By default, a call's result borrows whatever its arguments' types can
hold, as read from the signature alone. That is often more than the
result needs. A helper method of a view that both owns and borrows
returns a value that borrows the whole view, and a function of two
pieces of text returns a value that borrows both. A `from` clause after
the result type declares what the result borrows instead, and nothing
else. It can name:

- a parameter, meaning the parameter's place and what it borrows;
- a `&`, `str` or view field of a parameter, such as `self.ast`, meaning
  what the parameter borrows through that field, not the parameter's
  place.

The compiler holds the body to the clause (E0437), and the caller treats
the result as borrowing only what the clause names:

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

You name a `str` field the same way as a `&` field, since its bytes never
belong to the value that holds it. A reader that holds its source can
return the source's text, which stays valid while the reader changes and
becomes stale when the source changes:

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

A call stores nothing of its arguments unless its signature declares
`keeps`, followed by the parameters whose values it may store in its
`&var` arguments, including the receiver of a `var fn`. So a view's
method that is given text it only reads leaves the view borrowing what
it borrowed before, and the text can be dropped while the view lives on.
A method that stores its argument declares it, and the argument then
stays borrowed by whatever stores it:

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

The compiler holds the body to the clause. It rejects a body that stores
a parameter its `keeps` does not name in the place of a `&var` parameter,
whether by assignment or by a call that stores it, and offers a fix that
names it (E0449). It also rejects a body that stores a reference made
from what a parameter refers to, since that reference borrows what the
parameter borrows. Such references include:

- `&thing.name`, for a parameter `thing: &Thing`;
- a view returned by a method of `thing`;
- an element bound by a `for` loop over `thing`.

A value of a type parameter counts as well, since an instance may make
it a `str`; that is why `Vec`'s `push` declares `keeps value`. So does a
value of a type that holds such a value. Storing a call's result counts
as storing the arguments its signature declares the result borrows. A
`Handle<T>` holds no `T`, so a method that takes a value out by its
handle and stores the value stores nothing of the handle:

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

The compiler rejects a generic body that stores a `T` without declaring
it:

```wip,error=E0449
struct Bag<T> {
    items: Vec<T>
}

extend Bag<T> {
    var fn put(item: T) = self.items.push(item)
}

fn main() = {}
```

A closure stores what its body stores. A closure that stores one captured
value in another, as `() => names.push(name.toStr())` does, stores it as
of the point where the closure is created, wherever it is called. The
variable it stores into borrows what was stored from that point, as it
would after an assignment, including any reference into a captured
variable (E0436). What a closure stores through a `&var` parameter goes
to the caller, so it may borrow only what a reference parameter refers to
(E0437):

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
`&var` parameter to store them in. It names a method's receiver as
`self` when the receiver is `&` or a value, that is, in a `fn` or a
`move fn`, but not in a `var fn`, whose receiver is lent for writing. A
method that fills a list with views of what it holds declares `keeps
self`, and the list then borrows the receiver.

An interface's method declares what it stores, and an implementation may
store no more. A call through a function value declares nothing, so the
compiler assumes it stores every argument:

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

A list of views borrows what its views borrow until you assign it a new
value; from then on, it borrows what the new value does. A method can
declare that it has the same effect by writing `empties` after its
signature. A call to it leaves the receiver holding no view, so the
receiver borrows nothing from then on, until something is put into it
again. The standard library's containers declare `empties` on `clear`
and `takeAll`. So a list kept from one line to the next, to reuse its
memory, can be cleared and refilled while the line it borrowed changes:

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

Your own container declares it with one word:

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

Only a `var fn` can declare `empties`, since only a `var fn` changes its
receiver (E0462). The compiler holds the body to it: at every exit, each
field of `self` that can hold a view must have been either assigned a
value that borrows nothing of `self`, or emptied by a call that empties,
after the last thing of `self` was put into it (E0463). An interface's
method can declare `empties`, and then each implementation must too:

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

A view taken from the receiver before the call no longer belongs to the
receiver, and still borrows what it borrowed.

## What a thread may borrow

A reference lives for the call it is lent to. So a thread can borrow from
its caller if the call that starts the thread does not return until the
thread has ended, as with `future::both`, `each` and `map`. The compiler
checks the closures these functions run as it checks a call's arguments,
and that is what prevents data races between threads: a place that one
thread writes, no other thread can reach, and a place that several
threads reach, they all only read. The only way to change a place
through a `&` is with `std::sync`'s `Atomic` and `Mutex`, each of which
is safe to use from any number of threads.
