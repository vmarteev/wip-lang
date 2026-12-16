# Examples

Each example is a small, complete program: a directory with a `main.wip`
and a `README.md` that explains what the program demonstrates and how to
run it. Every example is built, and its tests are run, whenever the
compiler changes.

| Example | What it demonstrates |
|---|---|
| [hello](hello) | the smallest program: `main` and `std::io` |
| [wordcount](wordcount) | command-line options with `std::args`, reading files, a generator, a `Map`, and a custom error type |
| [json-pretty](json-pretty) | `std::json`, recursion over an enum with `match`, implicit parameters, and text blocks |
| [todo](todo) | subcommands, a list stored in a text file, structs, enums, and tests for a module |
| [life](life) | Conway's Game of Life: a lending `at` accessor, a generator, a constant computed at compile time, and terminal animation |
| [report-formats](report-formats) | dynamic dispatch with `&dyn` next to the same code written generically, and an interface's default method |
| [http-hello](http-hello) | a tiny web server: `std::net`, threads that borrow with `future::each`, and an `Atomic` |
| [bookmarks](bookmarks) | an HTML page and an RSS feed built with `Html` and `Xml`: literals that take the expected type, context-aware escaping, and a page assembled from pieces |
| [fetch](fetch) | downloading a URL with `std::http` and streaming the body through `io::copy` to a file or the terminal, including over `https` |
| [parallel-sum](parallel-sum) | splitting work across threads three ways: `future::map`, `both` and `each` |
| [shapes-package](shapes-package) | a program that is a package and depends on a library package, with `internal/` |
| [sqlite](sqlite) | calling a C library directly: `@link`, `extern "C"`, opaque types, and `defer` |
| [scene](scene) | a camera and a cube with `std::math`: vectors, a rotation, the matrices a GPU uses, and pixels |

To run an example, use `wip run examples/<name>/main.wip`. To run its
tests, use `wip test examples/<name>/main.wip`.
