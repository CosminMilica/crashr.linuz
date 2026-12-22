---
title: "Variables"
order: 8
level: shell-basics
summary: "Shell variables, environment variables, and how export passes values to programs."
topics: ["$VAR", "export", "PS1"]
takeaways:
  - "Set a shell variable with `STUFF=blah` and read it with `$STUFF`; spaces around `=` are an error."
  - "A plain shell variable stays in the shell and is not passed to programs you run."
  - "`export STUFF` makes it an environment variable, which every child process inherits."
  - "Programs read options from the environment: `less` uses `LESS`, and man pages list these under ENVIRONMENT."
---

## Shell variables

The shell can store text in **shell variables**. Some of them change how the shell itself behaves: bash reads `PS1`, for example, to draw your prompt.

```
$ STUFF=blah
$ echo $STUFF
blah
```

> **Note:** no spaces around `=`. `STUFF = blah` is an error.

## Environment variables

**Environment variables** look the same, but every process has them, not only the shell. The difference is what a program you start can see:

| | Shell variable | Environment variable |
|---|---|---|
| Created with | `STUFF=blah` | `export STUFF` |
| Seen by the shell | yes | yes |
| Passed to programs you run | **no** | **yes** |

<figure class="flow" style="--w: 600px">
  <svg viewBox="0 0 600 120" role="img" aria-label="The shell holds a shell variable and an environment variable. When it runs a program, only the environment variable is passed to the child process.">
    <defs><marker id="env-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M232 80H368" marker-end="url(#env-head)" />
    <text class="edge-label" x="300" y="70">runs a program</text>
    <text class="edge-label" x="300" y="34">stays in the shell</text>
    <g class="node node--muted"><rect x="1" y="10" width="230" height="40" rx="8" /><text x="116" y="30">STUFF=blah</text></g>
    <g class="node node--proc"><rect x="1" y="60" width="230" height="40" rx="8" /><text x="116" y="80">export LESS=-R</text></g>
    <g class="node node--proc"><rect x="370" y="60" width="228" height="40" rx="8" /><text x="484" y="80">child gets LESS</text></g>
  </svg>
  <figcaption>Only exported variables reach the programs the shell starts</figcaption>
</figure>

Since child processes inherit the environment, many programs read their options from it. `less`, for example, reads extra options from the `LESS` variable. Man pages list these in an **ENVIRONMENT** section.

> **Key idea:** a plain variable stays in the shell. `export` turns it into an environment variable that every program you start inherits.
