---
title: "Provenance"
order: 3
level: deploying-code
summary: "A signed record of what went into a build and what came out: the fields worth recording, why a bare signature is weak, and the standard formats used today."
topics: ["provenance", "code signing", "in-toto", "SLSA"]
takeaways:
  - "Binary provenance is a signed record of how an artifact was made, answering which source a deployed binary came from."
  - "Record the signature, the output hash, the source (repository plus commit hash) and the dependencies."
  - "The more the builder validates, like compiler flags, the less the verifier must check later."
  - "Use shared formats: in-toto attestations, SLSA provenance, Sigstore keyless signing, or hosted attestations."
  - "Do not accept any valid signature; list the signers you accept and lock down or avoid long-lived signing keys."
---

## The question it answers

During an incident you see that something was deployed at 14:02. Was that deployment part of the problem? Reverse engineering the binary is far too slow. Reading the source is fast, but only if you know **which source** the binary came from.

**Binary provenance** answers that. Every build writes a record of how an artifact was made: the inputs, the steps, and who did it. You need it for investigations, and you need it for the deployment policies in the next module.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="A build takes a source commit, dependencies, and a command with its environment. The builder produces two things: the artifact, and a signed provenance record. The provenance names the artifact by its hash, so the two cannot be mixed up.">
    <defs><marker id="pv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 32L260 78" marker-end="url(#pv-head)" />
    <path class="edge" d="M171 92H260" marker-end="url(#pv-head)" />
    <path class="edge" d="M171 152L260 106" marker-end="url(#pv-head)" />
    <path class="edge" d="M410 80L520 50" marker-end="url(#pv-head)" />
    <path class="edge" d="M410 104L520 146" marker-end="url(#pv-head)" />
    <path class="edge" d="M639 74V124" marker-end="url(#pv-head)" />
    <text class="edge-label" x="698" y="104">same hash</text>
    <g class="node node--muted"><rect x="1" y="10" width="170" height="44" rx="8" /><text x="86" y="32">source commit</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="170" height="44" rx="8" /><text x="86" y="92">dependencies</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="170" height="44" rx="8" /><text x="86" y="152">command, env</text></g>
    <g class="node node--proc"><rect x="260" y="70" width="150" height="44" rx="8" /><text x="335" y="92">builder</text></g>
    <g class="node node--ok"><rect x="520" y="30" width="238" height="44" rx="8" /><text x="639" y="52">artifact</text></g>
    <g class="node node--call"><rect x="520" y="124" width="238" height="44" rx="8" /><text x="639" y="146">signed provenance</text></g>
  </svg>
  <figcaption>The record is produced by the builder, not by the person who asked for the build, and it names the artifact by hash</figcaption>
</figure>

## What to record

| Field | Content | Required? |
|---|---|---|
| authenticity | a signature by the builder over everything below, which also proves integrity | yes |
| outputs | what was produced, identified by a cryptographic hash of the content | yes |
| sources | the main input, such as a repository URL plus the commit hash | usually |
| dependencies | everything else the build used: libraries, compiler, build tools | usually |
| command | what started the build, ideally in a form a program can read | if not implied |
| environment | architecture, variables, anything needed to reproduce it | helpful |
| input metadata | for instance the commit time, if a later policy uses it | optional |
| versioning | build time and a format version, so old records can be refused | helpful |
| debug info | which machine ran it; not security relevant | optional |

Record both an **identifier** (a URI: used to check authenticity, such as "this came from our repository") and a **version** (a hash: used for analysis and reproducing the build).

> **Note:** know the attack surface. Whatever the build system does not check, and the reviewed source does not fix, must be checked later by the verifier. If a user can pass arbitrary compiler flags, a flag like `-D` can redefine symbols and change what the program does, so the verifier has to inspect the flags too. The same goes for a user-chosen compiler. The more the builder validates itself, the better.

## Formats you will meet today

The book suggested a signed JSON token and pointed to the Debian build-info format. Since then the industry has converged on shared formats:

- **in-toto attestations**: a statement that says "this subject (an artifact and its digest) has this predicate (a claim)". The claim can be provenance, a test result, a vulnerability scan or an SBOM.
- **SLSA provenance**: a predicate type for in-toto statements with a fixed set of fields for the builder, the inputs and the build parameters. It also comes with levels that grade how much you can trust the build platform (see [SLSA & provenance]({{ site.baseurl }}{% link _ctr/12-02-slsa-provenance.md %}), which also shows a full example).
- **Sigstore**: signing without long-lived keys, using short-lived certificates tied to an identity such as a CI workflow, plus a public transparency log ([Sigstore, in-toto, TUF]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %})).
- Hosted platforms now generate this for you: GitHub artifact attestations, GitLab and Google Cloud Build provenance, Tekton Chains. You can still build your own, but then you own the signing problem.

A bare signature counts as the simplest provenance. That is why a good verifier asks what the signature **means**, not only whether it is valid.

## Code signing, used with care

Signing "increases trust", but only as far as the key is protected and the accepted signers are limited. A rule like "any valid Windows code signature is fine" can be defeated by buying or stealing a certificate for a few hundred to a few thousand dollars. To get real value:

1. **List the signers you accept** explicitly; do not accept "anyone with a certificate".
2. **Lock down the keys.** Prefer a key service where only the build system can ask for signatures, or keyless signing where there is no key to steal.
3. **Harden the place where signing happens**, so an attacker cannot ask it to sign their file.
4. **Treat obtaining a signature as a deployment** and apply this section's controls to it.

> **Key idea:** make every build emit a signed record of its inputs, steps and output hash. Then "what is this binary?" has a trustworthy answer, and a policy can check it automatically.
