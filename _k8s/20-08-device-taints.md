---
title: "Device taints"
order: 8
level: dra
summary: "Keep Pods away from a faulty or reserved device, or evict the ones already using it, with taints, tolerations and DeviceTaintRules."
topics: ["DeviceTaintRule", "NoExecute", "tolerations", "dry run"]
takeaways:
  - "Device taints work like node taints: `NoSchedule` skips the device, `NoExecute` also deletes Pods using it, `None` only informs."
  - "A request accepts a taint with `tolerations`, and `tolerationSeconds` gives a Pod time to save state after a `NoExecute` taint."
  - "Drivers taint devices on faults; admins use a cluster-scoped `DeviceTaintRule` with `driver`, `pool`, `device` or `all: true`."
  - "A rule with no selector taints nothing, and `deviceSelector: {}` matches everything with a warning."
  - "Rehearse with `effect: None` to see how many Pods would be evicted, then switch to `NoExecute`."
---

## Taints, but for devices

Node taints repel Pods from a node. **Device taints** do the same for a single device, a whole pool or everything a driver manages. A taint has a key, a value and an effect, just like a node taint. The feature is stable since v1.37 and always on.

| Effect | What happens |
|---|---|
| `NoSchedule` | the device is skipped when a claim is allocated, so no new Pod gets it |
| `NoExecute` | as `NoSchedule`, and Pods that already use the device are deleted |
| `None` | nothing happens; the taint is information, or a dry run |

The effect works on the **claim** that holds the device and on every Pod that uses the claim. A claim that asks for `allocationMode: All` needs every device to be untainted, or every taint tolerated. A request with admin access gets no exception: it must tolerate the taints too.

The deletion for `NoExecute` is done by the device taint eviction controller inside kube-controller-manager.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="Three effects as steps of increasing strength. None only records information and counts affected devices and Pods. NoSchedule stops new allocations of the tainted device. NoExecute also deletes the Pods that use it. A safe workflow starts with None as a dry run and then raises the effect.">
    <defs><marker id="dt8-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 50H273" marker-end="url(#dt8-head)" />
    <path class="edge" d="M485 50H538" marker-end="url(#dt8-head)" />
    <g class="node node--muted"><rect x="10" y="25" width="210" height="50" rx="8" /><text x="115" y="43">None</text><text x="115" y="61">only reports</text></g>
    <g class="node node--call"><rect x="275" y="25" width="210" height="50" rx="8" /><text x="380" y="43">NoSchedule</text><text x="380" y="61">no new claims</text></g>
    <g class="node node--call"><rect x="540" y="25" width="210" height="50" rx="8" /><text x="645" y="43">NoExecute</text><text x="645" y="61">also deletes Pods</text></g>
    <text class="edge-label" x="380" y="110">start with None as a dry run, then raise the effect</text>
  </svg>
  <figcaption>NoExecute includes NoSchedule, while None only observes</figcaption>
</figure>

## Tolerating a taint

A request can accept taints with `tolerations`. The fields match node tolerations: `key`, `operator` (`Equal` by default, or `Exists`), `value`, `effect` and `tolerationSeconds`. An empty toleration (`operator: Exists` with no key) matches everything.

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata:
  name: patient-gpu
spec:
  spec:
    devices:
      requests:
        - name: gpu
          exactly:
            deviceClassName: gpu.example.com
            tolerations:
              - key: gpu.example.com/unhealthy
                operator: Exists
                effect: NoExecute
                tolerationSeconds: 300
```

With `tolerationSeconds`, a `NoExecute` taint does not delete the Pod at once. The Pod gets that many seconds from the moment the taint was added to the device, so a job can save its state first. A tolerated taint has no effect at all.

## Who sets a taint

**The driver.** A driver can put taints on devices in its ResourceSlices, for example when it sees a hardware fault. Read the driver's documentation for the keys and values it uses.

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
    generation: 4
    resourceSliceCount: 1
  devices:
    - name: gpu-0
      taints:
        - key: gpu.example.com/ecc-errors
          value: high
          effect: NoSchedule
```

A slice that has devices with taints can hold at most 64 devices instead of 128.

**An admin, with a DeviceTaintRule.** This cluster-scoped object adds one taint to every device it selects, with no help from the driver (stable since v1.37). Use it to drain a node's devices for maintenance, to stop all use of a driver version that is known to be bad, or to evict workloads from a faulty card the driver did not detect.

| `deviceSelector` field | Selects |
|---|---|
| `driver` | every device of one driver |
| `pool` | every device in a pool; for node-local drivers that are named after the node, this is one node |
| `device` | the device with that name |
| `all: true` | every device of every driver, the explicit form |

The fields can be combined to narrow the choice. A rule **without** a selector taints nothing, which protects you from evicting every workload by forgetting the selector. An empty selector (`deviceSelector: {}`) matches everything and works, but the API server returns a warning telling you to write `all: true`; that field cannot be combined with `driver`, `pool` or `device`.

```yaml
apiVersion: resource.k8s.io/v1
kind: DeviceTaintRule
metadata:
  name: retire-gpu-driver
spec:
  deviceSelector:
    driver: gpu.example.com
  taint:
    key: gpu.example.com/unhealthy
    value: Broken
    effect: NoExecute
```

The taint is active for as long as the rule exists. Edit or delete it at any time. The API server fills in `taint.timeAdded`, and that moment starts the clock for `tolerationSeconds`. It is renewed when the effect changes, and you can set the time yourself.

## Watching an eviction, and rehearsing it

The eviction controller writes a condition to the rule's status. `EvictionInProgress` is `True` while Pods are still being deleted, and its message says how many Pods still need to go, how many are done and in how many namespaces. A tolerated taint, or a large number of Pods, makes it take longer.

```
kubectl wait --for=condition=EvictionInProgress=false DeviceTaintRule/retire-gpu-driver
```

> **Note:** The scheduler and the controller see a new taint at slightly different times, so a Pod may still be scheduled just as the controller decides nothing is left to evict. The controller waits a few seconds before it updates the status, which makes this very unlikely but not impossible.

With `effect: None` the same message becomes a **dry run**: it counts the published devices selected, how many of them are allocated, and how many Pods would be evicted with `NoExecute`. The count is taken once.

1. Create the rule with the selector you want and `effect: None`.
2. Read the message in the status, for example "3 published devices selected. 1 allocated device selected. 1 pod would be evicted in 1 namespace if the effect was NoExecute."
3. If that is what you expected, edit the rule and change the effect to `NoExecute`.

Published devices are the ones listed in slices, and tainting them stops new allocations. Only allocated devices cause evictions. To refresh the dry-run numbers you have to delete and create the rule again.

> **Key idea:** A device taint keeps new claims off a device (`NoSchedule`) or also evicts current users (`NoExecute`); drivers set them on fault, admins set them with a DeviceTaintRule, and `effect: None` lets you rehearse before any Pod is deleted.
