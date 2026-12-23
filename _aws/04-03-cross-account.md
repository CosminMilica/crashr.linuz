---
title: "Cross-account"
order: 3
level: iam-in-practice
summary: "Reaching a role in another account: the two-sided grant, CLI role profiles, the external ID and confused deputy, and requiring MFA on a role."
topics: ["cross-account", "external ID", "confused deputy", "MFA"]
takeaways:
  - "Cross-account access needs two grants: an identity policy in the caller's account and a trust policy in the role's account."
  - "An external ID stops a third party being tricked into using your role for someone else; it is not a secret."
  - "The third party generates the external ID and uses a different one per customer; you only put it in the trust policy."
  - "For service principals, add `aws:SourceAccount` and `aws:SourceArn` to the trust policy against the confused deputy."
  - "`aws:MultiFactorAuthPresent` only exists on temporary credentials; a long-term access key never satisfies it."
---

## One role per account, assumed from one place

A real setup has several accounts (the Organizations section explains why): say a tools account `111122223333` that runs CI, and a workload account `123456789012` that runs the shop. People and pipelines do not get users in every account. They keep one identity, and **assume a role** in the account they need.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 229" role="img" aria-label="The tools account holds the ci-runner role. Its identity policy allows sts:AssumeRole on the shop-deploy role ARN. The workload account holds the shop-deploy role whose trust policy names the ci-runner role. A request from ci-runner to STS is allowed only when both statements exist, and returns a session in the workload account.">
    <defs><marker id="a0403-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="136" y="14">tools account 111122223333</text>
    <text class="edge-label" x="565" y="14">workload account 123456789012</text>
    <g class="node node--proc"><rect x="1" y="30" width="270" height="92" rx="8" /><text x="136" y="56">role ci-runner</text><text x="136" y="80">identity policy: allow</text><text x="136" y="104">AssumeRole on shop-deploy</text></g>
    <g class="node node--ok"><rect x="430" y="30" width="270" height="92" rx="8" /><text x="565" y="56">role shop-deploy</text><text x="565" y="80">trust policy: principal</text><text x="565" y="104">is role ci-runner</text></g>
    <path class="edge" d="M271 76H430" marker-end="url(#a0403-head)" />
    <text class="edge-label" x="350" y="68">AssumeRole</text>
    <g class="node node--call"><rect x="1" y="152" width="270" height="64" rx="8" /><text x="136" y="178">no policy in the</text><text x="136" y="200">tools account: denied</text></g>
    <g class="node node--call"><rect x="430" y="152" width="270" height="64" rx="8" /><text x="565" y="178">no trust statement in the</text><text x="565" y="200">workload account: denied</text></g>
  </svg>
  <figcaption>Both sides must exist; either missing one gives the same AccessDenied</figcaption>
</figure>

In the tools account, the identity policy of the CI role allows the call, limited to the one role ARN:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AssumeShopDeploy",
    "Effect": "Allow",
    "Action": "sts:AssumeRole",
    "Resource": "arn:aws:iam::123456789012:role/shop-deploy"
  }]
}
```

In the workload account, the trust policy of `shop-deploy` names the CI role (the trust statement is the one from the previous module). The shop-deploy permission policy then decides what the CI session may touch, which should be a handful of actions on a handful of resources, not `AdministratorAccess`.

An engineer on a laptop uses the same pattern from the CLI. A profile in `~/.aws/config` carries the role and the source of the first credentials:

```
[profile shop-prod]
role_arn = arn:aws:iam::123456789012:role/shop-deploy
source_profile = tools
role_session_name = ana
```

With `--profile shop-prod`, the CLI calls `AssumeRole` for you and caches the result. Setting `role_session_name` puts the name in the session ARN, so CloudTrail shows `assumed-role/shop-deploy/ana`. On an EC2 instance or in an ECS container, use `credential_source = Ec2InstanceMetadata` or `EcsContainer` instead of `source_profile`.

## Third parties and the confused deputy

Sometimes the account you trust is not yours: a cost tool, a monitoring vendor, a support partner. You create a role, give them its ARN and they assume it from their account. The risk is the **confused deputy**:

1. The vendor serves many customers from one AWS account, and assumes each customer's role from there.
2. A second customer learns your role ARN (an ARN is not a secret) and registers it with the vendor as their own.
3. The vendor, acting for the second customer, assumes **your** role and reads your resources.

The vendor did nothing wrong in its own eyes: its account is trusted by your role, and the call is valid. The fix is the **external ID**. The vendor generates one unique value per customer and sends it with every `AssumeRole`; your trust policy requires it.

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
    "Action": "sts:AssumeRole",
    "Condition": { "StringEquals": { "sts:ExternalId": "c0d7e2b4-shop-1f3a" } }
  }]
}
```

The vendor calls `aws sts assume-role ... --external-id c0d7e2b4-shop-1f3a`. Rules that make it work:

| Rule | Why |
|---|---|
| The **vendor** generates the ID, unique per customer | if you chose it, two customers could pick the same value and the protection is gone |
| One external ID per customer account | a leak of one customer's role ARN cannot be replayed for another |
| It is **not a secret** | anyone who can view the role can read it; it proves identity of the request, not knowledge |
| 2 to 1,224 characters of letters, digits and `+ = , . @ : / -` | the allowed pattern |
| Do not use it between your own accounts | there is no third party to confuse; use specific principals and MFA instead |

If you are the vendor, always send it and test that assuming **without** it fails; do not store a customer's role ARN until it does.

### The same idea for AWS services

When an AWS **service** assumes a role (a service principal in `Principal`), the role cannot tell whose request it serves. Add the source account and, where the service supports it, the source resource:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "ecs-tasks.amazonaws.com" },
    "Action": "sts:AssumeRole",
    "Condition": {
      "StringEquals": { "aws:SourceAccount": "123456789012" },
      "ArnLike": { "aws:SourceArn": "arn:aws:ecs:eu-central-1:123456789012:*" }
    }
  }]
}
```

This closes the path where another customer's ECS cluster, knowing your role name, makes the service assume your role. Resource policies on a bucket that CloudTrail writes to use the same two keys.

## Requiring MFA on a role

A role that can change production deserves a second factor. Put the check in the **trust policy**, so it is enforced at the moment of assuming:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
    "Action": "sts:AssumeRole",
    "Condition": {
      "Bool": { "aws:MultiFactorAuthPresent": "true" },
      "NumericLessThan": { "aws:MultiFactorAuthAge": "3600" }
    }
  }]
}
```

| Key | Meaning |
|---|---|
| `aws:MultiFactorAuthPresent` | true when the caller's credentials came from an MFA sign-in |
| `aws:MultiFactorAuthAge` | seconds since that MFA check; use it to force a fresh code for sensitive actions |

Both keys appear **only on temporary credentials**. A permanent access key never carries them, so a policy that demands MFA locks out every long-term key, which is a useful side effect. The caller supplies the code at assume time: in the CLI add `mfa_serial = arn:aws:iam::111122223333:mfa/ana` to the profile and it prompts you, or pass `--serial-number` and `--token-code` to `assume-role`. Note that this protects people. A CI job has no device, so a pipeline role should rely on the narrow principal or OIDC conditions instead.

## Seeing who can reach your roles

Cross-account trust grows quietly. The IAM Access Analyzer module at the end of this section shows an analyzer that lists every role, bucket or key shared outside your account or organization, so a trust policy that names an unknown account turns up as a finding.

> **Key idea:** cross-account access is two handshakes, an identity policy on the caller side and a trust policy on the role side; add an external ID for outside vendors, `SourceAccount` and `SourceArn` for AWS services, and an MFA condition when a human can change production.
