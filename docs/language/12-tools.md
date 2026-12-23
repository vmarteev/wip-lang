# 12. The tools

A single command, `wip`, runs every tool: the compiler, the test runner,
the formatter, the debugger and the rest.

```sh
wip run main.wip                 # compile and run, with the program's exit code
wip build main.wip -o game       # write an executable
wip test main.wip                # compile the tests and run them
wip check main.wip               # report every error, and write nothing
wip check --target all main.wip  # the same, as every target compiles it
wip check --tests main.wip       # the same, with the program's tests
wip build game                   # a package: its directory, with what it depends on
wip fmt .                        # lay every .wip file out in one way
wip debug game                   # the debugger, showing Wip's values as they are
```

## Where it is

An installation of `wip` is a directory. It holds `bin/wip`, and beside
it:

- `std/`, the standard library's sources, which every program is
  compiled with;
- `tools/`, tools written in Wip, which `wip` builds the first time you
  use them.

`wip` finds these directories from the location of `bin/wip`, following
symbolic links: it uses the nearest directory above it that holds `std/`.
To use another directory, set `WIP_HOME`.

Each version of Wip is a tag of its repository, holding the source and a
seed for each system. You build `wip` from a checkout of that tag:

- `scripts/bootstrap.sh --out DIR` builds it into `DIR`, using a `clang`
  15 or newer and nothing else from Wip.
- On Windows, `scripts\bootstrap.ps1 -Out DIR` does the same, using
  Visual Studio's `clang`.

The seed is the compiler, which is written in Wip, as LLVM bitcode.
`clang` compiles the seed into a first `wip`, which then builds the
compiler from its source. If you already have a `wip`,
`scripts/build.sh --release --with WIP --out DIR` builds the compiler from
its source with it. In either case, the `std/` and `tools/` beside the
result are links to the checkout's own, so the checkout must stay where
it is.

## What is compiled

`run`, `build`, `test`, `check`, `doc` and `mir` read a *program*, not a
single file. The entry file's directory is the root module, so the
compiler also compiles every `.wip` file beside it, and each import pulls
in the directory it names ([page 2](02-modules.md)). A module's `.c`
files, and its `.m` files on an Apple target, are compiled and linked with
it ([page 11](11-c.md)).

A package is a directory with a `package.wip` file. You build one by
naming its directory. `wip build game` compiles `game` and every package
it depends on, from source, into one program named `game`. It writes the
program into the package's root, as `game/game`, which is `./game` if you
run the command from there. You can also name a package by one of its
files: a file beside its `package.wip`, or in the directory its
`@sourceDir` names ([page 2](02-modules.md)). In a repository of several
packages, you build one package at a time, from the repository's root:

```sh
wip build game                   # writes game/game
wip test engine                  # each package's tests, in its own root
wip test game
```

Each package names the files its program reads at run time, such as
levels, sounds, a help text or a library's shaders, with `@files`
([page 2](02-modules.md)). Every build places these files beside the
program:

- The program's own package's files go at the same paths relative to the
  program as they have relative to the package's root.
- Each dependency's files go under a directory named after the
  dependency, once, however deep in the dependency graph it is.

Where the files end up depends on the command:

- `wip build game` writes the program into the package, where the
  package's own files already are, and links its dependencies' files
  beside it.
- `wip build game -o out/game` copies all the files into `out/`, and
  copies them again when one has changed.
- `wip run` and `wip test` build the program in a directory of their own,
  and link the files there. So if you edit a file while the program runs,
  the program reads your edited version.

Each package's code finds its own files with
`package::besideProgram("levels")`, wherever the program is run from. The
directory that `-o` wrote holds everything you need to give the program
to someone else.

The standard library sits beside the compiler, so it is never fetched.
There is no build file: the directories are the build. A `package.wip`
names a package, gives its version, and states which other packages it
uses, either by path or from a git repository. `wip package` chooses the
versions of those from repositories and records them in `package.lock`,
and a build fetches what the lock names
([page 2](02-modules.md#a-package-from-a-repository)).

## The commands

| Command | Does |
|---|---|
| `wip run file.wip [args]` | compiles the program to a temporary location and runs it, passing on the arguments and exiting with its exit code; if the program asks when it ends, builds it again and runs it once more, with the data it kept ([`std::rerun`](10-library-system.md#running-again-stdrerun)); `--target` runs it on iOS ([below](#ios)) |
| `wip build file.wip` | writes an executable, named after the file unless `-o` names it otherwise |
| `wip build dir` | builds the package whose root is `dir`, under the name the package declares, into that root |
| `wip test file.wip [filter]` | compiles the program with its `.test.wip` files and runs the `@test` functions; given a package, runs only that package's tests |
| `wip check file.wip` | reports everything wrong, and writes nothing; given a package, checks every module of it, imported or not; `--target` checks the program as another target compiles it; `--tests` checks its tests too; `--dump-diagnostics` writes the diagnostics in a plain format, [for a tool](#diagnostics); `--dump-hir` writes what the checker made of the program, [for a tool](#the-checked-program), including the standard library's items with `--library` |
| `wip fmt [paths]` | lays out `.wip` files in one standard way; `--check` writes nothing and fails if any file would change; `-` formats standard input |
| `wip fix [programs]` | applies the fixes that change no meaning to programs and their tests ([below](#fixes)); `--check` writes nothing and fails if anything would change |
| `wip doc [program]` | writes the program's documentation as pages, along with its packages' and the standard library's, into `doc` unless `-o` names another directory; `--std` writes the standard library's alone |
| `wip doc path::to::item` | prints one item's documentation, such as `std::collections::Map` or `str::lastIndexOf` |
| `wip debug program [args]` | starts lldb on a Mac, gdb elsewhere, or the debugger `--debugger` names, on a program `wip build` wrote, with the scripts that show Wip's values; `--scripts` prints where the scripts are |
| `wip lsp` | serves an editor, speaking the Language Server Protocol on standard input and output |
| `wip cache` | prints where the cache is, how large it is, and the size limit it is kept to ([below](#the-cache)) |
| `wip cache trim` | trims the cache to its size limit now, and prints how much it removed |
| `wip cache clean` | removes everything `wip` keeps in its cache, and nothing else there |
| `wip package add URL` | adds a dependency on the package at a git repository's URL, at its latest release or the one `--version` names, in the directory `--dir` names, as `@depends` in the current package's `package.wip`; then resolves |
| `wip package resolve` | chooses the version of each package the current package fetches, fetches it, and writes `package.lock` ([page 2](02-modules.md#a-package-from-a-repository)) |
| `wip package update [name]` | raises each version the current package's `package.wip` requests, or one dependency's, to the latest release of its line; then resolves |
| `wip package list` | prints each package of the program, its version and where it comes from, and what each package requests |
| `wip bindgen header.h -o out.wip` | writes the `extern "C"` block for a C header, using clang ([page 11](11-c.md)) |
| `wip mir file.wip` | prints the mid-level IR [as a build compiles the program](#the-program-as-it-is-compiled); with `--release`, as a release build compiles it; with `--library`, includes the standard library's own functions |
| `wip parse file.wip` | prints the syntax tree of one file |
| `wip lex file.wip` | prints the tokens of one file |

Before they read the program, `build`, `run`, `test`, `check`, `mir`,
`doc` and `fix` fetch any package that the program's `package.lock`
names and the cache does not hold. With `--offline` they fetch nothing,
and a package missing from the cache is an error. `add` and `update`
change `package.wip` only where they must, and restore it if resolving
fails.

`build`, `run`, `test`, `check` and `mir` take `--define NAME=VALUE`, as
many times as you need. Each sets a constant declared with `@define`
([page 2](02-modules.md#constants-a-build-defines)). `--time` prints them.

`wip` builds a program for the machine it runs on, or for iOS from a Mac
([below](#ios)). It can check a program for any target the standard
library supports. For example, on a Mac, `wip check --target linux` reads
the items under `@target(os = "linux")` and the `.linux.wip` files
([page 2](02-modules.md)), and checks them as Linux would.

The target names are:

- `macos-arm64` and `macos-x86_64`;
- `linux-arm64` and `linux-x86_64`;
- `ios-arm64` and `ios-arm64-simulator`;
- `windows-arm64` and `windows-x86_64`. Their standard library is the
  same as a Unix system's, except for `std::users`, signals and `fork`,
  which exist only on Unix, and `std::compress`, which needs a zlib that
  Windows does not have.

`macos`, `linux` and `windows` alone mean that system on this machine's
processor, and `ios` means the device. `all` means every target except
the simulator, which reports what the device reports. You can give
`--target` more than once.

A mistake that several targets find is reported once. A mistake that not
every target finds states which targets found it. A check cannot see what
only the target machine knows, such as how its C compiler lays out a
struct, or which symbols its libraries define.

### iOS

From a Mac with Xcode, `wip build`, `wip run` and `wip test` can build for
an iPad or an iPhone with `--target ios-arm64`, and, on a Mac with Apple
silicon, for the simulator with `--target ios-arm64-simulator`:

```sh
wip run --target ios-arm64-simulator game        # in the simulator
wip run --target ios-arm64 game                  # on the iPad on the cable
wip build --target ios-arm64 --release game      # game/game.app
wip test --target ios-arm64-simulator game       # its tests, on iOS
```

- **What is built for iOS.** `wip` uses Xcode's iOS SDK, with the target
  triple and the minimum iOS version the program runs on. That version
  is iOS 17 unless the app declares a later one. The code is built for
  the processor of the oldest device that version runs on, the A10, or
  for the Mac's processor in the simulator. The program, its C code and
  its libraries are all built this way, and any library it links must
  also have been built for iOS.
- **Apps.** A package that declares `@app` ([page 2](02-modules.md)) is
  an app. `wip build` writes it as `game/game.app`, or where `-o` says:
  a bundle holding the program, its `Info.plist`, its icons, and every
  package's `@files` beside the program, as on a Mac, where
  `package::besideProgram` finds them. A device runs only apps. The
  simulator also runs a program that is not an app, as a command, which
  is what `wip test` builds. `--emit static` writes the package's library
  instead, as for any package, for an Xcode project to link into the app
  it builds. The functions the library exports with `@export("C")` are
  what that project's `main` calls.
- **Signing.** For the simulator, `wip` signs the program as it signs
  every program it builds on a Mac. For a device, it signs with the
  developer's identity, under a provisioning profile that names the app's
  `id`. `wip` finds the profile among those Xcode keeps, and puts it in
  the app. Xcode creates such a profile, once, for a project with that
  identifier whose signing is managed by Xcode. If the keychain has more
  than one identity, `--sign NAME` chooses one, and `--profile FILE`
  chooses the profile.
- **Running.** `wip run` installs an app on a simulator, booting one if
  none is running (an iPad simulator if the app is for the iPad), or on
  the connected device. It then launches the app and shows its output
  until it ends. `--device NAME` chooses the simulator or device. A
  program that is not an app runs in the simulator as a command, in the
  directory where you typed the command, as on a Mac, and its exit code
  is the command's. Tests run the same way, in their package's root.

`--color auto|always|never` and `--threads N` work with every command. By
default, compiling uses one thread per core. `wip --version` prints the
compiler's version and, if it was built from a git checkout, the commit
and its date: `wip 0.1.0 (a1b2c3d4e5f6 2026-10-05)`.

`wip build`, `wip run` and `wip test` make a **debug build** unless you
pass `--release` for a **release build**:

- A debug build is not optimized, compiles a module's C code with `-O0
  -g`, and checks moves.
- A release build is optimized, compiles the C code with `-O2 -g`, and
  does not check moves.

The program behaves the same either way: arithmetic overflow, an index
out of bounds and a failed `assert` panic in both. A program can tell
which build it is in from the prelude's `DEBUG_BUILD` and
`RELEASE_BUILD`. The compiler sets them, and a `--define` cannot.

Every build produces **LLVM** IR, which a `clang` of version 15 or newer
compiles: the one `WIP_CLANG` names, or else `clang`. On Windows, Visual
Studio does not put its `clang` on the path. If none is on the path,
`wip` uses the one that Visual Studio's installer reports: its Build
Tools, with the C++ tools and Clang. The same `clang` compiles a module's
C and C++ code, unless `CC` names another compiler. On Windows, the
program is linked by Microsoft's linker through `clang`, producing
`main.exe` with its debug information in `main.pdb` beside it. If there
is no suitable `clang`, the build reports it before it reads the program:

```
error: wip needs clang 15 or newer: no `clang` 15 or newer was found on the path. Install one, or set WIP_CLANG to its path
```

Every build is split into parts of about a megabyte of LLVM IR. The parts
are compiled in parallel and stored in the cache, so when you build a
program again after an edit, only the parts the edit changed are
compiled.

- A debug build is compiled at `-O0`. A program of ten thousand lines
  builds in half a second, and rebuilds after an edit in less.
- A release build is compiled at `-O2`. Each part holds a copy of each
  small function from other parts that it calls, which LLVM inlines as if
  the program were one module, and never compiles twice. Once those calls
  are inlined, the linker drops whatever no call reaches. The result runs
  about twice as fast, and takes a few seconds to build.

The program behaves the same either way, and a panic lists the same
calls.

Every build is for a **processor**, which `--cpu` names. By default it
is the baseline of the target's kind, so that a program built on one
machine runs on another:

- x86-64-v2, which every x86-64 processor has had since Intel's Nehalem
  (2008) and AMD's Bulldozer (2011);
- the M1 on a Mac with Apple silicon, and for the simulator;
- the A10 for an iPad;
- Armv8.0 elsewhere, which covers a Raspberry Pi 4.

`--cpu native` builds for this machine alone, using every feature it
has. You can also name a level, such as `x86-64-v3` or `armv8.1`. The
program behaves the same on each. It is only faster where the processor
has a single instruction for what would otherwise take several
instructions or a call to C. The program's C code is compiled for the
same processor.

Both kinds of build write **debug information**: the source line of each
piece of code, and each function's name and location. So lldb and gdb
can stop at `main.wip:12`, step line by line, and name the function and
line of every frame, and a profiler can attribute time to lines.

A debug build also describes its variables and parameters, with their
types. Each is kept in memory while it is in scope, where the debugger
can show it and change it.

A release build describes all of them too, wherever the optimized code
keeps them:

- A variable whose value is in a register for part of its scope is shown
  there.
- A variable that LLVM optimized away is shown as `<optimized out>`. So
  is a variable it kept only in part, such as a `String` whose length it
  kept but whose bytes' address it did not.
- A value held in several pieces, as a `Vec` or a `Map` is, may be shown
  as it was rather than as it is. If the optimized code keeps a piece in
  a register and never stores it back, LLVM may still report the piece as
  in memory, and the debugger reads what was last stored there.

Optimized C and C++ code has the same caveat. A debug build has none of
them.

`wip debug program` starts the debugger with **formatters**: small
scripts that the compiler carries, which show a value as Wip means it
rather than as it is laid out in memory:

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

A `str` or a `String` shows its text. A slice, a `Vec`, a `Set`, a `Map`
or a `Deque` shows its elements, and an enum shows the variant it holds.
An editor's debugger can load the same scripts: `wip debug --scripts`
prints where they are, for lldb's `command script import` or gdb's
`source`.

Where the debug information is stored depends on the system:

- On a Mac, it is gathered into `program.dSYM`, beside the program, where
  lldb looks for it.
- On Linux, a debug build keeps it in the program. A release build moves
  it into `program.debug`, beside the program, which the program names
  and gdb reads. This takes `objcopy`, which comes with the C toolchain.

A program that `wip run` or `wip test` builds is run once and thrown
away, so its debug information is not gathered: a panic reads its
location from the program itself. The exception is a build with a
sanitizer, whose report reads its lines from the debug information, so
its debug information is gathered as `wip build` gathers it.

`--no-debug-info` writes no debug information, as `cc -g0` does. The
program behaves the same and is smaller, but a panic reports its location
without the calls that led there, and a debugger sees only the names of
functions.

`wip build` takes more options:

| Option | For |
|---|---|
| `-o name` | where to write the output, creating its directory if needed |
| `-I dir`, `-L dir` | where C headers and libraries are on this machine |
| `--emit program\|static\|dynamic\|llvm-ir\|llvm-bc\|llvm-ir,llvm-bc\|objects` | an executable, a library C links against, the program's LLVM IR as text or as bitcode or both, or its object files, for a linker on another machine |
| `--header board.h` | write the C declarations of what the library exports |
| `--cpu baseline\|native\|level` | the processor to build for, as above |
| `--no-debug-info` | write no debug information, as above |
| `--sanitize address\|thread` | build with a sanitizer, described below |
| `--time` | print how long each phase took |

`wip run` and `wip test` also take `--cpu` and `--sanitize`, as they take
`--release`.

`--sanitize address` builds the program, the C code it carries, and its
link with `clang`'s AddressSanitizer, in a debug or a release build. The
program then stops, with the sanitizer's report of what happened and
where, if it reads or writes memory that is not live:

- freed heap memory;
- memory past the end of an allocation;
- a variable after the block it was declared in has ended, which a
  pointer from C, or a pointer that C stored, can still reach.

Wip's own checks catch none of these where a raw pointer or C code is
involved. So the sanitizer is for programs that rely on C, and for
testing the compiler's own checks of Wip's guarantees. A sanitized build
is slower and larger, and is cached separately from other builds.
`ASAN_OPTIONS` in the environment tunes it, as `clang`'s documentation
describes. Windows on arm64 has no runtime for it, so `wip` rejects the
flag there.

`--sanitize thread` builds the program with ThreadSanitizer instead. It
reports two threads that access the same place, at least one of them
writing, with nothing that orders the two accesses: no `Atomic`, no
`Mutex`, no channel, and no thread started or joined between them. Wip's
own checks prevent one thread from changing what another thread uses,
but not through a raw pointer or C code, and not when a type built on
atomics gets it wrong. ThreadSanitizer tracks at most 65,536 nested calls
on a thread, and a program that recurses deeper stops with it.
`TSAN_OPTIONS` tunes it. Windows has no runtime for it, so `wip` rejects
the flag there.

The prelude's `SANITIZER` constant states which sanitizer a build uses:
`address`, `thread`, or empty for none. The compiler sets it from
`--sanitize`. A test can use it when it needs something a sanitizer does
not provide, such as more stack.

`--emit static` writes an archive that C links against: `libboard.a`, or
`board.lib` on Windows, made with `llvm-lib`, which comes with Visual
Studio's `clang`. `--emit dynamic` writes a shared library:
`libboard.so`, `libboard.dylib` on a Mac, or `board.dll` on Windows. It
exports each function that the library exports to C, and nothing else.
The header that `--header` writes begins with what the library must be
linked with, if anything.

`--emit llvm-ir` writes what the compiler hands to LLVM, as text, and
stops there. Nothing is compiled, so it works on a machine without a
`clang`. The IR is written for the `clang` a build would use. For
versions 15 to 21, it marks where a local variable's lifetime starts and
ends with the variable's size, and from version 22 without it. With no
`clang`, or with `WIP_LLVM_LIFETIMES=sized`, the IR is written so that
every `clang` from 15 can read it.

A build is split into parts that are compiled in parallel, and
`--emit llvm-ir` writes each one: `main.ll`, and beside it `main.1.ll`,
`main.2.ll` and so on. A small program is one part. `--emit llvm-bc`
writes the same modules as LLVM bitcode, which is what `clang` is given
to compile: `main.bc`, then `main.1.bc` and so on. `--emit
llvm-ir,llvm-bc` writes both from one build, each named after the output
with its own extension: `-o main` writes `main.ll` and `main.bc`, and the
parts beside them.

`--emit objects` writes the program's object files into a directory,
`-o main` or else `main.objects`, with one object file per part. Beside
them it writes `link.txt`, which lists what the link takes, one item per
line:

- `object NAME` for each object, in link order;
- `library NAME` for each library the program links;
- `runtime compiler-rt` for Clang's runtime library, which the code calls
  for arithmetic the processor has no instruction for, such as 128-bit
  division, and which Microsoft's linker does not add by itself;
- `option` for each option the linker is given.

The directory may hold object files from an earlier build, which the list
leaves out.

This is how you build a program for Windows from another system: `wip
build --target windows-arm64 --emit objects main.wip` writes the COFF
object files and the manifest that makes the program's text UTF-8, and
Visual Studio's tools link them on Windows. The manifest is a compiled
resource, `program.res`, which the list names as an object, since the
linker takes it as one. `wip test --emit objects -o dir` writes the
objects of a program's test runner the same way, to be linked and run on
Windows. A program that carries C code of its own cannot be built this
way yet.

## Formatting

`wip fmt` formats code in one standard layout. Like Prettier, it prints
each file again from its syntax tree, to a fixed width:

- Code that fits on a line is written on one line.
- Code that does not fit is broken where Wip allows a break: after `(`,
  `[`, `{`, a comma, an operator, `=` and `=>`. A list that is broken has
  one element per line and a trailing comma.
- Declarations (a struct's fields, an enum's variants, a match's arms)
  are one per line with no comma, since the line break makes the comma
  unnecessary.
- A call's last argument hugs its parentheses if the other arguments are
  short and the last is a literal of several lines (a struct, an array, a
  lambda, or a text block). So `io::println("""` opens a block of lines
  and `""")` closes it.
- Comments stay where they were. A single blank line between items is
  kept where the file had one. Literals are written as they were.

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

The width is 100 columns, and indentation is a tab, counted as four
columns. A line's width is the number of columns a terminal uses to draw
it: a wide character such as `中` takes two, and a combining mark, drawn
over the letter before it, takes none. A package can change these
settings in its `package.wip`, and the command line can override them
again:

```wip,ignore
@format(width = 120, indent = "spaces", size = 4)
package game
```

```sh
wip fmt --width 120 --spaces 2 main.wip
```

If a file's leading comments include the line `// wip fmt: off`, the
formatter leaves it as written. Use this for code that a tool generated
and that the program keeps as generated, or for a table laid out by hand.
Only the `//` lines before anything else count, so the same words further
down are an ordinary comment. `wip fmt` does not parse such a file,
`--check` does not list it, and formatting a directory reports how many
files it skipped. An editor that formats on save receives no edits for
it.

```wip,run
// The opcodes and their widths, aligned by hand.
// wip fmt: off

val OPS = [("add",  1), ("jump", 3)]

fn main() = assert(OPS[1].1 == 3)
```

A file that does not parse is left as it is, and its errors are shown.
Before writing anything, the formatter parses its result again, which
must be the same program with the same comments. If it is not, the file
is left as it was, and the formatter reports its own bug.

An editor can format text it has not saved: `wip fmt -` reads standard
input and writes the result to standard output, using the settings of the
package that the file named by `--stdin-path` belongs to. If the input
does not parse, it writes nothing and exits with 1, so the editor keeps
what it had.

```sh
wip fmt - --stdin-path src/main.wip < buffer.wip
```

## Documentation

`wip doc` writes a program's documentation as pages, from what its source
says about itself: every `pub` item's declaration as written, and the
`///` lines above it.

- A page documents a module, or a type with its methods (those of every
  `extend` block for it) and the interfaces it implements.
- A module's files are its sections, each with the `//` paragraph the
  file begins with.
- A type's name in a declaration links to that type's page.

The pages are plain HTML, read from disk, with an index of every module
and every item by name.

A doc comment is prose. A blank `///` line separates paragraphs, ``
`code` `` is code, and a line indented four more spaces is an example.
Nothing else is markup.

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

If you give `wip doc` a path of names instead of a program, it prints
that item, as in `wip doc std::collections::Map` or `wip doc
str::lastIndexOf`. It looks in the program in the current directory, or
in the standard library if there is none. Nothing is type-checked, so a
program with errors still has its documentation.

## Editors

`wip lsp` is a language server, which the Zed extension and the Neovim
plugin in `editors/` start. It:

- shows what `wip check` would report, as you type, including in files
  you have not saved;
- offers a diagnostic's fix, if it has one;
- formats code as `wip fmt` does;
- gives each file an outline of its declarations;
- shows what a name is, with the `///` comment above its declaration;
- goes to a name's declaration, including in the standard library's
  sources;
- completes what you are typing: a value's fields and methods after `.`,
  a module's items after `::`, the members of the expected type after a
  leading `.` (an enum's variants, and, for a value, the type's functions
  that return it), and the names in scope;
- finds every reference to a name, across all the packages that use it;
- renames a name everywhere it is written;
- shows a call's signature while you type its arguments.

A program can ask the editor to show a location in it.
`editor::show(at)`
([`std::editor`](10-library-system.md#the-editor-stdeditor)) writes a
request where every `wip lsp` looks for one. The server that has checked
the file's program then asks its editor to open the file at that location
and take the focus, if the editor supports such requests from a server.

The server checks a file as part of its program, which is:

- the package whose `package.wip` is nearest above the file; or else
- the program of the highest directory above the file whose modules
  import the file's module, or the file's own directory if none does.

Every edit checks that whole program again. A file that no program
reaches, such as one of the standard library's, is only parsed.

## Tests

A test file is named `name.test.wip`, and sits beside the code it tests,
in the same module. Only `wip test` compiles test files, so tests can see
what their module keeps private, and a built program contains none of
them:

```wip,ignore
// board/board.test.wip
@test
fn theBoardStartsEmpty() = {
    val board = Board::new(9)
    assert(board.isEmpty())
    assert(board.count() == 0, "a new board holds nothing")
}
```

A test file's names are its own. What it declares, such as a helper, a
constant or a type, is visible in that file alone. So two test files of
one module can each have a `WIDTH` and a `pixel`, and the module's own
code never sees a test's names: under `wip test` and in an editor, the
module's code is checked as `wip build` checks it. A test file sees
everything its module declares, and cannot declare any of it again; the
compiler reports that error in the test file. An item that a test file
marks `pub` is visible to every test file of its module, and to nothing
else:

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

A method travels with its type wherever the type is used. So a test file
can extend only a type that a test file declares (E0338): a method it
added to one of its module's types would be found by the module's own
code, but only under `wip test`. Tests are named by their module, so two
tests of one module cannot share a name, whichever files they are in.

A test takes no parameters and returns nothing. `wip test main.wip`
builds one program, runs each test in declaration order, and prints a line
per test.

`wip check` does not read the tests. To check them without building or
running anything, add `--tests`. With `--target`, it also checks the
tests that only another system runs, such as those in a `.linux.test.wip`
file:

```
wip check --tests --target all main.wip
```

Given a package, `wip test` and `wip check` load every module of it,
whether anything imports it yet or not. That is each directory below the
root that holds `.wip` files, except a hidden directory, `target`, or
another package. So a module is tested, and its errors are reported,
before the program uses it. `wip build` compiles only what the program
imports:

```
running 3 tests
test theBoardStartsEmpty ... ok
test board::aBallCanBePlaced ... ok
test board::aFullBoardEndsTheGame ... ok

3 tests passed
```

A test outside the root module is named with its module's name. `wip test
main.wip board` runs only the tests whose name contains `board`.

A package's tests run in the package's root, where its `package.wip` is.
So a path that a test names, such as a fixture beside it, is relative to
the package wherever you type the command, and is relative to the source
directory if the package names one. A program without a `package.wip`
runs its tests in the directory where you type the command.

Each test runs in a process of its own: the test program, run again with
the test's name in `WIP_TEST`, which runs that one test alone and prints
nothing of its own. A test that fails panics, and the panic ends its
process, not the whole run. The run reports `FAILED`, shows what the test
printed and its panic, and goes on to the next test. Output from a test
that passes is not shown. After the last test, the run lists the tests
that failed, and the exit code is 101 if any did:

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

So each test starts clean, and sees nothing the tests before it did. A
test written before the code it tests costs the other tests nothing. If
you set `WIP_TEST=name` by hand on the built program, it runs that one
test alone, and shows what the test prints.

A test can expect a panic. `@test(panics)` declares a test that must
panic. `@test(panics = "out of bounds")` declares one whose panic message
must contain that text. A message built with numbers in it, such as
`index 3 is out of bounds for length 3`, still contains it:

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

Such a test passes if its process panicked as the test declared. It fails
if the test returned, ended another way, or panicked with a different
message. The failure shows what the test printed and its panic, then why
it failed and where the test is, as any failure does.

Tests check more than a program does. The program they are built into
checks its moves: a value whose type has its own `destroy` is marked
poisoned where it was moved from, and dropping it after the move panics
with `a value was dropped after it was moved away`. That would be a bug
in the compiler, which would otherwise run a `destroy` on nothing.
`WIP_CHECK_MOVES=1` checks moves in any build, and `WIP_CHECK_MOVES=0`
turns the check off in a test build.

`WIP_CHECK_LEAKS=1` in the environment of any program makes it report,
when it ends, what it allocated and never freed, and exit with 70. Under
`wip test`, each test's process reports what that test leaked, which
fails the test under its name. A program counts its allocations only in
these cases, or while a test traces its allocations, because counting
would otherwise make threads wait on one another.

## Exit codes

| Code | Means |
|---|---|
| 0 | it worked |
| 1 | the compiler rejected the program, or `main` returned an error |
| 2 | the entry file could not be read |
| 75 | a program `wip run` started asks to be built again and run once more (`std::rerun`); `wip run` does so, and exits with the code the last run exits with |
| 101 | it panicked, or a test failed |

## The cache

`wip` caches compiled code, so that a build compiles only what changed.

C code compiled with a program, including a module's own files and the
shims the compiler generates, is cached by the C compiler, the flags, the
file and the headers it reads. Each object file is stored under the
headers it was made from. So a second build compiles none of it again,
and a header that you change and then change back finds the object file
it made before.

What `clang` makes of a program is cached by what `clang` reads: the
`clang` itself, the flags and the IR (part by part, for a debug build),
but not the `wip` that wrote the IR. So a program built again unchanged
compiles nothing, a program built after an edit compiles only what the
edit changed, and a program built by a new `wip` compiles only what that
`wip` writes differently. The tables that a panic reads its calls from
are written by `wip`'s own code, so they are cached by the contents of
the `wip` executable, and by the file names a panic reports. A build with
`--cpu native` is cached by the processor it resolves to on the machine
that builds, so a cache shared by two machines never gives one machine
the other's instructions.

The cache is in `$WIP_CACHE_DIR`, or, if that is not set, the platform's
cache directory: `~/Library/Caches/wip` on a Mac, `%LOCALAPPDATA%\wip` on
Windows, and `$XDG_CACHE_HOME/wip` or `~/.cache/wip` elsewhere.

The cache is kept to a size limit. A build that wrote to the cache trims
it, at most once an hour, after the program is written and before it
runs:

1. It removes anything no build has used for a week.
2. Then, while the cache is larger than its limit, it removes what was
   used longest ago, but it keeps what was used in the last hour, which a
   build is likely to use again.

The limit is 10 GB, or the value of `WIP_CACHE_SIZE`: a number of bytes,
a number with `K`, `M` or `G` (powers of 1024), or `none`, which keeps
whatever was used in the last week. A value `wip` cannot read is an
error that names it, reported before the build starts.

A program not built for a week is compiled again, and a build that finds
a cached file gone creates it again. Before a build hands a cached file to
the C compiler, the linker or a tool by its path, it first makes the file
its own: another name for the file in one of the build's directories, or
a copy. So a trim that runs at the same time, or `wip cache trim`, can
cost a running build time, but never changes its result.

Packages that a program fetches from repositories are kept in the cache
too: a clone of each repository, and the files of each commit a build
reads, which no build ever writes to. A trim removes what no build has
used for a week, as it removes object files, and the next build fetches
it again. The lock file's commit and hash ensure it gets the same files.

`wip cache` prints where the cache is, how large it is, and its limit.
`wip cache trim` trims it to its limit now, and prints how much it
removed. `wip cache clean` removes everything `wip` keeps in the cache,
and prints how much that was; the next build compiles everything again.
Each touches only the directories `wip` writes, so if `$WIP_CACHE_DIR`
names a directory that holds other things, they are kept.

## Diagnostics

Every diagnostic has a code and a location, and usually a fix. `wip
check` is the fastest way to see them all. The compiler does not stop at
the first error, so one run reports everything it can. A diagnostic looks
like this:

```
[E0303] Error: cannot apply `==` to `Result<i64, Wrong>`
    │ Help 1: `Result<i64, Wrong>` implements `Eq` when `Wrong` does, and `Wrong` does not
    │ Help 2: add `@derive(Eq)` to `Wrong` to have the compiler implement it field by field
    │ Note: an implementation may apply only to some type arguments
```

The note explains why the rule exists, which is the fastest way from an
error to the reasoning behind it.

For a tool, `wip check --dump-diagnostics` writes the diagnostics in a
plain format on standard output, one fact per line:

- first, each file that has diagnostics, in the order of the program's
  files;
- then each diagnostic's severity, code and message;
- then each of its labels, by location, written as
  `file:line:column-line:column` with the end just past what the label
  covers;
- then its notes and help, and its fix with each edit.

Text that would break a line is written with the escapes `\n` and `\\`.

```
file main.wip
error E0201 `twice` is defined more than once
  primary main.wip:3:4-3:9 defined again here
  secondary main.wip:1:4-1:9 first defined here
error E0010 repeated `_` in a number literal
  primary main.wip:6:13-6:15 more than one `_`
  fix keep one `_`
  edit main.wip:6:13-6:15 _
```

### What is never used

The compiler warns about a declaration that nothing uses. Each warning
has a fix, except the last:

- a `var` that nothing writes, which should be a `val` (E0470);
- a local variable that nothing reads (E0471), which the fix removes if
  its initializer only reads;
- a name a pattern binds (E0472) and a parameter (E0473) that nothing
  reads, which the fix writes as `_` (or `y: _` where a struct is taken
  apart by its fields' names);
- an imported name that nothing in its file uses (E0474);
- a function of the module's own that nothing calls (E0475). Removing it
  is a decision for you, so this warning has no fix.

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

A use counts even if it is outside this target and this build. A name
that only code for another target uses, under `@target(os = "linux")` or
in a `.linux.wip` file, is used. So is a function that only a test calls,
even though `wip check` reads no tests without `--tests`.

The compiler does not warn about:

- a local variable or binding that owns memory or has a `destroy`, since
  its binding is what keeps it alive to the end of its block, and a `_`
  in its place would drop it at once;
- a name that is part of a function's interface to its callers: the
  parameters of a `pub` function, of an interface method in each
  implementation, an implicit parameter, a parameter whose argument a
  call passes by name, and the parameters of C functions.

A program with errors gets none of these warnings. An editor shows them
faded rather than underlined, so that a name you declared a moment ago,
before typing its use, is not marked as wrong.

### Fixes

Some warnings say that code is longer than what it means. Their fixes
change nothing the program does. They are:

- a `move` the compiler would make anyway (E0451);
- a copy where a move would do (E0448);
- a `clone()` of plain data, a value that owns no memory and is copied
  rather than moved (E0464);
- a `@derive` of an interface the type implements without being asked,
  such as `Eq` on an enum whose variants hold no values, or `Clone` on
  plain data (E0467);
- a character literal converted to a byte, `'[' as u8` for `b'['`
  (E0468);
- a `.Some(value)` or an `.Ok(value)` where the expected type already
  implies it, written short or in full as `Option::Some(value)`, and a
  `return .Ok()` where the result type is `Result<void, E>` (E0469);
- a `String::of(text)` or a `Vec::of([…])` where the expected type
  already implies it (E0483 and E0484), and a literal's `toString()`
  there (E0491);
- a cast to the type a value already has (E0490);
- a list iterated with `forwards().enumerate()`, which is its
  `indexed()` (E0482);
- a named argument written `x: x`, which `x:` says
  (E0485, [page 3](03-functions.md#arguments));
- an `own` before a lambda that captures nothing, where an owned closure
  is expected (E0489,
  [page 3](03-functions.md#functions-as-values));
- anything never used, except a function (E0470 to E0474);
- a lambda that only calls a function with its parameters, which the
  function's name says (E0478,
  [page 3](03-functions.md#functions-as-values));
- loops that say in several lines what a single expression says:
  - a `Vec` declared empty and filled by the loop right after it, of a
    few statements, which a list comprehension (a list that yields)
    expresses (E0479);
  - a list that yields, built only to be consumed by `sum`, `max` or
    `min`, which a generator does without allocating (E0480);
  - a loop over a slice, an array or a `Vec` that only tests and
    returns, which is `any`, `all` or `find` (E0481).

`wip fix` applies these fixes, and removes the line that a removed
declaration was on. It takes programs as `wip check` does: a file, a
package's directory, or by default the current directory's program. It
checks each program with its tests. If there are no errors, it makes each
such fix in the files under the directory where you typed the command,
and then checks the program again, since removing a copy can make another
value's use its last. It repeats until no fix is left. It formats what it
changed as `wip fmt` would, and lists each file with the codes it fixed:

```
main.wip: E0448 ×2, E0464
```

A fix that rewrites a loop as a list or a search is not offered if it
would remove a comment from the loop's code. A comment between the vector
and its loop moves into the list.

`wip fix` also applies the fixes for two errors. Each makes code written
before a change to the language mean what it meant then, which is what
moving such code forward needs:

- an `&` before a call's return value (E0493), which is passed as it is;
- an `&` before an argument for a reference parameter (E0494), whose type
  already states what is borrowed, or a `var` after an `&`, which is not
  written.

The fix removes each, a `var` first, so that an `&` that creates a C
pointer stays.

`wip fix` leaves a program with other errors as it is. It also leaves a
program whose other errors were hidden by a `var` after an `&`, which
stops the rest of its function from being checked until it is removed.
Fixes for other errors, and for warnings whose fix changes what a program
does, are offered in an editor, and you apply them by hand.

`--check` writes nothing, and fails if anything would change. `--target`,
as `wip check` takes it, fixes what each target it names finds, so that
code for another system is fixed with the rest: `wip fix --target all`.

### The checked program

`wip check --dump-hir` writes what the checker made of the program to
standard output, one fact per line, and writes any errors to standard
error as `wip check` does.

- Each of the program's items comes with its signature.
- Each body comes with every expression: its kind, its type, and its
  location. The item's location is written `@file:line:column..line:column`,
  and the locations of what is inside it are written
  `@line:column..line:column`.
- A name is written as what it resolved to: a call as the function it
  calls, a local variable by its name and its number in the body, a field
  by its index and name.
- A type is written with every type argument it has.

From the standard library, only the instances of its generic functions
that the program created are written, by name, unless `--library` asks
for every item of it too. This is how two checkers are compared, and how
you can see what a line became.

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

`wip mir` writes the program's mid-level IR (MIR). This is the code that
every build compiles, and that the compiler runs when it computes a
constant at compile time. It writes one statement per line, and for each
function, its local variables and then its blocks. It writes, in order:

1. the program's own constants, each with its value once its code has
   run, written as `--dump-hir` writes a value;
2. every function of the program's own modules, called or not, and every
   instance of a generic function that the program created, each as the
   build compiles it, with each `@inline` call spliced in;
3. the function that drops each type that those functions drop, each
   once.

The standard library's own functions are the same in every program, so
they are left out, unless `--library` asks for them too. A debug build
drops a struct by calling the function that drops its type. With
`--release`, `wip mir` writes what a release build compiles: each field
dropped in place, and a small struct's fields kept as separate values. A
program with errors writes its errors, and no IR.
