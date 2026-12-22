---
title: "Private registries"
order: 3
level: containers
summary: "Giving the kubelet credentials to pull private images: imagePullSecrets, node-wide credentials, the kubelet credential provider, config.json matching rules and image pull credential verification."
topics: ["imagePullSecrets", "dockerconfigjson", "credential provider", "ServiceAccount"]
takeaways:
  - "A private image needs credentials on the node that pulls it; routes differ in who gets access."
  - "`imagePullSecrets` is the recommended route: a `kubernetes.io/dockerconfigjson` Secret in the same namespace as the Pod."
  - "Attach the Secret to a ServiceAccount so every Pod running under it gets the pull secret automatically."
  - "A kubelet credential provider fetches short-lived tokens at pull time, so no long-lived password lives in the cluster."
  - "A cached private image could bypass credentials; `KubeletEnsureSecretPulledImages` makes the kubelet verify them anyway."
---

## Four ways to authenticate

Public images need nothing. An image in a private registry needs credentials, and the node that pulls it must have them. Kubernetes offers several routes. They differ in **who gets access**.

| Route | Who can pull | Who sets it up |
|---|---|---|
| `imagePullSecrets` on the Pod | only Pods that list the Secret | the app team, per namespace |
| Credentials in the node's configuration | every Pod on that node, for any image the credentials cover | the cluster administrator |
| Kubelet **credential provider** plugin | every Pod on nodes where it is configured; tokens are fetched on demand | the cluster administrator |
| Pre-pulled images | every Pod on that node | root access to every node |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 170" role="img" aria-label="Three places credentials can come from: the imagePullSecrets of a Pod, a config file on the node, and a kubelet credential provider plugin. All three feed the kubelet and the container runtime on the node, which pull the image from the private registry.">
    <defs><marker id="reg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="270" height="44" rx="8" /><text x="136" y="32">Pod imagePullSecrets</text></g>
    <g class="node node--muted"><rect x="1" y="62" width="270" height="44" rx="8" /><text x="136" y="84">node config.json</text></g>
    <g class="node node--muted"><rect x="1" y="114" width="270" height="44" rx="8" /><text x="136" y="136">credential provider plugin</text></g>
    <g class="node node--call"><rect x="361" y="62" width="190" height="44" rx="8" /><text x="456" y="84">kubelet + runtime</text></g>
    <g class="node node--ok"><rect x="621" y="62" width="118" height="44" rx="8" /><text x="680" y="84">registry</text></g>
    <path class="edge" d="M271 32H316V72H361" marker-end="url(#reg-head)" />
    <path class="edge" d="M271 84H361" marker-end="url(#reg-head)" />
    <path class="edge" d="M271 136H316V96H361" marker-end="url(#reg-head)" />
    <path class="edge" d="M551 84H621" marker-end="url(#reg-head)" />
    <text class="edge-label" x="586" y="76">pull</text>
  </svg>
  <figcaption>Credentials reach the kubelet from the Pod, from the node or from a plugin; the kubelet hands them to the runtime for the pull</figcaption>
</figure>

## imagePullSecrets: the recommended route

Create a Secret of type `kubernetes.io/dockerconfigjson` that holds registry credentials. The command builds it from your user name and password:

```
kubectl create secret docker-registry regcred \
  --docker-server=registry.example:5000 \
  --docker-username=pull-bot \
  --docker-password=PASSWORD \
  --docker-email=bot@example.com
```

Replace `PASSWORD` with the token. If you already have a Docker `config.json` with the credentials, pass it with `--from-file=path/to/.docker/config.json` instead (the key is always named `.dockerconfigjson`), which is the better choice when you use several registries (one command-line Secret covers a single registry). The Secret object itself is explained in the Configuration section; [Secret objects]({{ site.baseurl }}{% link _ctr/13-01-secret-objects.md %}) in the security course covers its risks.

Then name the Secret in the Pod:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-api
  namespace: shop
spec:
  containers:
    - name: api
      image: registry.example:5000/shop/api:1.4.2
  imagePullSecrets:
    - name: regcred
```

Rules to remember:

- The Secret must be in the **same namespace** as the Pod. A second namespace needs its own copy.
- Each list entry names one Secret. For several registries, create one Secret per registry and list them all.
- It is per Pod, so a Deployment needs it in its Pod template.

To avoid repeating it, attach the Secret to a **ServiceAccount**. Every Pod that runs under that account gets the pull secret added automatically:

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: shop
  namespace: shop
imagePullSecrets:
  - name: regcred
```

## Credentials on the node

If you administer the nodes, you can place a Docker-style `config.json` on each node. Then every Pod on that node can pull whatever the file covers, with no `imagePullSecrets` at all. It is simple but hard to keep right where nodes come and go, and it gives all workloads the same access. Node credentials and Pod secrets can be used together: they are merged.

### How entries are matched

Kubernetes reads the `auths` keys more flexibly than Docker does. A key can be a host, a host with a path prefix, or a pattern with `*`.

```
{
  "auths": {
    "registry.example/images":     { "auth": "..." },
    "*.registry.example/images":   { "auth": "..." }
  }
}
```

| Rule | Example |
|---|---|
| A key matches by prefix of the image path | `registry.example/images` matches `registry.example/images/api` |
| Each `*.` matches exactly one subdomain label | `*.example.com` matches `a.example.com`, not `example.com`, not `a.b.example.com` |
| `*.*.example.com` needs two labels | matches `a.b.example.com` only |
| A `*` can be inside a label | `*-prod.example.com` matches `eu-prod.example.com` |

When several entries match, the kubelet tries the credentials one after another until one works.

## The credential provider

A **kubelet credential provider** is a plugin program that the kubelet runs to get a registry credential at pull time, usually a short-lived token from a cloud service. No long-lived password lives in the cluster. It is configured in the kubelet's configuration, per registry name pattern, by the administrator, and it is the most flexible route. It also works for **static Pods**, which cannot reference Secrets (they cannot refer to other API objects at all). The old built-in cloud providers (Azure, AWS and Google registries) were removed in v1.26: use the plugin or `imagePullSecrets` instead.

## Cached images and credentials

With a cached private image and `IfNotPresent`, a Pod without credentials could start from an image that another Pod pulled earlier. The feature gate `KubeletEnsureSecretPulledImages` (beta since v1.35, on by default) closes this. When it is on, the kubelet checks credentials for every image that needs them, even if the image is cached. The kubelet setting `imagePullCredentialsVerificationPolicy` picks how strict:

| Policy | Behaviour |
|---|---|
| `NeverVerify` | as if the gate were off: a cached image needs no proof |
| `NeverVerifyPreloadedImages` | images put on the node from outside the kubelet are trusted; everything else is verified (the default) |
| `NeverVerifyAllowListedImages` | outside images are trusted only if listed in `preloadedImagesVerificationAllowlist` |
| `AlwaysVerify` | every image is verified |

Credentials that already succeeded for an image are checked locally, so the registry is not contacted again. New or rotated credentials make the node pull the image again. Turn the gate on after you remove images from nodes that should not count as preloaded, because the first start with no pull records treats every cached image as preloaded.

## Choosing

| Situation | Pick |
|---|---|
| Only public images | nothing to configure |
| Private images, all cluster users may see them | a registry with open read access inside your network, or node credentials |
| A few images need stricter access | `imagePullSecrets`, plus credential verification on |
| Each tenant has its own registry | one Secret per tenant namespace and `AlwaysPullImages` (security course) |
| Cloud registry with short-lived tokens | the credential provider |

Hardening the registry itself, signing and scanning are covered in the security course ([Registries]({{ site.baseurl }}{% link _ctr/03-04-registries.md %})).

> **Key idea:** A private image needs credentials on the node that pulls it. Prefer `imagePullSecrets` (per namespace, or through a ServiceAccount) or a credential provider, and remember that a cached image can bypass both unless credential verification is on.
