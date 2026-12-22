---
title: "Local cluster"
order: 3
level: lab-setup
summary: "Start a throwaway Kubernetes cluster on your laptop and make sure kubectl only talks to it."
topics: ["kind", "minikube", "kube context"]
takeaways:
  - "kind runs nodes as containers; minikube runs one VM or container chosen by `--driver`."
  - "Use a container driver and a current Kubernetes, not the book's old pin and VirtualBox."
  - "Give the lab about 8 GB of memory if you will install several controllers."
  - "Run `kubectl config current-context` before any apply or delete."
  - "A dedicated `KUBECONFIG` file keeps real cluster contexts out of reach; export it in every terminal."
---

## Pick a tool

The course needs one small cluster that you can break and rebuild. The book uses minikube. kind is a good alternative, and anything that gives you standard Kubernetes works.

| Tool | How it runs the cluster | Notes |
|---|---|---|
| kind | nodes are containers in Docker or Podman | fast to create and delete, config in a YAML file |
| minikube | one VM or container, `--driver` picks which | has add-ons such as an ingress controller |

The book pins an old Kubernetes and the VirtualBox driver. Do not copy that: use a container driver and a current Kubernetes minor. Check the tool's install page for the current version and flags.

```
$ kind create cluster --name gitops
```

```
$ minikube start --profile gitops --driver=docker --memory=8g
```

Give the cluster about 8 GB of memory if you plan to install several controllers at once.

## Guard your kube context

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 124" role="img" aria-label="kubectl reads the current context from the kubeconfig. If the context is the local lab cluster, commands go to your laptop cluster, shown in green. If it is any other context, commands go to a real cluster, shown in amber.">
    <defs><marker id="g0203-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 60H209" marker-end="url(#g0203-arrow)" />
    <path class="edge" d="M391 60H445V20H498" marker-end="url(#g0203-arrow)" />
    <path class="edge" d="M391 60H445V100H498" marker-end="url(#g0203-arrow)" />
    <text class="edge-label" x="455" y="8">lab</text>
    <text class="edge-label" x="455" y="118">other</text>
    <g class="node node--proc"><rect x="1" y="40" width="140" height="40" rx="8" /><text x="71" y="60">kubectl</text></g>
    <g class="node node--proc"><rect x="211" y="40" width="180" height="40" rx="8" /><text x="301" y="60">current-context</text></g>
    <g class="node node--ok"><rect x="500" y="0" width="220" height="40" rx="8" /><text x="610" y="20">your laptop cluster</text></g>
    <g class="node node--call"><rect x="500" y="80" width="220" height="40" rx="8" /><text x="610" y="100">a real cluster</text></g>
  </svg>
  <figcaption>Every kubectl command goes wherever the current context points</figcaption>
</figure>

Your kubeconfig may hold contexts for real clusters. kind and minikube add their own context and switch to it, but a later `kubectl config use-context` or a new terminal can point you elsewhere. Make it a habit:

```
$ kubectl config current-context
$ kubectl config get-contexts
$ kubectl config use-context kind-gitops
```

| Tool | Context it creates |
|---|---|
| kind, cluster `gitops` | `kind-gitops` |
| minikube, profile `gitops` | `gitops` |

Safer still, give the lab its own kubeconfig file, so the real contexts are not even in it:

```
$ export KUBECONFIG="$HOME/.kube/gitops-lab.yaml"
$ kind create cluster --name gitops
```

Run that `export` in every terminal you use for the course. See [Kubeconfig hygiene]({{ site.baseurl }}{% link _ctr/09-06-kubeconfig-hygiene.md %}) for why contexts cause real accidents.

> **Note:** run `kubectl config current-context` before any command that deletes or applies things. Delete the lab with `kind delete cluster --name gitops` or `minikube delete -p gitops`, and name the cluster every time.

> **Key idea:** a throwaway cluster is only safe if kubectl cannot reach anything else, so check the current context or use a dedicated kubeconfig.
