---
title: "Hardening"
order: 3
level: trusted-ca
summary: "Containing third-party code, testing good and bad cases continuously, and finding bugs with sanitizers and fuzzing."
topics: ["third-party code", "sandboxing", "negative tests", "fuzzing"]
takeaways:
  - "You own your dependencies bugs: review the library, patch upstream, isolate it and treat its output as untrusted."
  - "Run libraries in a sandbox such as `nsjail`, gVisor, a micro-VM or a seccomp profile."
  - "Send good and deliberately bad requests through production every few minutes and compare with the expected result."
  - "Negative tests also prove the alarm works: an unauthorized issuance must raise the right alert."
  - "Fuzz parsers; newer libraries have had less scrutiny, and a parser crash in a CA blocks issuance."
---

## You own your dependencies' bugs

A CA depends on open-source X.509 libraries and on closed-source vendor code for its hardware key vault. Even widely used security libraries have flaws, so the team treated every dependency as part of its own attack surface:

| Step | What it gives you |
|---|---|
| review the library | a security review of the few libraries you cannot do without |
| patch upstream | fixes go back to the project, so you stop carrying a private fork |
| isolate it | run it in the untrusted zone, in a container or a lightweight sandbox |
| be defensive at the edge | treat everything a library returns as untrusted too |
| report to vendors | for closed code you cannot test deeply, tell the vendor what you find |

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 164" role="img" aria-label="A third-party library runs inside a sandbox with limited system calls and files. The caller sends it input and treats its output as untrusted, validating it again before use. A crash or leak inside the sandbox cannot reach the signing keys.">
    <defs><marker id="hard-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="250" y="10" width="220" height="140" rx="10" /></g>
    <text class="edge-label" x="360" y="30">sandbox</text>
    <path class="edge" d="M165 80H275" marker-end="url(#hard-head)" />
    <path class="edge" d="M445 80H555" marker-end="url(#hard-head)" />
    <text class="edge-label" x="220" y="70">input</text>
    <text class="edge-label" x="500" y="70">output</text>
    <g class="node node--proc"><rect x="1" y="60" width="164" height="40" rx="8" /><text x="83" y="80">your code</text></g>
    <g class="node node--call"><rect x="275" y="60" width="170" height="40" rx="8" /><text x="360" y="80">third-party</text></g>
    <g class="node node--ok"><rect x="555" y="60" width="164" height="40" rx="8" /><text x="637" y="80">validate again</text></g>
  </svg>
  <figcaption>The library cannot be trusted, so it is boxed in, and its answer is checked before anyone relies on it</figcaption>
</figure>

For the sandbox, the book's team used `nsjail`, a small process-isolation tool built on namespaces and seccomp. Today you also have container runtimes with a user-space kernel (gVisor), micro-VMs and plain seccomp profiles; see [Sandbox runtimes]({{ site.baseurl }}{% link _ctr/05-04-sandbox-runtimes.md %}) and [seccomp]({{ site.baseurl }}{% link _ctr/02-04-seccomp.md %}). Supply-chain controls for the code itself (pinning, signing, provenance) are in [Dependencies]({{ site.baseurl }}{% link _ctr/12-04-dependencies.md %}) and the Deploying code section.

## Test the bad cases too

Unit and integration tests are the baseline, and peer review checks that they were written. A CA adds a stronger habit: **negative tests** that are as numerous as the positive ones.

- every few minutes, the production pipeline is given certificate requests that should succeed and others with deliberate, serious errors, and the results are compared with what is expected
- an unauthorized issuance attempt must raise the right alarm with a clear error message, so the test proves that the alarm works
- the library of good and bad cases lets every new release get a fast, confident end-to-end check

This is a **canary** for correctness: if the CA ever starts accepting something it should refuse, you find out in minutes, from your own probes. The same pattern works for any gate: authorization, payment, input validation.

## Sanitizers, static analysis and fuzzing

- **static analysis** runs on every change, as part of review (see [SAST and secrets]({{ site.baseurl }}{% link _cicd/10-05-sast-and-secrets.md %}))
- **sanitizers** (AddressSanitizer, ThreadSanitizer) catch memory and race errors when the test suite runs on native code
- **fuzzing** feeds a parser huge numbers of mutated inputs. Parsers of file and network formats are the best targets there are

One focused fuzzing push on the CA found a crash in the Go X.509 parser. The lesson is general: **newer libraries have had less scrutiny than old ones.** A memory-safe language removes a class of bugs, not all of them; a crash in a parser is still a denial of service, and in a CA it blocks issuance. Today fuzzing is much easier to adopt (Go has had it built into `go test` since version 1.18, and OSS-Fuzz runs it continuously for open-source projects); the Testing code section covers it in depth.

> **Note:** the first time you fuzz a mature-looking library, expect findings. Budget time to triage and report them, not only to run the tool.

> **Key idea:** treat third-party code as untrusted: review it, box it in, validate what comes out, and keep testing the failure cases continuously, with fuzzing aimed at the parsers.
