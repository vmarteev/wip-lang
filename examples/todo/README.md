# todo

A command-line to-do list, stored in a text file.

```sh
wip build examples/todo/main.wip -o todo
./todo add buy milk
./todo add write the report
./todo done 1
./todo list --all
./todo clear
wip test examples/todo/main.wip
```

The list is stored in `todo.txt` in the current directory, or in the file
given by `-f` or by the `$TODO_FILE` environment variable. Each item is a
line, and finished items start with `[x] `.

What it demonstrates:

- **Subcommands with `std::args`:** the options before the command are
  parsed first, the command itself is a positional argument, and the same
  `Arguments` value then parses the command's own arguments: `list --all`,
  `done 2`, or, for `add`, the remaining words exactly as given.
- **Custom structs and enums,** an error type for each part of the
  program, and `From` implementations so that `?` converts one error into
  another.
- **A `match` on strings** to pick the command.
- **A module with no input or output,** `list.wip`, which the tests in
  `list.test.wip` call directly.
