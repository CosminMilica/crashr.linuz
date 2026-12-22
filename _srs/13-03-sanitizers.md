---
title: "Sanitizers"
order: 3
level: testing-code
summary: "Compiler-inserted checks that turn silent memory corruption, undefined behaviour and data races into loud crashes with a stack trace, and how to afford their cost."
topics: ["AddressSanitizer", "UBSan", "race detector", "dynamic analysis"]
takeaways:
  - "Many memory bugs never crash; a sanitizer aborts the program with a precise report instead."
  - "ASan finds out-of-bounds and use-after-free, UBSan undefined behavior, TSan races and MSan uninitialised reads."
  - "ASan uses shadow memory and red zones around allocations, and quarantines freed blocks, to see bad accesses."
  - "The ASan report shows the bad read, the line that freed the memory and the line that allocated it."
  - "Run sanitizer builds in dedicated CI jobs, not as your shipped binary, and always run fuzzers under a sanitizer."
---

## Silent bugs, loud crashes

Many memory bugs do not crash. Reading one byte past a buffer or after a `free` usually "works", returns garbage, and waits for an attacker. **Dynamic analysis** runs the program and watches it while it runs. The most useful form for security is the **sanitizer**: the compiler adds extra instructions and links a runtime library, and any bad access aborts the program with a precise report.

For C and C++ (and unsafe code in other languages) the family is:

| Sanitizer | Flag (Clang, GCC) | Catches |
|---|---|---|
| AddressSanitizer (ASan) | `-fsanitize=address` | out-of-bounds, use-after-free, double free, stack and global overflows |
| UndefinedBehaviorSanitizer (UBSan) | `-fsanitize=undefined` | signed overflow, bad shifts, null dereference, misaligned access |
| ThreadSanitizer (TSan) | `-fsanitize=thread` | data races |
| MemorySanitizer (MSan) | `-fsanitize=memory` (Clang) | reads of uninitialised memory |
| LeakSanitizer (LSan) | part of ASan on Linux | memory that is never freed |

ASan and TSan cannot be combined in one binary, and MSan needs every library to be instrumented too, so you normally build one variant per sanitizer.

## How ASan sees the bug

ASan keeps a **shadow memory** map that records, for every few bytes, whether they may be touched. Its replacement `malloc` surrounds each allocation with **red zones**, marked poisoned. `free` poisons the whole block and holds it in quarantine instead of reusing it at once. The compiler adds a shadow check before every load and store.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 206" role="img" aria-label="A heap row with a poisoned red zone, a ten byte allocation that is valid, and another poisoned red zone. A read at byte five is allowed. A read just past the end lands in the red zone and is reported as a heap buffer overflow. Below, after free the whole block is poisoned, so a read at byte five is reported as use after free.">
    <defs><marker id="san-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="75" y="26">after malloc(10)</text>
    <g class="node node--muted"><rect x="150" y="6" width="150" height="40" rx="8" /><text x="225" y="26">red zone</text></g>
    <g class="node node--ok"><rect x="302" y="6" width="190" height="40" rx="8" /><text x="397" y="26">10 valid bytes</text></g>
    <g class="node node--muted"><rect x="494" y="6" width="150" height="40" rx="8" /><text x="569" y="26">red zone</text></g>
    <path class="edge" d="M397 92V50" marker-end="url(#san-head)" />
    <text class="edge-label" x="397" y="108">x[5]: allowed</text>
    <path class="edge" d="M569 92V50" marker-end="url(#san-head)" />
    <text class="edge-label" x="569" y="108">x[10]: overflow report</text>
    <text class="edge-label" x="75" y="148">after free(x)</text>
    <g class="node node--muted"><rect x="150" y="128" width="150" height="40" rx="8" /><text x="225" y="148">red zone</text></g>
    <g class="node node--call"><rect x="302" y="128" width="190" height="40" rx="8" /><text x="397" y="148">freed, poisoned</text></g>
    <g class="node node--muted"><rect x="494" y="128" width="150" height="40" rx="8" /><text x="569" y="148">red zone</text></g>
    <text class="edge-label" x="397" y="196">x[5]: use-after-free report</text>
  </svg>
  <figcaption>Poisoned bytes (grey and amber) abort the program on access; only the live allocation is open</figcaption>
</figure>

A complete run. The bug is a read after `free`:

```c
#include <stdlib.h>
int main(void) {
  char *x = calloc(10, 1);
  free(x);
  return x[5];
}
```

```
$ clang -fsanitize=address -g -O0 uaf.c -o uaf && ./uaf
==43668==ERROR: AddressSanitizer: heap-use-after-free on address 0x602000000955 ...
READ of size 1 at 0x602000000955 thread T0
    #0 0x10248c5ec in main uaf.c:5
0x602000000955 is located 5 bytes inside of 10-byte region [...]
freed by thread T0 here:
    #0 ... in free
    #1 ... in main uaf.c:4
previously allocated by thread T0 here:
    #0 ... in calloc
    #1 ... in main uaf.c:3
```

The report names the bad read, the line that freed the memory and the line that allocated it. That is most of a debugging session in one screen.

> **Note:** build with `-O0` for a demo like this. At higher optimisation levels the compiler may notice that the program frees memory it never uses and delete the whole allocation, and there is nothing left to report. Real code is rarely that trivial, but keep it in mind when a known bug does not reproduce.

## Beyond C and C++

| Language | What to switch on |
|---|---|
| Go | `go test -race` for data races. `go build -asan` and `-msan` exist for programs that call C through cgo. |
| Rust | safe code cannot have these bugs. For `unsafe` blocks, run tests under **Miri** (an interpreter that flags undefined behaviour) and, on nightly, under the sanitizers. |
| Java, Python, JavaScript | memory-safe, but native extensions and JNI code are C again: sanitize those. |
| C/C++ on new hardware | ARM Memory Tagging Extension (MTE) and the HWASan variant of ASan use pointer tags instead of shadow memory: lower cost, usable closer to production. |

Moving new code to a memory-safe language removes whole bug classes, as the Writing code section argues. Sanitizers are for the C and C++ that remains, and for `unsafe`.

## Paying for it

Instrumented binaries are slower (ASan roughly doubles run time and uses more memory; TSan and MSan cost more) and are not what you ship. So:

- run unit and integration tests under ASan and UBSan on every change if the suite is fast enough, otherwise nightly;
- run the TSan build of concurrent code on a schedule;
- always run **fuzzers** with a sanitizer (next modules): without one, the fuzzer sees only bugs that happen to crash;
- keep an uninstrumented build as the default, and treat a sanitizer report as a failed test, with the stack trace in the ticket.

The cost model for pipelines is in [Fast pipelines]({{ site.baseurl }}{% link _cicd/11-02-fast-pipelines.md %}).

> **Key idea:** sanitizers make silent memory errors, undefined behaviour and races crash with a trace, which turns invisible vulnerabilities into ordinary test failures. They cost speed, so run them in dedicated CI jobs and, above all, under a fuzzer.
