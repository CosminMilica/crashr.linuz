---
title: "First commands"
order: 2
level: shell-basics
summary: "The prompt, commands and arguments, cat, and the standard input and output streams."
topics: ["prompt", "cat", "stdin", "stdout"]
takeaways:
  - "In this course, commands start with `$` (type what follows); a `#` means run it as root, with `sudo`."
  - "A command is a program plus arguments, and arguments starting with a dash are usually options."
  - "`cat` prints files one after another, and with no file argument it reads standard input."
  - "`Ctrl-D` on an empty line ends input (EOF), while `Ctrl-C` stops the program."
  - "Every process gets stdin and stdout from the kernel, by default your terminal, and the shell can connect them elsewhere."
---

## The prompt

Open a terminal and you get a **prompt**, usually ending in `$`:

| Distribution | Prompt |
|---|---|
| Ubuntu | `name@host:path$` |
| Fedora | `[name@host path]$` |

`name` is your user, `host` the machine and `path` your current directory. In this course, commands start with `$` (type everything after it). Commands that start with `#` must run as root, so run them with `sudo` (see [sudo]({{ site.baseurl }}{% link _modules/02-20-sudo.md %})).

```
$ echo Hello there.
```

## Commands and arguments

A command is a **program** followed by **arguments** that tell it what to work on. Arguments that start with a dash (`-l`, `-a`) are usually **options** that change how the program behaves.

```
$ cat /etc/passwd
```

Here the program is `cat` and its only argument is `/etc/passwd`.

## cat

`cat` prints the contents of one or more files, one after the other (it con**cat**enates them), then exits:

```
$ cat file1 file2
```

## Standard input and output

Processes read from **input streams** and write to **output streams**. A stream can be connected to a file, a device, a terminal or another process.

Run `cat` with no arguments and type a few lines: it repeats each one. With no file to read, `cat` reads from **standard input** (stdin), which the kernel connects to your terminal. It writes to **standard output** (stdout), also connected to the terminal.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 70" role="img" aria-label="The terminal feeds cat through standard input, and cat writes back to the terminal through standard output.">
    <defs><marker id="io-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 35H268" marker-end="url(#io-head)" />
    <path class="edge" d="M370 35H508" marker-end="url(#io-head)" />
    <text class="edge-label" x="199" y="25">stdin</text>
    <text class="edge-label" x="439" y="25">stdout</text>
    <g class="node node--muted"><rect x="1" y="15" width="128" height="40" rx="8" /><text x="65" y="35">terminal</text></g>
    <g class="node node--proc"><rect x="270" y="15" width="98" height="40" rx="8" /><text x="319" y="35">cat</text></g>
    <g class="node node--muted"><rect x="510" y="15" width="128" height="40" rx="8" /><text x="574" y="35">terminal</text></g>
  </svg>
  <figcaption>Without a file argument, cat reads stdin and writes stdout</figcaption>
</figure>

| Keys | What they do |
|---|---|
| `Ctrl-D` on an empty line | ends standard input (EOF), which usually ends the program |
| `Ctrl-C` | stops the program, whatever it is doing |

Many commands work like `cat`: no input file means they read stdin. There is also a third stream, **standard error**, covered in [Redirection & pipes]({{ site.baseurl }}{% link _modules/02-14-redirection-and-pipes.md %}).

> **Key idea:** every process gets a standard input and a standard output from the kernel. By default both are your terminal, but the shell can connect them anywhere.
