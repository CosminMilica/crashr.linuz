---
title: "Quotes"
order: 2
level: shell-scripts
summary: "Why the shell changes your arguments, and how single quotes, double quotes and backslashes stop it."
topics: ["'...'", "\"...\"", "\\", "literals"]
takeaways:
  - "The shell expands variables and globs before the program runs, so `echo $100` prints `00`: it saw `$1` followed by `00`."
  - "Single quotes stop everything, double quotes still expand `$var` and `$(cmd)`, and a backslash protects only the next character."
  - "Everything inside one pair of quotes is a single argument, spaces included."
  - "Nothing can be escaped inside single quotes, so to get a literal `'` close the quotes, write `\\'`, and reopen them."
  - "Write `\"$var\"` by default; unquoted, `rm $file` on `my notes.txt` tries to remove two files."
---

## The shell rewrites your command first

Try to print a price:

```
$ echo $100
00
$ echo '$100'
$100
```

The first one fails because the shell saw `$1` (a variable, empty here) followed by `00`. Before any command runs, the shell:

1. expands variables, globs like `*` and other substitutions;
2. passes the result to the command as its arguments.

The program never sees what you typed, only what is left after step 1. That is why a command can work in one directory and break in another:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 120" role="img" aria-label="Unquoted, grep r.*t /etc/passwd becomes grep r.input r.output /etc/passwd when the current directory has files named r.input and r.output. Quoted as 'r.*t', grep receives the pattern r.*t unchanged.">
    <defs><marker id="quotes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M233 30H297" marker-end="url(#quotes-head)" />
    <path class="edge" d="M381 30H447" marker-end="url(#quotes-head)" />
    <path class="edge" d="M233 90H297" marker-end="url(#quotes-head)" />
    <path class="edge" d="M381 90H447" marker-end="url(#quotes-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="230" height="40" rx="8" /><text x="116" y="30">grep r.*t /etc/passwd</text></g>
    <g class="node node--proc"><rect x="299" y="10" width="80" height="40" rx="8" /><text x="339" y="30">shell</text></g>
    <g class="node node--call"><rect x="449" y="10" width="290" height="40" rx="8" /><text x="594" y="30">r.input r.output /etc/passwd</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="230" height="40" rx="8" /><text x="116" y="90">grep 'r.*t' /etc/passwd</text></g>
    <g class="node node--proc"><rect x="299" y="70" width="80" height="40" rx="8" /><text x="339" y="90">shell</text></g>
    <g class="node node--ok"><rect x="449" y="70" width="290" height="40" rx="8" /><text x="594" y="90">r.*t /etc/passwd</text></g>
  </svg>
  <figcaption>The glob matched two file names, so grep got the wrong pattern; quotes keep it intact</figcaption>
</figure>

A string the shell must leave alone is a **literal**. Quotes are how you make one. The usual suspects are `$`, `*`, `;`, spaces and quotes themselves (see [Special characters]({{ site.baseurl }}{% link _modules/02-10-special-characters.md %})).

## Three ways to quote

| Form | What still happens inside | Use it for |
|---|---|---|
| `'single'` | nothing at all | your first choice for any literal |
| `"double"` | `$var`, `$(cmd)`, `` ` `` and `\` still work | text with variables in it |
| `\x` | only the next character is literal | one odd character |

```
$ echo "No * here, but my home is $HOME"
No * here, but my home is /home/you
$ echo 'No * here, but my home is $HOME'
No * here, but my home is $HOME
```

Whatever is inside one pair of quotes, spaces included, becomes **one argument**. `a b c` is three arguments, `a "b c"` is two. So `grep 'r.*t /etc/passwd'` gives grep a single pattern and no file to read.

## Quoting a single quote

Nothing can escape inside single quotes, not even a backslash. These work:

```
$ echo I don\'t mind.
$ echo "I don't mind."
```

For a string that must stay fully literal, use this recipe: replace each `'` with `'\''`, then wrap the whole thing in single quotes.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>'this isn'</code><small>quoted</small></span>
    <span class="part part--2"><code>\'</code><small>one literal '</small></span>
    <span class="part part--1"><code>'t a slash: \'</code><small>quoted again</small></span>
  </div>
  <figcaption>Close the quotes, add an escaped quote, open them again. The shell glues the pieces into one argument</figcaption>
</figure>

```
$ echo 'this isn'\''t a slash: \'
this isn't a slash: \
```

## In scripts: quote your variables

A variable that holds spaces or glob characters is split and expanded again when it is not quoted:

```sh
#!/bin/sh
file="my notes.txt"
rm $file      # tries to remove "my" and "notes.txt"
rm "$file"    # removes "my notes.txt"
```

Write `"$var"` by default. Leave the quotes off only when you really want the value split into words.

> **Note:** for long blocks of text full of quotes and variables, a [here document]({{ site.baseurl }}{% link _modules/11-09-heredocs.md %}) is easier to read than many quoted `echo` lines.

> **Key idea:** the shell expands your command before the program sees it. Single quotes stop everything, double quotes let `$` through, and `"$var"` keeps a value in one piece.
