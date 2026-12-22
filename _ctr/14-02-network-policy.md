---
title: "NetworkPolicy"
order: 2
level: network
summary: "How the NetworkPolicy object works: isolation by selection, additive allow rules, a default-deny per namespace, DNS egress and the selector mistakes that open too much."
topics: ["NetworkPolicy", "default deny", "namespaceSelector", "DNS egress"]
takeaways:
  - "A Pod that no policy selects is wide open; once any policy selects it, only traffic some policy allows gets through."
  - "Policies only add allows, with no deny rule and no order; the allowed set is the union of all policies."
  - "Start every namespace with a default-deny policy (`podSelector: {}`), then allow DNS or lookups fail."
  - "Each real edge needs two allows: caller egress and callee ingress."
  - "One list item with both selectors is AND; two separate `-` items are OR, and that single indent can allow a whole namespace."
---

## The rules of the game

A `NetworkPolicy` (`networking.k8s.io/v1`) is a namespaced object that says which traffic is allowed to and from a set of Pods. Five rules explain almost all behaviour:

1. **`podSelector`** picks the Pods in the policy's own namespace that the policy applies to. `podSelector: {}` means all Pods in the namespace.
2. A Pod that no policy selects accepts and sends everything. A Pod selected by **any** policy becomes *isolated* for the directions listed in `policyTypes`: `Ingress` (incoming), `Egress` (outgoing) or both.
3. For an isolated direction, only traffic that **some** policy allows gets through. Policies only **add** allows. There is no deny rule and no order: the allowed set is the union of all policies that select the Pod.
4. Both ends must agree. A connection from A to B needs A's egress to allow it (if A is egress-isolated) **and** B's ingress to allow it (if B is ingress-isolated).
5. Replies to allowed connections are allowed automatically (the CNI tracks connections).

Policies work at layers 3 and 4: IP addresses, Pod and namespace labels, protocol and port. They do not know HTTP paths or users, and the core API has no logging and no deny action.

## Default deny, per namespace

Because an unselected Pod is wide open, start every namespace with a policy that selects everything and allows nothing.

```
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: shop
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
```

Now nothing enters or leaves `shop` Pods, not even DNS. There is no cluster-wide NetworkPolicy, so repeat this in every namespace (automate it with your namespace template, a controller, or a CNI-level cluster policy; see the next module).

## Open only the paths you need

DNS first, otherwise every name lookup fails and the symptom looks like a broken app:

```
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: shop
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - {protocol: UDP, port: 53}
    - {protocol: TCP, port: 53}
```

Then one policy per edge of your architecture. The database accepts only the API tier, on its port:

```
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-from-api
  namespace: shop
spec:
  podSelector:
    matchLabels: {app: db}
  policyTypes: [Ingress]
  ingress:
  - from:
    - podSelector:
        matchLabels: {app: api}
    ports:
    - {protocol: TCP, port: 5432}
```

The API Pods also need an **egress** allow towards the database, because default deny isolated egress too. Each edge is two allows: caller egress and callee ingress.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 254" role="img" aria-label="Traffic paths in a namespace with default deny. The ingress controller may reach web, web may reach api, and api may reach db. A direct path from web to db is blocked, and so is a path from db to the Internet. Every Pod may reach cluster DNS.">
    <defs><marker id="np-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="1" y="14" width="738" height="168" rx="10" />
    <text class="band-label" x="16" y="32">namespace shop: default deny</text>
    <g class="node node--muted"><rect x="1" y="196" width="150" height="40" rx="8" /><text x="76" y="216">ingress</text></g>
    <g class="node node--proc"><rect x="21" y="80" width="130" height="40" rx="8" /><text x="86" y="100">web</text></g>
    <g class="node node--proc"><rect x="271" y="80" width="130" height="40" rx="8" /><text x="336" y="100">api</text></g>
    <g class="node node--ok"><rect x="521" y="80" width="130" height="40" rx="8" /><text x="586" y="100">db</text></g>
    <g class="node node--muted"><rect x="271" y="196" width="170" height="40" rx="8" /><text x="356" y="216">kube-dns</text></g>
    <path class="edge" d="M76 196V122" marker-end="url(#np-head)" />
    <path class="edge" d="M151 100H269" marker-end="url(#np-head)" />
    <path class="edge" d="M401 100H519" marker-end="url(#np-head)" />
    <path class="edge" d="M336 122V194" marker-end="url(#np-head)" />
    <path class="edge" d="M86 78V64H586V78" style="stroke-dasharray: 6 5; stroke: var(--amber-500);" />
    <text class="edge-label" x="336" y="56" style="fill: var(--amber-300);">web to db: denied</text>
    <text class="edge-label" x="215" y="92">allow</text>
    <text class="edge-label" x="460" y="92">allow</text>
    <text class="edge-label" x="110" y="165">allow</text>
    <text class="edge-label" x="395" y="165">DNS</text>
    <text class="edge-label" x="656" y="165" style="fill: var(--amber-300);">no egress out</text>
  </svg>
  <figcaption>Default deny closes everything, then each allow opens one edge of the architecture; the shortcut web to db stays shut</figcaption>
</figure>

## Selector pitfalls

The most common mistake is a single indent level. These two policies **differ**:

```
# AND: Pods labelled app=api that are in namespaces labelled team=a
- from:
  - namespaceSelector: {matchLabels: {team: a}}
    podSelector: {matchLabels: {app: api}}

# OR: every Pod in namespaces labelled team=a, plus Pods app=api in THIS namespace
- from:
  - namespaceSelector: {matchLabels: {team: a}}
  - podSelector: {matchLabels: {app: api}}
```

| Pitfall | What happens | Fix |
|---|---|---|
| A separate `-` where you meant AND | allows a whole namespace | one list item with both selectors |
| `podSelector` alone in `from` | matches only Pods in the policy's own namespace | add a `namespaceSelector` for other namespaces |
| `namespaceSelector: {}` | matches **every** namespace | select by a specific label, e.g. `kubernetes.io/metadata.name` |
| Labels on namespaces that tenants can edit | a tenant labels its namespace to match the rule | restrict who can label namespaces (RBAC) or use the automatic `kubernetes.io/metadata.name` label |
| Empty `ingress: []` or no `ingress` key | with `policyTypes: [Ingress]` this denies all; people expect "allow all" | write the intent explicitly: `- {}` allows all, no rule denies all |
| Policy written against a Service IP | the match happens on the real Pod after load balancing; ClusterIPs are not selectors | select the backend Pods by label |
| Allowing a port without a protocol | defaults to TCP | list UDP explicitly for DNS, QUIC, syslog |
| Health checks and nodes | kubelet probes are usually allowed by the CNI, but how is implementation-specific; `hostNetwork` Pods are often not covered by Pod policy | test it, and do not rely on policy for `hostNetwork` Pods |

`ipBlock` matches CIDRs, mostly for traffic outside the cluster. Policies can also give a port range with `endPort` (stable since Kubernetes 1.25).

> **Note:** Always test. Start a throw-away Pod in the namespace and try the path that must work and the one that must fail, with `kubectl run` and a tool such as `nc` or `curl`. A policy that "applies" cleanly but is not enforced (next module) is silent.

> **Key idea:** put a default-deny policy in every namespace, then allow each real edge twice (caller egress, callee ingress), mind the AND versus OR of selectors, and test both the allowed and the blocked paths.
