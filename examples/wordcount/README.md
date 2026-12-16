# wordcount

Counts the words in files, or in standard input, and prints the most
common ones.

```sh
wip run examples/wordcount/main.wip -n 5 README.md
wip run examples/wordcount/main.wip -i --top=3 - < README.md
wip test examples/wordcount/main.wip
```

What it demonstrates:

- **Command-line options with `std::args`:** `-n 5`, `-n5`, `--top 5` and
  `--top=5` all work, `-in5` is read as a group of short options, and a
  mistake such as `-x` or `-n ten` stops the program with an error message
  explaining it.
- **A custom error type.** `main` returns `Result<i64, Failure>`. A
  failure is printed after `error: `, and the program exits with code 1.
  `From<ArgumentError>` lets `?` convert an option error into a `Failure`.
- **A generator,** `words`, which yields each word of a text as a `str`
  slice, on demand, without allocating.
- **A `Map` and sorting with a closure,** with `\(count, width: 7)`
  aligning the numbers in a column.
- **Tests next to the code** they test, in `words.test.wip`, which only
  `wip test` compiles.
