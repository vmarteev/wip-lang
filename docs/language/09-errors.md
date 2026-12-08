# 9. Failure

Wip has two ways for something to go wrong, and they are for different
things: a `Result` is a failure the caller is expected to deal with, and a
panic is a mistake in the program. There are no exceptions.

## `Result` and `Option`

`Result<T, E>` is `.Ok(value)` or `.Err(error)`; `Option<T>` is
`.Some(value)` or `.None`. Both are ordinary enums in the prelude, taken
apart the way any enum is ([page 5](05-patterns.md)):

```wip,run
// An enum of names compares without being told, so a `Result` holding
// one can be compared.
enum ParseTrouble {
    Empty
    NotANumber
}

fn double(text: str): Result<i64, ParseTrouble> = {
    if text.isEmpty() then
        return .Err(.Empty)

    val .Ok(number) = text.toInt() else return .Err(.NotANumber)
    return number * 2
}

fn main() = {
    assert(double("21") == 42)
    assert(double("") == .Err(.Empty))
    assert(double("x").isErr())
}
```

Both carry the methods a program reaches for — `isSome`, `isNone`, `isOk`,
`isErr`, `unwrap`, `map`, `mapErr`, `unwrapOr`, `getOrInsert` — which are on
[page 10](10-library.md).

What `?` is for one result, `Result::collect` is for an iterator of them:
every value, in order, in a `Vec`, or the first error, after which nothing
more is asked of the iterator. `Option::collect` answers every value, or
nothing at the first that has none:

```wip,run
import std::text::{ParseError}

fn numbers(texts: &[str]): Result<Vec<i64>, ParseError> = Result::collect(
    texts.copies().map((text) => text.toInt()),
)

fn main() = {
    assert(numbers(["1", "2"]) == [1, 2].toVec())
    assert(numbers(["1", "x"]).isErr())
    val gaps: [Option<i64>; 2] = [1, .None]
    assert(Option::collect(gaps.copies()).isNone())
}
```

### A value where one is expected

Where an `Option<T>` is expected and a value of type `T` is given, the value
is its `.Some`; where a `Result<T, E>` is expected, its `.Ok`. The type
expected has said what the wrapper is, at a `return`, an argument, a field,
an element, an annotated `val`, an assignment, a branch beside a typed one,
and either side of `==` or `!=`. What is absent and what failed are still
written, `.None` and `.Err(…)`, so the place a function says something went
wrong is the place that names a variant:

```wip,run
enum Json {
    Null
    Array(items: Vec<i64>)
}

fn prompt(near: bool, saving: bool): Option<str> = {
    if near then
        return "TALK"

    if saving then
        return "SAVE"

    return .None
}

// `.Array` is not a `Result`'s: it is the `Json` the `Result` holds.
fn array(items: Vec<i64>): Result<Json, str> = {
    if items.isEmpty() then
        return .Err("no items")

    return .Array(items)
}

fn main() = {
    assert(prompt(true, false) == "TALK")
    assert(prompt(false, false) == .None)
    assert(array([1, 2].toVec()).isOk())
    val chosen: Option<i64> = 2
    val i = 2
    assert(chosen == i)
    // Lent to the comparison, not moved into a `.Some`.
    val drink: Option<String> = "tea"
    val tea = String::of("tea")
    assert(drink == tea && tea.len() == 3)
}
```

Compared so, the value is not moved: a variable that owns memory is lent
to the comparison, as each side of `==` is, and is there after it.

A wrapper written where the type expected says it is warned of (E0469),
with the fix that writes the value alone, however it is written:
`.Some(value)`, `Option::Some(value)` or `Option<i64>::Some(value)`, and
the same of `Ok`. It stays where it decides something: a `val` with no
type, an arm that decides a `match`'s type, `Option::Some` named as a
function, and a pattern. A wrapper that begins a line around a value
written short, `Option::Some(.Light)`, also stays, since the value alone
would begin the line with `.` and continue the line above:

```wip,run
enum Shade {
    Light
    Dark
}

fn first(dark: bool): Option<Shade> = {
    if dark then
        return .None

    Option::Some(.Light)
}

fn main() = {
    // Warned of: the type expected says the wrapper.
    val warned: Option<i64> = Option::Some(1)
    // Not warned of: nothing else says it.
    val kept = Option::Some(1)
    assert(warned == kept && first(false).isSome())
}
```

A `.Name` where an `Option` or a `Result` is expected is the wrapper's own
variant where it has one, and a variant of the type it holds only where it
has not. Where that type has a variant of the name too, as a `Radius` may
have a `None` for a square corner, the wrapper's is taken, and warned of
(E0492): the same `.None` where a `Radius` alone is expected is the
`Radius`'s, so a reader cannot tell the two apart without the types. The warning offers both spellings,
the wrapper's in full, `Option::None`, and the other's, `Radius::None`,
which `.Some(.None)` says too, and makes neither, since only the writer
knows which was meant. It is given where the other variant would take what
is written: `.Err(text)` where a `Result<Outcome, String>` is expected and
`Outcome` has an `Err` of a `String`, and not `.Ok(.Err(text))` where
`Outcome`'s `Ok` holds nothing. A pattern names the variants of the value it
takes apart, so `.None` there is the `Option`'s and is not warned of:

```wip,run
enum Radius {
    None
    Small
}

struct Style {
    radius: Option<Radius>
}

fn corner(style: Style): i64 = match style.radius {
    .None => 4
    .Some(.None) => 0
    .Some(.Small) => 2
}

fn main() = {
    // Warned of: the `Option`'s `None`, the theme's corner.
    assert(corner(Style(radius: .None)) == 4)
    // Each says which.
    assert(corner(Style(radius: Option::None)) == 4)
    assert(corner(Style(radius: Radius::None)) == 0)
    assert(corner(Style(radius: .Some(.None))) == 0)
}
```

A value that is not of the success's type is first made one, as it would be
where that type alone is expected: text is copied into a `String`, a named
function is made a closure, and an integer is widened. What is lent for a
call is not, since the wrapper would hold the loan past it:

```wip,run
enum Action {
    Dragged(text: Option<String>)
}

fn digits(text: str): Option<i64> = if text.isEmpty() then .None else text.len()

fn filtered(
    text: str,
    filter: Option<own<(text: str) => Option<i64>>> = .None,
): Option<i64> = match filter {
    .Some(keep) => keep(text)
    .None => .None
}

fn main() = {
    val action = Action::Dragged(text: "Tea")
    assert(action is .Dragged(text: .Some(text)) && text == "Tea")
    assert(filtered("1234", filter: digits) == 4)
    val byte: u8 = 7
    val count: Option<i64> = byte
    assert(count == 7)
}
```

A value is wrapped once: an `Option<i64>` where an `Option<Option<i64>>` is
expected is its `.Some`, and an `i64` there is refused, as a literal is
where an `Option<Option<String>>` is. In generic code the type is matched first, so
`f(opt)` of an `f<T>(x: Option<T>)` takes `T` from `opt`, and `f(5)` takes
`T` as `i64` and wraps it. A value of a `Result`'s error type is never its
`.Err`, even where the two types are one; there a value is the `.Ok`, and a
failure is said:

```wip,error=E0301
enum Problem {
    Empty
}

fn parse(text: str): Result<i64, Problem> = {
    if text.isEmpty() then
        return Problem::Empty

    return 1
}
```

A function that answers `Result<void, E>` succeeds with nothing to say, so
`return` alone is its `.Ok()`, and so is the end of its body, as it is for a
function that answers nothing:

```wip,run
fn check(age: i64): Result<void, str> = {
    if age < 0 then
        return .Err("an age is not negative")

    if age == 0 then
        return

    assert(age > 0)
}

fn main() = {
    assert(check(30).isOk())
    assert(check(0).isOk())
    assert(check(-1) == .Err("an age is not negative"))
}
```

Where nothing says what is expected, `.Some` and `.None` are `Option`'s,
and `.Some(x)` says the rest; `.Ok` and `.Err`, which each
say only half of a `Result`, still need its type:

```wip,run
fn main() = {
    val wanted = 3
    val found = if wanted > 2 then .Some(wanted) else .None
    assert(found == 3)
}
```

## `?`

`value?` answers the value where it is `.Ok` or `.Some`, and leaves the
function with the failure where it is not. It stands in a function that
answers the matching kind:

```wip,run
enum Trouble {
    NotANumber
}

fn number(text: str): Result<i64, Trouble> = match text.toInt() {
    .Ok(n) => n
    .Err(..) => .Err(.NotANumber)
}

fn sum(a: str, b: str): Result<i64, Trouble> = {
    val first = number(a)?
    val second = number(b)?
    return first + second
}

fn main() = {
    assert(sum("1", "2") == 3)
    assert(sum("1", "x") == .Err(.NotANumber))
}
```

Where the error types differ, `?` converts through `From`, which the program
writes: nothing is converted that was not written down:

```wip,run
import std::text::{ParseError}

@derive(Eq)
enum ConfigError {
    NotANumber(text: String)
    Empty
}

extend ConfigError: From<ParseError> {
    static fn from(
        error: ParseError,
    ): ConfigError = .NotANumber(text: "\(error)")
}

fn port(text: str): Result<i64, ConfigError> = {
    if text.isEmpty() then
        return .Err(.Empty)

    // `toInt` fails with a `ParseError`, which becomes a `ConfigError`
    // on its way out.
    return text.toInt()?
}

fn main() = {
    assert(port("8080") == 8080)
    assert(port("").isErr())
    assert(port("http").isErr())
}
```

What is taken out is the value where it is the function's own; where it is
behind a reference, which nothing may move out of, `?` lends it, as an arm
that answers `&value` would. A reference to an `Option` is gone through to
the `Option`. An index that may find nothing, `x[k]?`, asks `x.get(k)`, so
lookups chain as fields do:

```wip,run
import std::collections::{Map}

struct Person {
    name: String = ""
    nickname: Option<String> = .None
}

fn nicknameLength(
    people: &Map<String, Person>,
    key: &String,
): Option<i64> = people[key]?.nickname?.len()

fn main() = {
    var people: Map<String, Person> = Map()
    val ada = "ada".toString()
    people.put(
        ada.clone(),
        Person(name: "Ada".toString(), nickname: "Countess".toString()),
    )
    val bob = "bob".toString()
    assert(nicknameLength(people, ada) == .Some(8))
    assert(nicknameLength(people, bob).isNone())
}
```

`people[&key]?` lends the person where the key finds one, and `nickname?`
lends the `String` behind it.

A `?` in a lambda leaves the lambda, and is held to what the lambda
answers. Where nothing says that — no result written, and none expected of
it — the lambda answers what it first returns, or its body's value, and each
`?` before that is checked once it is said:

```wip,run
fn half(n: i64): Option<i64> = if n % 2 == 0 then n / 2 else .None

fn apply<E>(n: i64, f: (n: i64) => Option<E>): Option<E> = f(n)

fn main() = {
    assert(apply(4, (n) => .Some(half(n)? + 1)) == 3)
    val quarter = (n: i64) => {
        val h = half(n)?
        return half(h)
    }
    assert(quarter(8) == 2 && quarter(6) == .None)
}
```

A lambda found to answer another kind, or nothing, is refused where the `?`
is, with what said the lambda's result:

```wip,error=E0348
fn half(n: i64): Option<i64> = if n % 2 == 0 then n / 2 else .None

fn main() = {
    val plusOne = (n: i64) => {
        val h = half(n)?
        return h + 1
    }
}
```

So a `?` in the lambda given to `map` cannot return from the function
around it. To stop at the first error over many values, the lambda answers
each result as it is, `Result::collect` gathers them, as above, and the `?`
goes after that, in the function:

```wip,run
import std::text::{ParseError}

fn total(lines: &[str]): Result<i64, ParseError> = {
    val values = Result::collect(lines.forwards().map((line) => line.toInt()))?
    return values.sum()
}

fn main() = {
    assert(total(["1", "22", "-3"]) == 20)
    assert(total(["1", "x", "3"]).isErr())
}
```

## `main` may answer a `Result`

A program's `main` may answer nothing, an `i64` exit code, or a
`Result` — and then the error is printed, by itself, through `Text`, and the
exit code is 1:

```wip,ignore
fn main(): Result<void, io::IoError> = {
    val text = fs::readFile("config")?
    io::println(text)
}
```

## Where an error came from

In a debug build, an error that ends the program is followed by where it
was made and each place that passed it on, innermost first, as a panic's
calls are:

```
error: no such name
  made in found (main.wip:1)
  passed on in total (main.wip:4)
  passed on in main (main.wip:9)
```

An error is made where an `.Err(…)` is built, and passed on by each `?`
that returns it, a `?` that converts it through `From` among them. An
`.Err` built from what an `.Err` held — `mapErr`, or a `match` that hands
the error back, `.Err(e) => .Err(e)`, wrapped or not — passes it on too, so
the first line still says where the error was made. A `?` on an `Option`
records nothing: there is no error to report.

What is kept is the last error made on the thread, in a buffer of the
runtime: where it was made and the 31 places nearest the end, with how
many were left out between. An error kept in a variable while another is
made and handled, and passed on after, shows the other's beginning. A
thread starts with none.

`unwrap` of an error prints the same, after its panic's calls, under
`where the error came from:` — which is how a test, which answers
nothing, ends on an error.

A release build records nothing, and prints the error alone.

## `panic`

`panic("message")` prints the message, where it was written and the calls
that led there, and ends the program with status 101. The
message is text: a string written at the call, or one built when it
panics, `panic("no ghost at \(tile)")`. Nothing is freed on
the way out.

```wip,ignore
fn checkAge(age: i64): i64 =
    if age < 0 then panic("an age cannot be negative") else age
```

`panic(message, at: place)` reports `place`, a `Location`, rather than
where the `panic` is written. A helper that checks something for its
caller takes the caller's place as an implicit parameter and panics there,
so the line printed is the caller's ([page 3](03-functions.md#the-callers-place)):

```wip,run
fn expectPositive(value: i64, implicit at: Location): i64 =
    if value > 0 then value else panic("\(value) is not positive", at:)

fn main() = {
    assert(expectPositive(3) == 3)
}
```

A panic is for what must not happen: an index outside a container, a
division by zero, `unwrap` on nothing, arithmetic that overflows, a number
made a type that cannot hold it. Those all panic with a message of their
own, naming the place. Where the mistake is the caller's, as an `unwrap`
of nothing, a `copyFrom` of another length or an `atLast` of an empty
vector, the place is the line that called it, and the library's line is
among the calls below:

```
panicked: unwrap of an Option that holds nothing
  at main.wip:5:23
  in std::prelude::Option.unwrap<i64> (std/prelude/option.wip:22)
  in main (main.wip:5)
```

After the place come the calls, innermost first, each with its function
and line, in a debug build and a release build alike:

```
panicked: index 7 is out of bounds for length 3
  at main.wip:1:41
  in crash (main.wip:1)
  in middle (main.wip:5)
  in main (main.wip:10)
```

The runtime's own frames and code the compiler writes on its own, such as
the drop of a value, are left out. Where the calls went through C — a
callback `qsort` or a library's event loop calls — the frames of C are one
line, `in C`, and the calls go on to the Wip that called C.

## `assert`

`assert(condition)` says what must hold. Where it does not, the program
panics with the condition's own text, and a note, if the call gives one,
stands before it. The note is text, and is built only when
the condition does not hold, so `\(…)` in it costs nothing while it does:

```wip,run
fn place(count: i64): i64 = {
    assert(count > 0, "a placement places something")
    assert(count < 100, "\(count) is more than the board holds")
    return count
}

fn main() = {
    assert(place(3) == 3)
}
```

An assert is compiled into every build — there is no flag that takes it out
— so what costs too much to check every time does not belong in one.
Failures read like this:

```
panicked: a placement places something: count > 0
  at board.wip:12:5
```

`assert` is also how a test says what it expects; tests are
[page 12](12-tools.md).

An assert written at the top level, beside the declarations, is checked
while the program is compiled, for the target it is compiled for, and a
condition that does not hold is a compile error saying what it would say at
run time. It is for what the program relies on and can know before it runs:
a layout C is told of, a table's length against an enum's count, a table
that must be sorted. Its condition may call functions, as a `@comptime`
constant's may ([page 2](02-modules.md)); `@target` says which target it is
for:

```wip,run
import std::c

struct Vertex {
    x: f32
    y: f32
    color: u32
}

val KEYS: [i64; 4] = [1, 3, 5, 9]

assert(c::sizeOf<Vertex>() == 12, "a vertex is what the shader reads")
assert(isSorted(KEYS), "KEYS is searched by binarySearch")

fn isSorted(values: &[i64]): bool = {
    for i in 1..values.len() do
        if values[i - 1] > values[i] then
            return false

    return true
}

fn main() = {
    assert(KEYS.binarySearch(5) == 2)
}
```

An assert inside a function is checked when it runs, in every build, even
where its condition could be worked out ahead. One in a generic
function's signature is checked while the program is compiled, for each
set of type arguments a call gives
([page 3](03-functions.md#generic-functions)).

## `never`

A function that does not answer at all — one that always panics, or always
leaves — has the result type `never`. A value of type `never` fits wherever
a value is expected, since there is none to fit:

```wip,ignore
fn giveUp(): never = panic("gave up")

val n: i64 = if ready then 1 else giveUp()
```

No variable, field or parameter is written `never` (E0347), since no
value of it could be held. As a type argument it is any type with no
values: an interface's method that takes one is left out of an
implementation, and `never` implements the interfaces none of whose
methods could be called without a value of it
([page 8](08-interfaces.md#a-method-no-value-can-reach)).
