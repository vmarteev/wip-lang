# 10.3. Connections and formats

This page is part of [the standard library](10-library.md). It covers
network connections, HTTP and TLS on top of them, and the formats data is
written in: compressed data, JSON, binary data, base64, hex, URLs, HTML
and XML. It also covers regular expressions, secrets and digests.

## Connections: `std::net`

The `std::net` module has three types:

- A `Listener` listens on a port or a Unix-domain socket and accepts
  connections.
- A `Stream` is one connection, either accepted by a listener or opened
  by your program.
- An `Address` is the address of an endpoint. It prints as
  `127.0.0.1:8080` or `[::1]:8080`.

Each listener and stream owns its descriptor and closes it when it goes
out of scope. Operations that fail return an `io::IoError`, as file
operations do.

```wip,run
import std::future
import std::net::{Address, Listener, Stream}

fn main() = {
    // Port 0: the system chooses one, and `localAddress` says which.
    val listener = Listener::tcp("127.0.0.1", 0).unwrap()
    val .Ok(.V4(port: port, ..)) = listener.localAddress() else return
    val (_, answer) = future::both(
        () => {
            var (stream, from) = listener.accept().unwrap()
            var request: [u8; 64] = [0; 64]
            val count = stream.read(request).unwrap()
            stream.writeText("got \(count) bytes from \(from.host())").unwrap()
        },
        () => {
            var stream = Stream::tcp("127.0.0.1", port).unwrap()
            stream.writeText("hello").unwrap()
            var reply: [u8; 64] = [0; 64]
            val count = stream.read(reply).unwrap()
            return String::of(str::fromBytes(reply[0..count]))
        },
    )
    assert(answer == "got 5 bytes from 127.0.0.1")
}
```

`Listener::tcp(.None, port)` listens on the loopback address. To listen on
every address, pass `"0.0.0.0"` or `"::"`. `accept` takes `&self`, so
several threads can accept connections from one listener.

`Stream::tcp` waits for a host to respond for as long as the system does.
`Stream::tcpWithin(host, port, duration)` waits at most `duration` for
each of the host's addresses, and returns `.TimedOut` if none responds.

A `Stream` implements `io::Read` and `io::Write`:

- `read` returns `0` once the other end has closed the connection.
- `writeAll` and `writeText` write everything they are given. Like a
  file's, they take the stream as `var`.
- `write` may write fewer bytes than it is given, and takes `&self`.
- A write to a connection that the other end has closed returns
  `.BrokenPipe`. No signal ends the program.

A program that waits on one connection can use these methods:

- `setBlocking(false)` makes `accept`, `read` and `write` return
  `.WouldBlock` instead of waiting.
- `waitReadable(duration)` waits at most `duration` for data to read, and
  `waitWritable(duration)` waits at most `duration` for room to write.
  Each returns `.TimedOut` if nothing arrives in time.

A program that waits on many connections uses `descriptor()`, which
returns the number an event queue watches.

An `io::EventQueue` serves many connections on one thread. You add each
descriptor your program waits on (a listener, its connections, or a file
watcher's descriptor) with two things:

- what to wait for: `.Read`, `.Write` or `.Both`;
- a `token`, a `u64` your program chooses, such as the index of a slot.

`wait(timeout, &var events)` sleeps until a descriptor is ready or the
timeout passes. A timeout of `.None` waits as long as it takes, and a
zero duration only checks without waiting. `wait` fills `events` with
one entry for each ready descriptor, holding:

- its `token`;
- whether it is `readable` and whether it is `writable`;
- whether it is `closed`, meaning the other end is gone or the descriptor
  failed.

The queue reports a descriptor on every wait for as long as it is ready,
until your program reads or writes it to `.WouldBlock`. So if you read
once per wait, no data is left unread. `change` changes what the queue
waits for on a descriptor, and `remove` stops watching it.

The queue uses kqueue on macOS and iOS, epoll on Linux, and `WSAPoll` on
Windows. On Windows it can wait only on sockets: a listener's and its
connections'.

```wip,run
import std::io
import std::net::{Listener, Stream}
import std::time::{Duration}

fn main() = {
    val listener = Listener::tcp("127.0.0.1", 0).unwrap()
    val .Ok(.V4(port: port, ..)) = listener.localAddress() else return
    var queue = io::EventQueue::new().unwrap()
    assert(queue.add(listener.descriptor(), .Read, 0).isOk())
    var events: Vec<io::Event> = Vec()

    var client = Stream::tcp("127.0.0.1", port).unwrap()
    assert(queue.wait(Duration::seconds(5), events).isOk())
    assert(events[0].token == 0 && events[0].readable) // a connection came
    val (served, _) = listener.accept().unwrap()
    assert(queue.add(served.descriptor(), .Read, 1).isOk())

    client.writeText("hi").unwrap()
    assert(queue.wait(Duration::seconds(5), events).isOk())
    assert(events.len() == 1 && events[0].token == 1 && events[0].readable)
    assert(queue.wait(Duration::millis(0), events).isOk())
    assert(events.len() == 1) // told again, while it is unread
}
```

A thread that has done work for an event loop wakes the loop with an
`io::Waker`. `queue.waker(token)` creates one. You can move it to another
thread, and clone it for each thread that needs one. `wake()` makes the
queue's next wait, or the wait in progress, return an event with the
waker's token.

The waker carries no data. The result itself travels over a channel, or
anything else threads share; the waker only tells the loop to look. So
one waker can serve every channel a loop drains.

No wake is lost. Several wakes before the queue waits again produce one
event, and a wake after that event has been returned produces another. A
waker whose queue has been dropped does nothing.

The waker uses a kqueue user filter on macOS and iOS, an `eventfd` on
Linux, and a socket pair over the loopback on Windows.

```wip,run
import std::future
import std::future::{Future}
import std::io

fn main() = {
    var queue = io::EventQueue::new().unwrap()
    val waker = queue.waker(1).unwrap()
    val (answers, inbox) = future::channel<i64>()
    val worker = Future::run { own () =>
        answers.send(6 * 7)
        waker.wake()
    }
    var events: Vec<io::Event> = Vec()
    assert(queue.wait(.None, events).isOk()) // until the wake
    assert(events[0].token == 1)
    assert(inbox.tryReceive() is .Value(found) && found == 42)
    worker.get()
}
```

## HTTP: `std::http`

`http::get(url)` fetches a URL and returns its `Response`. A response has:

- `status`, `headers` and `body`;
- `text()` and `json<T>()`, which read the body;
- `header(name)`, which finds a header by name, ignoring case.

An HTTP status is a response, not an error: a `404` is a `Response`. An
`HttpError` means no response arrived. The causes are:

- a URL the client cannot send to;
- the connection;
- TLS;
- a timeout;
- too many redirects;
- a response that is not HTTP.

Every request is sent to a `Url` (from `std::url`, described below),
passed by reference. A string literal becomes a `Url` wherever one is
expected, as in `http::get("https://example.com/")`, and each
interpolated value is encoded according to its position in the URL. Text
from outside the program must be parsed first, with `Url::parse(text)?`.

Some URLs are valid but cannot be sent over HTTP. The client rejects
these when it sends the request:

- a scheme other than `http` and `https`;
- credentials in the URL;
- a port that is not a number.

A `Client` sends any `Request`. You create one with `Request::get(url)`,
`post`, `put`, `patch`, `delete` or `head`. On a request you can call
`.header(name, value)`, and give it a body with `.body(bytes)`,
`.text(text)`, `.json(value)` or `.file(path)`.

A client:

- keeps a connection to each host open between requests;
- follows redirects, up to its `redirects` limit, which is ten unless you
  set it;
- stops waiting after its `timeout`, if you set one;
- asks for gzip and decompresses a body sent that way. On Windows, which
  has no zlib, it asks for the body uncompressed.

For `https`, the client uses the system's TLS, which rejects a server
whose certificate it does not trust. `Client::overUnix(path)` creates a
client that sends every request over one Unix-domain socket.

To stream a large body, use `open` or `upload`:

- `client.open(request)` returns as soon as the status and headers have
  arrived. The body is an `io::Read` that arrives as you read it, so a
  body larger than memory is never held whole.
- `client.upload(request, source)` sends a body read from any `io::Read`,
  reading it as it sends.

```wip,run
import std::future
import std::http::{Client, Request}
import std::net::{Listener}
import std::url::{Url}

fn main() = {
    val listener = Listener::tcp("127.0.0.1", 0).unwrap()
    val .Ok(.V4(port: port, ..)) = listener.localAddress() else return
    val (_, response) = future::both(
        () => {
            var (stream, _) = listener.accept().unwrap()
            var room = [0 as u8; 4096]
            stream.read(room).unwrap()
            val reply =
                "HTTP/1.1 201 Created\r\nContent-Length: 7\r\n\r\n[1,2,3]"
            stream.writeText(reply).unwrap()
        },
        () => {
            var client = Client()
            val item = [1, 2, 3]
            val url: Url = "http://127.0.0.1:\(port)/items"
            return client.send(Request::post(url).json(item)).unwrap()
        },
    )
    assert(response.status == 201 && response.isSuccess())
    val numbers: Vec<i64> = response.json().unwrap()
    assert(numbers == [1, 2, 3])
}
```

`std::tls` provides the secure connection that `https` uses, and you can
use it for any protocol. `TlsStream::connect(host, port)` returns a
stream that implements `io::Read` and `io::Write`. It checks the server's
certificate against the system's root certificates and the host's name.
If the connection fails, a `TlsError` states which step failed: the
connection, the certificate, or the handshake. TLS is provided by OpenSSL
on Linux, Network.framework on macOS and iOS, and SChannel on Windows.

```wip
import std::io
import std::tls::{TlsStream}

fn firstLine(host: str): String = {
    val .Ok(stream) = TlsStream::connect(host, 443) else return String()
    var secure = stream
    val request = "HEAD / HTTP/1.1\r\nHost: \(host)\r\nConnection: close\r\n\r\n"
    if secure.writeAll(request).isErr() then
        return String()

    var room = [0 as u8; 64]
    val got = secure.read(room).unwrapOr(0)
    return str::fromBytes(room[0..got])
}

fn main() = io::println(firstLine("example.com"))
```

## Compression: `std::compress`

The `std::compress` module compresses and decompresses data in three
formats:

- `compress::gzip(bytes)` compresses data in the format of a `.gz` file,
  and `gunzip(bytes)` decompresses it. If a file holds several gzip
  members, as files joined end to end do, `gunzip` decompresses each in
  turn.
- `zlib` and `unzlib` use zlib's wrapper, which PNG files and HTTP's
  `deflate` encoding use.
- `deflate` and `inflate` use no wrapper.

Data that cannot be decompressed returns a `CompressError`, because it is
either cut short or not in the expected format.

To work on a stream, use an `Inflater` or a `Deflater`. Each takes bytes
in pieces and appends its output to a `Vec<u8>`, so the program never
holds more than one piece at a time.

The module uses the system's zlib. Windows has none, so on Windows the
module declares nothing, and the compiler rejects its names there as it
rejects other names that exist only on Unix systems.

```wip,run,unix
import std::compress

fn main() = {
    val text = "the same words, the same words, the same words"
    val packed = compress::gzip(text)
    assert(packed[0] == 31 && packed[1] == 139)
    assert(str::fromBytes(compress::gunzip(packed).unwrap()) == text)
    assert(compress::gunzip(packed[0..10]).isErr())
}
```

## JSON: `std::json`

`json::parse(text)` reads a whole document into a `Json` value. When you
interpolate a `Json` value into a string, it produces compact JSON text.

```wip,run
import std::json
import std::json::{Json}

fn main() = {
    val .Ok(doc) = json::parse(
        "{\"name\": \"wip\", \"tags\": [1, 2.5, null]}",
    ) else {
        return
    }
    assert("\(doc)" == "{\"name\":\"wip\",\"tags\":[1,2.5,null]}")
    val .Object(fields) = doc else return
    assert(fields[0].0 == "name" && fields[0].1 == .Text("wip"))
    assert(fields[1].0 == "tags" && "\(fields[1].1)" == "[1,2.5,null]")

    val .Err(error) = json::parse("[1,\n 2,]") else return
    assert("\(error)" == "expected a value, at line 2, column 4")

    // A field and an element, by reference, and what a value is.
    assert(doc.get("name").flatMap((name) => name.asText()) == "wip")
    val second = doc.get("tags").flatMap((tags) => tags.item(1))
    assert(second.flatMap((tag) => tag.asFloat()) == 2.5)
    assert(doc.get("size").isNone())
}
```

`json::encode(value)` writes any value that implements `Encode` as JSON
text. `json::decode<T>(text)` reads a value of any type that implements
`Decode`. If it fails, it returns a `json::DecodeError` that states what
was wrong and in which field ([page 8](08-interfaces.md) describes both
interfaces). `toJson` and `fromJson` do the same with a `Json` tree
instead of text.

Values map to JSON as follows:

- A struct (a record) becomes an object of its fields.
- An `Option` that holds nothing becomes a missing field.
- A map becomes an object, with its keys written as text.
- An enum variant becomes its name, or an object of its name and its
  fields.

A number is read as an `Int` if it is written without a fraction or an
exponent and fits in an `i64`, and as a `Float` otherwise. When a `Float`
would read back as an `Int`, it is written with a `.0`. A `Float` that is
not a number or is infinite is written as `null`.

An object keeps its fields in the order they were written, including a
name written twice. Text that is not valid JSON produces a `JsonError`,
which states the problem and its line and column. Arrays and objects
nested deeper than `json::MOST_NESTED` (512) also produce a `JsonError`.

To read parts of a `Json` value:

- `get(name)` returns a field of an object, and `item(index)` returns an
  element of an array. Each returns a reference, or nothing if there is no
  such field or element. If a name is written twice, `get` returns the
  last one.
- `asText`, `asInt`, `asFloat`, `asBool`, `asArray` and `isNull` return
  the value if it is of that kind.

## Bytes: `std::bytes`

Many file formats lay out numbers in bytes in a known order, either
little-endian (`le`) or big-endian (`be`): a 3D model's file, a texture's
header, a saved game, or a network packet. The `std::bytes` module reads
and writes them.

`bytes::u32le(header, 4)` reads the number at an offset, and so do
`u16le`, `i16be`, `u32be`, `f32le` and the rest. `bytes::putU32le(header,
4, size)` writes a number at an offset. Each function panics if not all
of its bytes are there, as an index past the end does. It checks the
bounds once, where indexing each byte would check each one.

To read or write in sequence:

- A `bytes::Reader` reads from a slice in turn: a `u8` and the same
  numbers. Each read returns nothing past the end. A reader can also
  `seek`.
- A `bytes::Writer` appends numbers to a `Vec<u8>`, which `take()` hands
  over.

`bytes::encode(value)` writes any value that implements `Encode` in a
binary format of its own. `bytes::decode<T>(&bytes)` reads it back. If it
fails, it returns a `BinaryError` that states what was wrong and at which
byte.

The binary format holds the same information as JSON. A struct keeps its
fields' names, and they can be read in any order. So data saved by one
version of a program loads in the next version, even if that version has
a field more or a field less. The format takes less space than JSON:

- Integers and lengths take only as many bytes as they need.
- Each field's and each variant's name is spelled out once, and after
  that referred to by its position.
- There is no text to parse.

Bytes that `encode` did not write produce an error, never a hang or a
crash. Such errors include:

- a length longer than the bytes that remain;
- values nested deeper than `bytes::MOST_NESTED` (512);
- bytes left over after the value.

`decode` also reads bytes written by earlier versions of the format,
before names were spelled out only once.

```wip,run
import std::bytes
import std::bytes::{Reader, Writer}

@derive(Encode)
struct SaveBefore {
    name: String
    lives: i64
}

@derive(Decode)
struct Save {
    name: String
    level: i64 = 1
}

fn main() = {
    var out = Writer()
    out.u32le(0x46424C47)
    out.f32le(0.5)
    out.u16be(300)
    val written = out.take()
    var read = Reader::of(written.items())
    assert(read.u32le() == 0x46424C47 && read.f32le() == 0.5)
    assert(read.u16be() == 300 && read.u8().isNone())

    var header = [0 as u8; 8]
    bytes::putU16be(header, 2, 300)
    bytes::putF32le(header, 4, 0.5)
    assert(header[2] == 1 && header[3] == 44)
    assert(bytes::u16be(header, 2) == 300 && bytes::f32le(header, 4) == 0.5)
    assert(bytes::u32le(written, 0) == 0x46424C47)

    val old = bytes::encode(SaveBefore(name: "ann", lives: 3))
    val loaded = bytes::decode<Save>(old.items()).unwrap()
    assert(loaded.name == "ann" && loaded.level == 1)
    assert(bytes::decode<Save>(old.items()[0..4]).isErr())
}
```

## Bytes as text: `std::base64`, `std::hex` and `std::url`

Sometimes bytes must travel as text: in JSON, in a header, in a URL, or in
a line a person copies. The library offers three encodings:

- **Base64.** `base64::encode(bytes)` writes every three bytes as four
  characters, as RFC 4648 specifies. Pass `alphabet: .Url` for the
  alphabet that is safe in URLs and file names, and `padded: false` for
  formats that leave out the `=` padding. `base64::decode(text)` reads
  text with or without padding.
- **Hex.** `hex::encode(bytes)` writes two digits per byte, in lower case
  unless you pass `upper: true`. `hex::decode` reads either case.
- **Percent-encoding.** `url::encode(text)` writes every byte of `text`
  as `%` and two digits, except letters, digits, `-`, `.`, `_` and `~`,
  so the result can stand in any part of a URL. Characters you pass as
  `keep` are left as they are, such as a path's `/`. `url::decode`
  reverses the encoding, and leaves a `+` as it is.

Each decoding function returns an error that states where the text went
wrong:

```wip,run
import std::base64
import std::base64::{Base64Error}
import std::hex
import std::url

fn main() = {
    val token = base64::encode("wip:secret")
    assert(token == "d2lwOnNlY3JldA==")
    val back = base64::decode(&token).unwrap()
    assert(str::fromBytes(back) == "wip:secret")
    val ends = [251 as u8, 255]
    assert(base64::encode(ends, alphabet: .Url, padded: false) == "-_8")
    assert(base64::decode("d2lw OnNl") == .Err(Base64Error::NotInAlphabet(4)))

    assert(hex::encode([0 as u8, 15, 255]) == "000fff")
    assert(hex::decode("CAFE").unwrap() == [202 as u8, 254])

    val query = "q=\(url::encode("crème brûlée & tea"))"
    assert(query == "q=cr%C3%A8me%20br%C3%BBl%C3%A9e%20%26%20tea")
    assert(url::encode("/a b/c", keep: "/") == "/a%20b/c")
    assert(url::decode("cr%C3%A8me") == String::of("crème"))
}
```

A `Url` holds a URL's text and gives access to its parts, each as
written: `scheme`, `host` (without an IPv6 address's brackets), `port`,
`path`, `query`, `fragment` and `userInfo`. A URL can be relative, as a
link is.

`Url::parse(text)` reads a URL. If the text is not a URL, it returns the
offset of the byte where it went wrong. Errors include:

- a scheme that is not a letter followed by letters, digits, `+`, `-` or
  `.`;
- a port that is not a number;
- a `%` without its two digits;
- a `[` with no `]`;
- a space.

`Url` is a template type. Wherever a `Url` is expected, a string literal
is a URL, checked at compile time. Each interpolated value (each "hole")
is percent-encoded as the part of the URL it stands in requires, so it
always stays within that part:

- In a path, a value cannot add a segment.
- In a query, a value cannot add a parameter.
- In a host, a value cannot become a path.
- In a port, only the value's digits are kept as they are.

An empty value at the start of a path, before a `/`, is written as `.`,
the segment that stands for no segment, so the two slashes cannot begin a
host. The compiler rejects a hole in the scheme, or inside a `%` and its
digits.

A `Url` can be interpolated only at the start of a literal, as the base
URL the rest continues from. The text after it adds to whichever part the
base URL ended in. However, a value never adds to the host or port the
base URL ended in, because that would name another server. That case
panics at run time, at the literal, unless the literal's own text first
begins another part, as in `"\(api):\(port)"`.

A base URL can end at a `/` that could begin `//`, as `/` and `https:/`
do. If the literal's own `/` follows it, the result is read as the
literal alone would be read: as a path, with a `.` segment between, so a
value after it cannot become a host.

```wip,run
import std::url::{Url}

fn main() = {
    val api: Url = "https://api.example.com/v1"
    val user = "../admin"
    val tag = "a&admin=true"
    val posts: Url = "\(api)/users/\(user)/posts?tag=\(tag)"
    assert(
        posts.toStr() ==
            "https://api.example.com/v1/users/..%2Fadmin/posts?tag=a%26admin%3Dtrue",
    )
    assert(
        posts.host() == "api.example.com" &&
            posts.query() == "tag=a%26admin%3Dtrue",
    )

    val root: Url = "/"
    val name = "evil.com"
    val profile: Url = "\(root)/\(name)/posts"
    assert(profile.toStr() == "/./evil.com/posts" && profile.host().isNone())

    val .Ok(read) = Url::parse("http://[::1]:8080/a?b=1#c") else return
    assert(read.host() == "::1" && read.port() == .Some(8080 as u16))
    assert(Url::parse("http://example.com:80a/").isErr())
}
```

A URL with the scheme `http`, `https`, `ws`, `wss` or `ftp` names a host.
So does a URL with no scheme that begins with `//`, which takes the scheme
of the page it is read on. A literal of such a URL with an empty host is
rejected:

- at compile time, if the literal's own text has no host;
- at run time, with a panic, if a value leaves the host empty, as in
  `"https://\(host)/x"`, `"http://[\(address)]/x"` or `"//\(host)/x"` with
  `host` or `address` empty.

The reason is that a reader of such a URL may take whatever follows the
slashes as its host: on an `https` page, `///x` is a request to the
server `x`. `file:///x` names no host, and a URL with any other scheme may
have an empty host.

`Url::parse` reads a URL with an empty host, but `std::http` refuses to
send it. As a base URL, it is what the rest continues from, unless the
text that follows it is where a reader would look for its host.

```wip,error=E0486
import std::url::{Url}

fn main() = {
    val home: Url = "https:///index.html"
    val script: Url = "///lib.js"
}
```

A path segment that is `.` or `..` panics at run time, at the literal, if
a value wrote any part of it, whether alone, with other values, or with
the literal's own text. Whoever reads the URL takes such a segment as a
step to another resource, and no encoding prevents that, because a reader
decodes `%2E` to `.` before it steps. A value with a dot among other text
is an ordinary name, such as `..txt` or `...`. A `..` that the literal
itself writes is the program's own, and is allowed:

```wip,run
import std::url::{Url}

fn main() = {
    val name = "..."
    val listed: Url = "/files/\(name)/../index"
    assert(listed.path() == "/files/.../../index")
}
```

## HTML and XML: `std::markup`

`Html` and `Xml` are template types. Wherever one is expected, an
interpolated string literal builds it. The literal's own text is kept as
written, and each interpolated value is escaped as its position in the
page requires. A value of type `Html` in a hole is inserted as it is. So
you build a page from functions that return `Html`, and a title, a name
or a number is treated as text and escaped, with no call needed:

```wip,run
import std::markup::{Html}

fn row(id: i64, name: str): Html = {
    val href = "/users/\(id)"
    return "<li><a href=\"\(href)\">\(name)</a></li>"
}

fn page(title: str, rows: Html): Html = {
    return "<title>\(title)</title><ul>\(rows)</ul>"
}

fn main() = {
    var rows = Html()
    rows.push(row(1, "Ada & Bob"))
    rows.push(row(2, "<script>"))
    val written = page("Users", rows)
    assert(
        written.toStr() ==
            "<title>Users</title><ul><li><a href=\"/users/1\">Ada &amp; Bob</a></li><li><a href=\"/users/2\">&lt;script&gt;</a></li></ul>",
    )
}
```

`Html` works out the context of each hole from the text written before it,
as a browser's tokenizer does, with tag and attribute names in any case.
It escapes a value according to that context:

- Between tags, inside `<title>` and `<textarea>`, and in a quoted
  attribute value, it writes a value's `&`, `<`, `>`, `"` and `'` as
  entities.
- In a URL attribute value (`href`, SVG's `xlink:href`, `src`, `action`,
  `formaction`, `cite`, `poster`, `data` and `manifest`), if a value wrote
  any part of the scheme, the `:` that ends the scheme is written as
  `%3A`, whether the value or the literal wrote that colon. The exception
  is the schemes `http`, `https` and `mailto`. So `javascript:` from
  outside becomes a relative path, which runs nothing and still names the
  file it spells.

In any other context, entities cannot make a value safe, and the compiler
rejects a hole there. These contexts are:

- inside `<script>` or `<style>`;
- in `style`, `srcset`, `srcdoc`, and any attribute whose name starts
  with `on`;
- in `attributeName`, `values`, `from`, `to` and `by` of SVG's `<set>` and
  `<animate…>`, which set another attribute, possibly a link;
- in an attribute value without quotes;
- in a tag, between its attributes or in its name;
- in a comment or a doctype.

A hole's context follows from the literal's own text alone. So `Html`'s
`refusal` function reads each literal as it reads a page, and the
compiler calls it for every literal that builds `Html`. A rejected hole is
a compile error where it is written, whether or not the program ever
writes the page.

```wip,error=E0486
import std::markup::{Html}

fn greeting(name: str): Html = "<script>const user = \"\(name)\";</script>"

fn main() = {
    val page = greeting("Ada")
}
```

To give a script its data, put the data in an attribute, where it is
escaped. For an attribute that may or may not be present, write two
literals:

```wip,run
import std::markup::{Html}

fn link(href: str): Html = "<a href=\"\(href)\">link</a>"

fn checkbox(done: bool): Html =
    if done then "<input type=\"checkbox\" checked>"
    else "<input type=\"checkbox\">"

fn main() = {
    assert(
        link("javascript:go()").toStr() ==
            "<a href=\"javascript%3Ago()\">link</a>",
    )
    assert(
        link("https://example.com").toStr() ==
            "<a href=\"https://example.com\">link</a>",
    )
    val user = "Ada"
    val data: Html = "<main data-user=\"\(user)\"><script src=\"app.js\"></script>"
    assert(data.toStr().contains("data-user=\"Ada\""))
    assert(checkbox(true).toStr().contains("checked"))
}
```

`Html` can be inserted only between tags, and only `Html` that itself ends
between tags:

- A hole of type `Html` anywhere else in a literal is rejected at compile
  time, along with the other rejected holes.
- A piece that ends inside a tag, a comment or a `<script>` panics at run
  time, where it is inserted, because where a piece ends depends on how
  it was built.

So a function's piece of HTML cannot leave its caller's page in a context
the caller does not know about.

To build `Html` in other ways:

- `push` adds `Html` at the end.
- `Html::joined(pieces, ", ")` puts a separator between pieces.
- `Html::trusted(text)` wraps HTML that another writer produced, such as
  a renderer or a sanitizer, and that the caller vouches for.

When written out through `Text`, `Html` is its text unchanged. A `String`
put back into a hole is treated as text again, and escaped.

`Xml` works the same way, without the rules that are specific to HTML. A
value between tags or in a quoted attribute value is escaped. A hole in a
tag, in an unquoted attribute value, in a comment, in CDATA or in a
processing instruction is rejected. A `<script>` element in XML is an
element like any other. If you call `pushValue` by name to add a value,
rather than writing it in a literal, the check happens when the page is
written: in a context where a hole is rejected, the call panics.

## Regular expressions: `std::regex`

You compile a pattern once, and then use it to match, search and replace.
Matching takes time proportional to the length of the text times the size
of the pattern, whatever either holds: no pattern backtracks without
limit.

A pattern from outside the program cannot grow without limit either.
Nested repetitions multiply in size, so Wip rejects a pattern that would
compile to more than `regex::MOST_INSTRUCTIONS`
(200000) instructions, or that nests groups and repetitions deeper than
`regex::MOST_NESTED` (250).

`Regex` is a template type. Wherever one is expected, a string literal is
its pattern. The pattern is checked at compile time, and compiled when
the literal runs. Interpolated values are handled as follows:

- A hole's value matches its text literally: each character with a
  special meaning in a pattern is escaped. So `tar.gz` from outside
  matches `tar.gz` and not `tarXgz`.
- A hole of type `Regex` inserts its pattern, as a non-capturing group.
  Its groups are numbered after the groups before it.

`Regex::new(text)` compiles a pattern that comes from outside the
program, and returns an error describing what is wrong with it.

```wip,run
import std::regex::{Regex}

fn main() = {
    val numbered: Regex = "(\\d+)"
    assert(numbered.isMatch("img12.jpg"))
    assert(numbered.replaceAll("img12-3.jpg", "<$1>") == "img<12>-<3>.jpg")
    val .Some(found) = numbered.find("a1b22") else return
    assert(found.start == 1 && found.group(1) == .Some((1, 2)))

    val extension = "tar.gz"
    val ending: Regex = "\\.\(extension)$"
    assert(ending.isMatch("logs.tar.gz") && !ending.isMatch("logs.tarXgz"))
    val pair: Regex = "^\(numbered)-\(numbered)$"
    assert(pair.groups() == 2 && pair.isMatch("12-3"))

    assert(Regex::new("(unclosed").isErr())
}
```

A literal that is not a valid pattern is a compile error at the byte where
it goes wrong. The compiler also rejects a hole where a value cannot
stand as text: inside a character class (`[…]`), inside a repetition's
braces (`{…}`), and after a `\`.

```wip,error=E0486
import std::regex::{Regex}

fn main() = {
    val line: Regex = "// \\[((java|c) line (\\d+)\\] (Error.*)"
}
```

The syntax is a subset of Rust's:

- `.`;
- character classes such as `[a-z]`, `[^0-9]`, `\d`, `\w` and `\s`;
- the anchors `^` and `$`;
- groups, `(…)` and the non-capturing `(?:…)`;
- alternation, `|`;
- the repetitions `*`, `+`, `?` and `{n,m}`, each followed by `?` to match
  as few as possible.

In a replacement, `$0` stands for the whole match, and `$1` or `${1}` for
a group. A pattern that is not valid produces a `RegexError`, which states
the problem and the byte where it is.

`Regex::anyCase(pattern)` compiles a pattern that matches ASCII letters in
either case, as POSIX's `REG_ICASE` does, so that a host name matches
however it is capitalized. The pattern syntax cannot express this, so a
case-insensitive pattern cannot be inserted into another.

`regex::escape(text)` escapes text the same way a hole does, for a
pattern you build another way.

## Secrets and signatures: `std::secret` and `std::digest`

Use `std::secret` for any value an attacker must not guess, such as a key,
a session token or a salt. It draws from the system's generator for
secrets:

- `secret::bytes(count)` returns `count` random bytes.
- `secret::fill(key)` fills an array with random bytes.

Never use `Random` for secrets, however it is seeded.

Compare signatures with `secret::equal(a, b)`, never with `==`. The `==`
operator stops at the first byte that differs, so the time it takes
reveals how many bytes were right, and an attacker can find a signature
one byte at a time. `equal` looks at every byte whatever they hold, in a
time that depends only on their lengths, and the optimizer is prevented
from ending it early.

`std::digest` provides SHA-256, SHA-512 and SHA-1. Each comes as a
function that hashes bytes already in memory, and as a type that you feed
in pieces. It also provides HMAC over each, a digest under a key:
`hmacSha256(key, message)`, `hmacSha512` and `hmacSha1`.

SHA-1 is broken for signatures, because two inputs with the same digest
can be produced at will. It is there for formats that identify data by
it, as git and the WebSocket handshake do. HMAC-SHA1, which one-time codes
use, is not broken by this.

This example checks a webhook signed the way GitHub signs one, with the
HMAC in hex after `sha256=`:

```wip,run
import std::digest
import std::hex
import std::secret

/// Whether `body` was signed with `key`, as the header says.
fn signed(body: &[u8], header: str, key: &[u8]): bool = {
    val .Some(("sha256", given)) = header.splitOnce("=") else return false
    val .Ok(sent) = hex::decode(given) else return false
    return secret::equal(sent, digest::hmacSha256(key, body))
}

fn main() = {
    val key = secret::bytes(32)
    val body = "{\"action\": \"opened\"}"
    val header = "sha256=\(hex::encode(digest::hmacSha256(key, body)))"
    assert(signed(body, header.toStr(), key))
    assert(!signed(body, "sha256=00", key))
    val token = hex::encode(secret::bytes(16))
    assert(token.len() == 32)
}
```
