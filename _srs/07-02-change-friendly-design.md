---
title: "Change-friendly design"
order: 2
level: designing-for-change
summary: "Four architecture habits that make emergency and routine security changes cheap: fresh dependencies, frequent releases, immutable containers and shared control points."
topics: ["dependencies", "containers", "microservices", "control plane"]
takeaways:
  - "Make a patch a normal release: keep dependencies current, rebuild and redeploy on a schedule, release often with automated tests."
  - "A new library release does nothing for you until you rebuild."
  - "Patch the image, not the machine: containers are immutable, patch independently of the host and can be found by digest."
  - "Alert on image age and let the cluster admit only recently built images."
  - "A shared edge, gateway or library means one fix covers many services, though shared points are shared risks."
---

## Build so a patch is a normal release

When a critical fix lands, the best case is that you can ship it exactly like yesterday's feature. Four habits get you there. Most of them can be adopted late in a system's life; only the last one is mainly an architecture decision.

| Habit | Why it helps | What to do |
|---|---|---|
| keep dependencies current | the fix is one small step, not a merge of two years of changes | track upstream releases, accept updates continuously |
| rebuild and redeploy often | a patch only reaches production through a rebuild | scheduled rebuilds, even with no code change |
| release often, with automated tests | small releases are easy to understand and rarely rolled back | tests decide whether a release ships, not a person's nerves |
| use containers and shared control points | one place to patch, one place to look | immutable images, a common edge, shared libraries |

## Current dependencies, frequent rebuilds

If you sit on the latest minor release of a library, a security patch is usually a one-line bump. If you are three major versions behind, the same fix means a migration under pressure. Large open-source projects publish clear security policies and back-port fixes to supported branches, but you only benefit if you are on a supported branch. A new release does nothing for you until you **rebuild**: so rebuild on a schedule, and an emergency rollout will pick up whatever is newest. Update bots and lockfiles make this routine; see [Update bots]({{ site.baseurl }}{% link _cicd/05-04-update-bots.md %}) and [Staying current]({{ site.baseurl }}{% link _cicd/05-05-staying-current.md %}).

<figure class="flow" style="--w: 746px">
  <svg viewBox="-2 -2 746 164" role="img" aria-label="The patch path: an upstream fix is released, you bump and rebuild, automated tests run, a new image lands in the registry, and it rolls out. A monitor that watches image age raises an alarm and sends you back to rebuild whenever a running image is older than your limit.">
    <defs><marker id="chfr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M129 30H153" marker-end="url(#chfr-head)" />
    <path class="edge" d="M282 30H306" marker-end="url(#chfr-head)" />
    <path class="edge" d="M435 30H459" marker-end="url(#chfr-head)" />
    <path class="edge" d="M588 30H612" marker-end="url(#chfr-head)" />
    <path class="edge" d="M218 100V52" marker-end="url(#chfr-head)" />
    <text class="edge-label" x="258" y="80">rebuild</text>
    <g class="node node--muted"><rect x="1" y="10" width="128" height="40" rx="8" /><text x="65" y="30">upstream fix</text></g>
    <g class="node node--proc"><rect x="154" y="10" width="128" height="40" rx="8" /><text x="218" y="30">bump+build</text></g>
    <g class="node node--proc"><rect x="307" y="10" width="128" height="40" rx="8" /><text x="371" y="30">auto tests</text></g>
    <g class="node node--call"><rect x="460" y="10" width="128" height="40" rx="8" /><text x="524" y="30">new image</text></g>
    <g class="node node--ok"><rect x="613" y="10" width="128" height="40" rx="8" /><text x="677" y="30">roll out</text></g>
    <g class="node node--muted"><rect x="111" y="102" width="214" height="40" rx="8" /><text x="218" y="122">image age alarm</text></g>
  </svg>
  <figcaption>The same pipeline serves the Tuesday feature and the Friday emergency; the age alarm makes sure nothing old keeps running</figcaption>
</figure>

## Containers: patch the image, not the machine

A container image bundles an application with its libraries, apart from the host. That decoupling buys three things.

- **Independent patching.** You can patch the host kernel without touching the application image, and the other way round.
- **Immutability.** Nobody logs in to fix a running container. You build a patched image and replace the old one, so a patch rolls out with the same canary, monitoring and tests as any release.
- **Content addressing.** An image digest says exactly what is running. When a new vulnerability is announced, you query the registry and your deployment records for the affected digests instead of scanning every node.

Two guardrails complete the picture: **alert on the age** of running images and redeploy before they get old, and let the cluster **admit only recently built images** so an old, unpatched one cannot be redeployed by accident. The container course covers [scanning and patching]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %}) and [updating hosts]({{ site.baseurl }}{% link _ctr/06-02-updating.md %}) in detail.

## Shared control points

When many services share one front door, one fix at the door protects all of them. A reverse proxy or gateway at the edge can terminate TLS, limit renegotiation, absorb floods, speed up protocol upgrades and enforce authentication before any backend is touched. A shared RPC or client library does the same on the inside: add mutual authentication in one library and every team gets it with a version bump.

<figure class="flow" style="--w: 604px">
  <svg viewBox="-2 -2 604 214" role="img" aria-label="Clients send requests to a shared edge proxy, the data plane. A control plane below pushes policy and configuration up to the proxy. The proxy forwards requests to three backend services. A fix applied to the proxy or to its policy protects all three backends at once.">
    <defs><marker id="chfs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 90H178" marker-end="url(#chfs-head)" />
    <path class="edge" d="M328 78L398 32" marker-end="url(#chfs-head)" />
    <path class="edge" d="M328 90H398" marker-end="url(#chfs-head)" />
    <path class="edge" d="M328 102L398 148" marker-end="url(#chfs-head)" />
    <path class="edge" d="M253 160V112" marker-end="url(#chfs-head)" />
    <text class="edge-label" x="300" y="140">policy</text>
    <g class="node node--muted"><rect x="1" y="70" width="110" height="40" rx="8" /><text x="56" y="90">clients</text></g>
    <g class="node node--call"><rect x="178" y="68" width="150" height="44" rx="8" /><text x="253" y="90">edge proxy</text></g>
    <g class="node node--proc"><rect x="178" y="162" width="150" height="40" rx="8" /><text x="253" y="182">control plane</text></g>
    <g class="node node--ok"><rect x="400" y="10" width="150" height="40" rx="8" /><text x="475" y="30">service A</text></g>
    <g class="node node--ok"><rect x="400" y="70" width="150" height="40" rx="8" /><text x="475" y="90">service B</text></g>
    <g class="node node--ok"><rect x="400" y="130" width="150" height="40" rx="8" /><text x="475" y="150">service C</text></g>
  </svg>
  <figcaption>Data plane handles requests, control plane holds policy: change the policy once, every service behind it changes</figcaption>
</figure>

The split between the **data plane** (the traffic) and the **control plane** (the configuration that steers it) is what a service mesh or an API gateway gives you today. The same layout supports zero-trust networking inside the network: each service proves who it is to the others, whatever network it sits on. The mesh mechanics are in [Mesh & mTLS]({{ site.baseurl }}{% link _ctr/14-05-service-mesh.md %}).

> **Note:** shared points are also shared risks, and many small services mean many things to patch and inventory. The benefits only show up if each service stays simple, with few dependencies and a clear owner. A well-structured modular monolith with one pipeline can be easier to change than fifty neglected services.

> **Key idea:** make the patch path ordinary: current dependencies, frequent automated rebuilds, immutable images you can query by digest, and a few shared control points where one fix covers many services.
