# bookmarks

Generates an HTML page of bookmarks, or an RSS feed of them, from a text
file with one bookmark per line: `title | link | tags | note`.

```sh
wip run examples/bookmarks/main.wip examples/bookmarks/bookmarks.txt
wip run examples/bookmarks/main.wip -t "My links" -o links.html examples/bookmarks/bookmarks.txt
wip run examples/bookmarks/main.wip --rss https://example.com examples/bookmarks/bookmarks.txt
wip test examples/bookmarks/main.wip
```

What it demonstrates:

- **String literals take the type that is expected.** `page` and `item`
  return `Html`, so the literals inside them are `Html` too. Every value
  interpolated into them (a title, a link, a tag or a note, all read from
  the file) is escaped correctly for its position in the page, without
  any explicit escaping call. One title in `bookmarks.txt` contains `<`
  and `&`, and the page shows them exactly as written.
- **Links from untrusted input cannot run code.** One bookmark's link is
  `javascript:alert(document.cookie)`. Inside an `href`, its `:` is
  written as `%3A`, which turns it into a relative path instead of a
  script. `https:` and `mailto:` links are left as they are.
- **A page is assembled from pieces.** `item` is a function that returns
  `Html`, and the page inserts each item between tags as it is. The tags
  are links joined with `Html::joined(&tags, ", ")`. Backticks in a note
  become `<code>` elements, and the text around them is escaped.
- **A type annotation changes the meaning of a literal.** In
  `val link: Html = "<a ...>"`, the literal is HTML. Without the
  annotation it would be a `String`, plain text, and inserting it into
  the page would escape its tags, so they would appear on the page as
  text instead of being treated as markup.
- **`Xml` for the feed,** using the same kind of literals, escaped by XML's
  rules.
- **Command-line options and errors** with `std::args`, in the same way as
  in `wordcount`.
