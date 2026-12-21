# 10. The standard library

The standard library has two parts:

- the **prelude**, whose names every file can use without an import;
- the modules under `std`, which you import.

The prelude's names are reserved, so `Option` means the same type in every
program. This page covers the prelude and the collections. The rest of
`std` is described on three more pages:

- [10.1. Threads](10-library-threads.md): `std::future`, work that
  borrows (`both`, `each` and `map`), and `std::sync`.
- [10.2. The system](10-library-system.md): program arguments, logging,
  time, random numbers, running other programs, files and directories,
  watching files for changes, embedded files, and the compilation target.
- [10.3. Connections and formats](10-library-formats.md): `std::net`,
  HTTP and TLS, compression, JSON, bytes, base64, hex and URLs, HTML and
  XML, regular expressions, secrets and digests.

## `Option` and `Result`

`Option<T>` holds a value or nothing, and `Result<T, E>` holds a value or
an error. Both are in the prelude, and they share most of their methods:

```wip,run
fn main() = {
    val found: Option<i64> = 7
    assert(found.isSome())
    assert(found.unwrapOr(0) == 7)
    assert(found.map((n) => n * 2) == 14)
    assert(found.fold(() => 0, (n) => n * 2) == 14)

    val missing: Option<i64> = .None
    assert(missing.unwrapOr(0) == 0)
    assert(missing.or(1) == 1)
    // Made only where it is needed.
    assert(missing.orElse(() => 2) == 2)
    assert(missing.unwrapOrElse(() => 3) == 3)
    assert(missing.toResult("nothing there").isErr())

    val answer: Result<i64, str> = 2
    assert(answer.map((n) => n + 1) == 3)
    assert(answer.toOption() == 2)

    val failed: Result<i64, str> = .Err("no")
    assert(failed.mapErr((e) => e.len()) == .Err(2))
    assert(failed.unwrapOr(9) == 9)
    assert(failed.unwrapOrElse((e) => e.len()) == 2)
    assert(failed.orElse((e) => e.len()) == 2)
}
```

`unwrapOr` and `or` take their alternative as a value, which is evaluated
whether or not it is used. `unwrapOrElse` and `orElse` take a function
that produces the alternative, and call it only if it is needed; on a
`Result`, the function receives the error.

Both types also have `flatMap`, `fold`, `filter` (on `Option` only),
`any`, `all` and `forEach`. `fold` takes a function for each case and
calls only the one that applies: `found.fold(() => 0, (n) => n *
2)`. Each of these methods borrows its function for the duration of the
call, so the function may change the variables it captures.

`unwrap` panics if there is no value, and reports the line that called
it. On a `Result`, the panic also prints the error, through its `Text`, so
`unwrap` needs an error type that implements `Text`. Use it only for cases
that cannot happen.

`asRef()` borrows an option's value in place, as an `Option<&T>`, and
`map` turns that into whatever view you need. For example, to read an
`Option<String>` as an `Option<str>`, write `host.asRef().map((name) =>
name.toStr())`. The result borrows the option until it is no longer used.

`getOrInsert(value)` fills an empty `Option`, and gives you its value to
modify in place whether it was empty or not:

```wip,run
fn main() = {
    var slot: Option<i64> = .None
    slot.getOrInsert(7) += 1
    assert(slot == 8)
}
```

## `Vec<T>`

`Vec<T>` is a growable buffer, written in Wip on top of a single primitive
that the compiler provides.

- `Vec()` creates an empty vector.
- A list literal where a `Vec` is expected creates one, moving the values
  in.
- `Vec::of([ … ])` creates one where no type is expected, taking the
  values the list was built with.
- `Vec::filled(count, value)` creates one that holds clones of a value.

A `Vec` compares equal to a list if their elements are equal:

```wip,run
fn main() = {
    var numbers = Vec()
    numbers.push(1)
    numbers.push(2)
    assert(numbers.len() == 2 && numbers[0] == 1)
    assert(numbers.pop() == 2)

    var made = Vec::of([3, 1, 2])
    made.sort()
    assert(made == [1, 2, 3])
    assert(made[1..] == [2, 3])
    made.insert(0, 0)
    assert(made.remove(0) == 0)
    assert(made.swapRemove(0) == 1)
    made.retain((n) => n > 2)
    assert(made == [3])
    var listed: Vec<i64> = [4, 5]
    listed = []
    assert(listed.isEmpty())

    val filled: Vec<i64> = Vec::filled(3, 7)
    assert(filled.len() == 3 && filled[2] == 7)
    val names = Vec::filled(2, String::of("x"))
    assert(names[1] == "x")
    assert(Vec<i64>::withCapacity(10).isEmpty())
}
```

`at(i)` is the lending pair behind `v[i]`: two methods with one name, one
returning `&T` for reading and one returning `&var T` for writing. `get(i)`
returns the element, or nothing if `v[i]` would panic. `items()` borrows
the whole vector as a slice, and `v[a..b]` is a range of that slice, as
with an array.

Any container whose `x[i]` is a position, and which exposes its elements
as a single slice (one that implements `Sequence` and `Items`), supports
ranges the same way. A `Set` does, by the order its keys were inserted,
and so can a type of your own. `Vec` also has `truncate`, `clear` and
`reserve`, and drops its elements when it is dropped.

`last()` returns the last value, or nothing. `atLast()` borrows it in
place, for reading or writing, as you would use the top of a stack; it
panics if the vector is empty.

`takeAll()` moves everything out of a vector and leaves it empty, as
`Option`'s `take()` leaves nothing behind. Use it to take a field's values
out while `self` changes. `String`, `Map`, `Set` and `Deque` have
`takeAll()` too:

```wip,run
fn main() = {
    var frames = Vec::of([(1, 10), (2, 20)])
    frames.atLast().1 += 5
    assert(frames[1] == (2, 25) && frames.atLast().0 == 2)
    val all = frames.takeAll()
    assert(all.len() == 2 && frames.isEmpty())
}
```

You can move many values that own memory at once:

- `splitOff(at)` returns the values from `at` onward in a new vector, and
  keeps the values before it. A `splitOff` past the end panics.
- `append(values)` moves every value of another vector onto the end, in
  order, leaving none behind.

Nothing is copied or cloned:

```wip,run
fn main() = {
    var words: Vec<String> = ["a", "b", "c"]
    var rest = words.splitOff(1)
    assert(words.len() == 1 && rest[0] == "b")
    rest.append(["d"])
    words.append(rest)
    assert(words.len() == 4 && words[3] == "d")
}
```

Elements that are plain data (values that own no memory and need no
cleanup, such as numbers) are copied many at once, in a single memory
copy:

- `pushAll(items)` appends them to a `Vec`.
- A slice's `copyFrom(source)` sets each element to the element at the
  same index in `source`, which must have the same length. When you write
  to a range this way, the range is passed as the receiver.

```wip,run
fn main() = {
    var window = own [0 as u8; 6]
    val block: [u8; 3] = [7, 8, 9]
    window[2..5].copyFrom(block)
    assert(window[1] == 0 && window[2] == 7 && window[4] == 9)
    var list = Vec()
    list.pushAll(block)
    list.pushAll(window[2..4])
    assert(list.len() == 5 && list[4] == 8)
}
```

`copyWithin(from:, to:, count:)` copies elements from one part of a slice
or a `Vec` to another, also in a single copy. If the two parts overlap,
the copy reads the values that were there before it began, as C's
`memmove` and Rust's `copy_within` do:

```wip,run
fn main() = {
    var line = own [1, 2, 3, 4, 5]
    line.copyWithin(from: 0, to: 1, count: 4)
    assert(line[1] == 1 && line[4] == 4)
}
```

Slices and vectors build new values from their elements eagerly, as
Scala's collections do, whereas an iterator's adapters wait until you
iterate over them. Each of these methods borrows its function for the
call and calls it one element at a time, so the function may change what
it captures (its type is `&var (…) => R`). A closure that only reads works
there too:

```wip,run
fn main() = {
    val numbers = [3, 1, 4, 1, 5, 9]
    assert(numbers.map((n) => n * 2) == [6, 2, 8, 2, 10, 18])
    assert(numbers.filter((n) => n > 3) == [4, 5, 9])
    assert(numbers.fold(0, (sum, n) => sum + n) == 23 && numbers.sum() == 23)
    assert(numbers.find((n) => n > 3) == .Some(&4))
    assert(numbers.first() == .Some(&3) && numbers.max() == 9)
    assert(numbers.take(2).len() == 2 && numbers.skip(4).len() == 2)
    assert(numbers.join(" ") == "3 1 4 1 5 9")
    val words = ["pear", "fig", "plum"]
    assert(words.minBy((w) => w.len()) == .Some(&"fig"))
}
```

`map`, `flatMap`, `fold`, `indexWhere` and `lastIndexWhere`, `take` and
`skip` work on any element type. Arrays have these methods too. An
array's `map` returns an array of the same length and allocates nothing:
`[1, 2, 3].map((n) => n * 10)` is an `[i64; 3]`. A part of an array,
`xs[0..2]`, maps to a vector, as a slice does.

What a slice method returns depends on what it does:

- Methods that pick an element return a reference to it in place, for
  any element type: `first`, `last` and `find`; `minBy` and `maxBy`, the
  element whose key is least or greatest (the first of equals); and
  `take` and `skip`, which return a part of the slice.
- Methods that compute a value return that value: `min` and `max` return
  a clone, `sum` and `product` work on plain data, and so do `count` and
  `countWhere`.

`find` returns the element it finds; to get a position, use `indexOf`,
which slices, text, `Map` and `Set` all have.

`sum` and `product` add or multiply elements that implement `Add` and
`Zero`, or `Multiply` and `One`, as every number type does. An empty sum
is zero, and an empty product is one.

`filter`, `partition`, `min` and `max` clone the elements they return, as
`toVec` does, so they are available for any element type that can be
cloned: plain data is copied, and a value that owns memory is cloned. To
keep elements in a vector without cloning any, use `retain`, which
filters in place.

`join` writes each element as text, and `joinTo(out, separator)` appends
them to an existing `String`. Every sequence, such as a `Deque`, a map's
values or a slice of pairs, has `joinToBy`, which writes each element the
way a closure specifies.

To build a list from something you iterate over without writing a loop,
call `toVec()`. An iterator's `toVec()` collects what it produces, and a
slice's `toVec()` clones its elements, whether the slice is part of a
vector, a set's keys or an array:

```wip,run
fn main() = {
    val parts = "usr/local/bin".split("/").toVec()
    assert(parts.len() == 3 && parts[1] == "local")
    val names = parts.map((part) => String::of(part))
    val rest = names.skip(1).toVec()
    assert(rest.len() == 2 && rest[0] == "local")
}
```

### `InlineVec<T, N>`

`InlineVec<T, N>` holds up to `N` values in place (in a local variable, a
field or an element) and never allocates. Use it for a draw call's
constants, a buffer of a few kilobytes before it is sent, or the return
addresses of a stack trace.

It has a `Vec`'s methods, except those that would grow it:

- `push` panics if it is full, and `tryPush` returns `false` instead.
- `capacity()` returns `N`, and `isFull()` tells whether it has been
  reached.

It exposes its values as a slice, so code written for `&[T]` works on it,
and `for x in v` iterates over it. It can hold values that own memory as
well as plain data, and drops its contents when it is dropped. If its
element type is plain data, the `InlineVec` is plain data too, and is
copied along with whatever holds it. `InlineVec::of(items)` and `pushAll`
clone what they receive:

```wip,run
struct Draw {
    constants: InlineVec<u8, 16>
    count: i64
}

fn main() = {
    val draw = Draw(constants: InlineVec::of([1, 2, 3]), count: 3)
    val again = draw // plain data: copied
    assert(again.constants.len() == 3 && draw.constants[2] == 3)
    var names: InlineVec<String, 2> = InlineVec()
    names.push("one")
    assert(names.tryPush("two"))
    assert(!names.tryPush("three") && names.isFull())
    assert(names.items() == ["one", "two"])
}
```

For plain data, you can read directly into an `InlineVec`, in place.
`readInto(most, blank, read)` sets up to `most` slots past its current
contents to `blank` and passes them to `read`. Afterward the `InlineVec`
holds as many of them as `read` reports it filled, or nothing more if
`read` fails:

```wip,run
fn main() = {
    var buffer: InlineVec<u8, 16> = InlineVec()
    val got: Result<i64, str> = buffer.readInto(16, 0, (room) => {
        room[0] = b'o'
        room[1] = b'k'
        return 2
    })
    assert(got == 2 && str::fromBytes(buffer.items()) == "ok")
}
```

## `String` and `str`

A `String` owns its bytes and can grow; a `str` is a view of text that
something else owns. A string literal is a `str`.

```wip,run
fn main() = {
    var built = String()
    built.push("hello")
    built.pushChar(',')
    built.push(" world")
    built.pushInt(42)
    assert(built.len() == 14)
    assert(built.startsWith("hello"))

    val text = "  one,two  "
    assert(text.trim() == "one,two")
    assert(text.trim().split(",").count() == 2)
    assert(text.contains("two"))
    assert(text.indexOf("two") == 6)
    assert("42".toInt() == 42)
    assert("4.5".toFloat() == 4.5)
    assert("\(0.1 + 0.2)" == "0.30000000000000004")
    assert("\(1e20)" == "1e+20")
    assert("añ".chars().count() == 2)
}
```

You can search text from either end with `indexOf` and `lastIndexOf`,
which return a position, like the methods of the same names on slices and
maps. `equalsAnyCase` and `startsWithAnyCase` compare text ignoring case,
without allocating. `toAsciiUpper()` and `toAsciiLower()` change the case
of ASCII letters only, as ASCII protocols and formats require. A `String`
removes its last character with `popChar`, as a backspace does:

```wip,run
fn main() = {
    val path = "a/b/c.tar.gz"
    assert(path.indexOf(".") == 5 && path.lastIndexOf(".") == 9)
    assert("Content-Length".equalsAnyCase("content-length"))
    assert("Content-Type: text/plain".startsWithAnyCase("content-type"))
    assert("Grüße".toAsciiUpper() == "GRüßE")
    var typed = String::of("añ")
    assert(typed.popChar() == 'ñ' && typed == "a")
}
```

`text[i]` is a byte (a `u8`), and panics past the end. `get(i)` returns
that byte or nothing. Like `text[i]`, it returns the byte by value, so you
can compare the result with a byte: `line.get(at) == b'/'` is false at the
end, where there is no byte. The opposite comparison is not false there:
`line.get(at) != b' '` is true at the end as well, since nothing is not a
space. So a loop that scans for a byte should test what it found:

```wip,run
fn main() = {
    val line = "  \tword!"
    var at = 0
    while line.get(at) is .Some(b' ' | b'\t') do
        at += 1

    assert(at == 3 && line.get(at) == b'w')
    while line.get(at) is .Some(byte) && byte != b'!' do
        at += 1

    assert(line.get(at) == b'!' && line.get(at + 1).isNone())
}
```

`String::of(text)` copies a `str` into a new `String`; text where a
`String` is expected is copied without the call. `toStr()` borrows the
bytes back as a `str`, and `toCstring()` makes the zero-terminated string
that C expects ([page 11](11-c.md)).

A `String` is passed as a `str` wherever its text is read for a call:

- as an argument where a `str` or a `&str` is expected;
- as the receiver of a method that `str` has;
- when you take a slice of it;
- as one side of a comparison with text.

Nowhere else is it converted. A `str` stored in a variable or a field
borrows the `String`, and you write `toStr()` to show where the bytes are
viewed:

```wip,run
val KNOWN = ["open", "edit"]

fn width(text: str): i64 = text.len()

fn main() = {
    val name = String::of("edit")
    assert(width(name) == 4)
    assert(KNOWN.contains(name))
    assert(name.startsWith("ed") && name == "edit")
    val kept: str = name.toStr()
    assert(kept.len() == 4)
}
```

In the other direction, text is passed as a `String` where a `&String` is
expected. The `String` is made over the text's own bytes, so it allocates
nothing and copies nothing, and nothing can grow or free it through a
`&`. This means you can look up a map keyed by `String` with a literal or
a `str`, without copying the key for every lookup. Where a `String` is
taken by value, to be stored, the text is copied into a new one. Where a
`&var String` is expected, the compiler accepts neither: a literal or a
`str` is not turned into a `String` there, since whatever the callee
wrote into it would be lost.

```wip,run
import std::collections::{Map}

fn main() = {
    var counts: Map<String, i64> = Map()
    for word in "the cat and the hat".split(" ") do
        counts.atOrPut(word, 0) += 1

    assert(counts.at("the") == 2 && !counts.contains("dog"))
}
```

`str` has more methods for taking text apart:

- `stripPrefix` and `stripSuffix` return the text with a prefix or a
  suffix removed.
- `splitOnce` returns the text on either side of the first separator, or
  nothing if there is no separator; `rsplitOnce` splits at the last one.
- `trimMatches`, `trimStartMatches` and `trimEndMatches` remove a pattern
  as many times as it occurs.
- `rsplit` returns the pieces starting from the last.
- `splitn(count, separator)` returns at most `count` pieces, the last of
  which holds the rest.
- `splitWhitespace()` returns the words between runs of whitespace.

`toU64`, `toI128` and `toU128` parse numbers too large for `toInt`, and
take the same `radix:` argument:

```wip,run
fn main() = {
    val line = "#define WIDTH 32"
    assert(line.stripPrefix("#define ") == "WIDTH 32")
    assert(line.stripPrefix("#undef ").isNone())
    assert("shapes.h".stripSuffix(".h") == "shapes")
    val .Some((name, value)) = "WIDTH 32".splitOnce(" ") else return
    assert(name == "WIDTH" && value == "32")
    assert("==title==".trimMatches("=") == "title")
    assert("k=v=w".splitn(2, "=").toVec() == ["k", "v=w"])
    assert(" a  b ".splitWhitespace().count() == 2)
    assert("18446744073709551615".toU64().isOk())
}
```

`replace(pattern, by:)` returns a new `String` with each occurrence of the
pattern replaced, from left to right, with no two occurrences
overlapping. If you pass `count: .Some(n)`, it replaces only the first
`n`. An empty pattern panics, since there is no way to say where it
occurs. `repeat(times)` returns the text repeated that many times:

```wip,run
fn main() = {
    assert("a-b-c".replace("-", by: "+") == "a+b+c")
    assert("aaa".replace("aa", by: "b") == "ba")
    assert("a-b-c".replace("-", by: "+", count: 1) == "a+b-c")
    assert("ab".repeat(3) == "ababab" && "ab".repeat(0) == "")
}
```

A float is written as C's `%g` writes it, but with as many digits as it
takes to read back as the same value, and at least six. A NaN is written
as `nan`, whatever its sign. `toFloat()` returns the `f64` nearest to the
text; if the text is exactly halfway between two floats, it returns the
one whose significand is even. It returns `TooLarge` for text past the
largest float, and zero for text below half the smallest. The library
implements both conversions itself, from the float's bits and the text's
digits. As a result, each gives the same result on every system, and the
same in a `@comptime` constant (one computed at compile time) as when the
program runs.

```wip,run
@comptime
val WRITTEN: i64 = "\(0.1 + 0.2)".len()

/// 2^53 + 1, halfway between 2^53 and the float above it.
@comptime
val HALFWAY: f64 = "9007199254740993".toFloat().unwrapOr(0.0)

fn main() = {
    assert(WRITTEN == 19 && "\(0.1 + 0.2)" == "0.30000000000000004")
    assert("\(1e20)" == "1e+20" && "\(5e-324)" == "5e-324" && "\(-0.0)" == "-0")
    assert(HALFWAY == 9007199254740992.0 && "1e-400".toFloat() == 0.0)
}
```

A text's length is in bytes, and `chars()` counts its characters. The
space it takes on a terminal is a third number, which `width()` returns
for a `char` or a `str`:

- 0 for a combining mark, a format character or a control character;
- 2 for a wide character: most Chinese, Japanese and Korean characters,
  and emoji;
- 1 for everything else.

A cluster of several characters drawn as one, such as a flag, counts as
the sum of its characters' widths.

```wip,run
fn main() = {
    assert("héllo".width() == 5)
    assert("中文".width() == 4)
    assert("中文".len() == 6)
    assert("e\u{301}".width() == 1)
    assert('😀'.width() == 2)
}
```

What a reader sees as one character may be several: a letter and its
accent, a flag's two regional indicators, a family of emoji joined by
U+200D, or a consonant and a vowel sign. `graphemes()` iterates over these
units, Unicode's extended grapheme clusters, each as a `str` into the
text. It works on a `str` or a `String`.

A text field moves its caret by graphemes:

- `nextGrapheme(at)` returns where the grapheme after byte `at` ends.
- `previousGrapheme(at)` returns where the grapheme before it begins.

They return the text's end or start if there is nothing further, and a
grapheme's boundary if `at` is inside it. Each reads only as far as the
rules require, so moving a caret through a long text does not rescan it
from the start. `popGrapheme()` removes the last grapheme from a `String`,
as one press of Backspace erases it.

```wip,run
fn main() = {
    val text = "a🇫🇷e\u{301}"
    assert(text.chars().count() == 5)
    assert(text.graphemes().count() == 3)
    assert(text.nextGrapheme(1) == 9 && text.previousGrapheme(text.len()) == 9)
    assert(text.previousGrapheme(5) == 1, "from inside the flag, its start")

    var typed = "né".toString()
    assert(typed.popGrapheme() == "é".toString() && typed == "n")
}
```

Word boundaries follow Unicode too. `wordSegments()` iterates over every
piece of text between two word boundaries, in order. Each piece is a
`WordSegment` with three fields:

- `text`, a `str` into the text;
- `at`, the byte offset where it begins;
- `isWord`, whether it holds a letter or a number of any script, rather
  than only spaces, punctuation or symbols. A double-click selects such a
  piece.

`can't` and `3.14` are each one word, and `e.g.` is a word followed by a
period. A script written without spaces between its words is segmented
by the default rules, one ideograph per piece, since finding its words
requires a dictionary. An editor implements Ctrl+Arrow with
`nextWordBoundary(at)` and `previousWordBoundary(at)`, skipping the pieces
that are not words as it chooses.

```wip,run
fn main() = {
    val text = "can't stop 3.14"
    val words: Vec<str> = [
        for piece in text.wordSegments() do
            if piece.isWord then
                yield piece.text
    ]
    assert(words == ["can't", "stop", "3.14"])
    assert(text.nextWordBoundary(0) == 5 && text.previousWordBoundary(5) == 0)
    assert("日本".wordSegments().count() == 2, "an ideograph each")
}
```

Line breaking is the third kind of segmentation. `lineBreaks()` iterates
over each position where a line may begin, in order, as a `LineBreak`
with two fields:

- `at`, the byte offset;
- `mandatory`, whether a line must begin there (after a newline, or a line
  or paragraph separator) rather than merely may.

The end of the text is always the last break, and it is mandatory. The
rules are Unicode's defaults:

- a line may break after spaces, but not before `!`, `)` or `,`, nor
  after `(`;
- it may break between any two ideographs, but not before `。`;
- it does not break inside `-2.5` or `$(12.35)`.

Nothing is measured or hyphenated. A layout engine shapes the text and,
among the places where a line that is too wide may be cut, takes the last
one that fits. Scripts that need a dictionary to find where their words
end, such as Thai and its neighbors, are treated like letters: they never
break inside a run of them.

```wip,run
fn main() = {
    val text = "Wrap (this) line.\nNext"
    val breaks: Vec<i64> = [
        for brk in text.lineBreaks() do
            yield brk.at
    ]
    assert(breaks == [5, 12, 18, 22])
    val musts: Vec<i64> = [
        for brk in text.lineBreaks() do
            if brk.mandatory then
                yield brk.at
    ]
    assert(musts == [18, 22], "after the newline, and at the end")
}
```

Case conversion follows Unicode, mapping one character to one character:
`toLowercase()` and `toUppercase()` work on a `char` or a `str`, and
`isUppercase()` and `isLowercase()` on a `char`. A character whose other
case is several characters (`ß` in upper case is `SS`) stays unchanged.
To compare text ignoring case, use `folded()`: two texts that differ only
in case fold to the same text, as `K`, `k` and the Kelvin sign do, and
`Σ`, `σ` and `ς`.

```wip,run
fn main() = {
    assert("Привет".toLowercase() == "привет")
    assert('ß'.toUppercase() == 'ß')
    assert("ΣΟΦΟΣ".folded() == "σοφος".folded())
    assert("Straße".folded() != "STRASSE".folded(), "one character to one")
    assert('Ж'.isUppercase() && !'ж'.isUppercase())
}
```

Character classes follow Unicode as well:

- `isLetter()` accepts a letter of any script.
- `isNumeric()` accepts a number of any script: a digit, `Ⅻ`, `½`.
- `isAlphanumeric()` accepts either.
- `isDigit()` accepts only `0` to `9`, which is what a program reading a
  number needs, and `isAsciiLetter()` only `a` to `z` and `A` to `Z`.
- `isAsciiAlphanumeric()`, `isAsciiUppercase()`, `isAsciiLowercase()` and
  `isHexDigit()` are the ASCII tests a lexer needs.
- `digitValue(radix)` returns a character's value as a digit (`0` to `9`,
  then `a` to `z`), or nothing.
- `presentsAsEmoji()` tells whether a character is shown as an emoji by
  default, according to Unicode's Emoji_Presentation property. `🎉` is.
  `♥`, which text fonts also draw, is shown as text unless U+FE0F follows
  it, just as U+FE0E after an emoji-presentation character asks for text.

```wip,run
fn main() = {
    assert('é'.isLetter() && '中'.isLetter() && !'_'.isLetter())
    assert('٣'.isNumeric() && !'٣'.isDigit())
    assert("année2".chars().all((c) => c.isAlphanumeric()))
    assert('f'.digitValue(16) == 15 && 'g'.digitValue(16) == .None)
    assert('🎉'.presentsAsEmoji() && !'♥'.presentsAsEmoji())
    assert(!'#'.presentsAsEmoji(), "a keycap's first character is ASCII")
}
```

Bytes have the same ASCII tests, for programs that read text a byte at a
time: `isDigit()`, `isHexDigit()`, `isAsciiLetter()`,
`isAsciiAlphanumeric()`, `isAsciiUppercase()` and `isAsciiLowercase()`.
C's `isspace`, `ispunct` and `isprint` are `isAsciiWhitespace()`,
`isAsciiPunctuation()` and `isAsciiPrintable()`. `digitValue(radix)`,
`toAsciiUpper()` and `toAsciiLower()` work as they do on a character. A
byte above 127 passes none of these tests, because it is part of a
character that UTF-8 encodes in several bytes.

```wip,run
fn main() = {
    val line = "x = 0x1F;"
    assert(line[0].isAsciiLetter() && line[1].isAsciiWhitespace())
    assert(line[2].isAsciiPunctuation() && line[6].isHexDigit())
    assert(line[7].digitValue(16) == 15)
    assert(!"é"[0].isAsciiPrintable())
}
```

### Reading text from the front: `std::text::Scanner`

A parser reads its text through a `Scanner`, which holds the text and
`at`, the byte offset of the next thing to read. Its byte operations are:

- `peek()` returns the byte at `at`, or nothing at the end, and
  `peekAt(n)` looks `n` bytes further on.
- `next()` consumes the byte.
- `take(byte)` and `takeText(text)` consume what comes next only if it
  matches, and return whether they did. `takeTextAnyCase(text)` matches
  in any case, as `startsWithAnyCase` compares.
- `skipWhile(test)` moves past the bytes for which a test holds, and
  `takeWhile(test)` returns them.
- `since(start)` returns the text from a position to here (the token just
  read), and `rest()` returns what is left.

Where a format allows any character, read it with `peekChar()` and
`nextChar()`. `peekCharAt(n)`, `takeChar(c)`, `skipWhileChar(test)` and
`takeWhileChar(test)` are the character counterparts of the byte
operations, for a name or text that may contain any character.
`peekCharAt(n)` counts in characters, so it decodes the characters before
the one it returns. The byte operations read an ASCII syntax faster, since
they decode nothing.

The text these methods return borrows the text being scanned, not the
scanner, so you can keep a token while reading continues. Setting `at`
back to an earlier position reads again from there.

```wip,run
import std::text::{Scanner}

fn main() = {
    var s = Scanner::of("añob → x")
    val name = s.takeWhileChar((c) => c.isLetter())
    s.skipWhileChar((c) => c == ' ')
    assert(name == "añob" && s.peekCharAt(2) == 'x' && s.takeChar('→'))
}
```

`position()` returns the line and column of the next thing to read, each
counted from 1, with the column in characters. `positionAt(at)` returns
them for any byte. Both are computed from the start of the text when an
error needs them, so reading itself counts nothing.

```wip,run
import std::text::{Position, Scanner}

/// The name and the number of a line `name = 640`, or where it is wrong.
fn setting(line: str): Result<(str, i64), Position> = {
    var s = Scanner::of(line)
    val name = s.takeWhile((b) => b.isAsciiLetter())
    s.skipWhile((b) => b == b' ')
    if name.isEmpty() || !s.take(b'=') then
        return .Err(s.position())

    s.skipWhile((b) => b == b' ')
    val start = s.at
    s.skipWhile((b) => b.isDigit())
    val .Ok(value) = s.since(start).toInt() else {
        return .Err(s.positionAt(start))
    }
    return (name, value)
}

fn main() = {
    assert(setting("width = 640") == .Ok(("width", 640)))
    val .Err(place) = setting("width : 640") else return
    assert(place.line == 1 && place.column == 7)
}
```

## Iteration: `Items`, `Iterator` and the adapters

A container that you can iterate over as a slice implements `Items<T>`,
which `for x in container` uses. Values that come one at a time implement
`Iterator<T>`, whose adapters and consumers are in the prelude:

```wip,run
fn main() = {
    val text = "the quick brown fox"

    // Adapters answer another iterator, and keep the closure they are lent:
    // a view of what it captured.
    val long = text.split(" ").filter((w) => w.len() > 3).toVec()
    assert(long == ["quick", "brown"])

    var pairs = 0
    for (i, word) in text.split(" ").enumerate() do
        pairs += i + word.len()

    assert(pairs == 22)

    // Consumers walk it to the end, and are lent a closure that may write.
    assert(text.split(" ").count() == 4)
    assert(text.split(" ").any((w) => w == "fox"))
    assert(text.split(" ").all((w) => w.len() >= 3))
    assert(text.split(" ").find((w) => w.startsWith("b")) == "brown")

    // `peekable()` looks at the next element before it is taken.
    var letters = "ab".chars().peekable()
    assert(letters.peek() == .Some(&'a') && letters.next() == 'a')

    // A slice walks through `copies()`, which copies each element out,
    // through `forwards()` and `backwards()`, which lend each where it lies,
    // and through `indexed()`, which lends each with its position.
    val numbers = [1, 2, 3, 4]
    assert(numbers.copies().skip(1).take(2).toVec() == [2, 3])
    assert(numbers.countWhere((n) => n > 2) == 2)
    val names: Vec<String> = ["a", "b"]
    var seen = String()
    for (index, name) in names.indexed() do
        seen.push("\(index)\(name)")

    for name in names.backwards() do
        seen.push(name)

    assert(seen == "0a1bba")
}
```

A slice offers several ways to iterate:

- `copies()` produces copies, so its elements must be plain data. That is
  what `sum` and arithmetic on the elements need.
- `forwards()` and `backwards()` produce references (`&T`), so they work
  on any list, from the first element or from the last.
- `indexed()` produces references from the first element, each paired
  with its position from 0, as `(i64, &T)`.

`indexed()` is the same iteration as `forwards().enumerate()`. On a list,
the compiler warns about the second form (E0482) and offers a fix that
writes `indexed()`. An `enumerate()` after `backwards()` or `copies()`
counts what those produce, and draws no warning. For values that own
memory, the compiler rejects `copies()` and suggests `forwards()`. So
there are three kinds of iteration, by what they do: they borrow, they
copy, or they take ownership (`for x in move c` and `intoIterator()`).

The adapters are `map`, `filter`, `filterMap` (which keeps what a closure
makes of an element, when it makes something), `flatMap`, `flatten` (for
elements that are themselves iterators), `enumerate`, `take`,
`takeWhile`, `skip`, `chain`, `zip` and `peekable`. The consumers are
`count`, `toVec`, `find`, `findMap`, `position`, `nth`, `last`, `any`,
`all`, `fold`, `forEach`, `minBy` and `maxBy`. `nth` skips the elements
before the one it returns, and the iterator continues after it.

An adapter borrows its closure, and the closure may only read. The
adapter is a view (a value that borrows, usable only while what it
borrows stays unchanged) of what the closure captured, just as it is a
view of what it iterates over. So a chain can read a `str`, a reference
or `self` from its surroundings, and can be used as long as those stay
unchanged:

- consumed within its statement,
- stored in a `val` for the rest of its block, or
- iterated by a `for` for the duration of the loop.

It cannot leave the function that holds what it reads. A closure that
refers to nothing around it borrows nothing, so its chain can leave the
function as far as what it iterates over can. If you need a lazy
iteration that leaves its function while reading values around it, write
a generator, which borrows only what it is given
([page 4](04-expressions.md)):

```wip,run
import std::iter::{Forwards, Mapped}

fn double(x: &i64): i64 = x * 2

fn doubled(values: &[i64]): Mapped<Forwards<i64>, i64> from values = {
    return values.forwards().map(double)
}

fn main() = {
    val prefix = "b"
    val words = "alpha beta bold".split(" ")
    var picked = words.filter((w) => w.startsWith(prefix))
    assert(picked.next() == "beta" && picked.count() == 1)
    assert(doubled([1, 2]).sum() == 6)
}
```

The compiler rejects the following, because `step` changes while
`shifted` still reads it:

```wip,error=E0436
fn main() = {
    var step = 1
    val values = [1, 2]
    var shifted = values.forwards().map((x) => x + step)
    step = 2
    val first = shifted.next()
}
```

To build a collection from what an iterator produces, call the
collection's `collect`, as you build a `Map` from pairs
([`std::collections`](#stdcollections)):

```wip,run
import std::collections::{Map}

fn main() = {
    val numbers = "1 x 22 y".split(" ")
        .filterMap((w) => w.toInt().toOption())
        .toVec()
    assert(numbers == [1, 22])
    val letters = "ab cd".split(" ").flatMap((w) => w.chars()).toVec()
    assert(letters.len() == 4 && letters[2] == 'c')
    val words = "ab cd".split(" ").map((w) => w.chars()).flatten()
    assert(words.count() == 4)
    assert("12a3".chars().takeWhile((c) => c.isDigit()).count() == 2)
    assert("a b".split(" ").chain("c".split(" ")).last() == "c")
    assert("a b c".split(" ").position((w) => w == "c") == 2)
    var total = 0
    "1 2 3".split(" ").forEach((w) => { total += w.toInt().unwrap() })
    assert(total == 6)
    val years = [30, 40]
    val ages = Map::collect("ann bo".split(" ").zip(years.copies()))
    assert(ages.at("bo") == 40)
}
```

A slice also answers questions about itself directly: `indexOf` and
`lastIndexOf`, `contains`, `minIndex`, `maxIndex`, `countWhere` and
`isSorted`. It sorts in place with `sort`, `sortBy` (by a given order) and
`sortByKey` (by a key computed from each element).

These sorts are stable: equal elements keep their original order. So
sorting by one key and then by another orders by the second key and,
among equals, by the first. They allocate a buffer of half the elements.
`sortUnstable` and `sortUnstableBy` allocate nothing, but equal elements
may change places. A `Vec`'s `dedup()` keeps the first of each run of
equal neighbors, and `dedupBy(key)` does the same for neighbors whose keys
are equal:

```wip,run
struct Person {
    name: String
    age: i64
}

fn main() = {
    var people: Vec<Person> = [
        Person(name: "cy", age: 30),
        Person(name: "ann", age: 40),
        Person(name: "bo", age: 30),
    ]
    people.sortByKey((p) => p.name.toString())
    people.sortByKey((p) => p.age)
    assert(people[0].name == "bo" && people[1].name == "cy")
    var ages = people.forwards().map((p) => p.age).toVec()
    ages.dedup()
    assert(ages == [30, 40])
}
```

A sorted slice supports binary search. `binarySearch(value)` returns
`.Ok(i)` if the value is at index `i`, or `.Err(i)` with the index where
it would go. `binarySearchBy` takes a closure that says how an element
compares with the one sought:

```wip,run
fn main() = {
    val numbers = [1, 3, 5, 7]
    assert(numbers.binarySearch(5) == 2)
    assert(numbers.binarySearch(4) == .Err(2))
    val sought = 7
    assert(numbers.binarySearchBy((n: &i64) => n.compare(sought)) == 3)
}
```

A float's order is the machine's `<`, under which a NaN comes neither
before nor after any value: it compares `Same` with every value, though it
equals none. So for floats that contain a NaN, sorting, searching, `min`,
`max`, `minIndex` and `maxIndex` give no meaningful order. Sorting `3`,
NaN, `1` leaves it as `3`, NaN, `1`, and `isSorted` then reports it as
sorted; a search may find the value it seeks at the NaN. If a NaN can
occur, remove it first, or sort by an order that places it. `f64`'s own
`min` and `max` skip a NaN:

```wip,run
fn main() = {
    var numbers: Vec<f64> = [3.0, f64::NAN, 1.0]
    numbers.sort()
    assert(numbers.isSorted() && numbers[0] == 3.0)
    numbers.retain((x) => !x.isNaN())
    numbers.sort()
    assert(numbers == [1.0, 3.0])
    assert(f64::NAN.min(2.0) == 2.0)
}
```

`count()` is an iterator method and counts every element; a slice's
length is `len()`. An iterator has `sum` if its elements can be added,
`product` if they can be multiplied, and `min` and `max` (which return
the first of equals) if they are ordered, as a slice does
([page 8](08-interfaces.md)):

```wip,run
fn main() = {
    val text = "wide 字\nab"
    assert(text.chars().map((c) => c.width()).sum() == 9)
    assert(text.lines().map((line) => line.len()).max() == 8)
    assert("pear fig plum".split(" ").min() == "fig")
    val values = [3, 9, 4]
    assert(values.copies().product() == 108)
    assert(values.backwards().max() == .Some(&9))
}
```

The easiest way to write an iterator of your own is usually a generator:
a loop that yields each value as it reaches it, or a function that
returns `Iterator<T>` ([page 4](04-expressions.md#generators)).

## `std::collections`

`Map<K, V>` and `Set<K>` keep their contents in insertion order, and you
iterate over them as slices:

```wip,run
import std::collections::{Map, Set}

fn main() = {
    var counts = Map<str, i64>()
    counts.put("a", 1)
    counts.atOrPut("b", 0) += 2
    assert(counts.len() == 2)
    assert(counts.at("a") == 1)
    assert(counts.contains("b"))
    assert(counts.indexOf("a") == 0)
    assert(counts.get("a") == .Some(&1) && counts.get("z").isNone())
    assert(counts.keyAt(1) == "b")
    counts.at("a") += 10
    assert(counts.remove("a") == 11)
    assert(counts == [("b", 2)])

    var seen = Set<i64>()
    assert(seen.add(1))
    assert(!seen.add(1))
    assert(seen.contains(1))
    assert(seen.len() == 1 && seen[0] == 1)
    assert(seen.remove(1))
}
```

- `get` returns the value by reference, or nothing. It borrows the map
  but not the key.
- `at` borrows the value for reading or writing, and panics if the key is
  absent.
- `remove` preserves the order, at the cost of moving the entries after
  it. `swapRemove` moves the last entry into the gap and moves nothing
  else.
- `values()` borrows a map's values to iterate over or modify.
- `atOrPutWith(key, make)` is `atOrPut`, but calls `make` to create the
  value only if the key is absent.

Two maps are equal if they have the same keys with equal values, and two
sets if they have the same keys, regardless of insertion order.

`SortedMap<K, V>` and `SortedSet<K>` have the same methods as `Map` and
`Set`, under the same names, for keys that are `Ord` rather than `Hash`.
They keep their contents in key order, whatever the insertion order:
iteration starts at the smallest key, and two of them are equal if they
are equal entry by entry. They also have methods that only an ordering
makes possible:

- `first()` and `last()` return the entries with the smallest and the
  largest key.
- `positionOf(key)` returns the position of the first key not less than
  `key`, or `len()` if every key is less.
- `within(from, to)` returns the positions of the keys from `from` up to
  `to`, which you can iterate over and read with `keyAt` and `values()`.

Their entries are stored in a single vector and found by binary search,
so a lookup is fast, and inserting a new key moves the entries after it.
A list collected into one is sorted once:

```wip,run
import std::collections::{SortedMap, SortedSet}

fn main() = {
    var ages: SortedMap<str, i64> = [("cy", 3), ("ada", 1), ("bob", 2)]
    ages.put("dee", 4)
    assert(ages.keyAt(0) == "ada" && ages.at("bob") == 2)
    assert(ages.first() is .Some(least) && least.key == "ada")
    assert(ages.last() is .Some(most) && most.value == 4)
    assert(ages.positionOf("b") == 1)
    val between: Vec<str> = [
        for at in ages.within("b", "d") do
            yield ages.keyAt(at)
    ]
    assert(between == ["bob", "cy"])

    var seen: SortedSet<i64> = [3, 1, 2]
    assert(!seen.add(2) && seen.items() == [1, 2, 3])
}
```

Every collection that can be built from an iterator has a static function
named `collect`, which takes any iterator of its elements:

- `Vec`, `Set`, `SortedSet` and `Deque`, from their elements;
- `String`, from `char`s;
- `Map`, `SortedMap` and `PriorityQueue`, from pairs.

These functions implement the prelude's `Collect<T>` interface, which your
own types can implement to be collected too. Where the type is expected,
you can write the call as `.collect(items)`, and a list literal written
there becomes that collection, built through `collect`. A `Set` keeps the
first of equal elements and a `Map` the later value for a key, as `add`
and `put` do. `iter.toVec()` is `Vec::collect(iter)`, written at the end
of a chain.

```wip,run
import std::collections::{Deque, Map, Set}

struct Total {
    sum: i64
}

extend Total: Collect<i64> {
    static fn collect<I: Iterator<i64>>(items: I): Total = {
        var total = Total(sum: 0)
        for x in move items do
            total.sum += x

        return total
    }
}

fn main() = {
    val words = ["b", "a", "b"]
    val seen: Set<str> = .collect(words.copies())
    assert(seen.len() == 2 && seen[0] == "b")
    val lengths = Map::collect(words.copies().map((w) => (w, w.len())))
    assert(lengths.len() == 2)
    val queue: Deque<i64> = [1, 2, 3]
    assert(queue[2] == 3)
    val text: String = .collect("abc".chars().filter((c) => c != 'b'))
    assert(text == "ac")
    val total: Total = [1, 2, 3]
    assert(total.sum == 6)
}
```

`Deque<T>`, a double-ended queue, supports pushing and popping at either
end at the same small cost, whereas a `Vec` is fast only at its back. Use
it as a queue, a stack, or a list you add to at the front. You read and
write it by position, iterate over it from front to back, and borrow its
ends with `first()` and `last()`, as with a slice:

```wip,run
import std::collections::{Deque}

fn main() = {
    var waiting: Deque<i64> = Deque()
    waiting.pushBack(2)
    waiting.pushBack(3)
    waiting.pushFront(1)
    assert(waiting.len() == 3 && waiting[0] == 1)
    assert(waiting.popFront() == 1)
    assert(waiting.popBack() == 3)
    assert(waiting == Deque::of([2]) && waiting.first() == .Some(&2))
}
```

`Arena<T>` holds values that link to each other, such as a tree's parent
links, a doubly linked list or a graph, where no single owner could hold
the links. `add` returns a `Handle<T>`, which is a slot and a generation.
A handle is plain data: you can store it in a field, a `Vec` or a map,
and it is not accepted where a handle of another type is expected.
`arena[handle]` borrows the value for reading or writing, and panics if
the value was removed, even after another value has taken its slot. `get`
and `contains` let you check instead:

```wip,run
import std::collections::{Arena, Handle}

struct Node {
    value: i64
    parent: Option<Handle<Node>>
}

fn depth(tree: &Arena<Node>, node: Handle<Node>): i64 = {
    var count = 0
    var at = tree[node].parent
    while at is .Some(up) {
        count += 1
        at = tree[up].parent
    }
    return count
}

fn main() = {
    var tree: Arena<Node> = Arena()
    val root = tree.add(Node(value: 1, parent: .None))
    val leaf = tree.add(Node(value: 2, parent: root))
    tree[leaf].value += 10
    assert(depth(tree, leaf) == 1)
    assert(tree.remove(leaf).isSome())
    assert(tree.get(leaf).isNone() && !tree.contains(leaf))
    val other = tree.add(Node(value: 3, parent: .None))
    assert(
        other != leaf && !tree.contains(leaf),
        "the slot is reused, the handle is not",
    )
}
```

The values are stored packed together, as a map's are:

- `for entry in arena` visits each `ArenaEntry`'s `handle` and `value`,
  and `values()` borrows the values to iterate over and modify.
- `remove` moves the last value into the gap, so it takes the same time
  however many values there are. Iteration follows insertion order only
  until the first `remove`.
- `pair(a, b, body)` passes two values to `body` for writing at once.
- `retain(keep)` keeps the values for which a closure returns true, and
  removes the rest; the closure may modify the values as it goes. This is
  a garbage collector's sweep.
- `clear()` makes every handle stale, so that it no longer names a value.
- `clone()` copies the values under the same handles.

A handle is not tied to its arena: a handle from another arena of the
same type may name a value there.

A handle encodes as its slot and generation. An arena whose values can be
encoded encodes as its slots, its free slots and its values, each next to
its handle. Decoded, it is the same arena. So a struct that holds handles
can derive `Encode` and `Decode`, and after decoding, its handles name the
same values in the arena decoded with it. Decoding rejects an arena that
is inconsistent, such as one with a slot that names another slot's value,
or a free list that does not end:

```wip,run
import std::collections::{Arena, Handle}
import std::json

@derive(Encode, Decode)
struct Shelf {
    books: Arena<String>
    favourite: Handle<String>
}

fn main() = {
    var books: Arena<String> = Arena()
    val first = books.add("Dune")
    val favourite = books.add("Emma")
    books.remove(first)
    val shelf = Shelf(books:, favourite:)
    val written = json::encode(shelf)
    val back = json::decode<Shelf>(&written).unwrap()
    assert(back.books[back.favourite] == "Emma" && back.books.len() == 1)
}
```

Sometimes the owner of an arena needs one of its values and itself at the
same time, to change a value with the rest of the state at hand: for
example, one part of a program's state that queries the others. A `&var`
to the value and another to its owner would be two writers of one place
(a variable, field or element), so the value leaves the arena for the
duration of the call. `lease(handle)` takes it out as a `Leased`. You can
pass its `value` as a mutable reference alongside one to the owner. `giveBack(leased)` puts it back under
the same handle, so every handle stored for it still names it:

```wip,run
import std::collections::{Arena, Handle}

struct Counter {
    count: i64
}

struct App {
    counters: Arena<Counter> = Arena()
    changes: i64 = 0
}

extend App {
    /// `body` changes the counter `handle` names, with the app at hand.
    var fn update(
        handle: Handle<Counter>,
        body: &var (counter: &var Counter, app: &var App) => void,
    ) = {
        var leased = self.counters.lease(handle)
        body(leased.value, self)
        self.counters.giveBack(leased)
    }
}

fn main() = {
    var app = App()
    val first = app.counters.add(Counter(count: 0))
    app.update(first, (counter, app) => {
        counter.count += 1
        app.changes += 1
    })
    assert(app.counters[first].count == 1 && app.changes == 1)
}
```

While a value is leased, it is not in the arena:

- `get` and `contains` respond as if the value had been removed.
- Iteration and `len` leave it out.
- `arena[handle]`, `remove` and a second `lease` panic, with a message
  saying the value is on lease. This catches a call that asks for the
  value it is changing, at the point where it asks.

Dropping a `Leased` without giving it back also panics. Use `pair` for two
values of the arena at once, and a lease for one value together with the
arena's owner.

`Arena<T>` is `Arena<T, K = T>`, and its handles are `Handle<K>`. If the
code that stores handles cannot name the values' type, the second type
parameter can be a type that code can name. For example, a game's rules
know a ball by its handle but live in a module below the one that declares
what a ball is. `Arena<Ball, Balls>` gives `Handle<Balls>`, with `Balls`
declared alongside the rules.

`PriorityQueue<T, P>` returns the value with the smallest priority first,
for any priority type `P` that is `Ord`, floats included. Path finding, a
queue of timers and a simulation's next event all need one.

- `push(value, priority)` adds a value.
- `pop()` removes the first value and returns it with its priority, as an
  `Option<(T, P)>`.
- `first()` and `firstPriority()` borrow them without removing.

Values of equal priority come out in the order they were pushed, so a
queue produces the same order on every run. It is a binary heap, so each
push and pop takes time logarithmic in its size. You cannot iterate over
it: pop the values to get them in order.

```wip,run
import std::collections::{PriorityQueue}

fn main() = {
    var due: PriorityQueue<str, f64> = PriorityQueue()
    due.push("bell", 2.5)
    due.push("door", 0.5)
    due.push("light", 2.5)
    assert(due.first() == .Some(&"door") && due.firstPriority() == .Some(&0.5))
    assert(due.pop() == .Some(("door", 0.5)))
    assert(due.pop() == .Some(("bell", 2.5))) // pushed before "light"
    assert(due.pop() == .Some(("light", 2.5)) && due.isEmpty())
}
```

## Shared ownership: `std::shared`

`Shared<T>` is a reference-counted value on the heap that several owners
hold and read.

- `share()` creates another owner, and is the only place the count goes
  up.
- `value()` borrows the value for reading.
- The last owner to let go drops the value.
- `edit()` gives write access if `T` can be cloned. It writes in place if
  no other owner holds the value; otherwise it copies the value first, and
  the editing owner holds the copy alone.

A `Weak<T>` refers to the value without keeping it alive, as a child
refers to its parent: `upgrade()` returns an owner while one remains. The
counts are atomic, so owners may be on different threads.

```wip,run
import std::shared::{Shared, Weak}

fn main() = {
    val first = Shared::of(Vec::of([1, 2, 3]))
    var second = first.share()
    assert(first.owners() == 2 && second.value().len() == 3)
    second.edit().push(4) // a copy: `first` is shared
    assert(first.value().len() == 3 && second.value().len() == 4)

    val link: Weak<Vec<i64>> = first.downgrade()
    assert(link.upgrade().isSome())
    destroy(first)
    assert(link.upgrade().isNone())
}
```

## Vectors, matrices and rotations: `std::math`

`std::math` provides the geometry that every game and graphics program
otherwise writes for itself.

- `Vec2`, `Vec3` and `Vec4` are vectors of `f32`, with components `x`,
  `y`, `z` and `w`. You can add, subtract and negate them, scale them by
  an `f32` on either side, and multiply them component by component.
  `dot`, `cross`, `length`, `normalized`, `lerp`, `reflect` and the rest
  are methods.
- `Quat` is a rotation, and `Mat3` and `Mat4` are matrices.
- `Aabb`, `Ray`, `Plane` and `Sphere` are the shapes they are tested
  against. `hit` returns how far along a ray a shape is first met.

The conventions are those of OpenGL, glam and GLM: right-handed, `y` up,
angles in radians, matrices stored one column at a time as a shader
expects, and vectors multiplied on the right, so that `a * b` applies `b`
first.

Each projection names the depth range it produces, since a wrong one
draws nothing and reports no error. `perspective` and `orthographic`
produce OpenGL's `-1` to `1`, and `perspectiveZeroToOne` and
`orthographicZeroToOne` produce the `0` to `1` of Vulkan, Metal and
Direct3D. Equality is exact; `approxEquals(other, tolerance)` is the
comparison a test should use. A zero vector's `normalized()` is NaN, as
IEEE division produces, and `normalizedOr(fallback)` returns the fallback
instead.

Each type is laid out as C lays out its fields, so you can pass a value to
a C library as it is. `Vec2` and `Vec3` have the alignment of `f32`, so a
`Vec3` is twelve bytes, like a vertex position. `Vec4`, `Quat` and `Mat4`
are aligned to 16 bytes, like a GPU's `vec4` and `mat4` and a SIMD
register.

`Noise` is Ken Perlin's improved noise: values that change smoothly from
point to point, used to make terrain and clouds.

- `Noise::perlin()` uses Perlin's own permutation, and
  `Noise::seeded(seed)` produces the same world for the same seed.
- `at2(x, y)` and `at3(x, y, z)` return values from -1 to 1.
- `fractal2` and `fractal3` return the sum of several octaves, each finer
  and fainter than the last.

The helpers a game needs are methods of `f64` and `f32` in the prelude:
`lerp(to, t)`, `smoothstep(edge0, edge1)` and `fract()` as in GLSL, and
`sign()`, `toRadians()` and `toDegrees()`. `PI_F32` and `TAU_F32` are `PI`
and `TAU` for code that uses `f32`:

```wip,run
import std::math::{Noise, PI_F32}

fn main() = {
    val world = Noise::seeded(2026)
    val ground = world.fractal2(12.5, 3.25, 5)
    assert(ground >= -1.0 && ground <= 1.0)
    assert(Noise::perlin().at3(3.14, 42.0, 7.0) == 0.13691995878400012)

    val fade: f32 = 0.25
    assert(fade.smoothstep(0.0, 1.0) == 0.15625)
    assert((90.0 as f32).toRadians() == PI_F32 / 2.0)
    assert(2.75.fract() == 0.75 && (2.0 as f32).lerp(10.0, 0.25) == 4.0)
}
```

`Vec2d`, `Vec3d`, `Vec4d` and `Mat4d` are the same types in `f64`, for a
world larger than an `f32` can represent exactly: an `f32` is exact to a
millimeter only up to about eight kilometers from the origin. A renderer
converts positions `relativeTo` the camera into `f32`, where they are
exact again:

```wip,run
import std::math::{Aabb, Mat4, Mat4d, Quat, Ray, Vec3, Vec3d, Vec4}

fn main() = {
    val eye = Vec3::of(0.0, 2.0, 6.0)
    val view = Mat4::lookAt(eye, target: Vec3::zero(), up: Vec3::unitY())
    val aspect: f32 = 16.0 / 9.0
    val projection = Mat4::perspectiveZeroToOne(1.0, aspect, 0.1, 100.0)
    val spin = Quat::axisAngle(Vec3::unitY(), 0.5)
    val moved = Mat4::translation(Vec3::unitX())
    val model = moved * Mat4::rotation(spin)

    // The origin, seen by the camera: straight ahead, down `-z`.
    val ahead = Vec3::of(0.0, 0.0, -eye.length())
    assert(view.transformPoint(Vec3::zero()).approxEquals(ahead, 0.0001))
    val clip = projection * view * model * Vec4::unitW()
    val depth = clip.z / clip.w
    assert(depth > 0.0 && depth < 1.0, "between the near and far planes")

    var position = Vec3::zero()
    val velocity = Vec3::of(2.0, 0.0, -1.0)
    position += velocity * 0.5
    assert(position == Vec3::of(1.0, 0.0, -0.5))
    val turned = spin * Vec3::unitX()
    assert((turned.length() - 1.0).abs() < 0.0001, "it keeps lengths")

    val crate = Aabb::of(Vec3::splat(-1.0), Vec3::splat(1.0))
    val ray = Ray::of(Vec3::of(0.0, 0.0, 5.0), -Vec3::unitZ())
    assert(crate.hit(ray) == 4.0)

    val ship = Vec3d::of(4.2e9, 0.0, 0.0)
    val camera = Vec3d::of(4.2e9 - 3.5, 0.0, 0.0)
    assert(ship.relativeTo(camera) == Vec3::of(3.5, 0.0, 0.0))
    val placed = Mat4d::translation(ship).relativeTo(camera)
    assert(placed.transformPoint(Vec3::zero()) == Vec3::of(3.5, 0.0, 0.0))
}
```

## Every module

This table lists every module of `std` and the page that describes it:

| Module | What is in it | Page |
|---|---|---|
| `std::args` | `Arguments`, `Argument` and `ArgumentError`: the program's arguments, parsed as options | [10.2](10-library-system.md) |
| `std::io` | `print`, `println`, `printInt`, `eprintln`, `flush`, `stdin`, `Reader`, `env`, `environment`, `setEnv`, `unsetEnv`, `isTerminal`, `IoError`; `Read` and `Write`, the interfaces for reading and writing bytes, `copy`, and `stdout`, `stderr` and their `Printer`; and `EventQueue` with its `Interest`, `Event` and `Waker` | [10.2](10-library-system.md), [10.3](10-library-formats.md) |
| `std::fs` | reading, writing and replacing whole files; reading a directory, and walking the tree under one; what the filesystem reports about a path, including its owner; setting a path's mode and owner; temporary directories | [10.2](10-library-system.md) |
| `std::process` | `Command`, `Child` and `Exit`: starting other programs and waiting for them; the program's own `currentDir`, `setCurrentDir`, `executable`, `besideProgram` and `id`; `Signals` and `Signal`: catching Ctrl-C and similar signals; `fork`, `newGroup` and `sendToGroup`; `userId`, `groupId`, `becomeUser` and `changeRoot`; `limit` and `setLimit` | [10.2](10-library-system.md) |
| `std::users` | `User` and `Group`: the system's users and groups, found by name or by number, on Unix | [10.2](10-library-system.md) |
| `std::path` | joining paths and taking them apart: name, parent, extension and stem; cleaning a path, making it relative, replacing its extension; matching it against a glob | [10.2](10-library-system.md) |
| `std::mem` | `replace`, which takes a place's value out and leaves another in, and `swap`, which exchanges two places' values; `using` and `onHeap`, which choose where a call's allocations come from: an `Arena`, a `Custom` allocator implementing your own `Allocator`, or the heap | [6](06-ownership.md#where-memory-comes-from-memusing) |
| `std::digest` | `sha256(bytes)`, `sha512(bytes)` and `sha1(bytes)`, digests of bytes in memory, and `Sha256`, `Sha512` and `Sha1`, which you feed in pieces and then finish; `hmacSha256`, `hmacSha512` and `hmacSha1`, keyed digests; `crc32(bytes)` and `adler32(bytes)`, the checksums that gzip, zip, PNG and zlib append to their data, and `Crc32` and `Adler32`, which you feed in pieces and can read after any piece | [10.3](10-library-formats.md) |
| `std::c` | passing a value to C as a callback's `void *`, and getting it back in the callback; `Pinned`, a value C holds until it releases it; a slice's address for C to read; C's `sizeof` and `_Alignof` | [11](11-c.md) |
| `std::embed` | a file's bytes or text, read when the program is compiled, as a constant | [10.2](10-library-system.md) |
| `std::editor` | asking the editor, through the language server, to show a location in the program | [10.2](10-library-system.md) |
| `std::rerun` | rebuilding a program that `wip run` started and running it again, handing it the data it kept | [10.2](10-library-system.md) |
| `std::watch` | `Watcher`: which files and directories changed, as the system reports | [10.2](10-library-system.md) |
| `std::sync` | `Atomic<T>` and `Mutex<T>`: values several threads may change at once, with waits that time out and a lock that is only tried; `Lazy<T>`, a value created once, by the first thread that asks for it; `ring`, its `Filler` and `Drainer`: passing values between two threads without waiting | [10.1](10-library-threads.md) |
| `std::future` | `Future`, work run on a thread of its own and waited for; `both`, `each` and `map`, work that borrows, across threads; `Pool`, threads started once for that work; `channel`, its `Sender` and `Receiver` | [10.1](10-library-threads.md) |
| `std::shared` | `Shared<T>` and `Weak<T>`: a value that several owners hold and read | above |
| `std::random` | `Random`: random numbers, seeded or from the system, not for cryptography | [10.2](10-library-system.md) |
| `std::markup` | `Html` and `Xml`: templates built by an interpolated literal, each value escaped as its position in the page requires, and a hole rejected where no escaping is safe; `push`, `joined` and `trusted` | [10.3](10-library-formats.md) |
| `std::secret` | `bytes` and `fill`, from the system's cryptographic random number generator; `equal`, which compares two secrets in a time that does not reveal where they differ | [10.3](10-library-formats.md) |
| `std::net` | `Listener`, `Stream` and `Address`: TCP and Unix-domain connections | [10.3](10-library-formats.md) |
| `std::tls` | `TlsStream` and `TlsError`: a TLS connection, with the server's certificate verified by the system | [10.3](10-library-formats.md) |
| `std::http` | `get`, `Client`, `Request`, `Response` and `Incoming`: HTTP/1.1 requests, with a body read whole or as it arrives, decompressed if it was sent gzipped, and sent from bytes, a file or any `io::Read` | [10.3](10-library-formats.md) |
| `std::compress` | `gzip` and `gunzip`, `zlib` and `unzlib`, `deflate` and `inflate`, and `Inflater` and `Deflater` for bytes in pieces: deflate, through the system's zlib, on Unix only | [10.3](10-library-formats.md) |
| `std::math` | `PI`, `TAU` and `E`, and the vectors, matrices, rotations and shapes above; the math functions are methods of `f64` and `f32`, as in `x.sin()`, written in Wip so that a `@comptime` constant computes the same bits as the program | above |
| `std::text` | `Scanner` and `Position`, above; `ParseError`, and the `Split`, `Lines`, `Chars`, `Graphemes`, `WordSegments` and `LineBreaks` types that the prelude's methods return, and `WordSegment` and `LineBreak` | above |
| `std::iter` | `Walk`, `Forwards`, `Backwards`, `Taking` (what a `Vec` gives up to `for x in move v`), and the adapter types `Mapped`, `Filtered`, `FilterMapped`, `FlatMapped`, `Chained`, `Enumerated`, `Taken`, `TakenWhile`, `Skipped`, `Zipped`, `Peekable` | above |
| `std::collections` | `Map`, `Set`, `MapEntry`, `SortedMap`, `SortedSet`, `Deque`, `PriorityQueue`, and `Arena` with its `Handle`, `ArenaEntry` and `ArenaValues` | above |
| `std::log` | `Log`, `Level` and `Record`: what a program reports as it runs, kept from a minimum level, and sent to standard error, the system's log or a closure of the program's | [10.2](10-library-system.md) |
| `std::time` | `Duration`, a length of time; `Instant`, a moment on a clock that only goes forward; `sleep`; `FixedStep`, a game's updates at a steady rate; `Timers`, values stored until they are due; `now`, the current date and time; `Utc`, a moment as a calendar shows it, and `Local`, as it shows it where the program runs | [10.2](10-library-system.md) |
| `std::bytes` | numbers read and written at an offset in bytes, `u32le` and `putU32le`; `Reader` and `Writer`, which do the same in sequence; and a binary format for `Encode` and `Decode` | [10.3](10-library-formats.md) |
| `std::json` | `Json`, `parse`, `encode` and `decode`, and `JsonError`: JSON read into a tree or into a type that derives `Decode`, and written from one | [10.3](10-library-formats.md) |
| `std::regex` | `Regex`, `Found`, `escape` and `RegexError`: regular expressions, compiled once and then matched, searched and replaced | [10.3](10-library-formats.md) |
| `std::base64` | `encode` and `decode`, in the standard alphabet or the URL-safe one, padded or not, and `Base64Error` | [10.3](10-library-formats.md) |
| `std::hex` | `encode` and `decode`, two digits per byte, and `HexError` | [10.3](10-library-formats.md) |
| `std::url` | `Url`, a URL's text and its parts, read with `parse` or built by a literal that encodes each hole as its part requires; `encode` and `decode`, percent-encoding for any part of a URL, and `UrlError` | [10.3](10-library-formats.md) |
| `std::libc` | the C library as `std` calls it: `printf`, `fwrite`, `stdout`, `read`, `open` and its flags, `getentropy`, `errno()`; these are C's functions, and promise nothing C does not | [11](11-c.md) |

```wip,run
import std::digest
import std::io
import std::math
import std::mem

fn main() = {
    io::println("a line on standard output")
    assert(math::TAU > 6.28)
    assert((2.0).sqrt() > 1.41)
    var state = String::of("reading")
    assert(mem::replace(state, "idle") == "reading" && state == "idle")
    val text = "abc"
    assert(digest::sha256(text)[0] == 0xBA)
    assert(digest::crc32(text) == 0x352441C2)
    assert(digest::adler32(text) == 0x024D0127)
}
```
