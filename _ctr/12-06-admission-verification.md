---
title: "Verify at admission"
order: 6
level: supply-chain
summary: "Make the cluster refuse what it cannot trace: Kyverno verifyImages and the Sigstore policy-controller check signatures and attestations before a Pod starts, and how to roll that out safely."
topics: ["Kyverno", "verifyImages", "policy-controller", "attestations"]
takeaways:
  - "Evidence that nobody checks protects nobody, and admission is the one place every Pod passes."
  - "Kyverno `verifyImages` or the Sigstore policy-controller check signer identity and attestations, and can rewrite tags to digests."
  - "Name the exact signer identity, builder and source repo, since a check is only as strong as who can reach that identity."
  - "`ValidatingAdmissionPolicy` cannot call a registry, so it cannot verify signatures."
  - "Roll out in `Audit` first, exclude narrowly by image name, sign init containers too, and run the webhook with several replicas."
---

## Why the cluster is the right place

Signing and provenance are evidence. Evidence that nobody checks protects nobody, and the cluster is the one place every workload must pass through. A **validating or mutating admission webhook** sees each Pod before it is stored, reads the image reference, asks the registry for signatures and attestations, and allows or denies. [Provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}) introduced the idea and a registry allow-list; this module covers verification of **identity and attestations**.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="A Pod create request reaches the API server, which calls the admission webhook, either Kyverno or the Sigstore policy-controller. The webhook fetches the signature and attestations for the image digest from the registry and checks them against the policy: the signer identity and issuer, and the builder and source repository in the provenance. If all checks pass, the Pod is admitted with its image rewritten to the digest. Otherwise the request is denied.">
    <defs><marker id="adm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 52H181" marker-end="url(#adm-head)" />
    <path class="edge" d="M341 52H421" marker-end="url(#adm-head)" />
    <path class="edge" d="M581 52H631" marker-end="url(#adm-head)" />
    <path class="edge" d="M501 74V128" marker-end="url(#adm-head)" />
    <path class="edge" d="M581 66H611V152H631" marker-end="url(#adm-head)" />
    <text class="edge-label" x="151" y="40">create</text>
    <text class="edge-label" x="381" y="40">review</text>
    <text class="edge-label" x="606" y="40">pass</text>
    <text class="edge-label" x="545" y="102">fetch</text>
    <text class="edge-label" x="645" y="114">fail</text>
    <g class="node node--proc"><rect x="1" y="30" width="120" height="44" rx="8" /><text x="61" y="52">Pod</text></g>
    <g class="node node--proc"><rect x="181" y="30" width="160" height="44" rx="8" /><text x="261" y="52">API server</text></g>
    <g class="node node--call"><rect x="421" y="30" width="160" height="44" rx="8" /><text x="501" y="52">webhook</text></g>
    <g class="node node--ok"><rect x="631" y="30" width="128" height="44" rx="8" /><text x="695" y="52">admit</text></g>
    <g class="node node--muted"><rect x="421" y="130" width="160" height="44" rx="8" /><text x="501" y="152">registry</text></g>
    <g class="node node--muted"><rect x="631" y="130" width="128" height="44" rx="8" /><text x="695" y="152">deny</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="400" height="44" rx="8" /><text x="201" y="152">checks: signer, builder, repo</text></g>
  </svg>
  <figcaption>The webhook asks the registry for the evidence and compares it with policy; the Pod only runs if it matches</figcaption>
</figure>

## Kyverno `verifyImages`

Kyverno has image verification built into its policy language: cosign keys, keyless identities, Notation, and attestation checks. This policy accepts only images from your registry that were signed by your release workflow, and rewrites tags to digests so what you verified is what runs:

```
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: verify-signed-images
spec:
  validationFailureAction: Enforce      # use Audit first
  webhookTimeoutSeconds: 30
  rules:
  - name: signed-by-release-workflow
    match:
      any:
      - resources: { kinds: [Pod] }
    verifyImages:
    - imageReferences: [ "registry.example.com/team/*" ]
      mutateDigest: true
      verifyDigest: true
      required: true
      attestors:
      - count: 1
        entries:
        - keyless:
            subject: "https://github.com/acme/*/.github/workflows/release.yml@refs/heads/main"
            issuer: "https://token.actions.githubusercontent.com"
            rekor: { url: "https://rekor.sigstore.dev" }
```

To also require provenance, add an `attestations` list in the same entry. The conditions inspect the statement's predicate:

```
      attestations:
      - type: https://slsa.dev/provenance/v1
        attestors:
        - entries:
          - keyless:
              subject: "https://github.com/acme/*/.github/workflows/release.yml@refs/heads/main"
              issuer: "https://token.actions.githubusercontent.com"
        conditions:
        - all:
          - key: "{% raw %}{{ buildDefinition.externalParameters.workflow.repository }}{% endraw %}"
            operator: Equals
            value: "https://github.com/acme/app"
```

> **Note:** Kyverno's field names moved between releases (for example where the failure action is set, and newer image-validating policy kinds). Check the documentation for the version you run, and test with `Audit` first. The snippet shows the shape, not a drop-in file.

## Sigstore policy-controller

The **policy-controller** (from the Sigstore project) is a smaller admission controller that only does image verification. It is configured with a `ClusterImagePolicy`, and it checks only namespaces you opt in by label (`policy.sigstore.dev/include: "true"`).

```
apiVersion: policy.sigstore.dev/v1beta1
kind: ClusterImagePolicy
metadata:
  name: signed-by-release-workflow
spec:
  images:
  - glob: "registry.example.com/team/**"
  authorities:
  - keyless:
      url: https://fulcio.sigstore.dev
      identities:
      - issuer: https://token.actions.githubusercontent.com
        subjectRegExp: "^https://github.com/acme/[^/]+/\\.github/workflows/release\\.yml@refs/heads/main$"
```

## Which tool

| Need | Choice |
|---|---|
| Signature and attestations, plus other policies (labels, security context) in one engine | Kyverno |
| Only signature verification, Sigstore-native, opt-in per namespace | policy-controller |
| Notation signatures and an existing Gatekeeper | Ratify with Gatekeeper |
| Only "image comes from my registry" | the built-in `ValidatingAdmissionPolicy` (CEL; it cannot call a registry, so it cannot verify signatures) |

## Roll out without an outage

1. **Audit first.** Run the policy in `Audit` and read the reports for a week: you will find unsigned system images, sidecars and old Jobs.
2. **Exclude what you cannot control**, narrowly. `kube-system` and the policy engine's own namespace need exceptions, but a blanket namespace exclude is a hole; prefer exceptions by image name.
3. **Scope to your registry** with `imageReferences`; add a separate rule that denies images from anywhere else.
4. **Sign everything you build**, including init containers and Jobs. Include init and ephemeral containers in the match.
5. **Decide the failure mode.** A webhook with `failurePolicy: Fail` blocks Pod creation when it is down, including its own recovery. Run several replicas, spread across nodes, exclude its own namespace, and monitor it.
6. **Plan registry access.** The webhook must be able to reach the registry and Rekor (or your private log). For air-gapped clusters, run your own Sigstore services or use key-based verification.
7. **Cache and speed.** Verification adds latency to each new Pod; the engines cache results by digest, so keep image references as digests.
8. **Verify what already runs.** Admission only sees new and changed Pods. Use background scans or audit reports to find running workloads that no longer pass.

> **Note:** a passing check means "signed by the identity you named". If that identity can be reached by any pull request, the check is only as strong as your CI. This is why the previous modules came first.

> **Key idea:** put the check where every Pod passes: an admission policy that names the exact signer identity, the builder and the source repository, starts in audit mode, and fails closed only once you know what will break.
