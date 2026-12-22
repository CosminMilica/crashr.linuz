---
title: "StorageClasses"
order: 6
level: persistent-storage
summary: "The StorageClass object: provisioner, parameters, reclaimPolicy and mount options, how a claim picks a class, and how the default class works."
topics: ["StorageClass", "provisioner", "default class", "storageClassName"]
takeaways:
  - "A class names a `provisioner`, its `parameters` and the policies (`reclaimPolicy`, `volumeBindingMode`) of the volumes it creates."
  - "`provisioner`, `parameters`, `reclaimPolicy` and `volumeBindingMode` cannot change after creation; make a new class instead."
  - "`storageClassName: \"\"` means no class and nothing is provisioned; leaving the field out means the default class."
  - "Mark the default with the `storageclass.kubernetes.io/is-default-class` annotation and keep a single default in steady state."
---

## A menu of storage

A StorageClass is how an administrator describes a kind of storage the cluster can create: `fast` for SSD, `cheap` for spinning disks, `backup` for a class that never deletes data. Kubernetes itself does not care what a class means. The name is the contract: users ask for a class by name, and the class tells the cluster how to make a volume.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>provisioner</code><small>who creates volumes</small></span>
    <span class="part part--2"><code>parameters</code><small>passed to it</small></span>
    <span class="part part--3"><code>reclaimPolicy</code><small>Delete or Retain</small></span>
    <span class="part part--4"><code>volumeBindingMode</code><small>when to create</small></span>
    <span class="part part--plain"><code>allowVolumeExpansion</code><small>may grow</small></span>
  </div>
  <figcaption>The fields of a StorageClass; it has no <code>spec</code>, they sit at the top level</figcaption>
</figure>

A class for SSD-backed cloud disks, using the AWS EBS CSI driver:

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
reclaimPolicy: Retain
allowVolumeExpansion: true
volumeBindingMode: WaitForFirstConsumer
```

| Field | Purpose | Default |
|---|---|---|
| `provisioner` | the driver that creates volumes; required | none |
| `parameters` | free-form key/value settings, defined by the provisioner (disk type, file system, encryption and so on) | provisioner defaults |
| `reclaimPolicy` | policy copied to every volume the class creates: `Delete` or `Retain` | `Delete` |
| `allowVolumeExpansion` | whether claims of this class may be resized | off |
| `volumeBindingMode` | `Immediate` or `WaitForFirstConsumer` | `Immediate` |
| `mountOptions` | mount options copied to created volumes | none |
| `allowedTopologies` | limit which zones volumes may be created in | any |

Read the driver's documentation for `parameters`: Kubernetes does not check them, and each driver accepts different keys. Mount options are not validated either; if the driver does not support them, provisioning fails, and an invalid option makes the mount fail.

The `provisioner`, `parameters`, `reclaimPolicy` and `volumeBindingMode` of a class cannot be changed after it is created. To change them for new volumes, create a new class and point new claims at it. Existing volumes keep what they were created with.

## Provisioners

A provisioner is a program, usually a CSI driver running in the cluster, that creates and deletes real volumes on request. Names with a `kubernetes.io/` prefix belong to the few internal provisioners that ship with Kubernetes. Everything else is an external provisioner: a separate program that follows the Kubernetes provisioning specification. Storage vendors ship their own.

Some storage has no provisioner at all. NFS has no internal one: use an external provisioner such as the NFS CSI driver. `local` volumes cannot be provisioned dynamically at all, but they still get a class, with `kubernetes.io/no-provisioner`, so that binding can wait for scheduling (see the Late binding lesson).

## How a claim picks its class

`storageClassName` on the claim has three meanings:

| Claim says | Result |
|---|---|
| a class name, such as `fast` | only volumes of class `fast` can bind; if no existing volume fits, one is provisioned from the class |
| `""` (empty string) | no class: only volumes without a class can bind, and nothing is provisioned |
| nothing (field left out) | the default class is filled in when one exists |

The empty string and a missing field are not the same thing. People often write `storageClassName: ""` wanting "the default", and get a claim that can never be provisioned.

## The default class

Mark one class as the default with an annotation:

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: standard
  annotations:
    storageclass.kubernetes.io/is-default-class: "true"
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
```

The API server's `DefaultStorageClass` admission plugin then writes that class name into every new claim that leaves the field out. Many managed clusters create a default class for you; some have none.

- **Several defaults** are allowed, so that you can swap one for another without a gap. The newest one wins when a claim is provisioned. Keep a single default in steady state.
- **No default.** A claim without `storageClassName` is created anyway and its field stays unset.
- **A default arrives later.** The control plane finds existing claims that have no class or no key, and sets their `storageClassName` to the new default. Claims that say `""` are left alone. This is why changing the default (remove the old, add the new) is safe.

To keep a claim bound to classless volumes while a default exists, give it `storageClassName: ""` explicitly.

> **Note:** A default class is a quiet choice for everyone who left the field out. A default that deletes data (`reclaimPolicy: Delete`) is the right default for scratch data, and a trap for a database claim that nobody thought about.

> **Key idea:** A StorageClass names a provisioner, its parameters and the policies of the volumes it makes; a claim picks one by name, `""` opts out of classes, and a missing name gets the default class.
