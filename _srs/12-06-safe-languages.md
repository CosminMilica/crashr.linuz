---
title: "Safe languages"
order: 6
level: writing-code
summary: "Language choice as a security control: memory-safe languages remove a whole bug class, what they still leave to you, and how to harden C and C++ you must keep."
topics: ["memory safety", "Rust", "Go", "hardening flags"]
takeaways:
  - "The language can remove a whole bug class: manual memory in C and C++ caused around 70% of security bugs in some large codebases."
  - "Pick a memory-safe language for new code and anything parsing untrusted input."
  - "Memory safety is not security; injection, access control and logic errors are still possible in Rust or Go."
  - "Keep `unsafe` in a few small, greppable modules behind a safe API."
  - "For C or C++ that must stay, harden the build with FORTIFY, stack protector and PIE, then sanitize, fuzz and sandbox it."
---

## The language decides a bug class

Language, framework and library choice is usually driven by the existing codebase, available libraries and team skills. Add one more factor: **the language can remove an entire class of vulnerabilities**.

In C and C++, the programmer manages memory by hand. One mistake (reading past a buffer, using memory after it was freed, reading uninitialized data) can crash the service or let an attacker run code. How such bugs are exploited is covered in [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %}). The numbers have been steady for years. Microsoft reported around 70% of its security bugs were memory-safety issues, and the Chromium and Android teams found similar shares. Google later reported the share of memory-safety bugs in new Android vulnerabilities falling from about three quarters (2019) to about a quarter (2024) as new code moved to memory-safe languages.

**Memory-safe languages** check or manage memory for you: Java, C#, Go, Python, JavaScript, Swift and Rust. Government agencies, including US ones in 2024 and 2025, now openly advise moving to them for new development.

| Language | How it gets memory safety | Watch out for |
|---|---|---|
| Java, C#, Python, JavaScript | garbage collector, bounds checks | native extensions and JNI/FFI; deserialization bugs |
| Go | garbage collector, bounds checks | data races on shared maps and slices can still corrupt state; `unsafe`, cgo |
| Rust | ownership and borrow checker at compile time, no garbage collector | `unsafe` blocks, FFI to C; `.unwrap()` panics in services |
| Swift | automatic reference counting, bounds checks | `Unsafe*` pointer types |

> **Note:** memory safety is not the same as security. Injection, broken access control, logic errors, weak crypto and bad configuration are all still possible in Rust or Go. And `unsafe` code is the same "reviewed escape hatch" idea as before: keep it in a few small modules, wrap it in a safe API, and make it easy to grep (Rust supports `#![forbid(unsafe_code)]` on crates that need none).

## Choosing in practice

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="Decision flow. If a memory-safe language fits the component, use it and keep unsafe blocks few and reviewed. If not, C or C++ stays, so add a hardened build, then sanitizers and fuzzing in CI.">
    <defs><marker id="lang-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 45H300" marker-end="url(#lang-head)" />
    <path class="edge" d="M115 75V120" marker-end="url(#lang-head)" />
    <path class="edge" d="M220 142H260" marker-end="url(#lang-head)" />
    <path class="edge" d="M480 142H520" marker-end="url(#lang-head)" />
    <text class="edge-label" x="260" y="33">yes</text>
    <text class="edge-label" x="137" y="100">no</text>
    <g class="node node--proc"><rect x="10" y="15" width="210" height="60" rx="8" /><text x="115" y="35">memory-safe</text><text x="115" y="57">language fits?</text></g>
    <g class="node node--ok"><rect x="300" y="15" width="300" height="60" rx="8" /><text x="450" y="35">use it; keep unsafe</text><text x="450" y="57">blocks few, reviewed</text></g>
    <g class="node node--muted"><rect x="10" y="120" width="210" height="44" rx="8" /><text x="115" y="142">C/C++ stays</text></g>
    <g class="node node--call"><rect x="260" y="120" width="220" height="44" rx="8" /><text x="370" y="142">hardened build</text></g>
    <g class="node node--call"><rect x="520" y="120" width="230" height="44" rx="8" /><text x="635" y="142">sanitize + fuzz</text></g>
  </svg>
  <figcaption>Prefer memory-safe languages, and harden and test the rest harder</figcaption>
</figure>

- **New code, network-facing parsers, anything handling untrusted input:** pick a memory-safe language first. This is where memory bugs are most costly.
- **Old, stable C/C++:** do not rewrite everything. Rewriting costs risk too. Put new features in a safe language, replace the riskiest components (parsers, protocol handlers) over time, and keep the boundary between the two small.
- **Performance-critical code:** Rust, or carefully reviewed C++ behind a safe wrapper.  Measure before you assume a safe language is too slow.
- **Kernel and embedded:** Rust is accepted in the Linux kernel (since 6.1, for drivers and new subsystems); the story elsewhere is moving fast, so check current support.

## Hardening code you cannot replace

For C and C++ that stays, make bugs harder to exploit and easier to see. A reasonable GCC or Clang baseline for a Linux build:

```
-O2 -Wall -Wextra -Wformat=2 -Werror=format-security
-D_FORTIFY_SOURCE=2          # =3 on newer toolchains
-D_GLIBCXX_ASSERTIONS        # bounds checks in std::vector, std::array, ...
-fstack-protector-strong -fcf-protection
-fPIE -pie -Wl,-z,relro,-z,now
```

These do not remove the bug; they turn many of them into a crash or a harder exploit. Combine them with sanitizers and fuzzing in CI (see the last module of this section and the Testing code section), run the parser in a sandbox with a [seccomp profile]({{ site.baseurl }}{% link _ctr/02-04-seccomp.md %}), and use modern C++ habits: `std::span`, `std::string_view`, smart pointers and range-based loops, and no raw `new`/`delete` or `strcpy`.

> **Key idea:** pick a memory-safe language for new code and untrusted input; it removes the most common vulnerability class outright. Where C or C++ must stay, harden the build, sanitize and fuzz it, and sandbox it.
