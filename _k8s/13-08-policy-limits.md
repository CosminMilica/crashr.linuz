---
title: "Policy limits"
order: 8
level: ingress-gateway
summary: "What NetworkPolicy does not promise: layer 4 only, startup timing, hostNetwork Pods, existing connections, and the list of things the API cannot express."
topics: ["layer 4", "startup", "hostNetwork", "existing connections"]
takeaways:
  - "NetworkPolicy is layer 4 only (TCP, UDP, SCTP); do not test it with `ping`, test a TCP connection."
  - "A plugin applies a new policy with a delay, so a new Pod may start unprotected or briefly with no connectivity; retry connections."
  - "Whether a policy change cuts an open connection is up to the plugin."
  - "`hostNetwork` Pods are usually treated as traffic from the node IP, so an `ipBlock` rule can allow them."
  - "The API has no deny rules, no per-namespace default, no Service targeting, no TLS or HTTP rules and no logging."
---

## Layer 4 only

NetworkPolicy knows IP addresses, ports and the protocols TCP, UDP and SCTP (SCTP only if the plugin supports it). For anything else the behaviour depends on the plugin:

- A "deny all" policy is only guaranteed to block TCP, UDP and SCTP. What happens to ARP or ICMP (ping) is undefined.
- The same goes for allow rules: when you allow a Pod as a source or destination, whether its ICMP is allowed differs between plugins.

So do not test a policy with `ping` and conclude it works or does not work. Test with a TCP connection to the port you care about.

## When a policy takes effect

A plugin takes some time to process a new policy, and the API does not tell you when it is done. That has consequences for new Pods:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="A timeline of a new Pod under a NetworkPolicy. The Pod is created, the network plugin applies isolation rules, and the allow rules arrive at the same time or shortly afterwards. In the gap the Pod may have no connectivity at all. If the Pod is created before the plugin has handled the policy, it can start unprotected until the isolation rules arrive.">
    <defs><marker id="lim8-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 50H251" marker-end="url(#lim8-head)" />
    <path class="edge" d="M431 50H501" marker-end="url(#lim8-head)" />
    <text class="edge-label" x="211" y="38">then</text>
    <text class="edge-label" x="466" y="38">then</text>
    <text class="edge-label" x="350" y="116">worst case: no connectivity in this gap</text>
    <g class="node node--proc"><rect x="1" y="25" width="170" height="50" rx="8" /><text x="86" y="50">Pod starts</text></g>
    <g class="node node--call"><rect x="251" y="25" width="180" height="50" rx="8" /><text x="341" y="50">isolation rules</text></g>
    <g class="node node--ok"><rect x="501" y="25" width="190" height="50" rx="8" /><text x="596" y="50">allow rules</text></g>
  </svg>
  <figcaption>Isolation can arrive before the allow rules, so a new Pod may briefly see less network than it expects</figcaption>
</figure>

| Situation | What to expect |
|---|---|
| a conformant plugin has already handled the policy | a new Pod is isolated **before** its containers start, and the policy applies to init, sidecar and regular containers alike |
| the Pod is created before the plugin handled the policy | the Pod may start unprotected until the isolation rules are applied |
| isolation arrives before the allow rules | the Pod can have no connectivity at all for a short while |
| the plugin is distributed | one Pod may reach Pod A at once and Pod B only a few seconds later |

The rule for your applications: be **resilient** to starting with different connectivity than you expect. Retry connections, and if the app must not start before a destination is reachable, add an init container that waits for it.

## Existing connections

If a policy changes, or the labels that a policy selects on change, while a connection is open, it is up to the plugin whether the connection is cut. A new policy that denies an established connection may or may not close it. Avoid changing policies, Pod labels or namespace labels in ways that affect connections you care about.

## hostNetwork Pods

A Pod that runs with `hostNetwork: true` shares the node's network and IP address. NetworkPolicy behaviour for such Pods is undefined, but one of two things happens:

1. The plugin can tell their traffic apart and applies policies to them like any other Pod. This is rare.
2. The plugin cannot, so it ignores `hostNetwork` Pods when matching `podSelector` and `namespaceSelector`, and treats their traffic as traffic of the node's IP. This is the common case.

Either way, because they use the node's address, an `ipBlock` rule can allow traffic from a `hostNetwork` Pod.

## What you cannot express

The NetworkPolicy API has no way to:

| Not possible | Usual workaround |
|---|---|
| deny rules or an explicit deny action | the model is deny by default, with allow rules only |
| a default policy for every namespace | a plugin or distribution feature, or automation that creates the policy in each namespace |
| target a Service by name | select its Pods with labels |
| target nodes by their Kubernetes identity | use CIDR ranges |
| anything about TLS, or HTTP content | an ingress controller or a service mesh |
| force traffic through a common gateway | a service mesh or a proxy |
| log blocked or accepted connections | the plugin's own tools |
| block a Pod from reaching itself or from being reached by its node | none in the API |

Plugin-specific policy kinds fill several of these gaps, and the security course covers them in [Who enforces it]({{ site.baseurl }}{% link _ctr/14-03-enforcement.md %}).

> **Key idea:** NetworkPolicy is an additive layer 4 allow-list that the network plugin enforces eventually, not instantly; design applications to cope with a short window of different connectivity, and use another layer for anything above TCP, UDP and SCTP.
