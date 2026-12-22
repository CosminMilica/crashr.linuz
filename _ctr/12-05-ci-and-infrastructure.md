---
title: "CI & infrastructure"
order: 5
level: supply-chain
summary: "Why the build pipeline is the richest target, how to harden CI (pinned actions, no stored secrets, least permissions), and the same care for charts, operators, Terraform modules and base images."
topics: ["CI/CD", "pin by SHA", "Helm", "Terraform modules"]
takeaways:
  - "CI holds your keys and ships with valid signatures, so a compromised pipeline lets attackers ship through you."
  - "Pin third-party actions by full commit SHA, since a tag like `@v4` can be re-pointed."
  - "Use read-only default permissions and OIDC short-lived tokens instead of stored cloud keys."
  - "Never put `github.event.*` text into a `run:` line; pass it through an environment variable."
  - "Treat Helm charts, operators, Terraform modules and base images as dependencies: pin, review the diff, verify."
---

## CI is the crown jewel

A CI system can read your source, holds the credentials to push images and often deploy, and runs code that comes from many people. Compromise it and the attacker does not need to break anything else: they **ship through you**, with valid signatures. SUNBURST was exactly this.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 222" role="img" aria-label="A CI job in the centre. Inputs from the left, shown in amber: pull request code, third-party actions and plugins, and dependencies. Outputs and powers to the right: cloud credentials, registry push rights, and deploy rights to the cluster. Anything that can run code in the job can use every power on the right.">
    <defs><marker id="ci-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 40H256V95H291" marker-end="url(#ci-head)" />
    <path class="edge" d="M221 110H291" marker-end="url(#ci-head)" />
    <path class="edge" d="M221 180H256V125H291" marker-end="url(#ci-head)" />
    <path class="edge" d="M471 110H541" marker-end="url(#ci-head)" />
    <path class="edge" d="M471 110H501V40H541" marker-end="url(#ci-head)" />
    <path class="edge" d="M471 110H501V180H541" marker-end="url(#ci-head)" />
    <g class="node node--call"><rect x="1" y="20" width="220" height="40" rx="8" /><text x="111" y="40">pull request code</text></g>
    <g class="node node--call"><rect x="1" y="90" width="220" height="40" rx="8" /><text x="111" y="110">actions, plugins</text></g>
    <g class="node node--call"><rect x="1" y="160" width="220" height="40" rx="8" /><text x="111" y="180">dependencies</text></g>
    <g class="node node--proc"><rect x="291" y="80" width="180" height="60" rx="8" /><text x="381" y="110">CI job</text></g>
    <g class="node node--muted"><rect x="541" y="20" width="218" height="40" rx="8" /><text x="650" y="40">cloud credentials</text></g>
    <g class="node node--muted"><rect x="541" y="90" width="218" height="40" rx="8" /><text x="650" y="110">registry push</text></g>
    <g class="node node--muted"><rect x="541" y="160" width="218" height="40" rx="8" /><text x="650" y="180">cluster deploy</text></g>
  </svg>
  <figcaption>Whatever runs inside the job inherits everything the job can reach</figcaption>
</figure>

Real cases: in 2021 the **Codecov** upload script was modified so that it sent the environment variables of every job that used it (tokens, keys) to the attacker. In 2025 the widely used GitHub Action **tj-actions/changed-files** was compromised and its version tags were moved to malicious code that printed runner secrets into build logs. In both, the victims had changed nothing.

## Hardening checklist (GitHub Actions words, same ideas elsewhere)

| Risk | Control |
|---|---|
| A tag like `@v4` can be re-pointed | **pin third-party actions by full commit SHA**; let Renovate or Dependabot update the pin with a comment holding the version |
| Over-wide token | set the workflow default to read-only and grant per job: `permissions: contents: read` |
| Long-lived cloud keys in secrets | use **OIDC**: the job gets a short-lived token (`id-token: write`) that the cloud trusts for that repo and branch only |
| Secrets for pull requests from forks | do not run untrusted code with secrets; be very careful with `pull_request_target`, which runs with secrets in the base repo's context, and never check out PR code in it |
| Script injection | never put `{% raw %}${{ github.event.* }}{% endraw %}` text (titles, branch names) into a `run:` line; pass it through an environment variable |
| One job does everything | separate build, publish and deploy; require a manual approval and a protected **environment** before deploy |
| Dirty, persistent runners | use **ephemeral** runners that are thrown away after one job; do not reuse self-hosted runners across trust levels |
| Free network access | limit egress from build jobs to the registries you use (a build that cannot call out cannot send secrets out) |
| Unreviewed workflow changes | require review for `.github/workflows/` (CODEOWNERS), and protect the main branch |

```
{% raw %}permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write           # for keyless signing and cloud OIDC
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>   # v4.x.y
        with: { persist-credentials: false }
      - name: Use the title safely
        env:
          TITLE: ${{ github.event.pull_request.title }}
        run: echo "$TITLE"{% endraw %}
```

> **Note:** pinning by SHA protects against a moved tag, but a pinned action can still contain a bug or be malicious on the day you pinned it. Prefer few, well-known actions, read what they do, or copy a small step into your repository.

## Infrastructure as supply chain

Everything you install into the cluster or into the cloud account is code from outside, too.

| Thing | The risk | What to do |
|---|---|---|
| **Helm charts** | templates can create privileged Pods, ClusterRoleBindings, webhooks; a chart is a program | pin the version, review a rendered diff on each upgrade, use charts from the vendor's own repository or an OCI registry, check provenance with `helm verify` (chart `.prov` files) or a cosign signature where the publisher offers one |
| **Operators and CRDs** | an operator runs with the rights its `ClusterRole` grants, often cluster-wide, and handles your data | read the RBAC in the install manifest; run it in its own namespace; keep it patched like any controller |
| **Raw install manifests** (`kubectl apply -f https://...`) | whatever is at the URL today is what you run | download, pin the version or commit, review, then apply from your own repository |
| **Terraform modules and providers** | a module runs with your cloud credentials | pin `version`, or a Git commit, never a branch; commit `.terraform.lock.hcl` so provider hashes are checked; mirror providers if you need to |
| **Base images** | one weak base is inherited by every image | build **your own** base from a minimal, signed upstream; rebuild it on a schedule; pin the upstream by digest; verify its signature |
| **GitOps controllers** (Argo CD, Flux) | write access to the config repo is write access to the cluster | protect the repo like the cluster; both tools can verify signatures on commits or OCI artifacts before applying |
| **Build tools and scanners** | they run in your pipeline with its rights | pin their versions and digests like any other dependency |

These ideas also fit a "blessed image" factory: a small number of base images, built centrally in a hardened pipeline, signed, and the only ones that application teams may use. The admission step (next module) can then enforce "built by the factory".

> **Key idea:** the pipeline holds your keys and builds your software, so harden it as production: least-privilege tokens, OIDC instead of stored secrets, ephemeral runners, actions pinned by SHA; and treat charts, operators, modules and base images as dependencies with their own pins and reviews.
