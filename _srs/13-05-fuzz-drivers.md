---
title: "Fuzz drivers"
order: 5
level: testing-code
summary: "Write a fuzz driver in a few lines with libFuzzer or Go, split one input into options and data, avoid what makes fuzzing slow or blind, and turn every crash into a regression test."
topics: ["fuzz driver", "libFuzzer", "Go fuzzing", "regression corpus"]
takeaways:
  - "A driver takes bytes and calls the target; in libFuzzer it is `LLVMFuzzerTestOneInput`, built with `-fsanitize=fuzzer,address`."
  - "In Go, a `testing.F` fuzz test saves failing inputs under `testdata/fuzz/`, and plain `go test` replays them as regression tests."
  - "Keep drivers deterministic and fast: no randomness, clock, console or network, and let real bugs crash."
  - "Skip checksums in fuzz builds and check properties like round trip, idempotence, or two implementations agreeing."
  - "Watch the coverage line; if it flattens, add seeds or a dictionary, and make sure the driver actually reaches the target."
---

## The smallest driver

A driver is a function that receives bytes from the engine and hands them to the code under test. It returns normally if nothing is wrong. The engine does everything else.

**C and C++ with libFuzzer.** One function with a fixed name; the same driver also works with AFL++ and Honggfuzz:

```c
#include <stdint.h>
#include <stddef.h>
#include "recparse.h"

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
    parse_record(data, size);
    return 0;
}
```

```
$ clang -g -O1 -fsanitize=fuzzer,address driver.c recparse.c -o fuzz_parse
$ mkdir corpus
$ ./fuzz_parse corpus/ -max_total_time=300 -max_len=4096
```

The sanitizer flags are part of the build: `fuzzer` links the engine, `address` adds ASan. New interesting inputs are written to `corpus/`; a crash is written to a `crash-<hash>` file, and `./fuzz_parse crash-<hash>` replays it.

Tried on a toy `memcpy` bug (Linux container, Clang 18): libFuzzer reported a heap-buffer-overflow within seconds and saved the failing input.

> **Note:** Apple's own Clang on macOS does not ship the libFuzzer runtime. On a Mac, use a Linux container, or Go and Rust, which bring their own tooling.

**Go, built in.** A fuzz test sits next to ordinary tests and uses `testing.F`:

```go
func FuzzParse(f *testing.F) {
	f.Add([]byte{3, 'a', 'b', 'c'}) // seed
	f.Fuzz(func(t *testing.T, data []byte) {
		Parse(data) // a panic is a finding
	})
}
```

```
$ go test -fuzz=FuzzParse -fuzztime=30s
--- FAIL: FuzzParse
    panic: runtime error: index out of range [1] with length 1
    Failing input written to testdata/fuzz/FuzzParse/582528ddfad69eb5
$ go test        # now also replays that file, like any unit test
```

Go saves the failing input under `testdata/fuzz/`. A plain `go test` replays every file there, so after you fix the bug and commit the file, the crash is a permanent regression test without anyone running the fuzzer again. (Tried on a toy length-prefixed parser: the fuzzer found the bad length byte almost at once.)

**Rust** (cargo-fuzz needs a nightly toolchain): `cargo install cargo-fuzz`, `cargo fuzz init`, then write `fuzz_target!(|data: &[u8]| { parse(data); });` and run `cargo fuzz run <target>`.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 170" role="img" aria-label="The engine passes a byte string to the driver. The driver may split it into option bytes and data bytes, calls the target, and returns. A sanitizer or an assertion in the target or driver reports a problem back to the engine, which saves the input as a crash.">
    <defs><marker id="drv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 50H208" marker-end="url(#drv-head)" />
    <path class="edge" d="M432 50H478" marker-end="url(#drv-head)" />
    <path class="edge" d="M590 74V118" marker-end="url(#drv-head)" />
    <path class="edge" d="M478 140H82V74" marker-end="url(#drv-head)" />
    <text class="edge-label" x="650" y="100">trap</text>
    <text class="edge-label" x="290" y="128">crash, hang or failed check: save input</text>
    <g class="node node--proc"><rect x="2" y="30" width="160" height="40" rx="8" /><text x="82" y="50">fuzz engine</text></g>
    <g class="node node--proc"><rect x="210" y="30" width="222" height="40" rx="8" /><text x="321" y="50">driver: split, call</text></g>
    <g class="node node--call"><rect x="480" y="30" width="238" height="40" rx="8" /><text x="599" y="50">target + sanitizer</text></g>
    <g class="node node--ok"><rect x="480" y="120" width="238" height="40" rx="8" /><text x="599" y="140">report to engine</text></g>
  </svg>
  <figcaption>The driver is thin glue; the sanitizer or an assertion is what makes a bug visible</figcaption>
</figure>

## One input, many options

Code often takes options (a mode, a flag) next to the data. Writing one fuzzer per option wastes effort; deriving the option from the input lets one fuzzer cover them all. Three ways:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>04</code><small>option byte: parse mode</small></span>
    <span class="part part--2"><code>03 61 62 63 ...</code><small>the data the target parses</small></span>
  </div>
  <figcaption>Reserve the first bytes of the input for options, and pass the rest on as data</figcaption>
</figure>

| Way | Effect |
|---|---|
| hash part of the input, use the hash to pick the option | works, but one flipped bit changes the option completely, so the engine cannot learn which byte does what |
| reserve the first bytes for options (or use `FuzzedDataProvider` in C++, extra typed arguments in Go) | the engine can learn the effect of each byte; real sample files no longer work as seeds unless you prepend option bytes |
| several small drivers, one per option | simplest, most seeds work, more files to maintain |

Go's `f.Fuzz` accepts several typed arguments (`func(t *testing.T, mode uint8, data []byte)`), which does the second option for you.

## Rules for a good driver

| Do | Don't |
|---|---|
| be deterministic: same bytes, same behaviour | use random numbers, the clock or thread timing |
| be fast: thousands of runs per second per core | log to the console, hit the disk or network (use memory, or a fuzz-only build) |
| let genuine bugs crash | crash on purpose; the engine cannot tell it from a bug |
| skip integrity checks in fuzz builds | rely on a checksum or digest the fuzzer would have to guess |
| check properties (round trip, no growth, two implementations agree) | only check "does not crash" when a stronger check exists |

The usual way to skip checksums is a compile-time flag, named so nobody ships it. The convention is `FUZZING_BUILD_MODE_UNSAFE_FOR_PRODUCTION`, which Clang defines for you when you build with `-fsanitize=fuzzer`; wrap the check in `#ifndef` on it.

**Property checks** find logic bugs, not just crashes. Three that fit almost anything:

- round trip: `decode(encode(x)) == x`;
- idempotence: formatting already formatted text changes nothing;
- differential: the old and new implementation give the same answer, otherwise `panic`.

## Reach more code

Watch the **coverage** the engine prints (`cov:` in libFuzzer; HTML reports from `llvm-cov` or `go test -coverprofile`). If it flattens early, the fuzzer is stuck: add seeds that pass the first validation, add a dictionary, or make the driver skip a blocking check. Check also that the target is reached at all; a driver that bails on every input finds nothing and looks green.

> **Key idea:** a fuzz driver is a dozen lines: take bytes, call the target, and let a sanitizer or assertion say when something is wrong. Keep it fast and deterministic, check properties where you can, and keep every crashing input as a regression test.
