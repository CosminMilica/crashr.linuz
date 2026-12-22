---
title: "Slices & pools"
order: 5
level: dra
summary: "How a driver describes the hardware it manages: ResourceSlices, pools, generations, node access and attributes."
topics: ["ResourceSlice", "pool", "generation", "attributes"]
takeaways:
  - "ResourceSlices are the driver inventory: you read them and never write them, since the driver overwrites hand edits."
  - "Each device has attributes (properties to choose by) and capacity (amounts to consume), and a slice holds at most 128 devices."
  - "A pool spans several slices; the driver raises `generation` in all of them, and incomplete pools are skipped."
  - "Reach is set by one of `nodeName`, `nodeSelector`, `allNodes` or `perDeviceNodeSelection`."
  - "When a claim never allocates, run `kubectl get resourceslices` first: no slice means no usable device."
---

## The driver's catalogue

Claims say what is wanted. **ResourceSlices** say what exists. A DRA driver publishes them, one or more per pool of devices, and the scheduler reads them to find a match. You normally read slices and never write them: a controller inside the driver keeps them equal to what the driver sees on the hardware, and it overwrites hand edits.

A slice has a few fixed parts:

| Part | Field | Meaning |
|---|---|---|
| Who | `spec.driver` | the driver name, a DNS name owned by the vendor, such as `gpu.example.com`; cannot change |
| Which group | `spec.pool` | the pool: `name`, `generation` and `resourceSliceCount` |
| Where | `nodeName`, `nodeSelector`, `allNodes` or `perDeviceNodeSelection` | which nodes can reach the devices; exactly one must be set |
| What | `spec.devices[]` | the devices, each with a name, attributes and capacity |

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceSlice
metadata:
  name: worker-1-gpus
spec:
  driver: gpu.example.com
  nodeName: worker-1
  pool:
    name: worker-1
    generation: 3
    resourceSliceCount: 1
  devices:
    - name: gpu-0
      attributes:
        model:
          string: x100
        driverVersion:
          version: "1.4.0"
        numa:
          int: 0
      capacity:
        memory:
          value: 80Gi
    - name: gpu-1
      attributes:
        model:
          string: x100
        driverVersion:
          version: "1.4.0"
        numa:
          int: 1
      capacity:
        memory:
          value: 80Gi
```

This is what the CEL expressions from the last module look at: `device.attributes["gpu.example.com"].model` reads `model`, and `device.capacity["gpu.example.com"].memory` reads the 80Gi. An attribute without a domain prefix belongs to the driver's own domain; a name such as `example.com/pcieroot` lives under that other domain.

## Attributes and capacity

| | Attributes | Capacity |
|---|---|---|
| Describes | properties used to choose: model, driver version, topology | amounts that can be required or consumed: memory, bandwidth |
| Value | one scalar: `string`, `int`, `bool` or `version` (a semantic version); lists are possible with the list-type feature | a quantity, such as `80Gi` |
| In CEL | compared directly | a Quantity, compared with `compareTo` |

A device can carry at most 32 attributes and capacities together, and at most 48 attribute values once list values count in.

## Pools and generations

A **pool** is a set of devices that one driver manages as a unit. It can be spread over several slices, which is needed because a slice holds at most 128 devices (64 when devices use taints or counters, a feature later in this section). For a node-local driver the pool is often named after the node, but that is only a habit.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 215" role="img" aria-label="One pool called worker-1 at generation 3 with a resourceSliceCount of 2. It is made of two ResourceSlices. The first slice lists the devices gpu-0 and gpu-1, the second slice lists gpu-2 and gpu-3. Every slice of the pool carries the same pool name, generation and slice count.">
    <g class="node node--muted"><rect x="10" y="10" width="740" height="195" rx="12" /><text x="380" y="36">pool worker-1: generation 3, resourceSliceCount 2</text></g>
    <g class="node node--ok"><rect x="40" y="65" width="320" height="110" rx="8" /><text x="200" y="90">ResourceSlice worker-1-a</text><text x="200" y="118">pool.generation: 3</text><text x="200" y="146">devices: gpu-0, gpu-1</text></g>
    <g class="node node--ok"><rect x="400" y="65" width="320" height="110" rx="8" /><text x="560" y="90">ResourceSlice worker-1-b</text><text x="560" y="118">pool.generation: 3</text><text x="560" y="146">devices: gpu-2, gpu-3</text></g>
  </svg>
  <figcaption>Consumers use only the highest generation, and the count tells them whether every slice has arrived</figcaption>
</figure>

When the hardware changes, the driver does not patch one slice quietly. It raises `generation` in **every** slice of the pool. A reader such as the scheduler takes slices of the highest generation only, and compares `resourceSliceCount` with the number of slices it has seen. A pool that is not complete is treated as incomplete and its devices are skipped until all slices are published. That avoids allocating from a half-updated picture.

## Who can reach a device

| Field | Use it when |
|---|---|
| `nodeName` | the devices are attached to one node, the usual case for GPUs |
| `nodeSelector` | the devices are reachable from the nodes that match a label selector, such as one rack |
| `allNodes: true` | any node can use them, for example a network-attached or cloud resource |
| `perDeviceNodeSelection: true` | each device carries its own node access, because they differ inside one pool |

A claim that a device from a `nodeSelector` pool satisfies limits the Pod to the nodes of that selector.

## Devices that need no node work

Normally the kubelet calls the driver on the node to prepare a device (the previous module). Some devices exist only in the control plane, for example a reserved address from a cloud API, and a node-local driver for them would be an empty shell on every node. The **optional node operations** feature, beta since v1.38 and on by default, lets the driver mark that in the slice:

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceSlice
metadata:
  name: reserved-addresses
spec:
  driver: address.example.com
  nodeName: worker-1
  pool:
    name: central
    generation: 1
    resourceSliceCount: 1
  skipNodeOperations:
    - "*"
  devices:
    - name: address-1
```

The values are `NodePrepareResources`, `NodeUnprepareResources` and `*` for both. Skipping the prepare call is only allowed together with skipping the unprepare call, so a Pod cannot hang in Terminating because a plugin is missing. The scheduler copies the list into the claim at allocation time and only uses nodes that declare support for it in `status.declaredFeatures`.

> **Note:** The list is frozen into each allocation. If you change a driver from "needs node work" to "skips it", or remove its node DaemonSet, make sure no claims are active first, or Pods can hang waiting for a driver that is gone.

## Looking at slices

`kubectl get resourceslices` lists them. Add `-o yaml` for one to see attributes, capacity and the pool's generation. The API supports field selectors to show only one driver, node or pool. Seeing nothing for your driver is the first thing to check when a claim never allocates: no slice means no device the scheduler can use.

> **Key idea:** ResourceSlices are the driver's inventory: devices with attributes and capacity, grouped in pools, with generation and slice count so that readers never act on a half-published pool.
