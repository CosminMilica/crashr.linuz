---
title: "Scratch space"
order: 2
level: volumes
summary: "emptyDir in depth: when it is created and destroyed, disk or memory backing, size limits, and what each choice costs."
topics: ["emptyDir", "medium: Memory", "sizeLimit", "tmpfs"]
takeaways:
  - "An `emptyDir` starts empty, lives as long as the Pod stays on the node, and survives container restarts but not Pod removal."
  - "By default it sits on the node disk and counts as the Pod local ephemeral storage."
  - "`medium: Memory` makes a tmpfs whose bytes count as container memory, so an overrun means an OOM kill."
  - "Always set `sizeLimit` on volumes that receive data you do not control, or a writer can fill the node."
  - "For guaranteed size or a special disk, use an `ephemeral` volume; for data that must outlive the Pod, use a claim."
---

## What emptyDir is

An `emptyDir` is a directory that starts empty and is created when the Pod is assigned to a node. It lives as long as the Pod stays on that node. The Pods section already used it to pass files between containers; here we look at how it behaves and how to bound it.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="A timeline of an emptyDir volume in four steps. The Pod is scheduled to a node and the directory is created empty. A container writes files into it. The container crashes and restarts, and the files are still there. The Pod is deleted or evicted, and the directory is removed with its files.">
    <defs><marker id="scr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="40" width="150" height="50" rx="6" /><text x="85" y="58">Pod placed</text><text x="85" y="76">dir created</text></g>
    <g class="node node--proc"><rect x="190" y="40" width="150" height="50" rx="6" /><text x="265" y="58">app writes</text><text x="265" y="76">files</text></g>
    <g class="node node--ok"><rect x="370" y="40" width="150" height="50" rx="6" /><text x="445" y="58">container</text><text x="445" y="76">restarts</text></g>
    <g class="node node--muted"><rect x="550" y="40" width="140" height="50" rx="6" /><text x="620" y="58">Pod removed</text><text x="620" y="76">dir deleted</text></g>
    <path class="edge" d="M160 65H188" marker-end="url(#scr-head)" />
    <path class="edge" d="M340 65H368" marker-end="url(#scr-head)" />
    <path class="edge" d="M520 65H548" marker-end="url(#scr-head)" />
    <text class="edge-label" x="445" y="120">files are still there</text>
    <text class="edge-label" x="620" y="120">files are gone</text>
  </svg>
  <figcaption>The volume follows the Pod, not the container</figcaption>
</figure>

| Event | Files survive? |
|---|---|
| container crashes and restarts | yes |
| Pod is rescheduled to another node | no: it is a new Pod with a new, empty directory |
| Pod is deleted, evicted or replaced by a rollout | no |
| node reboots | not to be relied on: the Pod is usually recreated |

Because the contents are disposable by design, `emptyDir` suits caches, sort buffers, unpacked archives and hand-off directories between an init container and the app (see the Pods section).

## Disk or memory

By default the directory sits on whatever backs the kubelet's data directory on the node (normally `/var/lib/kubelet` on the node's root disk, so a disk or SSD). Setting `medium: Memory` asks for a RAM-backed `tmpfs` instead.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: sorter
spec:
  containers:
    - name: sort
      image: busybox:1.37
      command: ["sh", "-c", "sort /scratch/big.txt > /fast/out.txt; sleep 3600"]
      resources:
        limits:
          memory: 256Mi
      volumeMounts:
        - name: scratch
          mountPath: /scratch
        - name: fast
          mountPath: /fast
  volumes:
    - name: scratch
      emptyDir:
        sizeLimit: 2Gi
    - name: fast
      emptyDir:
        medium: Memory
        sizeLimit: 128Mi
```

| Field | Values | Effect |
|---|---|---|
| `medium` | empty (default) or `Memory` | node disk, or tmpfs in RAM |
| `sizeLimit` | a quantity such as `2Gi` | ceiling for the volume; default is no limit |

Know the trade-offs:

- **Disk-backed:** counts as the Pod's local ephemeral storage, so it competes with logs and container layers. The Local storage module shows how that is limited and what happens when a Pod goes over.
- **Memory-backed:** fast, but the bytes count as **container memory**, not as storage. Files written to it add to the memory the container uses, and a container that goes over its memory limit is OOM-killed. For a memory-backed volume the effective cap is the smaller of `sizeLimit` and the sum of the containers' memory limits.
- **No limit set:** a runaway writer can fill the node's disk, or all of its memory. There is no isolation between Pods, so one Pod's `emptyDir` is bounded only by what you configure. Always set `sizeLimit` on volumes that receive data you do not control.

> **Note:** A memory-backed volume is cleared when the node restarts. It is no place for anything you need to keep.

## Picking the right scratch

| You need | Use |
|---|---|
| scratch that may be large and slow | `emptyDir` on disk, with `sizeLimit` |
| small and fast, such as a socket or a lock file | `emptyDir` with `medium: Memory`, plus a memory limit |
| scratch with a guaranteed size, or one that can use a special disk | an `ephemeral` volume (Inline volumes module) |
| files that must outlive the Pod | a claim (the Persistent volumes section) |

> **Key idea:** `emptyDir` is empty scratch space tied to the Pod's stay on a node. It survives container restarts, not Pod removal. Set `sizeLimit`, and remember that `medium: Memory` is paid for out of container memory.
