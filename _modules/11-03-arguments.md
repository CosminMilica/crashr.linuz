---
title: "Script arguments"
order: 3
level: shell-scripts
summary: "The special variables a script gets for free: $1, $#, \"$@\", $0, $$ and $?, plus shift."
topics: ["$1", "$#", "\"$@\"", "shift"]
takeaways:
  - "`$1`, `$2`... hold the arguments (`${10}` from the tenth), `$#` counts them and `$0` is the script name as called."
  - "`shift` drops `$1` and moves the rest down, so `while [ $# -gt 0 ]` walks any number of arguments."
  - "Always write `\"$@\"` to pass arguments on: quoted, an argument with a space stays one argument."
  - "Put `$0` in error messages and send them to standard error with `>&2`."
  - "`$$` is the shell PID and `$?` is the last exit code."
---

## What a script gets for free

Besides your own [variables]({{ site.baseurl }}{% link _modules/02-08-variables.md %}), every script has a set of **special variables** that the shell fills in. You can read them, but you can't assign to them.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>./pshow</code><small>$0</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>one</code><small>$1</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>two</code><small>$2</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>three</code><small>$3</small></span>
  </div>
  <figcaption>Here $# is 3, and "$@" stands for one, two and three</figcaption>
</figure>

| Variable | Holds |
|---|---|
| `$1`, `$2`, ... | the arguments, one by one. Use `${10}` from the tenth on |
| `$#` | how many arguments there are |
| `"$@"` | all arguments, each kept as a separate word |
| `$0` | the script's name, as it was called |
| `$$` | the process ID of the shell running the script |
| `$?` | the exit code of the last command (see [Exit status]({{ site.baseurl }}{% link _modules/11-04-exit-status.md %})) |

## $1, $2 and shift

```sh
#!/bin/sh
echo "First: $1"
echo "Third: $3"
```

```
$ ./pshow one two three
First: one
Third: three
```

The `shift` builtin drops `$1` and moves everything down: `$2` becomes `$1`, `$3` becomes `$2`, and `$#` goes down by one. Combined with `$#`, it lets you walk through any number of arguments:

```sh
#!/bin/sh
while [ $# -gt 0 ]; do
    echo "Argument: $1"
    shift
done
```

The loop stops when `$#` reaches 0; at that point `$1` is empty. Loops and `[` come in [if and case]({{ site.baseurl }}{% link _modules/11-05-if-and-case.md %}) and [Loops]({{ site.baseurl }}{% link _modules/11-06-loops.md %}).

## "$@": pass everything along

`"$@"` is how a wrapper script hands its arguments to another command. Always quote it: quoted, an argument with a space stays one argument.

```sh
#!/bin/sh
# show each argument between brackets
for arg in "$@"; do
    echo "[$arg]"
done
```

```
$ ./args "a b" c
[a b]
[c]
```

Without the quotes, `$@` splits `a b` into two arguments. A typical wrapper fixes a few options and lets you add more:

```sh
#!/bin/sh
gs -q -dBATCH -dNOPAUSE -dSAFER \
   -sOutputFile=- -sDEVICE=pnmraw "$@"
```

A backslash at the very end of a line continues the command on the next line.

## $0: name yourself in errors

Put `$0` in error messages so the user knows which script complained, and send them to standard error with `>&2` (short for `1>&2`, "stream 1 goes where stream 2 goes"; see [Redirection & pipes]({{ site.baseurl }}{% link _modules/02-14-redirection-and-pipes.md %})):

```sh
echo "$0: bad option $1" >&2
```

## $$ and $?

- `$$` is the shell's PID. It is unique while the script runs, so old scripts put it in temporary file names. [Temp files]({{ site.baseurl }}{% link _modules/11-08-temp-files.md %}) shows a safer way.
- `$?` is the exit code of the command that just ran. It gets its own module next.

> **Note:** a dense line full of `$`, quotes and brackets is easier to read piece by piece. Find each special variable first, then the quotes around it.

> **Key idea:** `$1`... are the arguments, `$#` counts them, `"$@"` passes them all on unchanged, and `$0` names the script. Quote them like any other variable.
