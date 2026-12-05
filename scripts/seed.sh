#!/bin/bash
# Makes the seeds, `bootstrap/<system>/`, which `scripts/bootstrap.sh`
# builds a `wip` from with `clang` alone: for each system, the compiler as
# LLVM bitcode, `wip.bc.gz`, and the libraries it links, `link.txt`.
#
#   scripts/seed.sh [--with WIP] [--only SYSTEM]
#
# Run on a Mac with Apple silicon: it makes the Mac's seed here, and the
# Linux ones in the guests `scripts/linux.sh` starts, arm64 and x86-64, the
# second through Rosetta and slow; and Windows', `windows-arm64` and
# `windows-x86_64`, here too, since any system writes the bitcode of
# another's compiler. `--only` makes
# one system's seed alone, as one is added: the others are left as they
# are. In each, the compiler is built from
# `compiler/` by the `wip` there — `--with` here, where it is given one,
# and otherwise, and in the guests, the one that system's seed builds — and
# that compiler writes its own bitcode, a release build without debug
# information, which a seed has no use for: in parts, as a release build
# is, and as `clang-15` reads it, `WIP_LLVM_LIFETIMES=sized`, whatever
# `clang` is there. The three are then joined each into one module by `llvm-link-15` and
# optimised for size by `clang-15`, the oldest `clang` Wip builds with, in
# the arm64 guest: LLVM reads bitcode older versions wrote, so every `clang`
# it supports reads a seed, on every system.
#
# A seed is made again only when the compiler's source uses what the seed's
# compiler cannot compile; the commit that changes it says which commit's
# compiler it is. Inside a guest it is run with `--step`, which it gives
# itself.
set -euo pipefail
cd "$(dirname "$0")/.."

with=""
step=""
only=""
while [ $# -gt 0 ]; do
    case $1 in
    --with)
        with=$2
        shift
        ;;
    --step)
        step=$2
        shift
        ;;
    --only)
        only=$2
        shift
        ;;
    *)
        echo "usage: scripts/seed.sh [--with WIP]" >&2
        exit 2
        ;;
    esac
    shift
done

# The seeds are built from the working tree, and the last line names HEAD
# as their compiler: a tree with changes would make seeds of a compiler no
# commit holds. What it writes, `bootstrap/`, may differ, as a run of one
# system after another's leaves it. A guest's step is the run that checked.
if [ -z "$step" ] && [ -n "$(git status --porcelain --untracked-files=no -- . ':!bootstrap')" ]; then
    echo "error: the working tree has changes the seeds would be built from, and HEAD would be named for; commit them first" >&2
    exit 1
fi

# The system a seed is for, as `bootstrap/` names it.
system() {
    case "$(uname -s)-$(uname -m)" in
    Darwin-arm64) echo macos-arm64 ;;
    Linux-aarch64 | Linux-arm64) echo linux-arm64 ;;
    Linux-x86_64) echo linux-x86_64 ;;
    *)
        echo "error: no seed is made for $(uname -s) on $(uname -m)" >&2
        exit 2
        ;;
    esac
}

raw=target/seed

# This system's compiler as bitcode, unoptimised, and the libraries it
# links: its parts in `raw/<system>/`, `wip.bc` and `wip.1.bc` on, and
# `raw/<system>.link`. The compiler is built from the source by `$with`, or
# the seed's compiler, through a C compiler that writes down how it is
# called, so that what the link names past its objects is known: the last
# call is the compiler's own link.
make_raw() {
    local name out log
    name=$(system)
    out=$(mktemp -d)
    log="$out/calls.txt"
    printf '#!/bin/sh\necho "$*" >> "%s"\nexec %s "$@"\n' "$log" "${CC:-cc}" >"$out/cc.sh"
    chmod +x "$out/cc.sh"
    CC="$out/cc.sh" WIP_CACHE_DIR="$out/cache" scripts/build.sh --release ${with:+--with "$with"} --out "$out/stage"
    mkdir -p "$raw/$name"
    WIP_LLVM_LIFETIMES=sized WIP_HOME="$PWD" "$out/stage/bin/wip" build --release --no-debug-info --emit llvm-bc \
        compiler/main.wip -o "$raw/$name/wip.bc"
    # The link is the last call: past `-o <program>` and the objects, the
    # libraries and frameworks, one a line; not what the linker is told to do
    # with them, `-Wl,…`, such as a release build's stripping, which linking
    # a seed has no need of.
    tail -1 "$log" | tr ' ' '\n' | awk '
        skip { skip = 0; next }
        $0 == "-o" { skip = 1; next }
        /\.o$/ || /^-Wl,/ || $0 == "" { next }
        $0 == "-framework" { framework = 1; next }
        framework { print "-framework " $0; framework = 0; next }
        { print }' >"$raw/$name.link"
    rm -rf "$out"
    echo "$name: $(du -ch "$raw/$name"/*.bc | tail -1 | cut -f1) of bitcode, $(ls "$raw/$name" | wc -l | tr -d ' ') parts"
}

# Windows' compiler as bitcode, made here — any system writes another's —
# and what its link takes past its objects, which `--emit objects` lists:
# each library, and Clang's runtime, which Microsoft's linker is not given
# by itself. Stage A links without the manifest, which stage B, built by
# `wip`, has. The `wip` built here writes either processor's.
make_windows_raw() {
    local name=$1 out
    out=$(mktemp -d)
    WIP_CACHE_DIR="$out/cache" scripts/build.sh --release ${with:+--with "$with"} --out "$out/stage"
    mkdir -p "$raw/$name"
    WIP_LLVM_LIFETIMES=sized WIP_HOME="$PWD" "$out/stage/bin/wip" build --release --no-debug-info --emit llvm-bc \
        --target "$name" compiler/main.wip -o "$raw/$name/wip.bc"
    WIP_HOME="$PWD" "$out/stage/bin/wip" build --release --target "$name" --emit objects \
        compiler/main.wip -o "$out/objects"
    awk '$1 == "library" { print "-l" $2 } $1 == "runtime" { print "--rtlib=" $2 }' \
        "$out/objects/link.txt" >"$raw/$name.link"
    rm -rf "$out"
    echo "$name: $(du -ch "$raw/$name"/*.bc | tail -1 | cut -f1) of bitcode, $(ls "$raw/$name" | wc -l | tr -d ' ') parts"
}

# Every raw seed's parts joined into one module by llvm-link-15, in their
# order — a copy a part holds of another's function gives way to the
# definition — optimised for size by clang-15 and compressed, into
# `bootstrap/<system>/`.
optimise() {
    if ! command -v clang-15 >/dev/null || ! command -v llvm-link-15 >/dev/null; then
        mkdir -p /work/apt/partial
        { apt-get update -qq && apt-get install -y -qq -o Dir::Cache::Archives=/work/apt clang-15 llvm-15; } >/dev/null
    fi
    local dir name parts i
    for dir in "$raw"/*/; do
        name=$(basename "$dir")
        parts=("$dir/wip.bc")
        i=1
        while [ -f "$dir/wip.$i.bc" ]; do
            parts+=("$dir/wip.$i.bc")
            i=$((i + 1))
        done
        llvm-link-15 "${parts[@]}" -o "$raw/$name.bc"
        mkdir -p "bootstrap/$name"
        # Optimised for the system it is for, whose C library it may call:
        # not as Linux's, which has `bcmp` where Microsoft's has not.
        local target=()
        case "$name" in
        windows-arm64) target=(--target=aarch64-pc-windows-msvc) ;;
        windows-x86_64) target=(--target=x86_64-pc-windows-msvc) ;;
        esac
        clang-15 ${target[@]+"${target[@]}"} -Oz -c -emit-llvm -Wno-override-module "$raw/$name.bc" -o "$raw/$name.oz.bc"
        gzip -9 -n -c "$raw/$name.oz.bc" >"bootstrap/$name/wip.bc.gz"
        cp "$raw/$name.link" "bootstrap/$name/link.txt"
        echo "$name: $(du -h "bootstrap/$name/wip.bc.gz" | cut -f1) gzipped"
    done
}

case "$step" in
raw)
    make_raw
    exit 0
    ;;
optimise)
    optimise
    exit 0
    ;;
"") ;;
*)
    echo "error: no step \`$step\`" >&2
    exit 2
    ;;
esac

if [ "$(system)" != macos-arm64 ]; then
    echo "error: the seeds are made from a Mac with Apple silicon, which starts the Linux guests" >&2
    exit 2
fi
rm -rf "$raw"
case "$only" in
"")
    make_raw
    make_windows_raw windows-arm64
    make_windows_raw windows-x86_64
    WIP_LINUX_RUN=scripts/seed.sh scripts/linux.sh --step raw
    WIP_LINUX_RUN=scripts/seed.sh WIP_LINUX_ARCH=amd64 scripts/linux.sh --step raw
    ;;
macos-arm64) make_raw ;;
windows-arm64 | windows-x86_64) make_windows_raw "$only" ;;
linux-arm64) WIP_LINUX_RUN=scripts/seed.sh scripts/linux.sh --step raw ;;
linux-x86_64) WIP_LINUX_RUN=scripts/seed.sh WIP_LINUX_ARCH=amd64 scripts/linux.sh --step raw ;;
*)
    echo "error: no seed is made for \`$only\`" >&2
    exit 2
    ;;
esac
WIP_LINUX_RUN=scripts/seed.sh scripts/linux.sh --step optimise
echo "the seeds are in bootstrap/, made by the compiler of $(git --no-pager rev-parse --short=12 HEAD)"
