---
title: "Helper tools"
order: 10
level: shell-scripts
summary: "The small programs scripts lean on: basename, awk, sed, xargs, arithmetic with expr and $(( )), and exec."
topics: ["basename", "awk", "sed", "xargs"]
takeaways:
  - "`basename file .ext` strips the suffix, handy for renaming in a loop; `dirname` gives the directory part."
  - "`awk '{print $5}'` prints a field (`-F:` changes the separator); `sed 's/a/b/g'` edits the stream and never changes the file."
  - "Pair `find -print0` with `xargs -0`, or use `find -exec cmd {} +`; plain newline-separated names break on odd file names."
  - "Prefer `$(( ))` to `expr` for integer arithmetic."
  - "`exec cmd` replaces the shell with `cmd`, a clean last line for a wrapper script."
---

## At a glance

| Tool | Use it to |
|---|---|
| `basename` / `dirname` | cut a path down to the file name / to the directory |
| `awk` | pick fields out of lines |
| `sed` | edit a text stream: replace, delete lines |
| `xargs` | turn a list of names on stdin into command arguments |
| `expr`, `$(( ))` | do integer arithmetic |
| `exec` | replace the shell with another program |

## basename and dirname

```
$ basename /usr/local/bin/example
example
$ basename example.html .html
example
$ dirname /usr/local/bin/example
/usr/local/bin
```

The second form strips a suffix, which is handy in loops. Renaming every `.jpeg` file to `.jpg`:

```sh
#!/bin/sh
for f in *.jpeg; do
    [ -f "$f" ] || continue     # no match: the glob stays as "*.jpeg"
    b=$(basename "$f" .jpeg)
    mv -- "$f" "$b.jpg"
done
```

## awk

`awk` is a whole programming language, but most people use it for one thing: printing a field. Fields are separated by spaces and tabs by default.

```
$ ls -l | awk '{print $5}'
4096
220
```

That is the size column of `ls -l`. Use `-F:` for another separator: `awk -F: '{print $1}' /etc/passwd` lists user names.

## sed

`sed`, the stream editor, reads lines from a file or stdin, applies an edit and writes the result to stdout. The file itself is not changed.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>s</code><small>substitute</small></span>
    <span class="part part--plain"><code>/</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>:</code><small>pattern</small></span>
    <span class="part part--plain"><code>/</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>%</code><small>replacement</small></span>
    <span class="part part--plain"><code>/</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>g</code><small>every match</small></span>
  </div>
  <figcaption>Without g, only the first match on each line is replaced</figcaption>
</figure>

| Command | What it does |
|---|---|
| `sed 's/:/%/' /etc/passwd` | replace the first `:` on each line with `%` |
| `sed 's/:/%/g' /etc/passwd` | replace every `:` |
| `sed 3,6d /etc/passwd` | delete lines 3 to 6 |
| `sed '/^#/d' file` | delete lines matching a regular expression (here, comments) |

A command is an **address** (which lines; all if left out) followed by an **operation** (`s` replace, `d` delete, and many more). The pattern is a regular expression, as in `grep`.

## xargs

`xargs` reads names from standard input and runs a command with them as arguments, in as many batches as needed. It gets around "argument list too long" errors and pairs well with `find`:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 70" role="img" aria-label="find prints file names separated by NUL bytes. xargs -0 reads them and runs file with the names as arguments.">
    <defs><marker id="helper-tools-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 35H258" marker-end="url(#helper-tools-head)" />
    <path class="edge" d="M412 35H488" marker-end="url(#helper-tools-head)" />
    <text class="edge-label" x="215" y="25">names</text>
    <text class="edge-label" x="450" y="25">runs</text>
    <g class="node node--muted"><rect x="1" y="15" width="170" height="40" rx="8" /><text x="86" y="35">find ... -print0</text></g>
    <g class="node node--proc"><rect x="260" y="15" width="150" height="40" rx="8" /><text x="335" y="35">xargs -0</text></g>
    <g class="node node--ok"><rect x="490" y="15" width="208" height="40" rx="8" /><text x="594" y="35">file a.gif b.gif</text></g>
  </svg>
  <figcaption>-print0 and -0 separate names with a NUL byte, which no file name can contain</figcaption>
</figure>

```
$ find . -name '*.gif' -print0 | xargs -0 file
$ find . -name '*.gif' -exec file {} +
```

| Detail | Why |
|---|---|
| `-print0` with `-0` | plain newline-separated names break on spaces and newlines in names, a real security risk |
| `--` before file names | tells most programs "no more options", in case a name starts with `-` |
| `find -exec cmd {} +` | the same without `xargs`: `{}` becomes the names |
| `find -exec cmd {} \;` | runs `cmd` once per file: simple, but slow on many files |

## Arithmetic: expr and $(( ))

```
$ expr 1 + 2
3
$ expr 6 \* 7      # * must be escaped
42
$ echo $((6 * 7))
42
```

`expr` is a separate program, slow and clumsy. `$(( ))` is built into every POSIX shell and is the better choice: `n=$((n + 1))`. Both do integers only. If a script needs real math, that is a sign to switch to another language.

## exec

`exec cmd` replaces the shell process with `cmd` (it is the `exec()` system call from [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %})). There is no coming back: the script ends there. That makes it the clean last line of a wrapper script:

```sh
#!/bin/sh
export APP_ENV=production
exec /opt/app/bin/server "$@"
```

The server takes over the script's PID, so signals sent to it reach the server directly. Try `exec cat` in a spare terminal: when `cat` ends, the window closes, because the shell is gone.

> **Key idea:** a script is mostly glue between small tools. `basename` trims paths, `awk` picks fields, `sed` edits streams, `xargs` turns lists into arguments, `$(( ))` counts, and `exec` hands over the process.
