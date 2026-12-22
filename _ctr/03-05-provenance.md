---
title: "Provenance"
order: 5
level: images
summary: "Know where an image came from: pin by digest instead of tag, sign images with cosign or Notation, and make the cluster verify signatures and registries before it runs anything."
topics: ["digest", "cosign", "Notation", "Docker Content Trust"]
takeaways:
  - "A tag is a movable pointer; the digest is the SHA-256 of the manifest, and the client verifies it itself."
  - "A digest says exact content, not good content: pin it, and let Renovate or Dependabot open PRs for new digests."
  - "A hash proves nothing changed, not who made it; a signature on the digest proves the signer."
  - "Docker Content Trust and Notary v1 are legacy; use cosign (keyless identity, Rekor log) or Notation (X.509 PKI)."
  - "A signature nobody checks is decoration: `cosign verify` needs `--certificate-identity` and issuer, and admission must enforce it."
---

## Tags move, digests do not

An image reference has four parts. Only one of them identifies content.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>registry.example.com</code><small>registry</small></span>
    <span class="part part--2"><code>/team/app</code><small>repository</small></span>
    <span class="part part--3"><code>:1.4.2</code><small>tag: a movable label</small></span>
    <span class="part part--4"><code>@sha256:9f3a...</code><small>digest: the content</small></span>
  </div>
  <figcaption>A tag is a name someone can re-point; a digest is the hash of the manifest, so it names exactly one image</figcaption>
</figure>

A **tag** is a pointer kept by the registry. Whoever can push can move `app:1.4.2`, or `latest`, to different content, and the same tag read twice can return two images. A **digest** is the SHA-256 of the image manifest, and the manifest lists the digest of every layer. If the digest matches, every byte matches; the client checks this itself, so even an untrusted mirror or channel cannot change the image without being noticed.

Find and use digests:

```
$ docker buildx imagetools inspect alpine:3.20            # prints Digest: sha256:...
$ docker inspect --format '{% raw %}{{index .RepoDigests 0}}{% endraw %}' myapp:1.4.2   # for a local image
```

```
FROM alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc
```

```
containers:
- name: app
  image: registry.example.com/team/app@sha256:9f3a...        # full 64-hex digest in real use
```

When a reference has both a tag and a digest, the digest decides and the tag is only a hint for humans and for update bots. Mouat's Dockerfile rules from 2015 (pin the `FROM`, verify downloads) are still right; digest pinning is the strongest form of the first one.

Three cautions:

- **A digest says "this exact content", not "good content".** Pinning a vulnerable image pins the vulnerability.
- **Pinned images stop getting fixes.** Pair digests with a bot (Renovate, Dependabot) that opens a pull request with the new digest, which your CI then scans and tests.
- **Multi-architecture images have a digest per platform and one for the index** that lists them. Pin the index so that each node picks its own platform.

> **Note:** semantic tags plus a registry with **immutable tags** are a workable second best: you can read the version, and the registry refuses to overwrite it. Avoid `latest` in production: you cannot tell what is running or what to roll back to.

## Why a hash is not enough

The digest proves the content did not change. It does not prove who made it. For that you need a **signature**: the publisher signs the digest with a private key (or a certificate bound to an identity), and anyone can verify it with the matching public part. Without that step, an attacker who can change both the image and the digest you have written down passes every check.

## History: Docker Content Trust and Notary v1

Mouat's report describes Docker Content Trust (DCT): set `DOCKER_CONTENT_TRUST=1` and the Docker client refuses unsigned tags. It rests on **Notary v1** and **The Update Framework (TUF)**, with a root key kept offline, a tagging key per repository, and a timestamp key that expires signatures quickly so that attackers cannot replay an old signed image.

It was a strong design that nearly nobody used well:

- it needed a separate Notary server, and most registries never offered one;
- it signed **tags**, and key management (backing up offline root keys on USB sticks) was heavy;
- it works only in the Docker client; Kubernetes and containerd never checked it by themselves.

Today it is legacy. Docker has been phasing it out, and you should not start a new project on it. The ideas survive in the tools below: sign what you build, verify before you run, and keep signatures fresh.

## Today: cosign and Notation

Two signing systems are in use, both storing the signature **in the registry next to the image**, both signing the **digest**.

| | **cosign** (Sigstore) | **Notation** (Notary Project, "Notary v2") |
|---|---|---|
| Trust model | identity: short-lived certificate for "this CI workflow", or your own key or a KMS key | PKI: X.509 certificates, trust stores and trust policies |
| Keys | **keyless**: no long-lived private key to guard | a certificate authority, often an HSM or a cloud signing service |
| Transparency | signature recorded in the public **Rekor** log | no public log; you run your own audit |
| Good for | open source, CI-driven builds, fast start | organisations that already run a PKI and need strict policy |
| Verify with | `cosign verify`, Kyverno, policy-controller | `notation verify`, Ratify with Gatekeeper |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 218" role="img" aria-label="CI builds an image and pushes it with its signature to the registry. For keyless signing, the CI job proves its identity to Sigstore, which issues a short-lived certificate and records the signing in a transparency log. At deploy time, the admission controller reads the signature from the registry and checks the identity. A signed image from the expected workflow runs; an unsigned or wrongly signed one is rejected.">
    <defs><marker id="prov-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 62H198" marker-end="url(#prov-head)" />
    <path class="edge" d="M340 62H438" marker-end="url(#prov-head)" />
    <path class="edge" d="M590 62H658" marker-end="url(#prov-head)" />
    <path class="edge" d="M51 84V148" marker-end="url(#prov-head)" />
    <path class="edge" d="M515 84V148" marker-end="url(#prov-head)" />
    <text class="edge-label" x="150" y="48">sign, push</text>
    <text class="edge-label" x="389" y="48">signature</text>
    <text class="edge-label" x="624" y="48">ok</text>
    <text class="edge-label" x="112" y="122">cert, log</text>
    <text class="edge-label" x="570" y="122">unsigned</text>
    <g class="node node--proc"><rect x="1" y="40" width="100" height="44" rx="8" /><text x="51" y="62">CI build</text></g>
    <g class="node node--muted"><rect x="200" y="40" width="140" height="44" rx="8" /><text x="270" y="62">registry</text></g>
    <g class="node node--call"><rect x="440" y="40" width="150" height="44" rx="8" /><text x="515" y="62">admission</text></g>
    <g class="node node--ok"><rect x="660" y="40" width="99" height="44" rx="8" /><text x="709" y="62">run</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="190" height="44" rx="8" /><text x="96" y="172">Fulcio + Rekor</text></g>
    <g class="node node--muted"><rect x="440" y="150" width="150" height="44" rx="8" /><text x="515" y="172">reject</text></g>
  </svg>
  <figcaption>Sign at build time with an identity, verify at admission time against that identity</figcaption>
</figure>

### cosign, keyless

In a CI job that has an OIDC identity (GitHub Actions with `id-token: write`, GitLab CI, and others), no key is stored. Sigstore's **Fulcio** issues a certificate valid for minutes, naming the workflow; **Rekor** logs the event. Sign the digest, not the tag:

```
$ cosign sign --yes registry.example.com/team/app@sha256:9f3a...
```

Verification states *who* must have signed. Without these two flags the check is meaningless:

```
$ cosign verify registry.example.com/team/app@sha256:9f3a... \
    --certificate-identity "https://github.com/acme/app/.github/workflows/release.yml@refs/heads/main" \
    --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

If you prefer keys: `cosign generate-key-pair` and `--key cosign.key`, or better a KMS key (`--key awskms://...`, `gcpkms://...`), so the private key never sits in a file.

### Notation

```
$ notation cert add --type ca --store acme ca.crt            # trust the signing CA
$ notation sign registry.example.com/team/app@sha256:9f3a... # key set up with `notation key add`
$ notation verify registry.example.com/team/app@sha256:9f3a...
```

`notation verify` reads a **trust policy**, which says which repositories need a signature, from which trust store and subject:

```
{ "version": "1.0",
  "trustPolicies": [ {
    "name": "acme-release",
    "registryScopes": [ "registry.example.com/team/app" ],
    "signatureVerification": { "level": "strict" },
    "trustStores": [ "ca:acme" ],
    "trustedIdentities": [ "x509.subject: CN=acme-release,O=Acme" ]
  } ] }
```

### Signed statements about the image

A signature can carry more than "I built this". **Attestations** are signed statements attached to a digest: an SBOM, a scan result, a record of how and where it was built. For example `cosign attest --predicate sbom.spdx.json --type spdxjson IMAGE@DIGEST`. They are stored with the image through the OCI referrers mechanism. What a build record should contain, SLSA levels and the in-toto format belong to the Supply chain section; SBOM basics are in [DevSecOps]({{ site.baseurl }}{% link _sec/27-06-devsecops.md %}).

> **Note:** a signature says "identity X published this digest". It does not say the image is free of CVEs or malware; keep scanning. And it does not stop a rollback to an older signed, vulnerable image: pin digests and let CI promote only current builds.

## Make the cluster check

A signature nobody verifies is decoration. Enforce at the point where an image enters a node:

| Layer | How |
|---|---|
| **Admission** (cluster) | Kyverno `verifyImages`, Sigstore policy-controller, Connaisseur, or Ratify with Gatekeeper reject pods whose images lack a valid signature |
| **Registry allow-list** | a policy that accepts only your registry prefix |
| **Node runtime** | CRI-O and Podman can require signatures with `policy.json` (`sigstoreSigned`), so even a manual pull is checked |
| **Registry** | the registry refuses unsigned or unscanned images for production repositories |

NIST's countermeasure is the same in 2017 words: control which registries and images are trusted, sign every image, and verify before execution. A minimal **only-trusted-registries** rule, using Kubernetes' built-in `ValidatingAdmissionPolicy` (CEL, no extra software):

```
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata: { name: trusted-registry }
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
    - apiGroups: [""]
      apiVersions: ["v1"]
      operations: ["CREATE", "UPDATE"]
      resources: ["pods"]
  validations:
  - expression: "object.spec.containers.all(c, c.image.startsWith('registry.example.com/'))"
    message: "images must come from registry.example.com"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata: { name: trusted-registry }
spec: { policyName: trusted-registry, validationActions: [Deny] }
```

> **Note:** this example only checks `containers`. A complete policy also covers `initContainers` and `ephemeralContainers`, and excludes system namespaces. Admission policies are the subject of the Pod security section; deep supply-chain attacks and build provenance are in the Supply chain section.

> **Key idea:** deploy by digest from a registry you control, sign every release with cosign or Notation, and let the cluster verify the signature and the signer's identity before a pod starts: Docker Content Trust had the right idea, but today's tools actually get enforced.
