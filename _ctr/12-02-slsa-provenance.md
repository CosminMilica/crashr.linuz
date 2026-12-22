---
title: "SLSA & provenance"
order: 2
level: supply-chain
summary: "Build provenance as a signed record of what was built, where and from what; the SLSA build levels in plain words; and reproducible builds as an independent check."
topics: ["SLSA", "provenance", "reproducible builds", "builder"]
takeaways:
  - "A signature says who published a digest; provenance says which builder, source commit and parameters produced it."
  - "SLSA Build L1 means provenance exists, L2 a hosted platform signs it, and L3 a hardened platform that a build cannot forge."
  - "Verify the provenance subject digest, the `builder.id`, the source repo and ref, and that the signer is the builder."
  - "Provenance shows where an artifact came from, not that the source had no backdoor."
  - "Reproducible builds let anyone rebuild and compare digests; pin inputs, fix timestamps and use `-trimpath` in Go."
---

## What provenance says

A signature on an image says "identity X published this digest" (see [Provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %})). It does not say how the image came to be. **Build provenance** is a signed statement that fills this gap: which **builder** ran, from which **source** (repository and commit), with which **parameters**, and which **digest** came out.

SUNBURST is the reason this matters. The product was built in the vendor's pipeline and signed by it, so the signature was valid; the build itself had been altered. Provenance does not make the builder honest, but it lets a consumer say "I only accept artifacts built by *that* hardened builder from *that* repository", and it forces an attacker to compromise the builder instead of merely stealing a key.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="Three roles. The producer pushes source to a build platform. The build platform builds the artifact and signs a provenance statement, and both go to the registry. The consumer, here the admission controller, reads the provenance, checks the builder identity, the source repository and the digest against its expectations, and then allows or denies the Pod.">
    <defs><marker id="slsa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 52H209" marker-end="url(#slsa-head)" />
    <path class="edge" d="M391 52H441" marker-end="url(#slsa-head)" />
    <path class="edge" d="M601 52H659" marker-end="url(#slsa-head)" />
    <path class="edge" d="M521 74V128" marker-end="url(#slsa-head)" />
    <path class="edge" d="M441 150H391" marker-end="url(#slsa-head)" />
    <text class="edge-label" x="175" y="40">commit</text>
    <text class="edge-label" x="416" y="40">push</text>
    <text class="edge-label" x="630" y="40">pull</text>
    <text class="edge-label" x="545" y="104">read</text>
    <g class="node node--proc"><rect x="1" y="30" width="140" height="44" rx="8" /><text x="71" y="52">producer</text></g>
    <g class="node node--ok"><rect x="211" y="30" width="180" height="44" rx="8" /><text x="301" y="52">build platform</text></g>
    <g class="node node--muted"><rect x="441" y="30" width="160" height="44" rx="8" /><text x="521" y="52">registry</text></g>
    <g class="node node--proc"><rect x="661" y="30" width="98" height="44" rx="8" /><text x="710" y="52">node</text></g>
    <g class="node node--call"><rect x="441" y="130" width="160" height="44" rx="8" /><text x="521" y="152">admission</text></g>
    <g class="node node--muted"><rect x="151" y="130" width="240" height="44" rx="8" /><text x="271" y="152">builder, repo, digest</text></g>
  </svg>
  <figcaption>The platform signs the record, not the developer; the consumer checks it against what it expects</figcaption>
</figure>

## SLSA in plain words

**SLSA** ("salsa", Supply-chain Levels for Software Artifacts) is a framework from the OpenSSF that grades how much you can trust a build. The current specification is v1.x. Its **Build track** has three levels above "nothing" (Build L0):

| Level | What you can say | What it needs |
|---|---|---|
| Build L1 | "Provenance exists." Someone can see how the artifact was meant to be built. | the build is scripted and produces provenance; it may be unsigned and can be forged |
| Build L2 | "A hosted build platform made this record." | builds run on a hosted platform that generates and **signs** the provenance, so it cannot be altered afterwards by the user |
| Build L3 | "The platform itself resists tampering." | a **hardened** platform: build runs are isolated from each other, and the signing material is out of reach of the user-defined build steps, so a build cannot forge its own provenance |

The first version of SLSA (v0.1) had four levels. v1.0 (2023) kept only the Build track and renumbered it; when you read older articles about "SLSA 4", that is the old scheme. Newer v1.x releases add a **Source track** (about how source is controlled and reviewed); check the spec before relying on its details.

The levels are about the **build platform**, not about your code's quality. For most teams the practical aim is Build L2 now and L3 when your platform offers it:

- GitHub: the **slsa-github-generator** reusable workflows (aimed at L3) and **artifact attestations** with `actions/attest-build-provenance`, verified with `gh attestation verify`.
- GitLab, Google Cloud Build, Tekton Chains and others can also emit SLSA provenance.
- Docker BuildKit writes provenance with `--provenance=mode=max`, but that record is only as trustworthy as the builder that signs it.

## A provenance statement

The format is an **in-toto** statement (the next module explains in-toto) with the SLSA predicate type. Shortened:

```
{
  "_type": "https://in-toto.io/Statement/v1",
  "subject": [ { "name": "registry.example.com/team/app",
                 "digest": { "sha256": "9f3a..." } } ],
  "predicateType": "https://slsa.dev/provenance/v1",
  "predicate": {
    "buildDefinition": {
      "buildType": "https://actions.github.io/buildtypes/workflow/v1",
      "externalParameters": { "workflow": { "path": ".github/workflows/release.yml",
                                            "ref": "refs/heads/main" } },
      "resolvedDependencies": [ { "uri": "git+https://github.com/acme/app@refs/heads/main",
                                  "digest": { "gitCommit": "c0ffee..." } } ]
    },
    "runDetails": { "builder": { "id": "https://github.com/actions/runner/github-hosted" } }
  }
}
```

A consumer must compare fields to what **it** expects, not just check the signature:

| Check | Why |
|---|---|
| `subject.digest` equals the image digest being deployed | the record belongs to this artifact |
| `builder.id` is on your list | the build ran on a platform you trust |
| source repository and ref are the expected ones | a fork or a feature branch cannot be shipped |
| signer identity is the builder, not a developer | a developer cannot write their own provenance |

```
$ cosign verify-attestation --type https://slsa.dev/provenance/v1 \
    --certificate-identity-regexp '^https://github.com/acme/app/' \
    --certificate-oidc-issuer https://token.actions.githubusercontent.com \
    registry.example.com/team/app@sha256:9f3a...
```

> **Note:** provenance proves where an artifact came from, not that the source was free of backdoors. SLSA would not have stopped the xz maintainer from committing a backdoor; it would have shown exactly which build made it. Provenance reduces the attack surface and speeds up investigation. Code review and dependency control cover the rest.

## Reproducible builds

A build is **reproducible** when building the same source twice, anywhere, gives a bit-for-bit identical artifact. Then anyone can rebuild independently and compare digests: if the vendor's binary differs from yours, someone tampered with a build. SUNBURST-style tampering is exactly what this exposes.

What usually breaks reproducibility, and the fix:

| Source of difference | Fix |
|---|---|
| timestamps in files and archives | set `SOURCE_DATE_EPOCH`; many tools honour it |
| file order, user and group ids in tarballs | sort entries; normalise owners |
| absolute build paths in binaries | Go: `-trimpath`; build in a fixed directory |
| floating inputs (`apt-get install`, `latest`) | pin versions and digests, use lockfiles |
| random or build-time data embedded | remove it, or pass it as an explicit input |

Tools that aim at reproducible container images are `ko` (Go), Bazel `rules_oci`, Nix, and Buildpacks; ordinary `docker build` of a Dockerfile with `apt-get` is rarely reproducible without much care. The Debian, Arch and NixOS projects track reproducibility of their packages, which gives you reproducible base layers. Full bit-for-bit reproduction is hard: treat it as a strong goal for your highest-value artifacts, and use signed provenance for the rest.

> **Key idea:** a signature proves who published; provenance proves how it was built and from what. Demand a trusted builder and the expected source on the consumer side, and use reproducible builds where you can for an independent check.
