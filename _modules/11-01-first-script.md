---
title: "Your first script"
order: 1
level: shell-scripts
summary: "The shebang line, making a script executable, how the kernel runs it, and when to pick another language."
topics: ["#!/bin/sh", "chmod +rx", "shebang"]
takeaways:
  - "A script is a text file of commands; the first line `#!/bin/sh` names the interpreter and must be the very first bytes."
  - "Give it `r` and `x` bits (`chmod +rx`), then run it as `./myscript`, by full path, or by name if its directory is in `PATH`."
  - "`/bin/sh` is not always bash (Debian and Ubuntu use `dash`), so use `#!/bin/bash` for `[[ ]]`, arrays or `source`."
  - "Shell suits gluing commands together; when a script grows long, switch to Python, Perl or awk and lint with `shellcheck`."
---

## A file full of commands

A **shell script** is a text file with shell commands in it. The shell reads the file line by line and runs each command, exactly as if you had typed it at the prompt.

```sh
#!/bin/sh
#
# Say what is about to happen, then do it
echo About to run ls.
ls
```

| Line | Meaning |
|---|---|
| `#!/bin/sh` | the **shebang**: which program runs this file. It must be the very first bytes of the file, no blank line or space before it |
| `# ...` | a comment. The shell ignores everything after `#` on a line |
| the rest | ordinary commands |

## Make it runnable

The script needs two permission bits: `x` so the kernel will start it, and `r` so the shell can read it (see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %})):

```
$ chmod +rx myscript     # everyone may read and run it
$ chmod 700 myscript     # only you
```

Then run it in one of three ways:

| Command | When |
|---|---|
| `./myscript` | the script is in the current directory |
| `/home/you/bin/myscript` | full path, from anywhere |
| `myscript` | its directory is in your [command path]({{ site.baseurl }}{% link _modules/02-09-path.md %}) |

## What the shebang does

When you start a file that begins with `#!`, the kernel reads the rest of that line and runs it as the interpreter, with your script's name as an argument:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 70" role="img" aria-label="You run ./myscript. The kernel reads the #!/bin/sh line and starts /bin/sh with ./myscript as its argument.">
    <defs><marker id="first-script-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 35H248" marker-end="url(#first-script-head)" />
    <path class="edge" d="M402 35H498" marker-end="url(#first-script-head)" />
    <text class="edge-label" x="200" y="25">you run</text>
    <text class="edge-label" x="450" y="25">#!/bin/sh</text>
    <g class="node node--muted"><rect x="1" y="15" width="150" height="40" rx="8" /><text x="76" y="35">./myscript</text></g>
    <g class="node node--call"><rect x="250" y="15" width="150" height="40" rx="8" /><text x="325" y="35">kernel</text></g>
    <g class="node node--proc"><rect x="500" y="15" width="198" height="40" rx="8" /><text x="599" y="35">/bin/sh ./myscript</text></g>
  </svg>
  <figcaption>Running a script really runs its interpreter, with the script as input</figcaption>
</figure>

So any interpreter works after `#!`:

| Shebang | Runs the file with |
|---|---|
| `#!/bin/sh` | the system's POSIX shell |
| `#!/bin/bash` | bash, when you use bash-only features |
| `#!/usr/bin/env python3` | the first `python3` in your `PATH` |

`env` is handy when an interpreter's location differs between systems. The catch: the first match in `PATH` may not be the one you want.

> **Note:** `/bin/sh` is not always bash. On Debian and Ubuntu it is `dash`, a smaller shell. If your script uses bash extras such as `[[ ]]`, arrays or `source`, start it with `#!/bin/bash`. The examples in this section stick to plain `sh` unless they say otherwise.

You can also skip the `x` bit and hand the file to a shell yourself: `sh myscript`. The shebang is then just a comment.

## When to use a script, and when not

Shell scripts shine at gluing commands and files together. They get painful fast at everything else:

| Good fit | Reach for Python, Perl or awk instead |
|---|---|
| running a few commands in order | picking strings apart |
| batch work on files: rename, copy, convert | lots of arithmetic |
| small wrappers with default options | complex data, databases |
| quick checks before a dangerous command | big programs with many functions |

Keep scripts short. If one grows long and convoluted, that is the sign to switch languages. A linter such as `shellcheck` catches most of the quoting mistakes the next modules warn about.

> **Key idea:** a script is a file of commands with a `#!` line that names its interpreter. Make it readable and executable, run it like any program, and keep it small.
