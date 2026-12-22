---
title: "Throwaway shells"
order: 11
level: shell-scripts
summary: "Subshells: run a few commands with a changed directory or environment, and lose the changes when they finish."
topics: ["( )", "subshell", "VAR=x cmd"]
takeaways:
  - "Commands in `( )` run in a subshell, so `(cd /tmp; ls)` leaves your directory and variables untouched."
  - "`VAR=value cmd` sets a variable for that one command only, with no subshell at all."
  - "`tar cf - orig | (cd target && tar xvf -)` copies a tree; `&&` stops the unpack if `cd` fails."
  - "In bash and dash each pipeline part is a subshell, so a counter set in `cmd | while read ...` is lost afterwards."
---

## Changes that undo themselves

Sometimes you need a different directory or `PATH` for one or two commands only. Saving and restoring the old values works, but it is clumsy. Put the commands in **parentheses** instead: they run in a **subshell**, a new shell process that starts with a copy of the current shell's state.

```
$ pwd
/home/you
$ (cd /tmp; ls)
...
$ pwd
/home/you
```

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 70" role="img" aria-label="The shell in /home/you starts a subshell with a copy of its state. The subshell changes to /tmp and runs ls, then exits. The original shell is still in /home/you.">
    <defs><marker id="subshells-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 35H248" marker-end="url(#subshells-head)" />
    <path class="edge" d="M452 35H528" marker-end="url(#subshells-head)" />
    <text class="edge-label" x="210" y="25">copy</text>
    <text class="edge-label" x="490" y="25">exits</text>
    <g class="node node--proc"><rect x="1" y="15" width="170" height="40" rx="8" /><text x="86" y="35">shell in ~</text></g>
    <g class="node node--call"><rect x="250" y="15" width="200" height="40" rx="8" /><text x="350" y="35">(cd /tmp; ls)</text></g>
    <g class="node node--ok"><rect x="530" y="15" width="188" height="40" rx="8" /><text x="624" y="35">shell still in ~</text></g>
  </svg>
  <figcaption>Whatever the subshell changes dies with it</figcaption>
</figure>

| Form | Effect |
|---|---|
| `(cd dir; cmd)` | run `cmd` inside `dir`, stay where you are |
| `(PATH=/opt/odd/bin:$PATH; cmd)` | run `cmd` with an extra path entry |
| `PATH=/opt/odd/bin:$PATH cmd` | the same for a single command, without a subshell |
| `VAR=value cmd` | set an environment variable for `cmd` only |

The `VAR=value cmd` form is the shortest: the variable is in `cmd`'s [environment]({{ site.baseurl }}{% link _modules/02-08-variables.md %}) and nowhere else.

## Subshells in pipelines

A subshell can sit in a pipeline like any command. This copies a whole tree with owners and permissions, by packing it with `tar` on one side and unpacking it in another directory on the other:

```
$ tar cf - orig | (cd target && tar xvf -)
```

`-` means stdout for the first `tar` and stdin for the second (see [Archives]({{ site.baseurl }}{% link _modules/02-18-archives.md %})).

> **Note:** check this kind of command twice. `target` must exist and must not be `orig` or inside it. In a script: `[ -d target ] && [ ! orig -ef target ]` first. Using `&&` instead of `;` also stops the unpacking if `cd` fails.

## The pipeline trap

In bash and dash, each part of a pipeline runs in its own subshell. A variable set there is lost when the pipeline ends:

```sh
count=0
printf 'a\nb\n' | while read -r line; do count=$((count + 1)); done
echo "$count"     # prints 0, not 2
```

Feed the loop with a redirection instead (`done < file`), so it runs in the current shell. More on `read` in [Reading input]({{ site.baseurl }}{% link _modules/11-13-read.md %}).

> **Key idea:** `( )` runs commands in a copy of the shell, so directory and variable changes vanish when it ends. For a single command, `VAR=value cmd` does the same with less.
