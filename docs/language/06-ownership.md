# 6. Ownership

Every value in Wip has exactly one owner, and the value is dropped when its
owner goes out of scope. Wip has no garbage collector and does not count
references at run time. Instead, the compiler decides at compile time where
each value is dropped.

The one exception is one you ask for explicitly. A value that several owners
read is a `std::shared::Shared<T>`. It is reference-counted wherever your
code calls `share()`, and it is freed with its last owner
([page 10](10-library.md)).

## Copies and moves

When you assign a value or pass it somewhere, Wip either copies it or moves
it. Which one happens depends only on the value's type.

A value that is **plain data** is copied. Plain data owns no memory,
directly or through its fields, and nothing in it needs to clean up after
itself. Numbers, `bool`, `char` and `str` are plain data, and so are arrays
and structs whose fields are all plain data.

Every other value **moves**. A move transfers ownership, and the place the
value came from no longer holds it. (A *place* is a variable, a field, an
element, or what a reference points to, like a place expression in Rust.) A
place that is not plain data moves whenever you use it as a value:

- when you pass it as an argument, or store it in a field or an element;
- when you return it;
- when you assign it;
- when it is the value of a block or of a `match` arm.

You do not mark these moves. Nothing else could be meant, because the
compiler never copies such a value implicitly.

```wip,run
fn kept(text: String): String = text

fn main() = {
    // Plain data is copied, and both names hold a value.
    val first = [1, 2, 3]
    val second = first
    assert(first[0] == second[0])

    // A `String` owns its bytes, so handing it over is a move.
    val text = String::of("held")
    val taken = kept(text)
    assert(taken == "held")
}
```

The place a value moves out of is used there for the last time. The
compiler rejects any later use, and its message points to where the value
was moved:

```wip,error=E0404
fn main() = {
    val text = String::of("held")
    val taken = text
    assert(text.len() == 4) // `text` was given to `taken` above
}
```

Some uses only read a place, and they move nothing:

- calling a method on it, as the receiver;
- using it as an operand;
- interpolating it into a string;
- passing it to a reference parameter, which borrows it;
- writing `&place`, which makes a reference to it.

A `match`, a `for` loop and a pattern also look into the place you give them
without moving it. They bind its parts, or iterate over its elements, where
they are. To take the value apart instead, write `match move v`,
`for x in move v` or `val pattern = move v` ([page 5](05-patterns.md)).
These are the only places where you write `move`. Anywhere else, `move` on a
place that owns memory states what happens anyway, so the compiler warns
about it (E0451), and the warning's fix removes it.

A temporary, such as the result of a call or a literal, moves where it is
used, as a place does.

The compiler also warns about a copy that has no effect:

- `clone()` of plain data copies exactly what naming the value already
  copies (E0464).
- `clone()` of a value the function owns, or of a field of such a value,
  copies what a move would have transferred if nothing reads the value
  again (E0448). Copying the text of a `String` that the function no longer
  uses is an example.

Each fix removes the call, and `wip fix` applies all of them
([page 12](12-tools.md#fixes)). The compiler does not warn about a clone of
a value that is used again, of a field of `self`, of what a reference
refers to, or of a value whose type is a type parameter. Each of those
clones makes a copy you need.

## `own<T>`

`own<T>` is an owned value on the heap, like `Box<T>` in Rust; Wip calls it
a *box*. The value that holds the box owns it. You create one by writing
`own` before the expression that makes the value. A type that holds a value
of its own size, such as a node of a linked list, holds it through an
`own<T>`:

```wip,run
struct Node {
    value: i64
    next: Option<own<Node>>
}

fn main() = {
    val list = Node(value: 1, next: own Node(value: 2, next: .None))
    assert(list.value == 1)
    val .Some(rest) = list.next else {
        assert(false, "there is a second node")
        return
    }
    assert(rest.value == 2)
}
```

`Option<own<T>>` is one word wide, because `.None` is the null pointer. The
box's memory is freed when the value that owns the box is dropped.

`unbox(boxed)` moves the value out of the box and frees the box. The call
moves the box, as it moves any argument passed by value, so you cannot use
the box afterward. You cannot unbox a box that you have only borrowed,
because it is not the borrower's to empty. The value it held moves to its
new owner and is dropped once, when that owner goes out of scope:

```wip,run
enum Datum {
    Symbol(name: String)
    Pair(head: own<Datum>, tail: own<Datum>)
}

fn main() = {
    val pair = Datum::Pair(head: own .Symbol("a"), tail: own .Symbol("b"))
    var data: Vec<Datum> = Vec()
    match move pair {
        .Pair(head, tail) => {
            data.push(unbox(head))
            data.push(unbox(tail))
        }
        symbol => data.push(symbol)
    }
    assert(data.len() == 2 && data[1] is .Symbol(name) && name == "b")
}
```

A box can be cloned if the value it holds can be. The clone is a new box
that holds a clone of the value, so the two share nothing. This lets
`@derive(Clone)` clone a recursive type whose children are boxed. A box also
compares, orders, hashes and prints as the value it holds, so such a type
can derive `Eq`, `Ord`, `Hash` and `Text` as well:

```wip,run
@derive(Eq, Text, Clone)
enum Tree {
    Leaf(value: i64)
    Node(left: own<Tree>, right: own<Tree>)
}

fn main() = {
    val tree = Tree::Node(left: own .Leaf(value: 1), right: own .Leaf(value: 2))
    assert(tree.clone() == tree)
    assert("\(tree)" == ".Node(left: .Leaf(value: 1), right: .Leaf(value: 2))")
}
```

An `own<dyn Interface>` holds a value of any type that implements the
interface, and you can use the value only through that interface. It is an
owned `dyn` ([page 8](08-interfaces.md#an-owned-dyn)).

When you call a method on an `own<T>` or read a field through it, you reach
`T`'s method or field, as you would through a reference. Interfaces work
differently. An `own<T>` is not a `T`, so it does not implement `T`'s
interfaces. It implements only what an `extend own<T>` block implements for
boxes. A module can write such a block for an interface it declares itself,
and the implementation applies wherever `T` meets the block's condition:

```wip,run
interface Describe {
    fn describe(): String
}

struct Leaf {
    name: String
}

extend Leaf: Describe {
    fn describe(): String = "leaf \(self.name)"
}

extend own<T: Describe>: Describe {
    fn describe(): String = "boxed \(self.describe())"
}

fn told<T: Describe>(x: &T): String = x.describe()

fn main() = {
    val boxed = own Leaf(name: "a")
    assert(told(boxed) == "boxed leaf a")
    // Called on the box, the method is the leaf's.
    assert(boxed.describe() == "leaf a")
}
```

## Dropping a value: `Destroy`

If a type must do something when one of its values is dropped, implement the
`Destroy` interface for it. The compiler calls its `destroy` method at the
end of each value's life:

```wip,run
import std::io

struct Loud {
    id: i64
}

extend Loud: Destroy {
    var fn destroy() = io::printInt(self.id)
}

fn main() = {
    val first = Loud(1)
    val second = Loud(2)
    // `second` ends first: values end in the reverse of the order they
    // were declared.
    assert(first.id + second.id == 3)
}
```

To drop a value early, call `destroy(value)`. The value, and everything it
holds, is dropped immediately. A type that implements `Destroy` is never
plain data. Its values move rather than copy, and you cannot move one out of
a place that you have only borrowed.

## `defer`

`defer expression` runs the expression when the enclosing block ends,
however the block ends:

- by reaching its end;
- by `return` or `break`;
- by a panic that nothing handles.

Deferred expressions run in the reverse of the order you wrote them:

```wip,run
fn main() = {
    var order = Vec<i64>()
    {
        defer order.push(1)
        defer order.push(2)
        order.push(3)
    }
    assert(order == [3, 2, 1])
}
```

Use `defer` for cleanup that no type owns, such as a C handle that a
function closes, or a lock that you release by name. Cleanup of what a value
owns belongs in `Destroy` instead, because `Destroy` runs wherever the value
is dropped, not only in this block.

A deferred expression cannot contain a `return`. It also cannot contain a
`break` or a `continue` that leaves the loop the `defer` is in.

## Where memory comes from: `mem::using`

By default, every `own`, `Vec` and `String` allocates its memory on the
heap. A call to `std::mem::using(allocator, body)` changes that while `body`
runs. Every allocation that `body` makes on the current thread comes from
`allocator`, both in `body`'s own code and in every function it calls,
including the standard library's. When the call ends, the previous
allocator is back in place.

Each value remembers which allocator made it, and is freed back to that
allocator whenever it is dropped. A value made under `using` and dropped
after the call has ended still returns its memory to its own allocator.

For example, a game can keep a frame's short-lived values (the list of what
is visible, the draw commands, the text of an overlay) in an `Arena`. An
arena hands out memory by moving a pointer forward, and takes it all back at
once when you call `reset`. If a value in the arena is still alive when the
arena is reset or dropped, the program panics, so no value outlives the
memory it lives in. In a debug build, the panic first reports where the
first few such values were made.

Anything the frame makes to keep beyond the frame is made under
`mem::onHeap`, which is `using` with the heap. Growing a list that outlives
the frame counts as making something to keep:

```wip,run
import std::mem
import std::mem::{Arena}

struct Asset {
    name: String
}

/// Kept past the frame: the asset, and the list's room for it.
fn load(into: &var Vec<own<Asset>>) = {
    mem::onHeap(() => into.push(own Asset(name: "box")))
}

fn main() = {
    var frame = Arena::of(65536)
    var loaded: Vec<own<Asset>> = Vec()
    for round in 0..3 {
        val drawn = mem::using(frame, () => {
            var visible = Vec()
            for i in 0..100 do
                if i % 3 == 0 then
                    visible.push(i)

            if round == 1 then
                load(loaded)

            return visible.len()
        })
        assert(drawn == 34 && frame.live() == 0)
        frame.reset()
    }
    assert(loaded.len() == 1 && loaded[0].name == "box")
}
```

- **Each thread has its own allocator.** `using` affects only the
  allocations of the thread that calls it. A thread that `body` starts, for
  example with `future::each` or `both`, allocates from the heap, because an
  arena used from two threads at once would need a lock on every
  allocation.
- **Calls nest.** The innermost `using` provides the memory.
- **You can write your own allocator,** such as a pool of fixed-size slots
  or memory that a GPU maps. It implements `mem::Allocator`, whose methods
  are `allocate(size, align)` and `free(at)`, and you store it with
  `mem::Custom::of` so that `using` can reach it. As with an arena, dropping
  it while a value it made is still alive panics.
- **Code that never calls `using` pays one load:** before calling `malloc`,
  as it always did, it reads a word that the thread keeps.

## What this adds up to

- A value is freed exactly once, when its owner goes out of scope.
- Nothing is freed while something still refers to it. A `&var` reference
  lives only for the call it is passed to. A `&` reference stored in a
  *view* (a value that borrows) is used only while what it points into
  stays unchanged. [Page 7](07-references.md) explains how.
- There is no garbage collector and no hand-written `free`, and nothing is
  reference-counted except where a program shares a value with `share()`.
