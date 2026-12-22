---
title: "The chain"
order: 1
level: supply-chain
summary: "The path from a developer's keyboard to a running Pod as a map with attack points, who the attackers are, and one attack walked through step by step."
topics: ["supply chain", "attack points", "trust", "threat model"]
takeaways:
  - "You trust whatever you consume, so whoever can change a dependency, build step or base image can run code in your cluster."
  - "The chain runs source, dependencies, build, registry, admission and add-ons, and each stage has its own typical attack."
  - "One compromised library or build system reaches thousands of victims, who install it themselves, signed and on schedule."
  - "In the example attack, dependency confusion leads to stolen CI secrets and an overwritten base image, with no Kubernetes bug."
  - "Hardening the cluster does not help against code you invited in, so check evidence before anything runs."
---

## What the chain is

Your cluster runs code that you did not write: the base image, the language runtime, hundreds of libraries, the Helm charts, the operators, the CI actions that built it all. The **software supply chain** is every step and every party that touches that code between its author's editor and your node. The rule that makes it dangerous is simple: **you trust whatever you consume, so whoever can change it can run code in your cluster.**

The earlier sections of this course already covered single links: scanning and registries in the Images section, and pinning and signing basics in [Provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}). This section looks at the whole chain, at how attackers move along it, and at the tools that give you evidence at each step. The high-level story (SolarWinds, SBOMs, SLSA, Sigstore) is in [DevSecOps]({{ site.baseurl }}{% link _sec/27-06-devsecops.md %}); here we go deeper and more practical.

## The map

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 196" role="img" aria-label="Six stages from left to right: source, dependencies, build, registry, admission, cluster. Each stage has an amber box above it naming a typical attack: bad commit, typosquat, rigged CI, tag swap, no verify, bad chart. Arrows connect the stages. A grey box below spans the stages and says evidence should travel with the artifact: signatures, provenance, SBOM.">
    <defs><marker id="chain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 92H129" marker-end="url(#chain-head)" />
    <path class="edge" d="M241 92H259" marker-end="url(#chain-head)" />
    <path class="edge" d="M371 92H389" marker-end="url(#chain-head)" />
    <path class="edge" d="M501 92H519" marker-end="url(#chain-head)" />
    <path class="edge" d="M631 92H649" marker-end="url(#chain-head)" />
    <path class="edge" d="M56 44V68" marker-end="url(#chain-head)" />
    <path class="edge" d="M186 44V68" marker-end="url(#chain-head)" />
    <path class="edge" d="M316 44V68" marker-end="url(#chain-head)" />
    <path class="edge" d="M446 44V68" marker-end="url(#chain-head)" />
    <path class="edge" d="M576 44V68" marker-end="url(#chain-head)" />
    <path class="edge" d="M706 44V68" marker-end="url(#chain-head)" />
    <g class="node node--call"><rect x="1" y="2" width="110" height="40" rx="8" /><text x="56" y="22">bad commit</text></g>
    <g class="node node--call"><rect x="131" y="2" width="110" height="40" rx="8" /><text x="186" y="22">typosquat</text></g>
    <g class="node node--call"><rect x="261" y="2" width="110" height="40" rx="8" /><text x="316" y="22">rigged CI</text></g>
    <g class="node node--call"><rect x="391" y="2" width="110" height="40" rx="8" /><text x="446" y="22">tag swap</text></g>
    <g class="node node--call"><rect x="521" y="2" width="110" height="40" rx="8" /><text x="576" y="22">no verify</text></g>
    <g class="node node--call"><rect x="651" y="2" width="110" height="40" rx="8" /><text x="706" y="22">bad chart</text></g>
    <g class="node node--proc"><rect x="1" y="70" width="110" height="44" rx="8" /><text x="56" y="92">source</text></g>
    <g class="node node--proc"><rect x="131" y="70" width="110" height="44" rx="8" /><text x="186" y="92">deps</text></g>
    <g class="node node--proc"><rect x="261" y="70" width="110" height="44" rx="8" /><text x="316" y="92">build</text></g>
    <g class="node node--proc"><rect x="391" y="70" width="110" height="44" rx="8" /><text x="446" y="92">registry</text></g>
    <g class="node node--proc"><rect x="521" y="70" width="110" height="44" rx="8" /><text x="576" y="92">admission</text></g>
    <g class="node node--proc"><rect x="651" y="70" width="110" height="44" rx="8" /><text x="706" y="92">cluster</text></g>
    <g class="node node--muted"><rect x="1" y="142" width="760" height="44" rx="8" /><text x="381" y="164">evidence travels with the artifact: signature, provenance, SBOM</text></g>
  </svg>
  <figcaption>Every stage has its own typical attack; evidence collected at one stage is checked at a later one</figcaption>
</figure>

| Stage | Who controls it | Typical attack | Where you will find the defence |
|---|---|---|---|
| Source | your developers, the Git host | stolen account, malicious pull request, unsigned or forged commit | branch protection, review, signed commits |
| Dependencies | strangers, registries (npm, PyPI, Go modules, Maven) | typosquatting, dependency confusion, a maintainer turned hostile | lockfiles, mirrors, review of new packages |
| Build | your CI, its plugins and actions | stolen CI secrets, poisoned action, tampered build step | hardened builder, SLSA, pinned actions |
| Registry | your platform team | pushing over a tag, stolen push credentials | digests, immutable tags, signatures |
| Admission | the cluster | no check at all, a check that only looks at the registry name | signature and attestation verification |
| Cluster add-ons | upstream charts, operators, Terraform modules | a chart that installs a privileged DaemonSet | review, pin, verify |

Also count the **base image** (a dependency of every image you build) and the **tools** that sit next to your code: the scanner, the linter, the deployment bot.

## Who attacks, and why

| Attacker | Aim | Method |
|---|---|---|
| Opportunist | crypto mining, botnets | a malicious package that runs at install time and phones home |
| Targeted criminal | one company's data or money | compromise a vendor or an internal build user |
| State actor | many high-value victims at once | tamper with a widely used product at its source (SUNBURST, xz) |
| Insider | sabotage or theft | commit rights and knowledge of how review works |

The economics favour attackers: one compromised library or build system reaches thousands of victims, and the victims install it themselves, signed and on schedule.

## One attack, step by step

A generic attacker wants a foothold inside a company's Kubernetes cluster. The cluster has a strong boundary (private API, network policies), so they go around it.

1. **Recon.** The company's public repositories show a `Dockerfile`, a CI workflow file and a `package.json`. The Dockerfile uses `FROM node:latest`, the workflow uses `some-org/setup-tool@v2` (a tag), and an internal package name appears in a lockfile.
2. **Foothold in a dependency.** The attacker registers that internal package name on the public registry with a very high version number. The next CI run without a registry scope installs the public one: **dependency confusion**.
3. **Code runs in CI.** The package has an install hook. It reads environment variables in the build job: a registry password and a cloud role token.
4. **Pivot.** With the registry password the attacker pushes a new image over the `latest` tag of an internal base image. Other pipelines rebuild on it.
5. **Persistence.** The new base image contains a small agent. Every service built on it now carries it, and nobody sees a change in source code.
6. **Payoff.** The agent runs in production Pods. It reads the Pod's service-account token and calls out to the attacker. The cluster boundary was never attacked.

Each step could have been stopped by one control in this section: scoped registries (step 2), no long-lived secrets in CI (step 3), digests and immutable tags (step 4), signature and provenance checks at admission (steps 4 to 5), and egress control plus runtime detection (step 6; see the Network and Detection sections).

> **Note:** nothing above needed a vulnerability in Kubernetes. Hardening the cluster does not help against code you invited in.

> **Key idea:** the supply chain is a chain of trust decisions, from source to running Pod; an attacker needs to break only one link, so you need evidence at several of them and a check before anything runs.
