# 12. The tools

One command does everything: `wip`.

```sh
wip run main.wip                 # compile and run, with the program's exit code
wip build main.wip -o game       # write an executable
wip test main.wip                # compile the tests and run them
wip check main.wip               # report every error, and write nothing
wip check --target all main.wip  # the same, as every target compiles it
wip build game                   # a package: its directory, with what it depends on
wip fmt .                        # lay every .wip file out in one way
wip debug game                   # the debugger, showing Wip's values as they are
```

## Where it is

`wip` is a directory: `bin/wip`, and beside it the standard library,
`std/`, whose sources every program is compiled with, and `tools/`, the
tools written in Wip that it builds the first time they are asked for.
It finds them from where `bin/wip` is, its links followed: the nearest
directory above it that holds `std/`. `WIP_HOME` names another.

Each version is a tag of Wip's repository, its source and a seed for each
system, and `wip` is built from a checkout of it:
`scripts/bootstrap.sh --out DIR` builds it into `DIR` with a `clang` 15 or
newer and nothing of Wip's, and on Windows `scripts\bootstrap.ps1 -Out
DIR` does, with Visual Studio's. The seed is the compiler, which is
written in Wip, as LLVM's bitcode, and `clang` compiles that into a first
`wip`, which builds the compiler from its source. `scripts/build.sh
--release --with WIP --out DIR` builds it from its source with a `wip`
there is already. The `std/` and `tools/` beside either are links to the
checkout's own, so the checkout stays where it is.

## What is compiled

`run`, `build`, `test`, `check`, `doc` and `mir` read a *program*, not a
file. The entry file's directory is the root module, so every `.wip` file
beside it is compiled too, and each import pulls in the directory it names
([page 2](02-modules.md)). A module's `.c` files — and its `.m` files on an
Apple target — are compiled and linked with it ([page 11](11-c.md)).

A package — a directory with a `package.wip` — is built by naming it:
`wip build game` compiles `game` and every package it depends on, from
source, into one program named `game`, written in the package's root:
`game/game`, which is `./game` when the command is typed there. A file of
the package names it too: one beside its `package.wip`, or in the
directory its `@sourceDir` names ([page 2](02-modules.md)). A repository of
several packages is built one package at a time, from its root:

```sh
wip build game                   # writes game/game
wip test engine                  # each package's tests, in its own root
wip test game
```

What a program reads while it runs — levels, sounds, a help text, a
library's shaders — each package names with `@files` ([page
2](02-modules.md)), and every build puts beside the program: the
program's own package's at the same paths from it as from the package's
root, and each dependency's under a directory of its name, once, however
far down it is depended on. `wip build game` writes the program into the
package, where its own files are already, and links its dependencies'
beside it; `wip build game -o out/game` copies them all into `out/`,
again where one has changed; and `wip run` and `wip test`, which build
the program in a directory of their own, link them there, so that a file
edited while the program runs is the one it reads. Each package's code
finds its own with `package::besideProgram("levels")`, wherever the
program is run from, and a directory `-o` wrote is all a program handed to
someone needs.

The standard library is beside the compiler, so nothing is fetched. There
is no package manager and no build file: the directories are the build, and
a `package.wip` only names a package and says which others it uses.

## The commands

| Command | Does |
|---|---|
| `wip run file.wip [args]` | compiles to a temporary place and runs it, passing the arguments on and exiting with its code; builds it again and runs it once more where it ends asking to, with what it kept ([`std::rerun`](10-library-system.md#running-again-stdrerun)); `--target` runs it on iOS ([below](#ios)) |
| `wip build file.wip` | writes an executable, named after the file unless `-o` says otherwise |
| `wip build dir` | builds the package whose root is `dir`, named as the package names itself, into that root |
| `wip test file.wip [filter]` | compiles the program with its `.test.wip` files and runs the `@test` functions; given a package, only that package's |
| `wip check file.wip` | reports everything wrong, and writes nothing; given a package, every module of it, imported or not; `--target` checks as another target compiles the program; `--dump-diagnostics` writes them plainly, [for a tool](#diagnostics); `--dump-hir` writes what the checker made of the program, [for a tool](#the-checked-program), and with `--library` the standard library's items too |
| `wip fmt [paths]` | lays `.wip` files out in one way; `--check` writes nothing and fails if any would change; `-` formats standard input |
| `wip fix [programs]` | applies the fixes that change no meaning to programs and their tests ([below](#fixes)); `--check` writes nothing and fails if any would change |
| `wip doc [program]` | writes the program's documentation as pages, into `doc` unless `-o` says otherwise, with its packages' and the standard library's; `--std` the standard library's alone |
| `wip doc path::to::item` | prints one item's documentation: `std::collections::Map`, `str::lastIndexOf` |
| `wip debug program [args]` | starts lldb on a Mac, gdb elsewhere, or the one `--debugger` names, on a program `wip build` wrote, with the scripts that show Wip's values; `--scripts` prints where the scripts are |
| `wip lsp` | serves an editor: the Language Server Protocol on standard input and output |
| `wip cache` | says where the cache is, how large it is, and the size it is kept to ([below](#the-cache)) |
| `wip cache trim` | trims the cache now to its size, and says how much it removed |
| `wip cache clean` | removes everything `wip` keeps in its cache, and nothing else there |
| `wip package add URL` | adds a dependency on the package at a git repository's URL, its latest release or the one `--version` names, in the directory `--dir` names, as `@depends` in the current package's `package.wip`; then resolves |
| `wip package resolve` | chooses the version of each package the current package fetches, fetches it, and writes `package.lock` ([page 2](02-modules.md#a-package-from-a-repository)) |
| `wip package update [name]` | raises each version the current package's `package.wip` asks for, or one dependency's, to the latest release of its line; then resolves |
| `wip package list` | prints each package of the program, its version and where it is from, and what each package asks for |
| `wip bindgen header.h -o out.wip` | writes the `extern "C"` block for a C header, with clang ([page 11](11-c.md)) |
| `wip mir file.wip` | prints the mid-level IR [as a build compiles the program](#the-program-as-it-is-compiled); `--release` as a release build does; `--library` the standard library's own functions too |
| `wip parse file.wip` | prints the syntax tree of one file |
| `wip lex file.wip` | prints the tokens of one file |

`build`, `run`, `test`, `check`, `mir`, `doc` and `fix` fetch what the
program's `package.lock` names that the cache does not hold before they
read it, and `--offline` fetches nothing, a package missing from the cache
then an error. `add` and `update` change `package.wip` where they must
and nowhere else, and put it back where resolving fails.

`build`, `run`, `test`, `check` and `mir` take `--define NAME=VALUE`, as
many as are given, which sets a constant that says `@define` ([page
2](02-modules.md#constants-a-build-defines)); `--time` says them.

A program is built for the machine `wip` runs on, or from a Mac for iOS
([below](#ios)), and may be checked for any target the standard library is
written for: `wip check --target linux` reads the items under `@target(os =
"linux")` and the `.linux.wip` files ([page 2](02-modules.md)) on a Mac,
and checks them as Linux would. The names are `macos-arm64`,
`macos-x86_64`, `linux-arm64`, `linux-x86_64`, `ios-arm64` and
`ios-arm64-simulator`, and `windows-arm64` and `windows-x86_64`, whose
library is a Unix's but for `std::users`, signals and `fork`, a Unix's
alone, and `std::compress`, which needs a zlib Windows does not have;
`macos`, `linux` and `windows` alone are on this machine's processor, and
`ios` is the device; `all` is every one but the simulator, which answers as
the device does, and `--target` may be given more than once. A mistake
several targets find is said once, and one that not every target finds says
which did. What a check cannot see is what only the target's machine knows
— how its C lays a struct out, which symbols its libraries have.

### iOS

From a Mac with Xcode, `wip build`, `wip run` and `wip test` build for an
iPad or an iPhone, `--target ios-arm64`, and for the simulator on a Mac
with Apple silicon, `--target ios-arm64-simulator`:

```sh
wip run --target ios-arm64-simulator game        # in the simulator
wip run --target ios-arm64 game                  # on the iPad on the cable
wip build --target ios-arm64 --release game      # game/game.app
wip test --target ios-arm64-simulator game       # its tests, on iOS
```

- **What is built for iOS** is Xcode's SDK for it, with the triple and
  the least version the program runs on, which is iOS 17 unless the app
  says a later one; for the processor of the oldest device that version
  runs on, the A10, or the Mac's, for the simulator. The program, its C
  and its libraries are built for it; a library linked must have been
  built for iOS too.
- **A package that says `@app`** ([page 2](02-modules.md)) is an app: `wip
  build` writes `game/game.app`, or where `-o` says, a bundle holding the
  program, its `Info.plist`, its icons, and every package's `@files` beside
  the program, as on a Mac, where `package::besideProgram` finds them. A
  device runs only an app; the simulator runs a program that is not one as
  a command, which is what `wip test` builds. `--emit static` writes the
  package's library instead, as for any package, for a project of
  Xcode's to link into the app it makes: what it exports with
  `@export("C")` is what that project's `main` calls.
- **Signed:** for the simulator, as every program a Mac builds is. For a
  device, by the developer's identity, under a provisioning profile that
  names the app's `id`, which `wip` finds among those Xcode keeps and puts
  in the app; Xcode makes one, once, for a project of that identifier
  with its signing left to Xcode. `--sign NAME` chooses the identity
  where the keychain has more than one, and `--profile FILE` the profile.
- **Run:** `wip run` installs an app on a simulator, booting one where
  none is — an iPad's, where the app is for the iPad — or on the device
  that is connected, and launches it, its output shown until it ends;
  `--device NAME` chooses either. A program that is not an app runs in
  the simulator as a command, where it is typed, as on a Mac, and its
  exit code is the command's; so do the tests, in their package's root.

`--color auto|always|never` and `--threads N` work everywhere; compiling
uses one thread per core by default. `wip --version` names the compiler
and, where it was built from a git checkout, the commit and its day:
`wip 0.1.0 (a1b2c3d4e5f6 2026-10-05)`.

`wip build`, `wip run` and `wip test` make a **debug build** unless
`--release` asks for a **release build**. A debug build is not optimised,
compiles a module's C `-O0 -g`, and checks moves; a release build is
optimised, compiles the C `-O2 -g`, and does not check moves. The program
does the same either way: arithmetic that overflows, an index out of bounds
and an `assert` that fails panic in both. It asks which it is by the
prelude's `DEBUG_BUILD` and `RELEASE_BUILD`, which the compiler sets and a
`--define` cannot.

Every build's code is **LLVM's**, which a `clang` of version 15 or newer
compiles — the one `WIP_CLANG` names, or `clang`. On Windows, where Visual
Studio does not put its `clang` on the path, it is the one Visual Studio's
installer says it has, where none is on the path: its Build Tools, with
the C++ tools and Clang. A module's C and C++ are compiled there by the
same `clang`, where `CC` names no other, and the program is linked by
Microsoft's linker through it, `main.exe` with its debug information in
`main.pdb` beside it. Where there is no `clang`, the build says so before
it reads the program:

```
error: wip builds with a clang 15 or newer: `clang` is not a clang 15 or newer, or is not there; WIP_CLANG names one
```

Every build is compiled in parts of about a megabyte of LLVM's IR, each
compiled at once with the others and kept in the cache, so that a program
built again after an edit compiles only the parts the edit changed. A
debug build is compiled at `-O0`: a program of ten thousand lines builds
in half a second, and again after an edit in less. A release build is
compiled at `-O2`, and each of its parts holds a copy of each small
function of the others that it calls, which LLVM inlines as if the
program were one module and never compiles twice, and the linker drops
what no call reaches once that is inlined: it runs some two times faster,
and takes some seconds to build. The program does the same either
way, and a panic lists the same calls.

Every build is for a **processor**, which `--cpu` names. By default it is
the baseline of the target's kind — x86-64-v2, which every x86-64 processor
since 2008's Nehalem and 2011's Bulldozer has; the M1 on a Mac with Apple
silicon, and for the simulator; the A10 for an iPad; and Armv8.0 elsewhere,
which is a Raspberry Pi 4 — so that a program built on one machine runs on
another. `--cpu native` builds for this machine alone, with every feature
it has, and a level may be named, as `x86-64-v3` or `armv8.1`. The program
does the same on each, only faster where the processor has an instruction
for what it would otherwise do in several, or call C for; its C is compiled
for the same processor.

Both builds write **debug information**: the line each piece of code was
written at, and each function's name and place, so that lldb and gdb stop
at `main.wip:12`, step by line, and name the function and line of every
frame, and a profiler gives time to lines. A debug build describes its
variables and parameters too, with their types: each is kept in memory
while it is in scope, where the debugger shows it and may change it. A
release build describes every one of them as well, where the optimised code
keeps them: a variable whose value is in a register for part of its scope
is shown there, one LLVM computed away is `<optimized out>`, and so is one
it kept only in part — a `String` whose length it kept and whose bytes'
address it did not. A value held in several pieces, as a `Vec` or a `Map`
is, may be shown as it was rather than as it is: where the optimised code
keeps a piece in a register and never stores it back, LLVM may still say
the piece is in memory, and the debugger reads what was stored there last.
Optimised C and C++ carry the same caveat; a debug build has none.

`wip debug program` starts the debugger with **formatters**, small scripts
the compiler carries, that show a value as Wip means it rather than as it
is laid out:

```
(lldb) frame variable
(Vec<i64>) numbers = len 2 {
  [0] = 4
  [1] = 5
}
(String) name = "hello"
(Map<str, i64>) ages = len 1 {
  ["ann"] = 31
}
(Shape) shape = .Circle(radius: 2)
(Option<i64>) none = .None
(char32_t) letter = 'x'
```

A `str` and a `String` are their text, a slice, a `Vec`, a `Set`, a `Map`
and a `Deque` their elements, and an enum the variant it holds. An editor's
debugger loads the same scripts: `wip debug --scripts` prints where they
are, for lldb's `command script import` or gdb's `source`. On a Mac it is
gathered into `program.dSYM`, beside the program, where lldb looks for it.
On Linux a debug build keeps it in the program, and a release build moves
it into `program.debug`, beside the program, which the program names and
gdb reads; it takes `objcopy`, which comes with the C toolchain. A
program `wip run` or `wip test` builds is run once and thrown away, so its
debug information is not gathered: a panic reads where it was from the
program itself, and a sanitizer's report, which reads its lines from the
debug information, is the exception, gathered as `wip build` gathers it.

`--no-debug-info` writes none, as `cc -g0` does: the program does what it
does, and is smaller, but a panic says where it was without the calls
that led there, and a debugger sees only the names of functions.

`wip build` takes more:

| Option | For |
|---|---|
| `-o name` | where to write it, making its directory if there is none |
| `-I dir`, `-L dir` | where C headers and libraries are on this machine |
| `--emit program\|static\|dynamic\|llvm-ir\|llvm-bc\|llvm-ir,llvm-bc\|objects` | an executable, a library C links against, the program's LLVM IR, as text or as bitcode or both, or its objects, for a linker on another machine |
| `--header board.h` | write the C declarations of what the library exports |
| `--cpu baseline\|native\|level` | the processor it is for, as above |
| `--no-debug-info` | write no debug information, as above |
| `--sanitize address\|thread` | build with a sanitizer, below |
| `--time` | print how long each phase took |

`--cpu` and `--sanitize` go with `wip run` and `wip test` too, as
`--release` does.

`--sanitize address` builds the program, the C it carries and its link with
`clang`'s AddressSanitizer, in a debug build or a release one. The program
then stops, with the sanitizer's report of where and what, where it reads
or writes memory that is not alive: freed heap memory, memory past the end
of an allocation, and a variable after the block it was declared in has
ended, which a pointer from C, or kept by C, can still reach. Wip's own
checks see none of these where a raw pointer or C is involved, so the
sanitizer is for a program that leans on C, and for the compiler's own
checks of what Wip promises. A sanitized build is slower and larger, and is
cached apart from the other. `ASAN_OPTIONS` in the environment tunes it, as
`clang`'s documentation says. Windows on arm64 has no runtime for it, and
the flag is refused there.

`--sanitize thread` builds it with ThreadSanitizer instead, which reports
two threads that reach one place, one of them writing, with nothing that
orders the two: no `Atomic`, no `Mutex`, no channel, no thread started or
joined between them. Wip's own checks keep what one thread changes from
another, but not what a raw pointer or C shares, and not what a type built
on atomics gets wrong. It keeps no more than 65,536 calls of a thread, and
a program that recurses deeper stops with it; `TSAN_OPTIONS` tunes it.
Windows has no runtime for it, and the flag is refused there.

What a build is sanitized with, the prelude's `SANITIZER` says: `address`,
`thread`, or empty where it is none, as the compiler sets it from
`--sanitize`, for a test that needs what a sanitizer does not give, as
more of the stack.

`--emit static` writes an archive C links against, `libboard.a`, or on
Windows `board.lib`, made with `llvm-lib`, which comes with Visual Studio's
`clang`; `--emit dynamic` a shared library, `libboard.so`, on a Mac
`libboard.dylib`, or on Windows `board.dll`, which exports each function
the library exports to C, and nothing else. The header `--header` writes
begins with what the library is to be linked with, where it is anything.

`--emit llvm-ir` writes what the compiler hands LLVM, as text, and stops
there: nothing is compiled, so it works on a machine without a `clang`.
The IR is written for the `clang` a build would use, which marks where a
local's life starts and ends with its size from 15 to 21, and without it
from 22; with none, or with `WIP_LLVM_LIFETIMES=sized`, it is written as
every `clang` from 15 reads it. A build is
cut into parts that are compiled at once, and writes each, `main.ll` and
beside it `main.1.ll`, `main.2.ll` and on; a small program is one part.
`--emit llvm-bc` writes the same modules as LLVM's bitcode, which is what
`clang` is given to compile: `main.bc`, and `main.1.bc` and on.
`--emit llvm-ir,llvm-bc` writes both from one build, each named by the
output with its own extension: `-o main` writes `main.ll` and `main.bc`,
and the parts beside them.

`--emit objects` writes the program's objects into a directory, `-o main`
or `main.objects`, each part an object of its own, and `link.txt` beside
them: what the link takes, one a line, `object NAME` for each object in
the order it is linked, and `library NAME` for each library the program
links. The directory may hold objects of an earlier build, which the list
leaves out. It is how a program for Windows is built from another
system: `wip build --target windows-arm64 --emit objects main.wip` writes
its COFF objects and the manifest that makes the program's text UTF-8,
which Visual Studio's tools link on Windows. The manifest is a compiled
resource, `program.res`, which the list names as an object, since the
linker takes it as one; the list says `runtime compiler-rt` for Clang's
runtime, which the code calls for arithmetic the processor has no
instruction for, as a 128-bit division, and which Microsoft's linker is
not given by itself; and `option` for each option the linker is given.
`wip test --emit objects -o dir` writes the objects of the runner of a
program's tests the same way, to be linked and run there. A program that
carries C of its own is not built so yet.

## Formatting

`wip fmt` prints each file again from its syntax tree, in one layout, to a
width, as Prettier does. What fits on a line is written on one; what does
not is broken where Wip allows — after `(`, `[`, `{`, a comma, an operator,
`=` and `=>` — with a list one element to a line and a trailing comma.
Declarations — a struct's fields, an enum's variants, a match's arms — are
one to a line with no comma, which a line break makes unneeded. A call's
last argument hugs its parentheses where the others are short and it is a
literal of several lines — a struct, an array, a lambda, a text block — so
`io::println("""` opens a block of lines and `""")` closes it. Comments are
kept where they were, one blank line between things is kept where the file
had one, and literals are written as they were.

```wip,ignore
// before
enum Shape { Circle(r:f64), Rect(w:f64,h:f64), }
fn area( s:&Shape ):f64=match s{
  .Circle(r)=>3.14*r*r
    .Rect(w,h) => w*h
}

// after
enum Shape {
	Circle(r: f64)
	Rect(w: f64, h: f64)
}
fn area(s: &Shape): f64 = match s {
	.Circle(r) => 3.14 * r * r
	.Rect(w, h) => w * h
}
```

The width is 100 and indentation is a tab, counted as four columns. A
line's width is the columns a terminal draws it in: a wide character,
`中`, takes two, and a mark drawn over the letter before it none. A
package says otherwise in its `package.wip`, and the command line says
otherwise again:

```wip,ignore
@format(width = 120, indent = "spaces", size = 4)
package game
```

```sh
wip fmt --width 120 --spaces 2 main.wip
```

A file whose leading comments include the line `// wip fmt: off` is left as
written: what a tool generated and a program keeps as generated, or a table
laid out by hand. Only the `//` lines before anything else count, so the
same words further down are a comment like any other. `wip fmt` does not
parse such a file, `--check` does not list it, and formatting a directory
says how many it left; an editor that formats on save is given no edits.

```wip,run
// The opcodes and their widths, aligned by hand.
// wip fmt: off

val OPS = [("add",  1), ("jump", 3)]

fn main() = assert(OPS[1].1 == 3)
```

A file that does not parse is left as it is, with its errors shown. Before
anything is written the result is parsed again, and it must be the same
program with the same comments; where it is not, the file is left as it
was and the formatter reports its own bug.

An editor formats what it has not saved: `wip fmt -` reads standard input
and writes the result to standard output, laid out as the package of the
file `--stdin-path` names says. When the input does not parse it writes
nothing and exits 1, so the editor keeps what it had.

```sh
wip fmt - --stdin-path src/main.wip < buffer.wip
```

## Documentation

`wip doc` writes a program's documentation as pages, from what its source
says of itself: every `pub` item's declaration as it is written, and the
`///` lines above it. A page is a module's, or a type's with its methods —
those of every `extend` block for it — and the interfaces it implements; a
module's files are its sections, each with the `//` paragraph the file
begins with. A type's name in a declaration links to its page. The pages
are plain HTML, read from the disk, with an index of every module and every
item by name.

A comment is prose: a blank `///` line parts paragraphs, `` `code` `` is
code, and a line indented four spaces more is an example. Nothing else is
markup.

```wip,ignore
/// A point on the plane.
pub struct Point {
    /// Across.
    pub x: f64
}

extend Point {
    /// How far it is from the origin:
    ///
    ///     val far = point.length() > 10.0
    pub fn length(): f64 = …
}
```

Given a path of names instead of a program, `wip doc` prints that item —
`wip doc std::collections::Map`, `wip doc str::lastIndexOf` — looking in the
program in the current directory, and in the standard library where there
is none. Nothing is type-checked, so a program with errors still has its
documentation.

## Editors

`wip lsp` is a language server, which the Zed extension and the Neovim
plugin in `editors/` start. It shows what `wip check` would as you type, in
the files you have not saved too; offers a diagnostic's fix where it has
one; formats as `wip fmt` does; gives each file an outline of its
declarations; shows what a name is, with the `///` comment above its
declaration; goes to where it was declared, in the standard library's
sources too; and completes what you are typing: a value's fields and
methods after `.`, a module's items after `::`, what the type expected has
after a leading `.` (an enum's variants, and, in a value, the type's
functions that answer it), and the names in scope. It finds every reference
to a name, across the packages that use it, renames one everywhere it is
written, and shows a call's signature as its arguments are typed.

A program may ask the editor to show a place in it: `editor::show(at)`
([`std::editor`](10-library-system.md#the-editor-stdeditor)) writes a
request where every `wip lsp` looks, and the server that has checked the
file's program asks its editor to open the file there and take the focus,
where the editor shows what a server asks it to.

A file is checked as part of its program: the package whose `package.wip`
is nearest above it; or else the program of the highest directory above it
whose modules import the file's, which is its own directory when none does.
Every edit checks that program again, whole. A file no program reaches,
such as one of the standard library's, is only parsed.

## Tests

A test file is `name.test.wip`, beside the code it tests, in the same
module. Only `wip test` compiles those files, so tests see what their
module keeps to itself and a built program carries none of them:

```wip,ignore
// board/board.test.wip
@test
fn theBoardStartsEmpty() = {
    val board = Board::new(9)
    assert(board.isEmpty())
    assert(board.count() == 0, "a new board holds nothing")
}
```

A test file's names are its own. What it declares — a helper, a
constant, a type — is seen in that file alone, so two test files of one
module may each have a `WIDTH` and a `pixel`, and the module's own code
never sees a test's names: it is checked under `wip test`, and in an
editor, as `wip build` checks it. A test file sees everything its module
declares, and may not declare any of it again; it is refused there, at the
test. An item a test file marks `pub` is seen by every test file of its
module, and by nothing else:

```wip,ignore
// board/fixtures.test.wip
/// A board of nine with a ball in its corner, for the tests to start from.
pub fn cornered(): Board = {
    var board = Board::new(9)
    board.place(0, 0)
    return board
}

// board/moves.test.wip
val SIDE = 9

@test
fn aBallMovesAlongAnEmptyRow() = {
    var board = cornered()
    assert(board.move((0, 0), (SIDE - 1, 0)))
}
```

A method comes with its type wherever the type is used, so a test file
extends only a type a test file declares (E0338): a method it gave one of
its module's types would be found by the module's own code under `wip test`
alone. Tests are named by their module, so two tests of one module may not
share a name, whichever files they are in.

A test takes nothing and answers nothing. `wip test main.wip` builds one
program, runs each test in the order it is declared, and prints a line per
test. Given a package, `wip test` and `wip check` load every module of it,
whether anything imports it yet or not — each directory below the root
holding `.wip` files, but not a hidden one, `target`, or another package
— so a module is tested, and its errors reported, before the program uses
it; `wip build` compiles what the program imports:

```
running 3 tests
test theBoardStartsEmpty ... ok
test board::aBallCanBePlaced ... ok
test board::aFullBoardEndsTheGame ... ok

3 tests passed
```

A test outside the root module is named by its module. `wip test main.wip
board` runs only the tests whose name holds `board`. A package's tests run
in the package's root, where its `package.wip` is, so a path a test
names — a fixture beside it — is the package's wherever the command is
typed, and is beside the source directory where the package names one; a program without a
`package.wip` runs them where the command is typed.

Each test runs in a process of its own: the test program, run again with
the test's name in `WIP_TEST`, which runs that one test alone and prints
nothing of its own. A test that fails panics, and the panic ends its
process, not the run: the run says `FAILED`, shows what the test printed
and its panic, and goes on to the next test. What a test that passes
prints is not shown. After the last test the run names those that failed,
and the exit code is 101 where any did:

```
running 4 tests
test theBoardStartsEmpty ... ok
test board::aBallCanBePlaced ... FAILED
placing at (9, 0)
panicked: assertion failed: board.place((9, 0), .Red)
  at game/board.test.wip:12:5
test board::aFullBoardEndsTheGame ... ok
test board::theBoardIsNine ... ok

3 tests passed, 1 failed:
  board::aBallCanBePlaced
```

So each test starts clean, seeing nothing the tests before it did, and a
test written ahead of what it tests costs the others nothing. Set by hand
on the built program, `WIP_TEST=name` runs one test alone, and shows what
it prints.

A test may expect a panic. `@test(panics)` is one that must panic, and
`@test(panics = "out of bounds")` one whose panic's message must hold that
text, which a message built with numbers in it, `index 3 is out of bounds
for length 3`, still does:

```wip
fn main() = {}

@test(panics = "out of bounds")
fn aVectorIsNotReadPastItsEnd() = {
    val numbers = Vec::of([1, 2, 3])
    numbers[3]
}

@test(panics)
fn nothingIsNotUnwrapped() = {
    val nothing: Option<i64> = .None
    nothing.unwrap()
}
```

Such a test passes where its process panicked as the test said. It fails
where the test returned, ended another way, or panicked with another
message; the failure shows what the test printed and its panic, then why
it failed and where the test is, as any failure does.

Tests check more than a program does. The program they are built into
checks its moves: a value whose type has a `destroy` of its own is left
poisoned where it was moved from, and dropping it after the move panics
with `a value was dropped after it was moved away` — a bug in the
compiler that would otherwise run a `destroy` on nothing.
`WIP_CHECK_MOVES=1` checks moves in any build, and `WIP_CHECK_MOVES=0`
turns it off in a test's. `WIP_CHECK_LEAKS=1` in the environment of any
program makes it report, as it ends, what it allocated and never freed,
and end with 70; under `wip test`, each test's process reports what that
test left, which fails it under its name. Only then, or while a test traces
its allocations, does a program count them, which threads would otherwise
wait on one another to do.

## Exit codes

| Code | Means |
|---|---|
| 0 | it worked |
| 1 | the program was refused, or `main` answered an error |
| 2 | the entry could not be read |
| 75 | a program `wip run` started asks to be built again and run once more (`std::rerun`); `wip run` does, and ends with the code it ends with at last |
| 101 | it panicked, or a test failed |

## The cache

C compiled with a program, a module's own files and the shims the compiler
writes, is cached by the C compiler, the flags, the file and the headers it
reads, each object under the headers it was made from: a second build
compiles none of it again, and a header changed and changed back finds the
object it made before. What `clang` makes of a program is kept by what
`clang` reads: the `clang`, the flags and the IR, a debug build's part by
part, and not the `wip` that wrote the IR. A program built again unchanged
compiles none of it, one built after an edit only what the edit changed,
and one built by a new `wip` only what that `wip` writes differently. The
tables a panic reads its calls from are written by `wip`'s own code, so
they are kept by what the `wip` executable holds, and by the names a panic
gives the files. `--cpu native` is kept by the processor it names on the
machine that builds, so a cache that two machines share never gives one
the other's instructions. The cache is `$WIP_CACHE_DIR`, or the platform's
cache directory when that is not set: `~/Library/Caches/wip` on a Mac,
`%LOCALAPPDATA%\wip` on Windows, and `$XDG_CACHE_HOME/wip` or
`~/.cache/wip` elsewhere.

The cache is kept to a size. A build that wrote to it trims it, at most
once an hour, once the program is written and before it is run: it
removes what no build used for a week, then, while the cache is larger
than its limit, what was used longest ago, leaving what was used in the
last hour, which a build is likely to use again. The limit is
10 GB, or what `WIP_CACHE_SIZE` says: bytes, or a number with `K`, `M` or
`G`, which are powers of 1024, or `none`, which keeps whatever was used in
the week. A value it cannot read is an error that names it, which a build
says before it builds. A program not built for a week compiles again, and
a build that finds a file of the cache gone makes it again. What a build
hands the C compiler, the linker or a tool's run by its path is first
made its own, another name of the file in a directory of the build's, or
a copy; so a trim at the same time, or `wip cache trim`, costs a running
build time and never its result.

The packages a program fetches from repositories are kept there too: a
clone of each repository, and the files of each commit a build reads,
which a build never writes. A trim removes what no build used for a week,
as it removes objects, and the next build fetches it again, the lock's
commit and hash giving the same files.

`wip cache` says where the cache is, how large it is and its limit. `wip
cache trim` trims it now, down to its limit, and says how much it removed.
`wip cache clean` empties it of what `wip` keeps there, and says how much
that was; a build afterwards compiles everything again. Each touches only
the directories `wip` writes, so a `$WIP_CACHE_DIR` that names a directory
holding more keeps the rest.

## Diagnostics

Everything reported has a code, a place, and usually a fix. `wip check` is
the fastest way to see them all; the compiler stops nothing early, so one
run reports everything it can. A diagnostic reads like this:

```
[E0303] Error: cannot apply `==` to `Result<i64, Wrong>`
    │ Help 1: `Result<i64, Wrong>` implements `Eq` where `Wrong` does, and `Wrong` does not
    │ Help 2: write `@derive(Eq)` on `Wrong`, and the compiler writes it field by field
    │ Note: an implementation may hold only for some type arguments
```

The note says why the rule is there, which is the fastest way from an
error to the reasoning.

For a tool, `wip check --dump-diagnostics` writes them plainly on standard
output, one fact a line: first each file they are in, in the order the
program's files lie, then what each is, then each label by its place —
`file:line:column-line:column`, the end just past what it covers — its
notes and help, and its fix with each edit. A text that would break the
line is written with escapes, `\n` and `\\`.

```
file main.wip
error E0201 `twice` is defined more than once
  primary main.wip:3:4-3:9 defined again here
  secondary main.wip:1:4-1:9 first defined here
error E0010 digits are separated by one `_`
  primary main.wip:6:13-6:15 more than one `_`
  fix keep one `_`
  edit main.wip:6:13-6:15 _
```

### What is never used

A declaration nothing uses is a warning, each with its fix: a `var` that
nothing writes, which is a `val` (E0470); a local nothing reads (E0471),
removed where what it is given only reads; a name a pattern binds (E0472)
and a parameter (E0473) that nothing reads, written `_` — `y: _` where a
struct is taken apart by its fields' names; an imported name nothing in
its file names (E0474); and a function of a module's own that nothing
calls (E0475), which is a decision to remove, and has no fix:

```wip
import std::collections::{Map, Set} // `Map` is never named

fn area(width: i64, height: i64, scale: i64): i64 = width * height // `scale` is `_`

fn main() = {
    var total = area(2, 3, 1) // never written: a `val`
    var seen: Set<i64> = Set()
    for (i, n) in [4, 5].copies().enumerate() { // `i` is `_`
        seen.add(n + total)
    }
    assert(seen.len() == 2)
}
```

What a use is reaches past this target and this build: a name only code
for another target writes, `@target(os = "linux")` or a `.linux.wip` file,
is used, and so is a function only a test calls, though `wip check` reads
no test. A local or a binding that owns memory or has a `destroy` is not
warned of, since being bound is what keeps it to the end of its block — a
`_` in its place would drop it at once. Neither is a name that is a
function's interface to its callers: a `pub` function's parameters, an
interface method's in each implementation, an implicit, one a call gives
by name, and C's. A program with errors is told none of these, and an
editor shows them faded rather than underlined, so that a name declared a
moment before its use is typed is not marked as wrong.

### Fixes

Some warnings say that code is longer than what it means — a `move` the
compiler would make (E0451), a copy where a move would do (E0448), a
`clone()` of plain data (E0464), a `@derive` of what the type implements
without being told, as `Eq` on an enum of names or `Clone` on plain data
(E0467), a character literal made a byte, `'[' as u8` for `b'['` (E0468),
a `.Some(value)` or an `.Ok(value)` where the type expected says it, written
short or in full, `Option::Some(value)`, and a
`return .Ok()` where the result is a `Result<void, E>` (E0469), a
`String::of(text)` or a `Vec::of([…])` where the type expected says it
(E0483 and E0484), and a literal's `toString()` there (E0491), a cast to
the type a value already has (E0490), a list walked by
`forwards().enumerate()`, which its `indexed()` is (E0482), a named argument `x: x`, which `x:` says
(E0485, [page 3](03-functions.md#arguments)), an `own` before a lambda
that captures nothing, where an owned closure is expected (E0489,
[page 3](03-functions.md#functions-as-values)), what is never used but a
function (E0470 to E0474), and a lambda that only calls a function with
its parameters, which the function's name says (E0478,
[page 3](03-functions.md#functions-as-values)); and loops that say in
several lines what a value says in one: a `Vec` declared empty and filled
by the loop after it, of a few statements, which the list that yields is
(E0479), a list that yields built only to be walked by `sum`, `max` or
`min`, which the generator walks without allocating (E0480), and a loop
over a slice, an array or a `Vec` that only tests and returns, which
`any`, `all` or `find` is (E0481) — and their fixes change
nothing a program does. `wip fix` applies those, and takes the line a
removed declaration was on with it. Each program it is given, a file or a
package's directory as `wip check` takes it, or the current directory's,
is checked with its tests; where it has no errors, each such fix is made
in the files under the directory the command is typed in, and the program
is checked again, since a copy taken away can make another value's use its
last, until none is left. What it changed is laid out as `wip fmt` lays
it out, and each file is listed with the codes it was fixed for:

```
main.wip: E0448 ×2, E0464
```

A fix that says a loop as a list or a search is not offered where it would
take a comment out of the loop's words; one between the vector and its
loop goes into the list.

Two errors' fixes are made too, each of which makes the program what its
code meant before the language changed how it is written, which moving
code written then takes: an `&` before a call's answer (E0493), which is
passed as it is, and an `&` before an argument a reference parameter
takes (E0494), whose type says what is lent, or a `var` after an `&`,
which is not written; the fix takes each away, a `var` first, so that an
`&` that makes a C pointer stays. A program with other errors is left as
it is, and so is one whose other errors a `var` after an `&` hid, which
stops the rest of its function being checked until it goes; the fixes of errors, and of the
warnings whose fix changes what a program does, are offered in an editor
and made by hand. `--check` writes nothing, and fails where something would
change. `--target`, as `wip check` takes it, fixes what each target it
names finds, so that code for another system is fixed with the rest: `wip
fix --target all`.

### The checked program

`wip check --dump-hir` writes what the checker made of the program on
standard output, one fact a line, and what is wrong on standard error as
`wip check` writes it. Each of the program's items comes with its
signature, and each body with every expression: its kind, its type, and
where it is, the item at `@file:line:column..line:column` and what is in
it at `@line:column..line:column`. A name is written as what it became —
a call as the function it calls, a local by its name and its number in
the body, a field by its index and name — and a type with every type
argument it has. Of the standard library, only the instances of its
generic functions the program made are written, by name, unless
`--library` asks for every item of it too. It is how two checkers are
compared, and how to see what a line became.

```
fn norm(p: &Point): i64  @main.wip:5:1..5:24
  param p#0: &Point  @5:9..5:10
  value
    if: i64  @5:27..5:56
      binary <: bool  @5:30..5:37
        field 0 x: i64  @5:30..5:33
          deref: Point  @5:30..5:31
            local p#0: &Point  @5:30..5:31
        int 0: i64  @5:36..5:37
```

### The program as it is compiled

`wip mir` writes the program's mid-level IR, the code every build compiles
and the compiler runs where a constant is worked out: one statement a line,
each function's locals, then its blocks. It writes the program's own
constants first, each with its value once its code has run, as `--dump-hir`
writes a value; then every function of the program's own modules, called or
not, and every instance it made of a generic function, each as the build
compiles it, with each `@inline` call spliced in; then the function that
drops each type those drop, each once. The standard library's own functions
are the same in every program and are left out, unless `--library` asks for
them too. A debug build drops a struct by a call to the function that drops
its type; with `--release`, what a release build compiles: each field
dropped where it is, and a small struct's fields kept apart. A program with
errors writes them, and no IR.
