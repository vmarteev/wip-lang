# 6. Ownership

Every value has one owner, and ends when its owner does. Nothing is counted
at run time and nothing is collected: where a value ends is decided while
the program is compiled. The one exception is one a program
asks for: a value several owners read is a `std::shared::Shared<T>`,
counted where a line calls `share()` and freed with its last owner
([page 10](10-library.md)).

## Copies and moves

A value that is **plain data** is copied: it owns no memory, directly or in
its fields, and nothing in it cleans up after itself. Numbers, `bool`,
`char`, `str`, arrays and structs whose fields are all plain data are plain
data.

Everything else **moves**: giving it to something else hands over the
ownership, and the place it came from no longer holds it. A place that is
not plain data, used as a value — given as an argument, a field or an
element, returned, assigned, or the value of a block or an arm — is moved
there. Nothing marks it, since nothing else could be meant: such a value is
never copied.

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

So a place given away is used there for the last time. Using it again is
refused, and the message says where it was given:

```wip,error=E0404
fn main() = {
    val text = String::of("held")
    val taken = text
    assert(text.len() == 4) // `text` was given to `taken` above
}
```

Where a place alone is read rather than given, nothing moves: a method's
receiver, an operand, an interpolation, an argument a reference parameter
takes, which is lent, and `&place`, which makes a reference to it. A
`match`, a `for` and a pattern look into the place they are given, binding
its parts and walking its elements where they are; `match move v`, `for x
in move v` and `val pattern = move v` take it apart instead
([page 5](05-patterns.md)). Those are where `move` is written. Anywhere
else, on a place that owns memory, it says what happens anyway, and is a
warning (E0451) whose fix removes it. A temporary — the result of a call, a
literal — is moved where it is used, as a place is.

A copy that says nothing is a warning too. `clone()` of plain data copies
what naming it copies (E0464); `clone()` of a value the function owns, or
of a field of one, that nothing reads again copies what giving it would
move (E0448), as text copied from a `String` the function is done with
is. Each fix takes the call away, and `wip fix` makes them all
([page 12](12-tools.md#fixes)). A copy of something used again, of a
field of `self`, of what a reference refers to, or of a type parameter's
value is what it says, and is not warned of.

## `own<T>`

`own<T>` is a value on the heap that this value owns. It is written with
`own` before what is being made, and is what a type that holds something of
its own size holds:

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

`Option<own<T>>` is one word wide: nothing is the null pointer. The memory
is freed when the value that owns it ends.

`unbox(boxed)` takes the value back out and frees the box. The box is
moved by the call, as any value given by value is, so it is used no more,
and one that is lent cannot be emptied, since it is not the borrower's to
take. What it held goes on to its new owner and ends once, where that
owner does:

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

A box clones where what it holds does: its clone is a box of its own,
holding a clone of the value, so `@derive(Clone)` clones a recursive type
whose children are boxed, and nothing is shared between the two. It
compares, orders and hashes as what it holds, and is written as that, so
such a type derives `Eq`, `Ord`, `Hash` and `Text` too:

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
interface, known only by it, as an owned `dyn` ([page 8](08-interfaces.md#an-owned-dyn)).

A method called on an `own<T>` is `T`'s, and a field read through it is
`T`'s, as through a reference. An interface is another matter: an
`own<T>` is not a `T`, so it implements what an `extend own<T>` block
implements for a box, and nothing of `T`'s. A module may write one for an
interface of its own, which holds where its condition on `T` does:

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

## Ending: `Destroy`

A type that must do something when its values end implements `Destroy`,
whose method the compiler calls at the end of the value's life:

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

A value may be ended early with `destroy(value)`, and what it holds is
ended then and there. A type with a `Destroy` is never plain data, so it is
moved rather than copied, and it cannot be moved out of a place that is
only borrowed.

## `defer`

`defer expression` runs that expression when the block it stands in ends,
however it ends — falling off the end, `return`, `break`, or a panic that is
handled by nothing. Deferred expressions run in the reverse
of the order they were written:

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

`defer` is for what a type cannot own: a C handle closed by a function, a
lock released by name. What a value owns is `Destroy`'s business instead,
since that runs wherever the value ends rather than only here.

A `return` may not stand inside a deferred expression, and neither may
`break` or `continue` leaving the loop it is in.

## Where memory comes from: `mem::using`

Every `own`, `Vec` and `String` takes its memory from the heap, unless a
call says otherwise. `std::mem::using(allocator, body)` runs `body`
with every allocation it makes on this thread — in its own code and in
every function it calls, the library's included — taken from the
allocator, and the one before it back when the call ends. Each value
remembers where it was made and is freed there, whenever that is: a value
made under `using` and dropped after it is still given back to its
allocator.

A game keeps a frame's short-lived values — what is visible, the draw
commands, the text of an overlay — in an `Arena`: memory handed out by
moving a pointer forward, and taken back all at once by `reset`. A value
the arena holds that is still alive when it is reset or dropped is a
panic, so no value outlives the memory it lives in; in a debug build the
panic first says where the first few such values were made. What a frame
makes to keep is made under `mem::onHeap`, which is `using` with the heap —
and growing a list that outlives the frame is making something to keep:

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

- **A thread has its own:** `using` reaches the allocations of the thread
  that calls it. A thread its body starts — `future::each`, `both` —
  allocates from the heap, since an arena reached from two threads at
  once would need a lock on every allocation.
- **Calls nest,** and the innermost gives.
- **A program's own allocator** implements `mem::Allocator` —
  `allocate(size, align)` and `free(at)` — and is kept by `mem::Custom::of`
  where `using` can reach it: a pool of fixed-size slots, or memory a GPU
  maps. Dropping it while something it made is alive is a panic, as an
  arena's is.
- **It costs code that never says `using` one load** of a word the thread
  keeps, before `malloc` as before.

## What this adds up to

- A value is freed exactly once, where its owner ends.
- Nothing is freed while something still refers to it: a `&var` lives
  only for the call it is lent to, and a `&` kept in a view is used only
  while what it points into stays as it is — which is
  [page 7](07-references.md).
- No garbage collector, no `free` written by hand, and no reference
  counting but where a program shares a value with `share()`.
