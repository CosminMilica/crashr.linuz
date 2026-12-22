---
title: "Loops"
order: 6
level: shell-scripts
summary: "for walks through a list of words or files; while and until repeat as long as a command succeeds or fails."
topics: ["for", "while", "until", "break"]
takeaways:
  - "`for x in list; do ... done` runs once per word; use a glob like `*.txt` or `\"$@\"` to keep names with spaces intact."
  - "An unmatched glob stays literal, so guard with `[ -e \"$f\" ] || continue` as the first line of the body."
  - "`while` repeats as long as its command succeeds, `until` as long as it fails."
  - "`break` leaves the loop and `continue` skips to the next pass."
---

## for: one pass per word

The shell's `for` is a "for each" loop:

```sh
#!/bin/sh
for str in one two three four; do
    echo "$str"
done
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="for sets the variable to the next word in the list, runs the body between do and done, and goes back for the next word. When no words are left, the script continues after done.">
    <defs><marker id="loops-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M232 60H308" marker-end="url(#loops-head)" />
    <path class="edge" d="M410 40V20H116V38" marker-end="url(#loops-head)" />
    <path class="edge" d="M116 80V120H478" marker-end="url(#loops-head)" />
    <text class="edge-label" x="263" y="14">next word</text>
    <text class="edge-label" x="300" y="112">no words left</text>
    <g class="node node--proc"><rect x="1" y="40" width="230" height="40" rx="8" /><text x="116" y="60">str = next word</text></g>
    <g class="node node--proc"><rect x="310" y="40" width="200" height="40" rx="8" /><text x="410" y="60">do ... done</text></g>
    <g class="node node--ok"><rect x="480" y="100" width="218" height="40" rx="8" /><text x="589" y="120">after done</text></g>
  </svg>
  <figcaption>The body runs once for each word: one, two, three, four</figcaption>
</figure>

```
one
two
three
four
```

The list can be anything that expands to words. Most useful in practice is a glob, which keeps file names with spaces intact:

```sh
for f in *.txt; do
    echo "== $f"
    head -n 3 "$f"
done
for arg in "$@"; do echo "$arg"; done    # every argument
```

> **Note:** if a glob matches nothing, it stays as the literal text `*.txt` and the loop runs once on it. Guard with `[ -e "$f" ] || continue` as the first line of the body.

## while and until

`while` repeats as long as its command succeeds (exit code 0), just like `if` decides once. `until` is the opposite: it repeats as long as its command fails.

```sh
#!/bin/sh
n=3
while [ "$n" -gt 0 ]; do
    echo "$n..."
    n=$((n - 1))
done
echo "liftoff"
```

```sh
until ping -c 1 example.com > /dev/null 2>&1; do
    sleep 5                     # wait for the network
done
```

`$((n - 1))` is the shell's built-in arithmetic; see [Helper tools]({{ site.baseurl }}{% link _modules/11-10-helper-tools.md %}).

## Leaving early

| Command | Effect |
|---|---|
| `break` | leave the loop now, continue after `done` |
| `continue` | skip the rest of this pass, go to the next one |

> **Note:** if a script needs many `while` loops, counters and string juggling, a language like Python or awk will be shorter and safer.

> **Key idea:** `for` runs its body once per word in a list, usually file names or `"$@"`. `while` and `until` loop on exit codes, the same way `if` branches on them.
