# sqlite

Runs a query against [SQLite](https://sqlite.org), a C library, by calling
it directly, with no bindings layer and no generated glue code.

```sh
wip run examples/sqlite/main.wip
```

You need SQLite installed. On macOS it comes with the system. On Debian
or Ubuntu, install it with `apt install libsqlite3-dev`.

What it demonstrates:

- `@link("sqlite3")` names the library to link, and an `extern "C"` block
  declares the functions the program uses, with C's types.
- `type sqlite3` is an opaque C type that is only ever used through a
  `ptr`. A `ptr<var ptr<sqlite3>>` is C's `sqlite3 **` out-parameter: the
  `var` means C writes through it, and the variable passed in, `db`,
  receives the handle.
- A pointer type states whether C writes through it: `ptr<T>` is C's
  `const T *` and `ptr<var T>` is `T *`, so `void *` is `ptr<var void>`.
- A callback that C allows to be null is an `Option` of a function type,
  and `.None` is passed as C's null.
- A string literal becomes a `cstring` where C expects one, and
  `cstring.toStr()` reads the text of a column.
- `defer` closes what was opened, however the function exits.

It prints:

```
ada is 36
alan is 41
grace is 45
total 122
```
