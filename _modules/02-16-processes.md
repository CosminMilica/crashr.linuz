---
title: "Processes"
order: 16
level: shell-basics
summary: "List processes with ps, control them with signals, and run jobs in the background."
topics: ["ps", "kill", "signals", "&"]
takeaways:
  - "`ps x` shows your processes, `ps ax` shows all of them, and `ps aux` adds detail."
  - "`kill pid` sends `TERM`, which asks politely; `kill -KILL` (or `-9`) cannot be ignored, so use it last."
  - "`kill -STOP` freezes a process and `kill -CONT` resumes it."
  - "`cmd &` runs in the background, `Ctrl-Z` suspends, `fg` and `bg` resume it, and `jobs` lists them."
  - "`Ctrl-Z` is not `Ctrl-C`: it leaves a suspended job behind, so check with `jobs`."
---

## Listing processes

Every process has a numeric **process ID** (PID). `ps` lists them:

```
$ ps
  PID TTY STAT TIME COMMAND
  520 p0  S    0:00 -bash
31956 p3  R    0:00 ps
```

| Column | Meaning |
|---|---|
| `PID` | process ID. Unique while the process runs, reused later |
| `TTY` | the terminal it runs on |
| `STAT` | status: `S` sleeping, `R` running (see `ps(1)` for the rest) |
| `TIME` | CPU time used so far, not time since it started |
| `COMMAND` | the command line, which the process can change |

The most useful options (BSD style, no dash):

| Command | Shows |
|---|---|
| `ps x` | all your processes |
| `ps ax` | all processes on the system |
| `ps u` | more detail per process |
| `ps w` | full command lines |
| `ps u $$` | your current shell (`$$` is its PID) |

Options combine: `ps aux`, `ps auxw`.

## Signals

You control a process by sending it a **signal**, a message from the kernel, with `kill`:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 150" role="img" aria-label="A running process can be stopped with STOP or Ctrl-Z and resumed with CONT or fg. TERM, INT or KILL end it.">
    <defs><marker id="sig-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M372 28H478" marker-end="url(#sig-head)" />
    <path class="edge" d="M478 52H372" marker-end="url(#sig-head)" />
    <path class="edge" d="M300 62V98" marker-end="url(#sig-head)" />
    <text class="edge-label" x="425" y="20">STOP, Ctrl-Z</text>
    <text class="edge-label" x="425" y="70">CONT, fg</text>
    <text class="edge-label" x="190" y="85">TERM, INT (Ctrl-C), KILL</text>
    <g class="node node--ok"><rect x="230" y="20" width="140" height="40" rx="8" /><text x="300" y="40">running</text></g>
    <g class="node node--call"><rect x="480" y="20" width="158" height="40" rx="8" /><text x="559" y="40">stopped</text></g>
    <g class="node node--muted"><rect x="230" y="100" width="140" height="40" rx="8" /><text x="300" y="120">gone</text></g>
  </svg>
  <figcaption>A stopped process stays in memory and can resume where it left off</figcaption>
</figure>

| Command | Signal | Effect |
|---|---|---|
| `kill pid` | `TERM` | asks the process to end (the default) |
| `Ctrl-C` | `INT` | interrupts the program in the terminal |
| `kill -STOP pid` | `STOP` | freezes it |
| `kill -CONT pid` | `CONT` | resumes it |
| `kill -KILL pid` | `KILL` | the kernel removes it at once. It can't be ignored |

Most processes get a chance to clean up when they receive a signal; some ignore it or get stuck. Use `KILL` only as a last resort, and don't kill processes you don't understand. `kill -9` is the same as `kill -KILL`, and `kill -l` lists the numbers.

## Jobs and the background

| Command | What it does |
|---|---|
| `cmd &` | runs `cmd` in the **background** and gives the prompt back |
| `Ctrl-Z` | suspends the program in the foreground |
| `fg` / `bg` | resumes it in the foreground / background |
| `jobs` | lists jobs in this terminal |

```
$ gunzip file.gz &
```

A background job that reads stdin can freeze, and its output can land in the middle of your work. Redirect its input and output (see [Redirection & pipes]({{ site.baseurl }}{% link _modules/02-14-redirection-and-pipes.md %})). `Ctrl-L` redraws a messed-up screen.

> **Note:** pressing `Ctrl-Z` instead of `Ctrl-C` is a classic mistake that leaves suspended jobs behind. Check with `jobs`. For several programs at once, separate terminals or `tmux` are simpler than job control.

> **Deeper:** how the kernel does this, in Part II: [Processes & threads]({{ site.baseurl }}{% link _modules/20-01-processes-and-threads.md %}), [Task states]({{ site.baseurl }}{% link _modules/20-03-task-states.md %}).

> **Key idea:** `ps` shows processes, `kill` sends them signals. `TERM` asks, `KILL` forces, `STOP` and `CONT` pause and resume.
