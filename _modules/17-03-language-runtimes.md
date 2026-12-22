---
title: "Language runtimes"
order: 3
level: virtualization
summary: "Per-application isolation: Python virtual environments, the JVM and other language-level sandboxes."
topics: ["venv", "VIRTUAL_ENV", "JVM"]
takeaways:
  - "Runtime virtualization isolates one program's language and packages, with no namespaces or cgroups: it stops clashes, not malware."
  - "`python3 -m venv dir` makes a private environment; sourcing `dir/bin/activate` puts its `bin` first in `PATH`."
  - "Running `dir/bin/python script.py` uses the venv without activating it, handy in scripts and services."
  - "Outside a venv `pip install` fails with `externally-managed-environment`: package manager for the system, venv for the rest."
---

## Virtual, one program at a time

The last kind of "virtual" doesn't move programs to another machine or into a box. It separates **one application's language environment** from everything else on the system.

The problem it solves: many programs on one system use the same language. Python, for example, runs parts of your distribution, with its own set of add-on packages. If your project needs a different version of one of those packages, installing it system-wide can break the distribution's tools.

| Flavor | What it gives you | Examples |
|---|---|---|
| **package environment** | a private set of libraries for one project | Python `venv`, Node's `node_modules` |
| **process virtual machine** | a virtual CPU that runs bytecode, the same on every OS | the Java virtual machine (JVM), .NET |

Neither involves the kernel: there are no namespaces and no cgroups. A venv protects you from package clashes, not from hostile code.

## Python virtual environments

Create an environment in a new directory:

```
$ python3 -m venv test-venv
$ ls test-venv
bin  include  lib  lib64  pyvenv.cfg
```

Activate it by **sourcing** the script, so it changes your current shell:

```
$ . test-venv/bin/activate
(test-venv) $ which python
/home/you/test-venv/bin/python
(test-venv) $ echo $VIRTUAL_ENV
/home/you/test-venv
(test-venv) $ pip install requests
(test-venv) $ deactivate
$
```

Activation only edits environment variables, and a program you run can't change its parent shell's variables (see [Variables]({{ site.baseurl }}{% link _modules/02-08-variables.md %})). It does three things:

| Change | Effect |
|---|---|
| puts `test-venv/bin` first in `PATH` | `python` and `pip` now mean the venv's copies (see [PATH]({{ site.baseurl }}{% link _modules/02-09-path.md %})) |
| sets `VIRTUAL_ENV` | tools can tell which environment is active |
| adds `(test-venv)` to the prompt | you can see it too |

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="When you type python with the venv active, the PATH search finds test-venv/bin/python first, and it imports packages from the venv's own lib directory. The system /usr/bin/python3 and its system packages come later in PATH and are skipped.">
    <defs><marker id="runtimes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 66L218 42" marker-end="url(#runtimes-head)" />
    <path class="edge" d="M122 84L218 108" marker-end="url(#runtimes-head)" />
    <path class="edge" d="M450 40H498" marker-end="url(#runtimes-head)" />
    <path class="edge" d="M450 110H498" marker-end="url(#runtimes-head)" />
    <text class="edge-label" x="160" y="34">PATH 1st</text>
    <text class="edge-label" x="160" y="132">PATH 2nd</text>
    <g class="node node--proc"><rect x="2" y="55" width="120" height="40" rx="8" /><text x="62" y="75">python</text></g>
    <g class="node node--ok"><rect x="220" y="20" width="230" height="40" rx="8" /><text x="335" y="40">test-venv/bin/python</text></g>
    <g class="node node--muted"><rect x="220" y="90" width="230" height="40" rx="8" /><text x="335" y="110">/usr/bin/python3</text></g>
    <g class="node node--ok"><rect x="500" y="20" width="238" height="40" rx="8" /><text x="619" y="40">test-venv/lib/...</text></g>
    <g class="node node--muted"><rect x="500" y="90" width="238" height="40" rx="8" /><text x="619" y="110">system packages</text></g>
  </svg>
  <figcaption>The venv's python is found first and loads only the venv's packages</figcaption>
</figure>

`test-venv/bin/python` is only a symbolic link to the system interpreter. What changes is where it looks for packages: a fresh, empty `site-packages` under `test-venv/lib`, so everything you `pip install` lands there.

You don't even have to activate: running `test-venv/bin/python script.py` directly uses the venv too, which is handy in scripts and services.

> **Note:** on current distributions, `pip install` outside a venv usually fails with `externally-managed-environment`. That is on purpose: install system packages with the distribution's package manager, and everything else in a venv.

## Other languages

| Language | How it keeps projects apart |
|---|---|
| Python | `venv` per project |
| JavaScript (Node.js) | a `node_modules` directory in each project |
| Ruby | Bundler installs each project's gems from its `Gemfile` |
| Java | the JVM runs bytecode; each app brings its own `.jar` libraries |

Not every language works like Python, but knowing these tools clears up one more meaning of the word "virtual".

> **Key idea:** runtime virtualization isolates one program's language and packages, not a machine or a kernel view. A Python venv is just a directory plus a `PATH` change, so `pip` installs go there instead of into the system.
