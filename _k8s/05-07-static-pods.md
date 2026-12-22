---
title: "Static Pods"
order: 7
level: pods
summary: "Pods run by the kubelet straight from a file on one node, without the control plane: mirror Pods, the limits, and why kubeadm uses them for the control plane."
topics: ["static Pod", "mirror Pod", "kubelet", "DaemonSet"]
takeaways:
  - "A static Pod is a manifest file in the kubelet `staticPodPath`; that kubelet runs and restarts it with no API server or scheduler."
  - "The API server only shows a read-only mirror Pod named with the node hostname added, like `web-node-1`."
  - "Deleting the mirror does nothing; edit or remove the file to control the Pod."
  - "Static Pods cannot reference ServiceAccounts, ConfigMaps or Secrets, and have no rollouts or scaling."
  - "kubeadm runs the control plane as static Pods; use a DaemonSet for node agents."
---

## A Pod without the control plane

Most Pods are created through the API server, scheduled and then run by a kubelet. A **static Pod** skips that path. You put a Pod manifest in a directory on a node, the **kubelet on that node** reads it, starts the Pod and restarts it if it fails. The API server does not manage it and the scheduler never sees it. A static Pod is bound to that one kubelet and one node for life.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 220" role="img" aria-label="On a node, a manifest file in the kubelet's static Pod directory is read by the kubelet, which runs the Pod's containers through the container runtime. The kubelet also creates a read-only mirror Pod object in the API server. Deleting the mirror Pod through the API does not stop the real Pod; the kubelet recreates the mirror.">
    <defs><marker id="stat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="10" y="10" width="490" height="200" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="26" y="28">node</text>
    <g class="node node--muted"><rect x="30" y="80" width="150" height="44" rx="8" /><text x="105" y="102">manifest file</text></g>
    <g class="node node--call"><rect x="230" y="80" width="200" height="44" rx="8" /><text x="330" y="102">kubelet</text></g>
    <g class="node node--proc"><rect x="230" y="152" width="200" height="44" rx="8" /><text x="330" y="174">static Pod</text></g>
    <g class="node node--ok"><rect x="530" y="80" width="160" height="44" rx="8" /><text x="610" y="102">mirror Pod</text></g>
    <path class="edge" d="M180 102H230" marker-end="url(#stat-head)" />
    <text class="edge-label" x="205" y="72">reads</text>
    <path class="edge" d="M330 124V152" marker-end="url(#stat-head)" />
    <text class="edge-label" x="380" y="142">runs</text>
    <path class="edge" d="M430 102H530" marker-end="url(#stat-head)" />
    <text class="edge-label" x="465" y="72">creates</text>
    <text class="edge-label" x="610" y="152">in the API server</text>
  </svg>
  <figcaption>The file is the source of truth; the Pod object in the API server is only a visible copy of it</figcaption>
</figure>

## A manifest

A static Pod's manifest is an ordinary Pod file, saved into the directory the kubelet watches. That directory is set by the kubelet's `staticPodPath` setting. With kubeadm it is `/etc/kubernetes/manifests`. For example `/etc/kubernetes/manifests/web.yaml`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  containers:
    - name: nginx
      image: nginx:1.29
      ports:
        - containerPort: 80
```

Edit the file to change the Pod and delete it to remove the Pod. The kubelet notices either.

## Mirror Pods

So that you can still see static Pods, the kubelet tries to create a **mirror Pod** in the API server for each. The mirror is a read-only reflection:

- Its name is the static Pod's name with a hyphen and the node's hostname added: `web` on node `node-1` shows as `web-node-1`.
- The kubelet copies the labels to the mirror, so selectors work on it as usual.
- It carries the annotation `kubernetes.io/config.mirror`. That is how you recognise one, for example among the Pods in `kube-system`.
- `kubectl delete pod web-node-1` removes the mirror, but the real Pod keeps running and the kubelet creates the mirror again. You control the Pod only through the file.

## Limits

- The spec cannot refer to other API objects: no ServiceAccount, ConfigMap or Secret. (A static Pod must be able to start before any API server exists.)
- Ephemeral containers are not supported.
- No rollout, rollback or scaling by standard Kubernetes means: there are no controllers behind them.

## What they are for, and what to use instead

The main use is the **control plane**. kubeadm runs `kube-apiserver`, `kube-controller-manager`, `kube-scheduler` and `etcd` as static Pods on control plane nodes. The kubelet starts them before any API server exists, which is the only way to bootstrap a cluster that runs its control plane in Pods. If your cluster's control plane runs as Pods, they are most likely static Pods.

For everything else, prefer a DaemonSet:

| | Static Pod | DaemonSet |
|---|---|---|
| Managed by | the kubelet alone | the control plane |
| Needs a running API server | no | yes |
| Rollouts, rollbacks, scaling | no | yes |
| How you change it | edit a file on each node | edit one object |
| Use it for | bootstrapping the control plane | agents on every node (logging, monitoring, networking) |

> **Key idea:** a static Pod is a file the kubelet runs by itself on one node, shown in the API only as a mirror Pod; it is for bootstrapping the control plane, and a DaemonSet is the better tool for node-level workloads.
