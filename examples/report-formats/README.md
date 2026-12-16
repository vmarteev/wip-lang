# report-formats

Writes a small table as plain text, CSV, Markdown or JSON Lines, in the
format chosen by a command-line option.

```sh
wip run examples/report-formats/main.wip
wip run examples/report-formats/main.wip --format markdown
wip run examples/report-formats/main.wip -f csv
wip test examples/report-formats/main.wip
```

What it demonstrates:

- **Dynamic dispatch with `&dyn`:** the format is chosen at run time by a
  `match` on the option. `render` takes a `&dyn Format`, so it is a single
  function, compiled once, that calls each format's methods through a
  table of function pointers.
- **The same thing, written generically:** `renderEach<F: Format>` is
  compiled separately for each format it is called with, and calls that
  format's methods directly. Both versions produce the same output. The
  trade-off is code size versus the cost of an indirect call, and the
  choice is up to you.
- **An interface with a default method:** `begin` writes nothing unless a
  format overrides it. `JsonLines` keeps the default.
- **A `&dyn` is a reference,** so it can be passed to a call but not
  stored. Each arm of the `match` passes `render` a value of a different
  type, created right where it is written.
- **Text tables** stored as constants, and a struct with a default value,
  `Plain(width: 6)`.
