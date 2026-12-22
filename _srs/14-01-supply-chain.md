---
title: "The supply chain"
order: 1
level: deploying-code
summary: "Source, build, test and deploy as one chain, what counts as a deployment, and a threat model of benign insiders, malicious insiders and stolen accounts."
topics: ["supply chain", "threat model", "deployment", "insiders"]
takeaways:
  - "Deployment is a change to your system, so ask whether the code in production is the code you meant, provably."
  - "Config changes and publishing a package or image are deployments too and need the same care."
  - "A honest mistake and an attack look the same in the supply chain, so one set of controls covers both."
  - "Write your own threat list per stage (source, build, deploy) and map each row to a control; rows without one are your work list."
  - "SUNBURST was a build-system compromise: the product was built and signed as usual but contained a backdoor."
---

## Is the code in production the code you meant?

Earlier sections covered writing and testing code. None of that helps if what runs in production is something else: a binary built on a laptop, an old version, a debug flag left on. Deploying is a change to your system, so it can break reliability or security like any other change. This section is about the controls that make the answer to "is this the code we meant?" a provable yes.

Almost every organisation has some version of this chain:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="The software supply chain as four stages: source, build, test and deploy. Under each stage sits a typical threat. Source: a bug or backdoor gets merged. Build: a local build or a stolen signing key. Test: a backdoored tool or compiler. Deploy: a direct push or an old version.">
    <defs><marker id="sc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 27H200" marker-end="url(#sc-head)" />
    <path class="edge" d="M361 27H400" marker-end="url(#sc-head)" />
    <path class="edge" d="M561 27H600" marker-end="url(#sc-head)" />
    <path class="edge" d="M81 100V49" marker-end="url(#sc-head)" />
    <path class="edge" d="M281 100V49" marker-end="url(#sc-head)" />
    <path class="edge" d="M481 100V49" marker-end="url(#sc-head)" />
    <path class="edge" d="M681 100V49" marker-end="url(#sc-head)" />
    <g class="node node--proc"><rect x="1" y="5" width="160" height="44" rx="8" /><text x="81" y="27">source</text></g>
    <g class="node node--proc"><rect x="201" y="5" width="160" height="44" rx="8" /><text x="281" y="27">build</text></g>
    <g class="node node--proc"><rect x="401" y="5" width="160" height="44" rx="8" /><text x="481" y="27">test</text></g>
    <g class="node node--ok"><rect x="601" y="5" width="158" height="44" rx="8" /><text x="680" y="27">deploy</text></g>
    <g class="node node--call"><rect x="1" y="100" width="160" height="60" rx="8" /><text x="81" y="121">bug or backdoor</text><text x="81" y="143">merged</text></g>
    <g class="node node--call"><rect x="201" y="100" width="160" height="60" rx="8" /><text x="281" y="121">local build or</text><text x="281" y="143">stolen key</text></g>
    <g class="node node--call"><rect x="401" y="100" width="160" height="60" rx="8" /><text x="481" y="121">backdoored tool</text><text x="481" y="143">or compiler</text></g>
    <g class="node node--call"><rect x="601" y="100" width="158" height="60" rx="8" /><text x="680" y="121">direct push,</text><text x="680" y="143">old version</text></g>
  </svg>
  <figcaption>Four stages, each with its own way to go wrong. The rest of this section puts a proof or a gate at each one</figcaption>
</figure>

Two definitions keep the vocabulary small:

| Term | Meaning here |
|---|---|
| **build** | any step that turns input artifacts into output artifacts: compile, package, bake an image. A **test** is a build whose output is "pass" or "fail". An **artifact** is any file, package, commit or image |
| **deployment** | assigning an artifact to an environment: pushing a binary, changing a Kubernetes object, changing a database schema, publishing a package or image for others to use |

Note that configuration changes and publishing a package are deployments too. Anything that changes what runs, or what others will run, needs the same care.

## Who you defend against

The model in this section targets people inside the system, or attackers who look like them:

| Adversary | Example |
|---|---|
| **benign insider** | an engineer who builds from a working copy with uncommitted changes |
| **malicious insider** | someone who tries to get more access than their role allows |
| **external attacker with an insider's account** | a stolen laptop or session used to push a backdoored build |

The controls do not care about intent. A well-meaning mistake and an attack look the same in the supply chain, so one set of controls covers both. (The Adversaries section covers insider profiles in general; for the threats on a CI system itself, see [Attack surface]({{ site.baseurl }}{% link _cicd/15-01-attack-surface.md %}).)

## A threat list to tailor

Write your own list. This one is a good start:

| # | Threat | Stage |
|---|---|---|
| 1 | an engineer merges a change that adds a vulnerability by accident | source |
| 2 | an attacker merges a change that adds a backdoor | source |
| 3 | an engineer builds from a locally modified tree | build |
| 4 | a harmful configuration is deployed (debug mode in production) | deploy |
| 5 | a modified binary is deployed and steals credentials | deploy |
| 6 | someone changes the access rules of a cloud bucket by hand | deploy |
| 7 | the signing key is stolen | build |
| 8 | an old version with a known vulnerability is deployed | deploy |
| 9 | the CI system will build from any repository | build |
| 10 | a custom build script steals the signing key | build |
| 11 | the build uses a backdoored compiler or tool | build |

For each row, write down the control you have and where it falls short. Rows with no control, or a weak one, are your work list. The next modules cover rows 1 to 7 first (basic controls) and 8 to 11 afterwards (provenance and policy).

> **Note:** the SUNBURST attack on SolarWinds in 2020 is rows 10 and 11 in real life: the vendor's own build system was altered, so the product was built and signed as usual but contained a backdoor. The container course tells the story in [Sunburst lessons]({{ site.baseurl }}{% link _ctr/12-07-sunburst-lessons.md %}).

> **Key idea:** treat build and deployment as part of your attack surface. Name the adversaries (including honest mistakes), list how each could subvert source, build, test or deploy, and map every threat to a control.
