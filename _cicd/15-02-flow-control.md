---
title: "Flow control"
order: 2
level: pipeline-threats
summary: "SEC-1: how one stolen account or one bot pushes unreviewed code to production, and the source control settings that put a second pair of eyes on every path."
topics: ["flow control", "branch protection", "SCM hardening"]
takeaways:
  - "No single person or program should be able to send code to production alone."
  - "Bypasses: direct push, auto-merge abuse, a pipeline that approves, a rogue artifact, hand changes in production."
  - "Protect branches with no bypass list, require reviews the author and bots cannot satisfy, and use CODEOWNERS."
  - "Protect `.github/workflows/` and deploy scripts like production; whoever edits them controls the job."
  - "Put the deploy secret in an environment with required reviewers and `main` only, not a repository secret."
---

## One hand on the lever

Flow control is the rule that **no single person or program can send code to production alone**. If one stolen token, one rushed admin or one auto-merge rule can ship a change, the review, the tests and the approval steps are decoration.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="Six boxes in a row: attacker with a token, a teal gate of review and checks, main branch, pipeline, a teal gate of approval, production. A long amber arrow leaps over the first gate from the attacker straight to main, labelled direct push, bypass list, auto-merge. A second amber arrow leaps over the approval gate from the pipeline to production.">
    <defs><marker id="flc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="100" width="104" height="50" rx="8" /><text x="52" y="115.5">attacker</text><text x="52" y="134.5">+ token</text></g>
    <g class="node node--ok"><rect x="131" y="100" width="104" height="50" rx="8" /><text x="183" y="115.5">review +</text><text x="183" y="134.5">checks</text></g>
    <g class="node node--proc"><rect x="262" y="100" width="104" height="50" rx="8" /><text x="314" y="125">main</text></g>
    <g class="node node--proc"><rect x="393" y="100" width="104" height="50" rx="8" /><text x="445" y="125">pipeline</text></g>
    <g class="node node--ok"><rect x="524" y="100" width="104" height="50" rx="8" /><text x="576" y="125">approval</text></g>
    <g class="node node--proc"><rect x="655" y="100" width="104" height="50" rx="8" /><text x="707" y="125">production</text></g>
    <path class="edge" d="M104 125 L131 125" marker-end="url(#flc-head)" />
    <path class="edge" d="M235 125 L262 125" marker-end="url(#flc-head)" />
    <path class="edge" d="M366 125 L393 125" marker-end="url(#flc-head)" />
    <path class="edge" d="M497 125 L524 125" marker-end="url(#flc-head)" />
    <path class="edge" d="M628 125 L655 125" marker-end="url(#flc-head)" />
    <path class="edge" d="M52 100 L52 50 L314 50 L314 100" marker-end="url(#flc-head)" />
    <text class="edge-label" x="183" y="38">direct push, bypass list, auto-merge</text>
    <path class="edge" d="M445 150 L445 185 L707 185 L707 150" marker-end="url(#flc-head)" />
    <text class="edge-label" x="576" y="178">artifact upload, no approval</text>
  </svg>
  <figcaption>A gate only counts if no path goes around it</figcaption>
</figure>

The OWASP text lists the usual ways around a gate. Each one is a path in the picture above that does not go through the teal boxes.

| Bypass | How it happens |
|---|---|
| Direct push | the branch is not protected, or an admin or a bot is on the bypass list |
| Auto-merge abuse | a rule merges "safe" pull requests, and the check for "safe" can be tricked (Homebrew, 2021, merged a change that nobody reviewed this way) |
| A pipeline that approves | a workflow with a write token that can approve or merge pull requests |
| Rogue artifact | someone uploads a package or image to the registry and the deploy pipeline picks it up because the name looks right |
| Back door to production | an engineer changes a function or a cluster by hand, outside the pipeline |
| Utility library | a shared library is pushed to directly, and many services deploy it |

## Source control settings

The OWASP cheat sheet's "Secure SCM Configuration" list is mostly settings you switch on once. Names differ per platform; the idea does not.

| Control | GitHub | GitLab | Why |
|---|---|---|---|
| Protected default and release branches | repository **ruleset** or branch protection | protected branches | no direct pushes, no force pushes, no deletes |
| Review before merge | require approving reviews; dismiss stale approvals on new commits | merge request approvals; prevent approval by the author | the author cannot approve alone |
| Checks before merge | required status checks, branch must be up to date | pipelines must succeed | tests are a gate, not a hint |
| Owners for sensitive paths | `CODEOWNERS`, "require review from code owners" | code owners | workflow files, deploy config and infrastructure get a specialist reviewer |
| No bypass list | keep the list empty, or only break-glass accounts that alert | no "allowed to push" for roles | an exception is the attack path |
| Signed commits | require signed commits | push rules: reject unsigned commits | ties commits to a key (it proves *who*, not that the code is safe) |
| MFA and SSO | require for the organisation | require for the group | account takeover is the cheapest attack |
| Limit forks and visibility | restrict forking of private repos, restrict who can make a repo public | same at group level | code and secrets do not leave by accident |
| Automation permissions | turn off "allow Actions to create and approve pull requests" | no approval by service accounts | a pipeline must not approve its own output |

Two rules of thumb:

- **Protect the pipeline files like production.** `.github/workflows/`, `.gitlab-ci.yml`, deploy scripts and infrastructure code get an owner who must approve. An attacker who edits them controls the job (see the module on poisoned pipelines).
- **Auto-merge is code.** If you use it (a dependency bot merging patch updates after the checks pass, for example), limit it to the narrowest case, keep third-party code out of the rule, and do not exempt it from required checks.

Tools can audit these settings across many repositories: Legitify (named in the OWASP cheat sheet) and the OpenSSF Scorecard both report missing branch protection and review.

## A pipeline that has no gate

The worst case is a deploy that runs on every push to any branch, with a repository-wide secret. Anybody with write access, or a stolen token, ships by pushing a branch.

```yaml
{% raw %}# vulnerable: every branch deploys, secret is available to all workflows
on: push
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
      - run: ./deploy.sh
        env:
          DEPLOY_KEY: ${{ secrets.DEPLOY_KEY }}{% endraw %}
```

The fixed version limits the trigger, moves the secret into an **environment** with required reviewers and a branch restriction, and gives the token no more than it needs:

```yaml
{% raw %}on:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production        # required reviewers + only main may deploy
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v7.x.y
        with: { persist-credentials: false }
      - run: ./deploy.sh
        env:
          DEPLOY_KEY: ${{ secrets.DEPLOY_KEY }}   # environment secret, not a repository secret{% endraw %}
```

In GitLab CI the same fix is a job that only runs on the default branch and targets a **protected environment** (with a list of who may deploy), with the variable marked **protected** so that unprotected branches never receive it:

```yaml
deploy:
  stage: deploy
  environment: production
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
  script:
    - ./deploy.sh
```

> **Note:** the gate has to cover *every* path to production. Teams often lock the main branch and leave a manual "run pipeline" button or an unprotected deploy job open to everyone with write access. Walk each path from a token to production and count the approvals on it. Drift between what runs in production and what the pipeline built is the same gap seen from the other side; a GitOps controller that reconciles the cluster to the repository closes it (a separate course covers GitOps).

> **Key idea:** flow control means every path to production crosses a second pair of eyes or a protected environment: protected branches without a bypass list, reviews that the author and bots cannot satisfy alone, owners on the pipeline files, and deploys behind an approval.
