# http-hello

A tiny web server that answers every request with a line of text, using
several threads.

```sh
wip run examples/http-hello/main.wip            # then: curl localhost:8080/hi
wip run examples/http-hello/main.wip -p 9000 -n 3
wip test examples/http-hello/main.wip
```

What it demonstrates:

- **`std::net`:** a `Listener` that accepts connections, and a `Stream`
  to read from and write to. Each is closed automatically when it goes
  out of scope.
- **Threads that borrow:** `future::each` runs the worker threads and
  lends them the listener and the request counter for the duration of the
  call, so nothing needs to be reference-counted. `accept` takes `&self`,
  so all the workers can accept connections from the same listener.
- **An `Atomic` counter** that the threads update through a shared `&`
  reference, without a lock.
- **A text block with interpolated values** for the response, with `\r`
  written where HTTP requires it.
- **A test that acts as a client:** `future::both` runs the server for a
  single request alongside a client that sends it, on a port chosen by
  the operating system.
