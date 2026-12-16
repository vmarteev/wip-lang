# Contributing to Wip

This guide explains how to build the compiler, run the tests, and check
a change on every supported platform before you submit it.

Two conventions run through the repository. Everything the language
does is documented by `wip --help`, and everything you do to the
repository is a script in `scripts/`. The scripts are the interface:
each one says what it does, so it keeps working whatever tool runs
underneath it.

## Building

```sh
scripts/bootstrap.sh           # build the compiler from the seed, with clang
scripts/build.sh [--release]   # build it from its source, into target/wip
```

`target/wip/bin/wip` uses the checkout's standard library. A change to
`std/` therefore needs no rebuild, but a change to `compiler/` does.

## Testing

```sh
scripts/verify.sh              # the gate: the compiler built twice, formatting, every check
scripts/verify.sh --fast       # just the language's own cases, in a second
scripts/snapshots.sh [filter]  # regenerate what the cases expect, then read the diff
scripts/tree-sitter.sh         # the editors' grammar: regenerate, test, parse everything
```

A change is ready when `scripts/verify.sh` prints `ALL OK`. The script
does three things:

1. It builds the compiler from source with the `wip` that the seed
   builds. That compiler then builds itself, and the script checks that
   both write the same bitcode.
2. It checks that `wip fmt` leaves every file unchanged.
3. It runs `tests/gate` with the second compiler. The gate is a Wip
   program that checks `wip` by running it on:
   - the test cases and their snapshots;
   - the standard library's tests;
   - the driver;
   - the compiler's own tests, including a robustness pass over mangled
     input;
   - every example in the README and the language reference.

Every example in a document must compile, and must be laid out the way
`wip fmt` lays it out. A ```` ```wip,run ```` example must also run to a
successful end, and a ```` ```wip,error=E0303 ```` example must be
rejected with that error code. As a result, a document that stops being
true fails the gate.

### Test cases

Each test case is a directory:

- in `tests/cases/ok/`, a program that must compile and run, with its
  output stored as a snapshot;
- in `tests/cases/err/`, a program that the compiler must reject, with
  its diagnostics stored as a snapshot.

After a change, `scripts/snapshots.sh` rewrites the snapshots that
differ. Read the diff before you keep it.

## Other platforms

Wip is developed on Apple arm64. Most platform bugs show up elsewhere: in
the C ABI, in the width of `c_long`, or in what the linker expects.

```` ```wip,error=E0303 ```` example must be refused with that code, so a
document that stops being true fails the gate.

### Test cases

A case is a directory in `tests/cases/ok/` (a program that must compile
and run, with its output as a snapshot) or `tests/cases/err/` (one that
must be refused, with its diagnostics as a snapshot). After a change,
`scripts/snapshots.sh` rewrites the snapshots that differ; read the diff
before keeping it.

## Other systems

Wip is developed on Apple arm64. The differences that bite turn up on
other systems: the C ABI, the width of `c_long`, what the linker wants.

```

- **Linux:** `scripts/linux.sh` runs the verification in a container. It
  uses [Apple's `container`](https://github.com/apple/container) if it is
  installed, and Docker otherwise. The container builds into a volume of
  its own, so your host's build is untouched and a second run starts
  warm. Set `WIP_LINUX_ARCH=amd64` to run an x86-64 guest through Rosetta
  instead of the arm64 one. Run only one at a time, because the build
  volume can attach to only one guest.
- **Windows:** `scripts\verify.ps1` is the same verification in
  PowerShell. It builds the compiler from the seed with
  `scripts\bootstrap.ps1`, compares the stages, and runs every check of
  the gate except the iOS Simulator's and the debugger's.
  `scripts/windows.sh gate` runs it over ssh on the machine named by
  `WIP_WINDOWS_HOST`.
- **Every `clang` the backend supports:** `scripts/clangs.sh` runs the
  test cases' release builds and the C ABI tests through `clang` 15, 16
  and 19 in the Linux guest. It is too slow for the gate, so run it after
  you change the IR that the backend writes.

CI runs the gate on every push: `verify.sh` on Linux x86-64 and on a Mac,
and `verify.ps1` on Windows arm64 and x86-64.

The test of `wip bindgen` asks `clang` for a header's syntax tree, so it
is skipped where `clang` is not installed.

## Writing Wip

Let `wip fmt` decide the layout, and run it on everything you write. If
your change affects the syntax, update these in the same change:

- [the grammar](docs/grammar.md);
- the Tree-sitter grammar in `editors/tree-sitter-wip`;
- the page of [the reference](docs/language/README.md) that describes
  it.
