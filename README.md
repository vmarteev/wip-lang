# Wip

[![CI](https://github.com/vmarteev/wip-lang/actions/workflows/ci.yml/badge.svg)](https://github.com/vmarteev/wip-lang/actions/workflows/ci.yml)

Wip is a compiled systems programming language. It is memory-safe, has no
garbage collector, and never asks you to write lifetime annotations. The
Wip compiler is itself written in Wip.

Wip explores a single question: how much of the safety a borrow checker
provides can you keep without lifetime annotations? Its answer rests on
three ideas:

- **Mutable references are temporary.** A `&var` reference exists only for
  the duration of a call. The only way to have two mutable references to
  the same value is to pass both as arguments to one call, where the
  compiler can see them side by side.
- **Shared references are tracked for you.** You can store a `&x` in a
  local variable or in a type such as `Option<&Node>`. The compiler infers
  what it borrows from by following where it came from, and makes sure it
  never outlives the value it points to.
- **Ownership is settled at compile time.** Nothing is reference-counted
  at run time unless you explicitly share a value.

Here is a short program that shows all three:

```wip,run
import std::text::{ParseError}

struct Item {
    name: String
    count: i64
    price: f64

    fn cost(): f64 = self.count as f64 * self.price
}

enum Problem {
    TooShort(line: i64)
    NotANumber(why: String)
}

// `?` converts one error into another only where the program says how.
extend Problem: From<ParseError> {
    static fn from(error: ParseError): Problem = .NotANumber(why: "\(error)")
}

/// A line of a receipt, `"tea 2 3.50"`, as an item: a count of one may be
/// left out.
fn itemOf(line: str, at: i64): Result<Item, Problem> = {
    val words = line.split(" ").toVec()
    val (count, price) = match words.len() {
        3 => (words[1].toInt()?, words[2].toFloat()?)
        2 => (1, words[1].toFloat()?)
        _ => return .Err(.TooShort(line: at))
    }
    return Item(name: words[0].toString(), count:, price:)
}

/// Every line read, or the first problem with one.
fn read(receipt: str): Result<Vec<Item>, Problem> = [
    for (at, line) in receipt.lines().enumerate() do
        yield itemOf(line, at + 1)?
]

/// A reference into `items`, returned with no lifetime written: the
/// compiler sees where it came from.
fn dearest(items: &[Item]): Option<&Item> = items.maxBy(Item::cost)

/// Lent for writing, for this call only.
fn discount(items: &var [Item], percent: f64) = {
    for item in items do
        item.price *= 1 - percent / 100
}

fn main() = {
    val receipt = "tea 2 3.50\nbread 2.25\ncheese 6.80"
    var .Ok(items) = read(receipt) else panic("a good receipt")
    discount(items, percent: 50)
    assert(items[0].price == 1.75)

    val .Some(top) = dearest(items) else panic("a receipt with items")
    assert("\(top.name) at \(top.cost())" == "tea at 3.5")

    val said: String = match read("tea two 3.50") {
        .Ok(_) => "fine"
        .Err(.TooShort(line)) => "line \(line) is too short"
        .Err(.NotANumber(why)) => "not a number: \(why)"
    }
    assert(said == "not a number: not a digit at 0")
}
```


## Features

- **Borrow checking without lifetimes.** In the example above, `dearest`
  returns a reference into its argument and `discount` takes a mutable
  one, and neither declares a lifetime.
- **No garbage collector.** The compiler decides at compile time where
  each value is freed: when its owner goes out of scope. Implement
  `Destroy` to run your own cleanup. For a value with several owners, use
  `std::shared::Shared<T>`, which is reference-counted only where you call
  `share()`.
- **Read and write accessors from one body.** `lend fn at(i): &T` defines
  both the read and the write access to an element, so `v[i]` and
  `v[i] = x` share one implementation.
- **Errors are values.** Functions that can fail return a `Result`, and
  `?` passes an error up to the caller. Errors convert from one type to
  another only where you implement `From`. A panic signals a bug, not a
  failure the caller is expected to handle.
- **Helpful diagnostics.** Every error has a code, points at the source,
  suggests a fix where it can, and explains why the rule exists.
- **Fast builds.** Wip compiles to native code through LLVM. A debug build
  of ten thousand lines takes about half a second, and release builds are
  optimized across the whole program.
- **Direct C interop.** Call C libraries, compile C and C++ files that sit
  in a module alongside your Wip code, export Wip functions to C, and
  generate bindings from a C header with `wip bindgen`.
- **Simple project layout.** A program's directory is a module, and so is
  every directory it imports, so a small program needs no build file. A
  larger project is a package: a `package.wip` file declares its version
  and its dependencies, either by path or from a git repository, and
  `package.lock` pins the versions it uses.
- **Tools included.** A formatter, a test runner, `wip fix` for applying
  the fixes that warnings suggest, and a language server with support for
  Zed and Neovim.

## Status

Wip is young, and the language may still change between versions. It is,
however, complete enough for real programs. To test that, existing
programs have been ported to it:

- a C++23 game built with raylib (compiled from source), which renders
  frames identical, pixel for pixel, to the C++ build and compiles in
  0.19 seconds;
- a file manager;
- a web server;
- an interpreter;
- a compression library whose output matches the C original byte for
  byte.

Not supported yet:

- **Other platforms** than those listed under [Install](#install).
- **Asynchronous I/O.** Threads, futures, and an event queue that waits on
  many connections at once are all available, but there is no runtime
  that schedules tasks on top of them yet. UDP is not supported either.

See [`CHANGELOG.md`](CHANGELOG.md) for the changes in each version.

## Install

You build Wip from source with `clang`, which takes a few minutes. No
prebuilt binaries are published. Wip runs on:

| Platform | Requirements |
|---|---|
| macOS on Apple silicon | the Command Line Tools: `xcode-select --install` |
| iOS, iPadOS and the iOS Simulator | built from a Mac with Xcode |
| Linux on arm64 and x86-64 | `clang` 15 or newer and a C compiler, `cc`; for `std::tls`, `std::http` and `std::compress`, OpenSSL 3 and zlib (`libssl-dev`, `zlib1g-dev` on Debian) |
| Windows on arm64 and x86-64 | Visual Studio Build Tools, with the C++ tools and the "C++ Clang Compiler for Windows" component |

Wip uses the `clang` found on your `PATH`, or the one named by the
`WIP_CLANG` environment variable. Debian 12 ships `clang` 14, which is too
old: install `clang-15` or newer and set `WIP_CLANG=clang-15`.

On Windows, Wip finds Visual Studio's `clang` on its own and links with
Microsoft's linker. A few parts of the standard library are not available
there:

- `std::compress` needs zlib, which Windows does not include, so
  `std::http` requests uncompressed responses.
- `std::users`, Unix signals and `fork` exist only on Unix systems.

### macOS and Linux

```sh
git clone https://github.com/vmarteev/wip-lang && cd wip-lang
git checkout "$(git describe --tags --abbrev=0)"      # the latest version, or stay on main
scripts/bootstrap.sh --out ~/wip
echo 'export PATH="$HOME/wip/bin:$PATH"' >> ~/.zshrc   # ~/.bashrc for bash
```

### Windows

In PowerShell:

```powershell
git clone https://github.com/vmarteev/wip-lang; cd wip-lang
git checkout (git describe --tags --abbrev=0)
powershell -ExecutionPolicy Bypass -File scripts\bootstrap.ps1 -Out $HOME\wip
```

Then add the `wip\bin` folder in your home directory to your `Path` in
the system settings. The `-ExecutionPolicy Bypass` option is needed
because, by default, Windows does not run scripts.

### How the install works

The `bootstrap/` directory holds a copy of the compiler for each platform,
as LLVM bitcode. `clang` compiles that copy into a first `wip`. That `wip`
then builds the compiler from source, and the result builds itself once
more.

The install is a directory containing `bin/wip`, the standard library in
`std/`, and the tools in `tools/`. Keep the three together. You can link
to `bin/wip` from a directory on your `PATH`, but a copy of `bin/wip` on
its own will not work. Because `std/` and `tools/` link back to the
checkout, leave the checkout where it is; any change you make to the
library is picked up by your next build.

To update, pull the latest changes and rebuild: run `scripts/build.sh
--release --out ~/wip`, or run `scripts\bootstrap.ps1` again on Windows.
`wip --version` prints the version along with the commit it was built from
and that commit's date.

## Quick start

Save this as `hello.wip`:

```wip
// hello.wip
import std::io

fn main() = {
    val name = "world"
    io::println("hello, \(name)")
}
```

```sh
wip run hello.wip     # compile and run
wip build hello.wip   # write an executable
wip test hello.wip    # run the program's tests
wip check hello.wip   # report every error, write nothing
wip fmt hello.wip     # format the file
wip fix hello.wip     # remove a needless clone() or move, as the warnings say
```


`wip --help` lists every command and option. For syntax highlighting,
errors as you type, hover information, go to definition, completion and
renaming in Zed and Neovim, see [the editor setup](editors/README.md).

## Documentation

- **[Cheat sheet](docs/language/cheat-sheet.md):** the whole language on
  one page.
- **[Language reference](docs/language/README.md):** the language by
  topic, with a runnable example for each rule, and a
  [glossary](docs/language/glossary.md) of the terms Wip uses in its own
  sense.
- **[Grammar](docs/grammar.md):** the exact syntax the parser accepts.
- **[Examples](examples/README.md):** complete programs, covering
  command-line options, files, JSON, threads, a web server, packages and
  C interop.

Every Wip example in the reference and in this README is compiled and
checked whenever the compiler changes, so the documentation stays
accurate.

## Repository layout

| Directory | Contents |
|---|---|
| `compiler/` | the compiler, written in Wip: `syntax`, `hir` (type checking), `analysis` (moves and borrows), `mir`, `llvm`, `fmt`, and `lang` (the driver and the language server); `main.wip` is the `wip` command |
| `bootstrap/` | the compiler as LLVM bitcode for each platform, used to build the first `wip` |
| `std/` | the standard library |
| `tools/` | tools that `wip` builds the first time you use them, such as `wip bindgen` |
| `editors/` | Zed and Neovim support, and the Tree-sitter grammar |
| `examples/` | small, complete programs |
| `docs/` | the language reference and the grammar |
| `tests/` | the language's test cases, the standard library's tests, and the gate that checks `wip` |
| `scripts/` | scripts for building, testing and releasing |

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) to learn how to build the
compiler, run the tests, and check a change on Linux and Windows.

## License

Wip is released under the MIT license; see [`LICENSE`](LICENSE). Parts of
the standard library are translated from other projects, under the
licenses listed in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
