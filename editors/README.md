# Editors

Wip supports Zed and Neovim. Both provide syntax highlighting, folding,
indentation and an outline for `.wip` files. They share one grammar,
[tree-sitter-wip](tree-sitter-wip), and the same queries, so they color
a program the same way.

Both editors also start Wip's language server, `wip lsp`, which gives
you:

- the errors and warnings `wip check` reports, as you type, including in
  unsaved files, with a fix where the diagnostic has one;
- formatting and an outline;
- hover information about a name, and go to definition;
- completion of fields, methods, a module's items and the names in scope;
- find references and rename;
- a call's signature while you type its arguments.

## The `wip` command

Both editors start the language server by running `wip lsp`, so `wip`
must be on the `PATH` that your editor sees. Install it as described in
[the README's "Install" section](../README.md#install), and check it
with `wip --version`. Zed takes its `PATH` from your shell, and Neovim
from the terminal it starts in, so set `PATH` in your shell's profile
rather than in a single terminal.

When the compiler changes in your checkout, rebuild it so that the
editors use the new version:

```sh
scripts/build.sh --release --out ~/wip
```

## Neovim

You need Neovim 0.10 or later, the `tree-sitter` command, and a C
compiler, which the plugin uses to compile the grammar.

### With LazyVim, or lazy.nvim

Add a plugin file, `~/.config/nvim/lua/plugins/wip.lua`:

```lua
return {
  {
    dir = "/path/to/wip-lang/editors/nvim",
    name = "wip",
    build = "./build.sh",
  },
}
```

On the first start, lazy.nvim runs `build.sh`, which compiles the grammar
to `editors/nvim/parser/wip.so`. After the grammar changes, run
`:Lazy build wip`.

### Without a plugin manager

Compile the grammar:

```sh
editors/nvim/build.sh
```

Then add the plugin to the runtime path in `init.lua`:

```lua
vim.opt.rtp:prepend("/path/to/wip-lang/editors/nvim")
```

### What a `.wip` buffer gets

- **Highlighting and folding** from the grammar, tabs four columns wide,
  and `// ` comments. With nvim-treesitter, which LazyVim includes, you
  also get indentation from the grammar.
- **The language server,** started for every Wip buffer. In LazyVim, the
  keys are `K` for hover, `gd` for go to definition, `gr` for references,
  `<leader>cr` for rename and `<leader>ca` for fixes. Completion and
  signature help appear as you type.
- **Formatting on save** through the language server, if your
  configuration formats through a language server, as LazyVim does.
  `vim.lsp.buf.format()` formats at any time. `:WipFmt` formats with
  `wip fmt` directly, with or without the server, and leaves a buffer
  that does not parse unchanged.

`:LspInfo` lists the `wip` client when the server is running, and
`:InspectTree` shows the grammar's syntax tree.

## Zed

In Zed, run **zed: install dev extension** from the command palette and
choose `editors/zed` in a clone of this repository. Zed downloads the
grammar from GitHub, at the commit named in `editors/zed/extension.toml`,
and builds it together with the extension's Rust part. That requires
Rust, installed with `rustup`. The extension finds `wip` on your shell's
`PATH`.

The extension sets up the layout that `wip fmt` uses: tabs, four columns
wide, and a guide at 100 columns. **editor: format** formats a file
through the language server. Zed formats on save only for the languages
listed in its settings, so add Wip to `~/.config/zed/settings.json`:

```json
"languages": {
    "Wip": {
        "format_on_save": "on",
        "formatter": "language_server"
    }
}
```

Zed does not format files on save when `autosave` is set to save after a
delay.

If something goes wrong, **zed: open log** shows the details.

While you work on the grammar, `editors/zed/dev.sh` creates a copy of the
extension in `target/zed-wip` that builds the grammar from this checkout,
at the last commit that changed it. Install that directory instead.
After you commit a change to the grammar, run the script again and
reinstall.

## Changing the grammar

Edit `tree-sitter-wip/grammar.js` or its queries. Never edit the copies
in `zed/` or `nvim/`. Then run:

```sh
scripts/tree-sitter.sh
```

The script regenerates the parser, runs the grammar's tests, parses every
`.wip` file in the repository, and copies the queries to both editors.
The gate, `scripts/verify.sh`, runs the same checks where `tree-sitter`
is installed. Commit the result, then set `rev` in `zed/extension.toml`
to that commit.
