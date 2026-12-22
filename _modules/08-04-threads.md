---
title: "Threads"
order: 4
level: monitoring
summary: "Processes split into threads that share memory, and how to see them with ps and top."
topics: ["threads", "TID", "ps m", "top H"]
takeaways:
  - "A thread is a schedulable piece of a process with its own TID; all threads share the process's memory and open files."
  - "The main thread's TID equals the PID, and most processes have only that one thread."
  - "Threads let one process use several CPUs at once and share memory without pipes or sockets."
  - "`ps m`, `ps -eLf` and `top` then `H` show threads, and `ls /proc/PID/task` lists one directory per TID."
---

## What a thread is

A **thread** is a piece of a process that the kernel schedules on its own. It has an ID, the **TID**, and runs just like a process does. The difference: separate processes keep their memory and open files to themselves, while all threads of one process share them.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 196" role="img" aria-label="Process 12534 holds memory and open files that its four threads share. The first thread, TID 12534, is the main thread; the others are TIDs 12560, 12561 and 12577.">
    <g class="node node--muted"><rect x="1" y="1" width="698" height="194" rx="10" /><text x="350" y="24">process, PID 12534</text></g>
    <path class="edge" d="M95 96V136M265 96V136M435 96V136M605 96V136" />
    <g class="node node--call"><rect x="20" y="48" width="660" height="48" rx="8" /><text x="350" y="72">shared: memory, open files</text></g>
    <g class="node node--ok"><rect x="20" y="136" width="150" height="44" rx="8" /><text x="95" y="158">12534 main</text></g>
    <g class="node node--proc"><rect x="190" y="136" width="150" height="44" rx="8" /><text x="265" y="158">12560</text></g>
    <g class="node node--proc"><rect x="360" y="136" width="150" height="44" rx="8" /><text x="435" y="158">12561</text></g>
    <g class="node node--proc"><rect x="530" y="136" width="150" height="44" rx="8" /><text x="605" y="158">12577</text></g>
  </svg>
  <figcaption>Four threads, one process: the main thread's TID equals the PID</figcaption>
</figure>

| Term | Meaning |
|---|---|
| single-threaded | one thread only. Most processes, and the start of every process |
| main thread | the first thread. Its TID is the same as the PID |
| multithreaded | the main thread has started more threads, much like a process calls `fork()` |

## Why use threads

| Threads versus processes | Why it helps |
|---|---|
| run at the same time on several CPUs | big jobs finish sooner |
| start faster than a new process | cheap to create one per task |
| talk through shared memory | no pipe or network connection needed |
| one thread per input or output stream | handle many connections without forking |

Usually you can ignore threads. They matter when you measure resources, because several threads of one process can use CPU at the same moment.

## Viewing threads

`ps` and `top` show processes by default. Ask for threads explicitly:

```
$ ps m -o pid,tid,stat,command
    PID     TID STAT COMMAND
   3587       - -    bash
      -    3587 Ss   -
  12534       - -    /usr/bin/pipewire
      -   12534 Ssl  -
      -   12560 Ssl  -
      -   12561 Ssl  -
      -   12577 Ssl  -
```

Lines with a PID are processes; the lines under them with a TID are their threads. `bash` has one thread, `pipewire` has four. The `l` in `STAT` also marks a multithreaded process.

| Command | Shows |
|---|---|
| `ps m` | each process followed by its threads |
| `ps -eLf` | one line per thread for all processes, `NLWP` = thread count |
| `top`, then `H` | toggles between processes and threads |
| `ls /proc/PID/task` | one directory per TID |

> **Note:** you rarely act on a single thread. Doing so safely means knowing how the program was written. `htop` shows threads by default (in a different color); press `H` to hide them.

> **Deeper:** how the kernel does this, in Part II: [Threads & kthreads]({{ site.baseurl }}{% link _modules/20-06-threads-and-kthreads.md %}).

> **Key idea:** a thread is a schedulable piece of a process with its own TID, sharing the process's memory. Tools hide threads by default: `ps m` and `top`'s `H` key show them.
