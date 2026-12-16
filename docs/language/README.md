# The Wip language reference

This reference describes the Wip language as it is today, organized by
topic. Look here when you want to know what Wip does in a given situation.
Other documents answer other questions:

| Document | Answers |
|---|---|
| this reference | what the language is now |
| [`../grammar.md`](../grammar.md) | what the parser accepts, exactly |
| [the README](../../README.md#status) | what it cannot do yet |

Each page states a rule and shows it in an example. The pages describe
only the rules that hold today, not how they came to be. The
[cheat sheet](cheat-sheet.md) covers the whole language on one page, with
an example for each part. The [glossary](glossary.md) defines the terms
Wip uses in a sense of its own, such as a *place*, a *view* or a
*projection*, and the older words you may still meet, such as a value that
*answers* (returns), a place that is *lent* (borrowed) and a call that
*keeps* (stores) a reference.

## The pages

| Page | What is in it |
|---|---|
| [1. Values and types](01-types.md) | numbers, `bool`, `char`, text, arrays and slices, tuples, structs, enums, aliases, generics |
| [2. Files, modules and names](02-modules.md) | what a file is, how modules are found and imported, what `pub` means, packages and `package.wip`, the prelude |
| [3. Functions](03-functions.md) | declaring, calling, defaults and named arguments, methods and their receivers, closures |
| [4. Expressions and statements](04-expressions.md) | literals, operators, blocks, `if`, `match`, `is`, loops, interpolation, casts |
| [5. Patterns](05-patterns.md) | what a pattern matches, nesting, exhaustiveness, guards, `val … else` |
| [6. Ownership](06-ownership.md) | moves and copies, `own`, drops, `defer` |
| [7. References and lending](07-references.md) | `&` and `&var`, second-class references, projections, `lend fn`, views |
| [8. Interfaces](08-interfaces.md) | `interface`, `extend`, `@derive`, constraints, `&dyn`, conditional implementations |
| [9. Failure](09-errors.md) | `Result` and `?`, `panic`, `assert`, `never` |
| [10. The standard library](10-library.md) | the prelude, `Vec`, `String`, iterators, collections, `std::math`, and every module in a table |
| [10.1. Threads](10-library-threads.md) | `std::future`, `both`, `each` and `map`, `std::sync` |
| [10.2. The system](10-library-system.md) | arguments, logs, time, random numbers, other programs, files, `std::embed`, the target |
| [10.3. Connections and formats](10-library-formats.md) | `std::net`, HTTP and TLS, compression, JSON, bytes, base64, HTML and XML, regular expressions, secrets |
| [11. C](11-c.md) | `extern` blocks, `@link` and `@header`, C's types and `cstring`, C files in a module and their settings, C calling Wip |
| [12. The tools](12-tools.md) | what is compiled, the commands, `wip fmt`, documentation, the editors, tests, exit codes, the cache, diagnostics and fixes |
| [Cheat sheet](cheat-sheet.md) | the language on one page, an example for each part |
| [Glossary](glossary.md) | the terms these pages use in a sense of their own |

## The examples are compiled

Every Wip example on these pages, and in the repository's
[README](../../README.md), is a program. The repository's gate,
`tests/gate`, runs the compiler against each one, so an example cannot
silently become wrong. The fence line states what is expected:

- **`wip`**: the example compiles. A block that declares no items is
  treated as the body of a `main` function, so an example can be a few
  statements.
- **`wip,run`**: the example compiles and runs to a successful end. It
  states its claims with `assert`, and running it checks them.
- **`wip,error=E0303`**: the compiler rejects the example with that error
  code. This is how a page shows what the language does not allow.
- **`wip,ignore`**: a fragment that illustrates something rather than a
  complete program.

You can add `,unix` after the others, as in `wip,run,unix`, to mark an
example that uses something only Unix systems have, such as their
programs, signals or users. It runs on a Unix system, and on Windows it is
checked as if for Linux. `,apple` marks an example of something only
Apple's systems have. It runs on them and is checked elsewhere as if for a
Mac.

Each example is laid out the way `wip fmt --spaces 4 --width 80` lays it
out, so that it fits on a page. With its defaults, `wip fmt` indents with a
tab and breaks lines at 100 columns
([page 12](12-tools.md#formatting)). If you copy an example and format it,
only its indentation and its line breaks change.

## Keeping it true

Any change to the language updates this reference in the same commit, and
updates `../grammar.md` if it changes the syntax. The reference is not a
history: each page describes what holds now.
