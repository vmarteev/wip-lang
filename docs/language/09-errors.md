# 9. Failure

Wip has two ways to report that something went wrong, and they serve
different purposes. A `Result` is a failure that the caller is expected to
handle. A panic is a bug in the program. Wip has no exceptions.

## `Result` and `Option`

A `Result<T, E>` is either `.Ok(value)` or `.Err(error)`, and an
`Option<T>` is either `.Some(value)` or `.None`. Both are ordinary enums
from the prelude, and you take them apart as you would any enum
([page 5](05-patterns.md)):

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

Both have the methods you would expect, including `isSome`, `isNone`,
`isOk`, `isErr`, `unwrap`, `map`, `mapErr`, `unwrapOr` and `getOrInsert`.
[Page 10](10-library.md) describes them.

`Result::collect` does for an iterator of results what `?` does for a single
result. It returns every value, in order, in a `Vec`, or else the first
error; after that error, it asks the iterator for nothing more.
`Option::collect` returns every value, or `.None` at the first element that
holds none:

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

If an `Option<T>` is expected and you give a value of type `T`, the value
becomes its `.Some`. If a `Result<T, E>` is expected, the value becomes its
`.Ok`. The expected type has already stated the wrapper. This works
wherever a type is expected:

- at a `return`;
- in an argument, a field or an element;
- in a `val` with a type annotation;
- in an assignment;
- in a branch next to a branch whose type is known;
- on either side of `==` or `!=`.

You still write absence and failure explicitly, as `.None` and `.Err(…)`.
As a result, the places where a function reports that something went wrong
are exactly the places that name a variant:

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

A value compared this way is not moved. A variable that owns memory is
borrowed by the comparison, as each side of `==` is, and it is still there
afterward.

If you write the wrapper where the expected type already states it, the
compiler warns (E0469). The fix writes the value alone, however the wrapper
was spelled: `.Some(value)`, `Option::Some(value)` or
`Option<i64>::Some(value)`, and the same for `Ok`. The compiler does not
warn where the wrapper decides something:

- in a `val` with no type;
- in a `match` arm that decides the `match`'s type;
- in `Option::Some` used as a function;
- in a pattern.

Nor does it warn about a wrapper that begins a line and holds a value
written in short form, such as `Option::Some(.Light)`. Without the wrapper,
the line would begin with `.`, and would then continue the line above:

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

Where an `Option` or a `Result` is expected, a `.Name` refers to the
wrapper's own variant if the wrapper has a variant by that name. Only if it
has none does `.Name` refer to a variant of the type that the wrapper holds.

The held type may have a variant of the same name; a `Radius`, for example,
may have a `None` for a square corner. In that case the compiler takes the
wrapper's variant and warns (E0492). The same `.None`, where a `Radius`
alone is expected, is the `Radius`'s variant, so a reader cannot tell the
two apart without knowing the types. The warning offers both spellings: the
wrapper's variant written in full, `Option::None`, and the other type's,
`Radius::None`, which you can also write as `.Some(.None)`. It applies
neither, because only you know which one you meant.

The compiler gives this warning only if the other type's variant would
accept what you wrote. For example, it warns about `.Err(text)` where a
`Result<Outcome, String>` is expected and `Outcome` has an `Err` that holds
a `String`. It does not warn about `.Ok(.Err(text))` if `Outcome`'s own
`Ok` holds nothing. A pattern names the variants of the value it takes
apart, so `.None` in a pattern means the `Option`'s variant, and the
compiler does not warn about it:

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

If the value is not of the success type, the compiler first converts it, as
it would where that type alone is expected. It copies text into a
`String`, turns a named function into a closure, and widens an integer. It
does not wrap a value that is borrowed for a call, because the wrapper would
hold the borrow past the end of the call:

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

A value is wrapped only once. Where an `Option<Option<i64>>` is expected,
an `Option<i64>` becomes its `.Some`, but the compiler rejects an `i64`
there, as it rejects a literal where an `Option<Option<String>>` is
expected. In generic code, the compiler matches the type first. Given
`f<T>(x: Option<T>)`, the call `f(opt)` takes `T` from `opt`, and `f(5)`
takes `T` to be `i64` and wraps the `5`.

A value of a `Result`'s error type never becomes its `.Err`, even when the
error type and the success type are the same. In that case a value becomes
the `.Ok`, and you must write a failure explicitly:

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

A function that returns `Result<void, E>` has no value to return when it
succeeds. In such a function, a bare `return` means `.Ok()`, and so does
reaching the end of the body, as in a function that returns nothing:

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

If no expected type is known, `.Some` and `.None` are `Option`'s variants,
and in `.Some(x)` the type of `x` determines the rest. `.Ok` and `.Err`
each determine only half of a `Result`'s type, so they still need an
expected type:

```wip,run
fn main() = {
    val wanted = 3
    val found = if wanted > 2 then .Some(wanted) else .None
    assert(found == 3)
}
```

## `?`

The `?` operator unwraps a success or returns a failure early. `value?`
evaluates to the value inside `.Ok` or `.Some`; otherwise it returns the
failure from the enclosing function. You can use it only in a function
that returns the matching kind: a `Result` for a `Result`, an `Option` for
an `Option`.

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

If the error types differ, `?` converts the error through a `From`
implementation that you write. Nothing is converted unless you have written
the conversion:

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

If the function owns the wrapper, `?` moves the value out of it. If the
wrapper is behind a reference, which nothing can move out of, `?` produces
a reference to the value instead, as a `match` arm that evaluates to
`&value` would. On a reference to an `Option`, `?` looks through the
reference to the `Option`. An index that may find nothing, `x[k]?`, calls
`x.get(k)`, so lookups chain the way field accesses do:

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

Here `people[key]?` produces a reference to the person if the key finds
one, and `nickname?` produces a reference to the `String` inside the
nickname.

A `?` in a lambda returns from the lambda, so it must match the lambda's
return type. Sometimes nothing states that type: the lambda declares no
return type, and none is expected of it. Then the lambda returns the type
of its first `return`, or of its body's value, and the compiler checks each
`?` that comes before that point once the type is known:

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

If the lambda turns out to return another kind of value, or nothing, the
compiler rejects the `?`. The error points at the `?` and names what decided
the lambda's return type:

```wip,error=E0348
fn half(n: i64): Option<i64> = if n % 2 == 0 then n / 2 else .None

fn main() = {
    val plusOne = (n: i64) => {
        val h = half(n)?
        return h + 1
    }
}
```

It follows that a `?` in a lambda passed to `map` cannot return from the
enclosing function. To stop at the first error over many values, have the
lambda return each result as it is, gather the results with
`Result::collect` as shown earlier, and apply `?` to that, in the function:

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

## `main` may return a `Result`

A program's `main` can return nothing, an `i64` exit code, or a `Result`.
If it returns an error, the runtime prints the error, through its `Text`
implementation, and the program exits with code 1:

```wip,ignore
fn main(): Result<void, io::IoError> = {
    val text = fs::readFile("config")?
    io::println(text)
}
```

## Where an error came from

In a debug build, when an error ends the program, Wip prints after it where
the error was created and each function that returned it, innermost first,
in the same way it prints a panic's calls:

```
error: no such name
  created in found (main.wip:1)
  returned from total (main.wip:4)
  returned from main (main.wip:9)
```

An error is *created* where an `.Err(...)` is built. Each `?` that returns
it adds a line, including a `?` that converts it through `From`. An `.Err`
built from what another `.Err` held also adds a line rather than starting
over, so the first line still shows where the error was created. Examples
are `mapErr`, and a `match` that hands the error back as
`.Err(e) => .Err(e)`, whether or not it wraps `e`. A `?` on an `Option`
records nothing, because there is no error to report.

The runtime records only the last error created on each thread, in a
buffer. The record holds where the error was created and the 31 functions
nearest the end, with a count of the calls left out between them. Suppose
you hold an error in a variable while another error is created and
handled, and then return the first error: its trace begins where the other
error was created. A thread starts with no record.

`unwrap` of an error panics with the error's text, so it needs an error
type that implements `Text`, as `main` does. In a debug build, the panic
prints the same record after its calls, under the heading `where the error
came from:`. This is how a test, which returns nothing, reports an error
that ends it:

```
panicked: called `unwrap` on a Result that holds an error: too deep
  at main.wip:21:24
  in std::prelude::Result.unwrap<i64, str> (std/prelude/result.wip:137)
  in main (main.wip:21)
where the error came from:
  created in deeper (main.wip:14)
  ... 9 calls left out
  returned from deeper (main.wip:15)
```

Building the error's text may create and handle errors of its own. They
leave the record as it was, so the trace still shows the error that ended
the program.

A release build records nothing, and prints only the error.

## `panic`

`panic("message")` prints the message, the location of the call and the
calls that led there, and then ends the program with exit status 101. The
message is text: either a string written at the call, or one built when the
panic happens, as in `panic("no ghost at \(tile)")`. Nothing is freed on
the way out.

```wip,ignore
fn checkAge(age: i64): i64 =
    if age < 0 then panic("an age cannot be negative") else age
```

`panic(message, at: place)` reports `place`, a `Location`, instead of the
location of the `panic` call. A helper that checks something for its caller
can take the caller's location as an implicit parameter and panic there, so
that the line printed is the caller's
([page 3](03-functions.md#the-callers-place)):

```wip,run
fn expectPositive(value: i64, implicit at: Location): i64 =
    if value > 0 then value else panic("\(value) is not positive", at:)

fn main() = {
    assert(expectPositive(3) == 3)
}
```

A panic is for what must not happen. Each of the following panics with a
message of its own that names the location:

- an index outside a container;
- a division by zero;
- `unwrap` on nothing;
- arithmetic that overflows;
- converting a number to a type that cannot hold it.

If the mistake is the caller's, as with an `unwrap` of nothing, an index
past a vector's end, a `copyFrom` of a different length or an `atLast` on
an empty vector, the
location is the line that made the call. The library's line appears among
the calls below it:

```
panicked: called `unwrap` on an Option that holds nothing
  at main.wip:5:23
  in std::prelude::Option.unwrap<i64> (std/prelude/option.wip:22)
  in main (main.wip:5)
```

After the location come the calls, innermost first, each with its function
and line. Debug and release builds both print them:

```
panicked: index 7 is out of bounds for length 3
  at main.wip:1:41
  in crash (main.wip:1)
  in middle (main.wip:5)
  in main (main.wip:10)
```

The list leaves out the runtime's own frames and code that the compiler
generates on its own, such as the code that drops a value. If the calls
went through C, as with a callback that `qsort` or a library's event loop
calls, the C frames appear as a single line, `in C`, and the list continues
with the Wip code that called into C.

When the same call repeats, as recursion makes it, the list shows it three
times and then counts the rest, so it still reaches the call that started
the recursion. The list shows at most 64 calls, and says so if it leaves
any out.

### A stack that overflows

If a thread's stack overflows, as a recursion that never ends does, the
program panics with `the stack overflowed` and the calls that led there.
There is no `at` line, because no expression failed. The first call is the
one that did not fit:

```
panicked: the stack overflowed
  in down (main.wip:6)
  in down (main.wip:6)
  in down (main.wip:6)
  ... the same call 8567 more times
  in deep (main.wip:12)
  in main (main.wip:18)
```

This applies to the program's first thread and to every thread that
`std::future` starts, on every platform. A thread that C started, and a
program built with `--sanitize`, end as they did before: the sanitizer
reports the overflow itself. After it prints the calls, the program ends
at once. It does not run functions registered to run at exit, because the
overflow may have stopped code that holds a lock they would wait for.

Any other fault, such as a read through a C pointer that is null, still
ends the program the way the operating system ends it. If a C library
installed its own handler for the fault before the program started, the
fault goes to that handler, as it would without Wip.

## `assert`

`assert(condition)` states something that must be true. If the condition
is false, the program panics with the condition's own text, preceded by a
note if the call passes one. The note is text, and the program builds it
only when the condition fails, so a `\(…)` in it costs nothing while the
condition holds:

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

An assert is compiled into every build, and no flag removes it. A check
that costs too much to run every time does not belong in an assert. A
failure reads like this:

```
panicked: a placement places something: count > 0
  at board.wip:12:5
```

Tests also use `assert` to state what they expect; [page 12](12-tools.md)
covers tests.

If the condition is about a function's arguments, something the caller
must get right, state it with `requires` on the function's signature
instead. Its failure names the caller's line rather than a line inside the
function. [Page 3](03-functions.md#what-a-call-requires) covers it.

An assert written at the top level, among the declarations, is checked at
compile time, for the target being compiled. If its condition is false,
compilation fails with an error that says what the assert would say at run
time. Use a top-level assert for something the program relies on and can
know before it runs, such as:

- the layout of a type that C is told about;
- a table's length, checked against an enum's number of variants;
- a table that must be sorted.

Its condition can call functions, as a `@comptime` constant's value can
([page 2](02-modules.md)). Add `@target` to state which target it is for:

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

An assert inside a function body is checked when it runs, in every build,
even if its condition could be computed at compile time. A generic
function's `requires` that reads only its type and length parameters is
checked at compile time, once for each set of type arguments that a call
supplies ([page 3](03-functions.md#conditions-on-type-arguments)).

## `never`

A function that never returns, because it always panics or always exits,
has the return type `never`. An expression of type `never` is accepted
wherever a value is expected, since it never produces a value at all:

```wip,ignore
fn giveUp(): never = panic("gave up")

val n: i64 = if ready then 1 else giveUp()
```

You cannot declare a variable, field or parameter of type `never` (E0347),
since it could never hold a value. As a type argument, `never` stands for
any type with no values. An implementation leaves out an interface method
that takes a value of such a type. `never` itself implements every
interface whose methods all need a value of type `never` to be called
([page 8](08-interfaces.md#a-method-no-value-can-reach)).
