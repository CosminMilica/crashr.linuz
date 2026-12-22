---
title: "Speed-up techniques"
order: 2
level: applications
summary: "The common ways apps get faster: I/O size, caches, buffers, events instead of polling, threads, locks, non-blocking I/O and CPU binding."
topics: ["I/O size", "epoll", "mutex", "io_uring"]
takeaways:
  - "Every I/O pays a fixed fee, so bigger I/O helps, but 128 KiB reads for 8 KiB requests waste cache and add latency."
  - "`epoll` returns only ready descriptors, while `poll` and `select` scan the whole array each time."
  - "A mutex blocks off CPU, a spin lock burns CPU, and an RW lock allows many readers or one writer."
  - "Locks sharing a cache line cause false sharing; a hash table of locks balances contention and overhead."
  - "Pinning to CPUs keeps caches warm but can collide with interrupts or pile tenants onto the same CPUs."
---

These are the techniques you will meet in almost every serious application. Check the app's documentation to see which ones it uses and how to configure them.

## I/O size

Every I/O pays a fixed fee, whatever its size: a system call, a mode switch, kernel bookkeeping, permission checks, driver work and cleanup. Move more bytes per I/O and you pay that fee less often:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 130" role="img" aria-label="Eight 16 kilobyte I/Os pay the fixed overhead eight times. One 128 kilobyte I/O moves the same data and pays it once.">
    <text class="edge-label" x="75" y="51">8 × 16 KiB</text>
    <g class="node node--call"><rect x="160" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="176" y="30" width="48" height="32" rx="3" /></g>
    <g class="node node--call"><rect x="228" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="244" y="30" width="48" height="32" rx="3" /></g>
    <g class="node node--call"><rect x="296" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="312" y="30" width="48" height="32" rx="3" /></g>
    <g class="node node--call"><rect x="364" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="380" y="30" width="48" height="32" rx="3" /></g>
    <g class="node node--call"><rect x="432" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="448" y="30" width="48" height="32" rx="3" /></g>
    <g class="node node--call"><rect x="500" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="516" y="30" width="48" height="32" rx="3" /></g>
    <g class="node node--call"><rect x="568" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="584" y="30" width="48" height="32" rx="3" /></g>
    <g class="node node--call"><rect x="636" y="30" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="652" y="30" width="48" height="32" rx="3" /></g>
    <text class="edge-label" x="75" y="105">1 × 128 KiB</text>
    <g class="node node--call"><rect x="160" y="84" width="14" height="32" rx="3" /></g>
    <g class="node node--proc"><rect x="176" y="84" width="412" height="32" rx="3" /><text x="382" y="100">128 KiB of data</text></g>
    <text class="edge-label" x="644" y="105">time saved</text>
  </svg>
  <figcaption><span class="flow-key flow-key--call"></span>fixed cost per I/O <span class="flow-key flow-key--proc"></span>data moved</figcaption>
</figure>

The catch: only go bigger if the app needs the data. A database doing random 8 KiB reads through 128 KiB disk I/O throws away 120 KiB each time, which adds latency and wastes cache space. Match the I/O size to what the app actually asks for.

## Caches and buffers

| Technique | What it does | Watch out for |
|---|---|---|
| **cache** | keeps results of expensive operations (query results, file data) for reuse | find which caches exist and size them for the host |
| **buffer** | collects small writes into one larger write before passing it on | the first write waits for the others, so write latency can rise |
| **ring buffer** | fixed-size circular buffer; a producer appends at one pointer, a consumer removes at another | it fills up if the consumer is slower |

Caches mostly speed up reads; their memory is often reused as write buffers.

## Events, not polling

**Polling** checks for an event in a loop, with pauses in between. When there is little to do, it burns CPU on useless checks and adds latency: an event that arrives just after a check waits for the next one. Prefer interfaces that wake you when something happens:

| Interface | How it scales |
|---|---|
| busy loop with `sleep` | wastes CPU, adds delay |
| `poll(2)`, `select(2)` | event-based, but you pass the whole array of file descriptors each time and scan it: O(n) |
| `epoll(7)` | the kernel keeps the interest list and returns only the ready descriptors: O(1) per event |

The BSD equivalent of epoll is `kqueue(2)`.

## Concurrency and parallelism

| Term | Meaning |
|---|---|
| **concurrency** | several programs or tasks are in progress at once; they take turns and may never run at the same instant |
| **parallelism** | they really run at the same time on different CPUs |

To use several CPUs an app needs several processes or several threads. Threads are cheaper and share memory directly (see [Threads]({{ site.baseurl }}{% link _modules/08-04-threads.md %})). Threads also let I/O overlap: while one waits for the disk, others keep working.

Some apps avoid paying a kernel context switch per request by scheduling work themselves inside a thread:

| Mechanism | Idea |
|---|---|
| fibers | user-mode threads the app schedules itself |
| coroutines | functions that can pause and resume, lighter than fibers |
| event loop | requests are split into callbacks run from a queue (Node.js); one loop thread runs on only one CPU |
| M:N scheduling | many coroutines on a pool of OS threads (Go goroutines); a goroutine that blocks is moved off so the others keep running |

The kernel still does the I/O, and parallelism still needs several OS threads. Common thread layouts:

- **service thread pool:** each thread handles one client connection at a time.
- **CPU thread pool:** one thread per CPU, typical for long batch jobs like video encoding.
- **staged (SEDA):** a request passes through stages, each with its own thread pool.

## Locks

Threads that share memory need **synchronization primitives** so they don't corrupt it. Like traffic lights, they keep things safe and make others wait.

| Primitive | Behavior |
|---|---|
| **mutex** | one holder at a time; the others block and wait off CPU |
| **spin lock** | the others spin on CPU, checking in a loop: fast handover, wasted cycles |
| **RW lock** | many readers or one writer |
| **semaphore** | a counter allowing N holders (binary semaphore = mutex) |
| **RCU** | kernel only: readers take no lock; a writer updates a copy and swaps it in once old readers are done |

Linux mutexes are **adaptive**: they spin briefly when that is likely to pay off, then sleep.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 180" role="img" aria-label="lock() first tries to grab a free lock with one atomic instruction, the fastpath. If the lock is held and its owner is running on a CPU, the thread spins, the midpath, until the lock is freed. If the owner is not running, the thread sleeps off CPU, the slowpath, and retries when woken.">
    <defs><marker id="techniques-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M142 40H238" marker-end="url(#techniques-head)" />
    <path class="edge" d="M412 40H498" marker-end="url(#techniques-head)" />
    <path class="edge" d="M325 62V118" marker-end="url(#techniques-head)" />
    <path class="edge" d="M412 140H488" marker-end="url(#techniques-head)" />
    <path class="edge" d="M590 118V62" marker-end="url(#techniques-head)" />
    <path class="edge" d="M238 140H182" marker-end="url(#techniques-head)" />
    <path class="edge" d="M80 118V62" marker-end="url(#techniques-head)" />
    <text class="edge-label" x="455" y="30">yes</text>
    <text class="edge-label" x="345" y="95">no</text>
    <text class="edge-label" x="450" y="130">running</text>
    <text class="edge-label" x="620" y="95">freed</text>
    <text class="edge-label" x="210" y="170">asleep</text>
    <text class="edge-label" x="115" y="95">woken</text>
    <g class="node node--proc"><rect x="20" y="20" width="120" height="40" rx="8" /><text x="80" y="40">lock()</text></g>
    <g class="node node--call"><rect x="240" y="20" width="170" height="40" rx="8" /><text x="325" y="40">free? (fast)</text></g>
    <g class="node node--ok"><rect x="500" y="20" width="180" height="40" rx="8" /><text x="590" y="40">acquired</text></g>
    <g class="node node--call"><rect x="240" y="120" width="170" height="40" rx="8" /><text x="325" y="140">owner on CPU?</text></g>
    <g class="node node--call"><rect x="490" y="120" width="200" height="40" rx="8" /><text x="590" y="140">spin (midpath)</text></g>
    <g class="node node--muted"><rect x="10" y="120" width="170" height="40" rx="8" /><text x="95" y="140">sleep (slow)</text></g>
  </svg>
  <figcaption>Fastpath: one atomic compare-and-swap. Midpath: spin. Slowpath: block and wait to be woken</figcaption>
</figure>

### How many locks?

| Design | Trade-off |
|---|---|
| one global lock | simple, but every thread queues on it: the work runs one at a time |
| one lock per object | little contention, but memory and CPU spent creating and destroying locks |
| **hash table of locks** | a fixed array of locks; a hash of the object's address picks one. Aim for at least as many buckets as CPUs |

Objects that hash to the same bucket form a **chain**, walked under one lock. Check chain lengths under real load: a poor hash makes long chains and long lock hold times.

> **Note:** locks stored next to each other can share a CPU cache line. Two CPUs updating two *different* locks then keep stealing the line from each other: **false sharing**. Padding each lock to its own cache line fixes it.

Lock problems are hard to debug without the source code; often the app's developers have to fix them.

## Non-blocking I/O

With blocking I/O a thread sleeps until its I/O finishes. Two costs follow: you need roughly one thread per concurrent I/O (each with its stack, created and destroyed), and frequent short I/O means many context switches. Non-blocking I/O starts the operation and lets the thread carry on with other work:

| Mechanism | What it does |
|---|---|
| `O_NONBLOCK` + `epoll` | calls return at once instead of waiting; epoll says when a descriptor is ready (how Node.js, nginx and most servers work) |
| `O_ASYNC` | the kernel sends a signal when the descriptor is ready |
| `io_submit(2)` | old Linux AIO, mostly useful with `O_DIRECT` files |
| `sendfile(2)` | the kernel copies file to socket itself, no trip through user space |
| `io_uring` | submission and completion rings shared with the kernel: batches of async I/O with few syscalls |

> **Note:** some locked-down systems and container runtimes block `io_uring` (since Linux 6.6 the `kernel.io_uring_disabled` sysctl can turn it off), so apps need a fallback.

## Binding to CPUs

On NUMA machines a thread that stays on the same CPU keeps its caches warm and its memory close. The kernel already tries to keep threads where they ran (**CPU affinity**). Some apps go further and pin themselves (`taskset`, `numactl`, or a config option).

Pinning can backfire:

- it can collide with CPUs handling device interrupts;
- in containers an app may see every CPU, assume the host is its own and pin to CPU 0 to N. Several tenants doing that pile onto the same CPUs while others sit idle;
- the hardware changes over the years and old pinning may start spanning sockets.

## The mantras

The methods section lists seven "mantras", ordered from biggest win to smallest. In short:

1. Skip it: remove work nobody needs.
2. Do it once: keep the result in a cache.
3. Do less of it: poll less often, make fewer round trips.
4. Postpone it: write-back caching.
5. Move it out of the way: run it off-peak.
6. Overlap it: threads, async I/O.
7. Make it cheaper: a better algorithm, faster hardware.

> **Key idea:** most app speed-ups either cut per-operation overhead (bigger I/O, caches, buffers, events instead of polling, non-blocking I/O) or let work overlap (threads). Locks and CPU pinning give parallelism and locality, but used badly they make threads wait.
