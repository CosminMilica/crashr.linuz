---
title: "Late binding"
order: 8
level: persistent-storage
summary: "Immediate versus WaitForFirstConsumer: why a disk in the wrong zone strands a Pod, how delayed binding fixes it, and the nodeName trap."
topics: ["volumeBindingMode", "WaitForFirstConsumer", "allowedTopologies", "local"]
takeaways:
  - "With `Immediate`, the volume is created before any Pod exists, so it can land in a zone the Pod cannot use."
  - "`WaitForFirstConsumer` leaves the claim `Pending` until a Pod uses it, then provisions to match the scheduler choice."
  - "Use it for zone- or node-bound storage such as zonal disks and `local`; `local` classes use `kubernetes.io/no-provisioner`."
  - "Never set `nodeName` on a Pod with such a claim; pin with a `kubernetes.io/hostname` node selector instead."
---

## A disk in the wrong place

Many disks can be reached from one place only: a cloud block disk lives in one zone, a local disk in one machine. With the default `Immediate` binding mode, the volume is provisioned the moment the claim is created, before any Pod exists. The provisioner has to guess a zone. If the Pod is later scheduled to another zone, it cannot reach the disk, and the Pod is stuck unschedulable.

`WaitForFirstConsumer` turns the order around. The claim stays unbound until a Pod uses it. The scheduler then chooses a node using everything it knows about the Pod, and the volume is provisioned (or a matching PV selected) to suit that choice.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 176" role="img" aria-label="Two timelines. Immediate: the claim is created, a disk is made in zone a, the pod is scheduled to zone b, and the pod is stuck because it cannot reach the disk. WaitForFirstConsumer: the claim is created and waits, the pod is scheduled to zone b, and a disk is made in zone b.">
    <defs><marker id="pv8-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="68" y="40">Immediate</text>
    <path class="edge" d="M285 40H303" marker-end="url(#pv8-head)" />
    <path class="edge" d="M453 40H471" marker-end="url(#pv8-head)" />
    <path class="edge" d="M621 40H639" marker-end="url(#pv8-head)" />
    <g class="node node--proc"><rect x="136" y="22" width="148" height="36" rx="8" /><text x="210" y="40">claim created</text></g>
    <g class="node node--call"><rect x="304" y="22" width="148" height="36" rx="8" /><text x="378" y="40">disk, zone a</text></g>
    <g class="node node--call"><rect x="472" y="22" width="148" height="36" rx="8" /><text x="546" y="40">pod to zone b</text></g>
    <g class="node node--muted"><rect x="640" y="22" width="78" height="36" rx="8" /><text x="679" y="40">stuck</text></g>
    <text class="edge-label" x="82" y="120">WaitForFirst</text>
    <text class="edge-label" x="82" y="138">Consumer</text>
    <path class="edge" d="M285 128H303" marker-end="url(#pv8-head)" />
    <path class="edge" d="M453 128H471" marker-end="url(#pv8-head)" />
    <g class="node node--proc"><rect x="136" y="110" width="148" height="36" rx="8" /><text x="210" y="128">claim waits</text></g>
    <g class="node node--call"><rect x="304" y="110" width="148" height="36" rx="8" /><text x="378" y="128">pod to zone b</text></g>
    <g class="node node--ok"><rect x="472" y="110" width="148" height="36" rx="8" /><text x="546" y="128">disk, zone b</text></g>
  </svg>
  <figcaption>Waiting for the first Pod lets the scheduler's choice decide where the disk is made</figcaption>
</figure>

## Setting it up

The mode is a field of the class:

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: zonal
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
volumeBindingMode: WaitForFirstConsumer
```

With it, a claim of this class stays `Pending` until a Pod that uses it is created. That is the expected state, not a fault. The scheduler's usual inputs all count: resource requests, node selectors, pod affinity and anti-affinity, taints and tolerations.

It is supported for dynamic provisioning by CSI volumes, if the driver supports it. For volumes you created ahead of time, it works with CSI and with `local` volumes. Local volumes cannot be provisioned dynamically, yet they still need a class with this mode, so that the claim binds only when the scheduler has chosen the node that holds the disk:

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: local-ssd
provisioner: kubernetes.io/no-provisioner
volumeBindingMode: WaitForFirstConsumer
```

## Limiting zones

With late binding you rarely need to restrict where volumes are created, because the Pod's placement already does that. If you still want to, `allowedTopologies` lists the topology labels a volume may be created in. The label key depends on the driver:

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: zonal-ab
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
volumeBindingMode: WaitForFirstConsumer
allowedTopologies:
  - matchLabelExpressions:
      - key: topology.ebs.csi.aws.com/zone
        values:
          - eu-west-1a
          - eu-west-1b
```

Use it instead of the older `zone` and `zones` class parameters.

## Do not use nodeName

> **Note:** With `WaitForFirstConsumer`, never put a node in the Pod's `nodeName`. That field skips the scheduler, and the volume is bound at scheduling time, so the claim stays `Pending` for good. Pin to a node with a node selector on `kubernetes.io/hostname` instead.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: pinned
spec:
  nodeSelector:
    kubernetes.io/hostname: node-1
  containers:
    - name: app
      image: nginx:1.29
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: uploads
```

## Choosing

| Storage | Mode |
|---|---|
| reachable from every node (network file systems, regional disks) | `Immediate` is fine |
| tied to a zone or a node (zonal disks, `local`) | `WaitForFirstConsumer` |
| unsure | `WaitForFirstConsumer` costs nothing but a short wait for the first Pod |

The mode is fixed when the class is created. To change it, create a second class and move new claims to it.

> **Key idea:** `Immediate` creates the volume before anyone knows where the Pod will run; `WaitForFirstConsumer` waits for the scheduler, so use it for zone- or node-bound storage, and never combine it with `nodeName`.
