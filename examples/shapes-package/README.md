# shapes-package

A program that is a package and depends on a library package,
`geometry`, which lives in the `libs/` directory next to it.

```sh
wip run examples/shapes-package/main.wip
wip test examples/shapes-package/libs/geometry   # the library's own tests
```

What it demonstrates:

- **`package.wip`:** the package's name, its version, and
  `@depends("geometry", path = "libs/geometry")`, which gives the location
  of the dependency's root directory. There is no other build file: the
  directories themselves describe the build. A dependency hosted in a git
  repository is declared the same way, with `git` and the minimum
  `version` it accepts, and `wip package resolve` downloads it and writes
  `package.lock`.
- **A dependency's name starts an import path,** just as `std` does:
  `import geometry::{Shape, largest}`.
- **`package` visibility:** `PI` and `rounded` in `libs/geometry/measure`
  belong to the `geometry` package. Its own modules can use them, but the
  program cannot.
- **`package::NAME` and `package::VERSION`** are constants that hold the
  name and version of the package the code belongs to, so
  `geometry::version()` returns `0.2.0`.
- **`@derive(Eq, Text)`** on an enum, which generates comparison and
  printing field by field, and a lending function, `largest`, that returns
  a reference to a shape inside the slice it was given.
