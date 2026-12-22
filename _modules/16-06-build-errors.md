---
title: "Build errors"
order: 6
level: building-software
summary: "Find the real error in a wall of make output, and fix the build failures you'll meet most often."
topics: ["make errors", "missing header", "apt-file", "dnf provides"]
takeaways:
  - "`Error 1 (ignored)` is expected and harmless; `make: *** ... Error 1` is a real failure."
  - "With nested `make[N]` levels, only the first error counts: keep a log with `make 2>&1 | tee build.log` and rerun without `-j`."
  - "`implicit declaration` means a missing `#include`; ask `man 3 func` for the right header."
  - "A missing header file usually means a missing `-dev` or `-devel` package; find it with `apt-file search` or `dnf provides`."
  - "`undefined reference` is a linker error: add the library or its directory with `LDFLAGS=-L...`."
---

## Real errors and ignored ones

Autotools builds rarely fail, but when one does, `make` prints a lot. First tell the two kinds of error lines apart:

| Line | Meaning |
|---|---|
| `make: *** [Makefile:3: main.o] Error 1` | real failure: the build stopped, investigate |
| `make: [Makefile:12: clean] Error 1 (ignored)` | the Makefile expected this could fail and carries on; ignore it |

## Find the first error

Big packages run `make` inside `make`, once per directory. Each level is numbered `make[N]`, and when the inner one fails, every outer one reports the failure again. Only the top lines matter:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 206" role="img" aria-label="Four lines of build output from top to bottom. The compiler error about main.c is the cause. The make[2] line below it names the target and directory. The make[1] and make lines further down only repeat the failure.">
    <path class="edge" d="M560 28H588" />
    <path class="edge" d="M560 78H588" />
    <path class="edge" d="M560 128H588" />
    <path class="edge" d="M560 178H588" />
    <g class="node node--call"><rect x="10" y="10" width="550" height="36" rx="8" /><text x="285" y="28">main.c:3:10: error: implicit declaration...</text></g>
    <g class="node node--proc"><rect x="10" y="60" width="550" height="36" rx="8" /><text x="285" y="78">make[2]: *** [Makefile:410: main.o] Error 1</text></g>
    <g class="node node--muted"><rect x="10" y="110" width="550" height="36" rx="8" /><text x="285" y="128">make[1]: *** [all-recursive] Error 1</text></g>
    <g class="node node--muted"><rect x="10" y="160" width="550" height="36" rx="8" /><text x="285" y="178">make: *** [all] Error 2</text></g>
    <text class="edge-label" x="672" y="32">the cause</text>
    <text class="edge-label" x="672" y="82">file and dir</text>
    <text class="edge-label" x="672" y="132">echo</text>
    <text class="edge-label" x="672" y="182">echo</text>
  </svg>
  <figcaption>Read upward from the first make error to the compiler message</figcaption>
</figure>

The `Leaving directory` line after `make[2]` tells you where the failing file is. Two habits make the cause easier to spot:

| Command | Why |
|---|---|
| <code>make 2&gt;&amp;1 &#124; tee build.log</code> | keep a copy of all output, errors included |
| `grep -n -m1 'error' build.log` | jump to the first error |
| `make` (again, without `-j`) | with parallel jobs, other output gets mixed in; a plain rerun shows only the failing step |

## Missing header or declaration

```
main.c:2:5: error: unknown type name 'time_t'
main.c:3:10: error: implicit declaration of function 'time'
```

The author forgot an `#include`. Modern GCC often suggests the header itself (`note: 'time_t' is defined in header '<time.h>'`). If it doesn't, ask the manual for the function used on that line, `time()`: try `man 2 time`, then `man 3 time`. Its SYNOPSIS starts with `#include <time.h>`. Add that line at the top of `main.c` and run `make` again.

> **Note:** since GCC 14, calling a function that was never declared is an error, not a warning. Old packages that used to build can now stop on exactly this message.

## Header file not found

```
src.c:4:10: fatal error: pkg.h: No such file or directory
```

Usually a library is missing, or rather its **development package** (the one with the headers). Find which package has the file:

| Distribution | Command |
|---|---|
| Debian, Ubuntu | `sudo apt install apt-file`, `sudo apt-file update`, then `apt-file search pkg.h` |
| Fedora | `dnf provides '*/pkg.h'` |

If the library is installed somewhere unusual, point configure at it with `CPPFLAGS=-I/path/include`, plus `LDFLAGS=-L/path/lib` for the library itself (see [Autoconf]({{ site.baseurl }}{% link _modules/16-03-autoconf.md %})). If nothing provides the header, check `README`: the code may not support your system at all.

## Other common failures

| Message | Cause and fix |
|---|---|
| `error: conflicting types for 'item'` and `note: previous declaration of 'item'` | the code declares something again, differently from a header. Remove or `#ifdef` out the bad line in the source |
| `make: cc: No such file or directory` or `cc: command not found` | the compiler isn't installed: install `build-essential` or the Fedora development groups ([Build systems]({{ site.baseurl }}{% link _modules/16-01-build-systems.md %})) |
| `make: prog: ...not found` for a program you do have | give its full path in the `Makefile` |
| same, for a program the build just made | the `Makefile` assumes `.` is in your `PATH`: change `prog` to `./prog` in the `Makefile` |
| `undefined reference to 'func'` | a linker error: a library is missing from the link. Add it, or its directory with `LDFLAGS=-L...` |

> **Key idea:** the first error is the real one: find the compiler message just above the first `make[N]: ***` line, and most fixes are a missing header, a missing `-dev` package or a missing path.
