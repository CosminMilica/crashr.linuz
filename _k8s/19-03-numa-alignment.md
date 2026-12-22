---
title: "NUMA alignment"
order: 3
level: node-resources
summary: "How the Topology Manager's four policies and two scopes decide whether a Pod is admitted, and what the Memory Manager and Device Manager add to CPU pinning."
topics: ["Topology Manager", "NUMA", "Memory Manager", "Device Manager"]
takeaways:
  - "Alignment means a container CPUs, memory and devices come from the same NUMA node, so memory accesses do not cross sockets."
  - "The Memory Manager (`memoryManagerPolicy: Static`) reserves RAM for `Guaranteed` Pods; match `reservedMemory` to the node reserve."
  - "Topology policies: `none`, `best-effort` admits anyway, `restricted` needs best alignment, `single-numa-node` needs one node."
  - "A Pod rejected with `TopologyAffinityError` is not rescheduled by the kubelet; use strict policies on a tainted pool."
  - "Scope `container` checks each container alone; scope `pod` checks them all together."
---

## One NUMA node for one container

Pinning CPUs (the previous lesson) is only half of the job. If the container's CPUs are on socket 0 and its memory pages sit on socket 1, every memory access crosses the link between the sockets. The goal of alignment is that a container's CPUs, memory and devices all come from the **same NUMA node**.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 190" role="img" aria-label="A machine with two NUMA nodes. NUMA node 0 holds CPUs 0 to 7, 32 gigabytes of memory and a network card, and all three are chosen for the container shop-engine. NUMA node 1 holds CPUs 8 to 15, 32 gigabytes of memory and a GPU, and is left for other containers.">
    <text class="edge-label" x="60" y="40">NUMA 0</text>
    <g class="node node--ok"><rect x="120" y="20" width="170" height="40" rx="6"/><text x="205" y="40">cpu 0-7</text></g>
    <g class="node node--ok"><rect x="310" y="20" width="170" height="40" rx="6"/><text x="395" y="40">memory 32Gi</text></g>
    <g class="node node--ok"><rect x="500" y="20" width="170" height="40" rx="6"/><text x="585" y="40">NIC</text></g>
    <text class="edge-label" x="60" y="100">NUMA 1</text>
    <g class="node node--muted"><rect x="120" y="80" width="170" height="40" rx="6"/><text x="205" y="100">cpu 8-15</text></g>
    <g class="node node--muted"><rect x="310" y="80" width="170" height="40" rx="6"/><text x="395" y="100">memory 32Gi</text></g>
    <g class="node node--muted"><rect x="500" y="80" width="170" height="40" rx="6"/><text x="585" y="100">GPU</text></g>
    <text class="edge-label" x="395" y="160">teal: all of shop-engine's resources come from NUMA 0</text>
  </svg>
  <figcaption>An aligned container touches one NUMA node only</figcaption>
</figure>

Three managers each know part of the answer, and the Topology Manager joins them.

## The Memory Manager

The Memory Manager reserves RAM, and optionally huge pages, for containers of `Guaranteed` Pods. It looks at which NUMA nodes have enough free memory, sends a hint to the Topology Manager, and then reserves the memory from a minimal number of NUMA nodes.

- It is switched on with `memoryManagerPolicy: Static`.
- The kubelet keeps some memory for itself and the system. You describe that per NUMA node in `reservedMemory`, and the sum has to match the reservation you made in the node allocatable settings (`kubeReserved`, `systemReserved`, eviction thresholds).
- Like the CPU Manager, it only helps `Guaranteed` Pods.

## The Device Manager

The Device Manager is the kubelet side of the **device plugin** API: a plugin (for a GPU, an FPGA, an SR-IOV card) advertises devices as an extended resource such as `vendor.example/gpu`, and the Device Manager hands specific devices to the container. If the plugin reports which NUMA node each device is wired to, the Device Manager sends hints to the Topology Manager too. Device plugins and their successor, dynamic resource allocation, have their own section: Dynamic resource allocation.

## The Topology Manager

At admission the Topology Manager collects the hints from the three managers, finds the NUMA nodes that satisfy all of them, and applies its **policy**.

| Policy | Result when no perfect alignment exists |
|---|---|
| `none` (default) | no alignment at all: the Topology Manager is off |
| `best-effort` | the Pod is admitted anyway; it prefers an aligned placement when one exists |
| `restricted` | the Pod is rejected unless the alignment is the best possible for the request |
| `single-numa-node` | the Pod is rejected unless everything fits in a single NUMA node |

A rejected Pod is not rescheduled by the kubelet. It shows as `Failed` on that node (with a `TopologyAffinityError` reason), and its controller creates a replacement, which the scheduler may place on the same node again. Use the strict policies only on a dedicated pool of nodes, with a taint and a node selector so that only the Pods that need them land there. Scheduling covers taints and selectors in the Scheduling section.

### Scope

The **scope** says what the policy is applied to.

| `topologyManagerScope` | The policy checks | Use it when |
|---|---|---|
| `container` (default) | each container on its own | containers of one Pod may sit on different NUMA nodes |
| `pod` | all containers of the Pod together, as one unit | all containers of a Pod must share one NUMA node |

A full node configuration for a strict, aligned node:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
cpuManagerPolicy: static
reservedSystemCPUs: "0-1"
memoryManagerPolicy: Static
reservedMemory:
  - numaNode: 0
    limits:
      memory: 1Gi
  - numaNode: 1
    limits:
      memory: 1Gi
topologyManagerPolicy: single-numa-node
topologyManagerScope: pod
```

> **Note:** The `align-by-socket` CPU option does not work together with the `single-numa-node` policy. Pick the one that matches your hardware.

> **Key idea:** The Memory Manager and the Device Manager reserve memory and devices, the CPU Manager reserves CPUs, and the Topology Manager asks all three for NUMA hints and, by its policy and scope, admits or rejects the Pod; the strict policies belong on dedicated nodes.
