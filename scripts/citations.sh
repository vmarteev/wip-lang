#!/bin/bash
# Checks that nothing published points at the documents that are not: a
# design record, an answer or a question by its number ("decision 0252",
# "answer 5"), a milestone of the plan ("plan M7"), a review or the plan by
# name, or a path to any of them. They are not published, so the pointer
# would point at nothing. A comment, a message or a document says why in
# words. Nor is a port named, a program of a checkout's own beside it,
# which `scripts/ports.txt` lists where the checkout has one, or
# `$WIP_PORTS`.
#
#   scripts/citations.sh [DIR]    check DIR, this repository by default
#
# It prints each line that points at one, and fails where there is any.
set -uo pipefail
ports=${WIP_PORTS:-$(cd "$(dirname "$0")" && pwd)/ports.txt}
cd "${1:-$(dirname "$0")/..}"

# What is published: in a checkout, every file git tracks, or would, but
# those `scripts/publish.sh` keeps here, its `private` list; elsewhere, as
# in the export publish.sh makes, every file. Never what a build or a tool
# leaves, nor this script, which names what it looks for.
private=()
if [ -f scripts/publish.sh ]; then
    while IFS= read -r path; do
        private+=("$path")
    done < <(sed -n '/^private=(/,/^)/{/^private=(/d;/^)/d;s/^ *//;p;}' scripts/publish.sh)
fi
if [ "$(git rev-parse --show-toplevel 2>/dev/null)" = "$(pwd -P)" ]; then
    all=$(git ls-files --cached --others --exclude-standard)
else
    all=$(find . -path ./.git -prune -o -type f -print | sed 's|^\./||')
fi
left='^(target|scripts/citations\.sh)(/|$)|(^|/)(node_modules|bench)/'
# An empty list, as in the export, is no paths: bash 3.2, a Mac's, takes
# `"${private[@]}"` of one as unset under `set -u`.
for path in ${private[@]+"${private[@]}"}; do
    left+="|^${path//./\\.}(/|\$)"
done
published=()
while IFS= read -r file; do
    [ -f "$file" ] && published+=("$file")
done < <(printf '%s\n' "$all" | grep -Ev "$left")
# Each pattern's lines, in every file published, each line with its file's
# name.
search() {
    printf '%s\0' ${published[@]+"${published[@]}"} | xargs -0 grep -HIn "$@" 2>/dev/null
}

# A record by its number. "Answers 1", what a function gives, is not one.
numbered='[Dd]ecisions?|[Aa]nswer|[Qq]uestions?'
# The rest, by name or by path.
named='plan M[0-9]|[Ss]yntax reviews?|syntax-review|[Pp]rototype plan|prototype-plan|code-quality|language-survey|design-review|game-findings|clay-findings|cardputer-findings|ui-findings|code-review-0|docs/(decisions|answers|roadmap)|[Rr]oadmap'

found=$(
    search -E "\\b($numbered) [0-9]+\\b|$named"
    # The word at the end of one line, and the number starting the next;
    # not a word that ends a sentence.
    search -A1 -E "\\b($numbered)[^A-Za-z0-9.]*\$" |
        grep -E '^[^:]+-[0-9]+-[^A-Za-z0-9]*[0-9]+\b'
    # A port by the name of its directory, `../name/…` in the list.
    if [ -f "$ports" ]; then
        names=$(sed -n 's|^\.\./\([^/ ]*\).*|\1|p' "$ports")
        [ -n "$names" ] && search -wF "$names"
    fi
)
if [ -n "$found" ]; then
    echo "$found"
    exit 1
fi
exit 0
