---
title: "Security boundaries"
order: 6
level: understandability
summary: "The trusted computing base for a property, why a small one is easier to understand and safer, and how splitting a system shrinks it."
topics: ["TCB", "security boundary", "microservices", "web origins"]
takeaways:
  - "The trusted computing base (TCB) is whatever must be correct for one property to hold; it belongs to the property, not the system."
  - "Smaller is better: code in the TCB without needing to be adds risk and reading time."
  - "Split the app into services with their own data and per-service database accounts so catalog bugs cannot reach addresses."
  - "A boundary is real only if the interface is narrow; an RPC `GetAddress(user_id)` open to any user puts the frontend in the TCB."
  - "Require a short-lived signed token naming the user, and match boundaries to the threat, such as a separate web origin for XSS."
---

## The trusted computing base

For any security property, there is a set of components that must work correctly for the property to hold: hardware, software, even people. That set is the **trusted computing base (TCB)** for that property. If something outside it misbehaves, even maliciously, the property must still hold. The line between the TCB and everything else is a **security boundary**. Everything crossing it (data, ordering, timing) is treated as hostile.

Two points to keep in mind:

- **A TCB belongs to a property, not to a system.** For "one OS user cannot read another's memory", the TCB is the kernel, privileged daemons and the CPU's memory protection. For "a user's shipping address is visible only to that user", the TCB is whatever code touches that data, and your web server is *in* it, although it is outside the first one.
- **Smaller is better.** You must understand all of the TCB to claim the property, and a bug anywhere in it breaks the property. Code that is in the TCB without needing to be adds risk and reading time.

Because a TCB must be isolated, with a clear interface and correctness that does not rely on outsiders, it also tends to be its own **failure domain**. That helps reliability reasoning too (the Resilience section goes deeper).

## Shrinking the TCB with a split

Take a shop that sells widgets, and the property "only the user can see their own shipping address". Start with one application and one database:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 194" role="img" aria-label="One large box labelled with the property 'address data stays private' contains the whole monolith: catalog browsing, product reviews, cart and checkout, and one database. Every part is inside the trusted computing base, so a flaw in catalog search can expose addresses.">
    <g class="node node--call"><rect x="1" y="1" width="738" height="188" rx="12" /><text x="370" y="24">TCB for address data: the entire application and its database</text></g>
    <g class="node node--muted"><rect x="20" y="60" width="150" height="50" rx="8" /><text x="95" y="85">catalog</text></g>
    <g class="node node--muted"><rect x="190" y="60" width="150" height="50" rx="8" /><text x="265" y="85">reviews</text></g>
    <g class="node node--muted"><rect x="360" y="60" width="170" height="50" rx="8" /><text x="445" y="85">cart, checkout</text></g>
    <g class="node node--proc"><rect x="20" y="126" width="510" height="44" rx="8" /><text x="275" y="148">one database, every part can read all of it</text></g>
    <g class="node node--muted"><rect x="550" y="60" width="170" height="110" rx="8" /><text x="635" y="108">one process</text><text x="635" y="132">one kernel</text></g>
  </svg>
  <figcaption>In a monolith everything shares one TCB, even the catalog search that has nothing to do with addresses</figcaption>
</figure>

An SQL injection in catalog search or a remote-code-execution bug in the web server can now reach addresses. The fix is not "be more careful"; it is to make that code **outside** the TCB. Split the application into services with their own data, and have them treat each other's calls as untrusted:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 254" role="img" aria-label="A browser calls a web frontend. The frontend calls a catalog backend with its own database, and a purchasing backend with its own database. The purchasing backend and its database sit inside a highlighted box labelled TCB for address data. The catalog backend is outside it.">
    <defs><marker id="sb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 115H168" marker-end="url(#sb-head)" />
    <path class="edge" d="M301 105L368 52" marker-end="url(#sb-head)" />
    <path class="edge" d="M531 40H588" marker-end="url(#sb-head)" />
    <path class="edge" d="M531 200H588" marker-end="url(#sb-head)" />
    <g class="node node--ok"><rect x="346" y="134" width="392" height="108" rx="12" /><text x="542" y="152">TCB for address data</text></g>
    <path class="edge" d="M301 125L368 188" marker-end="url(#sb-head)" />
    <g class="node node--muted"><rect x="1" y="95" width="110" height="40" rx="8" /><text x="56" y="115">browser</text></g>
    <g class="node node--proc"><rect x="170" y="95" width="131" height="40" rx="8" /><text x="235" y="115">frontend</text></g>
    <g class="node node--proc"><rect x="370" y="20" width="161" height="40" rx="8" /><text x="450" y="40">catalog</text></g>
    <g class="node node--muted"><rect x="590" y="20" width="148" height="40" rx="8" /><text x="664" y="40">catalog db</text></g>
    <g class="node node--proc"><rect x="370" y="180" width="161" height="40" rx="8" /><text x="450" y="200">purchasing</text></g>
    <g class="node node--muted"><rect x="590" y="180" width="140" height="40" rx="8" /><text x="660" y="200">orders db</text></g>
  </svg>
  <figcaption>A flaw in the catalog can no longer reach address data: the catalog has no path to that database</figcaption>
</figure>

The TCB is now the purchasing service, its database and their dependencies. The data is separated either by separate databases or, more commonly, one database server with separate schemas and per-service database accounts that are granted only their own tables.

> **Note:** a boundary is as strong as its isolation mechanism. Two services in separate processes are separated by the OS; in separate containers or VMs, by more. A shared kernel or hypervisor is part of the TCB of each. See [Why sandbox]({{ site.baseurl }}{% link _ctr/05-03-why-sandbox.md %}) for the isolation ladder.

## A boundary is only real if the interface is narrow

You cannot draw a dashed line around a component and declare it a TCB. You must look at what its interface lets callers do. Suppose the purchasing service has an RPC `GetAddress(user_id)` that the frontend may call for any user. An attacker who owns the frontend asks for every user's address. In effect, the frontend is *inside* the TCB, because it can do whatever the backend lets it.

Two ways to fix that:

| Option | Effect |
|---|---|
| treat the frontend as part of the TCB | simple, but now the big, exposed component carries the property |
| require **proof of the end user's request** with each call | a compromised frontend can only act for users who are logged in right now |

The second one is done with a short-lived, signed token that an authentication service issues in exchange for the user's session or OAuth token, and that names the user and the intended audience. Today this is usually a signed JWT, and the OAuth token exchange standard (RFC 8693) describes the swap. The backend serves address data only against a valid token, so a breach of the frontend leaks at most the data of the people actively using it, not the whole table.

## The threat model decides the boundary

The same system has different TCBs for different threats. In the browser's security model the unit of trust is the **web origin** (scheme, host, port): script running in an origin can read and change everything that origin can reach. If browsing and checkout both run in `https://shop.example.com`, then an XSS bug in the catalog page gives an attacker the checkout too. For *this* threat the web frontend is in the TCB.

Add a boundary that matches the threat: serve checkout and profile from `https://checkout.example.com`, a separate origin and frontend, and make sure checkout is not also reachable under the main host. Then catalog XSS stays in the catalog origin.

| Threat | Boundary that matches it |
|---|---|
| bug in backend code or SQL injection | service split, separate data, per-service credentials |
| XSS in the browser | separate web origin, plus controls like a Content Security Policy |
| noisy or compromised neighbour | OS, container or VM isolation |
| a stolen insider credential | separate identities, per-service roles, short-lived access |

> **Key idea:** for each property that matters, ask "what must be correct for this to hold?", then shrink that set with boundaries that match the threat and interfaces narrow enough that crossing them gives away little. A small TCB is more secure and easier to understand.
