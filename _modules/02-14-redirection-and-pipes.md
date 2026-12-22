---
title: "Redirection & pipes"
order: 14
level: shell-basics
summary: "Send output to files and other commands, and keep errors apart."
topics: [">", ">>", "|", "2>&1"]
takeaways:
  - "Every process has three streams: 0 is input, 1 is output, 2 is errors."
  - "`>` overwrites, `>>` appends, and `set -C` in bash makes `>` refuse to overwrite existing files."
  - "`cmd > f 2>&1` sends both stdout and stderr to `f`; read `&1` as wherever stream 1 is going."
  - "Redirecting stdout leaves error messages on the terminal, because they travel on stderr."
  - "A pipe `|` feeds one command's stdout into the next one's stdin, and you can chain as many as you like."
---

## Three streams

Every process starts with three streams, each with a number:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 140" role="img" aria-label="A command reads standard input, number 0, and writes standard output, number 1, and standard error, number 2.">
    <defs><marker id="std-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 70H248" marker-end="url(#std-head)" />
    <path class="edge" d="M392 62L478 32" marker-end="url(#std-head)" />
    <path class="edge" d="M392 78L478 108" marker-end="url(#std-head)" />
    <text class="edge-label" x="199" y="60">0</text>
    <text class="edge-label" x="430" y="38">1</text>
    <text class="edge-label" x="430" y="116">2</text>
    <g class="node node--muted"><rect x="1" y="50" width="148" height="40" rx="8" /><text x="75" y="70">stdin</text></g>
    <g class="node node--proc"><rect x="250" y="50" width="140" height="40" rx="8" /><text x="320" y="70">command</text></g>
    <g class="node node--muted"><rect x="480" y="10" width="158" height="40" rx="8" /><text x="559" y="30">stdout</text></g>
    <g class="node node--call"><rect x="480" y="90" width="158" height="40" rx="8" /><text x="559" y="110">stderr</text></g>
  </svg>
  <figcaption>stdout is for results, stderr for errors and diagnostics</figcaption>
</figure>

## Redirection cheat sheet

| Syntax | Effect |
|---|---|
| `cmd > file` | stdout to `file`, **overwriting** it |
| `cmd >> file` | stdout appended to `file` |
| <code>cmd1 &#124; cmd2</code> | stdout of `cmd1` into stdin of `cmd2` |
| `cmd 2> file` | stderr to `file` |
| `cmd > f 2> e` | stdout to `f`, stderr to `e` |
| `cmd > f 2>&1` | both stdout and stderr to `f` |
| `cmd < file` | `file` as stdin |

## Pipes

Chain as many commands as you like:

```
$ head /proc/cpuinfo | tr a-z A-Z
```

## Standard error

Redirect stdout and errors still reach the terminal, because they go to stderr:

```
$ ls /fffffffff > f
ls: cannot access /fffffffff: No such file or directory
```

`f` is empty; the message went to stderr. In `2>&1`, read `&1` as "wherever stream 1 is going".

> **Note:** `>` overwrites without asking. Run `set -C` in bash to make it refuse to overwrite existing files.

`<` is rarely needed, because most commands accept a file name: `head < /proc/cpuinfo` is the same as `head /proc/cpuinfo`.

> **Key idea:** 0 is input, 1 is output, 2 is errors. `>` and `|` move stream 1, `2>` moves stream 2.
