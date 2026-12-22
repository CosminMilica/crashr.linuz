---
title: "LimitRanges"
order: 5
level: resources
summary: "A namespace policy that fills in default requests and limits for containers that set none, and rejects Pods outside a minimum, maximum or burst ratio."
topics: ["LimitRange", "defaultRequest", "min and max", "maxLimitRequestRatio"]
takeaways:
  - "A LimitRange is a namespaced policy for single objects: defaults, min and max per container or Pod, a burst ratio and PVC sizes."
  - "`defaultRequest` fills a missing request and `default` fills a missing limit; the name is easy to misread."
  - "The rules run only when objects are created or updated, and a break answers `403 Forbidden`."
  - "A default limit can end up below a request the user wrote, and then the Pod is rejected."
  - "Keep one LimitRange per namespace for defaults, since two make the choice non-deterministic."
---

## Why a policy for per-object sizes

Without help, a container may ask for nothing or for everything, and a namespace-wide quota (the next module) cannot tell it to behave. A **LimitRange** is a namespaced policy about the size of single objects:

- set **defaults**: the request and limit a container gets when it states none;
- set a **minimum** and a **maximum** per container or per Pod;
- cap the **ratio** between limit and request, which is the largest allowed burst;
- set minimum and maximum storage for each PersistentVolumeClaim.

A LimitRange acts in a namespace as soon as one exists there. The rules are checked when an object is **created or updated**, never on a running Pod.

## A LimitRange for the shop namespace

```yaml
apiVersion: v1
kind: LimitRange
metadata:
  name: container-sizes
  namespace: shop
spec:
  limits:
    - type: Container
      defaultRequest:
        cpu: 100m
        memory: 128Mi
      default:
        cpu: 500m
        memory: 256Mi
      min:
        cpu: 50m
        memory: 64Mi
      max:
        cpu: "2"
        memory: 1Gi
      maxLimitRequestRatio:
        memory: "4"
    - type: PersistentVolumeClaim
      min:
        storage: 1Gi
      max:
        storage: 50Gi
```

| Field | Meaning |
|---|---|
| `type` | what the entry applies to: `Container`, `Pod` (the Pod's totals) or `PersistentVolumeClaim` |
| `defaultRequest` | request given to a container that sets no request |
| `default` | **limit** given to a container that sets no limit (the name is easy to misread) |
| `min`, `max` | smallest and largest request or limit allowed |
| `maxLimitRequestRatio` | limit divided by request may not exceed this value (here memory: at most 4 times) |

## Two steps on every create

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="A request to create a Pod in a namespace with a LimitRange. First the LimitRange fills in default requests and limits for containers that set none. Then it checks every container against the minimum, maximum and ratio. If all checks pass the Pod is accepted. If one fails the API server answers 403 Forbidden with a message that names the violated constraint.">
    <defs><marker id="rl5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 45H190" marker-end="url(#rl5-head)" />
    <path class="edge" d="M350 45H390" marker-end="url(#rl5-head)" />
    <path class="edge" d="M550 45H590" marker-end="url(#rl5-head)" />
    <path class="edge" d="M470 75V115H590" marker-end="url(#rl5-head)" />
    <text class="edge-label" x="530" y="108">one fails</text>
    <g class="node node--proc"><rect x="10" y="20" width="140" height="50" rx="8" /><text x="80" y="38">create Pod</text><text x="80" y="56">in shop</text></g>
    <g class="node node--call"><rect x="190" y="20" width="160" height="50" rx="8" /><text x="270" y="38">1. defaults</text><text x="270" y="56">filled in</text></g>
    <g class="node node--call"><rect x="390" y="20" width="160" height="50" rx="8" /><text x="470" y="38">2. min, max,</text><text x="470" y="56">ratio checked</text></g>
    <g class="node node--ok"><rect x="590" y="20" width="160" height="50" rx="8" /><text x="670" y="38">Pod accepted</text><text x="670" y="56">and stored</text></g>
    <g class="node node--muted"><rect x="590" y="95" width="160" height="50" rx="8" /><text x="670" y="113">403 Forbidden</text><text x="670" y="131">names the rule</text></g>
  </svg>
  <figcaption>The LimitRange first helps the Pod and then judges it, so a Pod with no numbers can pass</figcaption>
</figure>

With the LimitRange above, a container with no `resources` at all is stored with a request of 100m CPU and 128Mi, and limits of 500m CPU and 256Mi. If a client breaks a rule (a container asking for 4 CPU, or a memory limit of 1Gi against a request of 128Mi, a ratio of 8), the API server answers `403 Forbidden` and the message says which constraint failed.

## Pitfalls

**Defaults are not checked against each other.** A default **limit** can end up lower than a **request** the user wrote. With the LimitRange above, a container that requests `512Mi` of memory and sets no limit gets the default limit of `256Mi`. The request is then larger than the limit, so the Pod is invalid and is rejected. Setting both numbers in the Pod avoids it, and so does keeping `default` at or above what users commonly ask for.

**Required numbers.** Once a LimitRange applies to `cpu` or `memory`, a Pod must end up with requests or limits for them. The defaults give it that, which is what makes a LimitRange the usual companion of a quota.

**Only new and changed objects.** Adding or editing a LimitRange does not touch Pods that already exist. They keep running with what they have.

**Keep one.** If two LimitRanges give defaults for the same thing, which default is applied is not deterministic, so define defaults in a single LimitRange per namespace.

**Narrow scope.** A LimitRange does not support `pids` (see the PID limits module), and it does not stop a namespace from using too much in total. That is what a ResourceQuota is for.

| Need | Use |
|---|---|
| a sane default for sloppy manifests | LimitRange `default` and `defaultRequest` |
| no single container bigger than X | LimitRange `max` |
| everything in a namespace together under a total | ResourceQuota |
| keep teams from writing no numbers at all | both: a quota demands numbers and a LimitRange supplies them |

> **Key idea:** a LimitRange fills in defaults for containers that set no resources and then rejects Pods outside the minimum, maximum and burst ratio, but only at create and update time, one object at a time.
