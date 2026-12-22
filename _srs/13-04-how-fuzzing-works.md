---
title: "How fuzzing works"
order: 4
level: testing-code
summary: "Fuzzers invent inputs and watch for crashes. The coverage-guided loop, seed corpora and dictionaries, what fuzzing finds for security and reliability, and where it struggles."
topics: ["fuzzing", "coverage-guided", "corpus", "differential testing"]
takeaways:
  - "Fuzzing makes up millions of inputs a minute and suits code that parses complex untrusted input."
  - "The parts are the engine, the driver (harness), the target and a sanitizer or assertion as the failure signal."
  - "A coverage-guided fuzzer keeps inputs that reach new branches and mutates them further."
  - "Seeds and dictionaries decide how deep it goes; a valid corpus and tokens like `SELECT` reach real logic."
  - "Fuzzing does not find arithmetic overflows by itself and never finishes, so it complements tests and cannot gate every merge."
---

## Let the machine write the tests

A unit test uses the inputs you thought of. **Fuzzing** (fuzz testing) uses inputs a program makes up, millions per minute, and watches how your code reacts. The parts are:

| Part | Role |
|---|---|
| fuzz engine (fuzzer) | generates and mutates candidate inputs, tracks what each one did |
| fuzz driver (harness) | a small function that feeds one input to the code you care about |
| fuzz target | the code under test: a parser, decoder, protocol handler, deserializer |
| sanitizer or assertion | the signal that something went wrong |

Fuzzing suits code that takes complex, untrusted input: file and image parsers, compression, network protocols, audio and video codecs, serialization formats, query languages, even configuration loaders.

## Why it matters for both goals

- **Security:** memory corruption (overflows, use-after-free) found by fuzzing with a sanitizer is exactly what attackers look for. The Heartbleed bug in OpenSSL (2014) can be found quickly by a coverage-guided fuzzer with ASan and a suitable driver.
- **Reliability:** in memory-safe languages the same inputs cause panics, uncaught exceptions, infinite loops and huge allocations. Each of those is a denial of service, or a "query of death" that crashes every replica that sees it.
- **Equivalence:** you can fuzz two implementations of one function (old and new parser, library A and library B) and treat any difference in output as a crash. That checks a migration with inputs nobody would write by hand.

## The coverage-guided loop

The first fuzzers were "dumb": random bytes, fed in. Most inputs die in the first validation check and never reach the interesting code. Modern engines are **coverage-guided**: the compiler instruments the target so the engine sees which branches each input executes. An input that reaches a new branch is kept and mutated further; one that adds nothing is thrown away.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 260" role="img" aria-label="A loop. The seed corpus feeds a mutate step. The mutated input runs in the instrumented target. A check asks what happened. If the input reached new coverage, it is added back to the corpus. If the target crashed or hung, the input is saved as a crash artifact.">
    <defs><marker id="fz-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 60H258" marker-end="url(#fz-head)" />
    <path class="edge" d="M452 60H488" marker-end="url(#fz-head)" />
    <path class="edge" d="M590 80V118" marker-end="url(#fz-head)" />
    <path class="edge" d="M488 150H224" marker-end="url(#fz-head)" />
    <path class="edge" d="M122 118V84" marker-end="url(#fz-head)" />
    <path class="edge" d="M590 170V208" marker-end="url(#fz-head)" />
    <text class="edge-label" x="356" y="138">new coverage</text>
    <text class="edge-label" x="650" y="194">crash or hang</text>
    <text class="edge-label" x="622" y="102">runs</text>
    <g class="node node--muted"><rect x="22" y="40" width="200" height="40" rx="8" /><text x="122" y="60">corpus</text></g>
    <g class="node node--proc"><rect x="260" y="40" width="192" height="40" rx="8" /><text x="356" y="60">mutate one</text></g>
    <g class="node node--call"><rect x="490" y="40" width="200" height="40" rx="8" /><text x="590" y="60">run instrumented</text></g>
    <g class="node node--call"><rect x="490" y="130" width="200" height="40" rx="8" /><text x="590" y="150">what happened?</text></g>
    <g class="node node--ok"><rect x="22" y="120" width="200" height="60" rx="8" /><text x="122" y="150">add to corpus</text></g>
    <g class="node node--ok"><rect x="490" y="210" width="200" height="40" rx="8" /><text x="590" y="230">save the crash</text></g>
  </svg>
  <figcaption>The loop never ends by itself: it runs until you stop it, and every crash it saves is a ready-made regression test</figcaption>
</figure>

When a run crashes, the engine stores the exact input plus the sanitizer's stack trace. Re-running that file reproduces the bug, and the same file becomes a regression test after the fix.

> **Note:** coverage guidance finds *branches*, not arithmetic. A check like `used + req > limit` has no branch inside the sum, so a fuzzer needs luck to find an overflow there. Add properties to the driver (for example "usage never decreases") and hand-written seeds near the edges.

## Corpus and dictionaries

- A **seed corpus** is a set of valid sample inputs: real JPEGs for an image library, saved requests for a protocol. Starting from valid inputs reaches deep code at once. Test suites usually already contain good samples, and projects such as OSS-Fuzz publish corpora for common formats.
- A **dictionary** lists keywords and tokens of the format (HTTP verbs, SQL keywords, JSON punctuation). Without it, a mutator hardly ever types `SELECT` correctly and the SQL parser's real logic stays unexplored.
- **Grammar-aware** fuzzers describe the format's structure and generate inputs that are always well formed but violate relations between fields. Use them when plain byte mutation keeps being rejected.
- Merge the interesting inputs of one engine back into the shared corpus; another engine may mutate them into a crash.

## Engines

| Engine | Notes |
|---|---|
| libFuzzer | in-process, part of LLVM/Clang (`-fsanitize=fuzzer`); the entry point `LLVMFuzzerTestOneInput` is a de facto standard |
| AFL++ | the community-maintained successor of AFL; compiler instrumentation, plus QEMU mode for binaries without source |
| Honggfuzz | coverage-guided, can use hardware counters |
| Go (`go test -fuzz`) | built into the toolchain since Go 1.18 |
| cargo-fuzz | Rust front end to libFuzzer |
| Jazzer, Atheris | Java/JVM and Python front ends in the libFuzzer style |

Using several engines is good practice: they mutate differently and find different bugs.

## Limits to plan for

- **Sanitizers matter.** Without one, memory corruption that does not crash goes unnoticed, and the fuzzer sees only crashes and hangs.
- **Hand-written assembly** is not instrumented, so coverage and sanitizer checks stop at its edge.
- **Shallow noise.** A harmless undefined behaviour (say, a signed overflow whose result is unused) can crash UBSan on every input and hide deeper bugs. Fix it, or after review mark the function with `__attribute__((no_sanitize("undefined")))`. Each annotation may hide a real bug, so keep them few.
- **Hangs count.** Engines enforce a per-input timeout and save slow inputs as findings, which catches infinite loops and quadratic blow-ups before an attacker does.
- **Not a gate.** Fuzzing never "finishes", so it cannot block every merge. A bug found a day later may already be in a release; other layers should have prevented it, and fuzzing catches what they missed.

> **Key idea:** a coverage-guided fuzzer grows a corpus of inputs that each reach new code, and a sanitizer turns hidden corruption into crashes. Good seeds and dictionaries decide how deep it gets. It complements tests, it does not replace them.
