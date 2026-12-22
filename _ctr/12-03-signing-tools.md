---
title: "Sigstore, in-toto, TUF"
order: 3
level: supply-chain
summary: "The three open projects behind modern signing: Sigstore for keyless signatures and a public log, in-toto for signed steps and attestations, TUF for safe distribution of metadata."
topics: ["Sigstore", "Fulcio", "Rekor", "in-toto", "TUF"]
takeaways:
  - "Sigstore removes long-lived keys: Fulcio issues certificates valid for minutes and Rekor logs every signing in a public log."
  - "`cosign verify` without identity flags only proves somebody got a certificate, so state the expected subject and issuer."
  - "Anchor identity regexes (`^https://github.com/acme/app/`), or a lookalike like `acme/app-evil` will match."
  - "in-toto attestations are signed claims about an artifact; layouts check each step ran by the right party with matching inputs."
  - "TUF uses an offline root, thresholds and fast-expiring timestamp metadata so replayed old content is rejected."
---

## Why plain GPG signing fell short

A signature is only as good as the key management behind it. Long-lived private keys on developer laptops or CI servers get lost, copied and left in old images. Public keys must be distributed and rotated, and nobody knows which key should have signed what. Each of the three projects below fixes one part of this, and they work together.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 226" role="img" aria-label="Three projects and their jobs. Sigstore answers who signed it and when, with a short-lived certificate and a public log. in-toto answers which steps happened and who did them, with signed link and attestation files. TUF answers how clients safely get fresh trusted metadata and keys, with signed roles and expiry.">
    <g class="node node--ok"><rect x="1" y="30" width="200" height="44" rx="8" /><text x="101" y="52">Sigstore</text></g>
    <g class="node node--proc"><rect x="241" y="30" width="180" height="44" rx="8" /><text x="331" y="52">in-toto</text></g>
    <g class="node node--call"><rect x="461" y="30" width="298" height="44" rx="8" /><text x="610" y="52">TUF</text></g>
    <g class="node node--muted"><rect x="1" y="108" width="200" height="44" rx="8" /><text x="101" y="130">who signed, when</text></g>
    <g class="node node--muted"><rect x="241" y="108" width="180" height="44" rx="8" /><text x="331" y="130">what was done</text></g>
    <g class="node node--muted"><rect x="461" y="108" width="298" height="44" rx="8" /><text x="610" y="130">how to fetch it safely</text></g>
    <g class="node node--muted"><rect x="1" y="176" width="758" height="40" rx="8" /><text x="380" y="196">together: signed claims about steps, with identities, distributed with expiry</text></g>
  </svg>
  <figcaption>Sigstore signs, in-toto describes, TUF distributes; they are layers, not alternatives</figcaption>
</figure>

## Sigstore

**Sigstore** is a set of services and tools (an OpenSSF project) that makes signing cheap enough to do everywhere. [Provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}) shows the daily `cosign` commands; here are the parts and what each defends against.

| Part | What it is | Why it matters |
|---|---|---|
| **cosign** | CLI and library to sign and verify images and attestations; stores them in the OCI registry | the tool you run |
| **Fulcio** | a certificate authority that issues **short-lived** certificates (valid for minutes) after the signer proves an identity with OIDC (a GitHub Actions job, a Google or Microsoft account) | no long-lived private key to steal; the certificate names *who* |
| **Rekor** | a public, append-only **transparency log** of signing events | a stolen key or a rogue certificate leaves a public trace; a verifier can demand a log entry |
| **Gitsign** | signs Git commits with the same keyless flow | commits tied to an identity, without GPG key management |
| **TUF root** | the public keys for Fulcio and Rekor are themselves distributed with TUF | clients stay up to date when the project rotates keys |

Because the certificate expires within minutes, the signature stays valid later only because Rekor holds a **signed timestamp** from when the certificate was still valid. This is why verification checks the log, not the clock.

The part that is easy to get wrong: **identity policy.** `cosign verify` with no identity flags only proves that *somebody* got a certificate. Always state the subject and issuer you expect (see the earlier module). Regular expressions on the subject should be anchored (`^https://github.com/acme/app/...`), or `acme/app-evil` will match too.

> **Note:** the public Sigstore instance logs identities (an email address, a repository path) in a public log. For private code you can run your own Fulcio and Rekor, or sign with a KMS key and keep a private log. Plan for this before signing internal images with the public instance.

## in-toto

**in-toto** is a framework and specification for securing the **steps** of a pipeline, not only the final file. Two ideas:

- An **attestation** is a signed statement about one artifact. Its envelope is **DSSE** (a signed wrapper), its body is a *statement* with a `subject` (names and digests), a `predicateType` (what kind of claim) and a `predicate` (the claim). SLSA provenance, SBOMs, vulnerability scans and test results all use this shape. This is what `cosign attest` stores.
- A **layout** is the plan of the pipeline, signed by the project owner. It lists the **steps** (clone, test, build, package), which **functionaries** (people or machines, by key) may perform each step, and what each step may take in and produce. Each functionary signs a **link** file that records the step's inputs ("materials") and outputs ("products"). Before release, a verifier checks that every step happened, by the right party, and that each step's inputs are exactly the previous step's outputs. **Inspections** are extra checks the verifier runs itself, such as "unpack the final image and compare its files with the build's output".

```
layout (signed by project owner)
 ├─ step: clone   functionary: dev-key      products: src/*
 ├─ step: test    functionary: ci-key       materials: src/*
 ├─ step: build   functionary: builder-key  materials: src/*   products: app
 └─ inspect: verify app == unpacked image layer
```

The chain-of-custody check is what catches SUNBURST-like tampering: if someone alters the source between the test step and the build step, the materials of "build" do not match the products of "test", and verification fails. Few teams write full layouts by hand. In practice you meet in-toto as **attestations** produced by CI and checked by policy; layouts matter in high-assurance pipelines and are the model behind SLSA.

## TUF

**The Update Framework (TUF)** solves a different problem: how a client downloads trusted metadata (signatures, keys, version lists) from servers that may be compromised, without trusting any single key. It was the basis of Docker Content Trust and Notary v1. Sigstore's own trust root is distributed with it.

| Role | Signs | Protects against |
|---|---|---|
| **root** | the keys of all other roles; kept offline | key compromise: it can revoke and replace the other roles |
| **targets** | which files exist and their hashes (and delegations to other keys) | tampered or substituted files |
| **snapshot** | the current versions of all metadata | mix-and-match: a client seeing a new file with old metadata |
| **timestamp** | a very fresh pointer to the snapshot, **expires fast** | freeze and rollback attacks: an attacker replaying old, validly signed content |

Other TUF features: **thresholds** (two of three keys must sign), **delegations** (a team signs only its own paths), and **expiry** on all metadata. The lesson for your own systems: a signature without an expiry and a version can be replayed, so when you design an update or verification channel, copy these properties.

> **Key idea:** Sigstore removes the long-lived key by tying signatures to identities and a public log; in-toto signs the steps and claims around an artifact; TUF distributes trust data in a way that survives key compromise and replay.
