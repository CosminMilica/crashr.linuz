---
title: "Shared context"
order: 2
level: pods
summary: "What the containers of one Pod share (network, volumes, IPC, optionally processes), what they do not, and the port and localhost rules that follow."
topics: ["localhost", "emptyDir", "shareProcessNamespace", "podNetwork"]
takeaways:
  - "Containers in a Pod share one IP and `localhost`, so two of them cannot bind the same port."
  - "`localhost` is private to the Pod: a service on `127.0.0.1` cannot be reached from another Pod."
  - "Volumes are shared only if you mount them; an `emptyDir` survives container restarts and is the usual way to hand files over."
  - "Process namespaces are separate unless `shareProcessNamespace: true`; IPC and the hostname are shared by default."
  - "Everything in a Pod lands on one node and scales together, so a web server and its database belong in different Pods."
---

## What is shared and what is not

Containers in a Pod are isolated from each other in some ways and joined in others.

| Resource | Shared inside a Pod? | Consequence |
|---|---|---|
| Network namespace (IP address, ports, loopback) | yes | containers reach each other on `localhost`; two containers cannot listen on the same port |
| Volumes | only those you mount | files written by one container can be read by another |
| IPC (System V semaphores, POSIX shared memory) | yes | classic same-host IPC works between containers of one Pod |
| Process namespace | no, unless you ask | `shareProcessNamespace: true` lets containers see and signal each other's processes |
| Root filesystem | no | every container has its own image filesystem |
| Hostname | yes | all containers see the Pod's name as the hostname |
| CPU and memory limits | no | each container has its own (the Pod total is the sum) |

Containers in **different** Pods have different IP addresses and no shared IPC. They talk over the network, usually through a Service.

## The network

A Pod gets one IP address for each address family (normally one IPv4 address). Every container uses it. From inside the Pod, a neighbour is simply `localhost:port`.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Two Pods. In the first Pod, a web container listens on port 80 and a poller container calls localhost port 80; both share the Pod IP address. In the second Pod, a client container calls the first Pod by its IP address and port 80, crossing the Pod boundary over the cluster network.">
    <defs><marker id="shr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="10" y="10" width="400" height="230" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="26" y="30">Pod A: IP 10.1.2.3</text>
    <rect x="450" y="10" width="240" height="230" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="466" y="30">Pod B: IP 10.1.2.9</text>
    <g class="node node--proc"><rect x="30" y="140" width="160" height="44" rx="8" /><text x="110" y="162">web :80</text></g>
    <g class="node node--proc"><rect x="230" y="140" width="160" height="44" rx="8" /><text x="310" y="162">poller</text></g>
    <g class="node node--proc"><rect x="480" y="140" width="180" height="44" rx="8" /><text x="570" y="162">client</text></g>
    <path class="edge" d="M230 162H190" marker-end="url(#shr-head)" />
    <text class="edge-label" x="210" y="130">localhost:80</text>
    <path class="edge" d="M570 140V80H110V140" marker-end="url(#shr-head)" />
    <text class="edge-label" x="290" y="68">to 10.1.2.3:80</text>
  </svg>
  <figcaption>Inside a Pod you use localhost; between Pods you use the other Pod's IP address (in practice, a Service name)</figcaption>
</figure>

Two rules follow:

- **No two containers in a Pod may bind the same port.** Containers that ship with the same default port (two web servers, two exporters) need different ports set through their own configuration.
- **`localhost` is private to the Pod.** A service listening only on `127.0.0.1` in one Pod cannot be reached from another Pod, and a sidecar proxy relies on exactly that to hide the real app from the outside.

The cluster-wide model (every Pod has an IP, Pods can reach every other Pod without NAT) is in the Cluster architecture section.

> **Note:** a Pod can be created with `spec.podNetwork: Isolated`. It then has its own network namespace that holds only a loopback interface, so it has no Pod IP, is never a Service backend, cannot use `hostPort`, and cannot use `httpGet`, `tcpSocket` or `grpc` probes or `httpGet` and `tcpSocket` lifecycle handlers (use `exec` instead). It is alpha in v1.38 and off by default: it needs the `NetworkIsolatedPods` feature gate on the API server and the kubelet, and a container runtime that supports it. You cannot combine it with `hostNetwork: true` or change it after creation.

## Volumes

A volume is declared once under `spec.volumes` and mounted into each container that needs it, possibly at different paths. An `emptyDir` is the simplest kind: an empty directory created when the Pod starts on a node and deleted when the Pod goes away. It survives a container restart, so it is the usual way for containers of one Pod to hand files to each other. The full catalogue of volume types is in the Volumes section.

This Pod runs a web server and a helper that calls it over `localhost` and saves the answer where the web server can read it:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-with-poller
  labels:
    app: web
spec:
  volumes:
    - name: pages
      emptyDir: {}
  containers:
    - name: nginx
      image: nginx:1.29
      ports:
        - containerPort: 80
      volumeMounts:
        - name: pages
          mountPath: /usr/share/nginx/html
    - name: poller
      image: busybox:1.37
      command:
        - sh
        - -c
        - 'while true; do wget -qO- http://localhost:80/status.txt > /dev/null; date > /pages/status.txt; sleep 10; done'
      volumeMounts:
        - name: pages
          mountPath: /pages
```

The volume `pages` appears at `/usr/share/nginx/html` in one container and at `/pages` in the other. The two containers see the same files and the same `localhost`.

## Processes and IPC

By default each container has its own process tree: `ps` in one container shows only its own processes. Setting `spec.shareProcessNamespace: true` puts all containers in one process namespace. Then they see and can signal each other's processes, and the first process of each container no longer gets PID 1. You cannot combine it with `hostPID`.

You rarely want this for production apps. It matters mostly for debugging, where a debug container needs to look at the processes of the app container (see "Debugging in place").

IPC is shared by default, so System V semaphores and POSIX shared memory work between containers of a Pod. This is how some old multi-process applications are split into several containers.

## Other things to remember

- **Co-scheduling.** All containers of a Pod run on the same node, always. If they need different nodes, they belong in different Pods.
- **Scaling.** The Pod is the unit of replication, so every container in it scales together. A web server and its database do not belong in one Pod, because you could then not scale them separately.
- **Failure.** If a container crashes, the kubelet restarts that container only. The Pod keeps its IP and volumes.

> **Key idea:** the containers of a Pod share one IP address, the volumes you mount, and IPC, so they talk over `localhost` and files. Everything else stays separate, and the Pod always runs on a single node as one unit of scaling.
