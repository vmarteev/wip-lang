# Glossary

This glossary defines the terms the reference uses in a sense of its own.
Each entry starts with a one-line definition, adds what goes with it, and
links to the page that states the rule.

Most entries are Wip's own concepts, such as a *place*, a *view* or a
*projection*. A few are older words for familiar ideas that the pages now
call by their usual names: *answer* (return or evaluate to), *give* (move),
*lend* (borrow, or pass a reference), *end* (go out of scope), *walk*
(iterate) and *held to* (checked against a signature). Their entries stay
so that links to them still lead somewhere useful.

**answer**: the value a function returns or an expression evaluates to.
`fn area(): i64` returns an `i64`, and a block evaluates to its last
expression. One word covers both because an `if`, a `match` and a block
produce a value just as a function does. [Page 4](04-expressions.md#everything-is-an-expression)

**binding**: a name that a pattern gives to part of a value. A binding in a
`match`, an `is` or a `for` refers to the place it matched, so assigning
through it changes the matched value. A binding of plain data that is only
read is a copy, and the bindings of a `var` pattern are variables of their
own. [Page 5](05-patterns.md#what-a-binding-is)

**borrow**: to refer to a value without owning it, as a `str` refers to the
bytes of a `String`. The compiler checks every borrow against the value it
borrows from, and rejects a use of the borrow once that value has changed
or gone out of scope. [Page 7](07-references.md#views)

**box**: an `own<T>`, a single value on the heap. Whatever holds the box
owns the value, and the value is freed when that owner goes out of scope.
`unbox(boxed)` moves the value back out. [Page 6](06-ownership.md)

**closure**: a lambda that uses (captures) names from the scope around it.
There are three kinds:

- A closure **lent** to a call, that is, passed by reference for the
  duration of the call, reads its surroundings while the call runs,
  `&(x: i64) => i64`, or reads and changes them, `&var (x: i64) => i64`. A
  closure stored in a `val` does the same up to its last use, and an
  iterator's adapter stores the closure it is passed as a view.
- An **owned** closure, `own<(x: i64) => i64>`, owns its own copies of what
  it captured. You can store it anywhere, for example where another thread
  runs it.
- A lambda that captures nothing is a **function value**,
  `(x: i64) => i64`: code alone.

[Page 3](03-functions.md#functions-as-values)

**constant**: a `val` at the top level of a file. The compiler computes it
at compile time, stores it once, and never writes to it. A constant
computed by running the program's own code is marked `@comptime`. A local
`val` is a variable that cannot be assigned again. [Page 2](02-modules.md#constants)

**constraint**: an interface that a type parameter must implement, as in
`T: Ord`. Generic code can use what the constraint provides and nothing
else. [Page 8](08-interfaces.md#constraints)

**debug build, release build**: the two ways to build a program. A debug
build, the default, checks moves and keeps an error's trace. A release
build, `--release`, optimizes. Both check arithmetic for overflow, indices
against lengths, and `assert`. [Page 12](12-tools.md#the-commands)

**`defer`**: an expression that runs when its block ends, however the block
ends. [Page 6](06-ownership.md#defer)

**derive**: `@derive(Eq, Ord, Hash, Text, Clone, Encode, Decode)` asks the
compiler to implement those interfaces for a type, field by field. [Page 8](08-interfaces.md#derive)

**`dyn`**: `&dyn Shape` is a reference to a value of some type that
implements `Shape`. Calls go through a table of that type's methods
(dynamic dispatch). `own<dyn Shape>` is such a value, owned. [Page 8](08-interfaces.md#dyn)

**`empties`**: `var fn clear() empties` declares that after the call the
receiver holds no view, so it borrows nothing until something is put in it
again. This lets you clear and refill a list of views while the value it
borrowed from changes. [Page 7](07-references.md#empties-what-a-call-leaves)

**end**: to go out of scope and be dropped. A value goes out of scope when
its owner does, in the reverse of the order in which values were declared.
Whatever the value owns is freed then. A type that needs to do more when
it is dropped implements `Destroy`. [Page 6](06-ownership.md#dropping-a-value-destroy)

**error**: a failure that is expected to happen sometimes: a value of
`Result`'s `.Err` variant, passed up to the caller with `?`. A **panic**
signals something that must never happen. [Page 9](09-errors.md)

**expected type**: the type that a position in the code requires of the
expression written there. Examples are a `val`'s declared type, a
parameter's type, a function's return type, and the type of the other
branch of an `if`. The following take their type from it:

- a literal;
- a `.Variant`;
- a lambda's parameters;
- text that becomes a `String`;
- a list that becomes a `Vec`;
- an integer that widens.

[Page 1](01-types.md)

**extend**: `extend Rect { … }` adds methods to a type, and `extend
Rect: Shape { … }` implements an interface for it. [Page 8](08-interfaces.md#declaring-and-implementing-an-interface)

**generator**: an `Iterator` whose values a loop or a function produces
with `yield`, one each time the iterator is asked for the next. It runs
nothing until then, and allocates nothing. [Page 4](04-expressions.md#generators)

**give**: to move a value somewhere: as an argument, into a field, as a
return value, or by assignment. A place whose value has been moved out
holds nothing afterward. The compiler rejects any later use of it and
points to where the value was moved. [Page 6](06-ownership.md#copies-and-moves)

**held to**: a function's body must do what its signature declares with
`from`, `keeps` and `empties`. The compiler rejects a body that does
otherwise, so that a caller can rely on the signature alone. [Page 7](07-references.md#what-a-signature-says-about-borrows)

**`from`**: in `fn text(i: i64): str from self.ast`, written after a return
type, `from` names what the return value borrows from, when the signature
alone would allow more. [Page 7](07-references.md#from-what-a-result-borrows)

**implicit parameter**: `implicit dice: &var Dice` declares a parameter
that, if a call leaves it out, is filled from the caller's implicit of the
same name. [Page 3](03-functions.md#implicit-parameters)

**interface**: a set of methods that a type can implement. A constraint
requires an interface, and `&dyn` calls through one. It corresponds to a
trait in Rust and a protocol in Swift. [Page 8](08-interfaces.md)

**`keeps`**: `var fn add(word: str) keeps word` declares that the call may
store that parameter's value in one of its `&var` arguments, which then
borrows from it. A call stores nothing that its signature does not
declare. [Page 7](07-references.md#keeps-what-a-call-stores)

**lend**: to pass a place to a call by reference, for as long as the call
runs. A parameter declared `&T` borrows the place for reading, and a
parameter declared `&var T` borrows it for reading and writing (a mutable
reference). You write the argument as the place itself. While a place is
borrowed for writing, nothing else can reach it. While it is borrowed for
reading, nothing can write to it. [Page 7](07-references.md#references)

**`lend fn`, lending pair**: two methods with the same name, one returning
`&T` and one returning `&var T`, where the call decides which one runs:
`board.at(0)` reads and `board.at(0) = 10` writes. A `lend fn` defines
both from one body. [Page 7](07-references.md#lend-fn-the-pair-from-one-body)

**`Location`**: a position in a program: file, line, column and function.
It is plain data, so you can store it anywhere. If a function has an
implicit parameter of this type and the caller has nothing of that name,
the parameter is filled with the location of the call, so the function
knows where it was called from. `panic(message, at: place)` reports it. [Page 3](03-functions.md#the-callers-place)

**list**: `[a, b, c]` is an array if nothing expects anything else, a
`Vec` if a `Vec` is expected, and a buffer, `own<[T]>`, if a buffer is
expected. A list that yields, `[for x in xs { yield x }]`, is a `Vec` if
nothing expects another type.
[Page 1](01-types.md#arrays-and-slices)

**method**: a function that belongs to a type, called with a dot. The
keyword before `fn` declares what the method receives:

- `fn`, a `&Self`;
- `var fn`, a `&var Self`;
- `move fn`, the value itself;
- `static fn`, nothing;
- `lend fn`, both references in turn.

[Page 3](03-functions.md#methods)

**module**: a directory of `.wip` files that share their names. A
**package** is a module with a `package.wip` file, and a program can
depend on it by path. [Page 2](02-modules.md)

**move**: to transfer a value rather than copy it. A value that is not
plain data moves when it is used as a value. You write `move` only where a
`match`, a `for` or a pattern takes a value apart: `match move v`. [Page 6](06-ownership.md#copies-and-moves)

**`own`**: a keyword with six uses, all about owning what you create:

| Written | Is |
|---|---|
| `own<T>`, `own Node(…)` | a box, and creating one |
| `own [1, 2, 3]` | a list on the heap, `own<[T]>`, if nothing expects a `Vec` or a buffer |
| `own for x in xs { yield … }` | the list a loop produces, built immediately, as a buffer rather than a `Vec` |
| `own (x) => …` | a closure that owns what it captures |
| `(x) => …` where an owned closure is expected | a closure that captures nothing, owned as written ([page 3](03-functions.md#functions-as-values)) |
| `for x in own leaves(…)` | a generator stored in a box, used when a generator iterates over another generator of its own kind |

**place**: anything you can name, borrow and write to: a variable, a field,
an element, or what a reference points to. It corresponds to a place
expression in Rust. A **temporary**, such as a call's return value or a
literal, is not a place. It is borrowed or moved where it is used.
[Page 7](07-references.md#what-may-happen-while-a-place-is-borrowed)

**plain data**: a value that owns no memory and needs no cleanup: numbers,
`bool`, `char`, `str`, and arrays, tuples and structs of plain data. Plain
data is copied where any other value would move. The constraint `T: copy`
requires it. [Page 6](06-ownership.md#copies-and-moves)

**prelude**: the names every file has without an import: `Option`,
`Result`, `Vec`, `String`, the interfaces the operators use, and the rest
of [page 8's list](08-interfaces.md#the-interfaces-the-prelude-declares).
A program cannot declare any of them again. [Page 2](02-modules.md#the-prelude)

**projection**: a function that returns a reference into one of its own
reference parameters, written with `lend`: `fn at(i: i64): &i64 = lend
self.cells[i]`. [Page 7](07-references.md#projections-lending-a-place-out-of-a-call)

**`requires`**: `fn twice(x: i64): i64 requires(x > 0)` states what every
call must satisfy, a precondition. The compiler checks it at each call,
before the body runs, and a call that breaks it panics at the caller's
line. [Page 3](03-functions.md#what-a-call-requires)

**second-class reference**: a `&var` can appear only as an argument. It is
never a variable's type, a field's type, or a return type. The exceptions
are a projection's return type and a stored closure that writes, which
holds its `&var` references inside its block. As a result, a `&var` never
outlives the call it was passed to, and there is no lifetime to write. A
`&` can also be stored anywhere a view can. [Page 7](07-references.md#references)

**stale**: describes a view whose owner has changed or gone out of scope
since the view was made. The compiler rejects any use of a stale view. [Page 7](07-references.md#views)

**text**: `str` is a view of bytes that something else owns; `String` owns
its bytes and can grow. A string literal is a `str`, and becomes a
`String` where a `String` is expected. [Page 1](01-types.md#text)

**`.Variant`**: a variant written without its enum's name, which the
compiler takes from the expected type: `.Some(3)`, `.None`,
`.Circle(r: 1.0)`. If no type is expected, you write it in full:
`Shape::Circle(r: 1.0)`. [Page 1](01-types.md#enums)

**view**: a value that borrows: a `str`, a `&` stored in a variable, or a
`view struct` or `view enum`, which can hold those. You can use a view
only while what it borrows stays unchanged. [Page 7](07-references.md#views)

**walk**: to iterate over a container's elements. `for x in c` iterates
over any value whose type implements `Items`. `c.forwards()` and
`c.backwards()` pass each element by reference where it lies, `c.copies()`
copies each element out into an `Iterator`, and `for x in move c` moves
the elements out. [Page 10](10-library.md#iteration-items-iterator-and-the-adapters)

**widen**: to convert an integer to a wider integer type that can hold all
of its values, implicitly, with no `as`. Examples are a `u8` where an
`i64` is expected, or a `u8` beside an `i64` as an operand. Every other
conversion of a number needs `as`. [Page 1](01-types.md#numbers)
