---
title: "Storage & resources"
order: 5
level: windows
summary: "Volumes that work on Windows nodes and the ones that do not, then how Windows limits CPU and memory: job objects, paging instead of an OOM killer, reservations and kubelet priority."
topics: ["volumes", "job object", "paging", "kube-reserved"]
takeaways:
  - "Windows containers have no `subPath`, read-only root filesystem, NFS volumes, Secret `defaultMode` or memory-backed `emptyDir`."
  - "Mount whole volumes and set `readOnly: true` on data volumes instead of a read-only root."
  - "Windows has no OOM killer, so memory exhaustion makes the node crawl rather than showing `OOMKilled`."
  - "CPU can be capped but not guaranteed; a CPU request is only scheduler accounting."
  - "Set requests and limits on every container, reserve at least 2 GiB for the system, and note reservations only lower allocatable."
---

## Storage: what a container sees

A Windows container gets a layered NTFS filesystem. Every path inside is resolved in the context of that one container. Three facts explain most of the limits below:

- A volume mount cannot project files or directories back to the host's filesystem.
- A read-only root filesystem is impossible, because Windows needs to write to its registry and to the SAM database. A **volume** can still be mounted read-only.
- Volume permissions and user masks do not exist. The SAM is not shared between host and container, so there is no mapping between them and permissions are resolved inside the container.

With the Docker runtime a mount can only point at a directory, not at a single file; containerd has no such limit.

### What does not work

| Feature | Alternative |
|---|---|
| `subPath` mounts (also for Secrets) | mount the whole volume |
| Host mount projection | none |
| `readOnlyRootFilesystem` | mount data volumes with `readOnly: true` |
| Raw block devices (`volumeDevices`) | a filesystem volume |
| `emptyDir` with `medium: Memory` | the default (disk) medium |
| UID and GID based file permissions | rely on the container's own ACLs |
| `defaultMode` on Secret volumes (it depends on UID and GID) | none |
| NFS volumes | another volume type |
| Expanding a mounted volume (resizefs) | create a bigger volume and move the data |

A feature that is not on this list works as on Linux. Of the volume types, two groups of plugins are supported: **CSI** drivers, and the deprecated FlexVolume (deprecated since v1.23). The in-tree plugins that support Windows nodes are `azureFile` and `vsphereVolume`. For anything else you want a CSI driver that ships a Windows version: check the driver's own documentation before you design around it.

## Resources: a different machine underneath

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 230" role="img" aria-label="Two rows compare how the nodes limit resources. The Linux row: cgroups wrap the Pod, a CPU limit throttles, and a memory limit overrun is stopped by the OOM killer. The Windows row: a job object wraps each container, CPU time can be limited but a minimum is not guaranteed, and memory pressure causes paging to disk instead of a kill.">
    <defs><marker id="sr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="105" y="28">Linux</text>
    <g class="node node--proc"><rect x="10" y="40" width="190" height="56" rx="8" /><text x="105" y="62">cgroups</text><text x="105" y="82">per Pod</text></g>
    <g class="node node--proc"><rect x="255" y="40" width="190" height="56" rx="8" /><text x="350" y="62">CPU limit</text><text x="350" y="82">throttles</text></g>
    <g class="node node--call"><rect x="500" y="40" width="190" height="56" rx="8" /><text x="595" y="62">memory limit</text><text x="595" y="82">OOM kill</text></g>
    <text class="edge-label" x="105" y="138">Windows</text>
    <g class="node node--ok"><rect x="10" y="150" width="190" height="56" rx="8" /><text x="105" y="172">job object</text><text x="105" y="192">per container</text></g>
    <g class="node node--ok"><rect x="255" y="150" width="190" height="56" rx="8" /><text x="350" y="172">CPU cap, but</text><text x="350" y="192">no guaranteed min</text></g>
    <g class="node node--muted"><rect x="500" y="150" width="190" height="56" rx="8" /><text x="595" y="172">no OOM killer</text><text x="595" y="192">pages to disk</text></g>
    <path class="edge" d="M200 68H255" marker-end="url(#sr-head)" />
    <path class="edge" d="M445 68H500" marker-end="url(#sr-head)" />
    <path class="edge" d="M200 178H255" marker-end="url(#sr-head)" />
    <path class="edge" d="M445 178H500" marker-end="url(#sr-head)" />
  </svg>
  <figcaption>Windows contains processes with a job object and slows down under memory pressure rather than killing them</figcaption>
</figure>

On Linux, cgroups are the Pod's boundary for CPU, memory and I/O (see the Containers section for the cgroup side). Windows uses a **job object** for each container, together with a system namespace filter that keeps the container's processes together and hides the host. A job object is a Windows mechanism and has nothing to do with a Kubernetes Job. You cannot run a Windows container without the filter. That is why no process in a container can use host privileges, and why privileged containers do not exist on Windows.

### Memory

Windows has no OOM killer. All user-mode allocations are treated as virtual, paging files are mandatory, and the system does not overcommit memory for processes. When physical memory runs out, processes are paged to disk, and everything gets slow. You do not see an `OOMKilled` status as on Linux: you see a node that is crawling.

### CPU

Windows can **cap** the CPU time of a process, but it cannot **guarantee** a minimum. A CPU request on a Windows container is only used by the scheduler for accounting.

### Requests and limits

| Setting | What it does on Windows |
|---|---|
| `requests.cpu`, `requests.memory` | subtracted from the node's allocatable amount, so they prevent over-booking by the scheduler; they cannot guarantee the resources on a node that is over-booked |
| `limits` | also subtracted from allocatable and used by the scheduler; docs advise setting them on every container |
| no limits | the node can be over-provisioned and, in extreme cases, become unhealthy |

Set requests and limits on every Windows container. The Resources section explains how the two work on Linux.

## Reserving room for the system

Windows itself, the container runtime and the kubelet need memory and CPU. Reserve it with the kubelet flags `--kube-reserved` and `--system-reserved`. On Windows these only reduce the node's **allocatable** numbers, they do not carve out a protected share. A good practice is to reserve at least 2 GiB of memory. To size the CPU reservation, find the maximum Pod density you plan per node, watch the CPU use of the system services on the node, and choose a value your workloads can live with.

To make sure Pods cannot starve the kubelet process, give it more scheduling priority with `--windows-priorityclass`. Use `ABOVE_NORMAL_PRIORITY_CLASS` or higher.

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
kubeReserved:
  cpu: 500m
  memory: 2Gi
systemReserved:
  cpu: 500m
  memory: 1Gi
```

> **Note:** `kubeReserved` and `systemReserved` are the configuration-file form of `--kube-reserved` and `--system-reserved`. Reserved amounts only lower what the scheduler may hand out. Nothing stops Pods from using the memory, which is why limits matter.

> **Key idea:** storage on Windows means whole-volume mounts without subPath, UID permissions or read-only root, and CPU and memory are contained by job objects with no OOM killer, so put requests and limits on every container and reserve at least 2 GiB for the system.
