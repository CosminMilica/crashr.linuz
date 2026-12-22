---
title: "OIDC federation"
order: 2
level: securing-pipelines
summary: "Replace stored cloud keys with a signed token per job: how the exchange works, a trust policy that pins repository and branch, and the claims that matter."
topics: ["OIDC", "id-token", "trust policy", "workload identity"]
takeaways:
  - "With OIDC the job gets a signed, short-lived token and the cloud trades it for expiring credentials."
  - "Give the job `id-token: write`; on GitLab the keyword is `id_tokens` with your chosen audience."
  - "The security lives in the trust policy: match `sub` with `StringEquals` and a full value, and always pin `aud`."
  - "Prefer `environment:` over `ref:` in `sub` for production, so reviewers and branch rules apply first."
  - "Any step in a job with `id-token: write` can mint a token, so keep that job short and free of untrusted code."
---

## No key to steal

The best stored secret is the one that does not exist. With **OpenID Connect (OIDC) federation** the CI system acts as an identity provider. Each job can ask it for a short-lived, signed token that says *who* is running ("repository `acme/shop`, branch `main`, environment `production`"). The cloud verifies the signature, checks the claims against a **trust policy** you wrote, and returns credentials that expire in an hour or less. Nothing is stored in the repository settings, so there is nothing to rotate and nothing to find in an old log.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 219" role="img" aria-label="Four steps. One: the job asks the CI identity provider for an ID token. Two: the job presents the token to the cloud's token service, whose trust policy checks the repository and branch claims. Three: the service returns short-lived credentials. Four: the job calls the cloud API with those credentials.">
    <defs><marker id="oidc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M76 70V27H300" marker-end="url(#oidc-head)" />
    <path class="edge" d="M76 120V170H300" marker-start="url(#oidc-head)" marker-end="url(#oidc-head)" />
    <path class="edge" d="M151 95H590" marker-end="url(#oidc-head)" />
    <text class="edge-label" x="190" y="15">1 ID token</text>
    <text class="edge-label" x="182" y="190">2 token / 3 credentials</text>
    <text class="edge-label" x="370" y="83">4 call the API with short-lived credentials</text>
    <g class="node node--proc"><rect x="1" y="70" width="150" height="50" rx="8" /><text x="76" y="95">CI job</text></g>
    <g class="node node--muted"><rect x="300" y="5" width="220" height="44" rx="8" /><text x="410" y="27">CI identity issuer</text></g>
    <g class="node node--call"><rect x="300" y="140" width="220" height="60" rx="8" /><text x="410" y="160">cloud STS</text><text x="410" y="182">trust policy</text></g>
    <g class="node node--ok"><rect x="590" y="70" width="110" height="50" rx="8" /><text x="645" y="95">cloud API</text></g>
  </svg>
  <figcaption>The cloud trusts a claim about the job, not a password the job was given</figcaption>
</figure>

The same idea is used for pods in a cluster: see [Workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}). Keyless image signing uses the same token as its identity: see [Signing tools]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %}).

## The workflow side

The job must be allowed to request the token, and nothing else:

```
{% raw %}permissions: {}

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    permissions:
      id-token: write       # lets the job request an OIDC token
      contents: read
    steps:
      - uses: aws-actions/configure-aws-credentials@<full-40-char-commit-sha>   # v6.x.y
        with:
          role-to-assume: arn:aws:iam::111122223333:role/shop-deploy
          aws-region: eu-west-1
      - run: aws sts get-caller-identity{% endraw %}
```

On GitLab the keyword is `id_tokens`, which puts a JWT with the audience you choose in an environment variable:

```
deploy:
  id_tokens:
    CLOUD_TOKEN:
      aud: https://cloud.example.com
  script:
    - ./exchange-token.sh "$CLOUD_TOKEN"
```

Google Cloud (workload identity federation) and Azure (federated credentials on an app registration) work the same way; only the names of the settings differ.

## The trust policy is the control

All the security is in the conditions on the cloud side. This AWS role can be assumed only by one repository, and only by jobs that use the `production` environment:

```
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:acme/shop:environment:production"
      }
    }
  }]
}
```

The `sub` claim is a string that GitHub builds from the job context. The common forms:

| `sub` value | Matches |
|---|---|
| `repo:acme/shop:ref:refs/heads/main` | a job on the `main` branch |
| `repo:acme/shop:environment:production` | a job that declares `environment: production`, so the environment's reviewers and branch rules apply first |
| `repo:acme/shop:pull_request` | a pull request job |
| `repo:acme/shop:ref:refs/tags/v1.2.0` | a job on that tag |

Rules for writing the condition:

- **Match `sub` with `StringEquals` and a full value.** A `StringLike` such as `repo:acme/*` lets every repository of the organisation, including a new throwaway one, assume the role. A missing `sub` condition lets *any* repository on GitHub try, and that is the classic mistake.
- **Always pin `aud`.** It stops a token meant for another service from being replayed here.
- **Prefer `environment:` over `ref:`** for production roles: the environment adds the human approval and the branch policy for free.
- **One role per job type.** A read-only role for plan or test, a separate role for apply or deploy, each with its own `sub`. Cloud permissions are attached to the role as in any least-privilege design.
- **Pin the workflow too, where the cloud allows.** The token also carries claims such as `job_workflow_ref` (which workflow file, at which ref) and, on some providers, you can require it, so a copied workflow in the same repository cannot use the role. Support differs by cloud: check yours.

> **Note:** the `id-token: write` permission is per job, but inside the job *every* step can request a token. A malicious dependency or action in that job can mint a token as easily as your deploy step. Keep jobs with this permission short, free of untrusted code, and behind an environment.

The Terraform course applies this to infrastructure pipelines: a read-only plan role for pull requests and a separate apply role for the main branch, in [Credentials in CI]({{ site.baseurl }}{% link _tf/16-04-credentials-in-ci.md %}).

## Where OIDC does not reach

Some systems only know static keys (older SaaS APIs, a package registry without trusted publishing). Then use the first row of the previous module's table honestly: one purpose, narrow scope, owner, expiry, and a rotation job. For registries that do support OIDC ("trusted publishing" on PyPI and npm), prefer it for the same reason. Where a secrets manager sits in the middle (Vault, OpenBao), the job logs in with the OIDC token and receives a lease, so even the static-key systems get their keys short-lived and per job.

> **Key idea:** let the cloud trust a signed claim about the job (repository, environment, branch) instead of a stored key; the security then lives in the exact `sub` and `aud` conditions of the trust policy, so write them as narrowly as you can.
