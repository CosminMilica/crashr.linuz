---
title: "Secrets"
order: 4
level: configuration
summary: "What a Secret is and is not: base64 is encoding, not encryption. How to create one with data or stringData and how a Pod reads it as a variable or a file."
topics: ["Secret", "base64", "stringData", "secretKeyRef"]
takeaways:
  - "Base64 is not encryption, and etcd stores Secrets unencrypted by default unless you enable encryption at rest."
  - "Write with `stringData` (plain text, write-only); the API stores and returns only `data`, and `stringData` wins on a clash."
  - "Read with `secretKeyRef` or a `secret` volume (field `secretName`, `defaultMode: 0400`); prefer files over env vars."
  - "Mount a Secret only into the container that needs it; anyone who can create a Pod in the namespace can read its Secrets."
---

## A ConfigMap with better manners

A **Secret** holds a small piece of sensitive data: a password, a token or a key. It looks almost like a ConfigMap, and Pods consume it the same ways. The difference is how Kubernetes handles it:

- the kubelet sends a Secret only to nodes that run a Pod needing it;
- a Secret mounted as files lives in memory (`tmpfs`) on the node, not on disk, and is removed when the Pod goes away;
- you can give Secrets their own RBAC rules, their own namespace and, with some setup, encryption at rest.

Keeping a password out of the image and out of the Pod manifest means fewer places where it can leak while people create, view and edit Pods.

## Base64 is not encryption

Be blunt about this one. In the manifest, values of a Secret are base64 text. Base64 is a way to write bytes as letters, and anyone can decode it with one command. It hides nothing.

By default the API server stores Secrets **unencrypted in etcd**. Whoever can read the Secret through the API, or read etcd or a backup of it, has the plain values. And whoever may create a Pod in a namespace can mount any Secret of that namespace and print it, directly or through a Deployment.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 190" role="img" aria-label="Where a Secret's bytes travel. A manifest in Git holds base64 text. The API server stores it in etcd, readable by default unless encryption at rest is configured. The kubelet writes it to a memory-backed tmpfs on the node. The container reads it as a file or as an environment variable. Every stop lists who could read it: anyone with the repository, anyone with get or list on Secrets or access to etcd, anyone with root on the node, and the application itself.">
    <defs><marker id="cfg4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="4" y="20" width="150" height="50" rx="6" /><text x="79" y="45">manifest</text></g>
    <g class="node node--call"><rect x="204" y="20" width="150" height="50" rx="6" /><text x="279" y="45">API + etcd</text></g>
    <g class="node node--proc"><rect x="404" y="20" width="150" height="50" rx="6" /><text x="479" y="45">node tmpfs</text></g>
    <g class="node node--ok"><rect x="604" y="20" width="136" height="50" rx="6" /><text x="672" y="45">container</text></g>
    <path class="edge" d="M154 45H202" marker-end="url(#cfg4-head)" />
    <path class="edge" d="M354 45H402" marker-end="url(#cfg4-head)" />
    <path class="edge" d="M554 45H602" marker-end="url(#cfg4-head)" />
    <text class="edge-label" x="79" y="110">the repo readers</text>
    <text class="edge-label" x="279" y="110">get, list, etcd</text>
    <text class="edge-label" x="479" y="110">node root</text>
    <text class="edge-label" x="672" y="110">app and logs</text>
    <text class="edge-label" x="372" y="160">plain by default: encryption at rest is an extra step</text>
  </svg>
  <figcaption>At every stop somebody can read the value; Kubernetes only narrows who</figcaption>
</figure>

The Container & Kubernetes Security course covers the other side in depth: the [Secret objects]({{ site.baseurl }}{% link _ctr/13-01-secret-objects.md %}) and who can read them, and [encryption at rest]({{ site.baseurl }}{% link _ctr/13-02-encryption-at-rest.md %}). This section sticks to how Secrets are written and used.

## Writing a Secret

A Secret has two maps, and you can use either or both.

| Field | Values | Use it when |
|---|---|---|
| `data` | base64-encoded strings | you already have encoded values, or the value is binary |
| `stringData` | plain strings | you write the manifest by hand and want to avoid encoding |

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: shop-db
type: Opaque
stringData:
  username: shop
  password: change-me-before-use
```

What the API stores and returns is only `data`:

- `stringData` is a write-only convenience. The server encodes each value and merges it into `data`.
- If a key appears in both maps, the `stringData` value wins.
- `kubectl get secret shop-db -o yaml` shows `data` and never `stringData`.
- Key rules match ConfigMaps: letters, digits, `-`, `_`, `.`; name is a DNS subdomain; 1 MiB per Secret.

The size limit exists because very large Secrets can exhaust API server and kubelet memory. Many small Secrets can do the same, so a ResourceQuota can cap their number in a namespace.

> **Note:** `stringData` does not work well with server-side apply. If you manage Secrets that way, send `data`.

From the command line, `kubectl` encodes for you:

```
kubectl create secret generic shop-db --from-literal=username=shop --from-literal=password=change-me-before-use
kubectl create secret generic shop-tls-key --from-file=key.pem=./key.pem
kubectl get secret shop-db -o jsonpath='{.data.password}'
```

Typing a password as an argument leaves it in your shell history and in the process list. `--from-file` is the safer habit. And a manifest that holds `data` or `stringData` must not go to Git in plain form; the GitOps course shows [Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}) and [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}) for that.

## Reading one in a Pod

The two paths are the same as for ConfigMaps: one key as an environment variable with `secretKeyRef`, or a `secret` volume with one file per key. Here is a Pod that does both for the `shop-db` Secret.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-api
spec:
  containers:
    - name: api
      image: busybox:1.37
      command: ["sleep", "3600"]
      env:
        - name: DB_USER
          valueFrom:
            secretKeyRef:
              name: shop-db
              key: username
      volumeMounts:
        - name: db
          mountPath: /etc/shop-db
          readOnly: true
  volumes:
    - name: db
      secret:
        secretName: shop-db
        defaultMode: 0400
        items:
          - key: password
            path: password
```

Points that differ from ConfigMaps:

- the volume field is `secretName`, not `name`;
- `defaultMode: 0400` makes the files readable by their owner only;
- the Secret must exist before the container starts. If it does not, the kubelet keeps retrying and reports an event on the Pod. A missing key in an existing Secret fails the start, too;
- `optional: true` on the reference lets the Pod start without it;
- a Secret mounted as files is refreshed like a ConfigMap; env vars are not, and a `subPath` mount never is.

Which of the two to choose, and why environment variables leak more easily (crash dumps, child processes, debug endpoints), is in [Env or files]({{ site.baseurl }}{% link _ctr/13-03-env-or-files.md %}). A short rule: prefer files.

> **Note:** Only containers that reference a Secret can read it. In a Pod with several containers, mount it into the one that needs it, not the whole Pod. A container that runs with `privileged: true` can read every Secret in use on its node.

## Locking and limits

- `immutable: true` works as for ConfigMaps: the data can never change again, and the kubelet stops watching the object. Delete and recreate to change it.
- A static Pod cannot use a Secret, just as it cannot use a ConfigMap.
- `kubectl describe secret` lists key names and sizes, not values. Values appear in `-o yaml` and `-o jsonpath` output, so treat that output as sensitive.

> **Key idea:** A Secret is a ConfigMap-shaped object with extra handling, not a vault: its values are only base64, and etcd stores them in clear unless you enable encryption at rest. Use `stringData` to write, `secretKeyRef` or a volume to read, and restrict who can read it.
