---
title: "OCI artifacts"
order: 5
level: flux-in-practice
summary: "Package manifests as OCI artifacts, push them to a registry, pull them with OCIRepository and verify signatures with cosign."
topics: ["flux push artifact", "OCIRepository", "cosign", "verify"]
takeaways:
  - "CI runs `flux push artifact` to publish rendered manifests; the cluster pulls them with an `OCIRepository`."
  - "An `OCIRepository` works like a `GitRepository` for Kustomizations, alerts and receivers."
  - "`ref` takes `tag`, `semver` or `digest`; prefer semver or digest in production, since tags can move."
  - "`spec.verify` with cosign or notation keeps unsigned artifacts from being applied."
  - "On success the object shows `SourceVerified: True`; keyless verification is still experimental."
---

Git is not the only source of truth Flux can read. A container registry can hold your **rendered manifests** next to your images. CI publishes, the cluster pulls. This is useful when Git holds templates or generators (CUE, Jsonnet) and the cluster should only see final YAML.

## 1. The flow

<figure class="flow" style="--w: 614px">
  <svg viewBox="-2 -2 614 145" role="img" aria-label="Two rows. Top row, CI: render manifests, flux push artifact, OCI registry. From the registry an arrow goes down. Bottom row, right to left: OCIRepository with verify, Kustomization, cluster. The registry artifact is signed with cosign and checked by the OCIRepository.">
    <defs><marker id="g1005-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="172" height="40" rx="8" /><text x="87" y="21">render manifests</text></g>
    <g class="node node--proc"><rect x="228" y="1" width="190" height="40" rx="8" /><text x="323" y="21">flux push artifact</text></g>
    <g class="node node--ok"><rect x="473" y="1" width="136" height="40" rx="8" /><text x="541" y="21">OCI registry</text></g>
    <path class="edge" d="M173 21H228" marker-end="url(#g1005-arrow)" />
    <text class="edge-label" x="200.5" y="13">then</text>
    <path class="edge" d="M418 21H473" marker-end="url(#g1005-arrow)" />
    <text class="edge-label" x="445.5" y="13">push</text>
    <g class="node node--muted"><rect x="58" y="101" width="91" height="40" rx="8" /><text x="103.5" y="121">cluster</text></g>
    <g class="node node--proc"><rect x="193" y="101" width="145" height="40" rx="8" /><text x="265.5" y="121">Kustomization</text></g>
    <g class="node node--call"><rect x="401" y="101" width="208" height="40" rx="8" /><text x="505" y="121">OCIRepository verify</text></g>
    <path class="edge" d="M401 121H338" marker-end="url(#g1005-arrow)" />
    <text class="edge-label" x="369.5" y="113">apply</text>
    <path class="edge" d="M193 121H149" marker-end="url(#g1005-arrow)" />
    <text class="edge-label" x="171" y="113">to</text>
    <path class="edge" d="M541 41V71H505V101" marker-end="url(#g1005-arrow)" />
    <text class="edge-label" x="497" y="75" style="text-anchor:end">pull and check cosign</text>
  </svg>
  <figcaption>CI publishes and signs, the cluster pulls, verifies and applies</figcaption>
</figure>

## 2. Publish from CI

```
flux push artifact oci://registry.example.com/config/shop:$(git rev-parse --short HEAD) \
  --path="./deploy" \
  --source="$(git config --get remote.origin.url)" \
  --revision="$(git branch --show-current)@sha1:$(git rev-parse HEAD)"
```

| Flag | Meaning |
|---|---|
| `--path` | directory or single file to package (`-f -` reads manifests from stdin) |
| `--source`, `--revision` | metadata that tracks where the artifact came from |
| `--annotations` | extra OCI annotations, `key=value`, repeatable |
| `--provider` | `generic` (default), `aws`, `azure`, `gcp` login |
| `--creds` | `user:password` for a generic registry |
| `--output json` | print the digest, for the next step |
| `--reproducible` | fixed timestamp, so identical content gives an identical digest |

Credentials come from `~/.docker/config.json` unless you pass the flags. Related commands: `flux tag artifact` (add a tag such as `latest` or `stable`), `flux pull artifact`, `flux diff artifact`, `flux list artifacts`.

A common pairing: `main` pushes a tag moved to `latest` for staging, and a Git tag `1.4.0` pushes a tag of that name for production.

## 3. Consume in the cluster

```yaml
apiVersion: source.toolkit.fluxcd.io/v1
kind: OCIRepository
metadata:
  name: shop
  namespace: flux-system
spec:
  interval: 5m
  url: oci://registry.example.com/config/shop
  ref:
    semver: ">=1.0.0"
  secretRef:
    name: registry-auth
---
apiVersion: kustomize.toolkit.fluxcd.io/v1
kind: Kustomization
metadata:
  name: shop
  namespace: flux-system
spec:
  interval: 10m
  path: ./
  prune: true
  sourceRef:
    kind: OCIRepository
    name: shop
```

`ref` accepts `tag`, `semver` or `digest` (a later field wins over an earlier one; default is the `latest` tag). An `OCIRepository` behaves like a `GitRepository`: alerts, receivers and Kustomizations all work. On EKS, AKS or GKE set `provider: aws|azure|gcp` and skip the pull secret. Make a pull secret with `flux create secret oci`. Helm charts stored in a registry work too: `layerSelector` on an `OCIRepository`, then `chartRef` in the `HelmRelease`.

## 4. Verify signatures

Sign after pushing, then make Flux refuse anything unsigned. Signing tools are explained in [signing tools]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %}).

```
cosign sign --key=cosign.key registry.example.com/config/shop:1.4.0
kubectl -n flux-system create secret generic cosign-pub \
  --from-file=cosign.pub=cosign.pub
```

```yaml
spec:
  verify:
    provider: cosign
    secretRef:
      name: cosign-pub
```

| Mode | How |
|---|---|
| public key | Secret with files that end in `.pub`; Flux tries every key, so old artifacts stay valid during rotation |
| keyless | leave out `secretRef`, add `matchOIDCIdentity` with an `issuer` and a `subject` regular expression (for example your CI's OIDC issuer and repository) |
| notation | `provider: notation`, Secret with the trust policy and CA certificate |

On success the object gets the condition `SourceVerified: True`. A failed check keeps the source not ready, so nothing new is applied. The docs call keyless verification experimental: check the current docs before you rely on it. For cluster-wide enforcement of image signatures see [admission verification]({{ site.baseurl }}{% link _ctr/12-06-admission-verification.md %}).

> **Note:** tags can be moved. For production prefer a `semver` or `digest` reference, and sign every release you publish.

> **Key idea:** `flux push artifact` makes a registry the transport for manifests, and `spec.verify` on `OCIRepository` makes the cluster apply only content signed by keys or identities you trust.
