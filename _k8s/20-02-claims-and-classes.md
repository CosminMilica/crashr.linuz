---
title: "Claims & classes"
order: 2
level: dra
summary: "Dynamic resource allocation in one page: the four API kinds, who owns which, and a first Pod that claims a device."
topics: ["ResourceClaim", "DeviceClass", "ResourceClaimTemplate", "resource.k8s.io"]
takeaways:
  - "DRA works like storage: DeviceClass is a StorageClass, ResourceClaim is a PVC, and a device in a ResourceSlice is a PV."
  - "Drivers publish ResourceSlices, admins define DeviceClasses with CEL selectors, and workload operators create claims or templates."
  - "A container uses a claim through `resources.claims[].name`, and the Pod lists it under `spec.resourceClaims`."
  - "A ResourceClaim is shared by all Pods that name it; a ResourceClaimTemplate makes one claim per Pod, deleted with it."
  - "Unlike plugins, DRA can filter by device attributes, share a device and carry per-workload settings."
---

## Claim a device like you claim storage

Dynamic resource allocation (DRA) is the newer way to request devices. It has been stable since v1.34 and is on by default. If you know PersistentVolumeClaims and StorageClasses, you already know the idea: instead of writing a number into the Pod, you create an object that **claims** what you need, and the cluster finds a match and records the result.

| Storage | Devices (DRA) | Job |
|---|---|---|
| StorageClass | **DeviceClass** | a named category, and a filter for which devices belong to it |
| PersistentVolumeClaim | **ResourceClaim** | "I need something like this" |
| PersistentVolume | a device inside a **ResourceSlice** | what the hardware offers |
| volume claim template in a StatefulSet | **ResourceClaimTemplate** | makes one fresh claim per Pod |

All four kinds live in the API group `resource.k8s.io/v1`.

## Three people, four kinds

DRA splits the work between three roles, and each one touches different objects.

| Role | Does | Objects |
|---|---|---|
| **Device owner** (a vendor, or you) | writes a DRA driver that publishes devices and prepares them on the node; may ship classes | creates and updates **ResourceSlices**; optionally **DeviceClasses** |
| **Cluster admin** | attaches hardware, installs the driver, decides which categories exist | **DeviceClasses** |
| **Workload operator** | describes what an application needs and uses it | **ResourceClaims**, **ResourceClaimTemplates**, Pods |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 220" role="img" aria-label="Objects in dynamic resource allocation. Top row: a Pod names a ResourceClaimTemplate, the template creates a ResourceClaim, and the claim uses a DeviceClass. Bottom row: the DRA driver writes ResourceSlices, and the scheduler matches the claim against the slices.">
    <defs><marker id="cc2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 55H178" marker-end="url(#cc2-head)" />
    <path class="edge" d="M350 55H418" marker-end="url(#cc2-head)" />
    <path class="edge" d="M570 55H628" marker-end="url(#cc2-head)" />
    <path class="edge" d="M495 80V148" marker-end="url(#cc2-head)" />
    <path class="edge" d="M628 175H572" marker-end="url(#cc2-head)" />
    <text class="edge-label" x="144" y="45">names</text>
    <text class="edge-label" x="384" y="45">creates</text>
    <text class="edge-label" x="599" y="45">uses</text>
    <text class="edge-label" x="345" y="120">scheduler matches</text>
    <text class="edge-label" x="600" y="166">writes</text>
    <g class="node node--proc"><rect x="10" y="30" width="100" height="50" rx="8" /><text x="60" y="55">Pod</text></g>
    <g class="node node--proc"><rect x="180" y="30" width="170" height="50" rx="8" /><text x="265" y="48">ResourceClaim</text><text x="265" y="66">Template</text></g>
    <g class="node node--proc"><rect x="420" y="30" width="150" height="50" rx="8" /><text x="495" y="48">ResourceClaim</text><text x="495" y="66">per Pod</text></g>
    <g class="node node--call"><rect x="630" y="30" width="120" height="50" rx="8" /><text x="690" y="55">DeviceClass</text></g>
    <g class="node node--ok"><rect x="420" y="150" width="150" height="50" rx="8" /><text x="495" y="175">ResourceSlice</text></g>
    <g class="node node--muted"><rect x="630" y="150" width="120" height="50" rx="8" /><text x="690" y="175">DRA driver</text></g>
  </svg>
  <figcaption>The workload side (blue) asks, the device side (amber and teal) offers, and the scheduler joins them</figcaption>
</figure>

## A first example

The admin defines a category. This class picks every device published by the driver `gpu.example.com`:

```yaml
apiVersion: resource.k8s.io/v1
kind: DeviceClass
metadata:
  name: gpu.example.com
spec:
  selectors:
    - cel:
        expression: device.driver == "gpu.example.com"
```

The selector is a **CEL** expression (Common Expression Language) that runs once per device and must return true for a device to belong to the class. The next modules go deeper into CEL.

The workload operator then creates a template that asks for one device of that class, and a Pod that uses it:

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaimTemplate
metadata:
  name: one-gpu
spec:
  spec:
    devices:
      requests:
        - name: gpu
          exactly:
            deviceClassName: gpu.example.com
---
apiVersion: v1
kind: Pod
metadata:
  name: classifier
spec:
  resourceClaims:
    - name: accelerator
      resourceClaimTemplateName: one-gpu
  containers:
    - name: model
      image: busybox:1.37
      command: ["sleep", "3600"]
      resources:
        claims:
          - name: accelerator
```

Read it from the bottom up:

| Where | Field | Meaning |
|---|---|---|
| container | `resources.claims[].name` | this container uses the claim called `accelerator` |
| Pod | `spec.resourceClaims[]` | declares the claims of the Pod under a local name; each entry names either a template or an existing claim |
| template | `spec.spec.devices.requests[]` | one named request for a device of a class (the double `spec` is on purpose: the outer one belongs to the template, the inner one is the claim's spec) |

When the Pod is created, the `resourceclaim-controller` in kube-controller-manager turns the template into a real ResourceClaim for this Pod. The scheduler then finds a node with a free matching device, allocates it to that claim and binds the Pod to that node. The Pod does not start before all its claims are allocated and reserved for it.

The container only sees devices from claims it lists. Two containers in one Pod can list the same claim and then share the device. A container can also name a single request from a claim with `resources.claims[].request`, which is useful when one claim holds a GPU and a NIC and a container needs just one.

## Claim or template?

| | ResourceClaim | ResourceClaimTemplate |
|---|---|---|
| Who creates the claim | you | Kubernetes, one per Pod |
| Lifetime | until you delete it | the same as the Pod, deleted with it |
| Several Pods | they all share the same device | each Pod gets its own device |
| Use it for | a shared device, or an allocation that must outlive Pods | Deployments and Jobs where each replica needs its own hardware |

A Pod that names an existing claim directly needs that claim in its own namespace, as with a PVC. If it does not exist, the Pod stays Pending. You can reference a claim that was generated from a template, but you should not: it disappears with the Pod that triggered it.

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaim
metadata:
  name: shared-gpu
spec:
  devices:
    requests:
      - name: gpu
        exactly:
          deviceClassName: gpu.example.com
```

Pods then use `resourceClaimName: shared-gpu` instead of `resourceClaimTemplateName`. Exactly one of the two must be set in each entry of `spec.resourceClaims`, and the list cannot be changed after the Pod is created.

## What DRA adds

| Need | Device plugin | DRA |
|---|---|---|
| Choose by property (memory size, model, driver version) | no, only a name and a count | CEL selectors on device attributes and capacity |
| Use one device from several containers or Pods | no | yes, share one claim |
| Per-workload device settings | no, set per node | claim and class carry driver-specific configuration |
| Categories managed by admins | no | DeviceClasses, for example one cheap class and one fast class |
| Count in the Pod | per container, in `limits` | none: the claim holds the quantity |

> **Note:** DRA does not replace the limits of a container for CPU and memory. It only describes devices. Preemption of Pods that hold DRA devices is off by default; the allocation module explains it.

> **Key idea:** DRA moves a device request out of the Pod into claim objects: admins publish classes, drivers publish slices, workloads create claims (or templates), and the scheduler matches them before the Pod starts.
