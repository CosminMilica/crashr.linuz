---
title: "Exit status"
order: 4
level: shell-scripts
summary: "Every command ends with a number: 0 for success, anything else for trouble. Read it with $? and set it with exit."
topics: ["$?", "exit", "set -e"]
takeaways:
  - "Every program ends with an exit code from 0 to 255; `0` is success and nonzero usually means failure."
  - "`$?` is overwritten by every command, `echo` included, so save it at once with `status=$?`."
  - "`126` means not executable, `127` command not found, and `128+N` killed by signal N (`130` after `Ctrl-C`)."
  - "Nonzero is not always an error: `grep` returns `1` for no match and `2` for a real error."
  - "`exit N` ends a script with code N; `set -eu` at the top stops on the first failure or unset variable."
---

## A number for the parent

When a program ends, it hands its parent an **exit code** (also called exit status or return value): a number from 0 to 255.

<figure class="flow" style="--w: 620px">
  <svg viewBox="0 0 620 130" role="img" aria-label="A command ends with exit code 0, which means success, or with a code from 1 to 255, which usually means failure. The shell stores the code in $?.">
    <defs><marker id="exit-status-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 58L308 32" marker-end="url(#exit-status-head)" />
    <path class="edge" d="M162 72L308 98" marker-end="url(#exit-status-head)" />
    <text class="edge-label" x="235" y="30">0</text>
    <text class="edge-label" x="235" y="114">1-255</text>
    <g class="node node--proc"><rect x="1" y="45" width="160" height="40" rx="8" /><text x="81" y="65">command</text></g>
    <g class="node node--ok"><rect x="310" y="10" width="308" height="40" rx="8" /><text x="464" y="30">success</text></g>
    <g class="node node--call"><rect x="310" y="80" width="308" height="40" rx="8" /><text x="464" y="100">failure (usually)</text></g>
  </svg>
  <figcaption>The shell keeps the last code in $?, and if, while, &amp;&amp; and || decide on it</figcaption>
</figure>

```
$ ls / > /dev/null
$ echo $?
0
$ ls /nonexistent > /dev/null
ls: cannot access '/nonexistent': No such file or directory
$ echo $?
2
```

Every command overwrites `$?`, `echo` included. Run `echo $?` twice and the second one prints `0`, the code of the first `echo`. If you need a code later, save it at once:

```sh
some_command
status=$?
```

## Codes worth knowing

| Code | Meaning |
|---|---|
| `0` | success |
| `1` | general failure |
| `2` | wrong usage (common, not a rule) |
| `126` | found the command, but it is not executable |
| `127` | command not found |
| `128+N` | killed by signal N, e.g. `130` after `Ctrl-C` (INT is 2) |

> **Note:** nonzero doesn't always mean failure. `grep` returns `0` when it finds a match, `1` when it doesn't and `2` on a real error. `diff` works the same way. The **EXIT STATUS** (or **DIAGNOSTICS**) section of a man page explains a program's codes.

## Ending a script

`exit` stops the script and sets its own exit code. Without a number, a script returns the code of its last command.

```sh
#!/bin/sh
if [ ! -f "$1" ]; then
    echo "$0: $1 is not a file" >&2
    exit 1
fi
wc -l "$1"
```

Use different nonzero codes if callers need to tell your errors apart.

## Stop on the first error

By default a script carries on after a failed command. Two options make it stricter:

| Option | Effect |
|---|---|
| `set -e` | exit as soon as a command fails (except where the code is tested, as in `if` or `&&`) |
| `set -u` | treat an unset variable as an error instead of an empty string |

Put `set -eu` near the top of small scripts that should never run on after an error.

> **Key idea:** 0 means success, nonzero usually means failure. `$?` holds the last code only until the next command, and `exit N` is how your script reports back.
