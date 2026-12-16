# parallel-sum

Counts the prime numbers below a limit, first on a single thread and then
on several threads in three different ways, and reports how long each
approach took.

```sh
wip run --release examples/parallel-sum/main.wip
wip run --release examples/parallel-sum/main.wip -n 20000000 -p 32
wip test examples/parallel-sum/main.wip
```

What it demonstrates:

- **`future::map`:** each part of the range runs on its own thread, and the
  results come back in a `Vec`, in order.
- **`future::both`:** two pieces of work run at the same time, and both
  results come back.
- **`future::each` with an `Atomic`:** every thread adds to a single total
  through a shared `&` reference, without a lock.
- **Threads that borrow.** Each of these calls waits for its threads to
  finish before it returns, so the closures can borrow local variables,
  such as the ranges and the total. The borrow checker treats each
  closure's captures like the arguments of a call: a value one thread
  writes cannot be reached by any other.
- **Passing a closure to a function,** `timed`, and measuring time with
  `Instant` from `std::time`. A `Duration` prints itself in the largest
  unit that fits.
