---
title: "Sanitizers"
order: 8
level: writing-code
summary: "Compiler-built runtime checkers for memory errors, undefined behavior and data races: what each one catches, how to run it and where to use it."
topics: ["AddressSanitizer", "ThreadSanitizer", "UBSan", "race detector"]
takeaways:
  - "Memory and concurrency bugs often pass tests; a sanitizer turns silent corruption into a failure with a stack trace."
  - "ASan (`-fsanitize=address`) finds overflows and use after free; UBSan finds undefined behavior at small cost."
  - "ASan and TSan cannot share a binary, so run ThreadSanitizer as a separate CI job."
  - "Run sanitized builds on tests and fuzzers, not production, and use `go test -race` for Go."
  - "Sanitizers need an input that triggers the bug, so pair them with fuzzing; a clean run is a net, not a proof."
---

## Catch what tests miss

Memory and concurrency bugs often do not fail a test. An overflow of one byte may corrupt nothing visible. A data race shows up one run in a thousand. A **sanitizer** adds checks to your program while you build it, then reports the exact line when a test or a fuzzer hits the bug. It turns silent corruption into a loud failure with a stack trace. Run them in CI on the unit tests, the integration tests and the fuzzers, on every change or at least nightly.

## The family

| Sanitizer | Finds | Build flag (GCC or Clang) | Rough cost |
|---|---|---|---|
| AddressSanitizer (ASan) | heap, stack and global buffer overflows, use after free, double free; with LeakSanitizer, leaks | `-fsanitize=address` | about 2x slower, 2 to 3x more memory |
| UndefinedBehaviorSanitizer (UBSan) | signed overflow, null or misaligned pointer use, bad shifts, out-of-range casts | `-fsanitize=undefined` | small |
| ThreadSanitizer (TSan) | data races, some lock-order problems | `-fsanitize=thread` | several times slower and larger |
| MemorySanitizer (MSan) | reads of uninitialized memory | `-fsanitize=memory` (Clang only) | about 3x slower |

The costs are rough and depend on the program. Rules:

- Use `-g -O1 -fno-omit-frame-pointer` so reports have readable traces and the program is still fast.
- ASan and TSan cannot go in the same binary. ASan with UBSan works. Run TSan as a separate CI job.
- MSan needs every library the program uses to be built with it too, so use it only when you can build your whole dependency tree.
- Aim sanitized builds at **tests and fuzzers**, not production: they cost speed and memory, and some of them widen the attack surface.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="One source tree is built three ways: with ASan and UBSan, with TSan and with MSan. All three builds are run against the same tests and fuzzers, which produce a report with a stack trace.">
    <defs><marker id="san-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 95H190V30H230" marker-end="url(#san-head)" />
    <path class="edge" d="M150 95H230" marker-end="url(#san-head)" />
    <path class="edge" d="M150 95H190V160H230" marker-end="url(#san-head)" />
    <path class="edge" d="M480 30H520V95H560" marker-end="url(#san-head)" />
    <path class="edge" d="M480 95H560" marker-end="url(#san-head)" />
    <path class="edge" d="M480 160H520V95H560" marker-end="url(#san-head)" />
    <g class="node node--muted"><rect x="10" y="73" width="140" height="44" rx="8" /><text x="80" y="95">source</text></g>
    <g class="node node--proc"><rect x="230" y="8" width="250" height="44" rx="8" /><text x="355" y="30">ASan + UBSan</text></g>
    <g class="node node--proc"><rect x="230" y="73" width="250" height="44" rx="8" /><text x="355" y="95">TSan</text></g>
    <g class="node node--proc"><rect x="230" y="138" width="250" height="44" rx="8" /><text x="355" y="160">MSan (Clang)</text></g>
    <g class="node node--ok"><rect x="560" y="73" width="190" height="44" rx="8" /><text x="655" y="95">tests + fuzz</text></g>
  </svg>
  <figcaption>One codebase, several instrumented builds, the same tests and fuzzers run against each</figcaption>
</figure>

A first run, with the compiler you already have:

```
$ clang -g -O1 -fsanitize=address,undefined -fno-omit-frame-pointer a.c -o a
$ ./a
a.c:2:45: runtime error: store to address ... with insufficient space for an object of type 'int'
ERROR: AddressSanitizer: heap-buffer-overflow on address ...
WRITE of size 4 at ... thread T0
```

## Other languages

| Language | Tool | Notes |
|---|---|---|
| Go | `go test -race ./...` (race detector) | Go has no memory corruption outside `unsafe`, but data races on maps, slices and interfaces still break invariants. Run the race detector on tests in CI. It costs several times more CPU and memory |
| Rust | `cargo miri test` (an interpreter that checks `unsafe` code), sanitizers through nightly `-Zsanitizer=...` | Needed for crates with `unsafe` blocks and FFI |
| Java, C#, Python | thread and static checks, plus fuzzers | memory is managed; races are still on you |

Valgrind (Memcheck and the thread checker Helgrind) does the same job without recompiling, because it runs your binary on a virtual CPU. It is easy to try on a binary you cannot rebuild, but it is far slower than the sanitizers, which is why the compiler-based tools have mostly taken over.

## Beyond testing

Sanitizers need an input that triggers the bug. **Fuzzing** (see the Testing code section) supplies a stream of strange inputs, and the sanitizer makes every bug visible, so the two work best together. For production, where full ASan is too heavy, there are lighter ideas: sampling allocators (GWP-ASan, as used in Chrome and Android) that catch a small fraction of heap bugs at near-zero cost, and hardware memory tagging on Arm (MTE) on supported devices.

> **Note:** a clean sanitizer run proves only that the tests did not trigger a bug. It is a net, not a proof.

> **Key idea:** build your C, C++ and Go tests with sanitizers and the race detector, and run fuzzers under them. Silent memory corruption and rare data races then become failing tests with a line number.
