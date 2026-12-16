# json-pretty

Reads a JSON document and writes it back out indented, optionally with
each object's keys sorted.

```sh
echo '{"name": "wip", "tags": [1, 2.5, null]}' | wip run examples/json-pretty/main.wip
wip run examples/json-pretty/main.wip --sort-keys --indent=4 data.json
wip test examples/json-pretty/main.wip
```

What it demonstrates:

- **`std::json`:** parsing a document into `Json`, an enum, and parse
  errors that report the line and column of the problem.
- **Recursion over an enum** with `match`, where each case writes into a
  `String` passed in as a mutable reference, `&var`.
- **Implicit parameters:** the layout settings and the output `String` are
  passed down the recursion without being written out at each call.
  `write` and `indent` declare them as `implicit` in their signatures, and
  `pretty` declares the `String` as an `implicit var`.
- **A type's own text form:** leaf values and keys are written the way
  `Json` writes them in compact form, including escapes.
- **A struct with default values,** `Layout()`, whose fields are then
  changed one by one by the command-line options.
- **Text blocks** for the usage message and for the expected output in
  the tests.
