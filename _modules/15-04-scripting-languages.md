---
title: "Scripting languages"
order: 4
level: dev-tools
summary: "How the #! line starts an interpreter, and the scripting languages you meet on Linux: Python, Perl and more."
topics: ["#!", "python3", "perl", "env"]
takeaways:
  - "The kernel runs the program named on the `#!` line and passes it the script path, so many programs can act as interpreters."
  - "`#!/usr/bin/env python3` finds the first `python3` in `PATH`, so it also picks up a virtual environment."
  - "A wrong interpreter path gives `required file not found`; Linux passes everything after the path as one argument."
  - "Windows line endings turn the interpreter into `python3\\r`; fix the file with `dos2unix`."
  - "Use `python3 -m venv .venv` for extra packages, since a plain `pip install` into the system Python is refused."
---

## The #! line

Shell scripts are only one kind of script. Many system tools are now written in scripting languages such as Python or Perl, and all of them start the same way: with a **shebang** line naming the interpreter.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>#!</code><small>shebang</small></span>
    <span class="part part--1"><code>/usr/bin/env</code><small>interpreter path</small></span>
    <span class="part part--2"><code> python3</code><small>one argument</small></span>
  </div>
  <figcaption>The first line of a Python script that finds python3 through your PATH</figcaption>
</figure>

| First line | Runs |
|---|---|
| `#!/usr/bin/python3` | exactly that file |
| `#!/usr/bin/env python3` | the first `python3` in your [PATH]({{ site.baseurl }}{% link _modules/02-09-path.md %}), so it also picks up a virtual environment |

When you run an executable text file that starts with `#!`, the kernel starts the program named on that line instead, and passes it the script's path as an argument. The interpreter then reads the script file itself.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 80" role="img" aria-label="Running ./myscript goes to the kernel, which reads the #! line and runs /usr/bin/tail -2 ./myscript instead.">
    <defs><marker id="script-run-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M143 40H215" marker-end="url(#script-run-head)" />
    <path class="edge" d="M367 40H465" marker-end="url(#script-run-head)" />
    <text class="edge-label" x="179" y="30">run</text>
    <text class="edge-label" x="416" y="30">reads #!</text>
    <g class="node node--proc"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">./myscript</text></g>
    <g class="node node--call"><rect x="217" y="20" width="148" height="40" rx="8" /><text x="291" y="40">kernel</text></g>
    <g class="node node--ok"><rect x="467" y="20" width="272" height="40" rx="8" /><text x="603" y="40">/usr/bin/tail -2 ./myscript</text></g>
  </svg>
  <figcaption>The kernel swaps the script for its interpreter and hands it the script's path</figcaption>
</figure>

That means any program that reads a file can be an "interpreter". This is a working script:

```
#!/usr/bin/tail -2
This first line of text is skipped,
but tail prints this one
and this one as well.
```

```
$ chmod +x myscript
$ ./myscript
but tail prints this one
and this one as well.
```

(`chmod +x` makes the file executable, see [Permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}).)

## When the #! line fails

The most common script problem is a wrong interpreter path. If `tail` lived somewhere else, you would get:

```
$ ./myscript
bash: ./myscript: cannot execute: required file not found
```

Older versions of bash say `bad interpreter: No such file or directory` instead. Check the path with `command -v tail`.

| Problem | Why |
|---|---|
| wrong path | the interpreter isn't where the line says |
| more than one argument | Linux passes everything after the path as one single argument, spaces included. `#!/usr/bin/env -S cmd -a -b` splits it, if you really need to |
| Windows line endings | the interpreter becomes `python3\r`, which doesn't exist. Fix the file with `dos2unix` or `sed -i 's/\r$//'` |

## Python

**Python** is the most common scripting language on Linux: system tools, automation, data analysis, web applications. It has a handy interactive mode: run `python3` and type code at the `>>>` prompt.

| Fact | Detail |
|---|---|
| command | `python3`, usually `/usr/bin/python3` |
| `python` | may not exist at all. Python 2 is dead since 2020; on Debian and Ubuntu the `python-is-python3` package adds the old name |
| one-liners | `python3 -c 'print(2**10)'` |
| extra packages | install them in a virtual environment: `python3 -m venv .venv`, then `.venv/bin/pip install ...` |

> **Note:** current distributions refuse a plain `pip install` into the system Python ("externally-managed-environment"), so that pip can't break tools your distribution depends on. Use your package manager or a virtual environment.

## Perl

**Perl** is one of the oldest Unix scripting languages, and still installed almost everywhere because many system scripts need it. It shines at text processing, file conversion and quick one-liners:

```
$ perl -ne 'print if /error/i' app.log       # print matching lines
$ perl -pi -e 's/old/new/g' notes.txt        # edit a file in place
```

## Others you may meet

| Language | Command | Where you see it |
|---|---|---|
| PHP | `php` | dynamic web pages, some standalone scripts |
| Ruby | `ruby` | web applications, admin tools |
| JavaScript | `node` | in browsers; Node.js runs it on servers and for tooling |
| Emacs Lisp | inside `emacs` | extending the Emacs editor |
| MATLAB, Octave | `octave` | math and matrices; Octave is the free one |
| R | `R`, `Rscript` | statistics |
| Mathematica | | commercial math system |
| m4 | `m4` | a macro processor, mostly inside build systems |
| Tcl | `tclsh` | with the Tk GUI toolkit and the Expect automation tool |

> **Key idea:** a script is an executable text file whose `#!` line names its interpreter. The kernel runs that interpreter with the script's path; get the path right and pass at most one argument.
