# 10.2. The system

This page is part of [the standard library](10-library.md). It covers
what a program receives from the machine it runs on and what it can reach
there: its arguments, its log, the clock, random numbers, other programs,
and files and directories.

## A program's arguments: `std::args`

`main(args: &[cstring])` receives the program's arguments.
`Arguments::of(args)` reads them one at a time, starting after the
program's name. Each argument is a short option, a long option or a
positional argument. Your program decides what each one means in a
`match`, and asks for an option's value if the option takes one:

```wip,run
import std::args::{ArgumentError, Arguments}

// What the options say; it holds names from the arguments, so it is a view.
view struct Options {
    count: i64 = 10
    verbose: bool = false
    files: Vec<str> = Vec()
}

fn options(args: &[cstring]): Result<Options, ArgumentError> = {
    var options = Options()
    var arguments = Arguments::of(args)
    while arguments.next()? is .Some(argument) {
        match argument {
            .Short('n') | .Long("lines") => options.count = arguments.int()?
            .Short('v') | .Long("verbose") => options.verbose = true
            .Positional(file) => options.files.push(file)
            _ => return .Err(argument.unexpected())
        }
    }
    return options
}

fn main() = {
    // What `main` would be given for `lines -vn 5 a.txt --lines=3`.
    val given: [cstring; 5] = ["lines", "-vn", "5", "a.txt", "--lines=3"]
    val .Ok(read) = options(given) else return
    assert(read.count == 3 && read.verbose && read.files.len() == 1)
    val wrong: [cstring; 2] = ["lines", "-x"]
    assert(options(wrong) is .Err(.UnknownOption(..)))
}
```

`Arguments` reads the arguments as `getopt_long` does:

- `-abc` is `-a`, `-b` and `-c`.
- `-ofile` and `-o file` are both one option with its value, and so are
  `--output=file` and `--output file`.
- `--` ends the options, and `-` alone is a positional argument.
- Options and positional arguments can come in any order.
- An option's value is the next argument, whatever it looks like, so in
  `-o -` and `-n -5` the `-` and `-5` are values.

`value()` returns an option's value, and `int()` and `float()` parse it as
a number. `optionalValue()` accepts only a value attached to its option,
as in `--color=always`. `rest()` returns every argument not yet read,
unchanged, for a program that passes them on. `program()` returns the name
the program was run by.

An `ArgumentError` describes what is wrong, for example "`-n` needs a
value" or "`--verbose` takes no value, and was given `yes`". If `main`
returns one, the program prints it after `error: ` and exits with status
1. A subcommand is a positional argument; after it, the same `Arguments`
reads the subcommand's own options. The usage message is up to your
program: write it as text, and print it when the arguments match `-h`.

## Logs: `std::log`

A `Log` records what a program reports as it runs. It has a minimum level
(one of `Level`'s `.Debug`, `.Info`, `.Warn` or `.Error`), and a
destination for the records it keeps.

A function that logs takes the program's log as an implicit parameter
named `log`, `implicit log: &Log` ([page 3](03-functions.md)). Every call
that has a `log` in scope passes it along. As a result, a function's
signature shows that it logs, and a library and a program that both name
their log `log` work together with no setup. There is no global log. A log
is passed by shared reference, so a single log serves every thread it is
passed to.

`debug`, `info`, `warn` and `error` each create a `Record` if the log keeps
that level. A record holds the level, the text, the location of the call
and the time. The log then sends it to its destination:

- **`Log::toStderr(least)`** writes each record as a line on standard
  error, with its time in UTC, its level and its text. Each line is one
  write, so lines from two threads do not mix.
- **`Log::toSystem(least)`** sends each record to the system's log, under
  the program's name. On Unix it uses `syslog`, which Console shows on a
  Mac and `journalctl` shows on Linux. On Windows it uses the Event Log,
  which the Event Viewer shows under Windows Logs, Application.
- **`Log::to(least, write)`** passes each record to `write`, a closure that
  may be called from several threads at once. Use it to write your own
  line format or JSON, or to collect records in a test.
- **`Log::none()`** keeps nothing, for a caller that needs no log.

```wip,run
import std::log::{Log}

fn served(path: str, implicit log: &Log) = {
    log.info("served \(path)")
    log.debug("not kept: below the least level")
}

fn main() = {
    implicit val log = Log::toStderr(least: .Info)
    served("/index.html")
    assert(log.enabled(.Warn) && !log.enabled(.Debug))
}
```

A message is built before the call, so `log.debug("\(tree)")` formats the
tree even if `.Debug` is not kept. If that is expensive, check the level
first: `if log.enabled(.Debug) then log.debug("\(tree)")`.

The library's own modules log nothing. They return what went wrong, and
your program decides what to log.

## Time: `std::time`

`std::time` measures time and waits. A `Duration` is a length of time. You
can create it in any unit and read it back in any unit, add and compare
durations, and print one, which uses the largest unit it fills. An
`Instant` is a moment on a monotonic clock (a clock that only goes
forward). An instant means nothing on its own, only relative to another:

```wip,run
import std::time::{Duration, Instant, sleep}

fn main() = {
    val start = Instant::now()
    sleep(Duration::millis(5))
    assert(start.elapsed() >= Duration::millis(5))
    assert("\(Duration::millis(1500))" == "1.5s")
}
```

A game updates its world at a fixed rate, whatever rate it draws at, so
that its physics behaves the same on a fast machine and a slow one. A
`FixedStep` does the bookkeeping:

- `advance()`, called once per frame, adds the real time that has passed.
- `due()` returns whether another update fits in the accumulated time, and
  if so, consumes it.
- `alpha()` returns how far the frame is into the next update, from 0
  to 1. The drawing code uses it to interpolate between the last two
  updates.
- `advanceBy(duration)` adds a given time, as a test or a replay does.

A single frame adds at most a quarter of a second, so after a stall (a
breakpoint, or a window being dragged) the game does not run a long
catch-up:

```wip,run
import std::time::{Duration, FixedStep}

fn main() = {
    var step = FixedStep::of(60)
    var height = 10.0
    var updates = 0
    step.advanceBy(Duration::millis(40))
    while step.due() {
        height -= 9.8 * step.seconds() * step.seconds()
        updates += 1
    }
    assert(updates == 2 && step.alpha() > 0.39 && step.alpha() < 0.41)
    step.advanceBy(Duration::seconds(3))
    var caught = 0
    while step.due() do
        caught += 1

    assert(caught == 15, "a quarter of a second, and no more")
}
```

The current date comes from a different clock. `time::now()` returns the
seconds since 1970 according to the system, and the system's clock can be
set back. A `Utc` is such a moment as a calendar shows it: year, month,
day, hour, minute, second and weekday, in UTC, with no time zone and no
leap seconds.

`Utc::of` creates a `Utc` from its seconds. `Utc::at` creates one from a
date and a time of day, or returns nothing for a day the month does not
have (such as February 30) or an hour past 23. A `Utc` can be written in
the formats of HTTP and ISO 8601, and read back from both. `parseIso`
reads the RFC 3339 form that `iso()` writes, with `Z` or any offset, and
drops any fraction of a second:

```wip,run
import std::time
import std::time::{Utc}

fn main() = {
    assert(time::now() > 0)
    val moment = Utc::at(
        year: 1994,
        month: 11,
        day: 6,
        hour: 8,
        minute: 49,
        second: 37,
    ).unwrap()
    assert(moment.seconds() == 784111777 && moment.weekday() == 0)
    assert(Utc::at(year: 2100, month: 2, day: 29).isNone(), "not a leap year")
    assert(moment.httpDate() == "Sun, 06 Nov 1994 08:49:37 GMT")
    assert(moment.iso() == "1994-11-06T08:49:37Z")
    assert(Utc::parseHttpDate("Sun, 06 Nov 1994 08:49:37 GMT") == moment)
    assert(Utc::parseIso("1994-11-06T01:49:37.250-07:00") == moment)
    assert(Utc::parseIso("1994-11-06").isNone(), "a date alone")
}
```

Like an `Instant`, a `Utc` moves and is measured by a `Duration`, with
`after`, `before` and `since`, in whole seconds. Calendar arithmetic
follows its own rules:

- `addDays` keeps the time of day.
- `addMonths` keeps the day of the month, or uses the month's last day if
  the month is shorter.
- `daysSince` counts the calendar dates between two moments, not the
  hours.

```wip,run
import std::time::{Duration, Utc}

fn main() = {
    val due = Utc::at(year: 2026, month: 1, day: 31, hour: 9).unwrap()
    val next = due.addMonths(1)
    assert(next.month() == 2 && next.day() == 28 && next.hour() == 9)
    assert(due.addDays(1).month() == 2 && due.addDays(1).day() == 1)
    val later = due.after(Duration::seconds(90))
    assert(later.since(due) == Duration::seconds(90))
    assert(next.daysSince(due) == 28)
}
```

A `Local` is a moment in the time zone the program runs in, according to
the system's time zone database; if `TZ` is set, it names the zone. A
`Local` holds:

- the moment;
- the zone's offset from UTC at that moment, in seconds, negative west of
  Greenwich;
- the zone's name at that moment, such as `PDT` or `CET`, which shows
  whether summer time is in effect.

You read its fields as you read a `Utc`'s, and they give what the zone's
clocks showed at that moment. It is written as ISO 8601 writes a moment
with its offset, `2026-10-10T11:26:03-07:00`. To write a date for people
to read, use interpolation's widths:

```wip,run
import std::time
import std::time::{Local, Utc}

fn main() = {
    val now = time::now()
    val here = Local::of(now)
    assert(here.utc() == Utc::of(now))
    // What the zone's clocks read is UTC's, moved by the offset.
    val clock = Utc::of(now + here.offset())
    assert(here.day() == clock.day() && here.hour() == clock.hour())
    val day = "\(here.year())-\(here.month(), width: 2, fill: '0')-\(here.day(), width: 2, fill: '0')"
    assert(day.len() == 10 && "\(here)".startsWith(day.toStr()))
}
```

`Timers<T>` stores values, each with the `Instant` it is due at: a caret's
blink, a tooltip after half a second, a request to give up on.

- `add(at, value)` stores a value and returns its `Timer`, which you pass
  to `cancel` to remove the value before it is due.
- `due(now)` removes and returns every value due by `now`, in the order
  they are due; values due at the same moment come in the order they were
  added.
- `untilNext(now)` returns how long a loop may sleep before the next value
  is due, or nothing if no values are stored. Use it as a wait's timeout.

`Timers` reads no clock other than the moments you give it, and runs no
thread, so a loop can use it whatever it waits on. To make a timer repeat,
add it again when it fires, from the moment it was due, so that it does
not drift:

```wip,run
import std::time::{Duration, Instant, Timers}

fn main() = {
    val start = Instant::now()
    var timers: Timers<str> = Timers()
    timers.add(start.after(Duration::millis(500)), "tooltip")
    val blink = timers.add(start.after(Duration::millis(530)), "blink")
    assert(timers.untilNext(start) == .Some(Duration::millis(500)))
    assert(timers.cancel(blink) == .Some("blink"))
    assert(timers.due(start.after(Duration::seconds(1))) == ["tooltip"])
    assert(timers.untilNext(start).isNone())
}
```

## Random numbers: `std::random`

`Random` generates random numbers for purposes other than cryptography,
such as a game's dice, a test's input or a shuffled deck. Each number it
returns follows from the ones before, so it is not suitable for making a
key or a password. `Random::seeded(seed)` returns the same numbers on every
machine and every run, for a test or a game you want to replay.
`Random::fromEntropy()` is seeded by the system and differs on every run:

```wip,run
import std::random::{Random}

fn main() = {
    var rng = Random::seeded(42)
    val roll = rng.below(6) + 1
    assert(roll >= 1 && roll <= 6)
    val point = rng.inRange(-10, 10)
    assert(point >= -10 && point < 10)
    val chance = rng.float()
    assert(chance >= 0.0 && chance < 1.0)
    var deck = [1, 2, 3, 4, 5]
    rng.shuffle(deck)
    var again = Random::seeded(42)
    assert(again.below(6) + 1 == roll, "the same seed, the same numbers")
}
```

`below(count)` returns a number from 0 up to, but not including, `count`.
`inRange(low, high)` returns a number from `low` up to `high`, excluding
`high` as a range does. Every number is equally likely, and an empty range
panics. `next()` returns 64 random bits, `float()` a number from 0.0 up to
1.0, and `bool()` either value. `shuffle` puts a slice's elements in a
random order, each order equally likely. The generator is xoshiro256\*\*,
with its seed expanded through SplitMix64.

`Random` also has the methods a game draws with:

- `floatIn(low, high)`, `f32()` and `f32In(low, high)`. These panic if the
  range is empty or an end is infinite, and accept ends far apart, such as
  `-1e308` to `1e308`, like any others.
- `onCircle()` and `inDisk()`, which return `std::math`'s `Vec2`, and
  `onSphere()` and `inSphere()`, which return its `Vec3`. Every point is
  equally likely.
- `pick(items)`, one of the items, or `.None` if there are none.
- `weighted(weights)`, an index chosen with a probability equal to its
  weight's share of their sum.
- `gaussian(mean, deviation)`, a number from the normal distribution.

```wip,run
import std::random::{Random}

fn main() = {
    var rng = Random::seeded(7)
    val spark = rng.onSphere()
    assert((spark.length() - 1.0).abs() < 0.0001, "a direction")
    val drop = rng.f32In(-0.5, 0.5)
    assert(drop >= -0.5 && drop < 0.5)
    val loot = ["coin", "gem", "map"]
    val .Some(found) = rng.pick(loot) else panic("there is loot")
    assert(found.len() >= 3)
    val rare = rng.weighted([90.0, 9.0, 1.0]).unwrap()
    assert(rare >= 0 && rare < 3)
    val height = rng.gaussian(mean: 170.0, deviation: 8.0)
    assert(height > 100.0 && height < 240.0)
}
```

## Other programs: `std::process`

A `Command` names a program and its arguments. No shell reads them: each
argument reaches the program as one argument, whatever it contains.

On Windows, a batch file (`.bat` or `.cmd`) is run by `cmd.exe`, which
parses its arguments as a shell does. The library quotes each argument so
that it reaches the batch file unchanged, and a `&` or a `%` in it neither
runs a command nor expands a variable. An argument that cannot be quoted
this way, because it contains a line break, is rejected.

You start the program in one of four ways:

- `run()` gives it this program's terminal and waits for it.
- `output()` captures what it prints.
- `start()` keeps it running as a `Child`, which is waited for when it is
  dropped.
- `launch()` starts it and lets it go.

```wip,run,unix
import std::process::{Command}

fn main() = {
    val .Ok(said) = Command::of("printf").args([
        "%s",
        "a;$(rm x) b",
    ]).output() else {
        assert(false, "printf is there")
        return
    }
    assert(said.stdout == "a;$(rm x) b")
    assert(said.exit.success())

    assert(Command::of("false").run() == .Code(1))
    assert(Command::of("no-such-program").run() is .Err(.NotFound))
}
```

An app on iOS may not start another program. There, `Command` returns the
error the system reports, as it does for any refusal. iOS also has none of
the programs a shell has, `printf` and `false` among them, even in the
simulator, which does allow a program to start.

A program that exits with a code other than 0 has still produced a
result, not failed; check it with `exit.success()`. Failing to start the
program is an `IoError`.

If you can't wait as long as the program might run, use
`outputUntil(stop)` instead of `output()`. It captures the output the
same way, and calls `stop` as the output arrives, and about every
twentieth of a second while none does. Once `stop` returns `true`, it kills the program, waits for it to
end, and returns `.None`. A deadline is a `stop` that checks the time, and
a cancelled job is one that checks a flag:

```wip,run,unix
import std::process::{Command}
import std::time::{Duration, Instant}

fn main() = {
    val started = Instant::now()
    val late = () => started.elapsed() > Duration::millis(100)
    val .Ok(found) = Command::of("sleep").arg("30").outputUntil(late) else {
        assert(false, "sleep is there")
        return
    }
    assert(found.isNone())
    assert(started.elapsed() < Duration::seconds(5))
}
```

The program inherits this program's environment and working directory
unless its command specifies otherwise. `env(name, value)` sets a
variable and `unset(name)` removes one, each applied in the order written,
and `directory(path)` sets where it starts. It inherits none of the files,
sockets and pipes this program has open, only its standard streams:

```wip,run,unix
import std::process::{Command}

fn main() = {
    val script = "echo $GREETING ${HOME-nowhere}"
    val command = Command::of("sh").env("GREETING", "hello").unset("HOME")
    val .Ok(said) = command.args(["-c", script]).output() else {
        assert(false, "sh is there")
        return
    }
    assert(said.stdout == "hello nowhere\n")
}
```

The program's own environment belongs to `std::io`. `io::env(name)` reads
one variable, as a copy, and `io::environment()` lists all of them as
name and value pairs. `io::setEnv(name, value)` and `io::unsetEnv(name)`
change the environment for everything that reads it afterward: this
program, the C code it links (some of which is configured only through a
variable, `TZ` among them), and every program it starts.

Both functions panic if the process is running a second thread, since
C's library does not make a change safe alongside another thread's read,
and threads that a C library started read the environment too. So change
the environment before the first thread starts. To give a program you
start a variable of its own, set it on its `Command`, which changes
nothing in this program:

```wip,run
import std::io

fn main() = {
    io::setEnv("GREETING", "hello")
    assert(io::env("GREETING") is .Some(said) && said == "hello")
    var seen = 0
    for (name, value) in io::environment() do
        if name == "GREETING" && value == "hello" then
            seen += 1

    assert(seen == 1)
    io::unsetEnv("GREETING")
    assert(io::env("GREETING").isNone())
}
```

`connect()` starts the program so that you can talk to it while it runs.
What this program writes with `writeText`, the other program reads on its
standard input. What the other program writes, this program reads through
`output()`, an `io::Reader`, by lines, by length or to the end. Its
standard error is this program's.

- `closeInput()` closes its input, which is how many programs know to
  finish.
- `wait()` closes its input, reads and discards what is left of its
  output, and waits for it to exit.
- When the connection is dropped, its input and output are closed and the
  program is waited for, so a program with unread output is not left
  waiting for a reader.

Writing to a program that has stopped reading returns `.BrokenPipe`.

You can set how long a read on a `Reader` (this one, a file's or standard
input) waits for data, with `setTimeout(.Some(Duration::seconds(5)))`.
After that time the read returns `.WouldBlock`. Whatever it had already
read is appended to the buffer you passed, so reading again with the same
`String` continues from there:

```wip,run,unix
import std::io
import std::process::{Command}
import std::time::{Duration}

fn main() = {
    var echo = Command::of("cat").connect().unwrap()
    var line = String()
    echo.writeText("one\n").unwrap()
    echo.output().readLine(line).unwrap()
    echo.writeText("\(line), two\n").unwrap() // the next, from what came back
    line.clear()
    echo.output().readLine(line).unwrap()
    assert(line == "one, two")

    echo.output().setTimeout(Duration::millis(50))
    assert(echo.output().readLine(line) == .Err(io::IoError::WouldBlock))
    assert(echo.wait().success())
}
```

`input(text)` gives the program text to read on its standard input.
`output()` writes that text while it reads what the program prints, and
`run()` writes it before it waits. If the program stops reading, the
writing stops and the rest of the text is discarded:

```wip,run,unix
import std::process::{Command}

fn main() = {
    val .Ok(sorted) = Command::of("sort").input("b\na\n").output() else {
        assert(false, "sort is there")
        return
    }
    assert(sorted.stdout == "a\nb\n")
}
```

`inTerminal(columns, rows)` starts the program in a terminal that your
program provides, a pseudo-terminal. This is how you embed a terminal: an
editor's terminal pane, a file manager that runs a shell, or a test that
drives an interactive program. The program sees a real terminal of that
size, so a shell is interactive and an editor draws its screen. You show
what it writes with a terminal emulator of your own, and send it the keys
a person types.

- The terminal is the program's standard input, output and error. The
  program leads a session of its own, with the terminal as its controlling
  terminal, so Ctrl-C and the rest work as they do in a terminal window.
- `writeText` and `writeAll` send what a person types: `"\r"` for Return,
  `"\u{3}"` for Ctrl-C.
- `output()` lends the reader of what the program writes, which includes
  the terminal's echo of what it typed. `reader()` makes another reader of
  the same output, which you can move to a thread that reads while your
  program writes. Read with one of them.
- `resize(columns, rows)` gives the terminal a new size, and the program is
  told of it.
- `wait()` waits for the program and leaves the terminal open, so the rest
  of its output can still be read. A program can't exit while its output
  is waiting to be read, so `wait()` reads it as it waits and keeps it for
  `output()`. If you made a `reader()`, `wait()` leaves the reading to it.
- When the terminal is dropped, it is closed, as a terminal window closing
  is, which ends a shell or an editor, and the program is waited for.

The program's `TERM` is not set for you, since it names the terminal your
program emulates: set it with `env`. On Windows, the terminal is a
pseudo-console (ConPTY), and its output ends when it is dropped rather than
when the program exits.

```wip,run,unix
import std::process::{Command}
import std::time::{Duration}

fn main() = {
    var shell = Command::of("sh").env("PS1", "$ ").inTerminal(80, 24).unwrap()
    shell.output().setTimeout(Duration::seconds(10))
    shell.resize(100, 30).unwrap()
    shell.writeText("stty size; exit\r").unwrap()
    var shown = String()
    shell.output().readAll(shown).unwrap()
    assert(shown.contains("30 100")) // the size it was given
    assert(shell.wait().success())
}
```

A program catches signals with `Signals::catch`. The signals are:

- `.Interrupt`, Ctrl-C at its terminal;
- `.Terminate`, a request to exit, as `kill` sends;
- `.Hangup`, its terminal has gone away;
- `.Quit`, Ctrl-\\;
- `.Child`, a program it started has exited.

Catching a signal stops it from ending the program. The system holds the
signal until you ask for it. `received()` returns the signals that arrived
since you last asked, without waiting; a terminal program typically asks
on each turn of its loop, so that it can save before it quits. `wait()`
waits for the next signal. `number()` returns the system's number for a
signal, which you pass to `libc::kill` to forward it. `descriptor()` is
ready while a signal is waiting, for use with an event queue.

No handler runs at a moment the system chooses, so the code that responds
to a signal is ordinary code. When a `Signals` is dropped, each of its
signals goes back to how it was handled before. Two `Signals` that catch
the same signal may be dropped in either order; the signal's previous
handling is restored when the last one is dropped. A program started
while a signal is caught handles that signal as it would have otherwise.
On Linux, a caught signal is blocked in the thread that catches it and in
the threads that thread starts afterward, so catch the signals you want
when your program begins:

```wip,run,unix
import std::libc
import std::process
import std::process::{Signal, Signals}

fn main() = {
    var signals = Signals::catch([Signal::Interrupt, .Terminate]).unwrap()
    assert(signals.received().isEmpty())
    libc::kill(process::id() as c_int, libc::SIGINT) // as Ctrl-C would
    assert(signals.wait() == .Interrupt) // and the program goes on
}
```

A server that starts as root uses the privileges it needs and then drops
them. `std::process` provides each step:

- `userId()` and `groupId()` return the user and group the program acts
  as, 0 for root.
- `std::users` finds a `User` or a `Group` by name or by number, as in
  `User::named("www")`, with its `id`, its group, its home directory and
  its shell, or returns nothing if the system has no such user.
- `fs::setOwner(path, user, group)` gives a file to a user and group, and
  `fs::meta` reports whose a file is, in `meta.user` and `meta.group`.
- `fs::setMode(path, 0o644)` sets a file's permission bits.
- `limit(resource)` and `setLimit(resource, limit)` read and set how much
  of a resource the program may use: `.OpenFiles`, `.Processes`,
  `.CoreFile` or `.Stack`. The value is a `Limit` with `current`, the
  limit in force now, and `most`, the highest the program may raise it
  to; each is nothing if there is no limit. Any program may lower either,
  but only root may raise `most`.

Users and groups by number, the limits, `fork` and the rest of this
section are Unix features. Windows identifies its users differently, and
if a program built for Windows uses them, the compiler reports that they
are Unix-only.

`fork()` copies the program. In the original it returns `.Parent(child)`,
where `child` is a `Child` like that of a program you started. In the
copy it returns `.Child`, and the copy continues from the same point. Only
the thread that calls `fork` continues in the copy, so fork before you
start any threads. `newGroup()` makes the program a process group of its
own, and `sendToGroup(signal)` sends a signal to every process in it.
Then, in the copy that will serve requests:

- `changeRoot(path)` makes a directory the program's `/`, and moves into
  it.
- `becomeUser(user, group)` continues permanently as that user, in that
  group alone, making the changes in the order that works.

Each requires root, and otherwise fails with `.Denied`:

```wip,run,unix
import std::fs
import std::libc
import std::process
import std::process::{Resource}
import std::users::{User}

fn main() = {
    val root = User::named("root").unwrap()
    assert(root.id == 0 && User::withId(0).unwrap().name == "root")
    val me = User::withId(process::userId()).unwrap()

    val dir = fs::TempDir::new().unwrap()
    val note = dir.join("note")
    assert(fs::writeFile(&note, "x").isOk())
    assert(fs::meta(&note).unwrap().user == me.id)
    assert(fs::setMode(&note, 0o600).isOk())
    assert(fs::meta(&note).unwrap().mode == 0o600)

    val files = process::limit(Resource::OpenFiles).unwrap()
    assert(process::setLimit(Resource::OpenFiles, files.clone()).isOk())

    match process::fork().unwrap() {
        .Parent(copy) => assert(copy.wait() == .Code(3))
        .Child => libc::exitAtOnce(3)
    }
    if me.id != 0 then
        assert(process::becomeUser(0, 0) == .Err(.Denied))
}
```

## Files and directories

`std::fs` reads and writes whole files, lists directories, and reports
what the filesystem knows about a path. C's `struct stat` and `struct
dirent` have a different layout on every system, so neither is exposed to
Wip. Instead, you get a `Meta` and a `Vec<Entry>`.

```wip,run
import std::fs

fn main() = {
    val .Ok(entries) = fs::readDir("std/collections") else {
        // Run from somewhere else, there is nothing to list.
        return
    }
    assert(entries.len() >= 2)
    for entry in entries.items() do
        assert(entry.kind == .File || entry.isDirectory())

    val .Ok(about) = fs::meta("std/prelude/option.wip") else return
    assert(about.isFile())
    assert(about.size > 0)
    assert(about.modified > 0) // seconds since 1970
    assert(about.modifiedNanos < 1000000000) // and the nanoseconds past them
    assert(about.mode > 0) // the permission bits, as `chmod` writes them
    assert(about.inode > 0) // with `device`, which file it is, whatever its name
}
```

The `kind` of a `Meta` or an `Entry` is a `File`, a `Directory`, a `Link`,
one of the special files (a `Pipe`, a `Socket`, a `CharDevice` or a
`BlockDevice`), or `Other`. `kind.isSpecial()` tells whether it is none of
the first three.

- `meta` follows a symbolic link, and `linkMeta` describes the link
  itself. `readLink` returns what a link points to, as it was written,
  and fails for anything that is not a link.
- `exists` tells whether there is anything at a path.
- `readBytes` reads a whole file that need not be text, as a `Vec<u8>`.
- `removeFile` removes a file, and rejects a directory.
- `makeDir` creates a directory, and fails if one already exists.
  `File::createNew` creates a file the same way, whereas `File::create`
  would empty an existing file.

An open `File` reads by lines, as a whole, or exactly a given number of
bytes with `readExact(count, into)`, which is how you read a message whose
header gave its length. `readAt(offset, into)` reads from a given offset
without moving the position where the next read starts, as C's `pread`
does. `size()` returns the file's length.

A `File` is closed when it is dropped. `close()` closes it earlier and
reports whether what was written was saved; a network filesystem may
report a failure only at that point. `writeFile` and `fs::copy` check this
result. `fs::copy` refuses to copy a file onto itself, whether by another
name or through a link, rather than empty it.

A `Meta`'s `device` and `inode` identify which file a path names, so a
program can confirm, before it acts, that a name it listed still refers to
the same file. `fs::setModified(path, seconds, nanos)` sets when a file
was last modified, as `modified` and `modifiedNanos` report it, and leaves
the file's other attributes alone. A cache can use it to mark the files it
used, for a later sweep to read.

Directory entries come in the order the filesystem returns them, without
`.` and `..`; sorting them is up to the caller. `realPath` returns where a
path really is: absolute, with no `.`, `..` or link along the way.

When the system rejects an argument as invalid (C's `EINVAL`, Windows'
`ERROR_INVALID_PARAMETER`), the result is a separate `IoError`,
`InvalidInput`. The library also returns `InvalidInput` for what it
rejects before asking the system:

- a file copied onto itself;
- a Unix-domain socket path longer than the system has room for;
- a file time whose nanoseconds are not less than one second, or that
  Windows cannot store (before 1601);
- on Windows, an argument to a batch file that contains a line break.

```wip,run
import std::fs
import std::io

fn main() = {
    val dir = fs::TempDir::new().unwrap()
    val note = dir.join("note")
    assert(fs::writeFile(note, "kept").isOk())
    assert(fs::copy(note, note) == .Err(io::IoError::InvalidInput))
    assert(fs::readFile(note) == String::of("kept"))
}
```

`fs::walk(dir)` returns every entry under a directory, at any depth. Each
is an `Entry` whose `name` is its path relative to `dir`, such as
`lang/main.wip`. The walk is depth first, with each directory before its
contents. A link is an entry and is not followed. The second argument
decides which directories the walk enters; a directory it does not enter
is still an entry. The walk fails only if `dir` itself cannot be read; a
directory under it that cannot be read is an entry with nothing under it:

```wip,run
import std::fs
import std::path

/// A directory to go into: one that is not hidden.
fn shown(entry: &fs::Entry): bool = !path::name(entry.name).startsWith(".")

fn main() = {
    // The library's sources, but not what is in a hidden directory.
    val .Ok(walked) = fs::walk("std", shown) else {
        // Run from somewhere else, there is nothing to walk.
        return
    }
    val sources: Vec<String> = [
        for entry in walked do
            if entry.kind == .File && path::matches("**/*.wip", entry.name) then
                yield path::join("std", entry.name)
    ]
    assert(sources.any((file) => file == "std/path/path.wip"))
    assert(walked.any((entry) => entry.name == "prelude"))
}
```

`std::io` has two interfaces for streams of bytes:

- `io::Read` is something you read bytes from: an open `File`, standard
  input and a program's output (`io::Reader`), or a connection
  (`net::Stream`). Its `read(into)` puts the next bytes at the start of
  `into` and returns how many it read, which is 0 only at the end. A
  `File` and an `io::Reader` read bytes from the same buffer they read
  lines from, so you can mix the two.
- `io::Write` is something you write bytes to: a `File`, a connection, a
  program's input, and standard output and standard error as
  `io::stdout()` and `io::stderr()` return them. These two write through
  the same buffer as `print`, so their output stays in order with it. Its
  `writeAll(bytes)` writes all the bytes, continuing where a write was
  cut short.

A function that reads or writes without knowing the source or destination
takes a `&var dyn io::Read` or a `&var dyn io::Write`. `io::copy(from, to)`
writes everything it reads from one to the other, as the bytes arrive,
and returns how many bytes it copied:

```wip,run
import std::fs
import std::io

/// How many bytes are left to read, whatever they are read from.
fn counted(from: &var dyn io::Read): i64 = {
    var room = [0 as u8; 4]
    var total = 0
    while true {
        val got = from.read(room).unwrap()
        if got == 0 then
            break

        total += got
    }
    return total
}

fn main() = {
    val dir = fs::TempDir::new().unwrap()
    var first = fs::File::create(dir.join("first")).unwrap()
    assert(first.writeAll([1 as u8, 2, 3, 4, 5, 6, 7]).isOk())
    var from = fs::File::open(dir.join("first")).unwrap()
    var to = fs::File::create(dir.join("second")).unwrap()
    assert(io::copy(from, to) == 7)
    var again = fs::File::open(dir.join("second")).unwrap()
    assert(counted(again) == 7)
    var out = io::stdout()
    assert(out.writeAll("done\n").isOk())
}
```

`std::fs` also creates, moves and removes paths:

- `makeDirs` creates a directory and every missing directory above it. A
  directory that already exists is not an error.
- `removeDir` removes an empty directory, and `removeAll` removes a
  directory and everything in it, or a file.
- `rename` moves a path within its filesystem.
- `copy` copies a file's bytes and permission bits to another file, and
  returns how many bytes it copied.
- `makeLink(target, at)` creates a symbolic link. `removeAll` removes a
  link without removing what it points to.
- `makeHardLink(target, at)` makes `at` another name for the file at
  `target`, on the same filesystem. The file remains while either name
  exists.

`writeFile` writes text as the whole content of a file, and `writeBytes`
writes bytes that need not be text. Each creates the file, or empties it
first.

A file that must never be seen half written, such as a save or a
document, should be replaced with `replaceFile` or `replaceBytes` instead.
These write the new file next to the old one, flush it to the disk, and
rename it into place in one step. Whoever opens the file, including a
program started after a crash, finds either the old version or the new
one. The new file keeps the old one's permission bits. If the path is a
symbolic link, the file the link points to is replaced and the link is
kept.

A `TempDir` is a new directory among the system's temporary files, named
after the program and readable only by its owner. It is removed, with
everything in it, when the value is dropped. `temporaryRoot()` returns
where such directories are created: `$TMPDIR` or `/tmp` on Unix, and on
Windows the directory `GetTempPath` returns, which is `%TEMP%`'s:

```wip,run
import std::fs

fn main() = {
    val dir = fs::TempDir::new().unwrap()
    val picture = dir.join("picture")
    assert(fs::writeBytes(picture, [0 as u8, 255, 0]).isOk())
    assert(fs::readBytes(picture).unwrap().len() == 3)

    val save = dir.join("save.json")
    assert(fs::replaceFile(save, "{\"coins\": 1}").isOk())
    assert(fs::replaceFile(save, "{\"coins\": 2}").isOk())
    assert(fs::readFile(save) == String::of("{\"coins\": 2}"))
    assert(fs::readDir(dir.path).unwrap().len() == 2) // nothing left beside
    assert(dir.path.startsWith(fs::temporaryRoot().trimEndMatches("/")))
}
```

`std::process` reports facts about the program itself:

- `currentDir()`, its working directory, and `setCurrentDir(path)`, which
  changes it;
- `executable()`, the absolute path of the file it was started from;
- `besideProgram(path)`, the location of `path` next to that file. That
  is where the files a package lists with `@files` are placed, and each
  package's code finds its own with `package::besideProgram`
  ([page 12](12-tools.md)). `process::besideProgram` is for files next to
  the program that no package lists.
- `id()`, its process ID.

`std::io` tells whether a stream is a terminal, `io::isTerminal(.Output)`,
which is how a program decides whether to color its output:

```wip,run
import std::fs
import std::io
import std::path
import std::process

fn main() = {
    val root = "target/docs-\(process::id())"
    assert(fs::makeDirs("\(root)/a/b").isOk())
    assert(fs::writeFile("\(root)/a/b/note", "hi").isOk())
    assert(fs::copy("\(root)/a/b/note", "\(root)/copy") == 2)
    assert(fs::rename("\(root)/copy", "\(root)/moved").isOk())
    assert(fs::setModified("\(root)/moved", 1_700_000_000, 0).isOk())
    assert(fs::meta("\(root)/moved").unwrap().modified == 1_700_000_000)
    assert(fs::makeLink("a", "\(root)/link").isOk())
    assert(fs::readFile("\(root)/link/b/note") == String::of("hi"))
    assert(fs::makeHardLink("\(root)/moved", "\(root)/again").isOk())
    assert(fs::removeFile("\(root)/moved").isOk())
    assert(fs::readFile("\(root)/again") == String::of("hi"))
    assert(fs::removeAll(root).isOk() && !fs::exists(root))
    assert(process::executable().isOk())
    assert(path::name(process::besideProgram("levels")) == "levels")
    val colour = io::isTerminal(.Output)
    assert(colour || !colour)
}
```

`std::path` takes paths apart and builds them, as text. A path is a `str`
of names separated by `/`, which is what `std::fs` accepts. Nothing in
`std::path` reads the disk.

- `clean` normalizes a path, resolving `.`, `..` and doubled `/`s from the
  text alone. So a `..` after a link is taken as the parent of the link's
  name, whereas `fs::realPath` would follow the link.
- `relative` returns a path relative to a directory it is inside, or
  nothing if it is not inside it.
- `withExtension` replaces a name's extension, or adds one.
- `root` returns what a path begins at: `/` on Unix, a drive's `C:\` or a
  share's `\\server\share\` on Windows, and nothing for a relative path.
- `join` puts the system's separator between two paths, and
  `joinAsWritten` uses the separator the directory is written with, so
  that a path a person typed as `game/levels` is echoed back as they wrote
  it.

On Windows, a path's names are separated by `\`, and a `/` is accepted as
a separator too. Some rules are Windows' own:

- `C:` alone is the drive's current directory. `clean` keeps a `..` that
  goes above it, and `C:\x` is not inside it.
- `isWithin` and `relative` compare names as Windows does, treating either
  separator as the other and ASCII letters as equal in either case.
- `join` places a name rooted by a `\` alone on the directory's drive.

```wip,run,unix
import std::path

fn main() = {
    assert(path::join("/a", "b") == "/a/b")
    assert(path::joinAsWritten("a/b", "c") == path::join("a/b", "c"))
    assert(path::root("/a/b") == "/" && path::root("a/b").isEmpty())
    assert(path::name("/a/b/c.tar.gz") == "c.tar.gz")
    assert(path::parent("/a/b/c.tar.gz") == "/a/b")
    assert(path::parent("c") == ".")
    assert(path::extension("c.tar.gz") == "gz")
    assert(path::extension(".bashrc").isNone())
    assert(path::stem("c.tar.gz") == "c.tar")
    assert(path::isWithin("/a/b", "/a") && !path::isWithin("/ab", "/a"))

    assert(path::clean("/a/./b//c/../d/") == "/a/b/d")
    assert(path::clean("../a/../../b") == "../../b")
    assert(path::relative("/a/b/c.txt", "/a") == "b/c.txt")
    assert(path::relative("/ab/c", "/a").isNone())
    assert(path::withExtension("a/b.wip", "o") == "a/b.o")
}
```

`path::matches(pattern, path)` tells whether a whole path matches a glob,
using the rules git uses for the patterns of a `.gitignore`:

- `*` matches any run of characters other than `/`.
- `?` matches one character other than `/`.
- `[…]` matches one character in a set, which may include ranges, and
  `[!…]` one character outside it.
- `**`, alone between `/`s or at either end, matches any number of whole
  directories, including none.
- `\` makes the next character match literally.

```wip,run
import std::path

fn main() = {
    assert(path::matches("*.wip", "main.wip"))
    assert(!path::matches("*.wip", "lang/main.wip"))
    assert(path::matches("**/*.wip", "lang/main.wip"))
    assert(path::matches("**/*.wip", "main.wip"))
    assert(path::matches("src/**/test_?.c", "src/a/b/test_1.c"))
    assert(path::matches("[!.]*", "shown"))
    assert(!path::matches("[!.]*", ".hidden"))
}
```

## Watching files: `std::watch`

A `Watcher` receives notifications from the system when the paths it
watches change, and tells you which ones changed when you ask:

- `watch(path)` watches a directory for files created, written, renamed
  or removed in it (but not deeper), or watches a file for changes to the
  file itself, including being written or replaced under its name, as an
  editor does when it saves.
- `changed()` returns each watched path that changed since you last asked,
  once, as you passed it to `watch`. It never waits.
- `pending()` tells whether `changed()` would return anything.
- `unwatch(path)` stops watching a path.
- `descriptor()` is ready to read while a change is waiting, for use with
  an event queue.

Writing a file produces many changes, and they are reported once or
twice, not once each. A change made a moment before a path was watched may
be reported too. The watcher uses FSEvents on a Mac, inotify on Linux and
`ReadDirectoryChangesW` on Windows. iOS does not let an app watch
anything, so there `Watcher::new()` returns `.Unsupported`:

```wip,run
import std::fs
import std::time::{Duration, Instant, sleep}
import std::watch::{Watcher}

fn main() = {
    val .Ok(var watcher) = Watcher::new() else return // iOS
    val dir = fs::TempDir::new().unwrap()
    assert(watcher.watch(dir.path).isOk())
    sleep(Duration::millis(200))
    watcher.changed() // what came just before
    assert(fs::writeFile(dir.join("level.txt"), "o..o").isOk())
    val began = Instant::now()
    while !watcher.pending() && began.elapsed() < Duration::seconds(5) do
        sleep(Duration::millis(10))

    assert(watcher.changed() == [dir.path.clone()].toVec())
}
```

## Running again: `std::rerun`

A program started by `wip run` can exit and ask to be rebuilt from its
source and run again with the same arguments. `rerun::now(kept)` writes
`kept` to the location `wip run` specified and exits with `RERUN`, which
is 75. The next run reads it back with `rerun::kept()`. What to keep and
how to encode it is up to the program: for example, a window's state as
JSON, so that after you edit the code you see it where you were.

If the new source does not build, `wip run` reports why and waits for a
file of the program to change. `rerun::offered()` tells whether `wip run`
started the program; a program started any other way cannot ask to be
rerun, and `kept()` returns nothing:

```wip,run
import std::io
import std::rerun

fn main() = {
    match rerun::kept() {
        .Some(text) => io::println("run again, handed \"\(text)\"")
        .None =>
            if rerun::offered() then rerun::now("the first run's")
            else io::println("run once")
    }
}
```

## The editor: `std::editor`

A program's tools, such as a window inspector or a game's level editor,
can take the user from what they show to the code that produced it.
`editor::show(at)` asks the editor that the user has open on the program
to show the location `at`, a `Location`.

It works by writing a request (the file as an absolute path, its line and
its column) into a directory that every `wip lsp` watches, the one
`requests()` returns. The language server that has checked a program
containing the file asks its editor to open the file there. If no editor
has the program open, nothing happens. A new request replaces the
program's previous one. A file the compiler received by a relative path is
made absolute from the directory the program runs in, so run the program
from the directory it was built in:

```wip
import std::editor

fn here(implicit at: Location): Location = at

fn main() = {
    if editor::show(here()) is .Err(why) then
        panic("the request cannot be written: \(why)")
}
```

## Embedded files: `std::embed`

`embed::bytes(path)` and `embed::text(path)` read a file when the program
is compiled. Its contents become a constant of the program, stored once in
read-only memory: a `&[u8]`, or a `str`, which must be valid UTF-8.

The path must be a string literal, relative to the directory of the module
that names it, and it may not leave the package. The compiler rejects a
`..` that goes past the package root, an absolute path, and a link that
leads out of the package.

You call these functions where a constant's value is computed at compile
time, in a top-level `val` or `assert`. A function then reads the file
through that constant, which stands for the bytes as a reference
parameter does: `FONT.len()`, `FONT[0]`, `FONT.toVec()`. A program built
this way carries its assets inside itself:

```wip,ignore
import std::embed

val FONT: &[u8] = embed::bytes("assets/font.png")
val HELP: str = embed::text("help.txt")

@comptime
val LEVELS: [Level; 12] = parseLevels(embed::text("levels.txt"))

assert(FONT.len() > 0)
```

`embed::textOr(path, otherwise)` reads a file that may not exist, such as
one a build writes next to a module with a commit or a date in it, which a
copy of the source does not have. If the file does not exist, the result
is `otherwise`, which must also be a string literal. Any other problem
with the path is rejected as `embed::text` rejects it:

```wip,ignore
import std::embed

val BUILT: str = embed::textOr("built.txt", "")
```

## What the target is

The compiler defines four constants that describe the machine the program
is being compiled for:

- `TARGET_OS` is `macos`, `linux`, `windows` or `ios`; the iOS simulator
  is `ios` too.
- `TARGET_ARCH` is `arm64` or `x86_64`.
- `TARGET_VENDOR` is `apple` on a Mac and on iOS, and empty elsewhere.
- `TARGET_FAMILY` is `windows` on Windows and `unix` on every other
  system.

Three more describe the build:

- `SANITIZER` is the sanitizer the build uses, `address` or `thread`, or
  empty if there is none.
- `DEBUG_BUILD` and `RELEASE_BUILD` tell whether it is a debug build or a
  release build (`--release`). Exactly one of them is true. Use them for
  what a library keeps for its developers, such as a tool or a check too
  slow to ship.

The compiler sets these three from its own options, and `--define` cannot
set any of them.

```wip,run
fn main() = {
    val separator = if TARGET_FAMILY == "windows" then "\\" else "/"
    assert(separator == "/" || TARGET_OS == "windows")
    assert(TARGET_VENDOR == "apple" || TARGET_OS != "macos")
    assert(TARGET_FAMILY == "unix" || TARGET_OS == "windows")
    assert(SANITIZER == "" || SANITIZER == "address" || SANITIZER == "thread")
    assert(DEBUG_BUILD != RELEASE_BUILD)
}
```

Use these constants where the difference is too small to be worth
splitting an item with `@target`. The compiler folds away the branch that
cannot be taken, but that branch must still compile. This is the opposite
trade-off to `@target`, and the reason both exist.
