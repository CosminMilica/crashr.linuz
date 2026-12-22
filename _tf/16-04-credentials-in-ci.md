---
title: "Credentials in CI"
order: 4
level: automation
summary: "Giving a Terraform pipeline cloud access without stored keys: short-lived OIDC credentials, separate roles for plan and apply, and why a plan job runs code from the pull request."
topics: ["OIDC", "plan role", "apply role", "trust policy"]
takeaways:
  - "Use OIDC for short-lived cloud credentials instead of a stored access key, and keep credentials out of `provider` blocks."
  - "Plan and apply get different roles, told apart by the token `sub` claim (`pull_request` versus `environment:production`)."
  - "Even a plan job needs a little write access, since it takes the state lock; `-lock=false` trades that for risk of a wrong diff."
  - "`terraform plan` executes code from the branch, so give plan jobs read-only roles and no credentials for forks."
  - "Whoever can read the state can read its secrets, so scope the plan role to the one state key."
---

## What a Terraform job needs

A Terraform run talks to three places, and each needs its own access.

| Needs | For | Typical form |
|---|---|---|
| **The cloud API** | the provider creates and reads real resources | environment variables read by the provider (`AWS_ACCESS_KEY_ID` and friends) or a role the provider assumes |
| **The state backend** | read and write the state, take the lock | the same cloud credentials, with access to one bucket or key |
| **A remote platform** | HCP Terraform or a private registry, if you use them | an API token, created with `terraform login` on a laptop; in CI it is injected from a secret store |

The old way is to create an IAM user, store its access key as a CI secret and forget about it. That key never expires, works from anywhere, and sits in the settings of every repository that has access to the secret. The [CI/CD course]({{ site.baseurl }}{% link _cicd/16-01-credentials.md %}) explains why this fails and [how OIDC federation replaces it]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}): the job proves who it is with a signed token, and the cloud hands back credentials that last an hour. This module only adds what is particular to Terraform.

Providers pick credentials up from the environment, so a configuration should not contain any. `provider "aws" { region = var.region }` is complete: the pipeline step that assumes the role puts the temporary credentials in the environment before `terraform` starts. A `provider` block with `access_key` in it is a leak waiting for a plan comment.

## Plan and apply are different powers

The cloud role of the plan job and the one of the apply job should not be the same role. Planning needs to **read**; applying needs to **change**.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Two jobs, two roles. The pull request job presents an OIDC token whose subject says pull_request and may assume the read-only plan role. The main branch job runs in the production environment, presents a token whose subject says environment production, and may assume the apply role, which can change resources. Both roles reach the state backend; a token from any other source is refused.">
    <defs><marker id="cred-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H239" marker-end="url(#cred-head)" />
    <path class="edge" d="M131 150H239" marker-end="url(#cred-head)" />
    <path class="edge" d="M411 40H499" marker-end="url(#cred-head)" />
    <path class="edge" d="M411 150H499" marker-end="url(#cred-head)" />
    <text class="edge-label" x="185" y="30">pull_request</text>
    <text class="edge-label" x="185" y="140">environment</text>
    <text class="edge-label" x="455" y="30">assume</text>
    <text class="edge-label" x="455" y="140">assume</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">PR job</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="130" height="40" rx="8" /><text x="66" y="150">main job</text></g>
    <g class="node node--proc"><rect x="241" y="20" width="170" height="40" rx="8" /><text x="326" y="40">plan role</text></g>
    <g class="node node--call"><rect x="241" y="130" width="170" height="40" rx="8" /><text x="326" y="150">apply role</text></g>
    <g class="node node--proc"><rect x="501" y="20" width="258" height="40" rx="8" /><text x="630" y="40">read, list, lock</text></g>
    <g class="node node--call"><rect x="501" y="130" width="258" height="40" rx="8" /><text x="630" y="150">create, change, delete</text></g>
  </svg>
  <figcaption>The token's subject decides which role a job can reach, so a pull request can never get the power to change production</figcaption>
</figure>

The two jobs are told apart by the **subject** claim in the OIDC token, which names the repository and the context (`pull_request`, a branch, or a deployment environment). The cloud's trust policy matches on it. For AWS, the two roles and their trust policies look like this in Terraform:

```hcl
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

locals {
  repo = "example-org/infra"
}

data "aws_iam_policy_document" "trust" {
  for_each = {
    plan  = "repo:${local.repo}:pull_request"
    apply = "repo:${local.repo}:environment:production"
  }

  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [each.value]
    }
  }
}

resource "aws_iam_role" "ci" {
  for_each = data.aws_iam_policy_document.trust

  name               = "infra-${each.key}"
  assume_role_policy = each.value.json
}

resource "aws_iam_role_policy_attachment" "plan_read" {
  role       = aws_iam_role.ci["plan"].name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}
```

The roles are the same in every way except the `sub` they trust and the policies attached. The apply role trusts only jobs that run in the `production` environment, and that environment is where you put required reviewers and a branch rule. So "approve the deployment" and "may use the apply credentials" become the same switch. Each job then asks for its role:

```yaml
{% raw %}jobs:
  plan:
    permissions:
      id-token: write
      contents: read
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::111122223333:role/infra-plan
          aws-region: eu-west-1
      - run: ./ci/plan.sh live{% endraw %}
```

(Pin the action by SHA in real use, see the [pinning module]({{ site.baseurl }}{% link _cicd/16-05-third-party-and-pinning.md %}); the `apply` job is the same with the `infra-apply` role and `environment: production`.) The least-privilege reasoning is in [the CI/CD course]({{ site.baseurl }}{% link _cicd/16-03-least-privilege.md %}).

| Role | Allowed | Who can assume it |
|---|---|---|
| plan | read and list on everything Terraform manages; read the state; write the lock | jobs with `pull_request` as subject |
| apply | the changes the code makes, state write | jobs in the protected environment, on the main branch only |

One wrinkle: a plan takes the **state lock**, which is a write. With an S3 backend that uses a lock file, the plan role needs permission to write that one object. Some teams run pull request plans with `-lock=false` instead, so the plan role can stay strictly read-only. The price is that a plan can read a state that an apply is changing at that moment, and show a wrong diff.

## A plan runs the author's code

The most surprising fact for newcomers: **`terraform plan` executes code from the branch it is given.** `init` downloads modules and providers named in that branch, and plan runs provider code, evaluates `data "external"` blocks and reads data sources. Nothing in Terraform stops a pull request from adding a data source that sends the environment to a stranger. So the credentials of a plan job are only as safe as your control over who can open pull requests.

| Defence | Why it helps |
|---|---|
| read-only plan role, no access to secrets stores | the worst a malicious plan can do is read what the role can read |
| no credentials at all for pull requests from forks | untrusted code gets no token; run those plans only after a maintainer approves |
| apply only from the protected main branch | review happens before the code reaches the apply role |
| committed lock file, `-lockfile=readonly` | a pull request cannot silently switch a provider to another publisher |
| registry or Git references pinned to versions | a module you did not review cannot appear with a tag move |

The general version of this problem, and the traps with `pull_request_target`, are in the CI/CD course's [poisoned pipelines]({{ site.baseurl }}{% link _cicd/15-05-poisoned-pipelines.md %}) module.

## Secrets that are not credentials

Credentials for the cloud come from OIDC. Values that Terraform itself needs (a database password to create a user, an API token for a SaaS provider) arrive as `TF_VAR_name` variables or are read from a secret store at run time. Mark them `sensitive`, prefer ephemeral values that never reach the state, and remember the plan file and its JSON contain them. The Secrets section is about this; the pipeline's part is to keep the plan artifact short-lived and readable only by the jobs that need it.

> **Note:** a remote state backend is a credential target too. Whoever can read the state can read every secret that was ever stored in it. Give the plan role read access to the one key it needs, not to the whole bucket.

> **Key idea:** No long-lived keys: each job trades an OIDC token for short-lived cloud credentials. Give plan and apply different roles, tied to different token subjects, and remember that a plan job executes whatever code the pull request contains.
