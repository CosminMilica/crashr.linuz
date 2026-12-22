---
title: "One door"
order: 1
level: safe-proxies
summary: "A safe proxy is the single guarded path to production: every administrative action is checked, logged and rate limited before it reaches the target."
topics: ["safe proxy", "audit", "rate limiting", "zero touch"]
takeaways:
  - "A safe proxy is the only way to change production; put it in front and rules live in one place, even for systems you cannot edit."
  - "One door gives audit, central access control, approval for risky actions and rate limits that slow a mistake."
  - "The goal is zero touch: nobody changes production by hand without automation, a software check or a loud break-glass path."
  - "A proxy people can walk around is a suggestion, not a control; the target must refuse everyone else."
  - "You rarely build from scratch: bastions, session managers and identity-aware proxies are common starting points."
---

## The problem

Your systems are designed for least privilege and fast recovery, yet some account can still do real damage. It may be an attacker holding a stolen admin session, or a tired engineer who types the wrong scope selector. You also may not be able to rebuild the system: it is old, closed source, or too big to change this quarter.

A **proxy** is the cheap lever. Instead of changing the target, you put something in front of it and make every connection go through that. New security and reliability rules then live in one place. A **safe proxy** is a proxy built for one job: it is the only way a person or a script may change the state of production.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 174" role="img" aria-label="Two rows. Before: an engineer connects directly with ssh to a server and gets a full shell, with no record and no limits. After: the engineer sends a request to a safe proxy, which forwards one allowed call to the same server.">
    <defs><marker id="door-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H271" marker-end="url(#door-head)" />
    <path class="edge" d="M461 40H581" marker-end="url(#door-head)" />
    <path class="edge" d="M151 130H271" marker-end="url(#door-head)" />
    <path class="edge" d="M461 130H581" marker-end="url(#door-head)" />
    <text class="edge-label" x="211" y="28">direct ssh</text>
    <text class="edge-label" x="521" y="28">full shell</text>
    <text class="edge-label" x="211" y="118">request</text>
    <text class="edge-label" x="521" y="118">one call</text>
    <g class="node node--muted"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">engineer</text></g>
    <g class="node node--muted"><rect x="271" y="20" width="190" height="40" rx="8" /><text x="366" y="40">no checks</text></g>
    <g class="node node--call"><rect x="581" y="20" width="138" height="40" rx="8" /><text x="650" y="40">server</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="150" height="40" rx="8" /><text x="76" y="130">engineer</text></g>
    <g class="node node--ok"><rect x="271" y="110" width="190" height="40" rx="8" /><text x="366" y="130">safe proxy</text></g>
    <g class="node node--call"><rect x="581" y="110" width="138" height="40" rx="8" /><text x="650" y="130">server</text></g>
  </svg>
  <figcaption>Top: direct access means anything can be typed and nothing is recorded. Bottom: the proxy sees every request first</figcaption>
</figure>

## What the door gives you

| Benefit | Why it matters | How |
|---|---|---|
| Audit of every action | you can answer "who did what, when" after an outage or a break-in | the proxy writes one log record per request, tied to the caller's identity |
| Central access control | one policy to read, test and review instead of a thousand host configs | allow lists per role and per operation |
| Approval for risky actions | one person alone cannot do the most dangerous things | a second person must say yes before the proxy runs it |
| Rate limiting | a mistake spreads slowly, so someone has time to notice and stop it | for example, at most a few restarts per minute across the fleet |
| Works on systems you cannot edit | old and closed-source targets get new rules without a patch | the extra logic sits in the proxy |
| One place to improve | each new check helps every user at once | ship it in the proxy, not in every tool |

The approval step is called multi-party authorization (MPA); the Least privilege section of this course covers it in detail.

## Zero touch as a goal

The idea behind the pattern: nobody should change production by hand. Every change should be made by automation, or be checked by software before it runs, or go through a break-glass path that is loud and audited. The safe proxy is one tool for this. Google, where the book's authors work, estimated that about 13% of the outages it analysed could have been prevented or softened by this approach. That is a Google figure from the book, not a general law, but it shows the order of magnitude: a lot of outages start with a human at a shell.

> **Note:** a safe proxy only helps if the target refuses everyone else. A proxy that people can walk around is a suggestion, not a control. Making the door the only door is the subject of the module on [costs and traps]({{ site.baseurl }}{% link _srs/03-03-costs-and-traps.md %}).

## Where you meet it today

You do not need to build it from scratch. Common forms in 2026:

- **Bastion or jump host** with session logging: a basic version, as long as nothing else reaches the servers.
- **Identity-aware access proxies and session managers** from cloud providers and open-source projects (for example AWS Systems Manager Session Manager, Google Cloud IAP TCP forwarding, Teleport, HashiCorp Boundary). They tie a session to a person, log it, and in some products add approval.
- **Command-level proxies** that run a pre-registered command on the caller's behalf. The next module, [A command proxy]({{ site.baseurl }}{% link _srs/03-02-command-proxy.md %}), shows how one works.

Access to a Kubernetes API server follows the same shape: the API server is the one door, with authentication, authorization and audit logs in front of every change (see [The API server]({{ site.baseurl }}{% link _ctr/08-02-api-server.md %})).

> **Key idea:** a safe proxy is one guarded door to production. It adds audit, policy, approval and rate limits without changing the target, and it works only when the target accepts nothing else.
