---
title: "Access Analyzer"
order: 8
level: iam-in-practice
summary: "IAM Access Analyzer as a toolbox for least privilege: external and unused access findings, policy validation, custom checks for CI, and policies generated from CloudTrail."
topics: ["Access Analyzer", "policy generation", "unused access", "check-no-new-access"]
takeaways:
  - "Start broad in a dev account, let CloudTrail record real use, then generate a policy from up to 90 days of activity."
  - "A generated policy lacks `iam:PassRole` and data-event actions (such as S3 object calls): review and add them by hand."
  - "An external access analyzer is per Region; an unused access analyzer is not, and its tracking period is 1 to 365 days."
  - "`validate-policy` lints grammar and best practice; `check-no-new-access` fails a CI job when an edit grants more."
  - "Findings are a to-do list: archive the intended ones, fix the rest, and rerun on a schedule."
---

## One tool, six jobs

**IAM Access Analyzer** is the AWS answer to "is this access really needed, and is it going where I think?". It is not one feature but six, and each fits a different moment.

| Job | Question | When |
|---|---|---|
| **External access** analyzer | which roles, buckets, keys, queues, secrets, snapshots are shared outside my account or organization? | always on, as a monitor |
| **Internal access** analyzer | which of my own principals can reach these critical resources? | audits of sensitive buckets and tables |
| **Unused access** analyzer | which roles, keys and passwords, and which services and actions of active roles, have gone unused for N days? | quarterly cleanup |
| **Policy validation** | is this policy well formed and following best practice? | while writing, and in CI |
| **Custom policy checks** | does this edit grant new access, or grant a forbidden action? | gate in CI |
| **Policy generation** | what did this role actually do last month? | to shrink a broad policy |

Each analyzer has a **zone of trust**: the account or organization you pick. Access inside it counts as trusted, and access from outside it is what the external analyzer reports. Unused access analysis (per role and user analyzed) and each custom policy check are billed separately.

## Finding what is shared and what is idle

```
aws accessanalyzer create-analyzer \
  --analyzer-name shop-external \
  --type ACCOUNT

aws accessanalyzer create-analyzer \
  --analyzer-name shop-unused \
  --type ACCOUNT_UNUSED_ACCESS \
  --configuration '{"unusedAccess": {"unusedAccessAge": 90}}'

aws accessanalyzer list-findings-v2 \
  --analyzer-arn arn:aws:access-analyzer:eu-central-1:123456789012:analyzer/shop-unused
```

(Use `ORGANIZATION` and `ORGANIZATION_UNUSED_ACCESS` from the management or a delegated administrator account to cover all accounts.)

| | External access | Unused access |
|---|---|---|
| Reads | resource-based policies | last accessed data of roles, users, keys, passwords |
| Region | **one analyzer per Region** that holds supported resources | findings do not depend on the Region; one analyzer is enough |
| Refresh | within about 30 minutes of a policy change, plus periodic scans | on each scan, once the age passes your tracking period |
| Not covered | n/a | service-linked roles |

The unused tracking period is 1 to 365 days, and only permissions that are older than that period are judged. A finding means "unused", never "safe to delete": a quarterly job may be silent for 89 days. Choose an age that covers your slowest job.

Findings stay **active** until fixed or **archived**. Archive rules suppress the known good ones (the account of your CI vendor, a public website bucket). Findings can also be sent to EventBridge and Security Hub CSPM, so a new public bucket pages someone instead of waiting in a console.

## Linting and gating policies

`validate-policy` checks a document against policy grammar and AWS best practice. Findings have four types:

| Type | Meaning |
|---|---|
| `ERROR` | the policy will not work as written |
| `SECURITY_WARNING` | allows access AWS regards as too broad |
| `WARNING` | breaks a best practice without being a security risk |
| `SUGGESTION` | an improvement that does not change permissions |

```
aws accessanalyzer validate-policy \
  --policy-type IDENTITY_POLICY \
  --policy-document file://shop-api-policy.json
```

Run it in the pipeline that deploys your policies and fail on `ERROR` and `SECURITY_WARNING`.

**Custom checks** go further: they use automated reasoning on the policy text and answer yes or no, with no pattern matching.

| Command | Fails when |
|---|---|
| `check-no-new-access` | the new version of a policy allows something the old one did not |
| `check-access-not-granted` | the policy allows any of the actions or resources you list (say `iam:PassRole` on `*`) |
| `check-no-public-access` | a resource policy for the given resource type could allow public access |

```
aws accessanalyzer check-no-new-access \
  --policy-type IDENTITY_POLICY \
  --existing-policy-document file://old.json \
  --new-policy-document file://new.json
```

The result is `PASS` or `FAIL`, with a `message` and the statement that caused it. A policy that fails may be a false alarm, because the checker errs on the side of failing, but a policy that passes is trustworthy. Add a `Sid` to every statement so a failure points at a name, not a number.

## Generating a policy from real use

Policy generation turns CloudTrail history into a policy template. You tell it which role to study, which trail to read, and a period of up to 90 days.

```
TRAIL=arn:aws:cloudtrail:eu-central-1:123456789012:trail/shop-trail
ACCESS_ROLE=arn:aws:iam::123456789012:role/shop-access-analyzer

aws accessanalyzer start-policy-generation \
  --policy-generation-details principalArn=arn:aws:iam::123456789012:role/shop-api \
  --cloud-trail-details "trails=[{cloudTrailArn=$TRAIL,allRegions=true}],accessRole=$ACCESS_ROLE,startTime=2026-09-24T00:00:00Z"

aws accessanalyzer get-generated-policy --job-id 1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d
```

What to know before you trust the result:

- A **CloudTrail trail** must exist for the account, because generation reads its log files. Event history alone is not enough. The trail of a Control Tower log archive account is not supported.
- It sees **management events**. For S3 data events it does not produce action-level entries, and for some services it gives only the service name (the console asks you to fill in actions).
- It does not contain `iam:PassRole`, which CloudTrail does not log. Add it by hand with the narrow `Resource` from the workload roles module.
- Denied calls appear too, so check that it did not capture failed attempts as needed access.
- Generation is a design aid, not an audit. Use CloudTrail itself for auditing.
- A generated policy stays available in the console for 7 days.

## A least-privilege loop

The IAM section's least-privilege module builds the loop from last-accessed data and the policy simulator. Here is the same loop with Access Analyzer doing the heavy parts.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 209" role="img" aria-label="A loop in seven steps. 1 start with a broad managed policy in a dev account. 2 run the workload so CloudTrail records real calls. 3 generate a policy from up to 90 days of activity. 4 tighten resources and add conditions and PassRole by hand. 5 validate and check for new access in CI. 6 deploy the narrow policy. 7 review unused access findings. The review feeds back into step 1 as the next round.">
    <defs><marker id="a0408-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="10" width="150" height="64" rx="8" /><text x="76" y="34">1 broad start</text><text x="76" y="56">in dev</text></g>
    <path class="edge" d="M151 42H185" marker-end="url(#a0408-head)" />
    <g class="node node--proc"><rect x="185" y="10" width="150" height="64" rx="8" /><text x="260" y="34">2 run it</text><text x="260" y="56">CloudTrail logs</text></g>
    <path class="edge" d="M335 42H369" marker-end="url(#a0408-head)" />
    <g class="node node--proc"><rect x="369" y="10" width="150" height="64" rx="8" /><text x="444" y="34">3 generate</text><text x="444" y="56">up to 90 days</text></g>
    <path class="edge" d="M519 42H553" marker-end="url(#a0408-head)" />
    <g class="node node--call"><rect x="553" y="10" width="148" height="64" rx="8" /><text x="627" y="34">4 tighten</text><text x="627" y="56">by hand</text></g>
    <path class="edge" d="M627 74V130" marker-end="url(#a0408-head)" />
    <g class="node node--call"><rect x="553" y="130" width="148" height="64" rx="8" /><text x="627" y="154">5 CI gate</text><text x="627" y="176">validate, check</text></g>
    <path class="edge" d="M553 162H519" marker-end="url(#a0408-head)" />
    <g class="node node--ok"><rect x="369" y="130" width="150" height="64" rx="8" /><text x="444" y="154">6 deploy</text><text x="444" y="176">narrow policy</text></g>
    <path class="edge" d="M369 162H335" marker-end="url(#a0408-head)" />
    <g class="node node--ok"><rect x="185" y="130" width="150" height="64" rx="8" /><text x="260" y="154">7 unused</text><text x="260" y="176">findings</text></g>
    <path class="edge" d="M185 162H76V74" marker-end="url(#a0408-head)" />
    <text class="edge-label" x="130" y="150">next round</text>
  </svg>
  <figcaption>Least privilege is a loop: permissions are tightened by evidence, then findings show what to remove next</figcaption>
</figure>

Practical rules for the loop:

- **Do step 1 only in a non-production account** and only for a workload you know. In production start from the generated policy.
- Give the study enough time to see monthly and quarterly code paths, up to the 90 day limit, or add the rare actions by hand.
- Prefer `Resource` ARNs and conditions over `*`; a generated policy often still says `*`.
- Put `check-access-not-granted` on the actions you never want in an application role: `iam:*`, `sts:AssumeRole` on `*`, `s3:*` on `*`, and so on.
- Keep human roles in the same loop: the permission set of the Identity Center module is a policy like any other.
- A role that shows unused for a full period is a candidate for deletion, after a quiet test (attach a deny, wait a week, then remove it).

> **Key idea:** build least privilege from evidence, not guesses: generate policies from CloudTrail, gate edits with validation and custom checks, and let unused-access findings tell you what to remove next.
