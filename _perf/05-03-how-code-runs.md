---
title: "How code runs"
order: 3
level: applications
summary: "Compiled, interpreted and virtual machine languages, what each means for speed and visibility, and the cost of garbage collection."
topics: ["gcc -O", "JIT", "bytecode", "GC"]
takeaways:
  - "How code reaches the CPU decides what profilers can see: compiled is easy, interpreters and VMs are harder."
  - "`-fno-omit-frame-pointer` keeps stack traces working for about 1% cost."
  - "Lowering the `gcc` level to debug can change the code so much that the problem disappears."
  - "A plain profile of an interpreted app shows the interpreter, not your functions."
  - "Garbage collection costs memory growth, CPU and pauses; tune the collector or heap, or allocate fewer objects."
---

## Three ways to run a program

"Fast language" usually means fast *runtime*: the speed comes from the software that executes the code, like the JIT compiler in the Java HotSpot VM. What matters to you is how the code reaches the CPU, because that also decides what your profilers can see.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 210" role="img" aria-label="Compiled: C source goes through gcc or clang once, producing machine code in an ELF binary that runs on the CPU. Interpreted: a script is translated by an interpreter while it runs. Virtual machine: Java source is compiled to bytecode, which the JVM interprets or JIT-compiles to machine code.">
    <defs><marker id="runs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M132 40H158" marker-end="url(#runs-head)" />
    <path class="edge" d="M282 40H358" marker-end="url(#runs-head)" />
    <path class="edge" d="M572 40H618" marker-end="url(#runs-head)" />
    <path class="edge" d="M132 105H158" marker-end="url(#runs-head)" />
    <path class="edge" d="M572 105H618" marker-end="url(#runs-head)" />
    <path class="edge" d="M132 170H158" marker-end="url(#runs-head)" />
    <path class="edge" d="M282 170H358" marker-end="url(#runs-head)" />
    <path class="edge" d="M572 170H618" marker-end="url(#runs-head)" />
    <text class="edge-label" x="320" y="32">once</text>
    <text class="edge-label" x="320" y="162">bytecode</text>
    <g class="node node--muted"><rect x="10" y="20" width="120" height="40" rx="8" /><text x="70" y="40">C source</text></g>
    <g class="node node--call"><rect x="160" y="20" width="120" height="40" rx="8" /><text x="220" y="40">gcc/clang</text></g>
    <g class="node node--proc"><rect x="360" y="20" width="210" height="40" rx="8" /><text x="465" y="40">ELF machine code</text></g>
    <g class="node node--muted"><rect x="10" y="85" width="120" height="40" rx="8" /><text x="70" y="105">script</text></g>
    <g class="node node--call"><rect x="160" y="85" width="410" height="40" rx="8" /><text x="365" y="105">interpreter, at run time</text></g>
    <g class="node node--muted"><rect x="10" y="150" width="120" height="40" rx="8" /><text x="70" y="170">Java code</text></g>
    <g class="node node--call"><rect x="160" y="150" width="120" height="40" rx="8" /><text x="220" y="170">javac</text></g>
    <g class="node node--proc"><rect x="360" y="150" width="210" height="40" rx="8" /><text x="465" y="170">JVM: interp + JIT</text></g>
    <g class="node node--ok"><rect x="620" y="20" width="110" height="170" rx="8" /><text x="675" y="105">CPU</text></g>
  </svg>
  <figcaption>The more layers between your code and the CPU, the harder it is to see</figcaption>
</figure>

| Kind | Examples | Speed | Visibility |
|---|---|---|---|
| compiled | C, C++, Go, Rust | high: native instructions, no translation at run time | good: addresses map to function names through the symbol table |
| interpreted | shell, CPython, Ruby, Perl | lower: every statement is translated while running | poor: profilers see the interpreter's functions, not yours |
| virtual machine | Java, Erlang, .NET | high once the JIT has compiled the hot code | hardest: code is generated at run time |

The runtime's own tools often give quick wins: a CPU problem may turn out to be garbage collection fixed by a known tunable, or a bug already fixed in a newer version.

## Compiled languages

The compiler turns source into machine code ahead of time and stores it in a binary: **ELF** on Linux, PE on Windows. How compiling and linking work is in [The C compiler]({{ site.baseurl }}{% link _modules/15-01-c-compiler.md %}). Because the instructions map closely to your source, profiling is straightforward, as long as the **symbols** (address to function name) are still there.

`gcc` has these optimization levels:

| Option | Meaning |
|---|---|
| `-O0` | no optimization (the default) |
| `-O1`, `-O2`, `-O3` | more and more optimization; `-O2` is the usual choice for packages |
| `-Os` | optimize for size |
| `-Og` | optimize, but keep code easy to debug |
| `-Ofast` | `-O3` plus tricks that break strict standards compliance |

```
$ gcc -Q -O2 --help=optimizers | grep enabled | wc -l
```

counts the individual optimizations a level turns on; drop the pipe to see the full list of a few hundred. One of them matters a lot for profiling:

| Option | Effect |
|---|---|
| `-fomit-frame-pointer` | on from `-O1` on x86-64: frees a register, but breaks stack walking in most profilers |
| `-fno-omit-frame-pointer` | keeps the frame pointer, so stack traces work; usually costs around 1% |
| `-g` | adds debuginfo; can be split into a separate package and installed only when needed |

Losing visibility often costs more than the speed the optimization bought. See [Broken stacks]({{ site.baseurl }}{% link _perf/05-06-broken-stacks.md %}).

> **Note:** recompiling with a lower level (say `-O3` to `-O2`) "to make debugging easier" changes the generated code so much that the problem you were chasing may change or disappear.

## Interpreted languages

An interpreter reads your program and performs it step by step, which adds overhead. These languages are picked for ease of writing, not raw speed (see [Scripting languages]({{ site.baseurl }}{% link _modules/15-04-scripting-languages.md %})).

A plain CPU profile shows the interpreter parsing and dispatching, not your function names. That can still reveal problems in the interpreter itself. To get program context you can trace interpreter functions whose arguments carry it, read the process's memory, or use the runtime's own support: CPython 3.12 and later can expose Python functions to `perf` with `python -X perf`. In practice many people still add print statements and timestamps.

## Virtual machines

A language **virtual machine** (process VM) simulates a computer: the program is compiled to **bytecode**, a portable instruction set, and the VM runs it, first by interpreting, then by JIT-compiling hot methods to machine code. You get compiled-code speed plus portability (see [Java]({{ site.baseurl }}{% link _modules/15-05-java.md %}) and [Language runtimes]({{ site.baseurl }}{% link _modules/17-03-language-runtimes.md %})).

They are the hardest kind to observe: by the time code runs on the CPU it has passed through several stages, and the JIT's function addresses change at run time. Start with the VM's own tools (`jcmd`, `jstat`, async-profiler for Java), its USDT probes, and third-party profilers.

## Garbage collection

With **garbage collection** (GC) you never free memory yourself: the runtime finds unused objects and reclaims them. Easier programming, three costs:

| Cost | What happens |
|---|---|
| memory growth | objects that are still referenced are never freed; the heap grows until it hits a limit or the host starts swapping |
| CPU | the collector scans memory; the bigger the heap, the more it burns, sometimes a whole CPU |
| latency outliers | the app pauses during collection; how much depends on the collector: stop-the-world, incremental or concurrent |

GC is a common tuning target. The JVM, for example, lets you pick the collector (G1 is the default; ZGC aims for very short pauses), the number of GC threads and the heap size (`-Xmx`). Watch it live:

```
$ jstat -gcutil 4721 1000
```

If tuning doesn't help, the app is creating too much garbage or leaking references. That is for the developers to fix, usually by allocating fewer objects; allocation profilers show which code paths allocate most.

> **Key idea:** compiled code is fast and easy to profile if you keep symbols and frame pointers. Interpreters and VMs add layers that hide your functions, so lean on their own tools, and watch garbage collection for CPU cost and pauses.
