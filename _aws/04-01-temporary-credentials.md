---
title: "Temporary credentials"
order: 1
level: iam-in-practice
summary: "What AWS STS hands out when you assume a role: the three parts of a session, how long it lives, how to narrow it with session policies and tags, and how to cut it off."
topics: ["STS", "AssumeRole", "session duration", "session tags"]
takeaways:
  - "A session is an access key ID, a secret key and a session token; the key ID starts with `ASIA`, not `AKIA`."
  - "`assume-role` sessions last 15 minutes to the role's maximum (1 to 12 hours); the default is 1 hour."
  - "Role chaining (a role assuming another role) caps the session at 1 hour."
  - "A session policy can only shrink what the role allows: the result is the intersection of the two."
  - "To kill live sessions, deny everything where `aws:TokenIssueTime` is older than now; there is no delete button."
---

## Why sessions beat keys

An IAM user access key lives until someone deletes it. It sits in a file, a CI variable or a chat message, and anyone who finds it is you. Everything in this section rests on the opposite idea: **credentials that expire on their own**, handed out on request by the AWS Security Token Service (**STS**).

The shop team runs its API on containers, its build jobs in a tools account and its engineers on laptops. None of them should hold a stored key. Each asks STS for a session when it needs one, and the session dies in an hour or so.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 189" role="img" aria-label="Four steps. A caller with its own credentials calls STS AssumeRole with a role ARN. STS checks the trust policy of the role and the caller's permission to assume it. STS returns an access key ID, a secret key, a session token and an expiry time. The caller then calls an AWS service such as S3 with those temporary credentials.">
    <defs><marker id="a0401-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 45H300" marker-end="url(#a0401-head)" />
    <path class="edge" d="M300 125H151" marker-end="url(#a0401-head)" />
    <path class="edge" d="M76 150V176H635V120" marker-end="url(#a0401-head)" />
    <text class="edge-label" x="225" y="37">1 AssumeRole</text>
    <text class="edge-label" x="225" y="117">2 credentials</text>
    <text class="edge-label" x="355" y="168">3 call the API with the credentials</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="130" rx="8" /><text x="76" y="75">caller</text><text x="76" y="97">user, role,</text><text x="76" y="119">CI job</text></g>
    <g class="node node--call"><rect x="300" y="20" width="220" height="130" rx="8" /><text x="410" y="62">STS</text><text x="410" y="86">checks the trust</text><text x="410" y="108">policy and the</text><text x="410" y="130">caller's permission</text></g>
    <g class="node node--ok"><rect x="570" y="70" width="130" height="50" rx="8" /><text x="635" y="95">S3, RDS ...</text></g>
  </svg>
  <figcaption>STS is the only place that mints credentials; the trust policy of the role decides who may ask</figcaption>
</figure>

## What a session contains

Every call that returns temporary credentials returns the same four things.

| Part | What it is |
|---|---|
| access key ID | starts with `ASIA` (long-term user keys start with `AKIA`), so you can tell them apart in logs and in a leaked-key report |
| secret access key | signs your requests, exactly as for a user key |
| session token | **must be sent with every request**; without it the key pair is rejected |
| expiration | after this moment AWS refuses the credentials and no one can renew them |

A request signed with these credentials runs as an **assumed-role session**, and the principal in the logs is the session, not the role:

```
arn:aws:sts::123456789012:assumed-role/shop-deploy/ana-release-42
        service ^   account ^        role ^        session name ^
```

The last part is the **role session name** you choose when you assume. Make it say who or what is acting (a user name, a build number), because a hundred people sharing one role are otherwise indistinguishable in CloudTrail.

## Asking for a session

```
aws sts assume-role \
  --role-arn arn:aws:iam::123456789012:role/shop-deploy \
  --role-session-name ana-release-42 \
  --duration-seconds 3600

aws sts get-caller-identity
```

`assume-role` prints the four values as JSON; you export them as `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_SESSION_TOKEN`, and `get-caller-identity` then shows the assumed-role ARN above. In daily work you rarely do this by hand: a CLI profile with `role_arn` and `source_profile` does the call and the caching for you, and every SDK does it through its credential provider. The CLI and SDK section covers those profiles.

STS offers several entry points. They differ in who may call them, not in what they return.

| Operation | Who calls it | Credentials needed to call |
|---|---|---|
| `AssumeRole` | an IAM user or a role (also inside another account) | yes, signed |
| `AssumeRoleWithWebIdentity` | a workload that holds an OIDC token (CI, Kubernetes) | no, the token is the proof |
| `AssumeRoleWithSAML` | a person signed in at a SAML identity provider | no, the assertion is the proof |
| `GetSessionToken` | an IAM user who needs MFA-backed credentials | yes, signed (IAM calls only work if the request carries MFA information) |

STS is a global service with one default endpoint, but you can call a Regional endpoint to cut latency or to keep working if the default one is unreachable. Credentials from either work everywhere.

## How long a session lives

| Case | Minimum | Maximum | Default |
|---|---|---|---|
| `AssumeRole`, web identity, SAML | 15 minutes | the role's **maximum session duration** (1 to 12 hours, set on the role) | 1 hour |
| Role chaining: a session assumes another role | 15 minutes | **1 hour**, whatever the role allows | 1 hour |
| EC2 instance profile credentials | n/a | rotated by AWS; the role's maximum does not apply | n/a |

Two traps:

- Asking for more than the role allows does not clamp; **the call fails.** Raise the role's `--max-session-duration` first (it defaults to 1 hour).
- A role maximum of 12 hours does not help a pipeline that chains roles: the second hop is still limited to 1 hour, and a longer `DurationSeconds` makes the call fail.

A long session is also a long window for a leaked credential. Set the shortest maximum that the job can live with, and let long jobs refresh through the SDK instead.

## Narrowing a session

The permissions of a session normally equal the role's permission policies. You can pass extra restrictions at the moment you assume.

| Tool | You pass | Effect |
|---|---|---|
| **Session policy** | one inline JSON policy, or up to 10 managed policy ARNs (together at most 2,048 characters of text) | permissions become the **intersection** of the role and the session policy; it can never add anything |
| **Session tags** | up to 50 key and value pairs (keys up to 128, values up to 256 characters) | the session carries `aws:PrincipalTag/Key`, so policies can compare it with a resource tag |
| **Transitive tags** | a list of tag keys | those tags survive role chaining |

```
aws sts assume-role \
  --role-arn arn:aws:iam::123456789012:role/shop-deploy \
  --role-session-name ana-release-42 \
  --policy file://only-images-bucket.json \
  --tags Key=Team,Value=shop \
  --transitive-tag-keys Team
```

Session tags are the base of **attribute-based access control**: one role for every team, and a policy such as "may touch objects whose `Team` tag equals my `Team`". The caller needs permission to pass tags, and the role's trust policy must allow `sts:TagSession` next to `sts:AssumeRole`. Both policies and tags add to the size of the session token; the response shows the used share in `SessionTokenUtilization`, and a request that overflows fails.

> **Note:** the console "Switch role" feature cannot pass session tags. Use the CLI, an SDK or your identity provider for that.

## Cutting a session off

You cannot list or delete a session. What you can do is deny everything that was issued before a given moment, using the condition key `aws:TokenIssueTime`:

```json
{
  "Version": "2012-10-17",
  "Statement": {
    "Effect": "Deny",
    "Action": "*",
    "Resource": "*",
    "Condition": {
      "DateLessThan": { "aws:TokenIssueTime": "2026-12-01T09:30:00Z" }
    }
  }
}
```

Attached to a role as an inline policy, it blocks every session of that role created before the timestamp; people who assume the role again afterwards get a fresh session that the policy does not touch. The console button **Revoke active sessions** on the role page does exactly this: it attaches an inline policy named `AWSRevokeOlderSessions` with a time about 30 seconds ahead. It cannot be used on service-linked roles, and roles that Identity Center creates must be revoked from Identity Center.

If a CLI user is cut off this way, the CLI may still hold the dead credentials in its cache folder (`~/.aws/cli/cache`); clearing it forces a new `assume-role`.

> **Key idea:** a session is a short-lived key triple that STS mints after checking a trust policy; control the damage of a leak with short durations, session policies and tags, and revoke with a time-based deny, because sessions cannot be deleted.
