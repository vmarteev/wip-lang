# 10.1. Threads

This page is part of [the standard library](10-library.md). It covers
running work on another thread, running work that borrows what the
calling thread holds, and the types that several threads can change at
once.

## Work on another thread: `std::future`

Use `Future::run` when you want work to run on a thread of its own. It
takes an owned closure and returns a `Future<T>` for the closure's return
value:

- `get()` waits for the value.
- `poll()` takes the value if it is ready, without waiting.
- `pollWithin(duration)` waits for the value for at most `duration`.
- `isDone()` tells you whether the work has finished.

A channel moves values between threads. Its receiver is an `Iterator`, so
a loop can read from it until every sender is gone. `tryReceive()` returns
a `Received` (a `Value`, `Empty` or `Closed`) without waiting.
`receiveWithin(duration)` returns the same, once a value arrives or the
time is up:

```wip,run
import std::future::{Future, channel}

fn main() = {
    val data = Vec::of([1, 2, 3, 4])
    val sum = Future::run { own () =>
        var total = 0
        for x in data do
            total += x

        total
    }
    assert(sum.get() == 10)

    val (tx, rx) = channel<String>()
    val producer = Future::run { own () =>
        for i in 0..3 do
            tx.send("line \(i)")
    }
    var lines = 0
    for line in move rx do
        lines += 1

    assert(lines == 3)
}
```

The closure's captured values are moved into it and belong to its thread
alone. An owned closure cannot hold a reference or a view (a value that
borrows, such as a `str` or a stored `&`). As a result, nothing that two
threads could both reach is ever shared, and nothing needs a lock.

`Future::run` takes an `own<var () => T>`, so the work may change the
values it moved in as it runs. For example, you can create a queue before
the thread starts, so that any error in creating it is reported at once,
and then wait on the queue in the thread's loop
([page 3](03-functions.md#functions-as-values)). A closure that only reads
is accepted as well.

Dropping a future waits for its thread, so work never outlives the code
that started it.

## Work that borrows: `both`, `each`, `map` and `std::sync`

Work can also borrow values from its surroundings, as long as the call
that runs it waits for it to finish. The library provides three such
calls:

- `future::both(first, second)` runs `first` on a thread of its own and
  `second` on the current thread, and returns both results once both are
  done.
- `future::each(items) { (item) => ... }` and `future::map(items) { (item)
  => ... }` split a slice among the processors, using as many as
  `future::cores()` reports are available.

These calls borrow their closures for the duration of the call, so the
compiler checks what the closures capture as it checks any call's
arguments: a value that one closure writes, no other closure may touch,
and several closures may read the same place (a variable, field or
element). `each` and `map` call a single closure from every thread at
once, so that closure must only read (its type is `&(…) => R`); the
compiler rejects a closure that writes there.

Two types can be changed through a shared reference (`&`), safely from
any number of threads:

- `std::sync::Atomic<T>`, for `bool`, the integers, the floats and C
  pointers. Its operations are `load`, `store`, `swap`, `add`, `subtract`
  and `replaceIf`, and each is a single step that no thread can observe
  half done.
- `Mutex<T>`. Its `lock` passes the value inside as a `&var` for the
  duration of its call only, and its `lockWhen` waits until the value is
  ready.

```wip,run
import std::future
import std::sync::{Atomic, Mutex}

fn sum(values: &[i64]): i64 = {
    var total = 0
    for value in values do
        total += value

    return total
}

fn main() = {
    val numbers = [1, 2, 3, 4, 5, 6, 7, 8]
    val (low, high) = future::both(
        () => sum(numbers[0..4]),
        () => sum(numbers[4..]),
    )
    assert(low + high == 36)

    val counted = Atomic::of(0 as i64)
    var cells = [1, 1, 1, 1]
    future::each(cells) { (cell) =>
        cell *= 2
        counted.add(1)
    }
    assert(counted.load() == 4 && cells[0] == 2)
    assert(future::cores() >= 1)

    val names: Mutex<Vec<String>> = Mutex::of(Vec())
    future::both(
        () => names.lock() { (all) => all.push("ann") },
        () => names.lock() { (all) => all.push("bob") },
    )
    assert(names.lock() { (all) => all.len() } == 2)
}
```

A wait can have a time limit. `lockWhenWithin(ready, duration, body)`
waits as `lockWhen` does, but for at most `duration`. It returns what
`body` returned, or nothing if the value was not ready in time. If the
wait is woken early and the value is still not ready, it waits for the
rest of the time. The time is measured on the monotonic clock (the clock
that only goes forward), so changing the time of day does not affect any
wait.

`tryLock(body)` runs `body` only if no other thread holds the lock. Use it
in a thread that has other work to do in the meantime.

`sync::Lazy<T>` is a value created by the first thread that asks for it,
using the closure the `Lazy` was created with, and then shared by
reference with every thread after that. Use it for a field of the threads' shared state that
should be created only if one of them needs it. `get()` returns the value,
and `made()` returns it only if it has already been created:

```wip,run
import std::future
import std::sync::{Lazy, Mutex}
import std::time::{Duration}

struct Shared {
    words: Lazy<Vec<String>>
}

fn main() = {
    val queue: Mutex<Vec<i64>> = Mutex::of(Vec())
    val waited = queue.lockWhenWithin(
        (jobs) => !jobs.isEmpty(),
        Duration::millis(10),
        (jobs) => jobs.pop(),
    )
    assert(waited.isNone())
    assert(queue.tryLock((jobs) => jobs.len()) == .Some(0))

    val shared = Shared(
        words: Lazy::of(() => {
            var words: Vec<String> = Vec()
            for word in "a b c".split(" ") do
                words.push(word)

            return words
        }),
    )
    assert(shared.words.made().isNone())
    val (first, second) = future::both(
        () => shared.words.get().len(),
        () => shared.words.get().len(),
    )
    assert(first == 3 && second == 3)
}
```

An atomic operation is sequentially consistent unless you give it a
memory order. Sequential consistency means every thread agrees on a single
order of all such operations. It is what a counter or a flag needs, and it
is the easiest to get right.

Lock-free code names the weaker order it relies on. A weaker order costs
less on processors that do less ordering by themselves: on x86-64, a
sequentially consistent store is a locked exchange, while a release store
is a plain store. The orders each operation accepts are:

- a load takes a `LoadOrder`: `.Relaxed`, `.Acquire` or `.SeqCst`;
- a store takes a `StoreOrder`: `.Relaxed`, `.Release` or `.SeqCst`;
- every other operation takes an `Order`, which is any of the five,
  including `.AcqRel`.

Passing an order that an operation cannot take is a type error.
`sync::fence(order)` orders this thread's reads and writes relative to
other threads' atomic operations, without reading or writing anything
itself.

An `Atomic` can also hold an `f32` or an `f64`, which it adds to and
subtracts from as a float, and a C pointer, `ptr<T>`. `replaceIf` compares
the value it holds bit for bit, so a NaN matches the same NaN:

```wip,run
import std::future
import std::sync::{Atomic}

// One writer and one reader: the writer fills the slot, then publishes it
// with a release store; the reader acquires the count, then reads the slot.
struct Mailbox {
    slot: Atomic<i64> = Atomic::of(0)
    sent: Atomic<i64> = Atomic::of(0)
    read: Atomic<i64> = Atomic::of(0)
}

extend Mailbox {
    fn send(value: i64) = {
        val count = self.sent.load(order: .Relaxed)
        while self.read.load(order: .Acquire) != count {}
        self.slot.store(value, order: .Relaxed)
        self.sent.store(count + 1, order: .Release)
    }

    fn receive(): i64 = {
        val count = self.read.load(order: .Relaxed)
        while self.sent.load(order: .Acquire) == count {}
        val value = self.slot.load(order: .Relaxed)
        self.read.store(count + 1, order: .Release)
        return value
    }
}

fn main() = {
    val mailbox = Mailbox()
    val (_, total) = future::both(
        () => {
            for i in 1..101 do
                mailbox.send(i)
        },
        () => {
            var total = 0
            for _ in 0..100 do
                total += mailbox.receive()

            return total
        },
    )
    assert(total == 5050)

    val seconds = Atomic::of(0.0)
    var frames = [0.25, 0.5, 0.25, 1.0]
    future::each(frames) { (frame) => seconds.add(frame) }
    assert(seconds.load() == 2.0)
    assert(!seconds.replaceIf(-2.0, 0.0) && seconds.replaceIf(2.0, 0.0))
}
```

Some threads must never wait. An audio callback is one: if it responds
late, you hear a click. Hand such a thread its work through a ring buffer,
`sync::ring<T>(capacity)`. A ring has a fixed number of slots, allocated
once, and sits between one thread that fills it and one that drains it.
The call returns the two ends, a `Filler<T>` and a `Drainer<T>`:

- `push` adds a value or, if every slot is full, hands it back as
  `Err(value)`.
- `pop` removes the oldest value, or returns nothing.

Neither operation waits, locks or allocates. A channel does all three, so
use a channel for work that can wait. Neither end can be copied or
shared, and both `push` and `pop` take their end as `var`, so only one
thread at a time fills the ring and only one drains it. The values still
in the ring are dropped with it, once both ends are gone:

```wip,run
import std::future
import std::sync

fn main() = {
    var (sounds, mixer) = sync::ring<String>(2)
    assert(sounds.push("coin").isOk() && sounds.push("door").isOk())
    assert(sounds.push("step") == .Err("step")) // full
    assert(mixer.pop() == String::of("coin") && mixer.len() == 1)

    var (samples, played) = sync::ring<i64>(8)
    val (_, total) = future::both(
        () => {
            for i in 1..1001 {
                while samples.push(i).isErr() {}
            }
        },
        () => {
            var total = 0
            var heard = 0
            while heard < 1000 {
                if played.pop() is .Some(sample) {
                    total += sample
                    heard += 1
                }
            }
            return total
        },
    )
    assert(total == 500500)
}
```

A slice can pass out two non-overlapping parts of itself at once with
`split(at, (first, second) => …)`. This is how `each` gives each thread
its part.

`future::each` and `future::map` start a thread for each part on every
call, which costs some tens of microseconds per call. A game that splits
its work every frame pays that cost every frame. A `future::Pool` starts
its threads once and keeps them:

- Its `each` and `map` take and return the same values as the functions
  of the same name, under the same rules on what the closures borrow.
- They hand the parts to threads that are already waiting, which spin for
  a while before they sleep.
- A call changes the pool, so only one caller can use it at a time, and a
  part cannot call the pool it runs on.
- When the pool is dropped, it tells its threads to stop and waits for
  them.

```wip,run
import std::future
import std::future::{Pool}

struct Body {
    height: f64
    speed: f64
}

fn main() = {
    var pool = Pool::of(future::cores() - 1)
    var bodies: Vec<Body> = Vec()
    for i in 0..100 do
        bodies.push(Body(height: i as f64, speed: 0.0))

    for _ in 0..60 do
        pool.each(bodies.items()) { (body) =>
            body.speed -= 9.8 / 60.0
            body.height += body.speed / 60.0
        }

    val heights = pool.map(bodies.items()) { (body) => body.height }
    assert(heights.len() == 100 && heights[99] < 99.0)
}
```
