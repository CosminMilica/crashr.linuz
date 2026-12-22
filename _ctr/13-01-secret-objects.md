---
title: "Secret objects"
order: 1
level: secrets
summary: "What a Kubernetes Secret really is, who can read it, where a secret lives from store to process, and how to keep the set small."
topics: ["Secret", "base64", "immutable", "least privilege"]
takeaways:
  - "Secret values are base64, not encrypted, and sit in etcd in the clear unless you turn on encryption."
  - "Anyone who can create a Pod in a namespace can mount and print its Secrets, so `create pods` equals read secrets."
  - "A manifest with `data:` or `stringData:` is a plaintext secret; do not commit it to Git."
  - "Mount few Secrets per workload, split trust boundaries by namespace, and grant `get` on named Secrets instead of `list`."
  - "`immutable: true` stops silent swaps and lowers API load, but rotation then means a new name and a rollout."
---

## A Secret is an API object, not a safe

A Kubernetes **Secret** is a small API object (up to 1 MiB) that holds named values. Pods refer to it by name, so the value does not have to be written into the Pod spec or the image. That is the whole feature. Out of the box:

- the values are **base64**, which is an encoding, not encryption: anyone can reverse it, no key needed;
- they are stored in etcd next to everything else, in the clear (the next module fixes that);
- anyone with the right API permission gets them back in full.

```
apiVersion: v1
kind: Secret
metadata:
  name: db-creds
  namespace: shop
type: Opaque
stringData:               # plain text here; the API server stores it as base64 in .data
  username: shop_app
  password: s3cr3t-value
```

```
echo -n 'czNjcjN0LXZhbHVl' | base64 -d     # prints s3cr3t-value, no key involved
```

| `type` | Use |
|---|---|
| `Opaque` | anything (the default) |
| `kubernetes.io/tls` | `tls.crt` and `tls.key`, checked for presence |
| `kubernetes.io/dockerconfigjson` | registry credentials for `imagePullSecrets` |
| `kubernetes.io/basic-auth`, `kubernetes.io/ssh-auth` | typed convenience; keys are validated |
| `kubernetes.io/service-account-token` | legacy: a long-lived token. Current clusters do not create these for you; Pods get short-lived projected tokens instead (see the Authentication section) |

> **Note:** a manifest with `data:` or `stringData:` is a plaintext secret in a file. If it goes into Git, the repository, every clone and every CI log now hold it. The GitOps tools in the External stores module exist for this problem.

## Who can read a Secret

| Who | How |
|---|---|
| Anyone with `get`, `list` or `watch` on `secrets` | `kubectl get secret NAME -o yaml`. A `list` returns every value in the namespace. |
| Anyone who can **create a Pod** in the namespace | the Pod mounts any Secret there as a volume or env var, and prints it. No `secrets` permission needed. |
| Anyone who can `exec` into a running Pod that uses it | the value is in the environment or in the file |
| The API server and etcd admins | full access to the stored data, and to every backup |
| Root on a node | the kubelet keeps the values of every Pod on that node in memory-backed files |

The second row surprises people: **create pods is as strong as read secrets** in that namespace. The Authorization section has the RBAC side; here the lesson is to treat "can run Pods in namespace X" as "can read every Secret in X".

`kubectl describe secret` shows only key names and sizes, and the API audit log should record Secret requests at `Metadata` level, not with the body, so the audit log does not become a second copy of every value.

## Life of a secret

A value passes through many places between its source and your process. Each is a place it can leak.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="A secret travels from its source to the API server and etcd, then to the kubelet, then to a Pod mount, then to the process. Below each stage is its exposure: repository history and CI logs at the source; disk and backups at etcd; root on the node at the kubelet; environment variables or files readable by exec in the Pod mount; crash dumps and logs at the process.">
    <defs><marker id="so-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H159" marker-end="url(#so-head)" />
    <path class="edge" d="M289 40H317" marker-end="url(#so-head)" />
    <path class="edge" d="M447 40H475" marker-end="url(#so-head)" />
    <path class="edge" d="M605 40H633" marker-end="url(#so-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">source</text></g>
    <g class="node node--proc"><rect x="159" y="20" width="130" height="40" rx="8" /><text x="224" y="40">API + etcd</text></g>
    <g class="node node--proc"><rect x="317" y="20" width="130" height="40" rx="8" /><text x="382" y="40">kubelet</text></g>
    <g class="node node--proc"><rect x="475" y="20" width="130" height="40" rx="8" /><text x="540" y="40">Pod mount</text></g>
    <g class="node node--proc"><rect x="633" y="20" width="126" height="40" rx="8" /><text x="696" y="40">process</text></g>
    <path class="edge" d="M66 60V104" marker-end="url(#so-head)" />
    <path class="edge" d="M224 60V104" marker-end="url(#so-head)" />
    <path class="edge" d="M382 60V104" marker-end="url(#so-head)" />
    <path class="edge" d="M540 60V104" marker-end="url(#so-head)" />
    <path class="edge" d="M696 60V104" marker-end="url(#so-head)" />
    <g class="node node--call"><rect x="1" y="106" width="130" height="64" rx="8" /><text x="66" y="127">repo history</text><text x="66" y="149">CI logs</text></g>
    <g class="node node--call"><rect x="159" y="106" width="130" height="64" rx="8" /><text x="224" y="127">disk, backups</text><text x="224" y="149">RBAC reads</text></g>
    <g class="node node--call"><rect x="317" y="106" width="130" height="64" rx="8" /><text x="382" y="127">node root</text><text x="382" y="149">kubelet files</text></g>
    <g class="node node--call"><rect x="475" y="106" width="130" height="64" rx="8" /><text x="540" y="127">env: /proc</text><text x="540" y="149">files: exec</text></g>
    <g class="node node--call"><rect x="633" y="106" width="126" height="64" rx="8" /><text x="696" y="127">crash dumps</text><text x="696" y="149">app logs</text></g>
  </svg>
  <figcaption>Where a secret lives on its way to the process, and what each stop exposes</figcaption>
</figure>

The rest of this section works along that line: encrypt the storage, shrink the exposure at the mount, take the source out of Git, and make every stop replaceable by rotating the value. Secrets baked into image layers are a separate, earlier problem: see [Image risks]({{ site.baseurl }}{% link _ctr/03-01-image-risks.md %}) and [Small images]({{ site.baseurl }}{% link _ctr/03-03-small-images.md %}). Docker and Compose runtime secrets are in [Flaws & secrets]({{ site.baseurl }}{% link _ctr/04-04-app-flaws-and-secrets.md %}).

NIST SP 800-190 says the same in two lines. The risk (3.1.4) is a clear-text secret in an image, readable by anyone who can pull it. The countermeasure (4.1.4) is to keep secrets out of images, hand them over at run time only to the containers that need them, and keep them encrypted at rest and in transit.

## Least privilege for secrets

- **Few Secrets per workload.** A Pod mounts only the Secrets it uses. Do not share one "app-secrets" object between ten services: any one of them leaks all of it.
- **One namespace per trust boundary.** Because namespace permissions grant Secret access in bulk, separate teams and environments by namespace, or better by cluster. Production values should not be in a cluster that developers can deploy to freely.
- **Different values per environment.** Test credentials may be wide-spread; production ones must not be the same strings.
- **Narrow RBAC.** Give `get` on named Secrets (`resourceNames`) instead of `list` on all of them, and treat `create pods` accordingly. See the Authorization section.
- **Turn off what you do not use.** `automountServiceAccountToken: false` on Pods that never call the API.

## Immutable Secrets

Set `immutable: true` and the data can no longer change (you delete and recreate the object to change it). It is stable since Kubernetes 1.21.

```
apiVersion: v1
kind: Secret
metadata:
  name: db-creds-v3
immutable: true
stringData:
  password: s3cr3t-value
```

Two benefits: nobody (and no bug or attacker with `update`) can silently swap a value under running Pods, and the kubelet stops watching the object, which lowers API server load on big clusters. The price is that rotation means a new name and a rollout of the Pods that use it: that is the pattern in the Rotation module.

> **Key idea:** a Secret is a named, access-controlled blob, not an encrypted one; "can create Pods in the namespace" is "can read its Secrets", and the value is exposed at every stop between source and process.
