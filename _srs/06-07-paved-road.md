---
title: "Hard to misuse"
order: 7
level: understandability
summary: "Application frameworks with safe defaults, and APIs that are easy to use correctly and hard to misuse, cryptography included."
topics: ["application frameworks", "secure defaults", "API usability", "crypto libraries"]
takeaways:
  - "Too many framework choices means nobody can say what holds across the system, so a paved road wires safe choices together."
  - "Defaults are the point: refuse to start without an authorization policy, and treat no rule as no access."
  - "Make loosening a safe default a visible, reviewable change, and treat the framework as a product people want to use."
  - "APIs should be hard to misuse: a contextually autoescaping template cannot produce XSS from the data passed in."
  - "Use a small opinionated crypto library like Tink or libsodium, and know its limits, such as hashed card numbers being guessable."
---

## Too many choices is a risk

A mature platform has many frameworks: for RPC, authentication, authorization, logging, metrics, deployment, quotas, load balancing. Each is flexible, and all together they offer more combinations than anyone can keep in mind. The result is that each team assembles its own stack, and nobody can say what holds across the system.

An **application framework** (also called "batteries included" or full-stack) fixes this: it picks a standard set of sub-frameworks, wires them together with sensible defaults, and guarantees that they work together. Developers write business logic on top. Today the same idea goes by the names **paved road** or **golden path**: a supported way to build a service that already includes the safe choices.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Your service</span><span class="stack-mode">you write this</span></div>
    <ul><li>Business logic</li><li>Service-specific policy</li><li>Config</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Application framework</span><span class="stack-mode">opinionated, with safe defaults</span></div>
    <ul><li>Deny unless allowed</li><li>Deadlines</li><li>Audit log</li><li>Health checks</li><li>Quotas</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Shared building blocks</span></div>
    <ul><li>RPC and mTLS</li><li>Authn and authz</li><li>Logging and metrics</li><li>Deploy and rollout</li></ul>
  </div>
  <figcaption>Teams pick the business logic and the policy; the framework picks and wires everything else</figcaption>
</figure>

### What goes in

A framework worth the name covers everything that must hold for every service:

| Area | Examples |
|---|---|
| request handling | dispatch, forwarding, deadline propagation, input handling |
| security | authentication, authorization, audit of data access |
| operations | logging, error reporting, health checks, metrics, dashboards, alerts |
| load | quotas, load balancing, load shedding |
| delivery | build, config and binary rollout, integration and load tests |

### Defaults are the whole point

A developer exposes a new service through their favourite RPC library and sets up authentication, then forgets authorization. The service works in testing. In production, any authenticated caller can reach every method, which breaks least privilege, and one method might be powerful. A framework prevents this by **refusing to start without an authorization policy**, and by treating "no rule" as "no access".

The same goes for other settings. Set safe values (timeouts, limits, TLS on, verbose errors off) as the default and make loosening them a visible, reviewable change. A framework also gives teams a shared vocabulary for monitoring, capacity and rollouts, which helps the people who work across teams, such as on-call engineers.

> **Note:** a framework is also a bet. If it is hard to use, people go around it and you have no framework in practice. Treat the framework as a product with users: documentation, a fast path for the common case, and an owner who fixes friction.

## APIs people use correctly

Secure-by-construction APIs have a second benefit besides safety: developers stop being responsible for the invariant. Their code is shorter and their review is simpler. To get adoption:

- follow patterns developers already know;
- keep the safe path as easy as the unsafe one, or easier;
- give clear errors when the API is misused.

A good example is a **contextually autoescaping HTML template**. To a developer it works like any template: put data in a placeholder. The engine chooses the escaping for the context (text, attribute, URL, script) and applies it. Rendering such a template cannot produce XSS from the data passed in, however hostile. Go's `html/template`, Jinja2 with autoescape on, and the escaping built into modern UI libraries such as React's JSX work this way.

### Example: cryptography

Cryptographic code is where the gap between "looks right" and "is right" is widest. Ciphertext always looks unreadable; the flaw may only show in how the system answers errors, enough for an attacker to decrypt data one probe at a time (a padding oracle). Reusing a nonce with AES-GCM silently destroys its authentication. Code written by non-specialists commonly has serious flaws.

The cure is a library with a small, opinionated surface. Google's Tink is the book's example; libsodium (NaCl) takes the same approach. Features that matter:

| Principle | What it looks like |
|---|---|
| hard to misuse | no way to set a nonce by hand; only authenticated encryption (AEAD) is offered |
| few choices | one or two vetted algorithms per job, not a menu of every cipher mode |
| no raw keys in code | the API takes a handle to a key held by a key management service, not bytes you may paste into a repo |
| agility | key rotation and deprecation of broken algorithms are built in |

Know what a library does **not** promise. A safe crypto API does not stop you from choosing the wrong design: hashing credit card numbers to "protect" them is unsafe because the space of card numbers is small enough to guess, and no library check will say so. A web framework that escapes HTML does not protect your business logic from a missing permission check. When you review code, ask "what property does this library guarantee, and what is still on us?".

> **Key idea:** build a paved road: a framework that wires together the safe choices, denies by default, and offers APIs that are easy to use right and hard to misuse. Then each team inherits the invariants instead of rebuilding them, and reviewers know where to look.
