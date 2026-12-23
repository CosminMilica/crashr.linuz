---
title: "Policy anatomy"
order: 2
level: iam
summary: "The JSON policy language: Version, Statement, Effect, Action, Resource, Principal and Condition, with wildcards, NotAction and the mistakes that over-grant."
topics: ["policy JSON", "Action", "Resource", "NotAction"]
takeaways:
  - "Always write `\"Version\": \"2012-10-17\"`; the older version ignores policy variables."
  - "A statement is Effect plus Action plus Resource, with an optional Condition; Principal is only for resource policies."
  - "Bucket actions need the bucket ARN, object actions need `bucket/*`; one ARN rarely covers both."
  - "`Allow` with `NotAction` grants everything not listed, so it is a common source of accidental admin."
  - "A policy grants nothing unless an `Allow` matches; the default is implicit deny."
---

## A policy is a list of statements

IAM policies are JSON documents. Each one says "these actions, on these resources, are allowed or denied, optionally only when a condition holds". The same language is used by identity policies, bucket policies, trust policies and the Organizations policies you meet later, so learning it once pays off across the whole course.

A small policy for the shop's API: read product images from the bucket, and list the bucket.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadImages",
      "Effect": "Allow",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::shop-images-prod/*"
    },
    {
      "Sid": "ListImages",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::shop-images-prod"
    }
  ]
}
```

Two statements, because the two actions apply to different kinds of resource: `GetObject` works on objects (`.../*`), `ListBucket` on the bucket itself. Put them in one statement with one resource and one of them will quietly never match.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>{</code><small></small></span>
    <span class="part part--1"><code>"Sid": "ReadImages"</code><small>optional label</small></span>
    <span class="part part--2"><code>"Effect": "Allow"</code><small>Allow or Deny</small></span>
    <span class="part part--3"><code>"Action": "s3:GetObject"</code><small>service:operation</small></span>
    <span class="part part--4"><code>"Resource": "arn:aws:s3:::shop-images-prod/*"</code><small>what it applies to</small></span>
    <span class="part part--plain"><code>}</code><small></small></span>
  </div>
  <figcaption>One statement of the policy above; AWS combines the statements with a logical OR</figcaption>
</figure>

## The elements

| Element | Required | What it does |
|---|---|---|
| `Version` | always, outside `Statement` | the language version; use `2012-10-17` |
| `Statement` | yes | one statement or an array of them |
| `Sid` | no | a label, unique inside the policy, for you and for logs |
| `Effect` | yes | `Allow` or `Deny` |
| `Principal` | only in resource-based policies | who the statement is about |
| `Action` / `NotAction` | one of them | the API operations |
| `Resource` / `NotResource` | in identity policies; depends on the service for resource policies | the objects the operations apply to |
| `Condition` | no | extra tests on the request; covered later in this section |

**Version.** Use `2012-10-17`. The only other value, `2008-10-17`, still exists in old policies. It does not support policy variables: `${aws:username}` is then read as plain text. Do not confuse it with the *version number* of a managed policy (v1, v2 ...), covered with managed policies later in this section.

**Several statements and several policies.** Statements in one policy, and all the policies that apply to a request, are combined with OR for the "does anything allow this?" question. A single statement with many actions and many resources is a cross product, so a statement that mixes unrelated things can allow more than you meant. Prefer one statement per purpose.

## Action

An action is `service-prefix:OperationName`, for example `s3:GetObject`, `sqs:SendMessage` or `ec2:StartInstances`. The prefix and the name ignore case, and the name has to be one the service supports. Wildcards: `*` matches any run of characters, `?` one character.

| Pattern | Matches |
|---|---|
| `s3:GetObject` | exactly that action |
| `s3:Get*` | every action starting with `Get` |
| `iam:*AccessKey*` | `CreateAccessKey`, `DeleteAccessKey`, `ListAccessKeys`, `UpdateAccessKey` |
| `s3:*` | everything S3 has, including new actions added later |
| `*` | every action of every service |

Each service documents its actions (and what each one needs) in the Service Authorization Reference. Every action also has an **access level**: List, Read, Write, Permissions management or Tagging. "Read-only" in practice means List plus Read; the Permissions management level (for example attaching a policy or changing a bucket policy) is the one to guard.

## Resource

`Resource` names what the action applies to, always as an ARN. Wildcards work inside the ARN, with one rule that surprises people: a `*` at the end of a segment can match across `:` and `/`, so `arn:aws:s3:::shop-images-prod/*` covers `a/b/c/logo.png` as well as `logo.png`. The service part of the ARN cannot contain a wildcard.

Three habits:

- **Match the resource type to the action.** The documentation for each action lists the resource type it works on. Giving `s3:ListBucket` an object ARN is a statement that never matches.
- **Use `*` only when the action has no resource-level support.** Some actions (such as listing all your buckets) apply to the whole service, and then `"Resource": "*"` is the only choice. For the others, name the ARN.
- **Pin account and Region where the ARN has them.** `arn:aws:sqs:eu-central-1:123456789012:shop-orders` says more than `arn:aws:sqs:*:*:shop-orders`.

An array lets one statement cover several ARNs:

```
"Resource": [
  "arn:aws:sqs:eu-central-1:123456789012:shop-orders",
  "arn:aws:sqs:eu-central-1:123456789012:shop-orders-dlq"
]
```

## NotAction and NotResource

`NotAction` means "every action except these". Combined with `Deny` it is a safe way to say "refuse everything but ...". Combined with `Allow` it is dangerous:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "NotAction": "iam:*",
      "Resource": "*"
    }
  ]
}
```

This grants every action of every service except IAM, including services launched next year. It is the shape of a "power user" policy, and a reason to prefer a short explicit action list. `NotResource` works the same way for resources.

## Principal

`Principal` appears only in policies attached to a resource (a bucket policy, a queue policy, a role's trust policy). An identity-based policy has no `Principal` because the principal is whoever the policy is attached to.

| Principal form | Meaning |
|---|---|
| `{"AWS": "123456789012"}` or `{"AWS": "arn:aws:iam::123456789012:root"}` | the whole account: it hands the decision to that account's own IAM, it does not mean "only the root user" |
| `{"AWS": "arn:aws:iam::123456789012:role/shop-api"}` | one role |
| `{"AWS": "arn:aws:iam::123456789012:user/ci-legacy"}` | one user |
| `{"Service": "..."}` | an AWS service, by its service principal name |
| `{"Federated": "..."}` | an identity provider, used in trust policies |
| `"*"` | everyone, including anonymous callers |

You can list several principals; they are alternatives, not a combination, because a request is made by one principal at a time. You cannot use a wildcard for part of a name, and you cannot name a group.

> **Note:** A role ARN in a trust policy is converted into the role's internal ID when you save it. If you delete the role and create a new one with the same name, the old policy no longer matches it, and the policy shows a raw ID until you fix it. Plan for that when you rebuild roles.

## The default and the five commonest mistakes

By default nothing is allowed: a request that no statement allows is denied (an *implicit* deny). So a policy that contains only `Deny` statements grants nothing, which is why a guardrail always travels together with some `Allow` policy.

| Mistake | Result | Fix |
|---|---|---|
| `"Action": "*", "Resource": "*"` | administrator | list the actions the job needs |
| Missing `Version` or the 2008 version | variables are treated as text | write `2012-10-17` |
| `Allow` with `NotAction` | everything not listed is allowed | list what you want, or use `Deny` with `NotAction` |
| Bucket ARN only (or object ARN only) | half the S3 actions do nothing | use both ARNs, in the right statements |
| `Principal: "*"` in a bucket policy with no Condition | the bucket is open to everyone | name principals, or add a condition such as the organization ID |

> **Key idea:** A policy is a list of Effect, Action, Resource and optional Condition statements; give each statement one purpose, match resource ARNs to action types, and remember that without an Allow the answer is no.
