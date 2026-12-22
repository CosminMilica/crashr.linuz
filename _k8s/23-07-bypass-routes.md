---
title: "Bypass routes"
order: 7
level: access-control
summary: "The doors that skip the API server's controls: static Pod files, the kubelet API, etcd and the container runtime socket, what each gives an attacker and how to close it."
topics: ["static Pods", "kubelet API", "etcd", "runtime socket"]
takeaways:
  - "Static Pods, the kubelet API, etcd and the runtime socket change the cluster without asking the API server."
  - "Static Pod manifests run unseen by admission, so limit who can write that directory and edit the kubelet configuration."
  - "Kubelet port `10250` can run commands in any container, unaudited; use webhook or certificate auth, no read-only port."
  - "Any etcd client certificate it trusts reaches all data, so give etcd its own CA and allow only API servers and backups."
  - "Never mount the runtime socket into a Pod, and keep `hostPath` read-only, because Pod-level rules will not stop these doors."
---

## Controls only count on the main path

Authentication, RBAC, admission and audit all live inside the API server. A component that can change the cluster without asking the API server is outside every one of them. Four such routes exist in a normal cluster. None is a bug: each is part of how Kubernetes works, which is why they need their own protection.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 226" role="img" aria-label="Four routes around the API server. Writing to the static Pod manifest directory lets someone start Pods the API server did not admit. Calling the kubelet port reads logs and runs commands in any container on the node without audit. Reaching the etcd port gives read and write access to all cluster data. Reaching the container runtime socket lets someone start or enter containers on the node.">
    <defs><marker id="acc7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="14">route</text>
    <text class="edge-label" x="540" y="14">what it gives</text>
    <path class="edge" d="M261 48H331" marker-end="url(#acc7-head)" />
    <path class="edge" d="M261 98H331" marker-end="url(#acc7-head)" />
    <path class="edge" d="M261 148H331" marker-end="url(#acc7-head)" />
    <path class="edge" d="M261 198H331" marker-end="url(#acc7-head)" />
    <g class="node node--call"><rect x="1" y="28" width="260" height="40" rx="8" /><text x="131" y="48">static Pod directory</text></g>
    <g class="node node--call"><rect x="1" y="78" width="260" height="40" rx="8" /><text x="131" y="98">kubelet API, port 10250</text></g>
    <g class="node node--call"><rect x="1" y="128" width="260" height="40" rx="8" /><text x="131" y="148">etcd, port 2379</text></g>
    <g class="node node--call"><rect x="1" y="178" width="260" height="40" rx="8" /><text x="131" y="198">container runtime socket</text></g>
    <g class="node node--muted"><rect x="331" y="28" width="368" height="40" rx="8" /><text x="515" y="48">Pods that were never admitted</text></g>
    <g class="node node--muted"><rect x="331" y="78" width="368" height="40" rx="8" /><text x="515" y="98">logs and exec in every container</text></g>
    <g class="node node--muted"><rect x="331" y="128" width="368" height="40" rx="8" /><text x="515" y="148">read and write all cluster data</text></g>
    <g class="node node--muted"><rect x="331" y="178" width="368" height="40" rx="8" /><text x="515" y="198">start or enter containers</text></g>
  </svg>
  <figcaption>Four ways to act on a node or on the cluster state without a request to the API server</figcaption>
</figure>

## Static Pods

The kubelet starts Pods from manifest files in a directory (or from a URL) without being told by the API server. Whoever can write there can add or change Pods on that node. These Pods cannot mount Secrets from the API, but they can use `hostPath` volumes to reach the node. The kubelet normally publishes a read-only copy, a **mirror Pod**, so you can see them. A Pod written with an invalid namespace name is not published, and only someone on the host sees it. A static Pod that fails admission is also not registered, but it still runs.

| Close it by |
|---|
| enabling the static Pod directory or URL only on nodes that need it |
| limiting who may write to that directory and edit the kubelet configuration that names it |
| auditing changes to those files and to the kubelet configuration |

## The kubelet API

Every node answers on port 10250. Calls to it can read Pod information and logs and run commands in any container on the node. Admission does not see those calls and the API server's audit log does not record them. Through the API server, the same power is reachable by RBAC on `nodes` subresources such as `nodes/proxy` (previous module).

By default the kubelet configuration allows anonymous calls. Most providers change that to certificate or webhook authentication, which makes the kubelet ask the control plane whether the caller may use the `nodes` resource.

| Close it by |
|---|
| setting kubelet authentication to webhook or certificates, never anonymous |
| turning off the unauthenticated read-only port |
| allowing the port only from trusted address ranges |
| granting `nodes/*` access narrowly, and granular subresources instead of `nodes/proxy` |

The security course covers the same door in [kubelet and nodes]({{ site.baseurl }}{% link _ctr/08-03-kubelet-and-nodes.md %}).

## etcd

etcd holds every object. Only the API server and the backup tool should ever talk to it. etcd has no authorization model in common use: a client certificate that it trusts reaches all the data, including a certificate meant only for health checks. Someone who reads the API server's etcd client key can read Secrets and edit access rules, and so reach cluster-admin without a single API call.

| Close it by |
|---|
| using a certificate authority only for etcd and nothing else |
| protecting the server key and the API server's client key and certificate |
| allowing the port only from the API servers and backup hosts |

See [etcd]({{ site.baseurl }}{% link _ctr/08-04-etcd.md %}) in the security course for more.

## The container runtime socket

Each node's container runtime exposes a Unix socket for the kubelet. Whoever can reach it can start containers and enter running ones, and so can read whatever Secrets those containers hold, which may lead to other nodes and to the control plane.

| Close it by |
|---|
| limiting file access to the socket, ideally to root only |
| never mounting the socket, or a parent directory of it, into a Pod with `hostPath`; make any `hostPath` read-only |
| keeping the kubelet apart from other node services with namespaces |
| limiting who has shell access to nodes, above all as root |

> **Note:** Pod-level protections do not stop these. A container with a writable `hostPath` to the right directory can start a static Pod or reach the runtime socket by itself, so Pod Security standards and the RBAC rules above are the first line, and the controls on these four doors are the second.

> **Key idea:** The API server's controls cover only requests sent to it. Lock down the static Pod directory, the kubelet port, etcd and the runtime socket as strictly as the API server itself, because each one skips authorization, admission and audit.
