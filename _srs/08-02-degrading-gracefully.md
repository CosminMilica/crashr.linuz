---
title: "Degrading gracefully"
order: 2
level: resilience
summary: "Decide in advance what your system gives up first under overload or failure: rank features, make failure cheap, and keep security working."
topics: ["graceful degradation", "failure cost", "lame duck", "UX"]
takeaways:
  - "Choose where the system breaks before overload arrives; otherwise it breaks at its weakest point, and one failure feeds the next."
  - "Free resources cheapest first: drop extras, swap in cheaper methods (elliptic curves over RSA under CPU load), keep minimal forms."
  - "Put security in the ranking and decide in a calm moment whether a check may ever be dropped."
  - "Fail early and cheaply: move authentication, validity and quota checks ahead of costly work, as SYN cookies do."
  - "A lame-duck server tells callers to send less; the app should keep what the user has and not need a fresh fetch to start."
---

## Choose where it breaks

When load goes past capacity, or capacity shrinks, a system will break somewhere. If you did not choose where, it breaks at its weakest point, which is rarely the safest one. And one failure feeds the next: a full disk crashes a service, the crash shrinks capacity, the load on the survivors rises.

**Controlled degradation** means you choose the order in which things are given up, and build switches for it ahead of time.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 134" role="img" aria-label="Four steps as load or damage grows. Normal: everything works. Trim: switch off rarely used or costly features. Protect: keep only the critical paths and security checks. Last resort: serve a static or cached answer, or refuse politely.">
    <defs><marker id="degr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 40H198" marker-end="url(#degr-head)" />
    <path class="edge" d="M361 40H398" marker-end="url(#degr-head)" />
    <path class="edge" d="M561 40H598" marker-end="url(#degr-head)" />
    <text class="edge-label" x="380" y="112">more load or damage, more you give up</text>
    <g class="node node--ok"><rect x="1" y="18" width="160" height="44" rx="8" /><text x="81" y="40">normal</text></g>
    <g class="node node--proc"><rect x="200" y="18" width="160" height="44" rx="8" /><text x="280" y="40">trim extras</text></g>
    <g class="node node--call"><rect x="400" y="18" width="160" height="44" rx="8" /><text x="480" y="40">core only</text></g>
    <g class="node node--muted"><rect x="600" y="18" width="159" height="44" rx="8" /><text x="680" y="40">last resort</text></g>
  </svg>
  <figcaption>Each step is a switch you built and tested before you needed it</figcaption>
</figure>

Ways to free resources, cheapest first:

- Turn off rarely used or expensive features. A mail site can fall back to a plain page that still opens messages but drops search suggestions and fancy styling.
- Swap an expensive method for a cheaper one with similar strength. Example: many TLS servers accept both RSA and elliptic-curve certificates. Private-key operations are cheaper with elliptic curves, so under CPU pressure you can drop the RSA option and serve more handshakes. (Check your client mix first.)
- Rank services by how much the business and its security depend on them, and keep a minimal form of each in proportion.

Server-side switches act in seconds. Switches in client apps wait for users to update, and old versions linger, so keep critical decisions out of clients.

> **Note:** security must be in the ranking. Is it acceptable to let users in when the second factor service is down? A low-risk app may say yes for a while; a bank should say no and accept the outage. Decide in a calm moment, write it down, and never let degradation quietly remove a check that you consider non-negotiable.

## Make failure cheap

Every failed operation still costs something: CPU, memory, a connection, bandwidth. Aggressive retries multiply that cost. The fix is to fail **early**, before the expensive part:

1. Measure the cost of each operation (for example in a load test), starting with the most frequent or most critical ones.
2. Find the stage where that cost is spent.
3. Move cheap checks, such as authentication, request validity and quota, ahead of costly work such as allocating memory, reading data or starting a transaction.

SYN cookies are the classic case: the server holds no memory for a connection until the client has proved it can receive replies (see [Floods & reflection]({{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %})). A CAPTCHA, or a proof-of-work challenge, in front of the costliest action is the same idea.

A server that knows it is getting unhealthy can go into **lame-duck mode**: it keeps serving what it has, but tells callers (through a health check or a response header) to send less. Load balancers react to this much faster than to timeouts, and fewer resources go into serving errors. Kubernetes readiness probes and a load balancer's connection draining are today's versions of it.

If instances become idle because of a security event (a service drained, a pool isolated), you can reuse their capacity, but only after the data that an investigation needs has been saved.

## Fail where the user can still work

Degraded behaviour is also design for people:

- Say what is wrong and which data may be stale, and disable features that are no longer safe, instead of hiding the problem.
- Keep what you have. A chat app whose user switched devices can still show old messages, since their authenticity did not change. An app that shows a blank screen because one backend call timed out is the opposite.
- Do not make start-up depend on a fresh fetch. If the app only opens after contacting the server, any outage is an outage for everyone, and fixing it is slow because it depends on app updates.
- Offline modes and cached content are real features. They may need real UX work.

> **Key idea:** pick the order in which the system gives things up before overload arrives: trim extras, protect the critical paths and the security checks, fail early and cheaply, and always keep what the user already has.
