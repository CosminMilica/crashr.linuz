---
title: "Registries"
order: 4
level: images
summary: "A registry is the source of everything you run: protect the connection, separate push from pull rights, clean out stale images and cache public images in your own registry."
topics: ["registry", "TLS", "pull-through cache", "retention"]
takeaways:
  - "Whoever can write to the registry can run code on every node that pulls from it, so lock it down."
  - "HTTPS only: use your own CA instead of `insecure-registries`, which lets a man-in-the-middle feed you images."
  - "CI pushes, nodes only pull with read-only accounts, and short-lived OIDC tokens beat stored passwords."
  - "Tags can be re-pushed, so use tag immutability and deploy by digest; always write the full image reference."
  - "Run a private registry or pull-through cache, with retention and garbage collection so old vulnerable builds disappear."
---

## The registry is a trusted source

A **registry** stores images and serves them to Docker, containerd, CRI-O and `kubectl`-driven clusters. Everything in it is trusted by default: nodes pull and run what they are told to. So whoever can write to the registry can run code on every node that pulls from it. That makes a registry a high-value target, and the controls below matter more than most.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 228" role="img" aria-label="A CI system pushes images to the private registry over TLS with a write token limited to its own repositories. Cluster nodes pull from the registry over TLS with a read-only credential. The registry also fills a pull-through cache from a public registry such as Docker Hub, so nodes never contact the public registry directly.">
    <defs><marker id="reg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 62H298" marker-end="url(#reg-head)" />
    <path class="edge" d="M628 62H462" marker-end="url(#reg-head)" />
    <path class="edge" d="M380 150V86" marker-end="url(#reg-head)" />
    <text class="edge-label" x="215" y="48">TLS + write token</text>
    <text class="edge-label" x="545" y="48">TLS + read only</text>
    <text class="edge-label" x="440" y="124">cached copy</text>
    <g class="node node--proc"><rect x="1" y="40" width="130" height="44" rx="8" /><text x="66" y="62">CI push</text></g>
    <g class="node node--call"><rect x="300" y="40" width="160" height="44" rx="8" /><text x="380" y="62">registry</text></g>
    <g class="node node--ok"><rect x="630" y="40" width="129" height="44" rx="8" /><text x="694" y="62">nodes</text></g>
    <g class="node node--muted"><rect x="300" y="152" width="160" height="44" rx="8" /><text x="380" y="174">public hub</text></g>
  </svg>
  <figcaption>Few writers, many read-only readers, and one controlled door to the public internet</figcaption>
</figure>

## Risks and countermeasures

NIST SP 800-190 names three registry risks. Two more have appeared since.

| Risk | What goes wrong | Countermeasure |
|---|---|---|
| **Insecure connection** | plain HTTP lets an attacker read images (and secrets inside), steal credentials or swap in a fake image | HTTPS everywhere; no insecure-registry exceptions |
| **Weak authentication and authorization** | anyone can read proprietary images, or push over a trusted one | login for all writes and for private reads; per-repository rights; read-only pull accounts |
| **Stale images** | old vulnerable versions stay stored and get deployed by mistake | retention rules, pruning, deploy by version or digest |
| **Mutable tags** | `myapp:1.4` is quietly re-pushed with different content | **tag immutability** in the registry; deploy by digest |
| **Stolen CI credentials** | a long-lived push token in a leaked pipeline replaces production images | short-lived tokens from OIDC, scoped to one repository |

## Encrypt the connection

Docker treats a registry as HTTPS-only, except for `localhost`. The tempting shortcut is to list your internal registry as insecure:

```
{ "insecure-registries": ["registry.internal:5000"] }      # /etc/docker/daemon.json: do not
```

That turns off certificate checks and allows a man-in-the-middle to feed images to your build servers. Instead, give the registry a certificate from your internal CA and make the clients trust the CA: for Docker put the CA file at `/etc/docker/certs.d/registry.internal:5000/ca.crt`; for containerd and Kubernetes nodes install it into the host trust store or the registry's `hosts.toml` (see below).

## Who may push, who may pull

- **Separate roles.** Developers and CI push to repositories they own. Production nodes only pull. A node that holds a push credential turns a node compromise into a registry compromise, so give nodes **read-only** accounts (Rice and Hausenblas make the same point).
- **Federate and expire.** Use your identity provider or the cloud's IAM, and prefer short-lived credentials. A CI job on GitHub Actions can exchange its OIDC token for a temporary registry role instead of holding a stored password.
- **No passwords in config files.** `docker login` writes a base64 string (which is not encryption) into `~/.docker/config.json` unless you set a **credential helper** (`"credsStore"`).
- **Audit.** Log every push and delete, and reads of sensitive repositories.
- **Gate the promotion.** Let CI push to a "staging" repository, and promote to the production one only after scan and tests pass, the context-aware control NIST describes.

In Kubernetes the node must pull with credentials. Two ways:

```
$ kubectl create secret docker-registry regcred \
      --docker-server=registry.example.com \
      --docker-username=pull-bot --docker-password="$PULL_TOKEN"
```

```
spec:
  imagePullSecrets:
  - name: regcred
  containers:
  - name: app
    image: registry.example.com/team/app:1.4.2
```

For cloud registries, prefer the node's **kubelet credential provider** plugin or workload identity, which fetches short-lived tokens, so no long-lived secret is stored in the cluster at all.

> **Note:** with `imagePullPolicy: IfNotPresent`, a pod can start from an image that an earlier pod pulled with credentials, even if this pod's namespace has none. The `AlwaysPullImages` admission plugin forces a credential check on every start. It costs one manifest request to the registry, not a re-download of the layers.

## Name images in full

A short name such as `nginx` silently means `docker.io/library/nginx`. In a team, that means a typo or a missing registry prefix pulls from the public internet. Always write the **full reference**: `registry.example.com/team/app:1.4.2`. Podman and CRI-O can be told which registries short names may use (`unqualified-search-registries`), and an admission policy can reject images from other registries (see the Provenance module).

## Retention and stale images

A registry that only grows keeps every vulnerable build you ever made. Automate cleanup:

- **Delete untagged and expired images** on a schedule; keep the last N tags per repository.
- **Garbage-collect** after deletes: the open-source registry needs `registry garbage-collect`, Harbor has a GC job; managed registries do it for you.
- **Keep what runs.** Check which digests are deployed before deleting, so a rollback target does not disappear.

Amazon ECR, for example, takes a lifecycle policy:

```
{ "rules": [ {
    "rulePriority": 1,
    "description": "expire untagged after 14 days",
    "selection": { "tagStatus": "untagged", "countType": "sinceImagePushed",
                   "countUnit": "days", "countNumber": 14 },
    "action": { "type": "expire" } } ] }
```

Pair this with registry-side scanning, so the stored images are rescanned and the old ones are visible as "vulnerable" before somebody deploys them.

## Private registries and pull-through caches

Public registries are convenient and out of your control: images change or vanish, anonymous pulls are rate limited, an outage stops your deploys, and you cannot scan or block what you never see. Most teams therefore run (or rent) a **private registry** and make the cluster use only that. Common choices:

| Registry | Notes |
|---|---|
| **Harbor** | open source (CNCF), RBAC, scanning with Trivy, replication, retention, signature support, proxy cache |
| **distribution** (`registry` image) | the minimal reference registry; basic auth or token service, no UI |
| GitLab, Quay, Artifactory, Nexus | registry as part of a larger platform |
| ECR, Artifact Registry, ACR | managed, with the cloud's IAM, scanning and lifecycle rules |

A **pull-through cache** (proxy cache) is a registry repository that fetches from a public registry on first request and serves its copy afterwards. You get speed, no rate-limit surprises, a copy that survives upstream deletions, and one place to scan and log. A minimal `distribution` proxy:

```
# config.yml of the registry
proxy:
  remoteurl: https://registry-1.docker.io
```

On containerd nodes, send Docker Hub pulls to your mirror (the `config_path` option must point to `/etc/containerd/certs.d`):

```
# /etc/containerd/certs.d/docker.io/hosts.toml
server = "https://registry-1.docker.io"

[host."https://mirror.example.com"]
  capabilities = ["pull", "resolve"]
```

> **Note:** a cache holds a copy of an upstream image, not a vetted one. Scan what enters it, and treat it like any other registry: TLS, read-only for nodes, write access only for the cache service itself.

> **Key idea:** the registry is the one door through which code reaches your nodes, so lock it: TLS only, a few narrow writers, read-only pullers, immutable tags, automatic cleanup, and a private mirror between you and the public internet.
