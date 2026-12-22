---
title: "kubectl"
order: 6
level: what-is-kubernetes
summary: "How kubectl turns commands into API calls, how kubeconfig and contexts choose the cluster, and the commands you will use every day."
topics: ["kubectl", "kubeconfig", "context", "version skew"]
takeaways:
  - "`kubectl` has no special powers: every command is one or more HTTP calls to the API server."
  - "The kubeconfig's current context picks cluster, user and namespace: check it before every change."
  - "`describe` (events at the bottom) and `get -o yaml` (full status) are the first stops when stuck."
  - "Run `kubectl diff -f` before `apply` when in doubt; `get`, `describe` and `logs` change nothing."
  - "kubectl is supported within one minor version of the control plane, in either direction."
---

## A thin client for the API

`kubectl` (pronounced "cube control") is the main command-line tool for a cluster. It has no special powers: each command becomes one or more HTTP requests to the API server, which validates them and stores the result in etcd. Creating a Deployment and reading logs follow the same path, and so do your own scripts, the dashboards and the CI jobs that call the API.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 702 134" role="img" aria-label="kubectl reads the kubeconfig file, which says which cluster and which user to use, and sends an HTTPS request to the kube-apiserver, which stores the result in etcd. Inside a Pod, kubectl instead uses the ServiceAccount token mounted in the Pod to authenticate to the kube-apiserver.">
    <defs><marker id="ctl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="10" y="0" width="140" height="40" rx="8" /><text x="80" y="20">kubeconfig</text></g>
    <g class="node node--muted"><rect x="205" y="0" width="250" height="40" rx="8" /><text x="330" y="20">in a Pod: mounted token</text></g>
    <g class="node node--proc"><rect x="20" y="80" width="140" height="44" rx="8" /><text x="90" y="102">kubectl</text></g>
    <g class="node node--call"><rect x="240" y="80" width="180" height="44" rx="8" /><text x="330" y="102">kube-apiserver</text></g>
    <g class="node node--muted"><rect x="520" y="80" width="140" height="44" rx="8" /><text x="590" y="102">etcd</text></g>
    <path class="edge" d="M90 40V78" marker-end="url(#ctl-head)" />
    <text class="edge-label" x="160" y="64">cluster, user</text>
    <path class="edge" d="M330 40V78" marker-end="url(#ctl-head)" />
    <path class="edge" d="M160 102H238" marker-end="url(#ctl-head)" />
    <text class="edge-label" x="199" y="94">HTTPS</text>
    <path class="edge" d="M420 102H518" marker-end="url(#ctl-head)" />
    <text class="edge-label" x="469" y="94">stores</text>
  </svg>
  <figcaption>The kubeconfig tells kubectl where the API server is and who you are; inside a Pod the mounted ServiceAccount token plays that role</figcaption>
</figure>

## Which cluster am I talking to

`kubectl` reads a **kubeconfig** file: by default `$HOME/.kube/config`, or the file named by the `KUBECONFIG` environment variable or the `--kubeconfig` flag. It lists clusters (server address), users (credentials) and **contexts**: a named pairing of a cluster, a user and, optionally, a default namespace. One context is current.

| Command | What it does |
|---|---|
| `kubectl config get-contexts` | list the contexts, the current one marked |
| `kubectl config current-context` | print the current context only |
| `kubectl config use-context NAME` | make another context current |
| `kubectl get pods --context NAME -n shop` | use another context and namespace for this one command |

> **Note:** one laptop often holds a context for test **and** for production, and `kubectl apply` obeys whichever is current. Look at the context before every change, put it in your shell prompt, or pass `--context` explicitly in scripts. How to keep kubeconfig files safe is in [Kubeconfig hygiene]({{ site.baseurl }}{% link _ctr/09-06-kubeconfig-hygiene.md %}).

## What you can do with it

| Task | Commands |
|---|---|
| Manage objects | `kubectl apply -f`, `kubectl create`, `kubectl delete`, `kubectl edit`, `kubectl scale` |
| Look | `kubectl get`, `kubectl describe`, `kubectl events` |
| Debug | `kubectl logs`, `kubectl exec -it`, `kubectl port-forward`, `kubectl debug` |
| Operate nodes | `kubectl cordon`, `kubectl uncordon`, `kubectl drain` |
| Script | `-o json`, `-o yaml`, `-o jsonpath=...`, `-o custom-columns=...`, `kubectl wait` |
| Know the API | `kubectl api-resources`, `kubectl api-versions`, `kubectl explain` |

The command shape is always the same: a verb, a resource type, usually a name, then flags.

```
kubectl get pods -n shop -o wide
kubectl get deployment web -n shop -o yaml
kubectl describe deployment web -n shop
kubectl logs deployment/web -n shop --tail=50
kubectl exec -it deployment/web -n shop -- sh
kubectl port-forward deployment/web 8080:80 -n shop
kubectl get pods -n shop -o jsonpath='{.items[*].metadata.name}'
kubectl diff -f web.yaml
```

| Command | Use |
|---|---|
| `get ... -o wide` | the table, with extra columns such as the node and the Pod IP |
| `get ... -o yaml` | the whole object, `status` included: the best way to see what the cluster knows |
| `describe` | a readable summary, with recent events at the bottom: the first stop when something is stuck |
| `logs` | container output; `-f` follows, `--previous` shows the last crashed container |
| `exec -it ... -- sh` | a shell inside a running container |
| `port-forward` | reach a Pod or Deployment from your laptop on a local port |
| `diff -f` | what `apply` would change, before you apply it |

Prefix the object name with the kind (`deployment/web`) to point at any type; for `logs`, `exec` and `port-forward`, a Deployment name picks one of its Pods.

`kubectl explain` prints the documented fields of a kind, taken from the cluster's own API description, so it matches the cluster's version.

## Versions, plugins and a safe habit

- **Version skew:** kubectl is supported within one minor version of the cluster's control plane, in either direction. A kubectl 1.32 works against 1.31, 1.32 and 1.33. Keep it close.
- **Plugins:** any executable on your `PATH` named `kubectl-<name>` becomes `kubectl <name>`. The community collects many of them, and the **Krew** plugin manager installs them.
- **Reading is safe, writing is not:** `get`, `describe`, `logs` change nothing. `apply`, `delete` and `edit` change what runs, so use `kubectl diff` first when in doubt.
- **Declarative for anything that lasts:** use `kubectl apply -f` with files in version control. `create` and `run` are for experiments.

> **Key idea:** `kubectl` is a client of the API like any other: your kubeconfig picks the cluster and identity (check the current context before every change), a verb and a resource type say what to do, and manifests applied with `kubectl apply` are the way to manage anything that has to last.
