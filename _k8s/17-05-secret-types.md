---
title: "Secret types"
order: 5
level: configuration
summary: "The type field of a Secret: Opaque, basic-auth, ssh-auth, tls, docker config, legacy ServiceAccount tokens and bootstrap tokens. What each one checks, and image pull Secrets in practice."
topics: ["Secret type", "kubernetes.io/tls", "imagePullSecrets", "dockerconfigjson"]
takeaways:
  - "The `type` labels a Secret and, for built-in types, checks required keys; an empty type means `Opaque`."
  - "`kubernetes.io/tls` needs `tls.crt` and `tls.key`; `kubectl create secret tls` builds it from existing files."
  - "Registry credentials live in a `dockerconfigjson` Secret, named in `imagePullSecrets` or attached to a ServiceAccount."
  - "Avoid long-lived `service-account-token` Secrets; use short-lived tokens from `kubectl create token` or projected volumes."
---

## What the type is for

Every Secret has a `type` string. It tells people and programs what the keys mean, and for the built-in types the API server checks that the required keys are present. An empty type means `Opaque`.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 330" role="img" aria-label="Six things you might store, each paired with the Secret type to use. Free-form values use Opaque. A user name and password use kubernetes.io/basic-auth. An SSH private key uses kubernetes.io/ssh-auth. A certificate and key use kubernetes.io/tls. Registry credentials use kubernetes.io/dockerconfigjson. A long-lived ServiceAccount token uses kubernetes.io/service-account-token, which is the legacy way.">
    <defs><marker id="cfg5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="14">you store</text>
    <text class="edge-label" x="530" y="14">use this type</text>
    <g class="node node--proc"><rect x="10" y="26" width="240" height="36" rx="6" /><text x="130" y="44">free-form values</text></g>
    <g class="node node--ok"><rect x="360" y="26" width="330" height="36" rx="6" /><text x="525" y="44">Opaque</text></g>
    <path class="edge" d="M250 44H358" marker-end="url(#cfg5-head)" />
    <g class="node node--proc"><rect x="10" y="76" width="240" height="36" rx="6" /><text x="130" y="94">user name + password</text></g>
    <g class="node node--ok"><rect x="360" y="76" width="330" height="36" rx="6" /><text x="525" y="94">kubernetes.io/basic-auth</text></g>
    <path class="edge" d="M250 94H358" marker-end="url(#cfg5-head)" />
    <g class="node node--proc"><rect x="10" y="126" width="240" height="36" rx="6" /><text x="130" y="144">SSH private key</text></g>
    <g class="node node--ok"><rect x="360" y="126" width="330" height="36" rx="6" /><text x="525" y="144">kubernetes.io/ssh-auth</text></g>
    <path class="edge" d="M250 144H358" marker-end="url(#cfg5-head)" />
    <g class="node node--proc"><rect x="10" y="176" width="240" height="36" rx="6" /><text x="130" y="194">certificate + key</text></g>
    <g class="node node--ok"><rect x="360" y="176" width="330" height="36" rx="6" /><text x="525" y="194">kubernetes.io/tls</text></g>
    <path class="edge" d="M250 194H358" marker-end="url(#cfg5-head)" />
    <g class="node node--proc"><rect x="10" y="226" width="240" height="36" rx="6" /><text x="130" y="244">registry login</text></g>
    <g class="node node--ok"><rect x="360" y="226" width="330" height="36" rx="6" /><text x="525" y="244">kubernetes.io/dockerconfigjson</text></g>
    <path class="edge" d="M250 244H358" marker-end="url(#cfg5-head)" />
    <g class="node node--proc"><rect x="10" y="276" width="240" height="36" rx="6" /><text x="130" y="294">ServiceAccount token</text></g>
    <g class="node node--call"><rect x="360" y="276" width="330" height="36" rx="6" /><text x="525" y="294">service-account-token (legacy)</text></g>
    <path class="edge" d="M250 294H358" marker-end="url(#cfg5-head)" />
  </svg>
  <figcaption>Pick the narrowest built-in type that fits; the amber one is a last resort</figcaption>
</figure>

| Type | Required keys | Checked by the API server |
|---|---|---|
| `Opaque` | none | nothing |
| `kubernetes.io/basic-auth` | `username` or `password` (at least one) | key names |
| `kubernetes.io/ssh-auth` | `ssh-privatekey` | key name |
| `kubernetes.io/tls` | `tls.crt`, `tls.key` | key names only, not the PEM |
| `kubernetes.io/dockerconfigjson` | `.dockerconfigjson` | key present, value is valid JSON |
| `kubernetes.io/dockercfg` | `.dockercfg` | the older format of the one above |
| `kubernetes.io/service-account-token` | annotation `kubernetes.io/service-account.name` | a controller fills in the token |
| `bootstrap.kubernetes.io/token` | `token-id`, `token-secret` | used by node bootstrap |

The specific types are a convenience, not extra security. You could store the same data as `Opaque`. A public type gives readers and tools a shared convention, for example an Ingress controller knows which keys of a `tls` Secret to read.

You can also invent a type. Any non-empty string works. For a type meant to be shared, put a domain before the name, like `shop.example.com/api-credentials`. Built-in names are checked; a custom type is not.

## Basic auth and TLS

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: shop-registry-login
type: kubernetes.io/basic-auth
stringData:
  username: shop-bot
  password: change-me-before-use
```

For TLS the usual route is the command, because the certificate and key already exist as files:

```
kubectl create secret tls shop-tls --cert=tls.crt --key=tls.key
```

The certificate must be PEM and must match the key. The most common consumer is an Ingress, which names the Secret in its `tls` section. The Ingress section shows it.

## Image pull Secrets

A private registry needs credentials, and the kubelet is the one that pulls. A `kubernetes.io/dockerconfigjson` Secret carries them:

```
kubectl create secret docker-registry regcred \
  --docker-server=registry.example.com \
  --docker-username=shop-bot \
  --docker-password=change-me-before-use \
  --docker-email=bot@example.com
```

Pods name it in `imagePullSecrets`, which is a list of Secrets from the same namespace:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-private
spec:
  imagePullSecrets:
    - name: regcred
  containers:
    - name: web
      image: registry.example.com/shop/web:1.4.2
```

To avoid writing it in every Pod, attach it to the ServiceAccount. Pods created with that account get the list copied in.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: shop
imagePullSecrets:
  - name: regcred
```

> **Note:** The `auth` value inside a docker config is base64 of `user:password`. Anyone who can read the Secret can log in to the registry. Where you can, use short-lived credentials from a credential provider on the node instead. The Containers section covers private registries and pull policy.

## Dotfiles

A key that starts with a dot becomes a hidden file when mounted. A Secret with the key `.token` gives you `/etc/shop-db/.token`, which `ls` hides unless you add `-a`. It is a convention, not protection.

## ServiceAccount token Secrets

The `kubernetes.io/service-account-token` type is the legacy way to give a workload a token that never expires. Since v1.22 the recommended path is a short-lived token requested through the TokenRequest API, for example with `kubectl create token`, or one projected into the Pod and refreshed by the kubelet. Create a long-lived token Secret only when nothing else works and you accept a non-expiring credential sitting in a readable object. The Container & Kubernetes Security course covers [ServiceAccount tokens]({{ site.baseurl }}{% link _ctr/09-04-service-account-tokens.md %}).

## Bootstrap tokens

`bootstrap.kubernetes.io/token` Secrets live in `kube-system` and are named `bootstrap-token-` plus a six-character token id. They let new nodes join a cluster and are managed by cluster tooling, not by application teams. You will meet them only when you look inside `kube-system`.

> **Key idea:** `type` labels a Secret and, for built-in types, validates its keys. Prefer the specific types (`tls`, `dockerconfigjson`, `basic-auth`) so tools find the keys they expect, and avoid long-lived ServiceAccount token Secrets.
