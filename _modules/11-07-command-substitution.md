---
title: "$(command)"
order: 7
level: shell-scripts
summary: "Command substitution: use one command's output as arguments to another, or store it in a variable."
topics: ["$(...)", "backticks", "VAR=$(cmd)"]
takeaways:
  - "`$(cmd)` runs the command first and pastes its standard output into the command line; store it with `today=$(date +%F)`."
  - "Trailing newlines are dropped, and `\"$(cmd)\"` keeps the output as one word while unquoted output is split and globbed."
  - "It nests (`$(basename \"$(pwd)\")`); prefer it to backticks, which are hard to nest and misread."
  - "Use `for f in *`, not `for f in $(ls)`, and `find -exec cmd {} +` rather than `cmd $(find ...)`."
---

## Output back into the command line

Put a command inside `$( )` and the shell runs it first, then pastes its standard output into the command line in its place:

```
$ mkdir "backup-$(date +%F)"
$ ls -d backup-*
backup-2026-12-21
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 70" role="img" aria-label="The shell runs date +%F, which prints 2026-12-21. The shell pastes that text into the outer command, which becomes mkdir backup-2026-12-21.">
    <defs><marker id="cmdsub-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 35H218" marker-end="url(#cmdsub-head)" />
    <path class="edge" d="M352 35H448" marker-end="url(#cmdsub-head)" />
    <text class="edge-label" x="170" y="25">stdout</text>
    <text class="edge-label" x="400" y="25">pasted in</text>
    <g class="node node--proc"><rect x="1" y="15" width="120" height="40" rx="8" /><text x="61" y="35">date +%F</text></g>
    <g class="node node--muted"><rect x="220" y="15" width="130" height="40" rx="8" /><text x="285" y="35">2026-12-21</text></g>
    <g class="node node--ok"><rect x="450" y="15" width="248" height="40" rx="8" /><text x="574" y="35">mkdir backup-2026-12-21</text></g>
  </svg>
  <figcaption>The inner command runs first; the outer command only ever sees its output</figcaption>
</figure>

Store the result in a variable to use it more than once:

```sh
#!/bin/sh
today=$(date +%F)
host=$(hostname)
echo "Report for $host on $today"
```

## The rules

| Rule | Detail |
|---|---|
| trailing newlines are dropped | `$(cat file)` loses the final newline(s), nothing else |
| quote it like a variable | `"$(cmd)"` keeps spaces; unquoted, the output is split into words and globs expand |
| pipes and quotes work inside | <code>$(grep ^flags /proc/cpuinfo &#124; head -n 1)</code> |
| it nests | `$(basename "$(pwd)")` |

The old form uses backticks: `` `date +%F` ``. You will meet it in many scripts. It does the same thing, but it is hard to nest and easy to misread, so write `$( )` in new code.

## A bigger example

Split the output into words on purpose (no quotes) and loop over them with [case]({{ site.baseurl }}{% link _modules/11-05-if-and-case.md %}):

```sh
#!/bin/sh
flags=$(grep -m 1 '^flags' /proc/cpuinfo | sed 's/.*://')
for f in $flags; do
    case "$f" in
        fpu)  echo "$f: floating point unit" ;;
        sse2) echo "$f: SSE2 instructions" ;;
        vmx)  echo "$f: Intel virtualization" ;;
    esac
done
```

## Don't overdo it

| Instead of | Use |
|---|---|
| `for f in $(ls)` | `for f in *`: faster, and safe with spaces in names |
| `cmd $(find ...)` on many files | `find ... -exec cmd {} +` or <code>find ... -print0 &#124; xargs -0 cmd</code> (see [Helper tools]({{ site.baseurl }}{% link _modules/11-10-helper-tools.md %})) |

> **Key idea:** `$(cmd)` replaces itself with the output of `cmd`. Quote it as `"$(cmd)"` unless you want the words split, and prefer it to backticks.
