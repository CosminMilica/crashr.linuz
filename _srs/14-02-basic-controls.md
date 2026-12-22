---
title: "Basic controls"
order: 2
level: deploying-code
summary: "Mandatory review, automation, checking the artifact rather than the person, configuration as code and no secrets in the repository: the controls every team can adopt first."
topics: ["code review", "automation", "configuration as code", "secrets"]
takeaways:
  - "Code review is multi-party authorization for source; enforce it in the platform and pair it with tests and static analysis."
  - "Move build, test and deploy to scripted automation; a human may start a build but not change what it does."
  - "Production should check what is deployed, such as images signed by CI, not only who pressed deploy."
  - "Treat configuration as code: version control, review, tests, deploy from the repository and log manual overrides."
  - "Keep secrets out of the repo, fetched by services at runtime, and prefer short-lived credentials."
---

## Four controls, one picture

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 194" role="img" aria-label="A change goes through review, then an automated builder, then the registry, then production. A build made on a laptop tries to reach production directly and is refused because it has no proof.">
    <defs><marker id="bc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M125 45H160" marker-end="url(#bc-head)" />
    <path class="edge" d="M284 45H319" marker-end="url(#bc-head)" />
    <path class="edge" d="M443 45H478" marker-end="url(#bc-head)" />
    <path class="edge" d="M602 45H637" marker-end="url(#bc-head)" />
    <path class="edge" d="M443 155H699V70" marker-end="url(#bc-head)" />
    <text class="edge-label" x="570" y="143">refused: no proof</text>
    <g class="node node--muted"><rect x="1" y="20" width="124" height="50" rx="8" /><text x="63" y="45">change</text></g>
    <g class="node node--proc"><rect x="160" y="20" width="124" height="50" rx="8" /><text x="222" y="45">review</text></g>
    <g class="node node--proc"><rect x="319" y="20" width="124" height="50" rx="8" /><text x="381" y="45">builder</text></g>
    <g class="node node--muted"><rect x="478" y="20" width="124" height="50" rx="8" /><text x="540" y="45">registry</text></g>
    <g class="node node--ok"><rect x="637" y="20" width="124" height="50" rx="8" /><text x="699" y="45">production</text></g>
    <g class="node node--call"><rect x="319" y="130" width="124" height="50" rx="8" /><text x="381" y="155">laptop build</text></g>
  </svg>
  <figcaption>Production accepts only what came through the lit path. Controls on the path mean little if a side door is open</figcaption>
</figure>

## Require code review

A second person reads every change before it merges. That helps reliability (fewer mistakes, shared knowledge) and security: review is **multi-party authorization** for code, because nobody can change production source alone.

Three rules make it real:

- **Mandatory.** An attacker is not stopped by a review they can skip. Enforce it in the platform (required approvals and protected branches), not by habit. [Owners & rules]({{ site.baseurl }}{% link _cicd/03-05-owners-and-rules.md %}) and [Flow control]({{ site.baseurl }}{% link _cicd/15-02-flow-control.md %}) show the settings.
- **Thorough.** The reviewer must understand the change and ask when they do not. Otherwise review decays into rubber-stamping.
- **One layer of several.** Reviewers miss subtle bugs and can be fooled by a patient attacker: the 2024 xz backdoor came from a long-trusted maintainer, not from a stranger's pull request. Pair review with tests, fuzzing and static analysis from the Testing code section.

Review also does not stop collusion, or an attacker who controls two accounts. That is a known limit; write it in the threat table.

## Rely on automation

If engineers build "production" binaries on their laptops, they can build from the wrong commit, include uncommitted edits, or have their laptop compromised and the binary replaced. Move build, test and deploy to automated systems:

1. **Script every step**, so humans and machines run the same commands.
2. **Review changes to the pipeline itself**: its configuration is code (see below).
3. **Lock the automation down**. Find every way an administrator could change something without review, such as editing the CI job in the web UI, or logging in to the build host over SSH, and close it or require a second approver.

A human may *start* a build or deploy. They must not be able to change what it does.

## Verify the artifact, not just the person

Checking who pressed "deploy" is not enough: that person can be wrong or compromised. The production side must check **what** is being deployed and demand proof that the automated steps happened. Humans must not be able to skip them, unless some other control watches the exception.

In practice: configure the cluster or runtime to accept only images signed by your CI system, and alert when someone uses an emergency override. The later modules replace "signed by CI" with something stronger, but even this simple form closes the "deploy straight to production" door.

> **Note:** this still assumes that CI builds only the right sources and that only CI can use the signing key. The Provenance module shows how to stop relying on those assumptions.

## Treat configuration as code

A flag, a bucket policy or a backend address can hurt you as much as a bug. A frontend pointed at a test backend is a security and reliability incident without a single line of code changing. So configuration gets the same controls:

| Practice | Why |
|---|---|
| keep it in version control | you can diff, blame and roll back |
| review every change | same multi-party gate as code |
| test it | validate schema and policy in CI |
| deploy only from the repository | nobody edits live state by hand |
| log and audit manual overrides | emergencies happen, but they must be visible |

This is where GitOps controllers such as Argo CD and Flux fit: they apply what is in the repository and flag drift. Cloud resource policies count as configuration too: if only the pipeline may change bucket permissions, a stolen human login cannot open a bucket. [Config & environments]({{ site.baseurl }}{% link _cicd/13-05-config-and-environments.md %}) covers rollout of configuration; here the point is the cultural step. Many teams will never build from a dirty working tree but will gladly hot-edit a config value.

## No secrets in the repository

Services need passwords, keys and tokens, and your whole scheme depends on them staying secret.

- Never commit them or bake them into source or images. Use secret scanning to catch mistakes.
- Keep them in a secret manager or encrypt them with a key service, and let *services* fetch them at runtime.
- Do not give humans standing access to application secrets. If a person needs a secret, it is probably a human credential and should be a separate one.
- Prefer short-lived credentials over stored ones. A CI job can trade a signed token for temporary cloud access ([OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}), [Credentials]({{ site.baseurl }}{% link _cicd/16-01-credentials.md %})).

> **Key idea:** make review mandatory, make machines do the build and deploy, make production check the artifact rather than the person, and treat configuration and pipeline settings exactly like code.
