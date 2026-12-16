# fetch

Downloads a URL and prints its body, or writes it to a file as it
arrives:

```sh
wip run examples/fetch/main.wip https://example.com/
wip run examples/fetch/main.wip -i https://example.com/
wip run examples/fetch/main.wip -o page.html https://example.com/
```

The example demonstrates `std::http`:

- A `Client` is created with a timeout, and `open` sends the request.
- The response body is an `io::Read` that streams data as you read it,
  and is decompressed automatically if the server sent it gzipped.
- `io::copy` writes the body to any `io::Write`, such as a file or
  standard output, so a body larger than memory is never held all at
  once.
- `https` uses the operating system's TLS implementation, which verifies
  the server's certificate.

The URL from the command line is parsed with `Url::parse` first, so an
invalid URL is reported before any connection is made.

The tests, run with `wip test examples/fetch/main.wip`, download from a
server they start themselves, so they don't need network access.
