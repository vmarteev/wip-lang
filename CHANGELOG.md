# Changelog

Each version published, newest first.

## 0.25.0 - 2026-12-11

- **An argument waits for what decides its parameters' types:** among a
  generic call's arguments, a lambda whose parameters' types name a type
  argument nothing has decided yet is checked after the others, and a
  `.Variant` given where a function is expected is found in what that
  function answers, so `after((_) => .Ignored) { () => 3 }` and
  `after(.Saved) { () => ... }` check where each was refused.
- **A package's sources in a directory of their own:** `@sourceDir("src")`
  in `package.wip` makes `src/` the package's root module, and a package
  that says nothing is laid out as before. What `@files`, the app's icon,
  embedded files, the built program and the tests' directory are written
  from stays where `package.wip` is. A wrong `@sourceDir`, or a `.wip`
  file beside `package.wip` where it is said, is refused with a message
  of its own; a file in the sources finds its package as the nearest
  `package.wip` above that names their directory, and the language
  server takes a file outside them for a program of its own.
- **A variant given where `never` is expected is refused:** `.Start` where
  `never` was expected was passed over, and the compiler then panicked;
  it is an error now, `never` having no values, and where an
  implementation left out an interface's type whose default is `never`,
  the note says so.
- **`wip fmt` keeps a comment before a loop's, an arm's or a guard's one
  statement:** a comment on its own line after `do`, `=>` or a guard's
  `else` was moved into the statement or lost, and a loop so commented
  was refused as formatting differently each time. Each comment now stays
  above its statement, as after `then`.
- **The gate passes on Windows again:** its check that a local package
  wins over a remote one looked for the local package's path written
  with `/`, and `wip package resolve` writes it as the system does,
  `..\tui` on Windows, so CI's Windows runners failed it.

## 0.24.0 - 2026-12-07

**What a call is about, in braces after it:** the parameter a function
declares in a second list is given in braces after the call's
parentheses, and its type says what the braces hold, a list's elements,
one lambda or one value.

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

- **The second list,** `fn column(gap: i64 = 0)(children: Vec<Node>)`,
  holds one parameter, of any type, which a call gives in braces after
  its `)`, or after the function's name where nothing else is given,
  `row { a, b }`; a function taken as a value is called with every
  argument in its parentheses. An empty second list, two parameters, an
  implicit, `...` and a C function's second list are refused (E0509), and
  so is a second pair of parentheses after a call that gives the
  parameter nothing, `column(gap: 8)(rows)`, with the fix that names it
  in the first (E0513). An interface's method says it, and its
  implementations declare the same. Signature help and hover show the
  call as it is written.
- **A list's elements,** for a `Vec`, an `own<[T]>`, an array or an
  `Option` of one: a list literal's, one a line or `,` between two on
  one, a `for`, an `if` and a block that yield among them. `{}` is the
  empty list. A `val` line names a value for the lines below it, worked
  out in its place; any other statement there is refused (E0506). Braces
  in a condition followed by `.` on their line are refused, with the fix
  that puts the call in parentheses (E0511).
- **One lambda,** for a function, or an `Option` of one: its head ends the
  brace's line, `{ (cell) =>`, and the rest of the braces is its body;
  `{ (n) => n * 2 }` on one line. `return` and `?` leave the lambda. Its
  own braces, a named function, empty braces and two lambdas are refused
  (E0514); a named function is given in the parentheses.
- **One value,** for anything else, a type parameter among them: `val`
  lines, then one expression, an `if` with an `else` or a `match`; two
  values, none, a `for` and an `if` without `else` are refused (E0514).
  An `Option` takes it as its `.Some`.
- **One spelling.** A list literal, a lambda or one value written in the
  parentheses for the parameter is refused, with the fix that writes it
  in the braces (E0508), so `wip fix` moves a program's calls.
- **`wip fmt`** writes the braces on the call's line, a lambda or a value
  on one line where it fits, and keeps a method's `()` before them,
  `menu.add() { ... }`, which it dropped. Tree-sitter's grammar, Neovim's
  and Zed's read every form.

**The language**

- **A function answering a known enum may be named by its variant:**
  `.Settings` where a function answering `TimerAction` is expected is
  `TimerAction::Settings`, and the lambda it replaces,
  `(action) => .Settings(action:)`, is warned of (E0478). A path may begin
  with a variant, `.Editing?.draft`, where a place of the enum itself is
  expected.
- **An implementation may leave out an implicit its body does not use;**
  calls through the interface pass what they passed before, and a body
  that names it is told to declare it.
- **`@target` before an import or a type alias,** so two imports of one
  name, each for its system, bind the system's module once. An unused
  import's fix takes away its `@target` with it.
- **A reference to a variable C owns borrows it,** as one to a local
  borrows the local: a `&var` of the variable lent while the reference is
  still used, or a write of it, is refused at the use after (E0436). It
  was checked only within one call's arguments.
- **A type an implementation decides may have a default,**
  `interface Shows<type Action: Clone = never>`, which an implementation
  that leaves it out decides; a constraint that leaves it out still asks
  for any. A method written for another type, where it was left out, is
  told it took the default.
- **A method no value can reach is left out.** An implementation need not
  write a method one of whose parameters, its types put in, is `never` or
  an enum with no variants: `extend Still: Shows<never>` writes no
  `perform`. One with an empty enum written is warned of (E0512), and
  `wip fix` takes it away.
- **What `never` implements:** an interface that has a method, each with
  no default taking `self` or a `Self`, deciding `never` for its decided
  types, with nothing written. Given where a bound has a static method
  with no default, or is an interface with no methods, it is refused
  (E0342); it was let through every bound, and the compiler panicked on
  some.
- **A `for` over a list of function values** binds each by copy; the
  compiler panicked on it.
- **A call through a `&dyn` matches its arguments as a direct call
  does:** one that left a parameter to its default made the compiler
  panic, and a named argument was checked against the parameter in its
  place.
- **A walk that lends each element cannot walk function values:**
  `for (i, f) in fns.indexed()`, `forwards()` and `backwards()` called
  garbage, since a reference to a function value would be read as a
  closure. They are refused (E0450), and so is a call of their `next`;
  `for f in fns` and `fns.copies()` walk them by copy.

**The library**

- **Scopes and parallel work take their lambda in braces:**
  `Mutex.lock`, `future::each` and `map`, `Pool.each` and `map`, and
  `Future::run`. **Breaking:** a lambda written in their parentheses is
  refused, and `wip fix` moves it into the braces (E0508); a named
  function is still given in the parentheses.
- **On Windows, a rename to a name longer than 127 UTF-16 units,** or with
  a character past U+00FF, no longer stops the program, as every whole
  temporary path the compiler moves its builds to did.
- **Two `Signals` of one signal may end in either order.** How many catch
  each signal is counted for the whole process, and the last to end puts
  it back as it was before the first. Ended out of order, a Mac left the
  signal to end the program while the other still caught it, and Linux
  let it through.

## 0.23.0 - 2026-12-06

**Packages from git repositories:** `@depends` names a repository beside
a directory, and a lock file says which commit of each a program builds
with.

- **`@depends("tui", git = "https://...", version = "0.3.0")`** takes
  0.3.0 or a later version of the same line, read from the repository's
  tags, `v0.3.0`, or `wip-tui/v0.3.0` with `dir = "wip-tui"` for a
  package in a directory of it. `rev = "4f2a9c1"` names a commit instead;
  a branch is refused.
- **`wip package resolve`** chooses the latest of the least versions the
  manifests ask for, reading only the manifests of the versions named, and
  writes what it chose to `package.lock`, beside the program's
  `package.wip`: a line a package, with its commit and the hash of its
  files. Two lines of one package, or a commit and something else, are an
  error that names each package that asked. A commit one of the program's
  own packages asks for is the one every package takes.
- **A build fetches what the lock names** and wip's cache does not hold,
  with the user's own `git`, and checks each commit's hash; it never
  chooses a version or writes the lock, and one that no longer agrees
  with the manifests is an error that says to run `wip package resolve`.
  `--offline` fetches nothing, and the language server never fetches.
- **`wip package add`, `update` and `list`:** `add` writes a `@depends`
  of the latest version tagged, or of `--version`, and resolves;
  `update` raises a version to the latest of its line; `list` says each
  package, its version, where it is from and who asked for what.
- **A package of the program's own,** reached by `path`, is taken for a
  remote one of its name, and a fetched package's paths stay in its
  repository. Nothing a package holds runs when it is fetched or
  resolved, and its files are the bytes of its commit, so that they hash
  alike on every system.
- **`@wip("0.23")`** says the oldest wip a package compiles with, and an
  older one stops at the manifest rather than at a line of its code.
- **The cache** keeps a clone of each repository and the files of each
  commit; `wip cache trim` takes away what no build used for a week.

**The language**

- **`&var` is out of the grammar.** 0.22.0 refused it where the checker
  saw it; the parser now reads `&` and refuses the `var` after it
  (E0494), with the fix that takes it away.
- **A temporary a branch of an `if` or an arm of a `match` makes** lives
  to the end of its statement, as every temporary does, so a view of one
  that the branch answers is read whole after the paths join:
  `shown(if loud then "say \(name)".toStr() else name.toStr())`. It was
  freed as the branch ended, and the program read freed memory.

**The library**

- **On Windows, `fs::rename` replaces a file another program has open,**
  as on a Unix: a directory watcher or a virus scanner may hold one for a
  moment, and writing a file beside its place and moving it there failed
  now and then.

## 0.22.0 - 2026-12-06

**An argument is written as itself:** a parameter's type says what a call
lends, and the caller writes the argument bare.

- **A place given to a reference parameter** is lent as the parameter
  says: `bump(count)` with `bump(value: &var i64)` lends `count` to be
  written, and `show(node)` with `show(node: &Node)` lends it to be read.
  A name, `self`, a field, an element and a range of elements are each
  given as themselves, and so is a call's answer, whether the call makes
  a value or lends a place. An editor draws `var` before each argument a
  call writes, and says over one the parameter it is lent to.
- **`&` or `&var` before such an argument is refused** (E0494), since the
  parameter's type says it already, and **`&` before a call's answer**
  (E0493); `wip fix` takes each away. `&` stays the operator that makes a
  reference value, where one is kept or given as a value: a `val` that
  holds one, a view's field, a variant's payload, and an argument of a
  parameter declared `T`, as `kept.push(&node)` gives a `Vec<&Node>` its
  element.
- **A place lent twice in one call** is reported with the parameters it
  is lent to: `x` is lent to `a: &var Node` and to `b: &Node`.

**A C pointer says whether C writes through it:** `ptr<T>` is C's
`const T *`, and `ptr<var T>` is its `T *`.

- **`ptr<T>` changes meaning.** It was any C pointer; it is now one C
  reads through, and a program writes through it no more: `p[i] = x` and
  a field written through it are refused (E0304), with the fix of
  declaring it `ptr<var T>`. A program outside this repository that
  writes through a `ptr<T>`, or gives one to C where C writes, says
  `var` where C's header has no `const`: `malloc` answers a
  `ptr<var u8>`, and a callback's user data is a `ptr<var void>`.
  `ptr<var T>` converts to `ptr<T>` where one is expected; the other way
  is a cast. No `var` is written before an opaque type, which C alone
  reads and writes.
- **A typed C pointer parameter takes a place bare,** as a reference
  parameter does: `stat(path, info)` with `info: ptr<var Stat>` gives C
  `info` to write. `&` stays where the pointer says nothing of its
  target's type, a `ptr<void>` or a `ptr<var void>`, at a C struct's
  field, and at a pointer to another type than the place's, and there
  the pointer's type says whether C writes; a `&var` that says it again
  is refused (E0494), and a `&var` given to a pointer declared without
  `var` (E0495), since C reads through that one.
- **`pointerToVar`** sits beside `pointerTo`: the elements of a slice the
  caller may write, as a pointer C writes through.
- **`wip bindgen`** reads C's `const`: a pointer the header declares
  `const` is a `ptr<T>`, any other a `ptr<var T>`, and a pointer to a
  type the binding leaves opaque says no `var`.

**The language**

- **A constant whose type names it as a length,** `val N: [i64; N] =
  [1]`, is reported as a cycle, where it was taken and the build failed.
- **A template whose `pushLiteral` takes another type than `str`** is
  refused for it, where its literal's text was checked as the template
  again until the compiler ran out of stack.

**The tools**

- **`--emit llvm-ir` and `llvm-bc`** write the table of the names a
  `Location` numbers, so what they write links alone, as a build's own
  parts do.

## 0.21.0 - 2026-12-05

**The language**

- **A value made the success, then wrapped:** where an `Option<T>` or a
  `Result<T, E>` is expected, a value that would be made a `T` where a `T`
  is expected is made one and wrapped: a literal or any text copied into
  a `String`, a named function made a closure, owned or lent, an integer
  widened. `Dragged(text: "Tea")` with `text: Option<String>` is
  `.Some("Tea")`. Each was refused before.
- **A type's function's own type arguments,** written after its name:
  `Keymap::readFor<TodoAction>(text)`. The type's are inferred, from the
  arguments or what is expected. A function whose own parameter nothing
  infers could not be called before.
- **An `Option` compared with a variable that owns memory,** `found() ==
  spot`, lends the variable to the comparison, so it is still there
  after it, where it was refused (E0303).
- **A lent closure captures the parts it names:** a callback that reaches
  a variable only through fields, `self.handlers[row].rules`, captures
  those parts, each by a reference of its own, so `&var self.view` may be
  lent to the same call. A variable named whole is captured whole, and an
  owned closure and a generator still capture whole variables.
- **A string literal takes the type of the part beside it,** written
  first too: `if saving then "Saving" else "Saves: \(n)"` is a `String`,
  as the other order was. Among an `if`'s branches, a `match`'s arms or an
  array's elements a literal waits for a part that says its type. A
  `String` read through a reference says none, since it cannot be taken
  from there: the literal stays a `str`, and the `String` is reported.
- **A field's default may leave out a defaulted argument:** `width: Size
  = .fit()`, and an interpolation as a default, were refused, since
  fields' defaults were checked before any parameter's.
- **A lending pair's answer borrows its argument alone,** not the pair or
  the list it was taken from, and a generic view is lent through the
  pairs a parameter holds in its fields, its variants and its
  collections, as a concrete view was.
- **A lend of what never ends is refused,** `lend { lend bag.items[0] }`,
  where the build panicked; and an operand that never ends, `1 +
  panic("x")` or `a[{ return }] = 1`, leaves the rest of its expression
  unreached, where the build panicked. A call's argument that never ends
  makes no call, an array's element that never ends takes the others'
  type, and an interpolation's hole that never ends ends the function
  where it is reached, where it was left out and the program went on.

**Warnings**

- **E0490:** `as` converting a value to the type it already has, which
  `wip fix` takes away, with the parentheses that held it alone. A cast
  is kept where the value may be another type on another target: C's
  `long` or an alias of it, an alias each target declares its own way, a
  generic call's answer, a block or a branch.
- **E0491:** a string literal's `toString()` where a `String`, or an
  `Option` or a `Result` of one, is expected, which `wip fix` takes away.
- **E0492:** `.None`, `.Some`, `.Ok` or `.Err` where an `Option` or a
  `Result` of a type with a variant of that name is expected: the
  wrapper's own is taken, as before, and both spellings are offered,
  `Option::None` and `Radius::None`, neither made.

**The tools**

- **`wip run`** waiting for a failed program to change builds it again
  only where a file or a directory it watches holds other than it did:
  news of a write that changed nothing, or news Windows gives late, no
  longer builds it again; and it no longer takes the library's files for
  the program's where the program is named from its own directory.
- **A Windows program's main thread** reserves 8 MB of stack, as a Mac's
  and Linux's has, where the linker gave it 1 MB, so a program recurses
  as deeply there as elsewhere.
- **`wip bindgen`** writes an enumeration's constants without the
  warnings the compiler now gives.
- **Helps** that show where type arguments go write each left out as
  `...`.

## 0.20.0 - 2026-12-04

**Places as values:** a function value may lend a place, so a control, a
form or a view keeps which field it changes, and changes it later in the
state it is given.

- **A function type that lends:** `(s: &var Settings) => &var bool`
  lends a place of its one reference argument, and its call is a place,
  read, written and lent on. A projection that takes one reference is a
  value of it, by its name or as `Type::name`, and so is a lambda whose
  body lends, `(s) => lend s.darkMode`. A projection of two references is
  not (E0208), since only its body says which argument the place is in.
- **A field's path:** where such a function is expected, `.darkMode` or
  `.items[at].done` is that lambda written short, the same leading dot as
  `.Some`. An index other than a name or a literal is worked out once,
  where the path is written, and kept, so both halves name one element; a
  path that keeps an index is an owned closure, `own .items[at].done`.
  With nothing expected a path is refused (E0315), and one that keeps an
  index where a plain function or a lent closure is expected (E0350).
- **Both halves:** `lend (s: &S) => &T` is a lending pair, called with a
  `&` to read and with a `&var` to write, as a `lend fn` is; a `lend fn`,
  a path and a lambda that lends are values of it.
- **A place that may not be there:** `lend (s: &S) => Option<&T>` answers
  a view or nothing when read, and when written lends the place to a
  function and answers whether it was there. A path says with `?` where
  it may end: `.palette?.chosen`, `.mode.Editing?.draft`, and
  `.documents[id]?`, an element looked up by the container's `get`. A
  lambda that lends through such a chain is one too.
- **Passed on and joined:** a call of a lending value, in a body that
  lends, lends from the argument it is given, so a projection may pass a
  path on, and two paths join: `own (a: &A) => lend inner(&outer(&a))`.
- **Typed by its steps:** a path given to a generic function waits for
  the other arguments, and where they say what it is a path of, its steps
  say the type of its place, so `shown(&screen, .rows[1], show)` needs no
  type argument written.
- **`x[k]?` in any expression** is `x.get(k)?`: the element where the key
  finds one, and the function ends with nothing where it finds none, so
  `people[&key]?.nickname?.len()` chains lookups as fields chain. `?` on
  a place behind a reference lends what it holds, where it was refused as
  a move, and goes through a reference to an `Option`.

**The language**

- **An owned closure that captures nothing needs no `own`:**
  `Future::run(() => 6 * 7)`, and a path that keeps no index, are owned
  closures as written, and allocate nothing. `own` before one is a
  warning, E0489, which `wip fix` takes away. A lambda that captures is
  still written `own`, since what it captured moves to the heap.
- **`own<var (...) => R>`** is an owned closure that changes what it
  captured, kept from one call to the next: a count, a list moved into
  it, a thread's state. It is called only through a place that may be
  written, so one held in a `val` is refused (E0412), and lent only as a
  `&var (...) => R`; an owned closure that only reads, and a named
  function, go where one is expected.
- **An owned closure copies plain data it names through a reference:** a
  `for` binding, a `match` or `is` binding, or a `&` parameter holding a
  number, an enum or a struct of them is copied where the closure is
  made, where it was refused (E0350) and had to be copied into a local
  first. A `String` or a slice is still refused, and so is a write to the
  copy.
- **`package`:** an item, a method or a field that says `package` is seen
  by every module of its package and by no other package's. A field reads
  and writes at a level each: `package`, `package var` and `pub package
  var`. `package` is a word only where an item or a field begins, so a
  program may still name something `package`. **Breaking:** a directory
  named `internal` is an ordinary module again, and what it kept to its
  package now says `package`.
- **Modules of one package may import each other in a circle,** since a
  program is checked and compiled whole; packages still may not. A module
  names its package's root by the package's name, `import
  engine::{version}`, as a dependent does. A module directory named like
  its package is refused at the import, and a package named `std` or
  `package` where `package.wip` is read.
- **What the prelude keeps to itself is in no program's scope:** only its
  `pub` items are, so a program may declare a name the prelude uses
  inside. **Breaking** for a program that called one of the prelude's
  private helpers (E0203).
- **A struct whose every field another module sees is built there,** by a
  literal and copied with fields changed, `Rect(x: 5, ..rect)`; `pub` and
  `pub var` say what may be done to it after. A struct with a field
  another module does not see is still built by its own module (E0210).
- **A `@comptime` constant may own memory:** a `Vec`, a `String`, a `Map`,
  an `own` and what is made of them, kept once, as its code built it, in
  memory nothing writes, so a file embedded and parsed while the program
  is compiled is what it uses. A use is the place behind a `&`: moving
  one is refused (E0405) and writing one (E0412), and `.clone()` makes a
  value to change. A pointer, a function value, a `dyn` and an `Atomic`
  are refused at the constant (E0423).
- **A bound on a decided type is relied on:** `interface Shelf<type Book:
  Clone>` is checked where each implementation decides `Book`, as before,
  and is now known wherever `S::Book` is read or a parameter pins it, so
  generic code clones one without asking again. The prelude says
  `IntoIterator<type Iter: Iterator>`, so a type that answers something
  else is refused where it says so.
- **What is expected passes through a method that answers its receiver's
  type:** a builder's chain, `row(children: [button(onPress:
  .Add)]).key(id)`, takes its type arguments from what is expected of the
  whole chain, through as many such methods as it has.
- **The address of C's variable:** `&name` of a variable an extern block
  declares without `@header` is its symbol's address, a `&T` that lives as
  long as the program, and `&var name` lends a `var`. One behind its own
  `@header` may be a macro and has none (E0432), and `&var` of a `val` is
  refused (E0412). A variable of an `extern struct` or union is read and
  written whole, where the backend panicked.
- **A constant is worked out to what the program would compute:**
  arithmetic whose answer its type does not hold, `LAST + 10` of a `u8`
  250, is refused where it is written (E0310), where it wrapped; `+%`,
  `-%` and `*%` still wrap. `as` keeps a negative number negative and
  stops a float made an integer at the type's ends, and an `f32` is
  rounded at each step. **Breaking** for a constant that relied on the
  wrap.
- **A value is at most 4 GiB:** an array or a struct larger is refused
  where a value of it is, and so is `c::sizeOf`, `alignOf` or `offsetOf`
  of its type (E0372), where the backend panicked or answered a wrong
  size. A length past the largest `i64` is refused where it is written
  (E0310).
- **A buffer and an array of a parameter's length match as slices:** a
  slice pattern matches an `own<[T]>` met as a field of a variant or a
  struct, and a `[T; N]` whose `N` is a parameter, whose `match` covers
  every length, where each was refused (E0313).
- **E0469 warns of a wrapper written in full,** `Option::Some(value)` or
  `Result::Ok(value)`, where the type expected says it, as it warned of
  `.Some(value)`, and `wip fix` writes the value alone. It holds back
  where the value alone would begin a line with `.`.
- **A `main` exported to C is C's own,** which a library may export, not
  the program's entry point; building a program whose only `main` is
  exported is refused (E0318). `wip check` and the editor say what is
  wrong with a program's `main`, which only a build said.

**The library**

- **`Location` is plain data,** `copy`, `Eq` and `Hash`, kept in a struct,
  a `Vec` or a map's key, where a struct holding one was refused.
  **Breaking:** its file and function are methods, `at.file()` and
  `at.function()`. They are numbers into the program's table of names, so
  only the compiler makes a `Location` (a literal is E0210), and one
  written out names nothing in another program. Its text and a panic's
  place are as they were.
- **`DEBUG_BUILD` and `RELEASE_BUILD`,** `bool`s of the prelude's, say
  whether the build is a debug one or `--release`, for what a library
  keeps for its developer. The compiler sets them, as it sets
  `SANITIZER`, and a `--define` that names any of the three is refused.
- **`std::rerun`:** `rerun::now(kept)` ends a program `wip run` started
  with `rerun::RERUN`, 75, and `wip run` builds it again from its source
  and runs it with the same arguments, where `rerun::kept()` answers what
  it kept; `rerun::offered()` says whether `wip run` started it. A build
  that fails is said, and `wip run` waits for a file of the program to
  change.
- **`std::editor`:** `editor::show(at)` asks the editor that has the
  program open, through `wip lsp`, to show the place a `Location` names;
  where none has it open, nothing happens.
- **An `Arena` and its `Handle`s encode and decode:** a handle as its slot
  and generation, an arena as its slots, free list and values, so a
  struct that holds both derives `Encode` and `Decode`, and its handles,
  read back, name what they named. An arena that disagrees with itself is
  refused as it is read.
- **`io::IoError::InvalidInput`** is what the system refuses as given,
  C's `EINVAL` and Windows' `ERROR_INVALID_PARAMETER`, which were
  `Other`, and what the library refuses before it asks: a file copied
  onto itself, a Unix-domain socket's path too long, a file time Windows
  cannot keep. **Breaking:** a `match` that names every variant names it
  too.
- **Files:** `File.close()` closes a file and says whether what was
  written was kept, which a filesystem over a network may say only then;
  `writeFile`, `writeBytes`, `replaceBytes` and `fs::copy` ask it.
  `fs::setModified(path, seconds, nanos)` sets when a file last changed,
  and `fs::makeHardLink(target, at)` makes another name of a file.
- **`Stream.waitWritable(duration)`** waits for room to write on a
  connection that does not block, as `waitReadable` waits for something
  to read.
- **`char.presentsAsEmoji()`** says whether a character is shown as an
  emoji where nothing says otherwise, as Unicode's Emoji_Presentation
  says: `🎉` is, and `♥` is not.
- **Owned work may change what it moved in:** `Future::run` and
  `Lazy::of` take an `own<var () => T>`, and a closure that only reads as
  well; `c::lentBack` lends a `&var` closure, so a callback writes an
  answer from inside it.
- **Breaking: `future::Pool`'s `each` and `map` change the pool,** so a
  pool is held in a `var`, one caller uses it at a time, and a part
  cannot call the pool it runs on (E0413, E0412): either gave a thread's slot a
  second part, and the caller waited for ever.
- **What is read from outside is bounded:** `bytes::decode` refuses a
  length past the bytes left, values nested deeper than
  `bytes::MOST_NESTED`, 512, and bytes after the value, where crafted
  input hung, overflowed or ran out of stack; a tuple is read only from a
  sequence of its own length. A regex that would compile to more than
  `regex::MOST_INSTRUCTIONS`, 200000, or nests deeper than
  `regex::MOST_NESTED`, 250, is refused, and matching no longer recurses,
  where a nested pattern overflowed the stack.
- **A `Url` literal cannot be steered to another server:** a host's value
  keeps only what a host name may hold, where a `\` could end the host; a
  literal of `http`, `https`, `ws`, `wss` or `ftp`, or one that begins
  `//`, has a host, refused while the program is compiled where its own
  text has none (E0486) and with a panic where a value leaves it empty.
  A path segment a value makes `.` or `..` panics at the literal, and a
  value after a joined URL never adds to its host or port, nor becomes a
  host after a joined `/`.
- **`Html` links:** the `:` that ends a scheme a value wrote any of is
  written `%3A`, the literal's own `:` too, so `"\(s):alert(1)"` cannot
  make a `javascript:` link. SVG's `xlink:href` is a link, and a hole is
  refused in what SVG's `<set>` and `<animate...>` elements set.
- **`compress::gunzip`** reads a `.gz` file of several members, as files
  joined end to end are, and `compress` takes input of 4 GiB or more,
  where it panicked.

**Tools**

- **The cache is kept to a size:** a build that wrote to it trims it at
  most once an hour, removing what no build used for a week and then,
  while it is over its limit, what was used longest ago, sparing the last
  hour. The limit is 10 GB, or `WIP_CACHE_SIZE`: bytes, a number with
  `K`, `M` or `G`, or `none`; a value that cannot be read is an error
  before a build builds. A trim at the same time as a build never fails
  it.
- **`wip cache`** says where the cache is, how large it is and its limit,
  and **`wip cache trim`** trims it now and says how much it removed.
- **The cache keeps what `clang` makes under what `clang` reads:** the
  `clang`, the flags and the IR, not the `wip` that wrote it, so a new
  `wip` compiles only what it writes differently, where each one compiled
  every part again. A C object is kept under the headers it read, so a
  header changed and changed back finds it again, and `--cpu native` by
  the processor it names, so a cache two machines share never gives one
  the other's instructions.
- **An edit compiles only the parts that name it:** each part of a debug
  build declares only what it uses and names the program's symbols by
  their own names, and a `Location`'s names are numbered by what they
  say, so a function or a panic's place added to one file leaves the
  other parts as they were.
- **`wip run`** builds a program again and runs it once more where it
  ends asking to (`std::rerun`). It and `wip test` no longer gather debug
  information for a program they run once and throw away, but a
  sanitized one.
- **The language server** shows the place a program's `editor::show`
  asks for, where the editor shows what a server asks it to.
- **`--emit llvm-ir,llvm-bc`** writes a program's IR as text and as
  bitcode from one build, and `--emit llvm-bc` no longer needs a `clang`.
- **Each command refuses an option it does not take,** as its help lists
  them, before it runs, where `wip fmt --release` and `wip fix --width
  80` were taken. `wip test --help` lists `--emit objects` and `-o`.
- **`wip fix` puts a program back where its fixes broke it,** and says
  which did, where it left the broken rewrite on disk.
- **A diagnostic draws a control character as its escape,** `\u{1b}`,
  in its source lines, file names and messages, so checking someone
  else's code cannot colour the terminal, forge output or set its title.
- **`wip bindgen`:** `--within DIR` reads a library that declares in
  several headers as one, `--package` makes its declarations `package`,
  and a struct or union written in place as a field's type is named after
  its holder and the field, `Shape_body`, where its holder was left out.
  A named struct defined inside another is declared, and fields declared
  together share their struct.
- **`wip bindgen`, breaking:** a function pointer a C function answers is
  an `Option`, as a field's and a variable's are, since C may answer null;
  and an enum is bound as the integer type C stores it as, not always
  `c_int`, so a struct that holds one is laid out right.
- **`wip bindgen` writes the values C gives:** a `static const`, by
  clang's value, where `-1` was written 1 and `1 << 4` 1; an enumerator
  past an `i64`; a `#define` number in C's radix, `0755` as 493; a float
  `#define` worked out as C does, or left out with a line saying so; a
  string's `\x` and octal escapes as bytes; strings side by side joined;
  and a float constant of a `typedef` such as `GLfloat`.
- **`wip bindgen` writes what compiles:** a function's result is read
  past its own parameters, so one answering a function pointer is not
  bound as answering nothing; a struct named as a keyword is named as it
  is declared; a macro defined again is written once, and one undefined
  not at all; a `-D` value with quotes is escaped; and a header's own
  declarations are told by the file each is in, so a `types.h` no longer
  binds `<sys/types.h>`.

**Fixes**

Programs that were accepted and then read freed memory, a stale value or
another frame are refused:

- A `val` that takes a temporary's view apart, `val .Some(first) =
  names().first() else return`, as one that names the view is (E0437).
- A view read from a part of a call's result, `word(&owned).text`, kept
  past a change to what it points into (E0436).
- A `str` read from a C string, `text.toCstring().toStr()`, kept past a
  change to `text` (E0436).
- A view of what an `is` test binds of a temporary, used after the block,
  the pass or the arm it holds for (E0436).
- A view of a local kept by a call in a `&var` parameter,
  `into.push(local)`, which reached the caller (E0437).
- A write through one binding of a pattern that replaces what another
  refers into, and a closure that writes what a binding or a `for` holds
  while it holds it (E0414).
- A closure that writes what it captured through a binding, a lending
  call, `v[0] = 5`, a `&var dyn` or an iterator it walks, which was taken
  to only read it, so a `val` was written (E0412).
- A lambda that lends a place of what it captured through another
  projection, `lend v[0]` of a captured vector (E0418).
- A lent closure in an array, chosen by an `if`, a `match` or a block, or
  assigned to a field or an element, used after what it captured was
  moved or dropped (E0436); one assigned through a `&var` parameter that
  captured a local (E0437).
- A lent closure that captured a local of a block, as the value of that
  block, an `if` or an arm (E0437); a `break` or a `continue` now drops
  the locals of the blocks it leaves.
- A lent closure made in a loop, used after the pass that made it, which
  answered what a later pass captured (E0436).
- A struct or an `Option` holding a lent closure, leaving the function
  that made the closure (E0437).
- A closure that stores one capture in another, `() =>
  names.push(name.toStr())`: the variable stored in borrows it where the
  closure is made (E0436), and a function that lends one says so in
  `keeps` (E0449).
- A closure handed to generic code as a reference to a value,
  `cloneOf(&closure)`, or unboxed by generic code from an `own<T>`
  (E0450), and a closure's `clone()` (E0337): each made code that
  outlived what it captured.
- A tail call's argument that borrows the frame through a reference, a
  view, a `str` or a lent closure kept in a local, and a `@tailrec` call
  of another instance of a generic function, which jumped into code of
  other types (E0421).
- `&var` of a variable C owns beside another reference to it in one call
  (E0413).
- A C function that takes a closure, or a function C calls that takes a
  slice, and a variable C owns that is a reference, a slice, a `str` or a
  closure (E0314).
- A field another module reads and does not write, written through a
  `match` binding (E0210).
- Two implementations of an interface whose arguments are the same for
  some choice of the type's parameters, `Conv<T>` beside `Conv<i64>`, of
  which one was taken without a word (E0340).
- An implementation's method that asks more of its type parameters than
  the interface's, or a `static fn` whose first parameter differs from
  the interface's, each of which failed in the backend (E0341).
- Type arguments that do not meet a constraint naming another parameter,
  `V: Maker<A>`, which failed in the backend (E0342); some that do and
  were refused are taken.

Wrong results:

- A `match` on an `i64`, a `u64` or wider compares the whole value, where
  `4294967296` took the arm of `0`; `fromIndex` answers nothing for a
  number far below zero.
- A slice variable that its index or its loop's body reassigns is read as
  the slice it began with, where it was read past its end.
- A generic call of an interface's method on an array gives the array's
  own implementation the array, where it read a slice's two words as one.
- A `return` among the parts of a result, `Item(name: n.toString(),
  count: f()?)`, frees the parts built so far, where the error was
  written over the half-built value.
- A `for` over a place works out its index and bounds once, where an
  index made by a call was called again on each pass.
- A struct literal works out the value after `..` after its named
  fields, as they are written.
- A type's `static fn main` is not run in place of the program's `main`.
- A debug build's check of moves reads bytes every value writes, where
  an `Option`'s unwritten payload, or padding, read as a value moved away.
- A debug build's list of the values alive is locked, where values freed
  on another thread raced on it.

Each of these crashed or hung the compiler, and the language server with
it, and now compiles or is refused with an error:

- A parameter's default of a type the call decides, `.None` of an
  `Option<S::Book>`.
- `f.clone()` of a function value, which answers the value.
- A generator a generic function answers, named in an error.
- Lending from a field of a generic view's instance in a signature.
- `?` converting into an instance of a generic error type.
- A `destroy` that drops a larger instance of its own type, checked for
  ever (E0326).
- A constant that asks `malloc` for an absurd size (E0442).
- A tail call after a local, or passing an owned parameter on.
- A type of 512 MiB or more, described to a debugger.
- An alias given a type for a length or a length for a type (E0369), a
  `main` whose error type is not text, and a C variable of `never`.
- A COFF section of more than 65,535 relocations, which a large Windows
  debug build makes.
- In the language server alone: references asked at a path that does not
  parse, and a message that is not JSON or a header with no length.

Programs refused that are valid are accepted:

- A closure lent to read that captured a `&var` parameter, beside a `&` of
  it: `both(&x, () => x + 1)`.
- A closure that writes through a binding, whose binding was then stale,
  and whose variable was warned of as never changed, a fix that broke the
  program.
- A literal built with `..` from what an arm matched, in an `if` or a
  `match` that is the arm's body (E0130).
- `Self` in a parameter's default, `other: Point = Self(x: 5)`.
- A labelled loop first in the block of an `if`, a `while` or a `for`
  (E0133).
- A generator as a call's argument, `total(for x in xs do yield x * 10)`.
- A leading-dot path whose first field is named by a keyword, `.when`.
- An integer literal in a pattern as wide as `u128`.
- A `match` on a large array, which took time quadratic in its length, and
  `val [first, ..] = arr else` on one of a million elements, which did not
  end; `[.., true]` after `[true, ..]` is no longer said unreachable.
- A missing case is said as the arm that would match it, `(a: false, b:
  .None)`, where the one said was refused when written in.

The parser and the formatter:

- `wip fmt` keeps an `if`'s braces where more of an expression follows it,
  `if c { 1 } else { 2 } + 3`, or where a branch answers a range in a
  bound, where it wrote a program that read otherwise and refused the
  file.
- `// wip fmt: off` counts after a byte order mark, and a length written
  `1_000` or in hex is printed as written.
- In an extern block a word other than `fn` where a function begins is
  refused (E0101), where it was read as `fn`, and a length past 64 bits
  (E0111), where it was kept as another number.
- A stray token in an interpolated hole, `"x \(a b) y"`, is reported
  there, and the literal goes on.
- An unexpected character no longer swallows a `?`, `@`, `^`, `~` or `'`
  after it.
- A list of 13,000 comparisons, or a pattern's path of 26,000 segments,
  no longer panics the parser.

The language server and the tools:

- Rename and references find a label in a literal or a call, a field a
  struct pattern names, `b.add(1).add(2)`, `value.value` and an `x:`
  followed by a comment; a new name must lex as one identifier.
- Signature help counts arguments from the lexer's tokens, past a character literal such as `','`.
- `wip fix` takes an unused import's alias with it, and leaves a list
  whose loop leaves the function a list.
- `wip doc` lists an array's methods apart from a slice's.
- A static library built again holds only what it is built of now, where
  a program linked the old C object.
- `wip bindgen` is built again for another library home, and `wip debug`
  loads its scripts from a home whose path holds a space.
- `wip test` keeps the build options it is given.

The C boundary:

- The C the compiler writes, a wrapper's and a library's header, says a
  struct's `@packed` and `@align`, its arrays, and the structs it holds,
  where a packed struct returned through a wrapper was written past.
- Structs cross to C as clang passes them on x86-64 and on arm64: a
  packed one, one with an eightbyte of padding, one aligned past eight or
  to sixteen, and a struct of floats an alignment pads.
- `c_long`, `c_ulong` and `c_char` are the target's, where every
  `--target` had the Mac's.
- A C file beside its module that `@source` names is compiled once, where
  the program failed to link, and an `@include` path above the module is
  refused, as `@source` and `@prefix` are.

The library:

- `fs::copy` of a file onto itself, by another name or through a link,
  is refused, where it emptied the file; it answers what closing its
  target says.
- HTTP: a request is sent again only where its kept connection answered
  nothing, where a POST that timed out reached the server twice; a
  redirect to another server sends no `Cookie`, `Proxy-Authorization` or
  `Host` of the caller's; a streamed upload redirected as a GET sends no
  body; and a relative `Location` is resolved as a URL's reference is.
- TLS: a socket that ends before TLS says so reads as `.ConnectionReset`,
  not as the end of the body, on Linux and Windows; on Linux a host that
  looks like an address and is not one written in full is refused, where
  any certificate was taken, and a read keeps to its timeout.
- A program talked to with unread output is not waited for for ever:
  dropped, its output is closed; `wait()` reads what is left and waits
  for the program, not for one it left running. `Command.output()`
  answers a failed read as the error, and `kill` sends nothing to a
  program waited for.
- `Signals` puts each signal back as it was before it was caught, so a
  program under `nohup` no longer dies of a later hang-up.
- A map's or a set's table is rebuilt at the size of what it holds, where
  one put into and taken from grew without bound.
- `Random::floatIn` and `f32In` take ends far apart, where they looped for
  ever, and panic for an infinite one.
- `path::matches` takes time the pattern's times the path's, where seven
  stars took seconds.
- JSON reads a name written twice as the last one, refuses a number past
  a `u64`, and reads back keys of `bool`s, floats and large `u64`s it
  writes.
- A channel's receiver that ends while values are sent drops each; a
  thread's stack size is rounded to whole pages, which a Mac refused; a
  reader's timeout past 24.8 days and the shortest `Duration`'s text no
  longer panic; and `Utc::at` answers nothing for a year past an `i64` of
  seconds.

Platforms:

- Windows: a batch file's arguments run no command, `"&calc.exe"` among
  them, and one with a line break is refused (`InvalidInput`).
- Windows: `isWithin` and `relative` compare a root whole and names as
  Windows does, where `\\server\shareholders` was within
  `\\server\share`; `join` and `clean` treat `\b` and `C:` as Windows
  does.
- Windows: a hidden or system file is written over, a read-only one is
  replaced and renamed over, a listing that fails part way is an error,
  and a read or write of 2 GiB or more works.
- Windows: a listener on `::` takes IPv4 connections, as elsewhere; a
  variable set to the empty text reads as set; a timed read on a pipe or
  a console keeps to its time; and `embed::textOr` refuses a whole path
  that is not there.
- A Mac: a program `launch`ed is waited for, and leaves no zombie.

**Tests and tools**

- **The bootstrap** puts the compiler it builds in place only once its
  last two stages agree, where one that failed the comparison stayed and
  was used next time.
- **The README's example** shows more of the language: errors converted
  by `?`, a `match`, a list that yields, a reference returned with no
  lifetime, and named arguments.

## 0.19.0 — 2026-11-28

**Text cut where Unicode says,** by the default rules of Unicode 16:

- **Graphemes:** `graphemes()`, `nextGrapheme(at)` and
  `previousGrapheme(at)` on `str` and `String`, and
  `String.popGrapheme()` — what a reader takes for one character, a
  letter and its accents, a flag, a family of emoji, a Hangul syllable as
  its jamo, an Indic conjunct — so a caret steps over each whole, from
  any byte.
- **Words:** `wordSegments()` hands out each piece between two word
  boundaries as a `WordSegment`, its text, where it begins, and
  `isWord`, whether it holds a letter or a number of any script;
  `nextWordBoundary(at)` and `previousWordBoundary(at)` are a caret's
  jumps. `can't`, `3.14` and `e.g` are each one word.
- **Line breaks:** `lineBreaks()` hands out each place a line may begin,
  as a `LineBreak`, and whether a line must begin there; it measures
  nothing and hyphenates nothing.
- Each passes every case of Unicode's own tests, which the library's
  tests read. The types are `std::text`'s.

**The language**

- **An owned `dyn`:** `own<dyn I>` is allowed wherever an `own<T>` is, a
  value on the heap of any type that implements `I`, lent as a `&dyn I`,
  and an `own<T>` becomes one where it is expected, as a `&T` becomes a
  `&dyn`. A type that holds a view, or a type parameter, behind one is
  refused, E0505. The reference's interfaces page says when to write an
  enum, a type parameter or an owned `dyn`.

**The library**

- **`Arena.lease(handle)`** takes a value out as a `Leased`, whose
  `value` is lent beside the arena's owner, and `giveBack` puts it back
  under the same handle. While it is out, `get` and `contains` see it
  away, and a walk and `len` leave it out; `arena[handle]`, `remove`, a
  second lease and a `Leased` dropped without being given back panic,
  saying it is out.
- **`queue.waker(token)`** makes an `io::Waker`, whose `wake()`, from any
  thread, makes the queue's wait answer an event with that token: a
  kqueue's user filter on a Mac and iOS, an `eventfd` on Linux, a socket
  pair over the loopback on Windows. Wakes before a wait are one event,
  and none is lost; a waker that outlives its queue wakes nothing.
- **`time::Timers<T>`** keeps values by when each is due: `add` answers a
  `Timer`, `cancel` takes it out, `due` takes out what is due in order,
  and `untilNext` is any loop's timeout.

**Fixes**

- **`Vec::withCapacity` given a negative count** made a vector that
  wrote past its end at its first push; it panics where the vector is
  made, its trace naming the call.

**Tests and tools**

- **Unicode's tables** — the case, width and category tables and the
  segmentation tables — are written by `tools/unicode`, a program in Wip,
  from Unicode's files kept beside it, where Python scripts wrote three of
  them. The tables are the same bytes. The gate checks them with the
  compiler it has just built, on every system, Windows too, and no longer
  skips the check where Python's Unicode is another version.
- **The fuzzer** is built as `target/fuzzer`, beside the `target/fuzz`
  it works in, and reads a text block's lines without the space that ends
  them.
- **The README** is in the usual order — what Wip is and an example,
  its features and status, how to install it, a quick start — and how to
  build, test and check a change is in `CONTRIBUTING.md`. Every link and
  anchor in a published document resolves.

## 0.18.1 — 2026-11-25

What CI on Windows' new runners found, whose `clang` is 22.

- **A local's life is marked as the build's `clang` reads it:** `clang`
  22 takes the marks without their size, and read the sized ones only
  through an upgrade that left a module's text and its bitcode read
  otherwise. The backend asks the `clang` once, and keeps its answer, and
  writes the marks without their size for 22 and later and with it for 15
  to 21. IR written with no `clang` there, `--emit llvm-ir` or `llvm-bc`,
  and with `WIP_LLVM_LIFETIMES=sized`, is read by every `clang` from 15.
- **The tests of reading a float** check each halfway point between two
  floats, and the text a digit either side of it, against the float it is
  nearest, not against C: Windows' C library reads no more than 768
  digits of a number, and read the text a digit above a halfway point as
  the tie. Wip read it right. Where the halfway point is a whole number,
  the text below it is now one less than it, where it was not.
- **`scripts\verify.ps1`** checks the table of powers of ten, as
  `scripts/verify.sh` does.

## 0.18.0 — 2026-11-24

**Breaking:** what the checker accepted and the build then got wrong is
refused. An `if` whose value is wanted, with a branch that answers
nothing — empty, or ending in a statement — is mismatched, as a block
that answers nothing is. `lend lend x` is refused, and so are empty
angle brackets, `Vec<>` and `fn f<>()`; a list passed where a `&Vec<T>`,
a `&Set<T>` or an `own<…>` of one is expected is a list, and the types do
not match. A program nested more than 10,000 levels deep is refused,
E0137, and a constant table of more than 16,777,216 elements, E0488.

**Sanitizers.** `wip build`, `run` and `test` take `--sanitize address`,
which stops a program that reads or writes memory it does not own —
past an end, after a free, or a variable after its block ends, which
every build now tells LLVM — and `--sanitize thread`, which reports two
threads that reach one place, one writing, with nothing to order them.
A sanitized build's C and its link are the backend's `clang`'s. The
prelude's `SANITIZER` says which a build has. Windows has neither
runtime on arm64, nor the thread one at all.

**The language**

- **A float's text, and a float read from text, are worked out in Wip,**
  where C's `snprintf` and `strtod` did: the same text as before, byte for
  byte, `%g` with the digits it takes to read back and `precision:` as
  `%.<n>f`, and the same nearest float read; but the same on every
  system — a negative `NaN` is `nan` on Linux too — and in a `@comptime`
  constant, which could neither write nor read one. The compiler reads a
  program's float literals the same way. Reading is faster than `strtod`.
- **A program nested deeply compiles:** every phase runs on a stack of 1
  GiB, where about 600 parentheses or 2,000 `else if`s overflowed it. A
  constant whose calls nest more than 10,000 deep stops, E0443, naming the
  ten innermost.

**The library**

- **`future::withStack(bytes, body)`** runs `body` on a thread with that
  much stack, and a thread `std::future` starts has as much as the thread
  that starts it, 8 MB to 1 GiB.
- **`std::tls` on a Mac** reads and writes a connection's state in one
  step, where the thread Network.framework calls and the program's raced.

**Fixes**

- **A match arm's binding** was read and written after its life had
  ended, in a release build, where its value was copied out of it, and
  where each alternative of an arm binds it.
- **A struct with a field moved out of it, given a new value whole,**
  dropped its old value whole, the field moved out with it.
- **A release build of a program with a constant whose debug information
  is a signed number nine bytes long** stopped the compiler.
- **The checker panicked** on a lambda in a top-level `assert`, a `for`
  over a type that leaves out a method of its `Sequence`, a C struct that
  holds itself, a C function with nothing before its `...`, and arguments
  in each other's places with one too many.
- **A buffer of more bytes than an `i64` counts** says it is more than
  memory holds, as any allocation memory cannot meet does.
- **The formatter** keeps a comment above the one statement of a branch,
  and writes `...` where it stands.
- **On Windows,** a module's C and C++ are compiled by the backend's
  `clang` where `CC` names none; and a package that says `@app`, built as
  a library for iOS, is written as a library.

**Tests**

- **`tests/fuzz`, the checker's fuzzer:** cases of moves, lends, views,
  branches and loops by the thousand, run with every value's end checked,
  sanitized, in a debug build and a release one; `--mutate`, every case
  and example changed and checked, built, run, formatted and asked of the
  language server; `--engines`, functions of numbers worked out while the
  program is compiled and as it runs, in both builds. The gate runs a few
  rounds of each.
- **`scripts/sanitized.sh`** builds the compiler with `--sanitize address`
  and runs the gate's checks and its own tests with it, `--ports` each
  port's tests too, `--threads` the library's and the compiler's with
  `--sanitize thread`.

## 0.17.4 — 2026-11-18

- **A method called through a `&dyn` reached through a reference** — an
  element of a `Vec<&dyn T>`, a map's value, a `& &dyn T` parameter —
  stopped the compiler while it wrote the program. The call reads the
  method's table from the `&dyn` it reaches.
- **`Log::toSystem` on Windows** gives its records to the Event Log, under
  the program's name, where it called `syslog`, which Windows does not
  have, and a program that used it did not link.
- **`--target all` checks Windows,** on arm64 and on x86-64, beside the
  Macs, Linux and iOS; `--help` names the Windows targets.
- **The reference:** the standard library's page is four, the prelude
  and the collections, threads, the system, and connections and formats;
  the table of modules says where each is. What had stopped being true is
  corrected — a `&` kept as a view, a slice and a `&dyn` among them, and
  how Wip is installed — and what was missing added, among it the
  prelude's `Collect`, `Template` and `Location`.
- **The README** installs on Windows with one PowerShell block, and says
  how Windows is checked.
- **CI** checks out with `actions/checkout` v5.

## 0.17.3 — 2026-11-16

- **The character tables' scripts** read and write their files as UTF-8,
  with LF line endings, on every system: on Windows, where Python opens a
  file in the system's code page, the check of `category.wip` could not
  read it. The tables are the same bytes.

## 0.17.2 — 2026-11-16

- **`scripts\verify.ps1`** writes a step's log even when the step says
  nothing: a compiler built without a warning left none, and the check
  for warnings, which reads it, stopped the gate on Windows.
- **CI runs once for a version,** on its branch, and not again for its
  tag, which is pushed with the same commit.

## 0.17.1 — 2026-11-16

What the first run of CI on Windows found, which was in the tests and the
reference, not in Wip.

- **Assembly on Windows x86-64** takes its arguments in `rcx` and `rdx`,
  where every other x86-64 system has them in `rdi` and `rsi`: the
  reference's example, and the gate's, choose with `#if defined(_WIN32)`,
  as they choose Apple's underscore.
- **The gate asks no `nm` on Windows,** where a program's names are in its
  PDB, which `nm` does not read.
- **`scripts\verify.ps1`** says what `scripts/verify.sh` says, step for
  step, and checks on Windows what only Windows compiles: that the
  compiler builds itself without a warning, and `wip fmt`.
  `scripts\bootstrap.ps1 -Kept` keeps the seed's compiler it built
  before, as `bootstrap.sh --kept` does.

## 0.17.0 — 2026-11-15

**Breaking:** `std::http` sends to a `Url`, lent, where it took text.
A literal is one where it is expected, so `http::get("https://…/\(id)")`
compiles as before, its holes now encoded. Text that is not a literal —
a variable, a command-line argument — is read first:
`http::get(&Url::parse(&text)?)`; a URL kept in a local says its type,
`val url: Url = "…"`, and is lent, `Request::get(&url)`. `Request.url()`
answers a `&Url`.

**Windows,** on arm64 and x86-64: the compiler runs there, built from its own seed
with Visual Studio's Build Tools and their Clang alone
(`scripts\bootstrap.ps1`), and builds programs linked by Microsoft's
linker, `main.exe` with `main.pdb` beside it, a library `.lib` or `.dll`.
The library is there on Windows' own calls — files, paths with either
separator, processes, threads, sockets on Winsock, TLS on SChannel,
`http`, the event queue, watching on `ReadDirectoryChangesW`, a panic's
trace — but for `std::compress`, which needs a zlib Windows has not, and
`std::users`, signals and `fork`, which are a Unix's; what is declared for
another target alone is said to be, where a program reaches for it. A
file `name.windows.wip` or `name.unix.wip` is compiled for that family
alone. On x86-64, C is called by Microsoft's x64 rules: a struct of one,
two, four or eight bytes crosses as an integer of its size, any other as
a pointer to a copy.

**The language**

- **A template's literals are checked while the program is compiled.** A
  template may declare `static fn refusal(pieces: &[str], joined: &[bool]):
  Option<Refusal>`, which the compiler runs for each literal that builds
  it; what it refuses is an error at the hole, or at the byte of the
  literal's text as the source writes it (E0486). `Html` and `Xml`
  declare one, so a hole in a `<script>`, an `on…` attribute or a tag is
  an error where it is written, in the editor too, not a panic the first
  time the page is written.
- **A template may finish what a literal built:** where it declares `move
  fn finished(): Self`, the literal ends with that call, at the literal's
  place (E0487 for one of another shape).
- **A literal where a `&` of a template is expected** builds it, a
  temporary, and lends it.

**The library**

- **`Regex` is a template.** Where one is expected, a literal is its
  pattern, checked while the program is compiled; a hole's value is
  matched as the text it is, and a hole of a `Regex` is joined as a group.
  A hole inside a class, inside braces or after a `\` is refused.
  `regex::escape` and `Regex::pattern()`.
- **Waits that give up, a lock only tried, and a value made once.**
  `Mutex.lockWhenWithin`, `Receiver.receiveWithin` and
  `Future.pollWithin` wait at most a `Duration`, measured on the clock
  that only goes forward; `Mutex.tryLock` locks only where no one holds
  the lock; and `sync::Lazy<T>` is a value made by the first thread that
  asks for it and lent to every thread after.
- **`std::url::Url`,** a URL's text and its parts, `Url::parse`, and a
  template: each hole of a literal is percent-encoded as the part it
  stands in needs, so a value can never add a path segment or a query
  parameter; a `Url` joined at the start is the URL the rest goes on
  from. `UrlError` says what is wrong with a URL and at which byte.

**Examples**

- **`fetch`** reads its URL with `Url::parse`, and says one is not a URL
  before it connects.

## 0.16.0 — 2026-11-12

Programs written for 0.15 compile as they did: an interpolated literal
builds the `String` it built wherever no other type is expected of it.

**The language**

- **An interpolated literal builds the type expected of it.** Where a type
  that implements the prelude's new `Template` is expected, the literal's
  own text goes to its `pushLiteral` and each hole's value to its
  `pushValue`, lent, with the hole's options as named arguments; a hole
  of the type itself is joined by `pushBuilt`. So the type decides what a
  value becomes in it: a query that binds each value as a parameter, a
  page that escapes it. A literal with no holes where a template is
  expected builds one too. `String` is a template, the one built where no
  other is expected. A hole's option or value that its `pushValue` does
  not take is refused at the hole (E0134, E0342).

**The library**

- **HTML and XML, `std::markup`.** `Html` and `Xml` are templates: every
  value written into one is escaped as its place in the page needs, with
  no call to say so. `Html` reads where each hole is: it escapes text and
  quoted attributes, writes a link's `:` as `%3A` where it would make a
  scheme that runs a script, and refuses a hole in a `<script>`, a
  `<style>`, an `on…` attribute, an unquoted value, a tag or a comment,
  with a panic at the hole. `Html` is joined only between tags;
  `Html::joined` and `Html::trusted` are there for lists and for HTML
  another writer made.
- **Secrets, `std::secret`:** `bytes` and `fill` from the system's
  generator for secrets, and `equal`, two secrets compared in a time that
  does not say where they differ, which the optimiser is kept from ending
  early.
- **Digests:** `sha1`, `sha512` and their running `Sha1` and `Sha512`
  beside SHA-256, and HMAC over each: `hmacSha1`, `hmacSha256`,
  `hmacSha512`.
- **Sorted collections:** `SortedMap` and `SortedSet`, `Map`'s and `Set`'s
  functions kept in the order of their keys, with `first`, `last`,
  `positionOf` and `within`.
- **Dates:** `Utc::at(year:, month:, day:, …)`, which refuses a day the
  month does not have; `Utc::parseIso`, RFC 3339 with any offset; `after`,
  `before` and `since`, as `Instant` has; and `addDays`, `addMonths`,
  which keeps a month's end, and `daysSince`.
- **The environment:** `io::setEnv` and `io::unsetEnv`, which panic where
  a second thread runs, since another may be reading it, and
  `io::environment()`, every variable.
- **Paths and trees:** `path::clean`, `relative`, `withExtension` and
  `matches`, a glob as git matches one; and `fs::walk`, every entry under
  a directory, with a closure that says which directories to enter.

**The tools**

- **`wip doc`** writes its pages as `Html`.

**Examples**

- **`bookmarks`:** a page and an RSS feed of bookmarks read from a file,
  built as `Html` and `Xml`, a link that would run a script among them.

## 0.15.0 — 2026-11-09

Programs written for 0.14 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead, and `wip
fix` writes the rest.

**The language**

- **A named argument whose value is the variable of its name is written
  once:** `Point(x:, y:)`, `Log(least:, write:)`, in a call, a struct's
  and a variant's build and `panic`'s `at`. `x: x` is a warning (E0485),
  and `wip fix` writes `x:`; so do the fixes that build a struct.
- **A closure lent for the call may have a default:** a parameter of
  type `&(…) => R` or `&var (…) => R` may default to a lambda that
  captures nothing or a function's name, so a builder's children, where
  most elements have none, say so once. Any other default for a
  reference is still refused (E0330).
- **A `dyn` is only behind a reference, wherever it is written:** inside
  a type's arguments, `Vec<own<dyn Shape>>`, and in a function type's
  parts, as well as in a field, a parameter or a result, and in a local's,
  a constant's and a type argument's type. The error points at the `dyn`
  and says what to write instead: an enum of the kinds, or a type
  parameter. **Breaking:** these were accepted before (E0344).

**The library**

- **A module for logs, `std::log`.** A `Log` keeps records at its least
  level or above and writes them to standard error (`Log::toStderr()`),
  to the system's log through `syslog` (`Log::toSystem()`), or to a
  closure of the program's own (`Log::to`); `Log::none()` keeps nothing.
  A function that logs takes the program's log as `implicit log: &Log`,
  and each record knows the file and line of the call that made it. One
  log is shared by every thread it is lent to.
- **A walk with positions,** `values.indexed()`, of a slice, an array
  and a `Vec`: each element lent with its index. `forwards().enumerate()`
  on a list is a warning (E0482), and `wip fix` writes `indexed()`.
- **The binary format spells each name once:** a field's or a variant's
  name is written in full the first time it comes, and as the place it
  was written each time after, so a list of a thousand records spells its
  fields' names once. Bytes written by an earlier version are read as
  they were.

**The tools**

- **Shorter forms:** `String::of(text)` of a `str` where a `String` is
  expected (E0483) and `Vec::of` of a list written where a `Vec` is
  (E0484) are warnings, and `wip fix` takes them away.
- **An empty list whose annotation was refused** is no longer also told
  it needs one (E0315).

## 0.14.0 — 2026-11-06

Programs written for 0.13 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead, and `wip
fix` writes most of it.

**The language**

- **A loop of one statement is written after `do`,** with no braces:
  `for name in names do` and the body on the next line, `while i < n do`,
  and a list's loop, `[for e in elements[1..] do yield analyze(&e)?]`.
  `do` takes a call, an assignment, a `yield`, a jump or an `if … then`
  without an `else`; a loop, an `if` with an `else` or a `match` after it
  is refused, with the fix that writes the braces. **Breaking:** `do` is
  a keyword.
- **A reference is passed on with its `&`:** a name that holds a `&T`,
  given to a call, is lent with `&` as a value of the caller's own is,
  `size(&values)`. **Breaking:** one passed by its name alone is refused
  (E0476), and `wip fix` writes the `&`.
- **`yield` is a branch,** `if c then yield x` and `.Some(v) => yield v`,
  and a list that yields where nothing expects a collection is a `Vec`;
  `own [ … ]` and `own for` still make a buffer. A value beside a branch
  that yields, which the statement would drop, is refused (E0477).
- **A list is any collection:** `val primes: Set<i64> = [2, 3, 5]`, a
  `Map` of pairs, a `String` of characters, and a type of a program's own
  that implements `Collect<T>`; `T::collect(iterator)` makes each.
  **Breaking:** `Map::fromPairs` and `PriorityQueue::fromPairs` are
  `collect`, and `Iterator.toSet()` is gone.
- **A variant of one field is a function of it,**
  `result.mapErr(HttpError::Io)`, `map(Option::Some)`; and **a generic
  function goes where a closure is expected,** its type arguments learnt
  from the closure's type.
- **A struct's fields as a value,** `c::fieldsOf<T>()`: each field's name,
  where it lies, its size and the numbers it is made of, as C lays it
  out, which a top-level `assert` checks while the program is built.

**The tools**

- **`wip fmt` puts every body of one statement on the line below its
  `then` or `do`,** and a blank line after it before the next statement;
  a guard's `else` and an `if … else` inside an expression stay on one
  line. Every program is laid out again.
- **What is never used is said:** a `var` nothing writes, a local, a
  binding and a parameter nothing reads, an import nothing names and a
  module's function nothing calls are warnings, E0470 to E0475; a program
  with errors is told none of them.
- **Shorter forms:** a lambda that only calls a function is its name
  (E0478); a `Vec` declared empty and filled by the loop after it is the
  list that yields (E0479); a list built only for `sum`, `max` or `min` is
  the generator (E0480); a loop over a slice or a `Vec` that only searches
  is `any`, `all` or `find` (E0481).
- **`wip fix` applies them all,** with what is never used but a function,
  and the `&` of E0476; `--target` fixes code for another system with the
  rest. A fix that would take a comment with a loop is not offered.

**The library**

- **A tuple of four is encoded and decoded,** as tuples of two and three
  are.

**Speed**

- **A generator walked by a loop no longer tests where it stopped on each
  step** in a release build: `zip` and `chain` written as generators are
  as fast as the library's adapters, or faster.

## 0.13.0 — 2026-11-03

Programs written for 0.12 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead.

**The language**

- **A function is told where it was called from.** The prelude's
  `Location` is a place in a program: its file, line, column and
  function. An implicit parameter of that type, `implicit at: Location`,
  is filled where nothing of its name is with the place of the call; a
  helper that takes one and calls another hands its own on, so the place
  is the first call into the chain. `panic(message, at: at)` reports that
  place, so a helper panics at the line that called it.
- **A pattern tests what a box holds, at any depth:** `.Node(left:
  .Leaf(n), ..)` where the node holds its children in `own` fields,
  `.Some(.Leaf(n))` of an `Option<own<E>>`, in `match`, `is` and `val …
  else`. A binding in a box refers to the value where it lies, and `match
  move` takes it out, freeing the box.
- **What a guard's `is` binds reaches its arm:** `.Some(entry) if
  entry.next is .Some(n) => n + 1`.
- **`match move` of a box** took what it held and then dropped it again,
  which crashed where it held a `String`; it frees the box and drops only
  what the pattern left.

**The library**

- **`unwrap`, `get`, `atLast`, `remove`, `insert`, `copyFrom` and the
  library's other checks panic at the line that called them,** with the
  library's line among the calls below. **Breaking:** a function with an
  implicit parameter is not a value, so these are no longer passed as
  one; a lambda that calls one, `(o) => o.unwrap()`, is.
- **An element or nothing,** `values.get(index)`, where `values[index]`
  would panic, of a slice, an array and a vector; and **a byte of text or
  nothing,** `text.get(index)`, by value, `line.get(at) == b'/'`.
- **A value taken out of its box,** `unbox(boxed)`, which frees the box.

**The tools**

- **`wip test` runs every test,** each in a process of its own, so a
  failure ends only its test: the run says `FAILED` under it with what it
  printed and its panic, goes on, and names the tests that failed at the
  end. With `WIP_CHECK_LEAKS`, a leak fails the test that left it.
  **Breaking:** what a test that passes prints is no longer shown, and
  tests no longer share a process, so one does not see what another left.
- **Completion after a leading dot** offers what the type expected has:
  an enum's variants, and, in a value, the type's functions that answer
  it.
- **Clearer help:** a `?` in a lambda says it leaves the lambda, not the
  function around it, and how `Result::collect` gathers many values for
  one `?`; a value behind a reference that cannot be moved is told to
  copy, where it was told to `match move`, which cannot take it either.

## 0.12.0 — 2026-10-31

Programs written for 0.11 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead.

**The language**

- **A value where an `Option` or a `Result` is expected is its `.Some`
  or its `.Ok`:** `return found` from a function answering `Option<T>`,
  `val limit: Option<i64> = 10`; a function answering `Result<void, E>`
  ends with nothing, or `return`. `.None` and `.Err(…)`
  are still written. A `.Some(…)` or `.Ok(…)` the type expected says is a
  warning, and `wip fix` takes them away.
- **An integer literal where a float is expected is that float:**
  `Color(r: 255, g: 140, b: 0, a: 255)`, `width / 2`, `if held then 1
  else 0` of an `f32`, and `[0, 0.5, 1]`. A literal the float cannot
  hold exactly, as `16_777_217` is for an `f32`, is refused.
- **A type's function named from the type expected,** `.name(…)`, as a
  variant is: `Sizing(width: .grow(), height: .fixed(60.0))`,
  `Mat4::lookAt(eye, look, .unitY())`, `val every: Duration =
  .millis(500)`.
- **An enum whose variants carry nothing compares and hashes** without
  `@derive(Eq, Hash)`, and is a map's key as it is; a `@derive` that says
  so is a warning `wip fix` takes away. It also answers **`name()`**, the
  name its variant is written with, and **`fromName(text)`**, the variant
  of that name or nothing.
- **A box compares, orders, hashes and is written as what it holds,** so
  a recursive type whose children are `own` derives `Eq`, `Ord`, `Hash`
  and `Text`.
- **A line that starts with `-`** and whose value nothing uses is
  refused as a line cut short, with the fix that joins it to the line
  above: `total = a` then `- b` on the next line computed `a`.
  **Breaking:** such a statement compiled, and did not subtract.
- **`own f` of a function's name** is refused, as `&f` is, with the fix
  that takes the `own` away; it crashed the compiler.

**The tools**

- **`wip fix`** makes three more fixes: a byte written as a character
  cast, `'[' as u8`, becomes `b'['`; a `@derive(Clone)` on plain data,
  which clones without it, goes; and so do the wrappers and the
  `@derive`s above.

**The library**

- **`std::text::Scanner`:** text read from the front by position — the
  next byte or character looked at, taken, taken where it is the one
  expected, skipped or taken while a test holds, what was read cut out,
  and a line and a column worked out where an error needs one.
  `std::json` reads with it.
- **A vector of plain data is emptied in one step:** `clear`,
  `truncate` and its drop set its length, where they touched every
  element.

## 0.11.0 — 2026-10-24

Programs written for 0.10 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead.

**The language**

- **A narrowing that does not fit panics.** `as` between integers gives
  the same number in the new type, or panics with the value and the type,
  `300 does not fit in a u8`, as arithmetic that does not fit does; a
  constant that does not fit is refused where it is written. `as%` keeps
  the low bits, which is what `as` did: for a byte taken out of a word,
  or the same bits read with the other sign. An `as%` of a value the type
  holds is a warning whose fix writes `as`. **Breaking:** where a program
  cuts on purpose, it writes `as%`; a narrowing that cuts by mistake now
  panics where it happens rather than going on with a wrong number.
- **An `assert` in a generic's signature**, after its result: a fact
  about its type and length parameters, `assert(c::sizeOf<C>() <= ROOM)`,
  checked while the program compiles for each set of type arguments a
  call gives, and an error at that call where it does not hold.
- **A generator's type named.** A function that yields may name the type
  it answers, `fn split(text: str, separator: str): Iterator<str> as
  Split`, which a field, a result or an argument may then be.
- **Implicit parameters in generic code:** an implicit's type may name
  the function's type parameters, and those of the type a method extends.
- **A generic struct built without its type arguments** is told them by
  the arguments beside it, `written(Writer(scale: 10), draw)`.
- **An `Option` in the room of what it holds:** `Option<&T>`,
  `Option<own<T>>` and an optional function are one pointer, an optional
  `bool` one byte, an optional `char` four; an `Option<&T>` crosses to C
  as the pointer, null for nothing.
- **A closure as a block,** `c::Block::of(own (…) => …)`, for what
  Apple's systems call back.
- **Generators run as fast as a loop written out:** a generator keeps
  between calls only what it needs then, and is spliced where it is
  walked.

**The tools**

- **`wip fix`** makes the fixes of the warnings that change no meaning —
  a copy where a move would do, a `move` the compiler infers, a `clone()`
  of plain data, now a warning of its own — over a tree, round after
  round; `--check` writes nothing.

**The library**

- **`madeBy((i) => …)`:** an array made by a function of each index, its
  length and element type the type expected's, of any element type.
- **`std::text`'s pieces, lines, words and characters** are generators,
  `text::split(t, ",")` and the rest, which the methods `split`, `lines`
  and the like answer; `rsplit` is several times faster. **Breaking:**
  `Split::of(t, ",")` and its kind are `text::split(t, ",")` and the like.
- **The library's files for one system** are named for it, and read for
  that system alone.

**Fixed**

- A library module's file named for a system was read for every system.

## 0.10.0 — 2026-10-19

Programs written for 0.9 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead.

**The language**

- **A method's type arguments** are written after its name where the
  call's `(` follows, `response.json<Vec<i64>>()`, as a function's are.
  And what is expected of a value says them through `?` and through a
  method called on it: `val numbers: Vec<i64> = response.json()?` and
  `val numbers: Vec<i64> = json::decode(text).unwrap()` compile, where
  they asked for the type to be written. **Breaking:** `f(a.x < b, c >
  (d))`, comparisons after a field in an argument list, reads as type
  arguments, and is refused with a fix that adds the parentheses.

**The library**

- **`std::http`:** an HTTP/1.1 client, in Wip over `std::net`.
  `http::get(url)`, and a `Client` that sends any `Request`, keeps its
  connections, follows redirects and stops waiting after its timeout;
  `https` through the system's TLS; gzip asked for and undone; a body
  read as it comes, `client.open(request)`, so that one larger than
  memory is never held whole, and sent from a file or from any
  `io::Read`, `client.upload(request, &var source)`; JSON both ways; a
  Unix-domain socket.
- **`std::tls`:** `TlsStream`, a TLS connection whose server's
  certificate the system checks: OpenSSL 3 on Linux, Network.framework
  on a Mac and iOS, its blocks laid out in Wip.
- **`std::compress`:** gzip, zlib and raw deflate, at once or in pieces
  through an `Inflater` and a `Deflater`, over the system's zlib.
- **`io::Read` and `io::Write`,** what bytes are read from and written
  to: a `File`, standard input, a connection, a program's input, a
  response's body; `io::copy(&var from, &var to)`; `io::stdout()` and
  `io::stderr()`, in order with `print`. **Breaking:** `File.writeBytes`
  is `writeAll`; a `net::Stream` is read, and it and a
  `process::Connected` written, through `var`; `IoError` has
  `InvalidData` and `TimedOut`, and `EPERM` is `.Denied`.
- **`std::base64`, `std::hex` and `std::url`:** bytes as text, each an
  `encode` and a `decode` that says where text is wrong: base64 in both
  alphabets, padded or not; two hexadecimal digits a byte; and
  percent-encoding for any part of a URL.
- **`digest::crc32` and `digest::adler32`,** and `Crc32` and `Adler32`
  for bytes in pieces.
- **What a server asks of the system:** `std::users`, a user or a group
  by name or number; a file's owner, `fs::setOwner` and `fs::setMode`;
  `process::fork`, `newGroup`, `sendToGroup`, `becomeUser`,
  `changeRoot`, `setCurrentDir`, `limit` and `setLimit`.
- **`net::Stream::tcpWithin`,** a connection that gives up after a time.
- **`future::both`.** **Breaking:** it was `future::together`.

**Fixed**

- A binding of an `is` whose test failed, followed by a `return`, could
  drop what it never held: a variable's drop flag is false from the start.
- A `&var dyn` parameter lent on to another call, `inner(&var source)`.
- A release build in parts, where a type's interface table named a
  small function another part had.
- On a Mac, a write to a program that had ended ended this one where
  another thread was running; on Linux, a TLS write to a server that had
  gone could too.

## 0.9.0 — 2026-10-18

Programs written for 0.8 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead.

**The language**

- **A range is a value:** `lo..hi` and `lo..=hi` stand wherever an
  expression may, of the prelude's `Range<T>`, which is an iterator:
  `(0..4).any((i) => taken[i])`, `(1..=n).sum()`, `val counted = 0..n`.
  A `for` counts a range and a slice takes one, as before; the operator
  binds looser than every other but assignment.
- **Constants of a type:** a `val` among a type's members — in a
  struct's or an enum's body, or an `extend` block — is a constant of
  the type, reached as `Type::NAME`, as its static functions are. Every
  integer type has `MIN` and `MAX`, `i64::MAX`; `f32` and `f64` have
  `INFINITY`, `NAN`, `MAX`, `MIN` and `EPSILON`. A type with
  parameters, and a block that implements an interface, hold none
  (E0370).
- **A module's own names come before the prelude's:** a name a module
  declares or imports is the module's, and the prelude's item of that
  name is reached by its path, `std::prelude::Text`. A program may name
  its own `Index` or `Range`, and the prelude can grow without taking a
  program's names.
- **An array maps to an array:** `xs.map(f)` of a `[T; N]` answers a
  `[U; N]`. **Breaking:** where it was kept as a `Vec`, write
  `xs.copies().map(f).toVec()`.

**The library**

- **`std::watch`:** a `Watcher` says which of the files and directories
  it watches changed since it was last asked — FSEvents on a Mac,
  inotify on Linux — and its `descriptor()` is ready while a change
  waits.
- **`io::EventQueue`:** a program waits on many descriptors at once — a
  listener, its connections, a watcher, a pipe — each with a number of
  its own, until one is ready or a time passes. kqueue on a Mac, epoll
  on Linux.
- **`process::Signals`:** Ctrl-C, a request to end, the terminal going,
  Ctrl-\ and a child's ending, caught and told when the program asks,
  with no handler running at a moment of the system's choosing.
- **`sync::ring<T>(capacity)`:** a ring between two threads, one filling
  and one draining, without waiting, a lock or an allocation: what an
  audio callback is handed its work through.
- **`PriorityQueue<T, P: Ord>`** in `std::collections`, the smallest
  priority first, equal ones in the order pushed.
- **`std::fs`:** `writeBytes`; `replaceFile` and `replaceBytes`, which
  replace a file so that a reader, or a program stopped while writing,
  finds the old file or the new one and never part of either; and
  `TempDir`, a directory of the system's temporary files removed with
  what it holds where the value ends.
- **Numbers at a place in bytes:** `bytes::u32le(&header, 4)` and
  `bytes::putU32le(&var header, 4, size)`, for every number a
  `bytes::Reader` reads, each checked once and one load or one store.
  A `Reader` reads through the same, faster.
- **`InlineVec`'s `readInto`** lends the room past what it holds to a
  read, and holds as many as the read filled.

**Faster**

- A slice's, a text's and a vector's length is known never to be
  negative, so the optimiser drops the bounds checks it implies.
- `str.indexOf` and a byte's search go through C's `memchr`.
- A copy of a few bytes is a load and a store: `std::libc`'s `memmove`
  answers its destination, as C declares it, so the optimiser knows it.

**Tools**

- **A release build describes every variable** to a debugger, even one
  the optimiser dropped every use of; a value held in pieces may show as
  it was.
- **`wip fmt`**, completion after `Type::`, `wip doc` and the editors'
  grammar know a type's constants; the grammar knows a range as a value.

## 0.8.0 — 2026-10-17

Programs written for 0.7 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead.

**The language**

- **Generics over a length:** a struct, an enum or a function may take
  `val N` among its type parameters, an `i64` known where the program
  compiles. It stands wherever an array's length may, `[T; N]`, and in
  the code it is the number each use gives. A use gives a number in a
  type, `Ring<f32, 4>`, a constant's name, or leaves it to be inferred
  from an array, `total([1, 2, 3])`. A type does no arithmetic on a
  length, `[T; N + 1]`, and an interface takes none (E0369, which also
  refuses a length where a type is expected, and a type where a length
  is). `extend [T; N]` gives every array the methods of a module's own
  interface.
- **A local of a literal takes its type from its first use:** `var sum =
  0.0`, then `sum += sample` of an `f32`, is an `f32`; so is `val side =
  if dx >= 0.0 then 1.0 else -1.0` before `side * halfX`. The first use
  decides as the literal written there would — an operand, an argument,
  a field, a `return`, a place lent to Wip or to C, a value assigned —
  and where it says nothing, the local is `i64` or `f64` as before, and a
  later use that wants another says where the first use was and what to
  write. Nothing that compiled changes its meaning.
- **On an operator's left as on its right,** what takes its type from
  beside it takes it: `(if c then 1.0 else -1.0) * x` and `(1.0) * x`,
  which were refused, are of `x`'s type.
- **A copy with fields changed takes what it owns:** `Name(field: value,
  ..base)` moves out of `base` each field it does not name that owns
  memory, as writing the field out would, where it copied plain data
  alone; and `.Variant(field: value, ..self)` builds a variant from the
  one a `match` or an `is` around it matched.
- **A binding only read holds its place to its last use,** not to the end
  of its arm or block: after `if node is .Leaf(value)` and the last use of
  `value`, the place may be assigned, moved or lent `&var`.
- **A keyword names a field where a field's name is expected:** `when`,
  `then`, `type` and the rest, declared, after a `.`, in a literal and in
  a pattern; a derived `Decode` reads a format whose keys are keywords.
- **A closure given to a call lends the result only what calling it may
  give back,** so `self.items.find((x) => x.name == name)` borrows `self`
  and not `name`.
- **A reference chosen by a branch** is held in a `val` without its type
  written, as one `&place` alone was.
- **A lambda's result may be a tuple:** `(n: i64): (i64, i64) => (n, n +
  1)`.
- **A guard broken after any operator** goes on to its next line, where
  only `&&`, `||` and `|` let it.

**The library**

- **`InlineVec<T, N>`:** at most `N` values held where the vector is —
  in a local, a field, an element — never allocating, with a `Vec`'s
  methods but those that would grow it: `push` panics where it is full,
  `tryPush` answers `false`. It holds what owns memory as well as plain
  data, and is plain data where its element is.
- **What keeps elements clones them:** `filter`, `partition`, `min` and
  `max` of a slice or a `Vec` are there for any element that clones,
  answering clones, where they were for plain data alone.

**Errors**

- A method not found names the methods named like it, not every method
  of its type.
- A list asked for `count` or `toVec` is told it has `len`, or is one
  already, with the fix.
- A variant's `..base` refused is the one error, the values it names
  still checked.

**Tools**

- **`wip fmt`** does not break a guard's chain before its dots, where a
  line that starts with `.` would begin the next arm.
- **`wip bindgen`** writes a C field named like a keyword as C names it.
  **Breaking:** a binding written again names it `type` where it named it
  `type_`.
- **iOS:** a program in the simulator is started by a launcher `wip`
  builds with Xcode, where the Mac's shell, which an iOS 26 simulator
  refuses, started it.

## 0.7.0 — 2026-10-15

Programs written for 0.6 compile as they did, but where marked
**breaking**; the compiler's errors say what to write instead.

**The language**

- **A name a pattern binds may be a variable:** `.Ok(var gpu) =>
  run(&var gpu)`, in a `match`, an `is` test or a `for`, where the part
  was copied into a `var` on the next line before.
- **A method may say it empties what it is called on:** `var fn clear()
  empties`. After the call the receiver borrows nothing it borrowed, so a
  list of views kept from one line, one frame or one round to the next is
  cleared and filled again while what it borrowed changes. The library's
  `clear` of `Vec`, `Deque`, `Map`, `Set` and `Arena`, and `takeAll`,
  say so.
- **A type borrows what its fields hold,** read through the types they
  name: a type argument makes a generic type a view only where a field
  holds a value of it. A `Handle<str>` is plain data, a struct of handles
  generic over a GPU borrows nothing, and a body is asked to name in
  `keeps` only what it keeps.
- **What `@derive` asks of a type's parameters is what its fields need of
  them,** worked out through each field's type, not every parameter for
  every interface. A `Handle<T>` compares, orders, hashes and prints
  whatever `T` is, so it keys a map of values that do not compare; a
  struct of a GPU's handles clones and compares whatever the GPU is. A use
  that fails a derived condition is told which field asks it, and hover on
  `@derive` shows the conditions.
- **Constants a build defines:** `@define val EDITOR: bool = true`, set
  by `wip build --define EDITOR=false`, read as any constant. A branch a
  constant condition never takes is checked in every build and compiled
  in none, so a release without the editor carries none of its code.
  Text compared in a constant folds, as numbers do: `EDITOR && TARGET_OS
  != "ios"` is known where it is written.
- **A test file's names are its own:** what a `.test.wip` file declares
  is seen in that file alone, so two test files of one module may each
  have a `WIDTH` and a `pixel`, and the module's own code never sees a
  test's names. A test file sees all its module declares, and may declare
  none of it again. **Breaking:** a helper one test file uses from another
  is marked `pub`, which shares it with the module's test files and
  nothing else; a test file extends only a type a test file declares
  (E0338); two tests of one module may not share a name.
- **Breaking:** a `for` over `&var c` or `&c` is refused, with the fix
  that removes the borrow: a `for` walks a place, writing its elements
  where it can be written (E0411).
- A slice read through a reference and given for a type parameter is held
  as the reference: `Option::Some(bytes)` of a `&[u8]` is an
  `Option<&[u8]>`.

**Building**

- **iOS:** `wip build`, `wip run` and `wip test` take `--target ios-arm64`
  and `--target ios-arm64-simulator` from a Mac with Xcode.
  `@target(os = "ios")` and `TARGET_OS == "ios"` say iOS's code. A package
  that says `@app(id = …, name = …)` is built into an app, signed, and run
  on the device or on a simulator of its kind.
- **The files a program reads, beside it:** a package names them in its
  `package.wip`, `@files("levels")`, and every build puts them beside the
  program; a library's go under a directory of its name, so a program
  using the engine finds `engine/shaders/…` there. A package's code finds
  its own with `package::besideProgram(path)`. **Breaking:** `@files` may
  not name a `.wip` file, and a literal path given to `besideProgram` must
  be one it names, or below one.
- **Release builds in parts:** a release build is optimised in parts, on
  every core, each part with a copy of what it calls from the others, and
  runs as fast as one optimised whole; the linker strips what every call
  inlined. A debug build of the compiler takes 2.0 seconds where it took
  3.3, and a release build a quarter less.

**Errors**

- A stale borrow (E0436) names the word a signature could have said —
  `from` on a result, `empties` on a method — and offers it.
- A borrow left out of a generic call is said to be left out, rather than
  its type parameter not inferable.
- A field refused for what it holds is said once, not again where a value
  of its type is built.

**The library**

- `fs::readBytes`, a whole file as bytes.
- `Handle` and the arenas derive what they implement.

**Tools**

- **`wip fmt`** keeps a variant written alone under a statement on its own
  line.
- **The editor** offers a test file's names in it, and none in its
  module's own files.

## 0.6.0 — 2026-10-13

Programs written for 0.5 may need changes where marked **breaking**; the
compiler's errors carry the fixes, and the `wip fmt` of this version
writes the new forms.

**The language**

- **A chain goes on with a `.` at the start of a line,** as in Swift and
  Kotlin: `query()` and then `.every()` on the next line is one chain. A
  `match` arm, read as a pattern before `=>`, is never a chain.
  **Breaking:** a line that ends with `.` is refused (E0113), with the
  fix that moves it; and a variant meant as a block's value under a
  statement is written with its type, `Option::None`, since a `.None`
  there continues the line above (E0126, with the fix that writes the
  type).
- **Each branch of an `if` in its own form:** one expression after `then`
  or `else`, statements in braces, mixed in one `if` as a `when`'s arms
  are — `if xs.isEmpty() then return .None else { … }`, `} else 0`, and a
  `match` after `else` without braces round it.
- **A list literal takes the type expected of it:** `args: [id]` where a
  `Vec` is expected is one, `[]` an empty one, and a list where an
  `own<[T]>` is expected is built on the heap; text in a `Vec<String>`
  becomes `String`s. A `Vec` compared with a list, an array or a slice
  compares their elements and builds nothing: `order == [3, 2, 1]`.
- **Integers widen where nothing is lost:** a `u8` where an `i64` is
  expected, or beside one in an operator, is taken as one, as are the
  branches of an `if` and the elements of an array of the type that holds
  them all. `as` is left to what may lose something. What an operator
  works out in a narrow type and is then widened is warned of (E0366),
  with the fix that widens an operand. **Breaking:** a shift by a constant
  at least as wide as the value is refused (E0367), since the amount is
  taken modulo the width and it leaves the value as it was.
- **Closures that write:** what calls a closure one call at a time — a
  slice's `map`, `fold`, `filter`, `find`, `any`, an `Option`'s and a
  `Result`'s, an iterator's consumers — takes one that may change what it
  captures, `self` among them: `names.map((n) => self.intern(n))`. A
  closure that reads goes where one that writes is taken. A lambda kept
  in a `val` may write what it captures, which it holds until its last
  use; reading it before then is refused (E0414).
- **An iterator's adapters borrow:** `map`, `filter`, `filterMap`,
  `flatMap` and `takeWhile` take a closure lent to read, and the chain is
  a view of what it captured, so it may read a `str`, a reference or
  `self`: `text.split(" ").filter((w) => w.startsWith(prefix))`.
  **Breaking:** `own` at an adapter is refused, with the fix that leaves
  it out.
- **Where an error was made, and the way it came:** in a debug build, an
  error that ends the program, or is `unwrap`ped, is followed by where it
  was made and each `?` that passed it on, as a panic's calls are.
- **Breaking:** a closure that reads, `&(…) => R`, no longer writes
  through a `&var` it captured, which let `future::map` race on `self`.

**The library**

- **Breaking — walks and lookups named for what they do:** the copying
  walk is `copies()`, and its iterator `std::iter::Copies` (was `walk()`
  and `Walk`); a position is `indexOf` and `lastIndexOf` on every type,
  text's and a `Map`'s and a `Set`'s among them (was `find` and
  `findLast`); a `Deque`'s `first()` and `last()` lend, as a slice's do.
  `find` answers what it finds.
- The functions that take a closure that writes are `@inline`, so it
  costs what the loop it replaces costs; an `@inline` function is not a
  value, so `Option::map` is passed as a lambda.

**Tools**

- **`wip fmt`** writes each branch of an `if` in its form and a long chain
  with a `.` at the start of each line.
- **The reference** has a glossary and a one-page cheat sheet.
- **The compiler and the library** are written with all of the above:
  lists for vectors, closures for loops, without the casts and the
  `own`s no longer needed.

## 0.5.0 — 2026-10-13

Programs written for 0.4 compile as they did; where they write `move`
that is now inferred, a warning says so, with the fix that removes it.

**The language**

- **A value that owns memory moves where it is used as a value:** an
  argument, a field, `return`, an arm's value. `move` is no longer
  written there, and a use after the move is refused at the place it was
  given, "`report` is given here, and used again". `move` stays where a
  place is only lent or aliased, in `match move`, `for … in move` and a
  pattern's value; where it is written and inferred, it is a warning
  (E0451) whose fix removes it.
- **`when`, the first condition that holds:** `when { c.isDigit() =>
  number() … else => unexpected() }`, a choice among conditions, each
  arm a line, an `is` binding for its own arm. A choice among the values
  of one thing stays a `match`.
- **A local's type arguments from its first use:** `var shapes = Vec()`
  and then `shapes.push(circle)` is a `Vec<Shape>`, decided by the next
  place that names it — a method's arguments, an expected type, an
  assignment.
- **`become f(x)`** leaves the function and calls `f` in its place, a
  tail call that is guaranteed, so functions that call each other run in
  one frame: an interpreter's dispatch, a state machine. The callee has
  the caller's signature, and nothing owned or deferred is left to end.
- **A method may say `keeps self`:** a call may keep, in its `&var`
  arguments, what the receiver holds or borrows, as a render queue keeps
  views of a scene: `scene.drawn(camera, &var draws)`.
- **A literal in a tuple takes the type of the tuples beside it** in an
  array, as a literal element does: `[(0.0, -reach), (-reach, 0.0)]`.
- **A module named by a full path needs no import:**
  `std::math::PI_F32` is found whether or not another file imports
  `std::math`.
- **A struct's, an enum's and an interface's constraints** may name an
  interface imported by name, `struct Held<S: Shelf>`, as a function's
  could.
- **Type arguments are inferred through what an iterator hands out:**
  `Map::fromPairs(…)` needs no type written.

**C**

- **A plain value's bytes:** `c::bytesOf(&value)`, borrowing it, for a
  type with no padding and no address in it — a GPU's constants, a hash,
  a file.
- **A C struct a Wip function answers borrows what its signature lends,**
  so a function may return C structs that point into its arguments, as a
  list of draws or descriptor writes built for a call does.
- **Assembly in a file:** `@source` takes `.s` files, and `.S` files
  given the module's `@define`s.
- **`wip bindgen`** types an enum's enumerators alike whichever clang it
  asks, and asks the compiler `$CC` or `$WIP_CLANG` names, as `wip`
  builds with.

**The library**

- **Results collected:** `Result::collect(results)` and
  `Option::collect(options)`, every value or the first failure.

**Tools**

- **Hover** on a place given away says so: it owns memory, so it is
  moved, never copied.
- **The compiler and the library are written with `when`** and without
  the `move`s now inferred.

## 0.4.0 — 2026-10-12

Programs written for 0.3 may need changes where marked **breaking**.

**The language**

- **Implicit parameters.** `fn roll(implicit dice: &var Dice)` is given,
  where a call leaves it out, the caller's own implicit of that name: one
  of its implicit parameters, or an `implicit val` or `var` in scope. What
  a function needs is still in its signature; what is no longer written
  is the same name at every call that only passes it on.
- **A struct taken apart without its name,** by its fields' names in
  parentheses, `val (x, y) = here`, as a tuple is by position.
- **A field and a method may share a name:** `x.name` is the field, and
  `x.name()` the method.
- **A guard's `else` may be one jump or expression,** as an `if`'s
  `then`: `val .Some(x) = found else return .None`.
- **A literal takes the type of what is beside it** in an `if`'s other
  branch, a `match`'s other arms and an array's other elements, as it
  already did beside an operator: `if h == 0 then 1.0 else w as f32 / h
  as f32` is an `f32`.
- **An integer constant takes the integer type expected of it** where its
  value fits, and is refused where it does not: a C library's `c_int`
  flags are given where a field takes a `u32`.
- **What a `for` loop's head makes lives as long as the loop,** whatever
  it walks: `for (i, x) in TABLE.forwards().enumerate()` and
  `for w in words().forwards()`. **Breaking:** an iterator over a
  temporary, or over what a method of one lends, kept in a variable past
  its statement is refused; it compiled before, and walked freed memory.
- **A test may expect a panic:** `@test(panics)`, or `@test(panics =
  "text")` for one whose message holds the text.
- **`@align(n)` and `@packed`** lay out a struct, or a field, as a GPU's
  buffers or a file's format do, and `c::offsetOf<T>("field")` says where
  a field lies.
- **A list in a constant** is kept once beside it, where a slice is
  wanted.
- **A reference parameter passed to a generic function** says what its
  type argument is, as it does to any other function.
- **Soundness. Breaking:** each of these compiled before, and read or
  wrote memory it did not own. A `&` of a place behind a reference
  parameter, stored in a `&var` one, holds what that reference holds; a
  `var` method called on what a call answered through a `&` is refused,
  and through a `&var` lends it again.

**C**

- **A call lends a place where C takes a pointer:** `&var count` for C to
  write, `&x` for it to read, an array or a slice as its first element's
  address, and `null` where C allows none. Out-parameters need no array
  of one.
- **A C struct's pointer field takes `&x` in its literal,** and the
  struct borrows `x`: one used after `x` changed, or returned pointing at
  a local, is refused.
- **A `cstring` may be null,** as C's may: `null` is one, `isNull` and
  `== null` ask, and reading a null one as text panics. **Breaking:**
  `libc::getenv` answers a `cstring`.
- **`&p[a..b]` is a slice of what a pointer points at,** as many elements
  as the range says: memory a GPU maps, an image a decoder answers.
- **An opaque C type may be a type argument,** of a generic that only
  points at it; an instance that would hold a value of it is refused.
- **C++ is built with a module:** a module's `.cpp` files are compiled as
  C++, and `.mm` files as Objective-C++ on Apple's systems, with the C++
  library linked.
- **C is written only for what a program calls or names,** so a binding
  of a newer header builds against an older one.
- **A module's directory is searched for `#include "…"` alone.**
  **Breaking:** C that included a module's own header with `<…>` names it
  with quotes; a system's header is never a module's file of the same
  name.
- **`wip bindgen`** reads a pointer that is itself `const`, arrays of
  arrays, a `#define` past an `i64`, `_Nullable` and `_Nonnull`, and the
  structs another header declares; takes `-I` for the header's own
  includes and `--pointer NAME` for a parameter that is a pointer for a
  reason the header does not say; and writes an enumerator past an `int`
  and a `static const` number as constants. **Breaking:** a binding
  written again takes a struct C writes, or an array after its count, as
  a `ptr<T>`, which a call gives `&var x`, an array or `null`.

**The library**

- **Encoding:** `@derive(Encode, Decode)` writes a value to JSON or to
  `std::bytes`' binary format, and reads it back by its fields' names.
- **Maths:** `std::math`'s vectors, matrices and quaternions, laid out as
  a GPU reads them, with projections for each depth range; `Noise`;
  `lerp`, `smoothstep` and the rest on `f32` and `f64`; `Random` draws
  floats, directions, points, weighted choices and gaussians.
- **A game's loop:** `time::FixedStep`, updates at a fixed rate whatever
  the frames are; `future::Pool`, threads started once.
- **Memory:** an allocator for a call, `mem::using`, and `mem::Arena`, a
  frame's arena; `mem::onHeap`.
- **Atomics** in every order, of floats and of pointers, and fences.
- **`own<T>`** is extended as `T` is, and clones where `T` does;
  `Vec.splitOff` and `Vec.append`.

**Tools**

- **`wip build -o`** makes the directory it writes into.
- **The compiler is faster** in a release build: a cycle of calls is not
  inlined into itself, and a struct taken by value is read where it is.

## 0.3.1 — 2026-10-10

Programs written for 0.3.0 may need changes where marked **breaking**.

- **The gate passes on Linux on x86-64.** Its check of `wip check
  --dump-hir` counted, as the program's own, the line saying C's maths
  library is linked, which only Linux on x86-64 links; 0.3.0's
  verification failed there.
- **A C string made from a `String` is checked as a `str` is.**
  **Breaking:** `s.toCstring()` borrows `s`, and one used after `s`
  changed — another `toCstring()` among the changes, since it may move
  the bytes — kept past a `String` that was a temporary, or returned
  borrowing a `String` that ends, is refused; each compiled before and
  read freed memory. One from C, or a literal, is free as before, and
  a value that holds a C string borrows what it does.
- **A struct pattern's binding is written through,** as a variant's is:
  `match p { Point(x, ..) => x += 10 }` writes `p.x`, where it was
  refused.
- **A byte answers what C's `<ctype.h>` does,** by the names a `char`
  has: `isDigit`, `isHexDigit`, `isAsciiLetter`, `isAsciiAlphanumeric`,
  `isAsciiUppercase`, `isAsciiLowercase`, `isAsciiWhitespace`,
  `isAsciiPunctuation`, `isAsciiPrintable`, `digitValue(radix)`,
  `toAsciiUpper` and `toAsciiLower`; a `char` has `digitValue` too.
  **Breaking:** `isAsciiWhitespace` takes the vertical tab and the form
  feed, as C's `isspace` and `char.isWhitespace` do, and so does `trim`.
- **Text and containers:** `str.startsWithAnyCase`, `toAsciiUpper` and
  `toAsciiLower`; `atLast()`, the last value of a `Vec` or a slice to
  read or to write; `takeAll()`, everything a `Vec`, `String`, `Map`,
  `Set` or `Deque` holds, leaving it empty.
- **Local time:** `time::Local`, a moment in the time zone the program
  runs in, read as `Utc` is and written as ISO 8601 writes it with its
  offset.
- **Text compared for equality by its length first,** so that most
  comparisons that are false call nothing, and a `match` on text becomes
  a switch on its length.
- **The compiler is faster:** checking itself takes a quarter of the time
  it did, and a debug build after an edit a fifth less, with each
  function's MIR made on threads ahead of its code.
- **`wip fmt` counts the columns a line takes,** not its characters, so a
  line of wide characters is broken where it reaches the width.
- **The README says how to install Wip,** from a release or from a
  checkout.

## 0.3.0 — 2026-10-10

Programs written for 0.2 may need changes where marked **breaking**.

- **The compiler is written in Wip.** It is built from its source with a
  `clang` 15 or newer and nothing else: the repository keeps it for each
  system as LLVM's bitcode, which `clang` compiles into a first `wip`, and
  that one builds the compiler, which builds itself again
  (`scripts/bootstrap.sh`). No Rust is needed to build or to work on Wip.
- **`wip` is a directory:** `bin/wip`, and beside it the standard library,
  `std/`, and the tools, `tools/`, which it reads from where it is
  installed rather than carrying them inside. Each system's is published
  as an archive, `wip-0.3.0-<system>.tar.gz`; `WIP_HOME` names another
  home.
- **Every build is LLVM's.** **Breaking:** a `clang` 15 or newer is
  needed for a debug build too, and `--backend` is gone. A debug build is
  compiled in parts at `-O0`, at once and kept in the cache, so that a
  build after an edit compiles only what the edit changed.
- **What a call keeps:** a call keeps nothing of its arguments unless its
  signature says `keeps`, `var fn add(word: str) keeps word`, and a body
  is held to it. **Breaking:** a function that stores a parameter in a
  `&var` one says so; the library's methods that store, `Vec`'s `push`
  among them, do.
- **Another module's interface,** imported or named by its path: `T:
  shapes::Area`, `&dyn shapes::Area`, `extend Rect: shapes::Area`.
- **A line that begins with `|` continues a pattern's alternatives.**
- **A `str` field of a view lends as a `&` field does,** so a method may
  answer the text it reads `from self.source`.
- **A variable holding a function value is captured** by a closure as any
  variable is; `&` of a function value is refused, since a closure is
  expected there.
- **Programs talked to:** `Command::connect()` starts a program with its
  input and output piped, written and read as it runs; `Command.unset`
  leaves a variable out of its environment; `io::Reader.setTimeout` says
  how long a read waits. A program started is given none of the files,
  sockets and pipes this one has open.
- **`embed::textOr(path, otherwise)`,** a file's text where it is there;
  **`future::cores()`,** how many processors the work is spread over.
- **The tools:** `wip build --emit llvm-ir` and `--emit llvm-bc` write the
  program's LLVM IR, as text or as bitcode; `--no-debug-info` writes no
  debug information; `wip cache clean` empties the cache; `wip check
  --dump-diagnostics` and `--dump-hir` write what was found and what was
  checked for a tool; `wip mir` prints what a build compiles, `--release`
  as a release build does.
- **Fixes:** what a match guard makes is dropped where the guard ran; a
  reference loaded from memory is no longer promised to LLVM as one it may
  read early; an `i128` product's overflow is checked without a helper
  GCC's runtime lacks; a generic function given `void` for a type
  compiles, where the backend panicked; an `is` binding after `&&` in a
  loop is bound afresh on each pass, not moved on the pass before; a
  `return move` in a `for` body is not a move on the next turn;
  alternatives on a tuple matched in place are each tried; a `String`
  lent through a reference lends what it refers to.

## 0.2.0 — 2026-10-07

Programs written for 0.1 may need changes where marked **breaking**.

- **Types an implementation decides:** `interface Iterator<type Item>`.
  A constraint may leave such a type out, `I: Iterator`, and generic code
  reads it as `I::Item`; a concrete type's is its implementation's,
  `Chars::Item`. A type implements such an interface once, and a second
  implementation is refused where it is declared. `Iterator`, `Items`,
  `Sequence`, `IntoIterator` and `Index` decide their element.
  **Breaking:** `std::iter`'s adapters hold only the iterator,
  `Mapped<I, U>` where it was `Mapped<I, T, U>`.
- **Every field named where there are two or more.** A struct or a
  variant is built under a call's rules; a bare variable no longer stands
  for `field: variable`. **Breaking:** `File(fileNo, name: n)` is
  `File(fileNo: fileNo, name: n)`. A struct of one field may still be
  built by position, `Path(text)`.
- **A result that says what it borrows:** `fn text(i: i64): str from
  self.ast`, so a caller may change the rest while it holds the answer. A
  place reached through a view's `&` field borrows what that field does,
  not the view.
- **Alternatives that bind:** `.Circle(radius: n) | .Square(side: n) =>
  n`, after `val` too.
- **A pattern tests through a reference at any depth,** so a `&Option<T>`
  or a `&(A, B)` matches as the value would.
- **Text where a `String` is expected is copied into one,** wherever a
  literal already is: arguments, fields, results and variables.
  `String::of` is needed less.
- **An interface extended under a condition on its types,** `extend
  Iterator<T: Ord> { … }`: `sum`, `product`, `min`, `max` and `toSet` are
  written so.
- **A range of a vector,** `v[a..b]`, as of an array.
- **A type's functions as values,** `Type::name`, and a plain function
  where an owned closure is expected.
- **A place is lent where it is used,** at the write or when the call
  begins, so `self.nodes[n].cond = .Some(self.expr(&var t))` is accepted
  though `expr` may grow `nodes`.
- **A struct with no fields is written without braces,** `struct Csv`, and
  `wip fmt` writes it so; a file that says `// wip fmt: off` is left as
  written.
- **Arguments passed in each other's places are warned of:**
  `draw(height, width)` to a `draw(width, height)`; naming them says it
  is meant.
- **The library:** an iterator's `flatten`, `flatMap`, `filterMap`,
  `chain`, `takeWhile`, `position`, `nth`, `last`, `findMap`, `forEach`
  and `toSet`, `Map::fromPairs`, and `forwards()` beside `backwards()`; a
  stable `sort`, `sortBy` and `sortByKey`, and `dedup`; checked and
  saturating arithmetic; maps and sets compared; faster hashing; `replace`
  and `swap` in `std::mem`; files, processes and the terminal; reading
  exactly so many bytes; more of text; SHA-256; `std::random`; numbers
  written to a precision or in a radix; `void` compares, hashes and is
  written.
- **C:** a function pointer that may be null, as a parameter or a result,
  and a `bool` that C hands over read as C reads one, nonzero true.
- **Fixes:** a guard's parentheses before an arm's `=>` are not a lambda;
  `wip fmt` keeps a comment in an `if` given as a value; a debug build on
  macOS packs its debug information.

## 0.1.1 — 2026-10-05

- **The language server survives a line half typed.** It died at
  `String::of` typed without its call, and an editor went on showing the
  diagnostics of the keystroke before. Four panics of the checker are
  fixed, three of which a finished program could reach too:
  - `Type::name` not called is refused, as a method named as a value is
    (E0337), with the call to write and a lambda that stands in for it;
  - an enum's name interpolated, `"\(Json)"`, is a type used as a value;
  - a lambda in a `@comptime` constant runs:
    `@comptime val SQUARES = table((i) => i * i)`;
  - a module whose last line is half written is reported at its end.
- **`std::future`'s channels** hold their queue as a `Shared`, and have
  tests of their own.
- **CI passes on Rust 1.99,** whose clippy found two lints.
- **The scripts start with their interpreter,** and `scripts/snapshots.sh`
  runs on Linux.

## 0.1.0 — 2026-10-05

The first public version: the prototype compiler for Wip, its standard
library, `wip fmt`, `wip doc`, `wip test`, `wip bindgen`, the language server
`wip lsp`, and support for Zed and Neovim. Apple arm64, and Linux on arm64
and x86-64.
