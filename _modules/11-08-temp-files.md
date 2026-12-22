---
title: "Temp files & trap"
order: 8
level: shell-scripts
summary: "Create safe temporary files with mktemp and remove them with trap, even when the script is interrupted."
topics: ["mktemp", "trap", "/tmp"]
takeaways:
  - "Make scratch files with `mktemp` (or `mktemp -d` for a directory) instead of guessable names built from `$$`."
  - "`mktemp` prints the new name, so catch it with `before=$(mktemp)` and use the variable everywhere."
  - "`Ctrl-C` skips a final `rm`; `trap 'rm -f \"$a\"' EXIT` runs the cleanup whenever the script ends."
  - "Add `trap 'exit 1' INT TERM` so signals become a normal exit and cleanup runs in every shell."
---

## Unique names with mktemp

A script sometimes needs a scratch file to hold output for a later command. The name must not clash with any other program's file. `$$` (the shell's PID) in the name is easy to guess and can be reused; `mktemp` is the safe way:

```
$ mktemp
/tmp/tmp.k3VqL9xa2c
$ mktemp /tmp/irq.XXXXXX
/tmp/irq.Q8fz1T
$ mktemp -d
/tmp/tmp.Wm0r8sB4Ye
```

| Form | What you get |
|---|---|
| `mktemp` | a new empty file under `/tmp`, private to you |
| `mktemp /tmp/name.XXXXXX` | the `X`s replaced with random characters |
| `mktemp -d` | a new empty directory instead |

`mktemp` creates the file and prints its name, so catch the name with [command substitution]({{ site.baseurl }}{% link _modules/11-07-command-substitution.md %}). This script shows which interrupt counters changed in two seconds:

```sh
#!/bin/sh
before=$(mktemp)
after=$(mktemp)
cat /proc/interrupts > "$before"
sleep 2
cat /proc/interrupts > "$after"
diff "$before" "$after"
rm -f "$before" "$after"
```

Keeping the names in variables means each one is written once and used everywhere.

## Clean up with trap

Press `Ctrl-C` during the `sleep` above and the last line never runs: two files stay behind in `/tmp`. `trap` sets a **handler**, commands the shell runs when a signal arrives or when the script exits:

```sh
#!/bin/sh
before=$(mktemp)
after=$(mktemp)
trap 'rm -f "$before" "$after"' EXIT
trap 'exit 1' INT TERM
# ... the rest as before, without the final rm
```

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="When you press Ctrl-C, the INT handler runs exit 1. Exiting, either that way or by reaching the end of the script, runs the EXIT handler, which removes the temporary files.">
    <defs><marker id="temp-files-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 40H248" marker-end="url(#temp-files-head)" />
    <path class="edge" d="M432 40H498" marker-end="url(#temp-files-head)" />
    <path class="edge" d="M76 60V110H609V62" marker-end="url(#temp-files-head)" />
    <text class="edge-label" x="200" y="30">Ctrl-C</text>
    <text class="edge-label" x="465" y="30">exit</text>
    <text class="edge-label" x="340" y="134">reaches the end</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">script runs</text></g>
    <g class="node node--call"><rect x="250" y="20" width="180" height="40" rx="8" /><text x="340" y="40">INT: exit 1</text></g>
    <g class="node node--ok"><rect x="500" y="20" width="218" height="40" rx="8" /><text x="609" y="40">EXIT: rm -f ...</text></g>
  </svg>
  <figcaption>Every way out goes through the EXIT handler, so the files are always removed</figcaption>
</figure>

| Part | Meaning |
|---|---|
| `trap 'cmds' EXIT` | run `cmds` whenever the script ends |
| `trap 'cmds' INT TERM` | run `cmds` on `Ctrl-C` (INT) or `kill` (TERM) |
| `exit` in a signal handler | needed: without it, the script carries on after the handler |
| single quotes around `cmds` | the variables are expanded when the handler runs, not when you set it |

> **Note:** some shells don't run the EXIT handler when a signal kills the script. The separate `trap 'exit 1' INT TERM` turns the signal into a normal exit, so cleanup happens in every shell.

> **Key idea:** make scratch files with `mktemp`, keep their names in variables, and register the cleanup with `trap` right after creating them.
