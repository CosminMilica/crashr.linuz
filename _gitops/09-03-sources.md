---
title: "Sources"
order: 3
level: flux-basics
summary: "GitRepository, OCIRepository, HelmRepository and Bucket: where Flux gets the desired state and how it proves it is the right one."
topics: ["GitRepository", "OCIRepository", "HelmRepository", "Bucket"]
takeaways:
  - "The four sources are `GitRepository`, `OCIRepository`, `Bucket` and `HelmRepository`, all on `source.toolkit.fluxcd.io/v1`."
  - "A `GitRepository` `ref` takes branch, tag, semver, name or commit; use `ignore` and `sparseCheckout` to keep artifacts small."
  - "`OCIRepository` `ref` takes `tag`, `semver` or `digest`, and `verify` checks cosign or notation signatures."
  - "Prefer `OCIRepository` over `HelmRepository` with `type: oci`, which is in maintenance mode."
  - "`flux reconcile source git shop` fetches now; a webhook `Receiver` avoids polling."
---

## Four kinds of origin

A source answers: where is it, how do I log in, which version do I want? Every source API in this section is `source.toolkit.fluxcd.io/v1`.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Four source kinds on the left: GitRepository, OCIRepository, Bucket and HelmRepository. All feed one artifact box in the middle. From the artifact, one arrow goes to Kustomization and one to HelmRelease on the right.">
    <defs><marker id="g0903-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 30H240M191 90H240M191 150H240M191 210H240M240 30V210" />
    <path class="edge" d="M240 120H289" marker-end="url(#g0903-arrow)" />
    <path class="edge" d="M484 120H530V60H582" marker-end="url(#g0903-arrow)" />
    <path class="edge" d="M484 120H530V180H582" marker-end="url(#g0903-arrow)" />
    <g class="node node--muted"><rect x="1" y="10" width="190" height="40" rx="8" /><text x="96" y="30">GitRepository</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="190" height="40" rx="8" /><text x="96" y="90">OCIRepository</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="190" height="40" rx="8" /><text x="96" y="150">Bucket</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="190" height="40" rx="8" /><text x="96" y="210">HelmRepository</text></g>
    <g class="node node--proc"><rect x="289" y="100" width="195" height="40" rx="8" /><text x="386" y="120">Artifact</text></g>
    <g class="node node--ok"><rect x="582" y="40" width="177" height="40" rx="8" /><text x="670" y="60">Kustomization</text></g>
    <g class="node node--ok"><rect x="582" y="160" width="177" height="40" rx="8" /><text x="670" y="180">HelmRelease</text></g>
  </svg>
  <figcaption>Every source ends in an artifact that a consumer reads</figcaption>
</figure>

| Kind | Origin | Revision looks like | Use for |
|---|---|---|---|
| `GitRepository` | Git over HTTPS or SSH | `main@sha1:...` | manifests, charts in a repo |
| `OCIRepository` | container registry (`oci://...`) | `latest@sha256:...` | manifests or charts packed as OCI artifacts |
| `Bucket` | S3-compatible storage, GCS and others | `sha256:...` of the object list | files pushed by CI to storage |
| `HelmRepository` | Helm HTTP index, or an OCI registry | `sha256:...` of the index | charts |

## GitRepository

```yaml
apiVersion: source.toolkit.fluxcd.io/v1
kind: GitRepository
metadata:
  name: shop
  namespace: flux-system
spec:
  interval: 5m
  url: https://github.com/my-org/shop
  secretRef:
    name: shop-git-token
  ref:
    branch: main
```

| Field | Notes |
|---|---|
| `url` | HTTPS, or `ssh://user@host:22/repo.git`; the short `user@host:repo` form is not supported |
| `ref` | `branch`, `tag`, `semver` (a range such as `1.x`), `name` (full ref such as `refs/pull/420/head`) or `commit`; later fields in that list win |
| `secretRef` | Secret with `username` and `password`, or `bearerToken`, or an SSH key |
| `ignore` | `.gitignore` rules; exclude what the artifact does not need |
| `sparseCheckout` | only these directories end up in the artifact |
| `verify` | check signatures of commits |
| `include` | merge another `GitRepository` into the artifact, with its own credentials |
| `suspend` | pause fetching |

## OCIRepository, HelmRepository, Bucket

```yaml
apiVersion: source.toolkit.fluxcd.io/v1
kind: OCIRepository
metadata:
  name: shop-manifests
spec:
  interval: 5m
  url: oci://registry.example.com/manifests/shop
  ref:
    semver: ">=1.0.0"
```

- `OCIRepository` `ref` takes `tag`, `semver` or `digest`; the default is the `latest` tag. `secretRef` is a normal image pull secret. `verify` checks **cosign** or **notation** signatures. Details of signing: [supply chain]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %}).
- `HelmRepository` has `type`: the default is a classic HTTP repository, `oci` is an OCI Helm registry. The docs mark `type: oci` as in maintenance mode and recommend `OCIRepository` for OCI charts. A `HelmChart` is the object that picks one chart and version out of a repository; you rarely write it, `HelmRelease` creates it for you.
- `Bucket` needs `endpoint`, `bucketName` and a `secretRef` with `accesskey` and `secretkey`; `provider` switches to other cloud auth styles.

## Forcing a fetch

Normally you wait for the interval. To fetch now (written, not run):

```bash
flux reconcile source git shop
```

The same works by annotating the object with `reconcile.fluxcd.io/requestedAt`; the status field `lastHandledReconcileAt` shows the last value the controller handled. To get instant updates instead of polling, use a webhook `Receiver`, see [Notifications]({{ site.baseurl }}{% link _gitops/10-03-notifications.md %}).

> **Note:** a short `interval` on many sources means many Git calls. Use a longer interval and a webhook, or `ignore` and `sparseCheckout` to keep artifacts small.

> **Key idea:** a source turns an origin (Git, registry, bucket, chart repository) into a versioned artifact; the consumers never talk to the origin themselves.
