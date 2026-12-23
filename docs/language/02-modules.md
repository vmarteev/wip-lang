# 2. Files, modules and names

This page covers how a Wip program is organized: what a source file
holds, how directories become modules, how names move between them with
imports and `pub`, how packages share code, and how constants are
declared.

## A file

A source file holds a list of items: functions, types, interfaces,
`extend` blocks, constants, `extern` blocks and imports. They can appear
in any order. The compiler reads a file as a whole, so nothing has to be
declared before it is used: a function can call another function written
below it.

Statements cannot appear at the top level. A program starts at its `main`
function, which [page 12](12-tools.md) describes.

## A module is a directory

A module is a directory. Every `.wip` file in a directory belongs to the
same module, and the files of a module share everything: a name declared
in one file is visible in all of them. Test files, named `name.test.wip`,
are the one exception. A test file sees everything its module declares,
but what the test file declares stays its own (see "Tests", page 12).

The program's own module is the directory that holds the entry file.
Every other module is a directory below it.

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

You name a module nested inside another through its parent:
`geometry::shapes`.

Modules can import each other in a cycle, directly or through other
modules, in the same way that the files of one module see each other.
This works because the compiler checks and compiles a program as a whole.
Each module still imports the names it uses, and keeps private whatever
it does not mark `pub`:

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

Some code exists for only one operating system or architecture. You can
put it in a file whose name ends with a target suffix. The compiler then
compiles that file only for that target, in the same way that it compiles
a `.test.wip` file only for `wip test`. The suffixes are:

- an operating system: `.macos.wip`, `.linux.wip`, `.windows.wip` or
  `.ios.wip`;
- an architecture: `.arm64.wip` or `.x86_64.wip`;
- `.apple.wip`, for macOS and iOS together;
- `.unix.wip`, for every system except Windows.

A target suffix combines with `.test`: `board.linux.test.wip` is a test
for Linux. `.macos.wip` applies to the Mac alone, so code that a Mac and
an iPad share, such as Metal, goes in an `.apple.wip` file. Code that
every Unix system shares, such as the POSIX calls, goes in a `.unix.wip`
file, beside a `.windows.wip` file. If the last part of a file name is
not a target the compiler knows, it has no effect, so `v1.2.wip` is an
ordinary file.

You can restrict a single item to a target in the same way with an
annotation, `@target(os = "linux")` or `@target(family = "unix")`, which
[page 11](11-c.md) shows. Use a separate file when most of its contents
differ between targets. To check the code for another target, build for
that target: for example, run `wip check --target linux` on a Mac
([page 12](12-tools.md)).

An item declared only for another target does not exist in the current
build, and the compiler rejects a use of it as it rejects any unknown
name. The error also says which target declares it. A program built for
Windows that uses a Unix-only `Signals`, for example, gets an error that
says `Signals` is declared for Unix, not only that nothing by that name
exists:

```wip,error=E0203
@target(os = "ios")
fn vibrate() = {}

// cannot find `vibrate`: it is declared here for `ios` alone
fn main() = vibrate()
```

An import and a type alias can also be restricted to one target, and
they take no other annotation. This lets you bind each system's own
module, or its own spelling of a type, to one name, which the code that
uses it then writes once for every system. The compiler drops an import
for another target before it reads anything, so it does not look for
that module. A module that only one system has therefore needs nothing on
the others:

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

Fields and enum variants cannot take `@target`. To give a field a
different type on each target, use a type alias for each target. Declare
a struct that differs more than that once for each target.

## Constants a build defines

You can configure a build from the command line with
`--define NAME=VALUE`: for example, a release without its editor, a
renderer built with its validation, or a demo with half its world.

A build can set only a constant marked `@define`. Its type must be
`bool`, an integer, a float or `str`, and its declaration gives the
default value, which applies when no build sets it. A program reads a
define like any other constant.

When the condition of a branch is a constant, the compiler still checks
the branch that is never taken, as it checks all code, but does not
compile it. Anything that only that branch calls is left out of the
program, in a debug build as well as in a release build. A condition is
constant if it is made of:

- a define;
- `TARGET_OS`;
- `!`, `&&`, `||`, `==` and `!=` applied to those;
- a constant whose value is written as one of these.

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

A `--define` names a constant by its name. If two modules declare a
constant of that name, use the module's path: `--define world::DEBUG=true`.
You set a library's defines the same way.

The compiler rejects each of these with E0368, so a misspelled define
never silently leaves the default in place:

- a name that no constant declares;
- a value not of the constant's type: `true` or `false` for a `bool`, an
  integer in the type's range, a float, or any text for a `str`;
- the same name given twice.

A define decides which branches are taken, not which items exist. Both
sides of a branch are always checked, which keeps the side a build leaves
out from rotting. `@target` is different: it drops code that another
machine could not compile.

## Imports

An `import` brings a module, or items from a module, into scope:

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

An item is a function, a type, an interface or a constant. A path can
name any item wherever its kind is expected: `shapes::Square` as a type,
`shapes::area(…)` as a call, and `T: shapes::Area` as an interface
([page 8](08-interfaces.md)). A full path needs no import:
`std::math::PI_F32` names that constant in any file, and the compiler
reads its module as it reads an imported one. An import binds names only
in the file it is written in, not in the whole module, so each file
declares the shorter names it uses.

## What `pub` means

Every item is private to its module unless you mark it `pub`. This
applies to functions, types, interfaces, constants, fields, methods and
enum variants. A private name is visible from every file of its own
module and from nowhere else:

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

`pub` on a field exports only the right to *read* it. If a module wants
everyone to be able to write a field, it declares the field `pub var`. A
field marked only `pub` can be written only by the module that declares
it:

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

If another module can see every field of a struct, whether `pub` or
`pub var`, that module can create the struct with a literal and copy it
with some fields changed. Such a struct hides nothing that its fields
must agree with. Once the value exists, `pub` and `pub var` decide what
other modules may do to it:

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

A `pub` type with private fields can be created only by the module that
declares it, and every other module uses it through its methods. The
standard library's `Vec`, `Map` and `String` are written this way. The
compiler rejects a literal of such a type in another module (E0210). A
type whose fields must stay consistent with each other, such as a range
whose start must not be past its end, keeps those fields private. Then
the type is created and changed only where that invariant is maintained.

Between private to a module and visible to everyone is visible to a
package. An item, a method or a field marked `package` is visible to
every module of its package and to no other package. A program's modules
form one package, and so do the modules of a package with a
`package.wip`. A field has one level for reading and one for writing, as
`pub` and `pub var` show; for example, everyone can read a
`pub package var` field, but only its package can write it:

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

`package` is a keyword only at the start of an item, a method or a field,
so a program can still name something `package`, and `package::NAME`
keeps its meaning. The names a test file declares belong to its tests
(page 12), and the compiler rejects `package` there: `pub` is how those
tests share a name.

A private field often has the same name as the method that reads it.
Inside its module, `self.count` is the field; everywhere, `c.count()` is
the method. Another module has no field to read, so the compiler rejects
`c.count` there and suggests calling `count()` instead:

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

A package is a tree of modules with a `package.wip` file at its root. That
file names the package, gives its version and declares its dependencies.
Two programs share a library by both depending on it:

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

- **`package.wip`** contains annotations and the `package NAME`
  declaration, and nothing else. `@version` is a semantic version,
  `MAJOR.MINOR.PATCH`. `@depends` names a dependency and gives the path to
  its root, relative to this package's root. The dependency's own
  `package.wip` must declare that name.
- **A dependency's name starts a path,** as `std` does:
  `import engine::render`. A package names its own modules from its root,
  as every program does, and also with the package's own name in front,
  as a dependent package writes them. In `engine`'s code,
  `engine::render` is its `render` module and `engine` is its root module.
  This lets a module below the root import what the root declares, with
  `import engine::{version}`, while the root imports that module. A module
  directory with the same name as its package would make that name mean
  two things, so the compiler rejects the import and suggests renaming
  the directory. Packages cannot depend on each other in a cycle, unlike
  modules, which can import each other in one.
- **`package`:** an item that a package keeps to itself is marked
  `package`. `engine`'s modules can call `pool::size()`; the compiler
  rejects that call from another package's modules with "`size` is
  package `engine`'s own".
- **`package::NAME` and `package::VERSION`** are constants of the package
  the code is written in, known at compile time.
- **`@files("levels", "help.txt")`** lists the files and directories,
  relative to the package's root, that the package's code reads at run
  time. This applies to a library as well as to a program. Each build
  copies them beside the program, and the package's code finds them with
  `package::besideProgram("levels")` ([page 12](12-tools.md)).
  - A program's own files sit beside it at the same paths they have in its
    root. A dependency's files go in a directory named after the
    dependency, `engine/shaders/…`, and `package::besideProgram` accounts
    for this. The engine's code asks for `"shaders"`, whether the engine is
    the program being built (as it is when its tests run) or a dependency
    of a game.
  - Each path must belong to the package: it cannot be an absolute path
    or point outside the package's root. It must contain no `.wip` file,
    since the data a package reads is not its code. A program's own paths
    cannot begin with a dependency's name, because that is the directory
    beside the program that holds the dependency's files.
  - A path written out in a call to `package::besideProgram` must be one
    that `@files` lists, or lie below one.
  - To read a file at compile time instead, embed it
    ([page 10.2](10-library-system.md#embedded-files-stdembed)). Embed
    what is part of the code, such as a table the code is written against.
    List a file in `@files` if it changes independently of the code, such
    as a game's images and shaders.
- **`@app(id = "com.example.game", name = "The Game")`** declares that
  the package is an app, which a build for iOS packages as a bundle
  ([page 12](12-tools.md#ios)). Its arguments are:
  - `id`, which is required: the app's identifier, in reverse-DNS form;
  - `name`: the name the home screen shows, by default the package's name;
  - `devices`: `ipad`, `iphone` or `both`;
  - `orientation`: `landscape`, `portrait` or `any`;
  - `icon`: a square PNG in the package, from which the build makes each
    size;
  - `minimum`: the oldest iOS version the app runs on, `"17.0"` by
    default.

  The app's version is the package's `@version`. A build for any other
  system ignores `@app`.
- **`wip build game`** builds the package whose root is `game/`, together
  with its dependencies, from source, into one program. `wip test game`
  runs `game`'s own tests. A package with a `main` function is a program,
  and a package without one is a library. A program can depend on another
  program's modules.
- **A directory with no `package.wip`** builds as a program rooted at its
  entry file's directory, which depends only on `std`.

### Sources in a directory of their own

By default, a package's root module is the directory that holds its
`package.wip`. A package can declare that its sources are elsewhere:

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
  the `board` module. The argument is one directory, given as names joined
  by `/` that stay inside the package, such as `"src"` or `"lib/wip"`. The
  compiler rejects an absolute path, a `..`, `"."`, and a directory that
  holds a `package.wip` of its own, since that directory is another
  package. A package without `@sourceDir` keeps the default layout.
- **The package's root stays where `package.wip` is.** Paths that name a
  file of the package, rather than a module, are relative to the root:
  `@files`, `@app`'s icon, a dependency's `path`, a repository's `dir` and
  `package.lock`. When you build a program by naming its package, the
  compiler writes the program there. Tests run there too, so a fixture
  that a test reads at run time sits beside `src/`, not inside it. An
  embedded file can be anywhere in the package, as `../assets/title.txt`
  is above.
- **Files beside the source directory are not the package's code.** The
  compiler rejects a `.wip` file beside `package.wip`, since nothing would
  compile it: it is left over from the old layout. A directory beside
  `src/`, such as `docs/` or `tools/`, is not part of the package, and a
  program in it builds as a program of its own directory. If such a
  program uses the package, it must be a package of its own that depends
  on this one by `path`. If an import finds no module, and a directory of
  that name exists beside the source directory, the error says so.
- **A file in the source directory identifies its package,** as a file
  beside `package.wip` does: `wip run game/src/main.wip` builds `game`, as
  `wip run game` does. The language server finds a file's package the
  same way.

### A package from a repository

A dependency can also be a package in a git repository rather than a
local directory. You name it by the repository's location and the oldest
version you accept:

```
@wip("0.23")
@version("0.1.0")
@depends("tui", git = "https://example.com/someone/tui", version = "0.3.0")
@depends("net", git = "https://example.com/someone/tools", dir = "net", version = "1.2.0")
package notes
```

- **`git`** is the repository's URL, in any form `git clone` accepts:
  `https://`, `ssh://`, `git@host:path` or `file://`. **`dir`** is the
  package's directory inside the repository, if the package is not at the
  root.
- **`version`** is the oldest version accepted. The build can use that
  version or a later one in the same line. A line is a major version, and
  below 1.0 a minor version too, since a change from `0.3` to `0.4` is
  where a library can still break its API. **`rev`** names a commit
  instead, by its full id or its first 7 or more hex digits; use it for a
  fix that is not yet tagged. A dependency gives exactly one of `version`
  and `rev`. The compiler rejects a branch: a branch names whatever was
  last pushed to it, so two builds of the same manifest could differ.
  Write the branch's commit as `rev` instead.
- **A version is a tag:** `v1.2.0` for the package at the repository's
  root, and `net/v1.2.0` for the package in `net/`. This way one
  repository can release each of its packages independently. The
  `@version` of the package at the tag must state the same version, or
  the compiler rejects the package. Tags that are not semantic versions
  are ignored.
- **Versions are chosen once, by `wip package resolve`,** not by each
  build. Each package states the oldest version of a dependency it
  accepts, and the program gets the newest of those, which is the oldest
  version that all of them accept. If the program asks for `tui` 0.3.0
  and a library it uses asks for 0.3.2, the program builds with 0.3.2,
  even if 0.3.9 is tagged. Only the manifests of the named versions are
  read, so a new tag changes nothing until someone raises a version. Two
  lines of the same package in one program are an error, which names who
  asked for each: a program is compiled as a whole, and two versions of a
  package would mean two sets of its types. If a local package asks for a
  commit, every package uses that commit.
- **`package.lock`,** beside the root's `package.wip`, records what was
  chosen. It has a line for each fetched package: its name, version,
  repository, directory in the repository, commit, and the hash of the
  repository's files at that commit. The lines are sorted by name, so a
  change shows up as a line in a diff. You commit the lock file. Only the
  root package's lock is read: a library's own lock, used for its tests,
  does not apply to its users.
- **A build reads the lock and never writes it.** `wip build`, `run`,
  `test`, `check`, `mir`, `doc` and `fix` fetch whatever the lock names that the cache
  does not hold, check the files' hash, and build. If the lock no longer
  agrees with what the manifests ask for, the build fails with an error
  that tells you to run `wip package resolve`. With `--offline`, nothing
  is fetched. The language server never fetches; it reports what is
  missing. A program whose dependencies are all directories needs no lock
  and no git.
- **Fetching runs `git`,** your own installation, so you reach a private
  repository with your own credentials. It fetches into wip's cache
  ([page 12](12-tools.md#the-cache)): a clone of each repository, and the
  files of each commit that a build reads. No code from a package runs
  when the package is fetched or resolved.
- **A local package takes precedence.** If a fetched package asks for a
  package by its repository, and the program reaches a package of that
  name by `path`, the build uses the local package, and resolving reports
  this. That is how you work on a dependency while you use it, with the
  arrangement written in the manifest that everyone reads.
- **A fetched package's `path`** must name a package in the same commit
  of its repository. The compiler rejects a path that leaves the
  repository in a fetched package. `wip package resolve` also warns about
  such a path in a local package whose repository tags it, since that
  package would build for its author and for no one who fetches it.
- **`@wip("0.23")`** states the oldest version of wip that the package's
  code compiles with, as `MAJOR.MINOR` or `MAJOR.MINOR.PATCH`. The
  language still changes from one version to the next, so an older wip
  stops at the package's `package.wip` with an error that names both
  versions, rather than failing at a line of code that its user never
  wrote. A package without `@wip` is not checked.

## The prelude

The prelude is the set of names in scope in every file without an
import:

- the types `Option`, `Result`, `Ordering`, `Vec`, `String`, `InlineVec`,
  `Range`, `Hasher`, `Align`, `InRadix`, `WithPrecision`, `Location`,
  `Refusal` and the tuple structs;
- the interfaces `Eq`, `Ord`, `Hash`, `Text`, `Clone`, `Items`,
  `Iterator`, `IntoIterator`, `Sequence`, `Index`, `Collect`, `Template`,
  `Destroy` and `From`; the operators' interfaces `Add`, `Subtract`,
  `Multiply`, `Divide`, `Remainder`, `Negate` and `Not`; the numbers'
  `Zero` and `One`; and `Encode`, `Decode`, `Encoder` and `Decoder`;
- the functions `destroy`, `cloneOf`, `unbox` and `madeBy`;
- `assert` and `panic`, which are forms of the language.

The prelude exports these names with `pub`. Its private helpers, which
its own code calls, are in no program's scope, as no module's private
items are. So a program can declare a name of its own that the prelude
also uses internally, and the prelude can change its helpers without
breaking any program.

The prelude is the outermost scope: the compiler looks there only for a
name it finds nowhere nearer. A name that a module declares or imports
belongs to the module, whatever kind of item it is, and the module
reaches the prelude's item of that name by its path,
`std::prelude::Text`. Code that the compiler generates always uses the
prelude's items, in every module, whatever names the module declares.
This covers an interpolation, a tuple, `x[i]`, a `for`, an operator, `?`
and a derive. As a result, the prelude can grow without breaking a
program, and a program can use the names the prelude happens to hold:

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

The tuples are the one exception. The compiler writes `(a, b)` as the
prelude's `Tuple2` by name, so a module cannot declare its own `Tuple2`,
`Tuple3` or `Tuple4`.

```wip,error=E0345
struct Tuple2 {
    first: i64
}
```

You import everything else the standard library offers: `std::io`,
`std::math`, `std::collections`, `std::iter`, `std::text`, `std::fs`.
[Page 10](10-library.md) describes what they contain.

## Constants

A `val` at the top level declares a constant. A constant is evaluated
where it is used, and its value must be one the compiler can compute at
compile time. A constant is private unless you mark it `pub`.

```wip,run
pub val LINE_LENGTH: i64 = 5
val NAME = "wip"

fn main() = {
    assert(LINE_LENGTH == 5)
    assert(NAME.len() == 3)
}
```

A constant can be a table: an array, a struct, a tuple or an enum variant
made of constants, nested to any depth. A table written out this way
cannot own memory; a constant that the compiler builds by running code
can (see below). The program stores a table once, in memory that nothing
writes, and each use reads it in place, so using a large table costs
nothing. The compiler computes every element at compile time, so a table
holds at most 16,777,216 elements (E0488). Create a larger one at run
time, with `own [0; n]`. You can index, search and borrow a table like
any array. To change one, copy it first:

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

A row of a table can hold a list whose length varies from row to row.
When you write an array in a constant where a slice is expected, the
compiler stores the array once, beside the table, and the slice points
at it. A slice is expected in:

- a field of a view (a value that borrows, such as a `view struct`);
- a constant of type `&[T]`;
- an element of an array or a tuple.

Like a string literal's text, the slice borrows nothing, so you can pass
a row and its list anywhere and iterate over them. A list can hold
anything a constant can, including other lists, but not values that own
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

A constant can also be computed by the program's own code. If a
constant's value calls a function, loops or builds a value, the compiler
runs that code once the program has been checked, and the program stores
the result, as it stores a table. Such a constant must be marked
`@comptime`, and a constant whose value is known as written must not be.

Any function can run at compile time, including generic functions and
closures, and the code may build and drop a `Vec` or a `String` along the
way. C cannot run: the compiler rejects printing, reading the time, files
and threads, each with an error at the constant. A panic during
evaluation is a compile error that shows the calls that led to it. So is
evaluation that runs too long (E0443). A constant or an assert may run a
hundred million steps, with calls nested ten thousand deep, and use
512 MiB. A recursion that never ends is stopped at those limits, and the
error names the innermost calls and counts the rest.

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

A `@comptime` constant can hold what any constant can (numbers, `bool`,
`char`, `str` and tables of them), and also values that own memory. It
cannot hold a slice, which would point into memory the compiler used
while it evaluated the constant; a list is stored only where it is
written out. The compiler does not know the value of a `@comptime`
constant while it checks types, so such a constant cannot be an array's
length.

A `@comptime` constant that owns memory, such as a `Vec`, a `String`, a
`Map`, an `own` (a box, which owns one value on the heap) or a value made
of them, is stored as its code built it. It is stored once, in memory
that nothing writes or frees. A use of the constant is that place (the
memory it occupies), read through a `&`. You can read it, iterate over
it, search it and borrow it; `.clone()` makes a copy of your own to
change. So a file that is embedded and parsed at compile time is what the
program uses, with no second parse at run time. The compiler rejects
moving such a constant out (E0405) and writing to it (E0412).

A `@comptime` constant cannot hold anything that points where only the
compiler's evaluation knew, or that changes through a `&`. The compiler
rejects, with E0423 at the constant:

- a pointer;
- a function value;
- a `dyn`;
- an `Atomic`, and therefore a `Shared`, a lock or a channel.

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

A constant can belong to a type. A `val` written among a type's members,
either in its body beside its fields and methods or in an `extend` block,
is reached through the type as `Type::NAME`, like a static function, and
like the numeric limits such as `i64::MAX`. It is a constant like one at
the top level, with the same rules, and it needs `pub` to be used outside
its module. Its name is one of the type's members, so no method, static
function or variant of the type may share it:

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

Among the type's own members, you can write `Self::ZERO` for
`Money::ZERO`, and a constant's type and value can use `Self` as a
method's can ([page 3](03-functions.md#methods)):

```wip,run
struct Money {
    cents: i64

    val ZERO: Self = Self(cents: 0)
}

extend Money {
    fn isZero(): bool = self.cents == Self::ZERO.cents
}

fn main() = {
    assert(Money(cents: 0).isZero() && !Money(cents: 5).isZero())
}
```

An `extend` block that implements an interface cannot hold a constant:
it holds only what the interface declares, and an interface declares no
constants. A type with type parameters cannot have constants either, since `Pair::ORIGIN` would not say which `Pair` it
means (E0370):

```wip,error=E0370
struct Pair<T> {
    a: T
    b: T

    val ORIGIN: i64 = 0
}

fn main() = {}
```
