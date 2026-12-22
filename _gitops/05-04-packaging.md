---
title: "Packaging"
order: 4
level: helm
summary: "Turn a chart into a versioned archive, sign it, and push it to an OCI registry."
topics: ["helm package", "helm push", "OCI", "provenance"]
takeaways:
  - "`helm package` makes `name-version.tgz`, and each published version needs a new number."
  - "`helm push` takes `oci://HOST/PATH` without the chart name; the chart `version` becomes the tag."
  - "Log in with the host only (`ghcr.io`), never a scheme or path, as Helm 4 requires."
  - "Install by digest in production, because a version tag can be re-pushed."
  - "`--sign` writes a `.prov` file and `helm verify` checks it."
---

## From folder to artifact

A chart folder is for authors. Consumers get an **archive**: `name-version.tgz`. The version comes from `Chart.yaml`, so each published version must be a new number.

<figure class="flow" style="--w: 754px">
  <svg viewBox="-2 -2 754 74" role="img" aria-label="The chart directory is packaged into a tgz archive, and the archive is pushed to an OCI registry.">
    <defs><marker id="g0504-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H291" marker-end="url(#g0504-arrow)" />
    <path class="edge" d="M461 40H581" marker-end="url(#g0504-arrow)" />
    <text class="edge-label" x="231" y="25">helm package</text>
    <text class="edge-label" x="521" y="25">helm push</text>
    <g class="node node--muted"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">chart folder</text></g>
    <g class="node node--proc"><rect x="291" y="20" width="170" height="40" rx="8" /><text x="376" y="40">.tgz archive</text></g>
    <g class="node node--ok"><rect x="581" y="20" width="168" height="40" rx="8" /><text x="665" y="40">OCI registry</text></g>
  </svg>
  <figcaption>Package once in CI, publish the archive, and let everyone install from the registry</figcaption>
</figure>

```bash
helm package hello-web                  # writes hello-web-0.1.0.tgz
helm package hello-web --version 0.2.0 --app-version 1.1.0
```

## Publish to an OCI registry

Charts are stored in the same container registries as images. This is the normal way to distribute charts today.

```bash
helm registry login registry.example.com -u ci-user
helm push hello-web-0.1.0.tgz oci://registry.example.com/charts
```

| Rule | Detail |
|---|---|
| Reference | `oci://HOST/PATH`, without the chart name or a tag |
| Chart name | Becomes the last path part of the repository |
| Tag | The chart `version` (so `0.1.0` becomes tag `0.1.0`) |
| Input | Only an archive made by `helm package` |
| Login host | **Host only**, as Helm 4 requires: `ghcr.io`, not `https://ghcr.io` and not `ghcr.io/org` |
| Registry | Some need the repository created first. Harbor, Amazon ECR, Google Artifact Registry and Docker Hub are listed by the Helm docs |

Helm 4 can also install by digest, which pins the exact bytes: `oci://HOST/PATH/hello-web@sha256:…`. Prefer a digest in production; a version tag can be re-pushed. See [image and artifact pinning]({{ site.baseurl }}{% link _ctr/03-04-registries.md %}).

## The older way: a chart repository

Before OCI, a "chart repository" was a web server with an `index.yaml` listing every archive.

```
repo/
├── index.yaml
└── hello-web-0.1.0.tgz
```

`helm repo index .` builds that file. It still works and is still common (the next module uses both), but you have to host and update `index.yaml` yourself. A registry does this for you.

## Sign the package

```bash
helm package hello-web --sign --key 'ci@example.com' --keyring ~/.gnupg/secring.gpg
helm verify hello-web-0.1.0.tgz
```

This creates `hello-web-0.1.0.tgz.prov`, a signature file with the chart hash. If it sits next to the archive when you push, it is uploaded too. Anyone can check the archive with `helm verify` and the public key.

> **Note:** The Helm docs say the GPG-based provenance page is not fully updated for Helm 4, and modern GnuPG keeps keys in a keybox file, so you may need to export a legacy keyring first. For signing in the container world, tools such as cosign sign the chart like any image: see [signing tools]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %}) and [admission verification]({{ site.baseurl }}{% link _ctr/12-06-admission-verification.md %}).

> **Key idea:** Package once, give each build a new chart version, push the archive to an OCI registry, and sign it so consumers can prove what they installed.
