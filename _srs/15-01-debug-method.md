---
title: "Debug method"
order: 1
level: investigating
summary: "Debugging as a method, not a mood: write down what you see and expect, test hypotheses against data, and beware horses, zebras and false correlations."
topics: ["debugging", "hypotheses", "baselines", "correlation"]
takeaways:
  - "Good debuggers work slowly and in a fixed order: know how the system should work, then collect data, guess causes and test."
  - "Write down observations, expectations and theories, and know what normal looks like before blaming an oddity."
  - "Reproduce outside production and isolate by disabling parts, bisecting deploys or comparing a good node with a bad one."
  - "In new or changed systems expect horses, the latest deploy; in old large ones expect zebras, rare races at scale."
  - "Correlation is a clue, not a cause, and normalised deviance hides problems until a newcomer asks why."
---

## Debugging is a skill

Every system fails sooner or later, and the person who finds out why is rarely a genius. It is the person who works **slowly and in a fixed order**. Two requirements cover almost everything: know how the system is *supposed* to work, and be systematic (collect data, guess causes, test the guesses).

The book's example shows the shape. A database ran out of storage quota. The chain of "why?" went: many tiny files, because servers flushed memory too often, because the kernel's directory-entry cache had eaten the container's memory, because the server created and deleted a huge number of temporary files. Nothing was "broken": every part did what it was designed to do. The team confirmed the theory with a small program that created and deleted files in a loop *before* changing anything. It took 5 to 10 hours of focused work. The first responder had blamed user traffic, and only the data changed that opinion.

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 154" role="img" aria-label="The debugging loop: observe, state what you expected, form a hypothesis, test it on real data. If the data confirms it, fix; if the data refutes it, go back and form a new hypothesis. Notes are written at every step.">
    <defs><marker id="dm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 52H151" marker-end="url(#dm-head)" />
    <path class="edge" d="M261 52H301" marker-end="url(#dm-head)" />
    <path class="edge" d="M441 52H481" marker-end="url(#dm-head)" />
    <path class="edge" d="M631 52H671" marker-end="url(#dm-head)" />
    <path class="edge" d="M556 74V118H371V74" marker-end="url(#dm-head)" />
    <text class="edge-label" x="651" y="38">yes</text>
    <text class="edge-label" x="463" y="112">no, refuted</text>
    <g class="node node--proc"><rect x="1" y="30" width="110" height="44" rx="8" /><text x="56" y="52">observe</text></g>
    <g class="node node--proc"><rect x="151" y="30" width="110" height="44" rx="8" /><text x="206" y="52">expect</text></g>
    <g class="node node--call"><rect x="301" y="30" width="140" height="44" rx="8" /><text x="371" y="52">hypothesis</text></g>
    <g class="node node--call"><rect x="481" y="30" width="150" height="44" rx="8" /><text x="556" y="52">test on data</text></g>
    <g class="node node--ok"><rect x="671" y="30" width="80" height="44" rx="8" /><text x="711" y="52">fix</text></g>
  </svg>
  <figcaption>Write down what you saw, what you expected and every theory, even the rejected ones; then let data, not opinion, pick the next step</figcaption>
</figure>

## The habits that work

| Habit | Why | How |
|---|---|---|
| **Write it down** | notes give the work structure, let a colleague take over, and in a security case show later which actions were yours and which were the attacker's | a shared doc or ticket: observation, expectation, theory, result, one line each |
| **Record what you expected** | bugs hide in the gap between your mental model and the real system | "I expect deleting a file frees all of its memory"; then check it |
| **Know what is normal** | a harmless oddity can eat days (a shutdown `abort`, a browser probing random `.local` names) | keep a baseline from calm periods, or read old logs from before the problem |
| **Reproduce outside production** | you can crash it, add logging and invite many people without exposing real data | a test copy, a replayed request, a small program that mimics the load |
| **Isolate** | shrink the problem until one component can be blamed | disable parts, bisect the deploy, compare a good node with the bad one |
| **Test with data** | guesses blind you to code nobody has looked at for years | a profiler, a trace or a counter before any theory about "the backend" |
| **Set time aside** | deep bugs need hours of unbroken focus | during a big incident, move the debugger out of the minute-by-minute response |
| **Re-read the docs** | the answer may be a plain warning you got used to ignoring | read the manual of the library you suspect |

> **Note:** keep the scripts you write while debugging. The tedious parts (a log query, a time-window comparison) repeat. Practice also counts: run a small debugging drill with one or two people for an hour. It is cheap and it works.

## Horses and zebras

When you hear hoofbeats, think horses before zebras: most faults are common ones. But scale changes the odds. As a service grows and its common bugs are fixed, only rare ones are left, and a one-in-a-million event happens daily. A fleet with hundreds of thousands of memory chips sees memory failures every day.

| System | Expect | So start with |
|---|---|---|
| new, small, or recently changed | horses: ordinary bugs, in the newest code | the last deploy, config and dependency changes |
| old, large, stable | zebras: rare races, hash collisions, integer truncation | data at scale: histograms, traces, hardware and kernel counters |

Two warnings. Do not blame the hardware for every strange bug: a thread racing with another one is far more likely than a flipped bit. And when you do suspect corruption, **checksums** help: a CRC catches accidental bit flips cheaply, a cryptographic hash also catches an attacker, and the checksum must cover the *key as well as the value* or a server that returns the wrong record with its own valid checksum passes unnoticed.

## Correlation is a clue, not a cause

Two things that began together may have two causes. Latency up and requests down is trivially related: slow service, fewer finished requests. A new deploy at the start of an outage may only have exposed an old weakness: in one case new code was faster than the old, and the speed-up overloaded a neighbour that the old slowness had throttled by accident.

Still, correlation is worth hunting at the *start* of an outage: ask what X, Y and Z, which are all broken, have in common (same rack, same library version, same config push). Automated correlation across many machines is statistically stronger than a human eye.

> **Note:** also guard against **normalised deviance**. A system that wastes 10% of its memory for years is "normal" until a newcomer asks why. Listen to new team members, rotate on-call, and explain your system aloud to someone: it exposes what you do not really know.

For the tools themselves (profilers, tracers, `strace`, BPF), see the Systems Performance course: [Your tool kit]({{ site.baseurl }}{% link _perf/04-01-tool-kit.md %}) and [Looking inside]({{ site.baseurl }}{% link _perf/01-07-looking-inside.md %}).

> **Key idea:** debugging is a loop of observe, expect, guess and test on data. Write every step down, know what normal looks like, and let evidence, not the loudest opinion, choose the cause.
