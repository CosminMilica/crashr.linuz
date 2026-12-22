---
title: "Verifiable builds"
order: 5
level: deploying-code
summary: "What makes a build's provenance trustworthy: three verification architectures, hermetic versus reproducible versus verifiable, and a builder that keeps untrusted build steps away from the signing identity."
topics: ["verifiable builds", "hermetic", "reproducible builds", "privilege separation"]
takeaways:
  - "A verifiable build is one whose provenance you can trust; a compromised builder can write any provenance."
  - "Most organizations trust a build service that signs; rebuilding yourself is too slow at deploy time."
  - "Hermetic means every input is pinned, reproducible means identical bits, and reproducible almost always needs hermetic."
  - "CI runs user-defined steps, which is remote code execution by design, so keep those steps away from the signing key."
  - "A small orchestrator fetches declared inputs and signs, while a sandbox with no keys or network runs the build."
---

## Provenance is only as good as the builder

A provenance record that a compromised builder can write says whatever the attacker wants. A build is **verifiable** when you can trust the provenance it produced. How much trust you need depends on your threat model. Typical requirements:

- a compromised developer workstation cannot change provenance or output;
- nobody can alter provenance or artifacts without detection;
- one build cannot affect another, in parallel or in sequence;
- a build cannot claim false facts, such as the wrong commit;
- people who are not administrators cannot add build steps that break the rules above;
- source snapshots are kept for some months for investigations;
- the build is reproducible (optional, but useful for independent checks).

## Three ways to trust a build

| Architecture | How the verifier gains trust | Strength | Limit |
|---|---|---|---|
| **trusted build service** | the service signs provenance with a key only it holds; verifier trusts the service | build once, no need for reproducibility; the common choice | the service is a high-value target |
| **rebuild it yourself** | the verifier fetches the source, repeats the build and compares the bits | trusts only yourself | far too slow for deploy-time decisions (builds take minutes, deploys need milliseconds); needs full reproducibility |
| **rebuilders with a quorum** | several independent parties rebuild and publish results; the verifier looks up the hash in N of them | no single party to trust; used by open-source distributions where no central authority fits | needs reproducible builds and infrastructure for the rebuilders |

Most organisations use the first. The third suits open-source distributions such as Debian, where no central authority is possible or wanted.

## Hermetic, reproducible, verifiable

These three words are often mixed up.

| Term | Meaning | Gives you |
|---|---|---|
| **hermetic** | every input (source, compiler, tools, libraries) is declared up front and pinned to an exact version or hash | analysis of inputs for vulnerabilities and licences, integrity of third-party imports, safe emergency patches without unrelated changes |
| **reproducible** | the same inputs always give bit-identical outputs | independent checks, early detection of hidden inputs, better caching |
| **verifiable** | you can trust the provenance of an artifact | the property you actually want |

Reproducible almost always needs hermetic, but not the other way around: a build that pulls "latest" of a dependency is reproducible only if two runs happen close together, and it is not hermetic. Reproducibility often fails for ordinary reasons such as timestamps, file ordering and absolute paths, and the Reproducible Builds project documents the fixes. [Hermetic builds]({{ site.baseurl }}{% link _cicd/04-03-hermetic-builds.md %}) covers pinning and hashing in practice, and [SLSA & provenance]({{ site.baseurl }}{% link _ctr/12-02-slsa-provenance.md %}) ends with a short note on rebuilding.

## Keep untrusted steps away from the keys

Most CI systems take a request, fetch inputs, run the build and store the result. Adding a signature at the end gives a small organisation a decent start. Two risks remain as you grow.

**Untrusted inputs.** CI lets users define what runs: a pipeline file, a Makefile, a build script. That is remote code execution by design. A malicious step in a privileged environment can steal the signing key, write false provenance, poison the state used by later builds or tamper with a parallel build. Even without user-defined steps, compilers are complex and have bugs of their own.

**Unauthenticated inputs.** If a dependency is fetched over plain HTTP, an attacker on the path can swap it. If it is fetched unpinned, whoever controls the source of that name controls your build.

The cure for the first is **privilege separation**; for the second, **hermetic inputs**:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="A request goes to a trusted orchestrator. The orchestrator fetches the pinned inputs and hands them to an isolated sandbox that runs the user-defined build steps and has no keys. The sandbox returns the artifact. The orchestrator then writes the provenance, signs it and publishes both.">
    <defs><marker id="vb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 38H170" marker-end="url(#vb-head)" />
    <path class="edge" d="M330 28H410" marker-end="url(#vb-head)" />
    <path class="edge" d="M410 52H330" marker-end="url(#vb-head)" />
    <path class="edge" d="M250 66V130" marker-end="url(#vb-head)" />
    <path class="edge" d="M495 66V130" marker-end="url(#vb-head)" />
    <text class="edge-label" x="370" y="18">inputs</text>
    <text class="edge-label" x="370" y="74">output</text>
    <g class="node node--muted"><rect x="1" y="13" width="120" height="50" rx="8" /><text x="61" y="38">request</text></g>
    <g class="node node--proc"><rect x="170" y="5" width="160" height="62" rx="8" /><text x="250" y="25">orchestrator</text><text x="250" y="47">holds the key</text></g>
    <g class="node node--call"><rect x="410" y="5" width="170" height="62" rx="8" /><text x="495" y="25">sandbox</text><text x="495" y="47">user build steps</text></g>
    <g class="node node--ok"><rect x="170" y="130" width="160" height="50" rx="8" /><text x="250" y="155">sign, publish</text></g>
    <g class="node node--muted"><rect x="410" y="130" width="250" height="50" rx="8" /><text x="535" y="155">no keys, no extra network</text></g>
  </svg>
  <figcaption>The part that runs other people's commands never touches the signing identity, and the part with the identity never runs their commands</figcaption>
</figure>

- The **orchestrator** sets up a known-good state, fetches the declared inputs, starts the build, and creates the signed provenance after it finishes.
- The **sandbox** (a container, a microVM or a separate machine) runs all user-defined steps. It gets no signing key and no other special rights, and it should not reach the network, so it cannot fetch anything that is not in the provenance.
- Declare **all inputs up front**, and let only the orchestrator fetch them. Then the inputs listed in the provenance are really the ones that were used.

> **Note:** the identity does not have to be a key sitting on disk. Hosted CI can issue each job a short-lived signed token naming the repository, workflow and commit, and keyless signing builds on it. The builder platform has to protect that mechanism, which is what the higher SLSA build levels measure. See [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) and [Integrity & visibility]({{ site.baseurl }}{% link _cicd/16-06-integrity-and-visibility.md %}).

Third-party code gets the same treatment. How much to review depends on how far you trust the maintainers, the repository and the way the code reaches you, but the rigour should match your own code. Always watch dependencies for vulnerability reports and patch quickly ([Third parties]({{ site.baseurl }}{% link _cicd/16-05-third-party-and-pinning.md %})).

> **Key idea:** a verifiable build is one whose provenance you can trust. Pin all inputs, keep user-defined steps in a sandbox without keys, let a small trusted orchestrator sign, and add reproducibility if you want independent confirmation.
