# Changelog

This file lists the changes in each published version of Wip, newest
first.

## 0.28.0 - 2026-12-23

- **A lambda's names take a tuple apart.** If a function is expected to
  take one tuple, a lambda can name the tuple's elements:
  `rows.any((name, value) => name == "Size" && value > 10)`. Each name is
  what a `match` would bind, so through a `&var` it writes the element in
  place. `_` passes over an element, and one name is still the whole
  tuple. The names take no types of their own, and their number must
  match the number of elements (E0349).
- **A case no value can reach needs no arm.** A variant that holds a
  `never`, or an enum with no variants, can never be made, so `.Ok` alone
  covers a `Result<T, never>`, and `val .Ok(x) = f()` needs no `else`. An
  arm for such a case is now unreachable (E0312), and `wip fix` removes
  it. A `val` whose pattern can fail and has no `else` is now E0434, and
  E0123 is retired.
- **A type's members through `Self`.** Among a type's own members,
  `Self::of(...)`, `Self::ZERO` and `Self::Circle` name the type's static
  functions, constants and variants. This works in methods, constants and
  field defaults, and in an `extend` block for several types, where
  `Self::MAX` is each type's own. In a generic type's block, `Self` has
  the block's type arguments.
- **An integer's width in bits, `BITS`.** Every integer type has it beside
  `MIN` and `MAX`: `u8::BITS` is 8. It has the integer type itself, so it
  compares with a shift amount directly.
- **`wip check --tests`** checks a program's tests too, without building
  or running anything. With `--target`, it checks tests that only another
  system runs.
- **`wip fmt` keeps an arm's pattern and guard whole.** A call too long for
  the arrow's line now moves to the next line, where before the pattern or
  the guard was broken to make room for it. Formatting a program again
  may change such arms.
- **A number out of range, when decoded,** is reported by its limits, "the
  value is not an integer from 0 to 255", where it was "not a u8". A
  program that compares this text must change.
- **Fixes.**
  - A static function found through a constraint keeps the constraint's
    type arguments: `T::empty()` through `T: Holder<U>` was rejected
    (E0315).

## 0.27.0 - 2026-12-20

- **One `extend` block for several types.** You can write the types
  between commas, `extend i8, i16, i32: Hash { ... }`, and each type gets
  the block's methods and constants, with `Self` naming it. A doc comment
  and annotations before the block apply to each type's block, so
  `@target` keeps or drops them together.
  - The compiler checks the body once for each type. An error it finds
    for some of them is reported once, worded for the first, with a note
    that names each type it was found for. A warning true of every type
    is given once, with a note that says so. A warning true of only some
    of them is not given, since its fix would break the block for the
    others.
  - The compiler rejects a listed type that takes type parameters
    (E0518), an interface in the list (E0519), and a type named twice,
    also through C's name for it such as `c_int` for `i32` (E0520).
  - In the shared body, hover and go to definition answer as in the first
    type's block, and hover says so. `wip fmt` writes the list on one line
    if it fits, and otherwise one type to a line.
  - The standard library uses it: 267 blocks for one number type are now
    21 lists and 65 blocks, 1,038 lines fewer. No method changed.
- **A stack that overflows panics.** The program prints "the stack
  overflowed", the calls that led there, and exits with 101, where before
  the system ended it with a signal and nothing said. This holds for the
  first thread and for every thread `std::future` starts, on macOS, iOS,
  Linux and Windows. A run of the same call is printed three times and
  then counted, "... the same call 8567 more times", so the list reaches
  the call that began the recursion. The program ends at once, without
  running what was registered for its exit. A fault that is not an
  overflow goes to the handler installed before the program's, such as a
  C library's, and a sanitized build keeps the sanitizer's own handler.
- **An index past the end panics at the line of the index.** `v[i]` on a
  `Vec`, an `InlineVec`, a `Deque` or any `Sequence` now names the
  caller's line, and an index the compiler knows to be out of range is
  rejected at compile time (E0517). A slice's range out of bounds names
  the range: "range 0..9 is out of bounds for length 6".
- **Breaking: `Result.unwrap` says the error.** It panics with the
  error's text, "called `unwrap` on a Result that holds an error: too
  deep", so the error type must implement `Text`, as an error `main`
  returns already must (E0342).
- **Messages in plain words.** Every compiler error, warning, label, note
  and help says what is wrong, why the rule exists and what to do, in
  common terms. So do the library's panics, `wip --help` and `wip
  bindgen`'s usage. A command with more to say has its own `--help`;
  `wip fix --help` lists every fix. An error's trace reads "created in"
  and "returned from", and an error made while the program reports
  another no longer replaces its trace.
- **Fixes.**
  - `wip bindgen` reads the tree clang 22 writes for `typedef struct {
    ... } Name;`, which it left out with every function that used it.
  - On Windows, a temporary directory whose name is still held by a
    removed one is passed over, where `TempDir::new` failed.
  - A C function declared under two names no longer gives the second
    the first's promises about its arguments, which let LLVM turn a
    valid null into a panic.

## 0.26.0 - 2026-12-19

- **What a call requires, in the signature.** You can state what every
  call must satisfy with `requires(condition)` or
  `requires(condition, note)` after a function's signature, one to a
  line. The compiler checks it at every call, before the body runs, in
  every build. A call that breaks it panics at the caller's line, at the
  function's name, and the message names the function and the condition.
  - A condition reads the parameters, `self`, implicits and defaults,
    each through `&`, so it cannot change them (E0412). A `pub`
    function's condition reads only what is `pub` (E0516).
  - If every argument of a call is fixed as written, made of literals,
    constants and type arguments, the compiler checks the condition at
    compile time instead, and a call that breaks it does not compile
    (E0517).
  - A function entered without a visible call, as a function value, from
    C through a pointer, or exported with `@export("C")`, checks its
    conditions as it is entered.
  - An interface's method can have a `requires`, which every
    implementation then has, through `&dyn` too. An implementation
    cannot add one, nor can a C function, `main` or a test (E0515).
  - A generic function's condition that reads only its type and length
    parameters is checked at compile time, once for each set of type
    arguments a call gives (E0445).
  - Hover and signature help in the language server show a function's
    conditions.
- **Breaking: an `assert` after a signature is rejected.** What a generic
  function asserted of its type arguments is now written `requires`
  (E0465); `wip fix` rewrites it.
- **Breaking: the standard library states its checks with `requires`.**
  27 functions moved, among them `Vec`'s and `InlineVec`'s `insert`,
  `remove`, `swapRemove` and `atLast`, a slice's `copyFrom`, `copyWithin`
  and `split`, `str`'s `replace` and `repeat`, `io::setEnv`,
  `sync::ring` and `Random`'s ranges. Those that took an `implicit at:
  Location` only to blame the caller no longer take it, so a call that
  passed `at:` must drop it. A call whose fixed arguments break a
  condition, such as `Vec::withCapacity(-1)`, is now rejected at compile
  time.
- **A note on a line of its own is kept.** When `wip fmt` put a long
  `assert`'s condition and note on lines of their own, with a comma after
  the note, the note was dropped from the panic's message. It is kept
  now.
- **`Command.outputUntil(stop)`** runs a program and collects its output
  as `output()` does, but asks `stop` as output comes and while none
  does. Once `stop` answers true, it ends the program and answers
  `.None`. A deadline and a cancellation are both a closure.
- **`Command.inTerminal(columns, rows)`** starts a program on a new
  pseudo-terminal, ConPTY on Windows, so that a shell is interactive, an
  editor draws its screen, and Ctrl-C interrupts. A `Terminal` is written
  to as typed, read through `output()` or a `reader()` of its own for
  another thread, resized, waited for and killed. When it is dropped, the
  terminal closes, which ends a shell, and its program is waited for.
- **`fs::readLink(path)`** answers what a symbolic link names, as it was
  written, and an error for a path that is not a link. On Windows it
  reads junctions and links to shares as well.
- **`@libraryPath("dir")`** on an extern block puts a directory of the
  module on the linker's search path, so that a module can carry a
  library already built, one written in Zig or Rust for example. A path
  that is absolute or leaves the module is rejected, and so is a
  directory that is not there. The header `wip build --header` writes
  names these directories as whole paths.
- **`wip bindgen` declares `typedef struct { ... } Point;`** under the
  typedef's name. Before, such a struct was left out, and with it every
  function and struct that used it.
- **Type inference.**
  - A generic struct built in an argument of a generic call is told what
    the call knows of its type arguments, and its fields decide the rest.
  - `.Variant` passed where an `Option` of a function is expected is
    looked up in what the function answers.
  - `?` finds a `From` conversion written in another file of the module,
    whichever file is compiled first.
- **A binding bound from another binding goes stale with their place.**
  `if outer is .Some(view) && view is .Some(inner)`, then a change of
  `outer`, then a use of `inner`, was accepted, and read what the change
  had moved or freed. The compiler now rejects it.
- **`wip fmt`** puts a lambda in braces on the call's line only where the
  whole call fits on that line unbroken, so that formatting a file twice
  gives the same result.

## 0.25.1 - 2026-12-16

- **Built-in type names are reserved everywhere.** The compiler now
  rejects a declaration that takes a built-in type's name (E0206) for
  every kind of type: a struct, an enum, a union, a type alias, a type
  parameter, an opaque C type in an `extern` block, and an interface.
  Before, an interface or an opaque C type could take such a name, and
  the declaration was silently ignored because the built-in type was
  found first. The reserved names now include `ptr`, `Slots` and `Self`,
  which the compiler resolves before looking at any declaration. A
  variable, function or constant can still use these names. **Breaking:**
  a program that declares a type with one of these names, such as a
  `struct Slots` it only ever constructs, must rename it.
- **`wip bindgen` renames C types that clash with built-in names.** A C
  type named like a built-in type, such as `struct str` or `struct ptr`,
  is declared with a `_` after its name (`str_`, `ptr_`), the same way
  bindgen already renamed keywords. Before, the generated binding did not
  compile.
- **Documentation.** The README, the examples' READMEs, the language
  reference, the grammar, `CONTRIBUTING.md`, the editors' READMEs and
  this changelog are rewritten as conventional technical documentation,
  addressed to you and using familiar terms. No rule changed. The
  rewrite corrected the facts that had gone stale:
  - an `if` can mix its two forms; only `then {` is rejected;
  - packages are fetched from git repositories, and `mir` and `fix` fetch
    them too;
  - the grammar now matches the parser in seven places, including
    `IDENT {` as a call with a list in braces, `extern union`, the
    non-ASCII characters allowed in character literals and text blocks,
    and the postfix `?` and `.0` in the precedence table;
  - page 11 describes how `wip bindgen` renames names.

## 0.25.0 - 2026-12-11

- **Deferred checking of lambda and variant arguments.** In a call to a
  generic function, a lambda argument whose parameter types name a type
  argument that nothing has inferred yet is now checked after the other
  arguments. A `.Variant` passed where a function is expected is looked up
  in that function's return type. As a result,
  `after((_) => .Ignored) { () => 3 }` and `after(.Saved) { () => ... }`
  now compile; the compiler rejected both before.
- **Package sources in a directory of their own.** `@sourceDir("src")` in
  `package.wip` makes `src/` the package's root module. A package that
  does not declare it keeps the layout it had before. Paths for `@files`,
  the app's icon, embedded files, the built program and the tests'
  directory stay relative to the directory that holds `package.wip`. The
  compiler rejects a wrong `@sourceDir`, or a `.wip` file next to
  `package.wip` when `@sourceDir` is declared, each with its own message.
  A file among the sources finds its package as the nearest `package.wip`
  above it that names their directory. The language server treats a file
  outside the sources as a program of its own.
- **A variant passed where `never` is expected is rejected.** Passing
  `.Start` where `never` was expected used to be skipped over, and the
  compiler then panicked. It is now an error, since `never` has no values.
  If an implementation left out an interface's associated type (a type
  each implementation chooses) whose default is `never`, the note says so.
- **`wip fmt` keeps a comment before the single statement of a loop, an
  arm or a guard.** A comment on its own line after `do`, `=>` or a
  guard's `else` used to be moved into the statement or lost. A loop with
  such a comment was also rejected, because it formatted differently on
  each run. Each comment now stays above its statement, as it already did
  after `then`.
- **The gate passes on Windows again.** Its check that a local package
  takes precedence over a remote one expected the local package's path
  written with `/`. `wip package resolve` writes the path in the system's
  own form, `..\tui` on Windows, so the check failed on CI's Windows
  runners.

## 0.24.0 - 2026-12-07

**Trailing arguments in braces.** A function can declare a parameter in a
second parameter list, and a call passes that argument in braces after
its parentheses. The parameter's type determines what the braces hold: a
list's elements, one lambda, or one value.

```wip
column(gap: 8) {
    text("Today")
    val count = items.len()
    text("\(count) items")
    for item in items do
        yield text(item.name)
}
names.lock() { (all) => all.push(name) }
future::each(cells) { (cell) =>
    cell *= 2
}
floating(attachTo: 7) { menu }
```

- **The second parameter list.** In
  `fn column(gap: i64 = 0)(children: Vec<Node>)`, the second list holds
  exactly one parameter, of any type. A call passes it in braces after its
  `)`, or directly after the function's name when there are no other
  arguments: `row { a, b }`. When you call the function as a value, you
  pass every argument in its parentheses. The compiler rejects an empty
  second list, two parameters, an implicit parameter, `...` and a second
  list on a C function (E0509). It also rejects a second pair of
  parentheses after a call that passes nothing to the parameter,
  `column(gap: 8)(rows)`, with a fix that passes it by name in the first
  pair (E0513). An interface's method can declare a second list, and its
  implementations declare the same. Signature help and hover show the call
  as you write it.
- **A list's elements.** For a parameter of type `Vec`, `own<[T]>`, an
  array, or an `Option` of one of these, the braces hold the elements of a
  list literal: one per line, or separated by `,` on one line, with `for`,
  `if` and blocks that yield among them. `{}` is the empty list. A `val`
  line names a value for the lines below it, evaluated in its place; the
  compiler rejects any other statement there (E0506). It also rejects
  braces in a condition that are followed by `.` on the same line, with a
  fix that puts the call in parentheses (E0511).
- **One lambda.** For a parameter of function type, or an `Option` of
  one, the braces hold a lambda. Its head ends the line of the opening
  brace, `{ (cell) =>`, and the rest of the braces is its body; on one
  line you write `{ (n) => n * 2 }`. `return` and `?` leave the lambda.
  The compiler rejects the lambda's own braces, a named function, empty
  braces and two lambdas (E0514). You pass a named function in the
  parentheses.
- **One value.** For any other type, including a type parameter, the
  braces hold `val` lines followed by one expression, an `if` with an
  `else`, or a `match`. The compiler rejects two values, no value, a
  `for`, and an `if` without `else` (E0514). For an `Option` parameter,
  the value becomes its `.Some`.
- **One spelling.** The compiler rejects a list literal, a lambda or a
  single value written in the parentheses for that parameter, with a fix
  that moves it into the braces (E0508), so `wip fix` updates a program's
  calls.
- **Formatting and editors.** `wip fmt` writes the braces on the call's
  line, puts a lambda or a value on one line when it fits, and keeps a
  method's `()` before the braces, `menu.add() { ... }`, which it used to
  drop. The tree-sitter grammar, Neovim's and Zed's parse every form.

**The language**

- **A function returning a known enum can be named by its variant.** Where
  a function returning `TimerAction` is expected, `.Settings` means
  `TimerAction::Settings`. The compiler warns about the lambda it
  replaces, `(action) => .Settings(action:)` (E0478). A path can begin
  with a variant, `.Editing?.draft`, where a place of the enum type itself
  is expected.
- **An implementation can omit an implicit parameter its body does not
  use.** Calls through the interface still pass what they passed before.
  If the body names the implicit, the compiler tells you to declare it.
- **`@target` before an import or a type alias.** Two imports of one
  name, each for its own system, bind the current system's module once.
  The fix for an unused import removes its `@target` too.
- **A reference to a variable that C owns borrows it,** as a reference to
  a local borrows the local. Passing the variable as `&var`, or writing
  it, while the reference is still in use is rejected at the later use
  (E0436). Before, this was checked only within one call's arguments.
- **Defaults for associated types.** A type that an implementation
  chooses can have a default, `interface Shows<type Action: Clone = never>`,
  which an implementation that leaves it out takes. A constraint that
  leaves it out still accepts any type. If a method was written for
  another type where the implementation left the type out, the compiler
  tells you that the implementation took the default.
- **A method that no value can reach can be left out.** An implementation
  need not write a method with a parameter whose type, once the
  implementation's types are substituted, is `never` or an enum with no
  variants: `extend Still: Shows<never>` writes no `perform`. The compiler
  warns about such a method written for an empty enum (E0512), and
  `wip fix` removes it.
- **The interfaces `never` implements.** `never` implements an interface
  that has a method, with nothing written, when each method without a
  default takes `self` or a `Self`; its associated types are `never`. If
  you pass `never` where a bound has a static method without a default, or
  where the bound is an interface with no methods, the compiler rejects it
  (E0342). Before, `never` satisfied every bound, and the compiler
  panicked on some.
- **A `for` over a list of function values** binds each by copy. The
  compiler used to panic on it.
- **A call through a `&dyn` matches its arguments as a direct call
  does.** A call that left a parameter to its default made the compiler
  panic, and a named argument was checked against the parameter in its
  position.
- **Iterating by reference cannot iterate over function values.**
  `for (i, f) in fns.indexed()`, `forwards()` and `backwards()` lend each
  element, and on function values they called garbage, since a reference
  to a function value was read as a closure. The compiler now rejects them
  (E0450), and a call of their `next` too. `for f in fns` and
  `fns.copies()` iterate over function values by copy.

**The library**

- **Scoped and parallel APIs take their lambda in braces.** This covers
  `Mutex.lock`, `future::each` and `map`, `Pool.each` and `map`, and
  `Future::run`. **Breaking:** the compiler rejects a lambda written in
  their parentheses, and `wip fix` moves it into the braces (E0508). You
  still pass a named function in the parentheses.
- **Long renames on Windows.** On Windows, renaming to a name longer than
  127 UTF-16 code units, or with a character past U+00FF, no longer stops
  the program. It used to, as every full temporary path the compiler moves
  its builds to did.
- **Two `Signals` of one signal can end in either order.** The number of
  `Signals` catching each signal is counted for the whole process, and the
  last one to end restores the signal to how it was before the first.
  When they ended out of order, macOS left the signal set to end the
  program while the other still caught it, and Linux let it through.

## 0.23.0 - 2026-12-06

**Packages from git repositories.** `@depends` can name a repository as
well as a directory, and a lock file records which commit of each a
program builds with.

- **Git dependencies.**
  `@depends("tui", git = "https://...", version = "0.3.0")` accepts 0.3.0
  or any later version of the same line, read from the repository's tags:
  `v0.3.0`, or `wip-tui/v0.3.0` with `dir = "wip-tui"` for a package in a
  directory of the repository. `rev = "4f2a9c1"` names a commit instead.
  The compiler rejects a branch.
- **Resolving versions.** `wip package resolve` chooses the highest of the
  minimum versions that the manifests ask for, reading only the manifests
  of the versions named. It writes its choices to `package.lock`, next to
  the program's `package.wip`: one line per package, with its commit and
  the hash of its files. Two lines of one package, or a commit alongside
  anything else, is an error that names each package that asked. A commit
  that one of the program's own packages asks for is the one every package
  uses.
- **Builds fetch what the lock names.** A build fetches what the lock
  names and wip's cache does not hold, using your own `git`, and checks
  each commit's hash. A build never chooses a version or writes the lock.
  If the lock no longer agrees with the manifests, the build fails with an
  error that tells you to run `wip package resolve`. `--offline` fetches
  nothing, and the language server never fetches.
- **`wip package add`, `update` and `list`.** `add` writes a `@depends` on
  the latest tagged version, or on `--version`, and resolves. `update`
  raises a version to the latest of its line. `list` shows each package,
  its version, where it comes from, and which package asked for what.
- **Local packages and fetched paths.** A package of the program's own,
  reached by `path`, takes the place of a remote package of the same name,
  and a fetched package's paths stay inside its repository. Nothing in a
  package runs when it is fetched or resolved. Its files are exactly the
  bytes of its commit, so they hash the same on every system.
- **The oldest compatible `wip`.** `@wip("0.23")` declares the oldest wip
  that a package compiles with. An older wip stops at the manifest rather
  than at a line of the package's code.
- **The cache** keeps a clone of each repository and the files of each
  commit. `wip cache trim` removes what no build has used for a week.

**The language**

- **`&var` is removed from the grammar.** 0.22.0 rejected it where the
  checker saw it. Now the parser reads `&` and rejects the `var` after it
  (E0494), with a fix that removes it.
- **Temporaries in an `if` branch or a `match` arm.** A temporary that a
  branch of an `if` or an arm of a `match` creates now lives to the end of
  its statement, as every temporary does. A view of it that the branch
  produces can be read in full after the branches join:
  `shown(if loud then "say \(name)".toStr() else name.toStr())`. Before,
  the temporary was freed when the branch ended, and the program read
  freed memory.

**The library**

- **On Windows, `fs::rename` replaces a file that another program has
  open,** as on Unix. A directory watcher or a virus scanner may hold a
  file open for a moment, so writing a file next to its destination and
  moving it there failed now and then.

## 0.22.0 - 2026-12-06

**Arguments are written bare.** A parameter's type declares how a call
borrows its argument, and the caller writes the argument without a
marker.

- **A place passed to a reference parameter** is borrowed as the parameter
  declares. A place is a variable, a field, an element, or what a
  reference points to. With `bump(value: &var i64)`, `bump(count)` passes
  `count` as a mutable reference, and with `show(node: &Node)`,
  `show(node)` passes it as a shared reference. You pass a name, `self`, a
  field, an element and a range of elements as themselves, and also a
  call's return value, whether the call creates a value or lends a place.
  An editor shows `var` before each argument that a call writes, and on
  hover names the parameter that the argument is passed to.
- **`&` or `&var` before such an argument is rejected** (E0494), since the
  parameter's type already declares it, and so is **`&` before a call's
  return value** (E0493). `wip fix` removes each. `&` remains the operator
  that creates a reference value where one is stored or passed as a value:
  a `val` that holds one, a view's field, a variant's payload, and an
  argument of a parameter declared `T`, as in `kept.push(&node)`, which
  gives a `Vec<&Node>` its element.
- **A place passed twice in one call** is reported with the parameters it
  is passed to: `x` is lent to `a: &var Node` and to `b: &Node`.

**A C pointer declares whether C writes through it.** `ptr<T>` is C's
`const T *`, and `ptr<var T>` is its `T *`.

- **`ptr<T>` changes meaning.** It used to be any C pointer. It is now a
  pointer that C reads through, and a program can no longer write through
  it: the compiler rejects `p[i] = x` and writing a field through it
  (E0304), with a fix that declares it `ptr<var T>`. Your own code
  that writes through a `ptr<T>`, or passes one to C where
  C writes, declares `var` wherever C's header has no `const`: `malloc`
  returns a `ptr<var u8>`, and a callback's user data is a
  `ptr<var void>`. A `ptr<var T>` converts to `ptr<T>` where one is
  expected; the other direction needs a cast. You write no `var` before an
  opaque type, which only C reads and writes.
- **A typed C pointer parameter takes a place bare,** as a reference
  parameter does: with `info: ptr<var Stat>`, `stat(path, info)` passes
  `info` for C to write. `&` remains in three cases: where the pointer
  says nothing of its target's type (a `ptr<void>` or a `ptr<var void>`),
  at a C struct's field, and for a pointer to a type other than the
  place's. There, the pointer's type declares whether C writes. The
  compiler rejects a `&var` that repeats it (E0494), and a `&var` passed
  to a pointer declared without `var` (E0495), since C only reads through
  that pointer.
- **`pointerToVar`** joins `pointerTo`. It returns the elements of a slice
  the caller may write as a pointer that C writes through.
- **`wip bindgen` reads C's `const`.** A pointer the header declares
  `const` becomes a `ptr<T>`, and any other a `ptr<var T>`. A pointer to a
  type that the binding leaves opaque has no `var`.

**The language**

- **A constant whose type names it as a length,** `val N: [i64; N] =
  [1]`, is reported as a cycle. Before, the compiler accepted it and the
  build failed.
- **A template whose `pushLiteral` takes a type other than `str`** is
  rejected for it. Before, its literal's text was checked as the template
  again, until the compiler ran out of stack.

**The tools**

- **`--emit llvm-ir` and `llvm-bc`** write the table of names that a
  `Location` refers to by number, so their output links on its own, as a
  build's own parts do.

## 0.21.0 - 2026-12-05

**The language**

- **A value converted, then wrapped as the success.** Where an `Option<T>`
  or a `Result<T, E>` is expected, a value that would be converted to a
  `T` where a `T` is expected is now converted and then wrapped. This
  covers a literal or any text copied into a `String`, a named function
  turned into a closure (owned or lent), and an integer widened. With
  `text: Option<String>`, `Dragged(text: "Tea")` is `.Some("Tea")`. The
  compiler rejected each of these before.
- **Explicit type arguments on a type's function.** You write the
  function's own type arguments after its name:
  `Keymap::readFor<TodoAction>(text)`. The type's type arguments are
  inferred, from the arguments or from what is expected. Before, you could
  not call a function whose own type parameter nothing infers.
- **An `Option` compared with a variable that owns memory.**
  `found() == spot` now borrows the variable for the comparison, so it is
  still usable afterward. The compiler used to reject it (E0303).
- **A lent closure captures the parts it names.** A callback that reaches
  a variable only through fields, `self.handlers[row].rules`, captures
  those parts, each by a reference of its own, so `&var self.view` can be
  passed to the same call. A variable named whole is captured whole, and
  an owned closure and a generator still capture whole variables.
- **A string literal takes the type of the part beside it, even when
  written first.** `if saving then "Saving" else "Saves: \(n)"` is a
  `String`, as it already was with the branches in the other order. Among
  an `if`'s branches, a `match`'s arms or an array's elements, a literal
  waits for a part that determines its type. A `String` read through a
  reference determines nothing, since it cannot be moved out from there:
  the literal stays a `str`, and the compiler reports the `String`.
- **A field's default can leave out a defaulted argument.** The compiler
  used to reject `width: Size = .fit()`, and an interpolation as a
  default, because fields' defaults were checked before any parameter's.
- **A lending pair's result borrows only its argument,** not the pair or
  the list the pair was taken from. A generic view is now lent through the
  pairs that a parameter holds in its fields, its variants and its
  collections, as a concrete view already was.
- **Expressions that never finish.** The compiler rejects a lend of an
  expression that never finishes, `lend { lend bag.items[0] }`; the build
  used to panic. An operand that never finishes, `1 + panic("x")` or
  `a[{ return }] = 1`, now leaves the rest of its expression unreachable;
  here too the build used to panic. A call argument that never finishes
  makes no call, and an array element that never finishes takes the other
  elements' type. An interpolation hole that never finishes ends the
  function when it is reached; before, the hole was skipped and the
  program went on.

**Warnings**

- **E0490: a cast to the same type.** The compiler warns about `as`
  converting a value to the type it already has, and `wip fix` removes it,
  with the parentheses that held it alone. A cast is kept where the value
  may have another type on another target: C's `long` or an alias of it,
  an alias that each target declares its own way, a generic call's return
  value, a block, or a branch.
- **E0491: a redundant `toString()`.** The compiler warns about a string
  literal's `toString()` where a `String`, or an `Option` or a `Result` of
  one, is expected, and `wip fix` removes it.
- **E0492: an ambiguous variant name.** The compiler warns about `.None`,
  `.Some`, `.Ok` or `.Err` where an `Option` or a `Result` of a type with
  a variant of that name is expected. The wrapper's own variant is used,
  as before. The warning offers both spellings, `Option::None` and
  `Radius::None`, and applies neither.

**The tools**

- **`wip run` rebuilds only on a real change.** While it waits for a
  failed program to change, `wip run` rebuilds it only if a file or
  directory it watches has different contents. A notification of a write
  that changed nothing, or one that Windows delivers late, no longer
  triggers a rebuild. It also no longer mistakes the library's files for
  the program's when you name the program from its own directory.
- **A Windows program's main thread** reserves 8 MB of stack, as on macOS
  and Linux; the linker used to give it 1 MB. A program can now recurse as
  deeply there as elsewhere.
- **`wip bindgen`** writes an enumeration's constants without the warnings
  the compiler now gives.
- **Error messages.** Where a diagnostic's help shows where type
  arguments go, it writes each omitted one as `...`.

## 0.20.0 - 2026-12-04

**Places as values.** A function value can lend a place, so a control, a
form or a view can store which field it changes, and change it later in
the state it is given.

- **Function types that lend.** `(s: &var Settings) => &var bool` lends a
  place inside its one reference argument, and a call of it is a place
  that you can read, write and lend on. A projection (a function that
  lends a place) that takes one reference is a value of this type, by its
  name or as `Type::name`, and so is a lambda whose body lends,
  `(s) => lend s.darkMode`. A projection of two references is not (E0208),
  since only its body determines which argument the place is in.
- **Field paths.** Where such a function is expected, `.darkMode` or
  `.items[at].done` is shorthand for that lambda, with the same leading
  dot as `.Some`. An index other than a name or a literal is evaluated
  once, where the path is written, and stored, so both halves name the
  same element. A path that stores an index is an owned closure,
  `own .items[at].done`. With nothing expected, the compiler rejects a
  path (E0315). It also rejects a path that stores an index where a plain
  function or a lent closure is expected (E0350).
- **Both halves.** `lend (s: &S) => &T` is a lending pair: you call it
  with a `&` to read and with a `&var` to write, as you do a `lend fn`. A
  `lend fn`, a path and a lambda that lends are all values of it.
- **A place that may not be there.** `lend (s: &S) => Option<&T>`
  produces a view or nothing when read. When written, it lends the place
  to a function and returns whether the place was there. A path marks with
  `?` where it may end: `.palette?.chosen`, `.mode.Editing?.draft`, and
  `.documents[id]?`, an element looked up by the container's `get`. A
  lambda that lends through such a chain is a value of this type too.
- **Passing paths on and joining them.** In a body that lends, a call of a
  lending value lends from the argument it is given, so a projection can
  pass a path on, and two paths can be joined:
  `own (a: &A) => lend inner(&outer(&a))`.
- **Path types inferred from their steps.** A path passed to a generic
  function waits for the other arguments. If they determine what the path
  is a path of, its steps determine the type of its place, so
  `shown(&screen, .rows[1], show)` needs no explicit type argument.
- **`x[k]?` in any expression** means `x.get(k)?`: the element if the key
  finds one, and if it finds none, the function returns early with
  nothing. `people[&key]?.nickname?.len()` chains lookups as fields chain.
  `?` on a place behind a reference now lends what it holds, where the
  compiler rejected it as a move, and it works through a reference to an
  `Option`.

**The language**

- **An owned closure that captures nothing needs no `own`.**
  `Future::run(() => 6 * 7)`, and a path that stores no index, are owned
  closures as written, and allocate nothing. `own` before one is a
  warning, E0489, which `wip fix` removes. You still write `own` before a
  lambda that captures, since what it captures moves to the heap.
- **Mutable owned closures.** `own<var (...) => R>` is an owned closure
  that changes what it captured, which persists from one call to the next:
  a count, a list moved into it, a thread's state. You can call it only
  through a place that can be written, so the compiler rejects calling one
  held in a `val` (E0412), and you can lend it only as a
  `&var (...) => R`. An owned closure that only reads, and a named
  function, can be passed where one is expected.
- **An owned closure copies plain data that it names through a
  reference.** A `for` binding, a `match` or `is` binding, or a `&`
  parameter holding a number, an enum or a struct of them is copied when
  the closure is created. The compiler used to reject this (E0350), and
  you had to copy the value into a local first. The compiler still rejects
  a `String` or a slice, and a write to the copy.
- **`package` visibility.** An item, a method or a field declared
  `package` is visible to every module of its package and to no other
  package. A field has separate read and write levels: `package`,
  `package var` and `pub package var`. `package` is a keyword only where an
  item or a field begins, so you can still name something `package`.
  **Breaking:** a directory named `internal` is an ordinary module again,
  and what it kept to its package now declares `package`.
- **Modules of one package can import each other in a cycle,** since a
  program is checked and compiled as a whole; packages still cannot. A
  module refers to its package's root by the package's name,
  `import engine::{version}`, as a dependent does. The compiler rejects a
  module directory named like its package at the import, and a package
  named `std` or `package` when it reads `package.wip`.
- **The prelude's private items are in no program's scope.** Only its
  `pub` items are, so a program can declare a name that the prelude uses
  internally. **Breaking** for a program that called one of the prelude's
  private helpers (E0203).
- **A struct whose fields are all visible to another module can be built
  there,** with a literal, and copied with fields changed,
  `Rect(x: 5, ..rect)`. `pub` and `pub var` determine what can be done to
  it afterward. A struct with a field that another module cannot see is
  still built only by its own module (E0210).
- **A `@comptime` constant can own memory:** a `Vec`, a `String`, a `Map`,
  an `own` and values made of them. The value is stored once, as its code
  built it, in memory that nothing writes, so a file embedded and parsed at
  compile time is what the program uses. Each use is the place behind a
  `&`: the compiler rejects moving it (E0405) and writing it (E0412), and
  `.clone()` makes a value you can change. The compiler rejects a pointer,
  a function value, a `dyn` and an `Atomic` at the constant (E0423).
- **A bound on an associated type is relied on.**
  `interface Shelf<type Book: Clone>` is checked where each implementation
  chooses `Book`, as before. It is now also known wherever `S::Book` is
  read or a parameter pins it, so generic code can clone one without
  stating the bound again. The prelude declares
  `IntoIterator<type Iter: Iterator>`, so the compiler rejects a type that
  returns something else where that type declares it.
- **The expected type passes through a method that returns its receiver's
  type.** A builder chain, `row(children: [button(onPress: .Add)]).key(id)`,
  takes its type arguments from what is expected of the whole chain,
  through as many such methods as it has.
- **The address of a C variable.** `&name` of a variable that an extern
  block declares without `@header` is its symbol's address, a `&T` that
  lives as long as the program, and `&var name` lends a `var`. A variable
  behind its own `@header` may be a macro and has no address (E0432), and
  the compiler rejects `&var` of a `val` (E0412). A variable of an
  `extern struct` or union is read and written whole; the backend used to
  panic.
- **A constant is computed to what the program would compute.** The
  compiler rejects arithmetic whose result its type cannot hold, such as
  `LAST + 10` where `LAST` is a `u8` 250, where it is written (E0310); it
  used to wrap. `+%`, `-%` and `*%` still wrap. `as` keeps a negative
  number negative and clamps a float converted to an integer at the type's
  limits, and an `f32` is rounded at each step. **Breaking** for a
  constant that relied on the wrap.
- **A value is at most 4 GiB.** The compiler rejects an array or a struct
  larger than that where a value of it appears, and also `c::sizeOf`,
  `alignOf` or `offsetOf` of its type (E0372). The backend used to panic
  or return a wrong size. A length past the largest `i64` is rejected
  where it is written (E0310).
- **A buffer and an array of a parameter's length match as slices.** A
  slice pattern matches an `own<[T]>` found as a field of a variant or a
  struct, and a `[T; N]` whose `N` is a parameter, in a `match` that
  covers every length. The compiler rejected each before (E0313).
- **E0469 warns about a wrapper written in full,** `Option::Some(value)`
  or `Result::Ok(value)`, where the expected type already determines it,
  as it warned about `.Some(value)`. `wip fix` writes the value alone. The
  warning holds back where the value alone would begin a line with `.`.
- **A `main` exported to C is C's own function,** which a library can
  export, not the program's entry point. The compiler rejects building a
  program whose only `main` is exported (E0318). `wip check` and the
  editor now report what is wrong with a program's `main`; before, only a
  build did.

**The library**

- **`Location` is plain data:** it is `copy`, `Eq` and `Hash`, so you can
  store it in a struct, a `Vec` or a map's key. A struct holding one used
  to be rejected. **Breaking:** its file and function are methods,
  `at.file()` and `at.function()`. They are numbers into the program's
  table of names, so only the compiler creates a `Location` (a literal is
  E0210), and a `Location` written out names nothing in another program.
  Its text and a panic's location are unchanged.
- **`DEBUG_BUILD` and `RELEASE_BUILD`** are prelude `bool`s that state
  whether the build is a debug build or a `--release` build, for code a
  library keeps for its developer. The compiler sets them, as it sets
  `SANITIZER`, and rejects a `--define` that names any of the three.
- **`std::rerun`.** `rerun::now(kept)` ends a program that `wip run`
  started, with `rerun::RERUN`, 75. `wip run` then rebuilds it from its
  source and runs it with the same arguments, and `rerun::kept()` returns
  what it kept. `rerun::offered()` returns whether `wip run` started the
  program. A build that fails is reported, and `wip run` waits for a file
  of the program to change.
- **`std::editor`.** `editor::show(at)` asks the editor that has the
  program open, through `wip lsp`, to show the location that a `Location`
  names. If no editor has it open, nothing happens.
- **An `Arena` and its `Handle`s can be encoded and decoded.** A handle
  encodes as its slot and generation, and an arena as its slots, free list
  and values. A struct that holds both can therefore derive `Encode` and
  `Decode`, and its handles, once read back, refer to what they referred
  to. An arena that is inconsistent with itself is rejected when it is
  read.
- **`io::IoError::InvalidInput`** is what the system rejects as invalid
  input, C's `EINVAL` and Windows' `ERROR_INVALID_PARAMETER`, which used
  to be `Other`. It is also what the library rejects before asking the
  system: a file copied onto itself, a Unix-domain socket's path that is
  too long, a file time that Windows cannot store. **Breaking:** a `match`
  that names every variant must name this one too.
- **Files.** `File.close()` closes a file and reports whether what was
  written was saved, which a network filesystem may report only at that
  point. `writeFile`, `writeBytes`, `replaceBytes` and `fs::copy` check
  it. `fs::setModified(path, seconds, nanos)` sets a file's last
  modification time, and `fs::makeHardLink(target, at)` creates another
  name for a file.
- **`Stream.waitWritable(duration)`** waits for room to write on a
  nonblocking connection, as `waitReadable` waits for something to read.
- **`char.presentsAsEmoji()`** returns whether a character is shown as an
  emoji by default, as Unicode's Emoji_Presentation property states: `🎉`
  is, and `♥` is not.
- **Owned work can change what it moved in.** `Future::run` and
  `Lazy::of` take an `own<var () => T>`, and also accept a closure that
  only reads. `c::lentBack` lends a `&var` closure, so a callback can
  write a result from inside it.
- **Breaking: `future::Pool`'s `each` and `map` change the pool.** A pool
  is therefore held in a `var`, one caller uses it at a time, and a piece
  of work cannot call the pool it runs on (E0413, E0412). Either case used
  to give a thread's slot a second piece of work, and the caller waited
  forever.
- **Input from outside is bounded.** `bytes::decode` rejects a length past
  the bytes left, values nested deeper than `bytes::MOST_NESTED` (512),
  and bytes after the value; crafted input used to make it hang, overflow,
  or run out of stack. A tuple is read only from a sequence of its own
  length. The library rejects a regex that would compile to more than
  `regex::MOST_INSTRUCTIONS` (200000) instructions, or that nests deeper
  than `regex::MOST_NESTED` (250), and matching no longer recurses; a
  nested pattern used to overflow the stack.
- **A `Url` literal cannot be redirected to another server.** A host's
  interpolated value keeps only what a host name may contain; a `\` could
  end the host. A literal of `http`, `https`, `ws`, `wss` or `ftp`, or one
  that begins with `//`, must have a host. If its own text has none, the
  compiler rejects it (E0486); if a value leaves the host empty, it
  panics. A path segment that a value makes `.` or `..` panics at the
  literal. A value after a joined URL never adds to its host or port, and
  never becomes a host after a joined `/`.
- **`Html` links.** If a value wrote any part of a link's scheme, the `:`
  that ends the scheme is written `%3A`, even when that `:` is the
  literal's own, so `"\(s):alert(1)"` cannot create a `javascript:` link.
  SVG's `xlink:href` is treated as a link, and an interpolation hole is
  rejected in what SVG's `<set>` and `<animate...>` elements set.
- **`compress::gunzip`** reads a `.gz` file of several members, such as
  files joined end to end, and `compress` accepts input of 4 GiB or more;
  it used to panic.

**Tools**

- **The cache has a size limit.** A build that wrote to the cache trims it
  at most once an hour. It removes what no build has used for a week,
  then, while the cache is over its limit, what was used longest ago,
  sparing the last hour. The limit is 10 GB, or `WIP_CACHE_SIZE`: a number
  of bytes, a number with `K`, `M` or `G`, or `none`. A value that cannot
  be parsed is an error before the build starts. A trim that runs at the
  same time as a build never makes the build fail.
- **`wip cache`** shows where the cache is, its size and its limit, and
  **`wip cache trim`** trims it immediately and reports how much it
  removed.
- **The cache stores what `clang` produces under what `clang` reads:**
  the `clang`, the flags and the IR, not the `wip` that wrote it. A new
  `wip` therefore compiles only what it writes differently; before, each
  new `wip` compiled every part again. A C object is stored under the
  headers it read, so a header changed and changed back finds it again,
  and `--cpu native` under the processor it names, so a cache that two
  machines share never gives one machine the other's instructions.
- **An edit recompiles only the parts that refer to it.** Each part of a
  debug build declares only what it uses and refers to the program's
  symbols by their own names, and a `Location`'s names are numbered by
  their content. Adding a function or a panic location to one file
  therefore leaves the other parts unchanged.
- **`wip run`** rebuilds a program and runs it again when it exits asking
  to (`std::rerun`). `wip run` and `wip test` no longer collect debug
  information for a program they run once and discard, except a sanitized
  one.
- **The language server** shows the location that a program's
  `editor::show` asks for, in an editor that shows what a server asks it
  to.
- **`--emit llvm-ir,llvm-bc`** writes a program's IR as text and as
  bitcode from one build, and `--emit llvm-bc` no longer needs a `clang`.
- **Each command rejects an option it does not take,** as listed in its
  help, before it runs; `wip fmt --release` and `wip fix --width 80` used
  to be accepted. `wip test --help` lists `--emit objects` and `-o`.
- **`wip fix` restores a program that its fixes broke,** and reports which
  fix broke it. It used to leave the broken rewrite on disk.
- **A diagnostic shows a control character as its escape,** `\u{1b}`, in
  its source lines, file names and messages, so checking someone else's
  code cannot color the terminal, forge output or set the terminal's
  title.
- **`wip bindgen` options and nested types.** `--within DIR` reads a
  library that declares its API across several headers as one, and
  `--package` makes its declarations `package`. A struct or union written
  in place as a field's type is named after its enclosing type and the
  field, `Shape_body`; the enclosing type's name used to be left out. A
  named struct defined inside another is declared, and fields declared
  together share their struct.
- **`wip bindgen`, with breaking changes to function pointers and
  enums.** A function pointer that a C function returns is an `Option`, as
  a field's and a variable's are, since C may return null. An enum is
  bound as the integer type C stores it as, not always `c_int`, so a
  struct that holds one is laid out correctly.
- **`wip bindgen` writes the values C gives.** It now writes:
  - a `static const` by clang's value, where `-1` was written as 1 and
    `1 << 4` as 1;
  - an enumerator past an `i64`;
  - a `#define` number in C's radix, `0755` as 493;
  - a float `#define` computed as C does, or left out with a line that
    says so;
  - a string's `\x` and octal escapes as bytes, and adjacent strings
    joined;
  - a float constant of a `typedef` such as `GLfloat`.
- **`wip bindgen` writes code that compiles.**
  - A function's result type is read past its own parameters, so a
    function that returns a function pointer is not bound as returning
    nothing.
  - A struct named as a keyword is named as it is declared.
  - A macro defined again is written once, and one that is undefined not
    at all.
  - A `-D` value with quotes is escaped.
  - A header's own declarations are identified by the file each is in, so
    a `types.h` no longer binds `<sys/types.h>`.

**Fixes**

The compiler now rejects these programs. It used to accept them, and they
then read freed memory, a stale value or another stack frame:

- A `val` that takes apart a temporary's view,
  `val .Some(first) = names().first() else return`, as it already
  rejected one that binds the view whole (E0437).
- A view read from part of a call's result, `word(&owned).text`, kept past
  a change to what it points into (E0436).
- A `str` read from a C string, `text.toCstring().toStr()`, kept past a
  change to `text` (E0436).
- A view of what an `is` test binds from a temporary, used after the
  block, the loop iteration or the arm in which the test holds (E0436).
- A view of a local stored by a call in a `&var` parameter,
  `into.push(local)`, which reached the caller (E0437).
- A write through one binding of a pattern that replaces what another
  binding refers into, and a closure that writes what a binding or a
  `for` holds while it holds it (E0414).
- A closure that writes what it captured through a binding, a lending
  call, `v[0] = 5`, a `&var dyn` or an iterator it iterates over. The
  compiler treated it as only reading, so a `val` was written (E0412).
- A lambda that lends a place of a captured value through another
  projection, `lend v[0]` of a captured vector (E0418).
- A lent closure stored in an array, chosen by an `if`, a `match` or a
  block, or assigned to a field or an element, then used after what it
  captured was moved or dropped (E0436); and one assigned through a `&var`
  parameter that captured a local (E0437).
- A lent closure that captured a local of a block, used as the value of
  that block, of an `if` or of an arm (E0437). A `break` or a `continue`
  now drops the locals of the blocks it leaves.
- A lent closure created in a loop and used after the iteration that
  created it, which produced what a later iteration captured (E0436).
- A struct or an `Option` holding a lent closure, leaving the function
  that created the closure (E0437).
- A closure that stores one capture in another,
  `() => names.push(name.toStr())`. The variable stored into now borrows
  the stored capture from the point where the closure is created (E0436),
  and a function that lends such a closure must declare it in `keeps`
  (E0449).
- A closure passed to generic code as a reference to a value,
  `cloneOf(&closure)`, or unboxed by generic code from an `own<T>`
  (E0450), and a closure's `clone()` (E0337). Each produced code that
  outlived what the closure captured.
- A tail call whose argument borrows the frame through a reference, a
  view, a `str` or a lent closure stored in a local, and a `@tailrec` call
  of another instance of a generic function, which jumped into code for
  other types (E0421).
- `&var` of a variable that C owns alongside another reference to it in
  the same call (E0413).
- A C function that takes a closure, a function C calls that takes a
  slice, and a variable C owns that is a reference, a slice, a `str` or a
  closure (E0314).
- A field that another module can read but not write, written through a
  `match` binding (E0210).
- Two implementations of an interface whose arguments are the same for
  some choice of the type's parameters, `Conv<T>` beside `Conv<i64>`. The
  compiler silently used one of them (E0340).
- An implementation's method that requires more of its type parameters
  than the interface's method does, or a `static fn` whose first parameter
  differs from the interface's. Each failed in the backend (E0341).
- Type arguments that do not satisfy a constraint naming another
  parameter, `V: Maker<A>`, which failed in the backend (E0342). Some type
  arguments that do satisfy it, and were rejected, are now accepted.

Wrong results:

- A `match` on an `i64`, a `u64` or a wider type compares the whole value;
  `4294967296` used to take the arm of `0`. `fromIndex` returns nothing
  for a number far below zero.
- A slice variable that its index or its loop's body reassigns is read as
  the slice it began with; it used to be read past its end.
- A generic call of an interface's method on an array passes the array to
  the array's own implementation; it used to read a slice's two words as
  one.
- A `return` among the parts of a result,
  `Item(name: n.toString(), count: f()?)`, frees the parts built so far;
  the error used to be written over the half-built value.
- A `for` over a place evaluates its index and bounds once; an index
  computed by a call used to be computed again on each iteration.
- A struct literal evaluates the value after `..` after its named fields,
  in the order they are written.
- A type's `static fn main` is no longer run in place of the program's
  `main`.
- A debug build's check of moves reads only bytes that every value
  writes; an `Option`'s unwritten payload, or padding, used to read as a
  value moved away.
- A debug build's list of live values is locked; values freed on another
  thread used to race on it.

Each of these crashed or hung the compiler, and the language server with
it. Each now compiles or is rejected with an error:

- A parameter's default of a type that the call determines, `.None` of an
  `Option<S::Book>`.
- `f.clone()` of a function value, which returns the value.
- A generator returned by a generic function, named in an error.
- Lending from a field of a generic view's instance in a signature.
- `?` converting into an instance of a generic error type.
- A `destroy` that drops a larger instance of its own type, which was
  checked forever (E0326).
- A constant that asks `malloc` for an absurd size (E0442).
- A tail call after a local, or one that passes an owned parameter on.
- A type of 512 MiB or more, described to a debugger.
- An alias given a type for a length or a length for a type (E0369), a
  `main` whose error type is not text, and a C variable of type `never`.
- A COFF section with more than 65,535 relocations, which a large Windows
  debug build produces.
- In the language server only: references requested at a path that does
  not parse, and a message that is not JSON or has a header with no
  length.

The compiler now accepts these valid programs, which it used to reject:

- A closure lent for reading that captured a `&var` parameter, beside a
  `&` of that parameter: `both(&x, () => x + 1)`.
- A closure that writes through a binding. The binding was then treated
  as stale, and its variable was warned about as never changed, with a
  fix that broke the program.
- A literal built with `..` from what an arm matched, in an `if` or a
  `match` that is the arm's body (E0130).
- `Self` in a parameter's default, `other: Point = Self(x: 5)`.
- A labeled loop at the start of the block of an `if`, a `while` or a
  `for` (E0133).
- A generator as a call's argument, `total(for x in xs do yield x * 10)`.
- A leading-dot path whose first field has a keyword's name, `.when`.
- An integer literal in a pattern as wide as `u128`.
- A `match` on a large array, which took time quadratic in its length,
  and `val [first, ..] = arr else` on an array of a million elements,
  which never finished. `[.., true]` after `[true, ..]` is no longer
  reported as unreachable.
- A missing case is reported as the arm that would match it,
  `(a: false, b: .None)`; the case reported before was rejected when you
  wrote it in.

The parser and the formatter:

- `wip fmt` keeps an `if`'s braces when more of an expression follows it,
  `if c { 1 } else { 2 } + 3`, or when a branch produces a range in a
  bound. It used to write a program that parsed differently, and then
  rejected the file.
- `// wip fmt: off` is recognized after a byte order mark, and a length
  written `1_000` or in hex is printed as written.
- In an extern block, a word other than `fn` where a function begins is
  rejected (E0101); it used to be read as `fn`. A length past 64 bits is
  rejected (E0111); it used to be stored as another number.
- A stray token in an interpolation hole, `"x \(a b) y"`, is reported
  there, and parsing of the literal continues.
- An unexpected character no longer swallows a `?`, `@`, `^`, `~` or `'`
  after it.
- A list of 13,000 comparisons, or a pattern's path of 26,000 segments,
  no longer makes the parser panic.

The language server and the tools:

- Rename and Find References find a label in a literal or a call, a field
  that a struct pattern names, `b.add(1).add(2)`, `value.value`, and an
  `x:` followed by a comment. A new name must lex as one identifier.
- Signature help counts arguments by the lexer's tokens, so a character
  literal such as `','` no longer throws it off.
- `wip fix` removes an unused import's alias along with the import, and
  keeps a list whose loop leaves the function as a list.
- `wip doc` lists an array's methods separately from a slice's.
- A static library that is built again holds only what it is built from
  now; a program used to link the old C object.
- `wip bindgen` is built again for another library home, and `wip debug`
  loads its scripts from a home whose path contains a space.
- `wip test` keeps the build options you give it.

The C boundary:

- The C that the compiler writes, in a wrapper and in a library's header,
  declares a struct's `@packed` and `@align`, its arrays, and the structs
  it contains. A packed struct returned through a wrapper used to be
  written past its end.
- Structs cross to C as clang passes them on x86-64 and on arm64: a packed
  struct, one with an eightbyte of padding, one aligned past eight or to
  sixteen, and a struct of floats that alignment pads.
- `c_long`, `c_ulong` and `c_char` are the target's; every `--target` used
  to get the Mac's.
- A C file beside its module that `@source` names is compiled once; the
  program used to fail to link. An `@include` path above the module is
  rejected, as `@source` and `@prefix` paths are.

The library:

- `fs::copy` of a file onto itself, by another name or through a link, is
  rejected; it used to empty the file. It returns what closing its target
  reports.
- HTTP: a request is sent again only when its kept-alive connection
  returned nothing; a POST that timed out used to reach the server twice.
  A redirect to another server sends none of the caller's `Cookie`,
  `Proxy-Authorization` or `Host` headers. A streamed upload redirected as
  a GET sends no body. A relative `Location` is resolved as a URL
  reference is.
- TLS: on Linux and Windows, a socket that closes before TLS reports this
  as `.ConnectionReset`, not as the end of the body. On Linux, a host that
  looks like an address but is not written in full is rejected, where any
  certificate used to be accepted, and a read keeps to its timeout.
- A program you talk to whose output goes unread is no longer waited for
  forever. When it is dropped, its output is closed, and `wait()` reads
  what is left and waits for the program, not for a program it left
  running. `Command.output()` returns a failed read as the error, and
  `kill` sends nothing to a program that has been waited for.
- `Signals` restores each signal to how it was before it was caught, so a
  program under `nohup` no longer dies of a later hang-up.
- A map's or a set's table is rebuilt at the size of its contents; a table
  with repeated inserts and removals used to grow without bound.
- `Random::floatIn` and `f32In` accept bounds far apart, where they used to
  loop forever, and panic for an infinite bound.
- `path::matches` takes time proportional to the pattern's length times
  the path's; seven stars used to take seconds.
- JSON reads a name written twice as the last one, rejects a number past
  a `u64`, and reads back the keys of `bool`s, floats and large `u64`s that
  it writes.
- A channel's receiver that ends while values are sent drops each value.
  A thread's stack size is rounded to whole pages, which macOS required. A
  reader's timeout past 24.8 days and the shortest `Duration`'s text no
  longer panic. `Utc::at` returns nothing for a year past an `i64` of
  seconds.

Platforms:

- Windows: a batch file's arguments run no command, `"&calc.exe"` among
  them, and an argument with a line break is rejected (`InvalidInput`).
- Windows: `isWithin` and `relative` compare a root as a whole and compare
  names as Windows does; `\\server\shareholders` used to be within
  `\\server\share`. `join` and `clean` treat `\b` and `C:` as Windows
  does.
- Windows: a hidden or system file can be written over, a read-only file
  can be replaced and renamed over, a directory listing that fails
  partway is an error, and a read or write of 2 GiB or more works.
- Windows: a listener on `::` accepts IPv4 connections, as elsewhere. A
  variable set to the empty string reads as set. A timed read on a pipe or
  a console keeps to its time. `embed::textOr` rejects a full path that
  does not exist.
- macOS: a program started with `launch` is waited for, and leaves no
  zombie.

**Tests and tools**

- **The bootstrap installs only a verified compiler.** It puts the
  compiler it builds in place only once its last two stages agree. A
  compiler that failed the comparison used to stay in place and be used
  the next time.
- **The README's example** shows more of the language: errors converted
  by `?`, a `match`, a list that yields, a reference returned with no
  lifetime, and named arguments.

## 0.19.0 - 2026-11-28

**Unicode text segmentation.** The library splits text by the default
rules of Unicode 16:

- **Graphemes.** `graphemes()`, `nextGrapheme(at)` and
  `previousGrapheme(at)` on `str` and `String`, and
  `String.popGrapheme()`, work with grapheme clusters: what a reader sees
  as one character. A cluster can be a letter with its accents, a flag, an
  emoji family, a Hangul syllable written as its jamo, or an Indic
  conjunct. A caret steps over each cluster as a whole, starting from any
  byte.
- **Words.** `wordSegments()` yields each piece of text between two word
  boundaries as a `WordSegment`. It holds the piece's text, where it
  begins, and `isWord`, which tells whether it contains a letter or a
  number of any script. `nextWordBoundary(at)` and
  `previousWordBoundary(at)` move a caret by a word. `can't`, `3.14` and
  `e.g` each count as one word.
- **Line breaks.** `lineBreaks()` yields each position where a line may
  begin, as a `LineBreak`, and tells whether a line must begin there. It
  does not measure text and does not hyphenate.
- All three pass every case of Unicode's own tests, which the library's
  tests read. The types are in `std::text`.

**The language**

- **Owned `dyn` values.** You can write `own<dyn I>` anywhere an `own<T>`
  is allowed. It holds a value of any type that implements `I` on the
  heap, and you can pass it as a `&dyn I`. An `own<T>` converts to one
  where one is expected, as a `&T` converts to a `&dyn`. The compiler
  rejects a type that holds a view, or a type parameter, behind an
  `own<dyn I>` (E0505). The reference's page on interfaces explains when
  to use an enum, a type parameter or an owned `dyn`.

**The library**

- **`Arena.lease(handle)`** takes a value out of an arena as a `Leased`.
  You can borrow its `value` alongside the arena's owner, and `giveBack`
  puts the value back under the same handle. While the value is out, `get`
  and `contains` report it as absent, and iteration and `len` skip it.
  `arena[handle]`, `remove`, a second lease, and dropping a `Leased`
  without giving it back all panic, with a message saying the value is
  out.
- **`queue.waker(token)`** creates an `io::Waker`. Calling its `wake()`
  from any thread makes the queue's wait return an event with that token.
  It uses a kqueue user filter on macOS and iOS, an `eventfd` on Linux,
  and a socket pair over the loopback interface on Windows. Several wakes
  before a wait arrive as one event, and none is lost. A waker that
  outlives its queue does nothing.
- **`time::Timers<T>`** stores values ordered by when each is due. `add`
  returns a `Timer`, `cancel` removes it, `due` removes the values that
  are due, in order, and `untilNext` gives the timeout for any event loop.

**Fixes**

- **`Vec::withCapacity` with a negative count.** It created a vector that
  wrote past its end on its first push. It now panics where the vector is
  created, and the trace names the call.

**Tests and tools**

- **Unicode tables generated in Wip.** `tools/unicode`, a program written
  in Wip, generates the case, width and category tables and the
  segmentation tables from Unicode's data files, which are kept beside it.
  Python scripts previously generated three of them. The tables are the
  same, byte for byte. The gate checks them with the compiler it has just
  built, on every system including Windows. It no longer skips the check
  when Python's Unicode is a different version.
- **The fuzzer** is built as `target/fuzzer`, next to the `target/fuzz`
  directory it works in. It reads a text block's lines without their
  trailing space.
- **The README** follows the usual order: what Wip is and an example, its
  features and status, how to install it, and a quick start. How to build,
  test and check a change is now in `CONTRIBUTING.md`. Every link and
  anchor in a published document resolves.

## 0.18.1 - 2026-11-25

This release fixes what CI found on Windows' new runners, which use
`clang` 22.

- **Lifetime markers written for the `clang` in use.** The backend marks
  each local variable's lifetime for LLVM. `clang` 22 reads these markers
  without their size, and read the sized form only through an upgrade
  that made a module's text and its bitcode behave differently. The
  backend now asks its `clang` once, keeps the answer, and writes the
  markers without their size for 22 and later, and with it for 15 to 21.
  IR written when no `clang` is present (`--emit llvm-ir` or `llvm-bc`),
  or with `WIP_LLVM_LIFETIMES=sized`, can be read by every `clang` from 15
  on.
- **Tests of float parsing.** The tests check each halfway point between
  two floats, and the text one digit to either side of it, against the
  nearest float rather than against C. Windows' C library reads no more
  than 768 digits of a number, and read the text one digit above a halfway
  point as a tie. Wip parsed it correctly. When the halfway point is a
  whole number, the text below it is now one less than it; before, it was
  not.
- **`scripts\verify.ps1`** checks the table of powers of ten, as
  `scripts/verify.sh` does.

## 0.18.0 - 2026-11-24

**Breaking:** the compiler now rejects code that the checker accepted and
the build then compiled incorrectly. An `if` whose value is used, with a
branch that produces no value (empty, or ending in a statement), is a
type mismatch, as a block that produces no value is. The compiler also
rejects `lend lend x` and empty angle brackets, such as `Vec<>` and
`fn f<>()`. A list passed where a `&Vec<T>`, a `&Set<T>` or an `own<…>`
of one is expected stays a list, and the types do not match. A program
nested more than 10,000 levels deep is rejected with E0137, and a
constant table of more than 16,777,216 elements with E0488.

**Sanitizers.** `wip build`, `run` and `test` accept `--sanitize
address`, which stops a program that reads or writes memory it does not
own. That covers access past an end, access after a free, and access to a
variable after its block ends, which every build now reports to LLVM.
They also accept `--sanitize thread`, which reports two threads that
access the same place, one of them writing, with nothing to order the
accesses. A sanitized build compiles its C and links with the backend's
`clang`. The prelude's `SANITIZER` tells which sanitizer a build has.
Windows has neither runtime on arm64, and no thread sanitizer runtime at
all.

**The language**

- **Float formatting and parsing in Wip.** Formatting a float as text and
  parsing a float from text are now written in Wip, replacing C's
  `snprintf` and `strtod`. The text is the same as before, byte for byte:
  `%g` with as many digits as it takes to read the value back, and
  `precision:` as `%.<n>f`. Parsing returns the same nearest float. The
  results are now the same on every system (a negative `NaN` prints as
  `nan` on Linux too), and in a `@comptime` constant, which previously
  could neither format nor parse a float. The compiler reads a program's
  float literals the same way. Parsing is faster than `strtod`.
- **Deeply nested programs compile.** Every phase of the compiler runs on
  a 1 GiB stack. Before, about 600 nested parentheses or 2,000 `else if`s
  overflowed it. A constant whose calls nest more than 10,000 deep stops
  with E0443, which names the ten innermost calls.

**The library**

- **`future::withStack(bytes, body)`** runs `body` on a thread with that
  much stack. A thread that `std::future` starts gets as much stack as the
  thread that starts it, from 8 MB to 1 GiB.
- **`std::tls` on macOS** reads and writes a connection's state in one
  step. Before, the thread that Network.framework calls and the program's
  own thread raced on it.

**Fixes**

- **A match arm's binding** was read and written after its lifetime had
  ended in a release build, when its value was copied out of it, and when
  each alternative of an arm bound it.
- **A struct given a new value after a field was moved out of it** dropped
  its old value as a whole, including the field that had been moved out.
- **A release build of a program with a constant whose debug information
  is a signed number nine bytes long** crashed the compiler.
- **The checker panicked** on a lambda in a top-level `assert`, a `for`
  over a type that leaves out a method of its `Sequence`, a C struct that
  contains itself, a C function with nothing before its `...`, and
  arguments passed in each other's positions with one too many.
- **A buffer of more bytes than an `i64` can count** now reports that it
  is larger than memory can hold, as any allocation that memory cannot
  satisfy does.
- **The formatter** keeps a comment above the single statement of a
  branch, and writes `...` in its place.
- **On Windows,** the backend's `clang` compiles a module's C and C++ when
  `CC` names no compiler. A package that declares `@app`, built as a
  library for iOS, is written as a library.

**Tests**

- **`tests/fuzz`, the checker's fuzzer.** It generates thousands of cases
  of moves, borrows, views, branches and loops. It runs them with every
  value's drop checked, under the sanitizer, in both a debug build and a
  release build. With `--mutate`, it changes every case and example, then
  checks, builds, runs and formats each and queries the language server
  about it. With `--engines`, it computes functions of numbers both at
  compile time and at run time, in both builds. The gate runs a few rounds
  of each.
- **`scripts/sanitized.sh`** builds the compiler with `--sanitize
  address` and runs the gate's checks and the compiler's own tests with
  it. `--ports` also runs each port's tests, and `--threads` runs the
  library's and the compiler's tests with `--sanitize thread`.

## 0.17.4 - 2026-11-18

- **Calling a method through a `&dyn` reached through a reference**, such
  as an element of a `Vec<&dyn T>`, a map's value or a `& &dyn T`
  parameter, crashed the compiler during code generation. The call now
  reads the method table from the `&dyn` it reaches.
- **`Log::toSystem` on Windows** sends its records to the Event Log, under
  the program's name. It used to call `syslog`, which Windows does not
  have, so a program that used it failed to link.
- **`--target all` checks Windows** on arm64 and on x86-64, alongside
  macOS, Linux and iOS. `--help` lists the Windows targets.
- **The reference.** The standard library's page is split into four: the
  prelude and the collections, threads, the system, and connections and
  formats. The table of modules shows where each module is documented.
  Statements that were no longer true are corrected, among them those
  about a `&` stored as a view, a slice and a `&dyn`, and how to install
  Wip. Missing material is added, including the prelude's `Collect`,
  `Template` and `Location`.
- **The README** installs Wip on Windows with one PowerShell block, and
  explains how Windows is checked.
- **CI** checks out with `actions/checkout` v5.

## 0.17.3 - 2026-11-16

- **The character tables' scripts** read and write their files as UTF-8
  with LF line endings on every system. On Windows, where Python opens a
  file in the system's code page, the check of `category.wip` could not
  read it. The tables are the same, byte for byte.

## 0.17.2 - 2026-11-16

- **`scripts\verify.ps1`** writes a step's log even when the step prints
  nothing. A compiler built without a warning left no log, and the check
  for warnings, which reads it, stopped the gate on Windows.
- **CI runs once per version,** on its branch, and not again for its tag,
  which is pushed with the same commit.

## 0.17.1 - 2026-11-16

This release fixes what the first CI run on Windows found. The problems
were in the tests and the reference, not in Wip.

- **Assembly on Windows x86-64** receives its arguments in `rcx` and
  `rdx`, while every other x86-64 system uses `rdi` and `rsi`. The
  reference's example and the gate's choose between them with
  `#if defined(_WIN32)`, as they already choose Apple's leading
  underscore.
- **The gate does not run `nm` on Windows,** where a program's symbols are
  in its PDB, which `nm` cannot read.
- **`scripts\verify.ps1`** reports what `scripts/verify.sh` reports, step
  for step. On Windows, it checks what only Windows compiles: that the
  compiler builds itself without a warning, and `wip fmt`.
  `scripts\bootstrap.ps1 -Kept` reuses the seed's compiler it built
  before, as `bootstrap.sh --kept` does.

## 0.17.0 - 2026-11-15

**Breaking:** `std::http` sends requests to a `Url`, passed by reference,
instead of taking text. A string literal becomes a `Url` where one is
expected, so `http::get("https://…/\(id)")` compiles as before, and its
interpolated values (holes) are now encoded. Text that is not a literal,
such as a variable or a command-line argument, must be parsed first:
`http::get(&Url::parse(&text)?)`. A URL stored in a local variable
declares its type, `val url: Url = "…"`, and is passed by reference,
`Request::get(&url)`. `Request.url()` returns a `&Url`.

**Windows,** on arm64 and x86-64. The compiler runs on Windows, built from
its own seed with only Visual Studio's Build Tools and their Clang
(`scripts\bootstrap.ps1`). It builds programs linked by Microsoft's
linker: `main.exe` with `main.pdb` beside it, or a library, `.lib` or
`.dll`. The standard library runs on Windows' own APIs: files, paths with
either separator, processes, threads, sockets on Winsock, TLS on
SChannel, `http`, the event queue, file watching with
`ReadDirectoryChangesW`, and a panic's trace. The exceptions are
`std::compress`, which needs zlib, which Windows lacks, and `std::users`,
signals and `fork`, which are Unix features. If a program uses something
declared only for another target, the compiler says so. A file named
`name.windows.wip` or `name.unix.wip` is compiled only for that family.
On x86-64, Wip calls C with Microsoft's x64 calling convention: a struct
of one, two, four or eight bytes is passed as an integer of its size, and
any other struct as a pointer to a copy.

**The language**

- **Template literals checked at compile time.** A template may declare
  `static fn refusal(pieces: &[str], joined: &[bool]):
  Option<Refusal>`, which the compiler runs for each literal that builds
  the template. What it rejects is a compile error at the hole, or at the
  byte of the literal's text as written in the source (E0486). `Html` and
  `Xml` declare one, so a hole in a `<script>`, an `on…` attribute or a
  tag is an error where you write it, in the editor too, rather than a
  panic the first time the page is written.
- **Templates can finish what a literal built.** If a template declares
  `move fn finished(): Self`, the literal ends with that call, at the
  literal's position. A `finished` of another shape is rejected with
  E0487.
- **A literal where a `&` of a template is expected** builds a temporary
  template and passes a reference to it.

**The library**

- **`Regex` is a template.** Where a `Regex` is expected, a literal is its
  pattern, checked at compile time. A hole's value is matched as the text
  it is, and a hole holding a `Regex` is inserted as a group. The compiler
  rejects a hole inside a character class, inside braces or after a `\`.
  Also new: `regex::escape` and `Regex::pattern()`.
- **Timed waits, lock attempts, and values created once.**
  `Mutex.lockWhenWithin`, `Receiver.receiveWithin` and
  `Future.pollWithin` wait at most a `Duration`, measured on the monotonic
  clock, which only moves forward. `Mutex.tryLock` takes the lock only if
  no one holds it. `sync::Lazy<T>` is a value created by the first thread
  that asks for it and shared by reference with every thread after.
- **`std::url::Url`** holds a URL's text and its parts, and `Url::parse`
  reads one. `Url` is also a template: each hole of a literal is
  percent-encoded as the part it stands in requires, so a value can never
  add a path segment or a query parameter. A `Url` inserted at the start
  is the base that the rest of the URL extends. `UrlError` says what is
  wrong with a URL and at which byte.

**Examples**

- **`fetch`** parses its URL with `Url::parse`, and reports text that is
  not a URL before it connects.

## 0.16.0 - 2026-11-12

Programs written for 0.15 compile as before: an interpolated literal
builds the same `String` as before wherever no other type is expected.

**The language**

- **Interpolated literals build the expected type.** When a type that
  implements the prelude's new `Template` is expected, the literal's own
  text goes to its `pushLiteral`. Each hole's value goes to its
  `pushValue`, by reference, with the hole's options as named arguments.
  A hole whose value is of the template type itself is joined by
  `pushBuilt`. The type therefore decides what a value becomes inside it:
  a query can bind each value as a parameter, and a page can escape it. A
  literal with no holes also builds a template when one is expected.
  `String` is a template, the one built when no other is expected. The
  compiler rejects, at the hole, an option or a value that its
  `pushValue` does not accept (E0134, E0342).

**The library**

- **HTML and XML, `std::markup`.** `Html` and `Xml` are templates: every
  value written into one is escaped as its position in the page requires,
  with no call to request it. `Html` tracks where each hole is. It escapes
  text and quoted attributes, and writes a link's `:` as `%3A` where it
  would otherwise form a scheme that runs a script. It rejects a hole in a
  `<script>`, a `<style>`, an `on…` attribute, an unquoted value, a tag or
  a comment, with a panic at the hole. An `Html` value is inserted only
  between tags. `Html::joined` and `Html::trusted` handle lists and HTML
  produced by another writer.
- **Secrets, `std::secret`.** `bytes` and `fill` draw from the system's
  generator for secrets. `equal` compares two secrets in a time that does
  not reveal where they differ, and the optimizer is kept from ending it
  early.
- **Digests.** `sha1` and `sha512`, with their incremental `Sha1` and
  `Sha512`, join SHA-256. HMAC is available over each: `hmacSha1`,
  `hmacSha256` and `hmacSha512`.
- **Sorted collections.** `SortedMap` and `SortedSet` provide the
  functions of `Map` and `Set`, kept in the order of their keys, plus
  `first`, `last`, `positionOf` and `within`.
- **Dates.** `Utc::at(year:, month:, day:, …)` rejects a day the month
  does not have. `Utc::parseIso` parses RFC 3339 with any offset. `after`,
  `before` and `since` work as they do on `Instant`. Also new are
  `addDays`, `addMonths`, which keeps a month's end, and `daysSince`.
- **The environment.** `io::setEnv` and `io::unsetEnv` panic if a second
  thread is running, since another thread may be reading the environment.
  `io::environment()` returns every variable.
- **Paths and directory trees.** New are `path::clean`, `relative`,
  `withExtension`, and `matches`, which matches a glob as git does.
  `fs::walk` yields every entry under a directory, with a closure that
  decides which directories to enter.

**The tools**

- **`wip doc`** writes its pages as `Html`.

**Examples**

- **`bookmarks`** builds a page and an RSS feed of bookmarks read from a
  file, as `Html` and `Xml`, including a link that would run a script.

## 0.15.0 - 2026-11-09

Programs written for 0.14 compile as before, except where marked
**breaking**. The compiler's errors say what to write instead, and `wip
fix` writes the rest.

**The language**

- **Shorthand for named arguments.** When a named argument's value is the
  variable of the same name, you write the name once: `Point(x:, y:)`,
  `Log(least:, write:)`. This works in a call, when building a struct or a
  variant, and for `panic`'s `at`. `x: x` is a warning (E0485), and `wip
  fix` rewrites it as `x:`. The fixes that build a struct write the short
  form too.
- **Defaults for closures passed by reference.** A parameter of type
  `&(…) => R` or `&var (…) => R` may default to a lambda that captures
  nothing, or to a function's name. A builder's children parameter, which
  most elements leave empty, can then state that once. The compiler still
  rejects any other default for a reference (E0330).
- **A `dyn` is allowed only behind a reference, wherever you write it.**
  The rule now applies inside a type's arguments, `Vec<own<dyn Shape>>`,
  and in the parts of a function type, as well as in a field, a parameter
  or a return type, and in the type of a local, a constant or a type
  argument. The error points at the `dyn` and suggests what to write
  instead: an enum of the kinds, or a type parameter. **Breaking:** these
  were accepted before (E0344).

**The library**

- **Logging, `std::log`.** A `Log` keeps records at its minimum level or
  above. It writes them to standard error (`Log::toStderr()`), to the
  system log through `syslog` (`Log::toSystem()`), or to a closure of the
  program's own (`Log::to`). `Log::none()` keeps nothing. A function that
  logs takes the program's log as `implicit log: &Log`, and each record
  knows the file and line of the call that made it. One log is shared by
  every thread it is passed to.
- **Iteration with indices.** `values.indexed()`, on a slice, an array
  and a `Vec`, yields a reference to each element with its index.
  `forwards().enumerate()` on a list is a warning (E0482), and `wip fix`
  rewrites it as `indexed()`.
- **The binary format writes each name once.** A field's or a variant's
  name is written in full the first time it appears, and after that as
  the position where it was first written. A list of a thousand records
  therefore spells its field names once. Bytes written by an earlier
  version read as they did.

**The tools**

- **Shorter forms.** `String::of(text)` of a `str` where a `String` is
  expected (E0483) and `Vec::of` of a list written where a `Vec` is
  expected (E0484) are warnings, and `wip fix` removes them.
- **An empty list whose type annotation was rejected** no longer also gets
  an error saying it needs one (E0315).

## 0.14.0 - 2026-11-06

Programs written for 0.13 compile as before, except where marked
**breaking**. The compiler's errors say what to write instead, and `wip
fix` writes most of it.

**The language**

- **One-statement loop bodies after `do`.** A loop whose body is one
  statement writes it after `do`, without braces: `for name in names do`
  with the body on the next line, `while i < n do`, and a list's loop,
  `[for e in elements[1..] do yield analyze(&e)?]`. `do` accepts a call,
  an assignment, a `yield`, a jump, or an `if … then` without an `else`.
  The compiler rejects a loop, an `if` with an `else`, or a `match` after
  it, with a fix that adds the braces. **Breaking:** `do` is a keyword.
- **References passed on with `&`.** A variable that holds a `&T`, passed
  to a call, takes a `&` just as a value the caller owns does:
  `size(&values)`. **Breaking:** the compiler rejects passing it by its
  name alone (E0476), and `wip fix` adds the `&`.
- **`yield` as a branch.** You can write `if c then yield x` and
  `.Some(v) => yield v`. A list that yields where no collection type is
  expected is a `Vec`; `own [ … ]` and `own for` still make a buffer. The
  compiler rejects a value beside a branch that yields, which the
  statement would drop (E0477).
- **List literals for any collection.** You can write
  `val primes: Set<i64> = [2, 3, 5]`, a `Map` of pairs, a `String` of
  characters, or a type of your own that implements `Collect<T>`;
  `T::collect(iterator)` builds each. **Breaking:** `Map::fromPairs` and
  `PriorityQueue::fromPairs` are now `collect`, and `Iterator.toSet()` is
  removed.
- **Variants as functions.** A variant with one field is a function of
  that field: `result.mapErr(HttpError::Io)`, `map(Option::Some)`. **A
  generic function can be passed where a closure is expected,** with its
  type arguments inferred from the closure's type.
- **A struct's fields as a value.** `c::fieldsOf<T>()` returns each
  field's name, its offset, its size and the numbers it is made of, as C
  lays it out. A top-level `assert` can check them at compile time.

**The tools**

- **`wip fmt` puts every one-statement body on the line below its `then`
  or `do`,** followed by a blank line before the next statement. A
  guard's `else` and an `if … else` inside an expression stay on one line.
  Every program is laid out again.
- **Warnings for unused code.** A `var` that nothing writes, a local, a
  binding or a parameter that nothing reads, an import that nothing names,
  and a module's function that nothing calls are warnings, E0470 to
  E0475. A program with errors gets none of these warnings.
- **Shorter forms.** A lambda that only calls a function can be the
  function's name (E0478). A `Vec` declared empty and filled by the loop
  after it can be a list that yields (E0479). A list built only for `sum`,
  `max` or `min` can be a generator (E0480). A loop over a slice or a
  `Vec` that only searches can be `any`, `all` or `find` (E0481).
- **`wip fix` applies all of them,** along with the unused-code warnings
  other than an unused function, and the `&` of E0476. With `--target`, it
  also fixes code for another system. `wip fix` does not offer a fix that
  would remove a comment along with a loop.

**The library**

- **Tuples of four** are encoded and decoded, as tuples of two and three
  are.

**Speed**

- **A generator iterated by a loop no longer checks where it stopped on
  each step** in a release build. `zip` and `chain` written as generators
  are as fast as the library's adapters, or faster.

## 0.13.0 - 2026-11-03

Programs written for 0.12 compile as before, except where marked
**breaking**. The compiler's errors say what to write instead.

**The language**

- **Functions can learn where they were called from.** The prelude's
  `Location` is a position in a program: its file, line, column and
  function. An implicit parameter of that type, `implicit at: Location`,
  receives the location of the call when nothing of that name is in
  scope. A helper that takes one and calls another passes its own along,
  so the location is that of the first call into the chain.
  `panic(message, at: at)` reports that location, so a helper panics at
  the line that called it.
- **Patterns look inside boxes, at any depth.** A box is an `own` value
  on the heap. `.Node(left: .Leaf(n), ..)` matches a node that holds its
  children in `own` fields, and `.Some(.Leaf(n))` matches an
  `Option<own<E>>`, in `match`, `is` and `val … else`. A binding inside a
  box refers to the value where it lies, and `match move` moves it out,
  freeing the box.
- **Bindings from a guard's `is` reach the arm:**
  `.Some(entry) if entry.next is .Some(n) => n + 1`.
- **`match move` of a box** took the value it held and then dropped it
  again, which crashed when the box held a `String`. It now frees the box
  and drops only what the pattern did not take.

**The library**

- **Library checks panic at the caller's line.** `unwrap`, `get`,
  `atLast`, `remove`, `insert`, `copyFrom` and the library's other checks
  panic at the line that called them, with the library's line among the
  calls below it. **Breaking:** a function with an implicit parameter is
  not a value, so these can no longer be passed as one. A lambda that
  calls one, `(o) => o.unwrap()`, can.
- **An element or nothing.** `values.get(index)` returns an element or
  nothing where `values[index]` would panic, on a slice, an array and a
  vector. **A byte of text or nothing:** `text.get(index)` returns the
  byte by value, `line.get(at) == b'/'`.
- **Unboxing.** `unbox(boxed)` takes a value out of its box and frees the
  box.

**The tools**

- **`wip test` runs every test,** each in its own process, so a failure
  ends only that test. The run prints `FAILED` under the test with its
  output and its panic, continues, and names the failed tests at the end.
  With `WIP_CHECK_LEAKS`, a leak fails the test that caused it.
  **Breaking:** the output of a passing test is no longer shown, and tests
  no longer share a process, so a test does not see what another left
  behind.
- **Completion after a leading dot** offers what the expected type has:
  an enum's variants and, in a value, the type's functions that return
  it.
- **Clearer help.** For a `?` in a lambda, the compiler explains that it
  returns from the lambda, not from the enclosing function, and how
  `Result::collect` gathers many values for one `?`. For a value behind a
  reference that cannot be moved, it now suggests a copy. Before, it
  suggested `match move`, which cannot move the value either.

## 0.12.0 - 2026-10-31

Programs written for 0.11 compile as before, except where marked
**breaking**. The compiler's errors say what to write instead.

**The language**

- **Implicit `.Some` and `.Ok`.** A value where an `Option` or a `Result`
  is expected becomes its `.Some` or its `.Ok`: `return found` from a
  function returning `Option<T>`, or `val limit: Option<i64> = 10`. A
  function returning `Result<void, E>` can end with nothing, or with
  `return`. You still write `.None` and `.Err(…)`. A `.Some(…)` or
  `.Ok(…)` that the expected type already implies is a warning, and
  `wip fix` removes it.
- **Integer literals as floats.** An integer literal where a float is
  expected is that float: `Color(r: 255, g: 140, b: 0, a: 255)`,
  `width / 2`, `if held then 1 else 0` of an `f32`, and `[0, 0.5, 1]`.
  The compiler rejects a literal that the float type cannot hold exactly,
  such as `16_777_217` for an `f32`.
- **A type's functions named from the expected type.** You write
  `.name(…)`, as for a variant: `Sizing(width: .grow(), height:
  .fixed(60.0))`, `Mat4::lookAt(eye, look, .unitY())`, `val every:
  Duration = .millis(500)`.
- **Enums whose variants carry no data compare and hash** without
  `@derive(Eq, Hash)`, and can be a map's key as they are. A `@derive`
  that asks for this is a warning that `wip fix` removes. Such an enum
  also has **`name()`**, which returns the name its variant is written
  with, and **`fromName(text)`**, which returns the variant of that name
  or nothing.
- **A box compares, orders, hashes and prints as what it holds,** so a
  recursive type whose children are `own` can derive `Eq`, `Ord`, `Hash`
  and `Text`.
- **A line that starts with `-`** and whose value nothing uses is rejected
  as a line cut short, with a fix that joins it to the line above:
  `total = a` followed by `- b` on the next line computed `a`.
  **Breaking:** such a statement compiled before, and did not subtract.
- **`own f` of a function's name** is rejected, as `&f` is, with a fix
  that removes the `own`. It used to crash the compiler.

**The tools**

- **`wip fix`** makes three more fixes. A byte written as a character
  cast, `'[' as u8`, becomes `b'['`. A `@derive(Clone)` on plain data,
  which clones without it, is removed. So are the wrappers and the
  `@derive`s described above.

**The library**

- **`std::text::Scanner`** reads text from the front by position. It can
  look at the next byte or character, take it, take it only if it is the
  one expected, skip or take characters while a test holds, cut out what
  was read, and compute a line and a column when an error needs one.
  `std::json` reads with it.
- **A vector of plain data is emptied in one step.** `clear`, `truncate`
  and dropping the vector set its length, where they used to touch every
  element.

## 0.11.0 - 2026-10-24

Programs written for 0.10 compile as before, except where marked
**breaking**. The compiler's errors say what to write instead.

**The language**

- **A narrowing conversion that does not fit panics.** `as` between
  integers gives the same number in the new type, or panics with the
  value and the type, `300 does not fit in a u8`, as arithmetic that
  overflows does. The compiler rejects a constant that does not fit where
  it is written. `as%` keeps the low bits, which is what `as` used to do:
  use it to take a byte out of a word, or to read the same bits with the
  other sign. An `as%` of a value the type can hold is a warning whose fix
  writes `as`. **Breaking:** a program that truncates on purpose writes
  `as%`. A narrowing that truncates by mistake now panics where it
  happens, rather than continuing with a wrong number.
- **An `assert` in a generic function's signature,** after its return
  type, states a fact about its type and length parameters:
  `assert(c::sizeOf<C>() <= ROOM)`. The compiler checks it for each set
  of type arguments a call supplies, and reports an error at that call if
  it does not hold.
- **Named generator types.** A function that yields may name the type it
  returns, `fn split(text: str, separator: str): Iterator<str> as Split`.
  A field, a return type or an argument can then use that type.
- **Implicit parameters in generic code.** An implicit parameter's type
  may name the function's type parameters, and those of the type a method
  extends.
- **A generic struct built without its type arguments** infers them from
  the arguments beside it, `written(Writer(scale: 10), draw)`.
- **An `Option` in the space of what it holds.** `Option<&T>`,
  `Option<own<T>>` and an optional function take one pointer, an optional
  `bool` one byte, and an optional `char` four. An `Option<&T>` crosses to
  C as the pointer, null for nothing.
- **A closure as a block.** `c::Block::of(own (…) => …)` makes a block,
  for the callbacks of Apple's systems.
- **Generators run as fast as a loop written out by hand.** A generator
  keeps between calls only what it needs at that point, and is inlined
  where it is iterated.

**The tools**

- **`wip fix`** applies the fixes of the warnings that change no meaning,
  across a tree, round after round: a copy where a move would do, a
  `move` the compiler infers, and a `clone()` of plain data, which is now
  a warning of its own. `--check` writes nothing.

**The library**

- **`madeBy((i) => …)`** makes an array from a function of each index, of
  any element type. Its length and element type come from the expected
  type.
- **`std::text`'s pieces, lines, words and characters are generators:**
  `text::split(t, ",")` and the rest, which the methods `split`, `lines`
  and the like return. `rsplit` is several times faster. **Breaking:**
  `Split::of(t, ",")` and its kind are now `text::split(t, ",")` and the
  like.
- **The library's files for one system** are named for that system, and
  read only for it.

**Fixed**

- **A library module's file named for a system** was read for every
  system.
## 0.10.0 - 2026-10-19

Programs written for 0.9 compile unchanged, except where marked
**breaking**. The compiler's errors tell you what to write instead.

**The language**

- **Type arguments on method calls.** You write a method's type arguments
  after its name, before the call's `(`, as you do for a function:
  `response.json<Vec<i64>>()`. The type a value is expected to have now
  also reaches through `?` and through a method called on it, so
  `val numbers: Vec<i64> = response.json()?` and
  `val numbers: Vec<i64> = json::decode(text).unwrap()` compile, where
  before you had to write the type. **Breaking:** comparisons after a
  field in an argument list, as in `f(a.x < b, c > (d))`, now parse as
  type arguments. The compiler rejects them, with a fix that adds the
  parentheses.

**The library**

- **`std::http`, an HTTP/1.1 client.** It is written in Wip on top of
  `std::net`, and provides:
  - `http::get(url)`, and a `Client` that sends any `Request`, keeps its
    connections open, follows redirects, and stops waiting after its
    timeout;
  - `https` through the system's TLS;
  - gzip, requested and decompressed for you;
  - a body read as it arrives, with `client.open(request)`, so that a
    body larger than memory is never held whole;
  - a body sent from a file or from any `io::Read`, with
    `client.upload(request, &var source)`;
  - JSON in both directions;
  - Unix-domain sockets.
- **`std::tls`.** `TlsStream` is a TLS connection whose server
  certificate the system verifies. It uses OpenSSL 3 on Linux and
  Network.framework on macOS and iOS, with Network.framework's blocks
  laid out in Wip.
- **`std::compress`.** Provides gzip, zlib and raw deflate over the
  system's zlib, either all at once or in pieces through an `Inflater`
  and a `Deflater`.
- **`io::Read` and `io::Write`.** These interfaces cover anything bytes
  are read from or written to: a `File`, standard input, a network
  connection, a child program's input, a response body.
  `io::copy(&var from, &var to)` copies between them. `io::stdout()` and
  `io::stderr()` write in order with `print`. **Breaking:**
  `File.writeBytes` is renamed `writeAll`. Reading a `net::Stream`, and
  writing to it or to a `process::Connected`, now goes through `var`.
  `IoError` gains `InvalidData` and `TimedOut`, and `EPERM` now maps to
  `.Denied`.
- **`std::base64`, `std::hex` and `std::url`.** These encode bytes as
  text. Each has an `encode`, and a `decode` that reports where the text
  is invalid. `std::base64` supports both alphabets, padded or unpadded;
  `std::hex` writes two hexadecimal digits per byte; and `std::url`
  percent-encodes any part of a URL.
- **`digest::crc32` and `digest::adler32`.** Checksums of bytes, with
  `Crc32` and `Adler32` for bytes that arrive in pieces.
- **System services a server needs.** `std::users` looks up a user or a
  group by name or by number. You can read a file's owner, and change
  its owner and mode with `fs::setOwner` and `fs::setMode`. `std::process`
  adds `process::fork`, `newGroup`, `sendToGroup`, `becomeUser`,
  `changeRoot`, `setCurrentDir`, `limit` and `setLimit`.
- **`net::Stream::tcpWithin`.** Opens a connection that gives up after a
  timeout.
- **`future::both`.** **Breaking:** it was called `future::together`.

**Fixed**

- Fixed a drop of a value that was never held: when an `is` test failed
  and a `return` followed, its binding could be dropped. A variable's
  drop flag is now false from the start.
- Fixed passing a `&var dyn` parameter on to another call, as in
  `inner(&var source)`.
- Fixed a release build in parts when a type's interface table named a
  small function that another part held.
- Fixed a program ending unexpectedly: on macOS, writing to a child
  program that had exited ended the writing program if another thread
  was running. On Linux, a TLS write to a server that had gone away
  could do the same.

## 0.9.0 - 2026-10-18

Programs written for 0.8 compile unchanged, except where marked
**breaking**. The compiler's errors tell you what to write instead.

**The language**

- **Ranges as values.** `lo..hi` and `lo..=hi` can appear anywhere an
  expression can. They have the prelude's type `Range<T>`, which is an
  iterator: `(0..4).any((i) => taken[i])`, `(1..=n).sum()`,
  `val counted = 0..n`. A `for` loop counts over a range and a slice
  takes one, as before. The range operator binds more loosely than every
  other operator except assignment.
- **Constants on types.** A `val` declared among a type's members, in a
  struct's or an enum's body or in an `extend` block, is a constant of
  the type. You reach it as `Type::NAME`, as you reach the type's static
  functions. Every integer type has `MIN` and `MAX`, as in `i64::MAX`;
  `f32` and `f64` have `INFINITY`, `NAN`, `MAX`, `MIN` and `EPSILON`. A
  generic type, and a block that implements an interface, cannot hold
  constants (E0370).
- **A module's own names take precedence over the prelude's.** A name
  that a module declares or imports refers to the module's item. You
  reach the prelude's item of that name by its path,
  `std::prelude::Text`. A program can declare its own `Index` or
  `Range`, and the prelude can grow without taking a program's names.
- **`map` on an array returns an array.** `xs.map(f)` on a `[T; N]`
  returns a `[U; N]`. **Breaking:** if you stored the result as a `Vec`,
  write `xs.copies().map(f).toVec()`.

**The library**

- **`std::watch`.** A `Watcher` reports which of the files and
  directories it watches have changed since you last asked. It uses
  FSEvents on macOS and inotify on Linux. Its `descriptor()` is ready
  while a change is waiting.
- **`io::EventQueue`.** A program can wait on many descriptors at once,
  such as a listener, its connections, a watcher or a pipe, each with a
  number of its own, until one is ready or a timeout passes. It uses
  kqueue on macOS and epoll on Linux.
- **`process::Signals`.** Catches Ctrl-C, a request to terminate, the
  terminal going away, Ctrl-\ and a child process exiting, and reports
  each when the program asks. No handler runs at a moment the system
  chooses.
- **`sync::ring<T>(capacity)`.** A ring buffer between two threads, one
  filling it and one draining it, with no waiting, no lock and no
  allocation. An audio callback can receive its work through one.
- **`PriorityQueue<T, P: Ord>`** in `std::collections`. It returns the
  smallest priority first, and equal priorities in the order they were
  pushed.
- **New in `std::fs`.** `writeBytes`; `replaceFile` and `replaceBytes`,
  which replace a file so that a reader, or a program stopped while
  writing, finds either the old file or the new one and never part of
  either; and `TempDir`, a directory among the system's temporary files
  that is removed, with its contents, when the value goes out of scope.
- **Numbers at a byte offset.** `bytes::u32le(&header, 4)` and
  `bytes::putU32le(&var header, 4, size)` read and write each kind of
  number a `bytes::Reader` reads. Each checks its bounds once and compiles
  to one load or one store. A `Reader` now reads through these, and is
  faster.
- **`InlineVec`'s `readInto`.** Passes the space past its contents to a
  read, then holds as many elements as the read filled.

**Faster**

- The optimizer knows that the length of a slice, a text or a vector is
  never negative, so it drops the bounds checks this implies.
- `str.indexOf` and searching for a byte go through C's `memchr`.
- A copy of a few bytes compiles to a load and a store. `std::libc`'s
  `memmove` returns its destination, as C declares it, so the optimizer
  recognizes it.

**Tools**

- **Debug information for every variable in release builds.** A release
  build describes every variable to a debugger, even one whose every use
  the optimizer removed. A value held in pieces may show as it was
  earlier.
- **Type constants and ranges in the tools.** `wip fmt`, completion after
  `Type::`, `wip doc` and the editors' grammar understand a type's
  constants, and the grammar understands a range as a value.

## 0.8.0 - 2026-10-17

Programs written for 0.7 compile unchanged, except where marked
**breaking**. The compiler's errors tell you what to write instead.

**The language**

- **Generics over a length.** A struct, an enum or a function can take
  `val N` among its type parameters: an `i64` known at compile time. It
  can appear anywhere an array's length can, as in `[T; N]`, and in the
  code it is the number each use supplies. A use supplies a number in a
  type, as in `Ring<f32, 4>`, or a constant's name, or leaves it to be
  inferred from an array, as in `total([1, 2, 3])`. A type cannot do
  arithmetic on a length, as in `[T; N + 1]`, and an interface cannot
  take a length. Both are rejected with E0369, which also rejects a
  length where a type is expected, and a type where a length is
  expected. `extend [T; N]` gives every array the methods of an
  interface the module declares.
- **A local initialized with a literal takes its type from its first
  use.** After `var sum = 0.0`, then `sum += sample` with an `f32`
  `sample`, `sum` is an `f32`. So is `side` in
  `val side = if dx >= 0.0 then 1.0 else -1.0` before `side * halfX`.
  The first use decides the type as a literal written there would: an
  operand, an argument, a field, a `return`, a place passed by reference
  to Wip or to C, or an assigned value. If the first use does not decide
  it, the local is `i64` or `f64`, as before. A later use that needs
  another type gets an error saying where the first use was and what to
  write. No program that compiled before changes its meaning.
- **Inference on an operator's left operand.** An expression that takes
  its type from its context now does so on an operator's left, as on its
  right. `(if c then 1.0 else -1.0) * x` and `(1.0) * x`, which the
  compiler rejected, now have `x`'s type.
- **A struct update moves what it owns.** `Name(field: value, ..base)`
  moves out of `base` each field it does not name that owns memory, as
  writing that field out would. Before, it copied only plain data.
  `.Variant(field: value, ..self)` builds a variant from the one that an
  enclosing `match` or `is` matched.
- **A binding that is only read holds its place until its last use,**
  not until the end of its arm or block. After `if node is .Leaf(value)`
  and the last use of `value`, you can assign the place, move it or pass
  it as `&var`.
- **Keywords as field names.** `when`, `then`, `type` and the other
  keywords can name a field wherever a field name is expected: in its
  declaration, after a `.`, in a literal and in a pattern. A derived
  `Decode` reads a format whose keys are keywords.
- **A closure passed to a call borrows less.** The call's result borrows
  only what calling the closure may return, so
  `self.items.find((x) => x.name == name)` borrows `self` and not
  `name`.
- **References chosen by a branch.** You can store a reference that a
  branch chooses in a `val` without writing its type, as you already
  could a single `&place`.
- **Lambdas that return tuples.** A lambda's return type can be a tuple:
  `(n: i64): (i64, i64) => (n, n + 1)`.
- **Guards broken after any operator.** A guard broken after any operator
  continues on its next line. Before, only `&&`, `||` and `|` allowed
  this.

**The library**

- **`InlineVec<T, N>`.** Holds at most `N` values inline, wherever the
  vector itself is stored (in a local, a field or an element), and never
  allocates. It has a `Vec`'s methods except those that would grow it:
  `push` panics when it is full, and `tryPush` returns `false`. It can
  hold values that own memory as well as plain data, and is itself plain
  data when its element type is.
- **Methods that copy elements now clone them.** `filter`, `partition`,
  `min` and `max` on a slice or a `Vec` work for any element type that
  can be cloned, and return clones. Before, they worked only for plain
  data.

**Errors**

- When a method is not found, the error names the methods with similar
  names, not every method of the type.
- Calling `count` on a list tells you it has `len`, and calling `toVec`
  tells you it already is one, with the fix.
- A rejected `..base` in a variant is reported as one error, and the
  values it names are still checked.

**Tools**

- **`wip fmt` and guard chains.** `wip fmt` does not break a guard's
  chain before its dots, where a line that starts with `.` would begin
  the next arm.
- **`wip bindgen` and C fields named like keywords.** `wip bindgen`
  writes such a field under its C name. **Breaking:** a regenerated
  binding names a field `type` where it named it `type_`.
- **iOS.** A program in the simulator is started by a launcher that
  `wip` builds with Xcode. Before, the Mac's shell started it, which an
  iOS 26 simulator rejects.

## 0.7.0 - 2026-10-15

Programs written for 0.6 compile unchanged, except where marked
**breaking**. The compiler's errors tell you what to write instead.

**The language**

- **Patterns can bind variables.** You can write `.Ok(var gpu) =>
  run(&var gpu)` in a `match`, an `is` test or a `for`. Before, you
  copied the part into a `var` on the next line.
- **Methods that empty their receiver.** A method can declare that it
  empties what it is called on: `var fn clear() empties`. After the
  call, the receiver borrows nothing it borrowed before. A list of views
  kept from one line, frame or round to the next can therefore be
  cleared and refilled while what it borrowed changes. The library's
  `clear` on `Vec`, `Deque`, `Map`, `Set` and `Arena`, and `takeAll`,
  declare `empties`.
- **A type borrows what its fields hold.** The compiler works this out
  through the types the fields name: a type argument makes a generic
  type a view only if a field holds a value of that type. A
  `Handle<str>` is plain data, a struct of handles that is generic over a
  GPU borrows nothing, and a body has to name in `keeps` only what it
  actually keeps.
- **`@derive` requires of a type's parameters only what its fields
  need.** The compiler works the requirements out through each field's
  type, instead of requiring every interface of every parameter. A
  `Handle<T>` compares, orders, hashes and prints whatever `T` is, so it
  can be a map key for values that are not comparable. A struct of a
  GPU's handles clones and compares whatever the GPU is. When a use fails
  a derived requirement, the error says which field requires it, and
  hovering over `@derive` shows the requirements.
- **Constants defined by the build.** `@define val EDITOR: bool = true`
  declares a constant that `wip build --define EDITOR=false` sets, and
  you read it like any constant. A branch that a constant condition
  never takes is checked in every build and compiled in none, so a
  release without the editor carries none of its code. Comparisons of
  text fold in a constant, as numbers do: `EDITOR && TARGET_OS != "ios"`
  is known where it is written.
- **Test files have names of their own.** What a `.test.wip` file
  declares is visible only in that file. Two test files of one module
  can each have a `WIDTH` and a `pixel`, and the module's own code never
  sees a test's names. A test file sees everything its module declares,
  and cannot declare any of it again. **Breaking:** a helper that one
  test file uses from another must be marked `pub`, which shares it with
  the module's test files and nothing else. A test file can extend only
  a type that a test file declares (E0338). Two tests of one module
  cannot share a name.
- **Breaking:** the compiler rejects a `for` over `&var c` or `&c`, with
  a fix that removes the borrow. A `for` iterates over a place, and
  writes its elements when the place can be written (E0411).
- A slice read through a reference and passed as a type argument stays
  a reference: `Option::Some(bytes)` with a `&[u8]` is an
  `Option<&[u8]>`.

**Building**

- **iOS.** `wip build`, `wip run` and `wip test` accept
  `--target ios-arm64` and `--target ios-arm64-simulator` on a Mac with
  Xcode. `@target(os = "ios")` and `TARGET_OS == "ios"` mark code for
  iOS. A package that declares `@app(id = …, name = …)` is built into an
  app, signed, and run on a device or on a simulator of that kind.
- **Files a program reads, placed beside it.** A package lists them in
  its `package.wip`, as in `@files("levels")`, and every build puts them
  beside the program. A library's files go under a directory named after
  the library, so a program that uses the engine finds
  `engine/shaders/…` there. A package's code finds its own files with
  `package::besideProgram(path)`. **Breaking:** `@files` cannot name a
  `.wip` file, and a literal path passed to `besideProgram` must be one
  that `@files` names, or a path below one.
- **Release builds in parts.** A release build is optimized in parts, on
  every core. Each part has a copy of what it calls from the others, and
  the result runs as fast as one optimized whole. The linker strips what
  every call inlined. A debug build of the compiler takes 2.0 seconds
  instead of 3.3, and a release build takes a quarter less time.

**Errors**

- A stale borrow (E0436) names the word a signature could have declared,
  `from` on a result or `empties` on a method, and offers to add it.
- When a borrow is missing from a generic call, the error says so,
  instead of saying that its type parameter cannot be inferred.
- A field rejected for what it holds is reported once, not again
  wherever a value of its type is built.

**The library**

- `fs::readBytes` reads a whole file as bytes.
- `Handle` and the arenas derive the interfaces they implement.

**Tools**

- **`wip fmt`** keeps a variant written alone under a statement on its
  own line.
- **The editor** offers a test file's names in that file, and none of
  them in its module's own files.

## 0.6.0 - 2026-10-13

Programs written for 0.5 may need changes where marked **breaking**. The
compiler's errors include the fixes, and this version's `wip fmt` writes
the new forms.

**The language**

- **Chains continue with a `.` at the start of a line,** as in Swift and
  Kotlin: `query()` followed by `.every()` on the next line is one chain.
  A `match` arm, which is read as a pattern before `=>`, is never a
  chain. **Breaking:** the compiler rejects a line that ends with `.`
  (E0113), with a fix that moves the dot. A variant meant as a block's
  value under a statement must be written with its type, as in
  `Option::None`, since a `.None` there would continue the line above
  (E0126, with a fix that writes the type).
- **Each branch of an `if` in its own form.** A branch can be one
  expression after `then` or `else`, or statements in braces, and one
  `if` can mix the two, as a `when`'s arms can:
  `if xs.isEmpty() then return .None else { … }`, `} else 0`, and a
  `match` after `else` without braces around it.
- **List literals take the type expected of them.** `args: [id]` where a
  `Vec` is expected is a `Vec`, and `[]` is an empty one. A list where an
  `own<[T]>` is expected is built on the heap. Text in a `Vec<String>`
  becomes `String`s. Comparing a `Vec` with a list, an array or a slice
  compares their elements and builds nothing: `order == [3, 2, 1]`.
- **Integers widen when nothing is lost.** A `u8` where an `i64` is
  expected, or beside one in an operator, is widened to an `i64`. So are
  the branches of an `if` and the elements of an array, to the type that
  holds them all. `as` is left for conversions that may lose something.
  The compiler warns when an operator computes in a narrow type and the
  result is then widened (E0366), with a fix that widens an operand.
  **Breaking:** the compiler rejects a shift by a constant at least as
  wide as the value (E0367), since the amount is taken modulo the width
  and the shift leaves the value unchanged.
- **Closures that write.** Functions that call a closure one call at a
  time accept a closure that can change what it captures, including
  `self`: `names.map((n) => self.intern(n))`. These are a slice's `map`,
  `fold`, `filter`, `find` and `any`, the same methods of an `Option` and
  a `Result`, and an iterator's consumers. A closure that only reads can
  go where a closure that writes is accepted. A lambda stored in a `val`
  can write what it captures, and holds it until its last use; the
  compiler rejects reading it before then (E0414).
- **Iterator adapters borrow.** `map`, `filter`, `filterMap`, `flatMap`
  and `takeWhile` take a closure passed by reference for reading, and
  the chain is a view of what the closure captured. The closure can
  therefore read a `str`, a reference or `self`:
  `text.split(" ").filter((w) => w.startsWith(prefix))`. **Breaking:**
  the compiler rejects `own` at an adapter, with a fix that removes it.
- **Where an error was made, and the path it took.** In a debug build,
  an error that ends the program, or that is `unwrap`ped, is followed by
  where it was made and each `?` that passed it on, as a panic is
  followed by its calls.
- **Breaking:** a closure that reads, `&(…) => R`, no longer writes
  through a `&var` it captured. This let `future::map` race on `self`.

**The library**

- **Breaking: iteration and lookup methods are named for what they
  do.** The copying iteration is `copies()`, and its iterator is
  `std::iter::Copies` (formerly `walk()` and `Walk`). A position is
  `indexOf` and `lastIndexOf` on every type, including text, `Map` and
  `Set` (formerly `find` and `findLast`). A `Deque`'s `first()` and
  `last()` return references, as a slice's do. `find` returns what it
  finds.
- The functions that take a closure that writes are `@inline`, so the
  closure costs what the loop it replaces costs. An `@inline` function is
  not a value, so you pass `Option::map` as a lambda.

**Tools**

- **`wip fmt`** writes each branch of an `if` in its form, and a long
  chain with a `.` at the start of each line.
- **The reference** has a glossary and a one-page cheat sheet.
- **The compiler and the library** are written with all of the above:
  list literals for vectors, closures for loops, and none of the casts
  and `own`s that are no longer needed.

## 0.5.0 - 2026-10-13

Programs written for 0.4 compile unchanged. Where they write a `move`
that is now inferred, a warning says so, with a fix that removes it.

**The language**

- **A value that owns memory moves when it is used as a value:** as an
  argument, a field, a `return` value or an arm's value. You no longer
  write `move` there. The compiler rejects a use after the move, and
  points at where the value moved: "`report` is given here, and used
  again". `move` remains where a place is only borrowed or aliased: in
  `match move`, `for … in move` and a pattern's value. A `move` that is
  written where it is inferred is a warning (E0451), whose fix removes
  it.
- **`when`, the first condition that holds.** `when { c.isDigit() => number() … else => unexpected() }`
  chooses among conditions. Each arm is a line, and an `is` binding is
  scoped to its own arm. A choice among the values of one thing stays a
  `match`.
- **Type arguments inferred from a local's first use.**
  `var shapes = Vec()` followed by `shapes.push(circle)` is a
  `Vec<Shape>`. The next place that names the local decides: a method's
  arguments, an expected type, or an assignment.
- **Guaranteed tail calls with `become`.** `become f(x)` leaves the
  function and calls `f` in its place. The tail call is guaranteed, so
  functions that call each other run in one stack frame, as in an
  interpreter's dispatch or a state machine. The callee has the caller's
  signature, and nothing owned or deferred may be left to drop.
- **Methods that declare `keeps self`.** A call to such a method can
  store, in its `&var` arguments, what the receiver holds or borrows, as
  a render queue keeps views of a scene: `scene.drawn(camera, &var draws)`.
- **A literal in a tuple takes the type of the tuples beside it** in an
  array, as a literal element does: `[(0.0, -reach), (-reach, 0.0)]`.
- **A module named by its full path needs no import.**
  `std::math::PI_F32` is found whether or not another file imports
  `std::math`.
- **Constraints on structs, enums and interfaces** can name an interface
  imported by name, as in `struct Held<S: Shelf>`, as a function's
  constraints could.
- **Type arguments inferred through what an iterator yields.**
  `Map::fromPairs(…)` needs no type written.

**C**

- **A plain value's bytes.** `c::bytesOf(&value)` borrows a value's
  bytes, for a type with no padding and no address in it, such as a
  GPU's constants, a hash or a file.
- **A C struct that a Wip function returns borrows what its signature
  passes by reference.** A function can therefore return C structs that
  point into its arguments, as a list of draws or descriptor writes
  built for a call does.
- **Assembly files.** `@source` accepts `.s` files, and `.S` files, which
  receive the module's `@define`s.
- **`wip bindgen`** gives an enum's enumerators the same type whichever
  clang it asks. It asks the compiler that `$CC` or `$WIP_CLANG` names,
  the same one `wip` builds with.

**The library**

- **Collecting results.** `Result::collect(results)` and
  `Option::collect(options)` return every value, or the first failure.

**Tools**

- **Hover** on a place that was moved says so: the value owns memory, so
  it is moved, never copied.
- **The compiler and the library are written with `when`,** and without
  the `move`s that are now inferred.

## 0.4.0 - 2026-10-12

Programs written for 0.3 may need changes where marked **breaking**.

**The language**

- **Implicit parameters.** For `fn roll(implicit dice: &var Dice)`, a
  call that leaves the argument out passes the caller's own implicit of
  that name: one of its implicit parameters, or an `implicit val` or
  `var` in scope. A function's signature still declares what it needs.
  What you no longer write is the same name at every call that only
  passes it on.
- **Destructuring a struct without its name.** You can take a struct
  apart by its fields' names in parentheses, `val (x, y) = here`, as you
  take a tuple apart by position.
- **A field and a method can share a name.** `x.name` is the field, and
  `x.name()` is the method.
- **A guard's `else` can be a single jump or expression,** like an `if`'s
  `then`: `val .Some(x) = found else return .None`.
- **A literal takes the type of what is beside it** in an `if`'s other
  branch, a `match`'s other arms and an array's other elements, as it
  already did beside an operator:
  `if h == 0 then 1.0 else w as f32 / h as f32` is an `f32`.
- **An integer constant takes the integer type expected of it** if its
  value fits, and the compiler rejects it if it does not. A C library's
  `c_int` flags can be passed where a field takes a `u32`.
- **What a `for` loop's head creates lives as long as the loop,**
  whatever it iterates over: `for (i, x) in TABLE.forwards().enumerate()`
  and `for w in words().forwards()`. **Breaking:** the compiler rejects
  an iterator over a temporary, or over what a method of a temporary
  lends, stored in a variable past its statement. This compiled before,
  and iterated over freed memory.
- **Tests that expect a panic.** `@test(panics)`, or
  `@test(panics = "text")` for a panic whose message contains the text.
- **`@align(n)` and `@packed`** lay out a struct, or a field, the way a
  GPU's buffers or a file format do, and `c::offsetOf<T>("field")`
  returns where a field lies.
- **A list in a constant** is stored once beside it, where a slice is
  expected.
- **A reference parameter passed to a generic function** determines its
  type argument, as it does for any other function.
- **Soundness. Breaking:** each of these compiled before, and read or
  wrote memory it did not own. A `&` of a place behind a reference
  parameter, stored in a `&var` parameter, now holds what that reference
  holds. The compiler rejects a `var` method called on what a call
  returned through a `&`; through a `&var`, the call borrows it again.

**C**

- **A call passes a place where C takes a pointer:** `&var count` for C
  to write, `&x` for C to read, an array or a slice as the address of its
  first element, and `null` where C accepts none. Out-parameters no
  longer need a one-element array.
- **A C struct's pointer field accepts `&x` in its literal,** and the
  struct then borrows `x`. The compiler rejects a struct used after `x`
  changed, or returned pointing at a local.
- **A `cstring` can be null,** as C's strings can. `null` is a
  `cstring`, `isNull` and `== null` test for it, and reading a null one
  as text panics. **Breaking:** `libc::getenv` returns a `cstring`.
- **`&p[a..b]` is a slice of what a pointer points at,** with as many
  elements as the range covers, such as memory a GPU maps or an image a
  decoder returns.
- **An opaque C type can be a type argument** of a generic that only
  points at it. The compiler rejects an instance that would hold a value
  of it.
- **C++ is built with a module.** A module's `.cpp` files are compiled as
  C++, and its `.mm` files as Objective-C++ on Apple's systems, with the
  C++ library linked.
- **C is written only for what a program calls or names,** so a binding
  of a newer header builds against an older one.
- **A module's directory is searched only for `#include "…"`.**
  **Breaking:** C that included a module's own header with `<…>` must
  name it with quotes. A system header never resolves to a module's file
  of the same name.
- **`wip bindgen`** reads a pointer that is itself `const`, arrays of
  arrays, a `#define` larger than an `i64`, `_Nullable` and `_Nonnull`,
  and structs that another header declares. It accepts `-I` for the
  header's own includes, and `--pointer NAME` for a parameter that is a
  pointer for a reason the header does not state. It writes an
  enumerator larger than an `int`, and a `static const` number, as
  constants. **Breaking:** a regenerated binding takes a struct that C
  writes, or an array after its count, as a `ptr<T>`, to which a call
  passes `&var x`, an array or `null`.

**The library**

- **Encoding.** `@derive(Encode, Decode)` writes a value to JSON or to
  `std::bytes`' binary format, and reads it back by its fields' names.
- **Math.** `std::math` has vectors, matrices and quaternions, laid out
  as a GPU reads them, with projections for each depth range; `Noise`;
  and `lerp`, `smoothstep` and the rest on `f32` and `f64`. `Random`
  draws floats, directions, points, weighted choices and Gaussian
  values.
- **A game's loop.** `time::FixedStep` runs updates at a fixed rate,
  whatever the frame rate is. `future::Pool` is a pool of threads started
  once.
- **Memory.** `mem::using` sets an allocator for a call, `mem::Arena` is
  an arena for a frame, and there is `mem::onHeap`.
- **Atomics** in every memory ordering, on floats and on pointers, and
  fences.
- **`own<T>`** is extended as `T` is, and clones when `T` does. `Vec`
  gains `Vec.splitOff` and `Vec.append`.

**Tools**

- **`wip build -o`** creates the directory it writes into.
- **The compiler is faster** in a release build: a cycle of calls is not
  inlined into itself, and a struct taken by value is read in place.

## 0.3.1 - 2026-10-10

Programs written for 0.3.0 may need changes where marked **breaking**.

- **The gate passes on Linux on x86-64.** Its check of
  `wip check --dump-hir` counted, as part of the program, the line saying
  that C's math library is linked, which only Linux on x86-64 links. The
  verification of 0.3.0 failed there.
- **A C string made from a `String` is checked as a `str` is.**
  **Breaking:** `s.toCstring()` borrows `s`. The compiler rejects such a
  C string if it is used after `s` changed (including by another
  `toCstring()`, since that may move the bytes), kept past a `String`
  that was a temporary, or returned borrowing a `String` that goes out of
  scope. Each of these compiled before and read freed memory. A C string
  from C, or a literal, is unrestricted as before, and a value that holds
  a C string borrows what the C string borrows.
- **A struct pattern's binding writes through,** as a variant's does:
  `match p { Point(x, ..) => x += 10 }` writes `p.x`. The compiler
  rejected this before.
- **A byte answers what C's `<ctype.h>` answers,** under the names a
  `char` uses: `isDigit`, `isHexDigit`, `isAsciiLetter`,
  `isAsciiAlphanumeric`, `isAsciiUppercase`, `isAsciiLowercase`,
  `isAsciiWhitespace`, `isAsciiPunctuation`, `isAsciiPrintable`,
  `digitValue(radix)`, `toAsciiUpper` and `toAsciiLower`. A `char` has
  `digitValue` too. **Breaking:** `isAsciiWhitespace` includes the
  vertical tab and the form feed, as C's `isspace` and
  `char.isWhitespace` do, and so does `trim`.
- **Text and containers.** `str.startsWithAnyCase`, `toAsciiUpper` and
  `toAsciiLower`; `atLast()`, the last element of a `Vec` or a slice, to
  read or to write; and `takeAll()`, which takes everything a `Vec`,
  `String`, `Map`, `Set` or `Deque` holds and leaves it empty.
- **Local time.** `time::Local` is a moment in the time zone the program
  runs in. You read it as you read `Utc`, and it is written as ISO 8601
  writes it, with its offset.
- **Text equality compares lengths first,** so most comparisons that are
  false call nothing, and a `match` on text becomes a switch on its
  length.
- **The compiler is faster.** Checking itself takes a quarter of the time
  it did, and a debug build after an edit takes a fifth less, because
  each function's MIR is built on threads ahead of its code.
- **`wip fmt` counts the columns a line takes,** not its characters, so
  a line of wide characters is broken where it reaches the width.
- **The README explains how to install Wip,** from a release or from a
  checkout.

## 0.3.0 - 2026-10-10

Programs written for 0.2 may need changes where marked **breaking**.

- **The compiler is written in Wip.** You build it from source with
  `clang` 15 or newer and nothing else. The repository keeps the
  compiler for each system as LLVM bitcode, which `clang` compiles into a
  first `wip`. That `wip` builds the compiler, which builds itself again
  (`scripts/bootstrap.sh`). You need no Rust to build or to work on Wip.
- **`wip` is a directory.** It holds `bin/wip` and, beside it, the
  standard library in `std/` and the tools in `tools/`, which `wip` reads
  from where it is installed instead of carrying them inside. Each
  system's directory is published as an archive,
  `wip-0.3.0-<system>.tar.gz`, and `WIP_HOME` names a different home.
- **Every build goes through LLVM.** **Breaking:** a debug build needs
  `clang` 15 or newer too, and `--backend` is gone. A debug build is
  compiled in parts at `-O0`, all at once, and kept in the cache, so a
  build after an edit compiles only what the edit changed.
- **What a call keeps.** A call stores nothing of its arguments unless
  its signature declares `keeps`, as in `var fn add(word: str) keeps word`,
  and the compiler holds the body to that. **Breaking:** a function that
  stores a parameter in a `&var` parameter must declare it. The
  library's methods that store, including `Vec`'s `push`, do.
- **Interfaces from other modules,** imported or named by their path:
  `T: shapes::Area`, `&dyn shapes::Area`, `extend Rect: shapes::Area`.
- **A line that begins with `|` continues a pattern's alternatives.**
- **A `str` field of a view borrows as a `&` field does,** so a method
  can return the text it reads `from self.source`.
- **A variable holding a function value is captured** by a closure like
  any other variable. The compiler rejects `&` of a function value, since
  a closure is expected there.
- **Talking to other programs.** `Command::connect()` starts a program
  with its input and output piped, so you write to it and read from it
  while it runs. `Command.unset` removes a variable from its environment,
  and `io::Reader.setTimeout` sets how long a read waits. A program you
  start inherits none of the files, sockets and pipes your program has
  open.
- **`embed::textOr(path, otherwise)`** returns a file's text if the file
  exists, and **`future::cores()`** returns how many processors the work
  is spread over.
- **Tools.** `wip build --emit llvm-ir` and `--emit llvm-bc` write the
  program's LLVM IR, as text or as bitcode. `--no-debug-info` writes no
  debug information. `wip cache clean` empties the cache.
  `wip check --dump-diagnostics` and `--dump-hir` write what was found
  and what was checked, for a tool to read. `wip mir` prints what a build
  compiles, and with `--release`, what a release build compiles.
- **Fixes.**
  - Values that a match guard creates are dropped where the guard ran.
  - A reference loaded from memory is no longer promised to LLVM as one
    it may read early.
  - An `i128` product's overflow is checked without a helper that GCC's
    runtime lacks.
  - A generic function given `void` for a type compiles; the backend
    panicked before.
  - An `is` binding after `&&` in a loop is bound afresh on each
    iteration, not moved on the iteration before.
  - A `return move` in a `for` body is not a move on the next iteration.
  - Each alternative on a tuple matched in place is tried.
  - A `String` borrowed through a reference passes on the borrow of what
    the reference points to.

## 0.2.0 - 2026-10-07

Programs written for 0.1 may need changes where marked **breaking**.

- **Associated types, which an implementation decides:**
  `interface Iterator<type Item>`. A constraint can leave such a type
  out, as in `I: Iterator`, and generic code refers to it as `I::Item`.
  For a concrete type, it is the implementation's type, as in
  `Chars::Item`. A type implements such an interface only once, and the
  compiler rejects a second implementation where it is declared.
  `Iterator`, `Items`, `Sequence`, `IntoIterator` and `Index` decide
  their element type this way. **Breaking:** `std::iter`'s adapters hold
  only the iterator: `Mapped<I, U>` instead of `Mapped<I, T, U>`.
- **Every field is named when there are two or more.** A struct or a
  variant is constructed under the same rules as a call, and a bare
  variable no longer stands for `field: variable`. **Breaking:**
  `File(fileNo, name: n)` becomes `File(fileNo: fileNo, name: n)`. You
  can still build a struct with one field by position, as in
  `Path(text)`.
- **A result that declares what it borrows:**
  `fn text(i: i64): str from self.ast`, so a caller can change the rest
  while it holds the result. A place reached through a view's `&` field
  borrows what that field borrows, not the view.
- **Alternatives that bind:** `.Circle(radius: n) | .Square(side: n) =>
  n`, after `val` too.
- **A pattern tests through a reference at any depth,** so a
  `&Option<T>` or a `&(A, B)` matches as the value would.
- **Text where a `String` is expected is copied into one,** wherever a
  literal already was: arguments, fields, return values and variables.
  You need `String::of` less often.
- **An interface extended under a condition on its types:**
  `extend Iterator<T: Ord> { … }`. `sum`, `product`, `min`, `max` and
  `toSet` are written this way.
- **A range of a vector,** `v[a..b]`, as for an array.
- **A type's functions as values,** `Type::name`, and a plain function
  where an owned closure is expected.
- **A place is borrowed where it is used,** at the write or when the call
  begins, so the compiler accepts
  `self.nodes[n].cond = .Some(self.expr(&var t))` even though `expr` may
  grow `nodes`.
- **A struct with no fields is written without braces,** as in
  `struct Csv`, and `wip fmt` writes it that way. `wip fmt` leaves a file
  that contains `// wip fmt: off` as written.
- **A warning for arguments passed in each other's places:**
  `draw(height, width)` to a `draw(width, height)`. Naming the arguments
  says the order is intended.
- **The library.** An iterator gains `flatten`, `flatMap`, `filterMap`,
  `chain`, `takeWhile`, `position`, `nth`, `last`, `findMap`, `forEach`
  and `toSet`. Also new: `Map::fromPairs`, and `forwards()` beside
  `backwards()`; a stable `sort`, `sortBy` and `sortByKey`, and `dedup`;
  checked and saturating arithmetic; comparison of maps and sets; faster
  hashing; `replace` and `swap` in `std::mem`; files, processes and the
  terminal; reading an exact number of bytes; more text functions;
  SHA-256; `std::random`; and numbers written to a precision or in a
  radix. `void` compares, hashes and can be written.
- **C.** A function pointer can be null, as a parameter or a return
  value, and a `bool` that C hands over is read as C reads one: nonzero
  is true.
- **Fixes.** A guard's parentheses before an arm's `=>` are no longer
  parsed as a lambda. `wip fmt` keeps a comment in an `if` used as a
  value. A debug build on macOS packs its debug information.

## 0.1.1 - 2026-10-05

- **The language server survives a half-typed line.** It crashed at
  `String::of` typed without its call, and the editor kept showing the
  diagnostics from the keystroke before. This version fixes four panics
  in the checker, three of which a finished program could also reach:
  - `Type::name` without a call is rejected, as a method named as a value
    is (E0337), with the call to write and a lambda that stands in for
    it;
  - an enum's name interpolated, as in `"\(Json)"`, is reported as a type
    used as a value;
  - a lambda in a `@comptime` constant runs:
    `@comptime val SQUARES = table((i) => i * i)`;
  - a module whose last line is half written is reported at its end.
- **`std::future`'s channels** hold their queue in a `Shared`, and have
  tests of their own.
- **CI passes on Rust 1.99,** whose clippy found two lints.
- **The scripts start with their interpreter,** and
  `scripts/snapshots.sh` runs on Linux.

## 0.1.0 - 2026-10-05

The first public version: the prototype compiler for Wip, its standard
library, `wip fmt`, `wip doc`, `wip test`, `wip bindgen`, the language server
`wip lsp`, and support for Zed and Neovim. It runs on Apple arm64, and on
Linux on arm64 and x86-64.
