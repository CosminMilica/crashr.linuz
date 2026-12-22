---
title: "Frameworks"
order: 1
level: writing-code
summary: "Why shared frameworks beat vigilance: one hardened place for authentication, logging, limits and retries, shown with an interceptor chain for service backends."
topics: ["frameworks", "interceptors", "invariants", "reuse"]
takeaways:
  - "Vigilance does not scale; put each invariant in one shared framework so a bug class is fixed once for every service."
  - "Frameworks give every service the same blocks: auth, logging, rate limits, deadlines, retries and health checks."
  - "A request flows through a chain of interceptors; an error stops later steps, but the after steps that ran still log the denial."
  - "The context object carries the verified caller and the deadline, so later steps do not re-parse credentials."
  - "Do not invent cryptography; use a maintained library like Tink or libsodium and keep it updated."
---

## Vigilance does not scale

A secure and reliable service depends on **invariants**: every query is built from developer-controlled text, every request is authorized, every retry backs off. In a small codebase you can keep them in your head. In a large one you cannot, and neither can a reviewer. To judge one function, a reviewer would have to know every caller up the chain and which arguments carry user input.

Training developers and reviewing code both still matter. But even good engineers slip, and reviewers get bored by the hundredth template or error path. The better move is to put each invariant in **one shared place** that every service uses:

| Approach | What happens when you find a new bug class |
|---|---|
| each team writes its own checks | you hunt for the same mistake in every service |
| everyone follows a guideline | you retrain people and re-review all the code |
| a shared framework or library | you fix it once and every service gets the fix on its next update |

A framework is not magic: attackers can still find a new class of bug, or a bug in the framework itself. The gain is that the fix lives in one place.

## What a framework gives you

Almost every service needs the same building blocks. Writing them again per service is expensive and gives you a patchwork of different bugs.

| Block | Security side | Reliability side |
|---|---|---|
| authentication | verifies who is calling | rejects bad calls cheaply, before real work |
| authorization | checks what the caller may do | one place to audit and test |
| logging | records who did what | the same fields everywhere, so tools can parse them |
| rate limiting | slows abusers | protects the service from overload |
| deadlines and cancellation | stops hung work being used for attacks | frees resources once the caller gave up |
| retries with backoff | none | avoids retry storms (see the Denial of service section) |
| metrics and health checks | feeds detection | lets the load balancer drain a sick instance |

The developer only customizes a block (which roles may call this method, which fields to log) and never touches the code that verifies certificates or stores logs. Business logic stays separate from common functions, which also makes it easier to read and reason about.

> **Note:** do not build what already exists. For cryptography, use a well-established library such as Tink or libsodium, never your own scheme. Before you adopt any framework, check that it is actively maintained, and keep it updated (see [Staying current]({{ site.baseurl }}{% link _cicd/05-05-staying-current.md %})).

## An interceptor chain

Service backends often follow the same shape. A request passes through a chain of **interceptors**. Each has a *before* step and an *after* step around the real handler. Today you meet this as gRPC interceptors, HTTP middleware in Go, Express or Django, or servlet filters.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 215" role="img" aria-label="A request passes in order through logging, authentication, authorization, rate limiting and the handler. When authorization fails, the handler is skipped and the call ends with a denied error. The after steps of the interceptors that already ran, authentication and then logging, still run in reverse order, so the denial is logged.">
    <defs><marker id="frame-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 42H165" marker-end="url(#frame-head)" />
    <path class="edge" d="M285 42H320" marker-end="url(#frame-head)" />
    <path class="edge" d="M440 42H475" marker-end="url(#frame-head)" />
    <path class="edge" d="M595 42H630" marker-end="url(#frame-head)" />
    <path class="edge" d="M380 64V128" marker-end="url(#frame-head)" />
    <path class="edge" d="M300 150H70V66" marker-end="url(#frame-head)" />
    <text class="edge-label" x="418" y="100">deny</text>
    <text class="edge-label" x="150" y="178">after steps still run:</text>
    <text class="edge-label" x="150" y="196">the denial is logged</text>
    <g class="node node--proc"><rect x="10" y="20" width="120" height="44" rx="8" /><text x="70" y="42">logging</text></g>
    <g class="node node--proc"><rect x="165" y="20" width="120" height="44" rx="8" /><text x="225" y="42">authn</text></g>
    <g class="node node--call"><rect x="320" y="20" width="120" height="44" rx="8" /><text x="380" y="42">authz</text></g>
    <g class="node node--proc"><rect x="475" y="20" width="120" height="44" rx="8" /><text x="535" y="42">rate limit</text></g>
    <g class="node node--ok"><rect x="630" y="20" width="120" height="44" rx="8" /><text x="690" y="42">handler</text></g>
    <g class="node node--muted"><rect x="300" y="130" width="160" height="40" rx="8" /><text x="380" y="150">error: denied</text></g>
  </svg>
  <figcaption>Interceptors run in order; a failure skips the rest, but the after steps of those already run still execute</figcaption>
</figure>

Rules that make this chain useful:

- An error in any step stops the later steps. The *after* steps of steps that already ran still run, in reverse order. So a denied request never reaches the handler, yet the denial is still logged.
- Interceptors share state through a **context object**: the authentication step puts the verified caller there, and later steps read it instead of re-parsing credentials.
- The context also carries the **deadline**. If the request cannot finish in time, the framework cancels it and answers early.
- Dependencies can be declared *hard* (service is unhealthy without it) or *soft*. The framework watches them and takes an instance out of rotation when a hard one is gone.
- Retries to a dependency use exponential backoff with jitter, offered as a call option so nobody hand-writes a loop.

A minimal Go shape, in the standard `net/http` style:

```go
type Middleware func(http.Handler) http.Handler

func Chain(h http.Handler, m ...Middleware) http.Handler {
    for i := len(m) - 1; i >= 0; i-- {
        h = m[i](h) // the first middleware ends up outermost
    }
    return h
}

// Chain(handler, Logging, Authn, Authz, RateLimit)
```

> **Key idea:** put the invariants every service needs (identity, access checks, logs, limits, retries) into one shared framework, so a fix is made once and developers only write business logic.
