# 2. Files, modules and names

## A file

A file is a list of items — functions, types, interfaces, `extend` blocks,
constants, `extern` blocks and imports — in any order. Nothing is declared
before it is used, since a file is read as a whole: a function may call one
written below it.

Statements do not stand at the top level; a program starts at `main`,
which is [page 12](12-tools.md).

## A module is a directory

Every `.wip` file in a directory is one module, and the files of a module
share everything: a name declared in one is a name in all of them. A test
file, `name.test.wip`, is the one exception: it sees all its module
declares, and what it declares is its own (see "Tests", page 12). The
program's own module is the directory the entry file is in; every other
module is a directory below it.

```wip,run
import shapes::{Square, area}

fn main() = {
    assert(area(Square(side: 3)) == 9)
}

// file: shapes/square.wip
pub struct Square {
    pub var side: i64
}

// file: shapes/area.wip
pub fn area(square: Square): i64 = square.side * square.side
```

A module below another is named through it: `geometry::shapes`. Modules
may import each other in a circle, directly or through others, as the
files of one module see each other, since a program is checked and
compiled whole; each still names what it uses by an import, and keeps to
itself what it does not `pub`:

```wip,run
import even

fn main() = {
    assert(even::isEven(10) && !even::isEven(7))
}

// file: even/even.wip
import odd

pub fn isEven(n: i64): bool = if n == 0 then true else odd::isOdd(n - 1)

// file: odd/odd.wip
import even

pub fn isOdd(n: i64): bool = if n == 0 then false else even::isEven(n - 1)
```

## A file may be for one target

A file whose name ends `.macos.wip`, `.linux.wip`, `.windows.wip`,
`.ios.wip` — or with an architecture, `.arm64.wip`, `.x86_64.wip`, or with
`.apple.wip`, which is a Mac's and iOS's together, or `.unix.wip`, which is
every system but Windows — is compiled only for that target, as a
`.test.wip` file is compiled only by `wip test`. The two compose:
`board.linux.test.wip` is a test for Linux. `.macos.wip` is a Mac's alone,
so what a Mac and an iPad share, as Metal, is `.apple.wip`; and what every
Unix shares, POSIX's calls, is `.unix.wip`, beside a `.windows.wip`. A
name whose last piece is not a target the compiler knows says nothing, so
`v1.2.wip` is an ordinary file.

An item may say the same thing with `@target(os = "linux")`, or
`@target(family = "unix")`, which [page 11](11-c.md) shows; a file is for
the places where most of it differs. What another target takes is checked
by asking for that target: `wip check --target linux` on a Mac
([page 12](12-tools.md)).

What is declared only for another target is not there, and a name of it
is refused as any name that is not; the error says which target has it,
so that a program built for Windows that reaches for a Unix's `Signals`
is told that, not only that nothing is there:

```wip,error=E0203
@target(os = "ios")
fn vibrate() = {}

// cannot find `vibrate`: it is declared here for `ios` alone
fn main() = vibrate()
```

An import and a type alias may be for one target too, and take no other
annotation. A system's own module, or its own spelling of a type, is then
bound to one name, which the code that uses it writes once for every
system. An import for another target is dropped before anything reads it,
so its module is not looked for, and a module only one system has needs
nothing for the others:

```wip,run
// Each system's handle, under one name.
@target(family = "unix")
type Descriptor = i32
@target(family = "windows")
type Descriptor = u64

// What only a phone has: a build for any other system does not look for it.
@target(os = "ios")
import haptics

fn main() = {
    val out: Descriptor = 1
    assert(out == 1)
}
```

A field and a variant take no `@target`: a type alias for each target
spells a field's type, and a struct that differs more than that is
declared once for each.

## Constants a build defines

A build is given settings with `--define NAME=VALUE`: a release without
its editor, a renderer built with its validation, a demo with half its
world. What a build may set is a constant that says `@define`, of a
`bool`, an integer, a float or a `str`, with the value it has where no
build sets it written where it is; a program reads it as any constant.
Where a condition is a constant — a define, `TARGET_OS`, `!`, `&&`, `||`,
`==` and `!=` of those, and a constant written as one of them — the branch
it never takes is checked, as all code is, and not compiled: what only it
calls is not in the program, in a debug build as in a release.

```wip,run
import std::io

@define
val EDITOR: bool = true

@define
val ZONE_SIZE: i64 = 32

// Built of a define and a target: a constant, which decides as they do.
val EDITING: bool = EDITOR && TARGET_OS != "ios"

fn openEditor(): str = "the editor"

fn main() = {
    if EDITING then
        io::println(openEditor())

    assert(ZONE_SIZE == 32)
}
```

```sh
wip build --release --define EDITOR=false main.wip
```

A define names a constant by its name, or by its module's path where two
declare one, `--define world::DEBUG=true`; a library's are set the same
way. A name no constant declares, a value not of its type — `true` or
`false`, an integer in its range, a float, any text for a `str` — and a
name given twice are refused (E0368), so a misspelt define is never
quietly the default. A define decides branches, not which items there are:
both sides are always checked, which is what keeps the one a build leaves
out from rotting, where `@target` drops what another machine would not
compile.

## Imports

An import names a module, or items from one:

```wip,run
import shapes // the module, used as `shapes::…`
import shapes::{Square} // the item, used by its name
import shapes::{area as areaOf} // renamed here
import shapes::sizes::{self} // the module below it, as `sizes::…`

fn main() = {
    assert(areaOf(Square(side: 2)) == 4)
    assert(shapes::area(Square(side: 2)) == 4)
    assert(sizes::biggest() == 9)
}

// file: shapes/shapes.wip
pub struct Square {
    pub var side: i64
}

pub fn area(square: Square): i64 = square.side * square.side

// file: shapes/sizes/sizes.wip
pub fn biggest(): i64 = 9
```

An item is a function, a type, an interface or a constant, and a path names
any of them where its kind is expected: `shapes::Square` as a type,
`shapes::area(…)` as a call, `T: shapes::Area` as an interface ([page
8](08-interfaces.md)). A full path needs no import: `std::math::PI_F32`
names the constant in any file, and the module is read for it as an
imported one is. An import binds names for the file it is written in, not
the module: each file says what it uses by a shorter name.

## What `pub` means

Everything is private to its module unless it says `pub`. That holds for
functions, types, interfaces, constants, fields, methods and variants of the
types that have them. A private name is reachable from every
file of its own module and from nowhere else:

```wip,error=E0210
import counter::{Counter}

fn main() = {
    val c = Counter(count: 1)
    assert(c.count == 1)
}

// file: counter/counter.wip
pub struct Counter {
    count: i64
}
```

`pub` on a field exports the *reading* of it. A module that wants everyone
to be able to write one says `pub var`, and a field with only `pub` is
written by the module that declares it:

```wip,error=E0210
import counter::{Counter}

fn main() = {
    var c = Counter::new()
    c.count += 1
    assert(c.count == 1)
}

// file: counter/counter.wip
pub struct Counter {
    pub count: i64
}

extend Counter {
    pub static fn new(): Counter = Counter(count: 0)
}
```

A struct whose every field another module sees is built there by a literal,
and copied with fields changed, `pub` or `pub var`: it hides nothing that
its fields must agree with. What may be done to the value once it is made
is what `pub` and `pub var` say:

```wip,run
import shapes::{Rect}

fn main() = {
    val rect = Rect(width: 3, height: 2)
    val moved = Rect(x: 5, ..rect)
    assert(moved.x == 5 && moved.width == 3)
}

// file: shapes/shapes.wip
pub struct Rect {
    pub x: f64 = 0
    pub y: f64 = 0
    pub width: f64
    pub height: f64
}
```

A `pub` type with private fields is made by the module that declares it and
used by everyone else through its methods, which is how the standard
library's `Vec`, `Map` and `String` are written; a literal of it elsewhere
is refused (E0210). A type whose fields must agree with each other — a
range whose start is not past its end — keeps them private, so that it is
built, and changed, where the promise is kept.

Between a module's own and everyone's is a package's: an item, a method or
a field that says `package` is seen by every module of its package, and by
no other package's. A program's modules are one package, and so are those
of a package with a `package.wip`. A field reads at one level and writes at
one, as `pub` and `pub var` say, and `pub package var` is read by everyone
and written by its package:

| Written | Read by | Written by |
|---|---|---|
| nothing | its module | its module |
| `package` | its package | its module |
| `package var` | its package | its package |
| `pub` | everyone | its module |
| `pub package var` | everyone | its package |
| `pub var` | everyone | everyone |

```wip,run
import shapes::{Rect, area}

fn main() = {
    var rect = Rect(width: 3, height: 2)
    // `pub package var`: this package writes it.
    rect.width = 4
    assert(area(rect) == 8 && rect.drawn == 0)
}

// file: shapes/shapes.wip
pub struct Rect {
    pub package var width: i64
    pub height: i64
    package drawn: i64 = 0
}

package fn area(rect: &Rect): i64 = rect.width * rect.height
```

`package` is a word only where an item, a method or a field begins, so a
program may still name something `package`, and `package::NAME` is what it
was. A test file's names are its tests' (page 12), and `package` there is
refused, since `pub` is what shares one among them.

A private field is often named as the method that reads it. In its module,
`self.count` is the field; everywhere, `c.count()` is the method. Another
module has no field to read, so `c.count` is refused there, with the fix to
call `count()`:

```wip,run
import counter::{Counter}

fn main() = {
    var c = Counter::new()
    c.advance()
    assert(c.count() == 1)
}

// file: counter/counter.wip
pub struct Counter {
    count: i64
}

extend Counter {
    pub static fn new(): Counter = Counter(count: 0)

    pub fn count(): i64 = self.count

    pub var fn advance() = {
        self.count += 1
    }
}
```

## Packages

A package is a tree of modules with a `package.wip` at its root, which
names it, versions it and says what it depends on. Two programs share a
library by both depending on it:

```wip,run
import std::io
import engine
import engine::render

fn main() = {
    assert(package::NAME == "game")
    assert(package::VERSION == "1.4.0")
    assert(render::frame(4) == 40)
    // `package::` in `engine`'s code means `engine`.
    assert(engine::version() == "0.3.0")
    assert(engine::frames() == 10 && render::named() == "render 0.3.0")
    io::println("\(package::NAME) \(package::VERSION)")
}

// file: package.wip
@version("1.4.0")
@depends("engine", path = "libs/engine")
package game

// file: libs/engine/package.wip
@version("0.3.0")
package engine

// file: libs/engine/engine.wip
import engine::render

pub fn version(): str = package::VERSION

pub fn frames(): i64 = render::frame(1)

// file: libs/engine/render/render.wip
import engine::{version}
import pool

pub fn frame(n: i64): i64 = n * pool::size()

pub fn named(): String = "render \(version())"

// file: libs/engine/pool/pool.wip
package fn size(): i64 = 10
```

- **`package.wip`** is annotations and `package NAME`, and nothing else.
  `@version` is a semantic version, `MAJOR.MINOR.PATCH`. `@depends` names a
  dependency and says where its root is, relative to this package's; the
  dependency's own `package.wip` must give it that name.
- **A dependency's name begins a path,** as `std` does: `import
  engine::render`. A package's own modules are named from its root, as
  every program's are, and by the package's own name before that, as a
  dependent writes them: in `engine`'s code `engine::render` is its
  `render`, and `engine` its root, so that a module below the root
  imports what the root declares, `import engine::{version}`, while the
  root imports it. A module directory named like its package would make
  that name mean two things, and the import is refused, with the fix:
  rename the directory. Packages may not depend on each other in a
  circle, as modules may import each other.
- **`package`:** what a package keeps to itself says `package`.
  `engine`'s modules call `pool::size()`; another package's are refused,
  "`size` is package `engine`'s own".
- **`package::NAME` and `package::VERSION`** are constants of the package
  the code is written in, known when it is compiled.
- **`@files("levels", "help.txt")`** names the files and directories,
  from the package's root, that the package's code reads while the
  program runs, a library's as a program's: each build puts them beside
  the program, and `package::besideProgram("levels")` is where the
  package's code finds them ([page 12](12-tools.md)). A program's own are
  at the same paths beside it as in its root, and a dependency's under a
  directory of its name, `engine/shaders/…`, which `package::besideProgram`
  knows: the engine's code asks for `"shaders"`, whether the engine is the
  program, as its tests are, or what a game depends on. Each must be the
  package's own — no whole path, nothing outside its root — and hold no
  `.wip` file, since what a package reads is not its code; a program's
  own may not begin with a dependency's name, the directory beside it
  that is the dependency's. A path written out to
  `package::besideProgram` must be one `@files` names, or below one. A
  file read when the program is compiled is embedded instead
  ([page 10.2](10-library-system.md#files-embedded-stdembed)): what is
  part of the code, as a table it is written against; a file, for what is
  changed apart from the code, as a game's pictures and shaders.
- **`@app(id = "com.example.game", name = "The Game")`** says the package
  is an app, which a build for iOS makes a bundle of
  ([page 12](12-tools.md#ios)): `id`, which it must say, is its
  identifier, reverse-DNS; `name` is what the home screen shows, the
  package's name if not said; `devices` is `ipad`, `iphone` or `both`;
  `orientation` is `landscape`, `portrait` or `any`; `icon` is a square
  PNG of the package, which the build makes each size of; `minimum` is the
  least iOS version it runs on, `"17.0"` if not said. Its version is the
  package's `@version`. A build for any other system does not read it.
- **`wip build game`** builds the package whose root is `game/`, with what
  it depends on, from source, into one program; `wip test game` runs
  `game`'s own tests. A package with a `main` is a program, and one
  without is a library; a program may depend on another's modules.
- **A directory with no `package.wip`** builds as a program of its entry
  file's directory, depending on `std` alone.

### Sources in a directory of their own

A package's root module is the directory its `package.wip` is in, unless
the package says where its sources are:

```wip,run
// file: src/main.wip
import std::embed
import board

val TITLE: str = embed::text("../assets/title.txt")

fn main() = {
    assert(package::NAME == "game")
    assert(board::cells() == 81)
    assert(TITLE == "The Game\n")
}

// file: src/board/board.wip
pub fn cells(): i64 = 81

// file: package.wip
@version("1.0.0")
@sourceDir("src")
package game

// file: assets/title.txt
The Game
```

- **`@sourceDir("src")`** makes `src/`, beside `package.wip`, the root
  module: `src/main.wip` is the package's top level, and `src/board/` is
  `board`. It is one directory, names joined by `/` that stay inside the
  package, `"src"` or `"lib/wip"`; a whole path, a `..`, `"."` and a
  directory that holds a `package.wip` of its own, which is another
  package, are refused. A package that says nothing is laid out as one
  always was.
- **The package's root stays where `package.wip` is.** What names a file
  of the package rather than a module is written from there: `@files`,
  `@app`'s icon, a dependency's `path`, a repository's `dir` and
  `package.lock`; a program built by naming its package is written there;
  its tests run there, so a fixture a test reads while it runs is beside
  `src/`, not in it; and a file embedded may be anywhere in the package,
  as `../assets/title.txt` is above.
- **What is beside the source directory is not the package's code.** A
  `.wip` file beside `package.wip` is refused, since nothing would
  compile it: it is the old layout, left behind. A directory beside
  `src/`, `docs/` or `tools/`, is no part of the package, and a program in
  it builds as one of its own directory; a program there that uses the
  package is a package of its own that depends on it by `path`. An import
  that finds no module, where a directory of its name is beside the
  source directory, says so.
- **A file in the source directory names its package,** as one beside
  `package.wip` does: `wip run game/src/main.wip` builds `game`, as `wip
  run game` does. The language server knows a file's package the same
  way.

### A package from a repository

A dependency may be a package in a git repository rather than a
directory, named by where it is and the least version it takes:

```
@wip("0.23")
@version("0.1.0")
@depends("tui", git = "https://example.com/someone/tui", version = "0.3.0")
@depends("net", git = "https://example.com/someone/tools", dir = "net", version = "1.2.0")
package notes
```

- **`git`** is the repository's URL, anything `git clone` takes:
  `https://`, `ssh://`, `git@host:path` or `file://`. **`dir`** is the
  package's directory in it, where it is not at the root.
- **`version`** is the least version taken: that one, or a later one of
  its line, which is its major, and below 1.0 its minor too, since `0.3`
  to `0.4` is where a library still breaks what it gave. **`rev`** names a
  commit instead, by its id or its first 7 or more hex digits, for a fix
  not yet tagged. A dependency says one of them. A branch is refused: it
  names whatever was pushed to it last, so two builds of one manifest
  would differ; its commit is written as `rev`.
- **A version is a tag:** `v1.2.0` for the package at the repository's
  root, and `net/v1.2.0` for the one in `net/`, so that one repository
  releases its packages each on its own. The `@version` at the tag says
  the same version, or the package is refused. A tag that is not a
  semantic version is passed over.
- **Versions are chosen once, by `wip package resolve`,** not by a build.
  Each package says the least version of a dependency it takes, and the
  program gets the latest of those, which is the least that every one of
  them takes: where the program asks for `tui` 0.3.0 and a library it uses
  for 0.3.2, the program builds with 0.3.2, though 0.3.9 is tagged. Only
  the manifests of the versions named are read, so a new tag changes
  nothing until someone raises a version. Two lines of one package in one
  program are an error that names who asked for each: a program is
  compiled whole, and two versions of a package would be two sets of its
  types. A commit that a local package asks for is the one every package
  takes.
- **`package.lock`,** beside the root's `package.wip`, is what was chosen:
  a line for each package fetched, its name, the version, the repository,
  its directory there, the commit and the hash of the repository's files
  at it, sorted by name, so that a change shows as a line in a diff. It is
  committed. Only the root's is read: a library's own lock, for its tests,
  is not its users'.
- **A build reads the lock and never writes it:** `wip build`, `run`,
  `test`, `check` and `doc` fetch what it names that the cache does not
  hold, check the files' hash, and build. A lock that no longer agrees
  with what the manifests ask for is an error that names `wip package
  resolve`; `--offline` fetches nothing. The language server never
  fetches, and says what is missing. A program whose dependencies are all
  directories needs no lock and no git.
- **Fetching runs `git`,** the user's own, so a private repository is
  reached with the user's own credentials, into wip's cache ([page
  12](12-tools.md#the-cache)): a clone of each repository, and the files
  of each commit a build reads. Nothing of a package runs when it is
  fetched or resolved.
- **A local package wins:** a package reached from the program by `path`
  is the one built where a fetched package asks for one of its name by its
  repository, and resolving says so. That is how a dependency is worked on
  while it is used, written in the manifest everyone reads.
- **A fetched package's `path`** names a package of the same commit of
  its repository; a path that leaves the repository is refused there, and
  `wip package resolve` warns of one in a local package whose repository
  tags it, which would build for its author and for no one who fetches it.
- **`@wip("0.23")`** says the oldest version of wip the package's code
  compiles with, `MAJOR.MINOR` or `MAJOR.MINOR.PATCH`: the language still
  changes from one version to the next, so an older wip stops at the
  package's `package.wip`, naming both versions, rather than at a line of
  its code that its user never wrote. A package that says nothing is not
  checked.

## The prelude

Some names are in scope in every file without an import: the types
`Option`, `Result`, `Ordering`, `Vec`, `String`, `InlineVec`, `Range`,
`Hasher`, `Align`, `InRadix`, `WithPrecision`, `Location`, `Refusal` and
the tuple structs; the interfaces `Eq`, `Ord`, `Hash`, `Text`, `Clone`,
`Items`, `Iterator`, `IntoIterator`, `Sequence`, `Index`, `Collect`,
`Template`, `Destroy` and `From`, the operators' `Add`, `Subtract`,
`Multiply`, `Divide`, `Remainder`, `Negate` and `Not`, the numbers' `Zero`
and `One`, and `Encode`, `Decode`, `Encoder` and `Decoder`; the functions
`destroy`, `cloneOf`, `unbox` and `madeBy`; and `assert` and `panic` as
forms of the language.

Those are what the prelude exports, `pub`. What it keeps to itself, the
helpers its own code calls, is in no program's scope, as any module's
private items are not, so a program may declare a name of its own that
the prelude also uses inside, and the prelude may change its helpers
without breaking a program.

The prelude is the outermost scope, read only for a name found nowhere
nearer: a name a module declares, or imports, is the module's own, of
whatever kind, and the prelude's of that name is reached there by its
path, `std::prelude::Text`. What the compiler writes — an interpolation, a
tuple, `x[i]`, a `for`, an operator, `?`, a derive — is the prelude's in
every module, whatever the module names. So the prelude grows without
breaking a program, and a program may use the words it happens to hold:

```wip,run
/// A line of glyphs: this module's `Text`.
struct Text {
    glyphs: i64
}

extend Text: std::prelude::Text {
    fn appendTo(out: &var String) = out.push("\(self.glyphs) glyphs")
}

fn main() = {
    val line = Text(glyphs: 3)
    assert("\(line)" == "3 glyphs") // interpolation: the prelude's `Text`
}
```

The tuples are the one exception: `(a, b)` is written as the prelude's
`Tuple2` by its name, so `Tuple2`, `Tuple3` and `Tuple4` may not be a
module's own.

```wip,error=E0345
struct Tuple2 {
    first: i64
}
```

Everything else the library offers is imported: `std::io`, `std::math`,
`std::collections`, `std::iter`, `std::text`, `std::fs`. [Page
10](10-library.md) is what is in them.

## Constants

A `val` at the top level is a constant: it is computed where it is used, and
its value must be one the compiler can work out. A constant
is private unless it says `pub`.

```wip,run
pub val LINE_LENGTH: i64 = 5
val NAME = "wip"

fn main() = {
    assert(LINE_LENGTH == 5)
    assert(NAME.len() == 3)
}
```

A constant may be a table: an array, a struct or tuple, or a variant, of
constants, to any depth. Written so, it cannot own memory; one the
compiler builds by running code may, below. The
program keeps a table once, in memory nothing writes, and a use of it
reads it where it lies, so a large table costs nothing to use. Every
element is worked out while the program is compiled, so a table holds at
most 16,777,216 of them (E0488); a larger one is made when the program
runs, `own [0; n]`. It is indexed, searched and lent as any array is; to
change one, copy it first:

```wip,run
val DIRECTIONS: [(i64, i64); 4] = [(0, 1), (1, 0), (1, 1), (1, -1)]
val PRIMES: [i64; 6] = [2, 3, 5, 7, 11, 13]

fn main() = {
    assert(DIRECTIONS[3].1 == -1)
    assert(PRIMES.binarySearch(7) == 3)
    var changed = PRIMES
    changed[0] = 1
    assert(changed[0] == 1 && PRIMES[0] == 2)
}
```

A row of a table may hold a list whose length differs from row to row. An
array written in a constant where a slice is wanted — a view's field, a
constant of type `&[T]`, an element of an array or a tuple — is kept once,
beside the table, and the slice points at it. It borrows nothing, as a
literal's text does, so a row and its list may be lent and walked anywhere.
A list holds what a constant may, lists among them, and not what owns
memory:

```wip,run
view struct Command {
    name: str
    keys: &[str]
}

val COMMANDS: [Command; 3] = [
    Command(name: "quit", keys: ["q", "Q"]),
    Command(name: "top", keys: ["g g"]),
    Command(name: "redraw", keys: []),
]

val ARROWS: &[str] = ["up", "down", "left", "right"]

fn commandOf(key: str): Option<str> = {
    for command in COMMANDS do
        if command.keys.contains(key) then
            return command.name

    return .None
}

fn main() = {
    assert(commandOf("Q") == "quit")
    assert(commandOf("x") == .None)
    assert(COMMANDS[2].keys.isEmpty() && ARROWS.len() == 4)
}
```

A constant may be computed by the program's own code: one that calls a
function, loops or builds a value is run by the compiler, once the program
is checked, and the program keeps what it came to, as it keeps a table. It
says so with `@comptime`, which such a constant needs and one known where it
is written may not have. Any function may be run — generic ones, closures, a
`Vec` or a `String` built and dropped on the way — but not C: printing, the
time, files and threads are refused, each an error at the constant. A panic
while it runs is a compile error, with the calls that led to it. So is one
that runs too long (E0443): a constant or an assert may run a hundred
million steps, its calls nested ten thousand deep, and use 512 MiB, and a
recursion that never ends is stopped there, its error naming the innermost
calls and counting the rest.

```wip,run
@comptime
val SQUARES: [i64; 8] = squares()

@comptime
val LIMIT: i64 = nextPowerOfTwo(100)

fn squares(): [i64; 8] = {
    var table: [i64; 8] = [0; 8]
    for i in 0..8 do
        table[i] = i * i

    return table
}

fn nextPowerOfTwo(n: i64): i64 = {
    var p = 1
    while p < n do
        p *= 2

    return p
}

fn main() = {
    assert(SQUARES[7] == 49)
    assert(LIMIT == 128)
}
```

What it computes is what a constant may hold: numbers, `bool`, `char`,
`str`, tables of them, and what owns memory. Not a slice, which would
point into memory the compiler used while it ran; a list is kept only
where it is written. Such a constant is not known while types are checked,
so it cannot be an array's length.

A `@comptime` constant that owns memory, a `Vec`, a `String`, a `Map`, an
`own` and what is made of them, is kept as its code built it, once, in
memory nothing writes or frees, and a use of it is that place, read
through a `&`: it is read, walked, searched and lent, and `.clone()` makes
a value of its own to change. So a file embedded and parsed while the
program is compiled is what the program uses, with no second parse when
it runs. Moving one out is refused (E0405), and so is writing one (E0412).
What it may not hold is what points where only the compiler's run knew,
or is changed through a `&`: a pointer, a function value, a `dyn`, an
`Atomic`, and so a `Shared`, a lock or a channel (E0423, at the constant):

```wip,run
import std::collections::{Map}

@comptime
val WORDS: Vec<String> = ["red", "green", "blue"].copies()
    .map(String::of)
    .toVec()

@comptime
val LENGTHS: Map<String, i64> = lengths()

fn lengths(): Map<String, i64> = {
    var made: Map<String, i64> = Map()
    for word in WORDS do
        made.put(word.clone(), word.len())

    return made
}

fn main() = {
    assert(WORDS.len() == 3 && WORDS[1] == "green")
    val key = "blue".toString()
    assert(LENGTHS.get(key) == .Some(&4))
    var mine = WORDS.clone()
    mine.push("cyan".toString())
    assert(mine.len() == 4 && WORDS.len() == 3)
}
```

```wip,error=E0405
@comptime
val WORDS: Vec<String> = ["red"].copies().map(String::of).toVec()

fn main() = {
    val taken = WORDS
}
```

A constant may belong to a type: a `val` written among the type's
members — in its body, beside its fields and methods, or in an `extend`
block — is reached through the type, `Type::NAME`, as a static function
is, as the numbers' limits are, `i64::MAX`. It is a constant as one at the
top level is, with the same rules, `pub` to be used outside its module.
Its name is one of the type's members, which no method, static function
or variant of it may share:

```wip,run
struct Money {
    cents: i64

    /// None at all.
    pub val ZERO: Money = Money(cents: 0)

    pub fn plus(other: Money): Money = Money(cents: self.cents + other.cents)
}

extend Money {
    pub val DOLLAR: Money = Money(cents: 100)
    val COINS: [i64; 4] = [1, 5, 10, 25]
}

fn main() = {
    val total = Money::ZERO.plus(Money::DOLLAR)
    assert(total.cents == 100 && Money::COINS[3] == 25)
}
```

A block that implements an interface holds only what the interface
declares, and an interface declares no constant; and a type with
parameters has none, since `Pair::ORIGIN` would not say which `Pair` it
is (E0370):

```wip,error=E0370
struct Pair<T> {
    a: T
    b: T

    val ORIGIN: i64 = 0
}

fn main() = {}
```
