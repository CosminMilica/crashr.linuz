---
title: "Namespaces"
order: 6
level: objects
summary: "Namespaces scope names inside one cluster: the four initial namespaces, namespaced and cluster-wide kinds, choosing one in kubectl, DNS, and what deleting one does."
topics: ["namespace", "kubectl -n", "cluster-scoped", "DNS"]
takeaways:
  - "A namespace scopes names, quotas and permissions inside one cluster; namespaces cannot be nested."
  - "Pods, Deployments, Services and Secrets are namespaced; Nodes and PersistentVolumes are cluster-wide."
  - "Choose with `-n`, `-A` for all, or a saved context; check `kubectl config view --minify` before a `delete`."
  - "Inside a namespace `api` resolves; across namespaces use `api.shop-prod`, so one manifest works in dev and prod."
  - "`kubectl delete namespace` deletes everything inside it with no recycle bin; a stuck `Terminating` is usually a finalizer."
---

## A scope for names

A **namespace** is a named partition of one cluster. Names only have to be unique inside one namespace, so two teams can each have a Deployment called `api` without a clash. Most objects live in exactly one namespace, and namespaces cannot be nested.

Namespaces are also the unit you hang other things on: a quota for the CPU and memory a team may use (the Requests, limits & quotas section), and access rules for who may do what in it. See [RBAC objects]({{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %}) for the second.

A namespace is just an object, so you can describe one in a manifest:

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: shop-dev
  labels:
    env: dev
```

The control plane also sets a label on every namespace, `kubernetes.io/metadata.name`, equal to the namespace name. You cannot change it, which makes it a reliable key for selecting a namespace by name.

## When to use more than one

With a few users and a few apps you do not need to think about namespaces. Start using them when you need what they give: separate names, separate quotas, separate permissions. Typical splits are by team, by environment (`shop-dev`, `shop-prod`) or by app.

Do not create a namespace just for a new **version** of the same software. Use labels for that: they are cheaper and can cut across namespaces.

> **Note:** for production, avoid the `default` namespace. Anything created without `-n` goes there, and mistakes are easy to make. Create your own and use it.

## The initial namespaces

| Namespace | Holds |
|---|---|
| `default` | where objects land when you name no namespace; it exists so a new cluster works at once |
| `kube-system` | objects that Kubernetes itself creates |
| `kube-public` | data readable by every client, even unauthenticated ones; by convention only, and mostly used by the cluster |
| `kube-node-lease` | one Lease object per node; the kubelet renews it as a heartbeat so the control plane can spot a dead node |

Avoid names that begin with `kube-`; they are reserved. A namespace name has to be a valid DNS label (the next sections say why).

## Working in a namespace

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 244" role="img" aria-label="One cluster contains the namespaces shop-dev and shop-prod, each holding its own Deployment named api and a Service named api, so the same names appear twice without a conflict. Next to them sit cluster-wide objects that belong to no namespace: Nodes, PersistentVolumes and the Namespace objects themselves.">
    <g class="node node--muted"><rect x="1" y="1" width="738" height="238" rx="12" /></g>
    <text class="edge-label" x="370" y="24">cluster</text>
    <g class="node node--proc"><rect x="21" y="44" width="290" height="186" rx="10" /></g>
    <text class="edge-label" x="166" y="68">namespace shop-dev</text>
    <g class="node node--ok"><rect x="41" y="82" width="250" height="40" rx="8" /><text x="166" y="102">Deployment api</text></g>
    <g class="node node--ok"><rect x="41" y="132" width="250" height="40" rx="8" /><text x="166" y="152">Service api</text></g>
    <g class="node node--ok"><rect x="41" y="182" width="250" height="40" rx="8" /><text x="166" y="202">ConfigMap settings</text></g>
    <g class="node node--proc"><rect x="331" y="44" width="170" height="186" rx="10" /></g>
    <text class="edge-label" x="416" y="68">shop-prod</text>
    <g class="node node--ok"><rect x="341" y="82" width="150" height="40" rx="8" /><text x="416" y="102">Deployment api</text></g>
    <g class="node node--ok"><rect x="341" y="132" width="150" height="40" rx="8" /><text x="416" y="152">Service api</text></g>
    <g class="node node--call"><rect x="521" y="44" width="202" height="186" rx="10" /></g>
    <text class="edge-label" x="622" y="68">no namespace</text>
    <g class="node node--call"><rect x="531" y="82" width="182" height="40" rx="8" /><text x="622" y="102">Node</text></g>
    <g class="node node--call"><rect x="531" y="132" width="182" height="40" rx="8" /><text x="622" y="152">PersistentVolume</text></g>
    <g class="node node--call"><rect x="531" y="182" width="182" height="40" rx="8" /><text x="622" y="202">Namespace</text></g>
  </svg>
  <figcaption>The same names live side by side in two namespaces; Nodes, PersistentVolumes and the Namespace objects belong to none</figcaption>
</figure>

Not every kind is namespaced. Pods, Deployments, Services, ConfigMaps and Secrets are. Nodes, PersistentVolumes, StorageClasses and the Namespace objects themselves are cluster-wide. The cluster can tell you:

```
kubectl api-resources --namespaced=true
kubectl api-resources --namespaced=false
```

### Choosing the namespace

| Goal | How |
|---|---|
| one command | `kubectl get pods -n shop-dev` (`--namespace`) |
| all namespaces | `kubectl get pods -A` (`--all-namespaces`) |
| every later command | `kubectl config set-context --current --namespace=shop-dev` |
| see the saved choice | `kubectl config view --minify` |
| create or list | `kubectl create namespace shop-dev`, `kubectl get namespaces` |

A manifest can fix the namespace with `metadata.namespace`. If you also pass `-n` and the two disagree, `kubectl` refuses. Leave it out of reusable manifests so the same file works in any namespace.

The context setting changes `kubectl` for every shell that uses that kubeconfig. It is easy to forget which namespace you are in before a `delete`, so check with `kubectl config view --minify`.

## Namespaces and DNS

Creating a Service creates a DNS name, `<service>.<namespace>.svc.cluster.local`. Inside a namespace, `api` alone is enough. Across namespaces you must add the namespace: `api.shop-prod`, or the full name. So one set of manifests, with the short name `db` in the app's config, works unchanged in `shop-dev` and `shop-prod`. That is why a namespace name must be a valid DNS label.

> **Note:** do not give a namespace the name of a public top-level domain, such as `com` or `dev`. Services in it would get short DNS names that overlap real domains, and lookups without a trailing dot would go to the Service first. Limit who may create namespaces, and consider an admission rule that blocks those names.

## Deleting a namespace

`kubectl delete namespace shop-dev` deletes **everything inside it**: every Deployment, Service, ConfigMap, Secret and volume claim. There is no recycle bin. The namespace shows `Terminating` while its contents are removed. If it stays in that state, an object in it is usually held by a finalizer (see [Owners & finalizers]({{ site.baseurl }}{% link _k8s/02-08-owners-and-finalizers.md %})).

> **Key idea:** a namespace scopes names, quotas and permissions inside one cluster. Namespaced kinds live in exactly one; Nodes and PersistentVolumes live in none. Use `-n` or a saved context to choose, use short Service names inside and `service.namespace` across, and remember that deleting a namespace deletes its contents.
