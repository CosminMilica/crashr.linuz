---
title: "Attack surface"
order: 1
level: pipeline-threats
summary: "Why attackers go after the pipeline, the OWASP Top 10 CI/CD risks as one map, and the question that finds most of them: who can run code here?"
topics: ["OWASP CI/CD Top 10", "threat model", "attack surface"]
takeaways:
  - "A pipeline holds powers and runs other people's code, so code that runs in a job inherits its powers."
  - "Codecov and tj-actions show that a tool or tag you trust can change under you."
  - "OWASP names ten CI/CD risks; SEC-1 to SEC-5 are flow control, identity, dependencies, poisoned execution and access."
  - "Ask who can change what the job runs, what it can reach, and who can get past the gates."
  - "Write a table of entry point, who controls it, and what it can reach; outsider control plus wide reach is a finding."
---

## Why the pipeline

A pipeline moves code from a laptop to production with almost no human in the loop. That is its job, and it is also why attackers like it. The pipeline **holds powers** (read the source, push images, deploy, call the cloud) and it **runs code that other people wrote** (pull requests, dependencies, third-party actions). An attacker who gets code to run in a job inherits every power the job has, without breaking into production at all.

Two earlier modules already tell this story from the container side. [The chain]({{ site.baseurl }}{% link _ctr/12-01-the-chain.md %}) maps the whole path from keyboard to Pod, and [CI & infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}) gives a short hardening checklist. This section goes deeper into the *attacks*: how each one works, what the vulnerable pipeline looks like and what the fixed one looks like. The next section, Securing pipelines, is the full defence.

Real cases show that the victims often changed nothing:

| Case | What happened | Lesson |
|---|---|---|
| Codecov, 2021 | the script that CI jobs downloaded and ran to upload coverage was modified; it sent the job's environment variables to the attacker | a tool you run in the job gets all the job's secrets |
| tj-actions/changed-files, 2025 | a widely used GitHub Action was compromised and its version tags were moved to malicious code that printed secrets into the build logs | a tag is not a version; whatever you reference can change under you |

## The OWASP Top 10 CI/CD risks

The OWASP project (2022) names ten risks. It is still the best common vocabulary, because it describes **how attackers move**, not a list of products. Risks 1 to 5 are this section; 6 to 10 are the next one.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 350" role="img" aria-label="A row of five stages: developer, source control, CI, registry, production, joined by arrows. Above source control an amber box lists risks 1 and 2, flow control and identity. Above CI an amber box lists risks 4 and 5, poisoned pipeline execution and pipeline access. Below CI an amber box lists risk 3, dependency chain abuse, with an arrow up into CI. A grey box at the bottom right lists risks 6 to 10, covered in the next section.">
    <defs><marker id="ovw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="130" width="128" height="44" rx="8" /><text x="64" y="152">developer</text></g>
    <g class="node node--proc"><rect x="158" y="130" width="128" height="44" rx="8" /><text x="222" y="152">SCM</text></g>
    <g class="node node--proc"><rect x="316" y="130" width="128" height="44" rx="8" /><text x="380" y="152">CI</text></g>
    <g class="node node--proc"><rect x="474" y="130" width="128" height="44" rx="8" /><text x="538" y="152">registry</text></g>
    <g class="node node--proc"><rect x="632" y="130" width="128" height="44" rx="8" /><text x="696" y="152">production</text></g>
    <path class="edge" d="M128 152 L158 152" marker-end="url(#ovw-head)" />
    <path class="edge" d="M286 152 L316 152" marker-end="url(#ovw-head)" />
    <path class="edge" d="M444 152 L474 152" marker-end="url(#ovw-head)" />
    <path class="edge" d="M602 152 L632 152" marker-end="url(#ovw-head)" />
    <g class="node node--call"><rect x="149" y="24" width="146" height="56" rx="8" /><text x="222" y="42.5">SEC-1 flow</text><text x="222" y="61.5">SEC-2 identity</text></g>
    <g class="node node--call"><rect x="307" y="24" width="146" height="56" rx="8" /><text x="380" y="42.5">SEC-4 poisoned</text><text x="380" y="61.5">SEC-5 access</text></g>
    <path class="edge" d="M222 80 L222 130" marker-end="url(#ovw-head)" />
    <path class="edge" d="M380 80 L380 130" marker-end="url(#ovw-head)" />
    <g class="node node--call"><rect x="307" y="240" width="146" height="44" rx="8" /><text x="380" y="262">SEC-3 packages</text></g>
    <path class="edge" d="M380 240 L380 174" marker-end="url(#ovw-head)" />
    <g class="node node--muted"><rect x="0" y="296" width="760" height="40" rx="8" /><text x="380" y="316">SEC-6 credentials  SEC-7 config  SEC-8 3rd party  SEC-9 artifacts  SEC-10 logs</text></g>
  </svg>
  <figcaption>Where the first five risks attach to the delivery path</figcaption>
</figure>

| ID | Risk | In one sentence |
|---|---|---|
| SEC-1 | Insufficient flow control | one person or bot can push code to production alone |
| SEC-2 | Inadequate identity and access management | too many identities, too much permission, never cleaned up |
| SEC-3 | Dependency chain abuse | the build fetches a malicious package |
| SEC-4 | Poisoned pipeline execution (PPE) | an attacker changes what the pipeline runs, without touching the CI system |
| SEC-5 | Insufficient pipeline-based access controls (PBAC) | a job can reach far more than it needs |
| SEC-6 | Insufficient credential hygiene | secrets in code, logs, images and long-lived tokens |
| SEC-7 | Insecure system configuration | unpatched, default-setting CI and SCM servers |
| SEC-8 | Ungoverned third-party services | integrations and apps nobody reviewed |
| SEC-9 | Improper artifact integrity validation | nobody checks that the artifact is the one the build made |
| SEC-10 | Insufficient logging and visibility | an attack that nobody can see or reconstruct |

## Who can run code here?

You do not need to memorise the list. One question finds most of the problems:

1. **Who can change what the job runs?** The workflow file, scripts it calls, the Makefile, test config, the actions it uses, the packages it installs.
2. **What can the job reach when that code runs?** Secrets, a write token, cloud roles, the network, the runner host.
3. **Who or what can get past the gates?** Review, approval, branch rules, automation with its own token.

Write the answers for each pipeline you own as a table: three columns: *entry point*, *who controls it*, *what it can reach*. Every row where an outsider or an unreviewed change controls the entry and the reach is large is a finding. The rest of this section is those rows, one risk at a time.

> **Note:** the OWASP list is from 2022 and the details move: GitHub and GitLab keep adding settings, and attackers keep finding new paths such as install scripts in packages and compromised actions. Use it as a frame, and check the platform's current documentation for the exact setting.

> **Key idea:** a pipeline is a machine that runs somebody's code with powerful credentials, so for every pipeline ask who can change the code it runs and what that code can reach; the ten OWASP risks are the usual answers.
