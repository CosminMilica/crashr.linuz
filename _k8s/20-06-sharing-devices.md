---
title: "Sharing devices"
order: 6
level: dra
summary: "Four ways to use one piece of hardware several times: shared claims, consumable capacity, partitions with counters, and compatibility groups."
topics: ["consumable capacity", "partitionable devices", "sharedCounters", "allowMultipleAllocations"]
takeaways:
  - "A shared claim gives several Pods or containers the same allocated device."
  - "With consumable capacity, a driver sets `allowMultipleAllocations: true` and each claim takes part of the capacity."
  - "A request with no capacity demand can still get a whole device; require sharing with `device.allowMultipleAllocations == true`."
  - "Partitionable devices draw from `sharedCounters` via `consumesCounters`, so overlapping partitions never exceed the hardware."
  - "Several mechanisms are alpha or beta and off by default: shared consumable capacity, compatibility groups, PodGroup claims."
---

## Why share at all

A whole GPU for a small inference service wastes most of it. A 100 Gbit network card can serve many Pods at once. DRA has several ways to share, and they solve different problems:

| Mechanism | Idea | Stage in v1.38 |
|---|---|---|
| Shared **claim** | several Pods or containers use the same claim, so the same allocated device | stable |
| **Consumable capacity** | one device, many independent claims, each takes a part of its capacity | stable |
| Fractional capacity range | the parts can be fractions, such as `250m` of a core | stable |
| **Partitionable devices** | the driver lists logical devices (partitions) that draw from one pool of counters | stable |
| Shared consumable capacity | a claim takes a requested amount from a counter that several devices share | alpha, `DRASharedConsumableCapacity` gate, off by default |
| Compatibility groups | partitions of different modes cannot be mixed on one physical device | alpha since v1.37, `DRADeviceCompatibilityGroups` gate, off by default |
| PodGroup claims | one claim for a whole group of Pods | beta since v1.37, `DRAWorkloadResourceClaims` gate, off by default |

The first row you already know. The rest of this module goes through the others, in the order above.

## Consumable capacity

Here the **driver** decides that a device can be shared: it sets `allowMultipleAllocations: true` on the device and lists its capacities. Every claim then takes part of that capacity and the scheduler makes sure the sum never exceeds the total. It treats the device like a node and the claims like Pods.

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceSlice
metadata:
  name: worker-1-nics
spec:
  driver: nic.example.com
  nodeName: worker-1
  pool:
    name: worker-1
    generation: 1
    resourceSliceCount: 1
  devices:
    - name: eth1
      allowMultipleAllocations: true
      attributes:
        name:
          string: eth1
      capacity:
        bandwidth:
          value: 10G
          requestPolicy:
            default: 1M
            validRange:
              min: 1M
              step: 1M
```

`requestPolicy` shapes what a claim may ask for: a `default` when it asks nothing, and a `validRange` with `min`, `max` and `step`. A request is rounded up to the next valid value (`min` plus a multiple of `step`). Here a claim for 1.5M would receive 2M.

A claim asks for capacity inside the request:

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata:
  name: one-gig
spec:
  spec:
    devices:
      requests:
        - name: nic
          exactly:
            deviceClassName: nic.example.com
            capacity:
              requests:
                bandwidth: 1G
```

What `bandwidth` means is defined by the driver. After allocation, the claim's status records what was taken, and a `shareID` that tells apart several shares of the same device:

```yaml
status:
  allocation:
    devices:
      results:
        - request: nic
          driver: nic.example.com
          pool: worker-1
          device: eth1
          shareID: a671734a-e8e5-11e4-8fde-42010af09327
          consumedCapacity:
            bandwidth: 1G
```

> **Note:** A request without a capacity demand can still be matched by a device that is not shareable, and then the claim gets the whole device. Add `device.allowMultipleAllocations == true` to a selector if you only want shareable devices.

If one request asks for several devices (`count: 2`), the same shareable device could be picked twice. A `distinctAttribute` constraint (see the previous module) prevents that and spreads the devices over, say, different NUMA nodes.

**Fractional ranges.** With the fractional capacity range feature, `min`, `max`, `step` and `default` may be milli-values such as `250m`. A device with `cores: 8`, `min: 250m` and `step: 250m` rounds a request of `300m` up to `500m` with a default of `500m`. Fractions are limited to three decimal places.

## Partitionable devices

Some hardware is split into slices that overlap: a GPU with 8Gi of memory can be one 8Gi device, or two 4Gi devices, but not an 8Gi and a 4Gi at once. The driver models this with **counters**:

- a `sharedCounters` list in a slice names counter sets, for example `gpu-1-counters` with `memory: 8Gi`;
- each logical device has `consumesCounters`, which names the set and the amount it takes.

A device can be allocated only if every counter it consumes has enough left. Counter sets must be in a separate slice from the devices, in the same pool.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 225" role="img" aria-label="A counter set called gpu-1-counters with 8Gi of memory at the top. Below it three logical devices draw from it: partial-device-1 uses 4Gi, partial-device-2 uses 4Gi, and full-device uses 8Gi. The two 4Gi devices fit together, or the full device can be allocated alone.">
    <defs><marker id="sd6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M115 155L250 75" marker-end="url(#sd6-head)" />
    <path class="edge" d="M380 155V77" marker-end="url(#sd6-head)" />
    <path class="edge" d="M645 155L510 75" marker-end="url(#sd6-head)" />
    <text class="edge-label" x="150" y="105">draws 4Gi</text>
    <text class="edge-label" x="430" y="120">draws 4Gi</text>
    <text class="edge-label" x="610" y="105">draws 8Gi</text>
    <g class="node node--ok"><rect x="240" y="15" width="280" height="60" rx="8" /><text x="380" y="35">counter set</text><text x="380" y="55">gpu-1-counters: 8Gi</text></g>
    <g class="node node--proc"><rect x="10" y="155" width="210" height="55" rx="8" /><text x="115" y="173">partial-device-1</text><text x="115" y="193">4Gi</text></g>
    <g class="node node--proc"><rect x="275" y="155" width="210" height="55" rx="8" /><text x="380" y="173">partial-device-2</text><text x="380" y="193">4Gi</text></g>
    <g class="node node--call"><rect x="540" y="155" width="210" height="55" rx="8" /><text x="645" y="173">full-device</text><text x="645" y="193">8Gi</text></g>
  </svg>
  <figcaption>4Gi plus 4Gi fits, 8Gi fits alone, and any other mix is refused by the scheduler</figcaption>
</figure>

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceSlice
metadata:
  name: worker-1-counters
spec:
  driver: gpu.example.com
  nodeName: worker-1
  pool:
    name: worker-1
    generation: 1
    resourceSliceCount: 2
  sharedCounters:
    - name: gpu-1-counters
      counters:
        memory:
          value: 8Gi
---
apiVersion: resource.k8s.io/v1
kind: ResourceSlice
metadata:
  name: worker-1-partitions
spec:
  driver: gpu.example.com
  nodeName: worker-1
  pool:
    name: worker-1
    generation: 1
    resourceSliceCount: 2
  devices:
    - name: half-a
      consumesCounters:
        - counterSet: gpu-1-counters
          counters:
            memory:
              value: 4Gi
    - name: half-b
      consumesCounters:
        - counterSet: gpu-1-counters
          counters:
            memory:
              value: 4Gi
    - name: whole
      consumesCounters:
        - counterSet: gpu-1-counters
          counters:
            memory:
              value: 8Gi
```

Workloads need nothing special: the claim names a class that matches the partitions, and the scheduler checks the counters. A device with `consumesCounters` counts towards the lower 64-device limit per slice, and a device can list at most two counter sets.

### Compatibility groups

Counters cannot express "these two modes exclude each other". A GPU that can run as MIG slices or as vGPU profiles has enough memory for one of each, yet the two modes cannot coexist. In the alpha feature the driver adds up to two `compatibilityGroups` names (such as `mig` and `vgpu`) to each `consumesCounters` entry. Devices that draw from the same counter set can be allocated together only if their group lists share a name. A device with no groups only combines with other devices with no groups. Without this, the clash appears only when the kubelet fails to prepare the Pod.

## Shared consumable capacity

This alpha feature joins the two ideas: several devices draw from a shared counter, and **the claim** says how much. An SR-IOV physical function has a link of 100G, and its virtual functions take their bandwidth from it. The counter holds a `consumptionPolicy` (default, range, step); a device maps a claim's capacity name onto the counter with `valueFrom.capacityName`; the claim asks, for example, `bandwidth: 10G`. The scheduler subtracts what each allocation takes and refuses a candidate when not enough is left. The result of each allocation is recorded in `status.allocation.devices.results[].consumedCounters`, so the accounting survives a scheduler restart. Changing a slice later does not shrink or cancel an existing allocation.

## One claim for a whole group

A claim can be reserved for at most 256 consumers. For large groups of Pods that need the same device, such as a training job, there is a beta feature, `DRAWorkloadResourceClaims` (since v1.37, off by default): a PodGroup lists its own `spec.resourceClaims`, and a Pod whose claim entry matches one of them (same `name` and same claim or template name) is served by a claim that belongs to the group. A template entry produces one claim for the whole group instead of one per Pod, and the claim lives as long as the group. The Gang scheduling section covers PodGroups.

> **Key idea:** To share hardware, let the driver say how it divides: whole devices shared through a claim, capacity consumed in parts, or partitions that draw from counters; the scheduler keeps every total within the physical limit.
