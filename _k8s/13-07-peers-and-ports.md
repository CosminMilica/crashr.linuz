---
title: "Peers & ports"
order: 7
level: ingress-gateway
summary: "Who a rule talks to: podSelector, namespaceSelector, both together, ipBlock; targeting namespaces by label or name, and port ranges with endPort."
topics: ["namespaceSelector", "ipBlock", "endPort", "from and to"]
takeaways:
  - "Peers are `podSelector`, `namespaceSelector`, both in one entry, or `ipBlock` for addresses outside the cluster."
  - "One dash decides: selectors in one entry are ANDed, separate entries are ORed, and the OR form allows far more."
  - "Peers and `ports` inside one rule are ANDed."
  - "Select namespaces by label; for one by name use `kubernetes.io/metadata.name`."
  - "`endPort` allows a port range, but the plugin must support it, or only the single `port` is applied."
---

## Four kinds of peer

Each entry of a `from` (ingress) or `to` (egress) list selects peers with one of four selectors:

| Selector | Peers it selects |
|---|---|
| `podSelector` | Pods in the **policy's own namespace** with those labels |
| `namespaceSelector` | **all** Pods in the namespaces whose labels match |
| `namespaceSelector` and `podSelector` in one entry | Pods with those labels, only in namespaces with those labels |
| `ipBlock` | a CIDR range, with optional `except` holes |

Use `ipBlock` for addresses outside the cluster: Pod IPs change all the time, so they make poor targets. The source or destination address may be rewritten by a load balancer, a Service or a node before or after the policy sees it. Whether the policy sees the original address or the rewritten one depends on the plugin, the cloud and the Service implementation, so test `ipBlock` rules for traffic that goes through a load balancer or a Service.

## One entry or two?

The most common mistake is a single dash. Compare:

```yaml
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          team: payments
      podSelector:
        matchLabels:
          role: client
```

This is **one** entry with two selectors, combined with AND: Pods labelled `role=client`, in namespaces labelled `team=payments`.

```yaml
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          team: payments
    - podSelector:
        matchLabels:
          role: client
```

This is **two** entries, combined with OR: every Pod in `team=payments` namespaces, **or** `role=client` Pods in the policy's own namespace. It allows far more than the first one. Indentation of one dash decides; when in doubt, run `kubectl describe networkpolicy` and read how the API server parsed it.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>- namespaceSelector</code><small>entry 1</small></span>
    <span class="part part--plain"><code>OR</code><small>two dashes</small></span>
    <span class="part part--2"><code>- podSelector</code><small>entry 2</small></span>
  </div>
  <figcaption>Two list entries are alternatives; two selectors inside one entry must both match</figcaption>
</figure>

## Rules combine peers and ports

Inside one rule, the peers and the `ports` list are ANDed: the traffic must come from (or go to) one of the peers **and** use one of the ports. A full example, with an egress rule too:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-traffic
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: web
    ports:
    - protocol: TCP
      port: 8080
  egress:
  - to:
    - ipBlock:
        cidr: 10.20.0.0/24
        except:
        - 10.20.0.128/25
    ports:
    - protocol: TCP
      port: 5432
```

## Namespaces by label, or by name

A NetworkPolicy cannot select a namespace by its name field: you always select by label. To choose a set of namespaces, label them first and use `matchLabels` or `matchExpressions`:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: egress-to-tiers
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes:
  - Egress
  egress:
  - to:
    - namespaceSelector:
        matchExpressions:
        - key: tier
          operator: In
          values: ["frontend", "backend"]
```

For one specific namespace, use the label that the control plane sets on every namespace: `kubernetes.io/metadata.name`, whose value is the namespace name and which cannot be changed.

## Port ranges

A rule can allow a **range** of ports with `endPort`. It is stable and covers `port` up to and including `endPort`:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: db-range
  namespace: shop
spec:
  podSelector:
    matchLabels:
      role: db
  policyTypes:
  - Egress
  egress:
  - to:
    - ipBlock:
        cidr: 10.0.0.0/24
    ports:
    - protocol: TCP
      port: 32000
      endPort: 32768
```

| Restriction on `endPort` |
|---|
| it must be equal to or greater than `port` |
| it can be set only when `port` is set |
| both ports must be numbers, not names |

> **Note:** the network plugin must support `endPort`. A plugin that does not will apply the rule to the single `port` only.

> **Key idea:** inside one list entry selectors are ANDed and separate entries are ORed; peers and ports of a rule are ANDed; select namespaces by label (`kubernetes.io/metadata.name` for one by name); and use `ipBlock` only for addresses outside the cluster.
