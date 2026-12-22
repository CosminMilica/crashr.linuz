---
title: "Requests & CEL"
order: 4
level: dra
summary: "How a claim says what it needs: selectors in CEL, counts, constraints between devices, fallbacks, driver config and admin access."
topics: ["CEL", "constraints", "firstAvailable", "adminAccess"]
takeaways:
  - "Each request in `spec.devices.requests` is `exactly` (class, CEL selectors, count) or `firstAvailable` (ranked fallbacks)."
  - "A CEL selector must return true or false; reading a missing attribute is an error that aborts allocation, so guard with `has()`."
  - "Compare capacities with `compareTo(quantity(\"40Gi\"))`, not `>=` against a number."
  - "A constraint such as `matchAttribute` keeps devices together, for example a GPU and NIC on the same PCIe root."
  - "`adminAccess: true` works only in namespaces labelled `resource.kubernetes.io/admin-access: \"true\"`."
---

## Anatomy of a claim

A claim's `spec.devices` has three lists: `requests`, `constraints` and `config`. Selectors sit inside each request. Most claims use only `requests`.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>requests</code><small>what</small></span>
    <span class="part part--2"><code>selectors</code><small>CEL filter</small></span>
    <span class="part part--3"><code>constraints</code><small>link devices</small></span>
    <span class="part part--4"><code>config</code><small>driver settings</small></span>
  </div>
  <figcaption>Parts of a claim: selectors sit inside each request, the others sit beside it</figcaption>
</figure>

Each entry of `requests` has a `name` (Pods and constraints refer to it) and one of two bodies:

| Body | Meaning |
|---|---|
| `exactly` | one specific demand: a class, optional selectors, a count |
| `firstAvailable` | a ranked list of alternatives (a list of sub-requests), the first that works wins |

Inside `exactly` the main fields are:

| Field | Purpose | Default |
|---|---|---|
| `deviceClassName` | the class to draw from; required | none |
| `selectors[].cel.expression` | extra filter, ANDed with the class selectors | none |
| `allocationMode` | `ExactCount` for a number, `All` for every matching device in a pool | `ExactCount` |
| `count` | how many devices, with `ExactCount` | `1` |
| `tolerations` | device taints to accept (see the taints module) | none |
| `capacity.requests` | how much of a shareable device to use (see the sharing module) | driver default |
| `adminAccess` | privileged access, see below | false |

`allocationMode: All` fails if some matching device is already allocated, unless the request has admin access. Use it for node agents that need every device of a node.

## Selecting with CEL

A selector is a CEL expression that is evaluated for each candidate device and must return exactly `true` or `false`. It sees one object, `device`:

| Expression | Value |
|---|---|
| `device.driver` | the driver name, a string |
| `device.attributes["gpu.example.com"].model` | an attribute published by the driver, grouped by its domain; type depends on the driver (string, int, bool or version) |
| `device.capacity["gpu.example.com"].memory` | a capacity, always a Quantity |
| `device.allowMultipleAllocations` | whether the device may be shared |

CEL checks types: a Quantity is compared with `compareTo(quantity("40Gi"))`, not with `>=` against a number. An unknown domain gives an empty map, but reading an attribute the device does not have is an **error, and an error aborts the allocation**. The Pod then fails to schedule instead of the device being skipped. Guard optional attributes with `has()`.

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata:
  name: big-gpu
spec:
  spec:
    devices:
      requests:
        - name: gpu
          exactly:
            deviceClassName: gpu.example.com
            selectors:
              - cel:
                  expression: >-
                    has(device.attributes["gpu.example.com"].model) &&
                    device.attributes["gpu.example.com"].model == "x100" &&
                    device.capacity["gpu.example.com"].memory.compareTo(quantity("40Gi")) >= 0
```

Which attributes exist depends on the driver, so read its documentation. A few standard names are shared across drivers so that claims stay portable.

## Constraints: devices that belong together

A request for two devices is often not enough: a GPU and a network card are only fast together when they hang off the same PCIe root. A **constraint** compares devices of different requests (or of one request with a count above 1):

| Field | Rule |
|---|---|
| `matchAttribute` | all devices in `requests` have this attribute and its value is the same |
| `distinctAttribute` | all devices have this attribute and every value is different |
| `requests` | which requests the rule covers; leave it out to cover all of them |

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaim
metadata:
  name: gpu-and-nic
spec:
  devices:
    requests:
      - name: gpu
        exactly:
          deviceClassName: gpu.example.com
      - name: nic
        exactly:
          deviceClassName: nic.example.com
    constraints:
      - requests: ["gpu", "nic"]
        matchAttribute: example.com/pcieroot
    config:
      - requests: ["gpu"]
        opaque:
          driver: gpu.example.com
          parameters:
            apiVersion: gpu.example.com/v1
            kind: GpuConfig
            mode: exclusive
```

The `config` list is not used to pick devices. It is handed to the driver when the device is prepared, and `opaque.parameters` is whatever the driver defines. A DeviceClass can carry `config` too, and applies it to every claim for that class. That is how an admin sets per-workload instead of per-node device settings.

### Attributes that are lists, and derived attributes

Since v1.38, `DRAListTypeAttributes` is beta and on by default: a device can publish a list for an attribute (`strings`, `ints`, `bools`, `versions`), for example a CPU next to several PCIe roots. Then `matchAttribute` means "the two sets share at least one value" and `distinctAttribute` means "no value is shared". In CEL, `includes()` tests a scalar or a list the same way.

`DRADerivedAttributes` (alpha since v1.37, off by default) lets a request compute a virtual attribute from a CEL expression, when two drivers name the same fact differently (`numa` in one, `numaNode` in the other). Both requests derive `derived/numa`, and a constraint matches on it. A derived attribute must be used by a constraint, and an expression that errors on one device aborts scheduling.

## Fallbacks: prioritized lists

`firstAvailable` ranks alternatives. The scheduler tries them in order and takes the first that can be allocated:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 195" role="img" aria-label="A request with two ranked sub-requests. The scheduler first tries one large black device. If one is free, it is used. If not, it tries two small white devices. If both are free they are used. If not, the Pod stays Pending.">
    <defs><marker id="rq4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 45H188" marker-end="url(#rq4-head)" />
    <path class="edge" d="M380 45H558" marker-end="url(#rq4-head)" />
    <path class="edge" d="M285 70V118" marker-end="url(#rq4-head)" />
    <path class="edge" d="M380 145H558" marker-end="url(#rq4-head)" />
    <path class="edge" d="M188 145H142" marker-end="url(#rq4-head)" />
    <text class="edge-label" x="469" y="35">free</text>
    <text class="edge-label" x="324" y="100">taken</text>
    <text class="edge-label" x="469" y="135">free</text>
    <text class="edge-label" x="165" y="135">no</text>
    <g class="node node--proc"><rect x="10" y="20" width="130" height="50" rx="8" /><text x="75" y="45">request</text></g>
    <g class="node node--call"><rect x="190" y="20" width="190" height="50" rx="8" /><text x="285" y="38">large-black</text><text x="285" y="56">count 1</text></g>
    <g class="node node--ok"><rect x="560" y="20" width="190" height="50" rx="8" /><text x="655" y="45">use that one</text></g>
    <g class="node node--call"><rect x="190" y="120" width="190" height="50" rx="8" /><text x="285" y="138">small-white</text><text x="285" y="156">count 2</text></g>
    <g class="node node--ok"><rect x="560" y="120" width="190" height="50" rx="8" /><text x="655" y="145">use both</text></g>
    <g class="node node--muted"><rect x="10" y="120" width="130" height="50" rx="8" /><text x="75" y="138">Pod stays</text><text x="75" y="156">Pending</text></g>
  </svg>
  <figcaption>Each sub-request is a full alternative with its own class, selectors and count</figcaption>
</figure>

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata:
  name: big-or-two-small
spec:
  spec:
    devices:
      requests:
        - name: gpu
          firstAvailable:
            - name: large
              deviceClassName: gpu.example.com
              selectors:
                - cel:
                    expression: device.attributes["gpu.example.com"].size == "large"
            - name: small
              deviceClassName: gpu.example.com
              count: 2
              selectors:
                - cel:
                    expression: device.attributes["gpu.example.com"].size == "small"
```

Stable since v1.36. A sub-request is referenced as `gpu/small` in a constraint or in `config`. When several nodes qualify, the rank of the chosen sub-request is one input to the node score, so nodes that satisfy a better alternative are favoured. The choice is made per Pod: replicas of one Deployment may end up with different alternatives, and your application must cope with that.

## Admin access

A request can set `adminAccess: true` for monitoring and repair tools. It gives access to devices that are already in use and may widen what the container can do with the device. It is stable since v1.36 and is a privileged mode: the API server only accepts it in namespaces labelled `resource.kubernetes.io/admin-access: "true"` (case-sensitive), and only for users who may create claims there.

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: gpu-admin
  labels:
    resource.kubernetes.io/admin-access: "true"
---
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata:
  name: inspect-all-gpus
  namespace: gpu-admin
spec:
  spec:
    devices:
      requests:
        - name: all
          exactly:
            deviceClassName: gpu.example.com
            allocationMode: All
            adminAccess: true
```

> **Note:** Anyone who can create claims in a labelled namespace can read in-use devices. Keep that label for namespaces that only operators can write to.

> **Key idea:** A request names a class and narrows it with CEL, counts and constraints; `firstAvailable` adds ranked fallbacks, and a CEL error on any device aborts the whole allocation, so guard optional attributes.
