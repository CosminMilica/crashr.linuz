---
title: "Variables & tags"
order: 6
level: iam
summary: "Policy variables that make one policy fit many callers, and attribute-based access control (ABAC) that matches tags on the caller to tags on the resource."
topics: ["policy variables", "ABAC", "PrincipalTag", "ResourceTag"]
takeaways:
  - "`${aws:PrincipalTag/team}` is replaced by the caller's tag value at request time, so one policy serves every team."
  - "Variables work only in `Resource` (after the fifth colon) and in string or ARN condition values."
  - "ABAC allows an action when the caller's tag equals the resource's tag; a new resource needs no policy change."
  - "Whoever can change a tag can change access: restrict tagging with `aws:TagKeys` and `aws:RequestTag`."
  - "A variable with no value never matches; give it a default with `${key, 'default'}` where that is wanted."
---

## One policy, many callers

Without variables, every team needs its own policy: `team-storefront-s3`, `team-payments-s3`, and so on. A **policy variable** is a placeholder that AWS replaces with a value from the request at evaluation time, so one policy fits everyone.

The syntax is `${key}`, where the key is any single-valued context key. This statement lets each caller read only the objects under a prefix that has the name of their `team` tag:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListOwnPrefix",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::shop-assets",
      "Condition": { "StringLike": { "s3:prefix": ["${aws:PrincipalTag/team}/*"] } }
    },
    {
      "Sid": "ReadWriteOwnPrefix",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::shop-assets/${aws:PrincipalTag/team}/*"
    }
  ]
}
```

A caller tagged `team=storefront` gets `shop-assets/storefront/*`; a caller tagged `team=payments` gets `shop-assets/payments/*`. The policy never changes when a team is added.

| Variable | Value | Note |
|---|---|---|
| `${aws:PrincipalTag/key}` | the tag `key` on the caller's user or role, or a session tag | the base of ABAC |
| `${aws:username}` | the IAM user's name | **not present** for roles, federated users and the root user |
| `${aws:userid}` | a unique ID of the caller | for a role session it looks like `AROA...:session-name` |
| `${aws:PrincipalType}` | `User`, `AssumedRole`, `FederatedUser`, `Account`, `Anonymous` | |
| `${aws:CurrentTime}`, `${aws:SourceIp}` ... | any other single-valued key | |
| `${*}`, `${?}`, `${$}` | a literal `*`, `?` or `$` | use them where the character would otherwise act as a wildcard or start a variable |

### Where you can use them

- In the `Resource` element, but only in the last part of the ARN, after the fifth colon. You cannot replace the service, the Region or the account.
- In the value of a `Condition` test that uses a string or ARN operator (`StringEquals`, `StringLike`, `ArnLike` ...). Numeric, date, Boolean, IP and `Null` tests do not take variables.
- Not with multivalued keys.

Variables need `"Version": "2012-10-17"`. In the 2008 version `${aws:username}` is just text.

### When a variable has no value

If the caller has no `team` tag, the variable is empty. In a `Resource` ARN the statement then matches nothing. In a positive condition (`StringEquals`) the test is false. A negated test (`StringNotEquals`) is true, which in a `Deny` statement means "deny the untagged callers too", usually what you want from a guardrail.

To give the untagged callers a fallback, add a default after a comma:

```
"Resource": "arn:aws:s3:::shop-assets/${aws:PrincipalTag/team, 'common'}/*"
```

> **Note:** `aws:username` is a classic trap. A "home folder per user" policy written with it works for IAM users and silently stops working when the same people move to Identity Center, because role sessions have no user name. Use a principal tag or a session name instead.

## ABAC: match tags instead of listing resources

The traditional way to give access is **role-based**: a policy per job function lists the resources that role may touch, and each new resource means editing a policy. **Attribute-based access control (ABAC)** turns it around: the policy says "you may act on a resource that carries the same tag value as you", and nothing else.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 214" role="img" aria-label="ABAC with a team tag. A role session tagged team equals storefront calls ec2:StopInstances. The policy allows the action when the instance tag team equals the principal tag team. The instance tagged team storefront matches, so the call is allowed. The instance tagged team payments does not match, so the call is implicitly denied.">
    <defs><marker id="a0306-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="62" width="200" height="60" rx="6" /><text x="100" y="82">role session</text><text x="100" y="104">team=storefront</text></g>
    <g class="node node--call"><rect x="260" y="62" width="180" height="60" rx="6" /><text x="350" y="82">policy compares</text><text x="350" y="104">tag = tag</text></g>
    <g class="node node--ok"><rect x="500" y="0" width="200" height="60" rx="6" /><text x="600" y="20">instance</text><text x="600" y="42">team=storefront</text></g>
    <g class="node node--muted"><rect x="500" y="124" width="200" height="60" rx="6" /><text x="600" y="144">instance</text><text x="600" y="166">team=payments</text></g>
    <path class="edge" d="M200 92H258" marker-end="url(#a0306-arrow)" />
    <path class="edge" d="M440 80L498 40" marker-end="url(#a0306-arrow)" />
    <path class="edge" d="M440 104L498 146" marker-end="url(#a0306-arrow)" />
    <text class="edge-label" x="448" y="30">allow</text>
    <text class="edge-label" x="450" y="170">no match</text>
  </svg>
  <figcaption>The same policy allows the first instance and silently refuses the second</figcaption>
</figure>

The policy for the shop's operators, written once:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageOwnTeamInstances",
      "Effect": "Allow",
      "Action": ["ec2:StartInstances", "ec2:StopInstances"],
      "Resource": "arn:aws:ec2:eu-central-1:123456789012:instance/*",
      "Condition": {
        "StringEquals": { "aws:ResourceTag/team": "${aws:PrincipalTag/team}" }
      }
    }
  ]
}
```

What you get over role-based access:

| | Role-based | ABAC |
|---|---|---|
| New resource | edit the policies that should reach it | tag it, done |
| New team | new role and new policies | new role with a different tag value, same policy |
| Policy count | grows with teams and projects | small and fixed |
| Audit question "who can touch this?" | search many policies | look at its tag, then at who holds that value |
| Weak point | stale resource lists and wildcards | tags: they are the access control |

The Roles & federation section shows how a federated login or a CI job passes **session tags**, so the caller's attributes come from your identity provider.

## Keep the tags trustworthy

If the tag decides access, then the right to change tags is the right to change access. A developer who may rewrite `team` on an instance can hand it to any other team, or take a team's instance. Three rules:

1. **Control who can tag.** Give most roles no tagging permission on the keys that carry access (`team`, `environment`).
2. **Control what a new resource may be tagged with.** Many create actions accept `aws:RequestTag/key` and `aws:TagKeys`; require that a new queue carries the creator's own team:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "CreateQueuesOnlyForOwnTeam",
      "Effect": "Allow",
      "Action": "sqs:CreateQueue",
      "Resource": "arn:aws:sqs:eu-central-1:123456789012:*",
      "Condition": {
        "StringEquals": {
          "aws:RequestTag/team": "${aws:PrincipalTag/team}"
        }
      }
    }
  ]
}
```

3. **Block edits to the key itself.** A `Deny` on the tag actions for the access-bearing key, attached to everyone except a platform role:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "NobodyEditsTeamTag",
      "Effect": "Deny",
      "Action": [
        "ec2:CreateTags",
        "ec2:DeleteTags"
      ],
      "Resource": "arn:aws:ec2:eu-central-1:123456789012:instance/*",
      "Condition": {
        "ForAnyValue:StringEquals": {
          "aws:TagKeys": [
            "team"
          ]
        }
      }
    }
  ]
}
```

Also pin the tag key names: tag key matching ignores case, so `Team` and `team` count as the same key in a condition, but a service that lets both exist can produce confusing results. Agree on one spelling and enforce it with `aws:TagKeys`.

ABAC does not suit everything. Not every service supports tag-based conditions on every action, so check the action's condition keys in the Service Authorization Reference; and it is not a substitute for guardrails on the dangerous actions, which should be denied outright.

> **Key idea:** A variable such as `${aws:PrincipalTag/team}` lets one policy serve every caller, and with tags on both sides ABAC lets new resources and teams work with no policy edits, as long as you lock down who may change the tags.
