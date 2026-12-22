---
title: "Pod isolation"
order: 6
level: ingress-gateway
summary: "How a NetworkPolicy isolates Pods: ingress and egress isolation, additive allow rules, the policy object, and the default-deny and allow-all patterns."
topics: ["NetworkPolicy", "policyTypes", "isolation", "default deny"]
takeaways:
  - "Every Pod can reach every Pod until a NetworkPolicy selects it, and the CNI plugin must support NetworkPolicy or it has no effect."
  - "Ingress and egress are isolated separately; once selected, a Pod allows only the union of what the selecting policies permit."
  - "There are no deny rules and no order, and a connection needs the source egress and the destination ingress to agree."
  - "Deny all ingress with `podSelector: {}`, `policyTypes: [Ingress]` and no rules."
  - "A default-deny egress policy also blocks DNS, so add a rule that lets Pods reach the cluster DNS."
---

## Open by default

Out of the box every Pod can talk to every other Pod, in any namespace. A **NetworkPolicy** (`networking.k8s.io/v1`) is the object that limits this at the IP address and port level, for TCP, UDP and SCTP. It is namespaced and application-centric: you say how some Pods may talk to other "entities", not which routers carry the packets.

> **Note:** the API server accepts a NetworkPolicy whether or not anything enforces it. Enforcement is done by the network plugin (CNI), so you need one that supports NetworkPolicy; with one that does not, the objects have no effect. The [container security course]({{ site.baseurl }}{% link _ctr/14-03-enforcement.md %}) compares the plugins.

## Two independent isolations

A Pod has two separate isolation states, **ingress** (connections coming in) and **egress** (connections going out). The word "isolated" means "some restrictions apply".

| State | When | Effect |
|---|---|---|
| not isolated | no policy selects the Pod for that direction | all connections allowed in that direction |
| isolated for ingress | a policy selects the Pod and lists `Ingress` in `policyTypes` | only what the `ingress` lists allow, plus traffic from the Pod's own node |
| isolated for egress | a policy selects the Pod and lists `Egress` in `policyTypes` | only what the `egress` lists allow |

Three more rules finish the model:

- **Policies add up.** There is no deny rule and no order. If several policies apply to a Pod in one direction, the allowed traffic is the union of all of them.
- **Both ends must agree.** For a connection from Pod A to Pod B, A's egress policy (if A is egress-isolated) and B's ingress policy (if B is ingress-isolated) must both allow it.
- **Replies are allowed** for connections that were allowed.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="A connection from a source Pod to a destination Pod passes two checks. First the egress rules of the policies selecting the source, if it is egress-isolated. Then the ingress rules of the policies selecting the destination, if it is ingress-isolated. If either check fails the connection is blocked. If both pass it is allowed, and reply traffic is allowed too.">
    <defs><marker id="np6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 50H191" marker-end="url(#np6-head)" />
    <path class="edge" d="M341 50H441" marker-end="url(#np6-head)" />
    <path class="edge" d="M591 50H661" marker-end="url(#np6-head)" />
    <path class="edge" d="M266 80V120" marker-end="url(#np6-head)" />
    <path class="edge" d="M516 80V120" marker-end="url(#np6-head)" />
    <text class="edge-label" x="146" y="38">connect</text>
    <text class="edge-label" x="391" y="38">allowed</text>
    <text class="edge-label" x="626" y="38">allowed</text>
    <text class="edge-label" x="266" y="108" dx="55">not allowed</text>
    <text class="edge-label" x="516" y="108" dx="55">not allowed</text>
    <g class="node node--proc"><rect x="1" y="25" width="100" height="50" rx="8" /><text x="51" y="50">source</text></g>
    <g class="node node--call"><rect x="191" y="20" width="150" height="60" rx="8" /><text x="266" y="40">egress of</text><text x="266" y="62">source</text></g>
    <g class="node node--call"><rect x="441" y="20" width="150" height="60" rx="8" /><text x="516" y="40">ingress of</text><text x="516" y="62">destination</text></g>
    <g class="node node--ok"><rect x="661" y="25" width="98" height="50" rx="8" /><text x="710" y="50">open</text></g>
    <g class="node node--muted"><rect x="191" y="122" width="150" height="40" rx="8" /><text x="266" y="142">blocked</text></g>
    <g class="node node--muted"><rect x="441" y="122" width="150" height="40" rx="8" /><text x="516" y="142">blocked</text></g>
  </svg>
  <figcaption>A connection must pass the source's egress check and the destination's ingress check; either one can block it</figcaption>
</figure>

Two exceptions apply: a Pod can never be blocked from reaching itself, and traffic to and from the node a Pod runs on is always allowed.

## The object

A NetworkPolicy has four parts: `podSelector` (who the policy applies to), `policyTypes` (which directions), and the `ingress` and `egress` rule lists.

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-access
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: api
    ports:
    - protocol: TCP
      port: 5432
```

This isolates the `app=db` Pods in `shop` for ingress, and allows only the `app=api` Pods of the same namespace to reach TCP port 5432.

| Field | Meaning |
|---|---|
| `podSelector` | the Pods in the policy's own namespace that it applies to; `{}` selects all of them |
| `policyTypes` | `Ingress`, `Egress` or both. If you omit it, `Ingress` is always set, and `Egress` is added only when the policy has egress rules |
| `ingress[].from`, `ports` | a rule allows traffic that matches both its peers and its ports |
| `egress[].to`, `ports` | the same for outgoing connections |

A rule with no `from` (or no `to`) matches every peer; a rule with no `ports` matches every port. An empty list of rules allows nothing.

## Default policies

If a namespace has no policies, everything is allowed. These four patterns change that default for the whole namespace:

| Goal | `podSelector` | `policyTypes` | Rules |
|---|---|---|---|
| deny all ingress | `{}` | `Ingress` | none |
| allow all ingress | `{}` | `Ingress` | `ingress: [{}]` |
| deny all egress | `{}` | `Egress` | none |
| deny both | `{}` | `Ingress`, `Egress` | none |

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
```

The allow-all variant exists to guarantee openness: since policies only add, once one allows everything in a direction, no other policy can close it.

> **Note:** a default-deny egress policy also blocks DNS. Pods then cannot resolve Service names, so add a separate policy that lets them reach the cluster DNS Service. The security course walks through [writing the policies]({{ site.baseurl }}{% link _ctr/14-02-network-policy.md %}) step by step.

> **Key idea:** a Pod is open until a policy selects it; once selected for a direction it allows only what the union of all selecting policies allows, and a connection needs the source's egress and the destination's ingress to agree.
