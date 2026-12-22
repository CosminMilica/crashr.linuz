---
title: "Two zones"
order: 2
level: trusted-ca
summary: "Splitting a CA into small layers and two trust zones, choosing a memory-safe language for parsers, and keeping the design small."
topics: ["trust zones", "memory safety", "simplicity", "sandboxing"]
takeaways:
  - "Split the CA into small layers: request parsing, registration authority (RA), and signing with the CA key."
  - "Keep untrusted input in one zone and critical operations in another, with narrow reviewed paths between them."
  - "Parse hostile input in a memory-safe language and cross-check with a second implementation; a mismatch stops processing."
  - "Support only a small profile of what the standards allow, so every allowed input and output can be written down."
  - "Centralize access checks so a new endpoint without an ACL cannot ship, and drop boundaries that add no security."
---

## Layers and zones

The CA was built in three layers, each made of small services with one job:

| Layer | Job |
|---|---|
| request parsing | read the certificate request (CSR) and extract fields |
| registration authority (RA) | decide whether this requester may get this certificate |
| signing | produce the signature with the CA key |

On top of the layers sits a **dual trust zone** design: whatever touches untrusted input lives in one environment, and whatever touches critical operations lives in another. The zones are separate processes or machines with narrow, reviewed paths between them.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 219" role="img" aria-label="Two trust zones. In the untrusted zone, a sandboxed Go parser reads the certificate request. Only the parsed fields cross the boundary into the trusted zone, where a second parser compares its result, then registration policy checks run, then the HSM signs. A difference between the two parsers stops the request.">
    <defs><marker id="two-zones-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="200" height="130" rx="10" /></g>
    <g class="node node--muted"><rect x="330" y="30" width="429" height="130" rx="10" /></g>
    <text class="edge-label" x="101" y="22">untrusted zone</text>
    <text class="edge-label" x="544" y="22">trusted zone</text>
    <path class="edge" d="M185 95H345" marker-end="url(#two-zones-head)" />
    <path class="edge" d="M455 95H485" marker-end="url(#two-zones-head)" />
    <path class="edge" d="M595 95H625" marker-end="url(#two-zones-head)" />
    <path class="edge" d="M400 115V193H200" marker-end="url(#two-zones-head)" />
    <text class="edge-label" x="265" y="85">parsed fields</text>
    <text class="edge-label" x="300" y="185">mismatch</text>
    <g class="node node--proc"><rect x="15" y="75" width="170" height="40" rx="8" /><text x="100" y="95">parse CSR</text></g>
    <g class="node node--muted"><rect x="60" y="175" width="140" height="36" rx="8" /><text x="130" y="193">reject</text></g>
    <g class="node node--proc"><rect x="345" y="75" width="110" height="40" rx="8" /><text x="400" y="95">compare</text></g>
    <g class="node node--proc"><rect x="485" y="75" width="110" height="40" rx="8" /><text x="540" y="95">policy</text></g>
    <g class="node node--call"><rect x="625" y="75" width="120" height="40" rx="8" /><text x="685" y="95">HSM sign</text></g>
  </svg>
  <figcaption>Untrusted input is parsed away from the keys, and a second, independent parse must agree before anything is signed</figcaption>
</figure>

The benefit is a small blast radius. A component that can only parse cannot sign. An attacker who takes over one piece still has to get past other checkpoints to reach the key, and every boundary is a place where reviewers can ask "what may cross here?".

## Language choice

A CSR is untrusted data, often from the open internet, in a binary format (**DER**, an ASN.1 encoding) with a long history of memory-safety bugs in its parsers. So the parser was written in Go, a **memory-safe** language. The signing side used C++ where it had to fit existing infrastructure, and C++ was fenced in:

- **cross-check**: the request is parsed in Go and again in C++; if the two results differ, processing stops. This is **differential checking**: two independent implementations rarely share the same bug
- **hardening flags**: compile-time and runtime mitigations (non-executable memory, hardened allocators, stack protections) for all native code
- **validate before the boundary**: only data that has passed checks reaches the trusted zone

Late 2026 view: memory-safe languages (Go, Rust and others) are now the default advice for anything that parses hostile input, and governments and large vendors say so in public guidance. Rust has parsers and TLS libraries used in production, and Go's standard library X.509 code has had years of use and fuzzing since the book. Keep native code for the places where you must, and then isolate it.

## Less is more

The team deliberately supported only a small part of what the certificate standards allow: ordinary web server certificates with common fields. Other CA products carry support for rare attributes and extensions, and each one adds code that is hard to validate and easy to get wrong. With a narrow profile you can write down every allowed input and output and check them.

Simplicity was also an ongoing job, with two typical fixes:

- **merge services** whose boundary was not paying for itself: too many microservices raised maintenance cost without adding safety
- **centralize access checks**: ACL checks written by hand in each RPC handler were an invitation to forget one. Moving them to one place made "a new endpoint without an ACL" impossible to ship. This is the same idea as the framework approach in the Writing code section

The design also took about a decade and three iterations to reach. Start with sound principles and improve in steps; do not wait for a perfect design.

> **Note:** isolation is not free. Every extra zone and service is more to deploy, monitor and keep running; the team removed boundaries that did not add security. See [Why sandbox]({{ site.baseurl }}{% link _ctr/05-03-why-sandbox.md %}) for the container-side trade-offs.

> **Key idea:** put untrusted input in its own zone, parse it with a memory-safe language and verify the result with a second implementation, and keep the supported feature set as small as your real use case.
