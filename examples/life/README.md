# life

Conway's Game of Life, drawn in the terminal one generation at a time.

```sh
wip run examples/life/main.wip
wip run examples/life/main.wip -g 30 -d 150 pulsar
wip test examples/life/main.wip
```

What it demonstrates:

- **A read and write accessor from one body:** `lend fn at(x, y): &bool`
  lets you read a cell with `board.at(x, y)` and write one with
  `board.at(x, y) = true`. In both cases the board wraps around at the
  edges.
- **A constant computed at compile time:** `@comptime val NEIGHBOURS` holds
  the result of `around()`, which the compiler runs during the build and
  stores as a table.
- **A generator:** `alive()` is a loop that yields the live cells one at a
  time, as they are requested. `count()` and `toVec()` iterate over it.
- **Text tables:** each starting pattern is an array of rows, selected by
  a `match` on the pattern's name.
- **A custom text form for a type,** used by `"\(board)"` and by the
  tests, and **`sleep` from `std::time`** to pause between frames.
