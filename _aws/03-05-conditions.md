---
title: "Conditions"
order: 5
level: iam
summary: "The Condition block: operators, context keys, how multiple tests combine, what happens when a key is missing, IfExists and Null, set operators, and recipes for TLS, Region, MFA and organization guardrails."
topics: ["Condition", "context keys", "IfExists", "guardrail"]
takeaways:
  - "A Condition is operator, key and value; operators are ANDed, keys are ANDed, values of one key are ORed."
  - "A missing key makes a positive test false and a negated test (`StringNotEquals`) true."
  - "Test MFA with `BoolIfExists` on `aws:MultiFactorAuthPresent`; plain `Bool` misses access-key calls."
  - "With `ForAllValues`, an empty or missing key passes, so pair it with `Null` set to `false`."
  - "A `Deny` with `aws:RequestedRegion` must exempt global services such as IAM, or it breaks them."
---

## Conditions make a statement conditional

A statement with a `Condition` applies only to requests for which the condition is true. The request carries a bag of facts, the **request context**: who is calling, from which IP address, over TLS or not, in which Region, with which tags, whether MFA was used. A condition compares one of those facts (a **context key**) with a value you write.

```
"Condition": {
  "StringEquals": { "aws:RequestedRegion": "eu-central-1" }
}
```

The three parts are the **operator** (`StringEquals`), the **key** (`aws:RequestedRegion`) and the **value** (`eu-central-1`). Keys starting with `aws:` are global and exist in every service; keys with a service prefix (`s3:prefix`, `ec2:InstanceType`) belong to that service and only appear for the actions that support them. Key names ignore case; values are compared according to the operator.

## How tests combine

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Condition logic as a tree. The Condition block has two operators, StringEquals and IpAddress, and all operators must be true (AND). StringEquals tests two keys, aws:PrincipalTag/team and aws:RequestedRegion, and both must match (AND). The key aws:PrincipalTag/team has two accepted values, shop or ops, and one is enough (OR). aws:RequestedRegion accepts eu-central-1. IpAddress tests aws:SourceIp against 203.0.113.0/24.">
    <defs><marker id="a0305-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="80" width="120" height="40" rx="6" /><text x="60" y="100">Condition</text></g>
    <g class="node node--proc"><rect x="170" y="30" width="140" height="40" rx="6" /><text x="240" y="50">StringEquals</text></g>
    <g class="node node--proc"><rect x="170" y="150" width="140" height="40" rx="6" /><text x="240" y="170">IpAddress</text></g>
    <g class="node node--muted"><rect x="370" y="0" width="210" height="40" rx="6" /><text x="475" y="20">aws:PrincipalTag/team</text></g>
    <g class="node node--muted"><rect x="370" y="60" width="210" height="40" rx="6" /><text x="475" y="80">aws:RequestedRegion</text></g>
    <g class="node node--muted"><rect x="370" y="150" width="210" height="40" rx="6" /><text x="475" y="170">aws:SourceIp</text></g>
    <g class="node node--ok"><rect x="630" y="0" width="130" height="40" rx="6" /><text x="695" y="20">shop | ops</text></g>
    <g class="node node--ok"><rect x="630" y="60" width="130" height="40" rx="6" /><text x="695" y="80">eu-central-1</text></g>
    <g class="node node--ok"><rect x="630" y="150" width="130" height="40" rx="6" /><text x="695" y="170">203.0.113.0/24</text></g>
    <path class="edge" d="M120 100L168 56" marker-end="url(#a0305-arrow)" />
    <path class="edge" d="M120 100L168 170" marker-end="url(#a0305-arrow)" />
    <path class="edge" d="M310 50L368 22" marker-end="url(#a0305-arrow)" />
    <path class="edge" d="M310 50L368 78" marker-end="url(#a0305-arrow)" />
    <path class="edge" d="M310 170H368" marker-end="url(#a0305-arrow)" />
    <path class="edge" d="M580 20H628" marker-end="url(#a0305-arrow)" />
    <path class="edge" d="M580 80H628" marker-end="url(#a0305-arrow)" />
    <path class="edge" d="M580 170H628" marker-end="url(#a0305-arrow)" />
    <text class="edge-label" x="130" y="64">AND</text>
    <text class="edge-label" x="342" y="54">AND</text>
    <text class="edge-label" x="604" y="12">OR</text>
  </svg>
  <figcaption>Everything at the same level must be true; several values of one key are alternatives</figcaption>
</figure>

| You write | Combined with |
|---|---|
| several operators in one `Condition` | AND: all must be true |
| several keys under one operator | AND |
| several values for one key | OR (for a negated operator such as `StringNotEquals`, NOR: none may match) |

## Operators

| Family | Operators (examples) | Notes |
|---|---|---|
| String | `StringEquals`, `StringNotEquals`, `StringLike`, `StringNotLike`, `...IgnoreCase` | `StringEquals` is case-sensitive; only `...Like` accepts `*` and `?` |
| Numeric | `NumericEquals`, `NumericLessThan`, `NumericGreaterThanEquals` ... | for example the age of MFA in seconds |
| Date | `DateEquals`, `DateLessThan`, `DateGreaterThan` ... | against `aws:CurrentTime` |
| Boolean | `Bool` | values are the strings `"true"` and `"false"` |
| IP address | `IpAddress`, `NotIpAddress` | CIDR ranges, IPv4 and IPv6 |
| ARN | `ArnEquals`, `ArnLike`, `ArnNotLike` | for keys that hold ARNs |
| Existence | `Null` | `"true"` means the key is absent, `"false"` means it is present |
| Qualifiers | `...IfExists`, `ForAllValues:`, `ForAnyValue:` | modify any of the above, see below |

## A missing key is not an error

If the key is not in the request context, a positive test is false. A negated test is true. The same rule holds for every operator except `...IfExists` and `Null`:

| Operator | Key absent | Key present and different |
|---|---|---|
| `StringEquals` | false | false |
| `StringNotEquals` | **true** | true |
| `StringEqualsIfExists` | **true** | false |

That is the source of most surprising conditions. A `Deny` with `StringNotEquals` on a key that some requests lack will deny those requests. An `Allow` with `StringEquals` on the same key silently allows nothing for them.

`...IfExists` means "test it if it is there, otherwise treat the test as passed". `Null` is a plain presence check, and is the safe way to insist that a key exists:

```
"Condition": { "Null": { "aws:PrincipalTag/team": "false" } }
```

### MFA is the classic case

`aws:MultiFactorAuthPresent` exists only when temporary credentials were used. A call signed with an IAM user's long-term access keys does not carry it at all. So:

| Condition | Effect |
|---|---|
| `Deny` + `Bool: false` | misses access-key calls (the key is absent, so the test is false): not reliable |
| `Deny` + `BoolIfExists: false` | denies every request without MFA, access-key calls included: the correct deny |
| `Allow` + `Bool: true` | allows only MFA-authenticated requests |

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyEverythingWithoutMfa",
      "Effect": "Deny",
      "NotAction": "iam:*",
      "Resource": "*",
      "Condition": {
        "BoolIfExists": {
          "aws:MultiFactorAuthPresent": "false"
        }
      }
    }
  ]
}
```

The `NotAction` keeps IAM available so people can still set up an MFA device. Federated and Identity Center sessions do not carry this key either; to require MFA for them, pass the sign-in method from the identity provider as a session tag and test the tag.

## Multivalued keys: ForAnyValue and ForAllValues

Some keys hold a list, for example the set of tag keys in a request (`aws:TagKeys`). To compare lists you must add a set qualifier:

| Qualifier | True when |
|---|---|
| `ForAnyValue:StringEquals` | at least one value in the request matches one of yours |
| `ForAllValues:StringEquals` | every value in the request matches one of yours |

Two rules:

- Use them only with multivalued keys. On a single-valued key they can open a policy wider than intended.
- `ForAllValues` is **true when the key is missing or empty**: "every value matches" is trivially satisfied by an empty list. In an `Allow` always add a `Null` test, as in this policy that allows removing only two tags:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "ec2:DeleteTags",
      "Resource": "arn:aws:ec2:eu-central-1:123456789012:instance/*",
      "Condition": {
        "ForAllValues:StringEquals": {
          "aws:TagKeys": [
            "environment",
            "cost-center"
          ]
        },
        "Null": {
          "aws:TagKeys": "false"
        }
      }
    }
  ]
}
```

## Keys you will use most

| Key | Holds | Typical use |
|---|---|---|
| `aws:PrincipalArn`, `aws:PrincipalTag/key` | the caller's role or user ARN, its tags | allow only named roles, or tag-based access |
| `aws:PrincipalOrgID` | the caller's organization | "only accounts in our organization" in a bucket policy |
| `aws:ResourceTag/key`, `aws:RequestTag/key`, `aws:TagKeys` | tags on the target, in the request, the keys in the request | tag-based access and tagging rules |
| `aws:RequestedRegion` | the Region of the call | Region guardrails |
| `aws:SourceIp` | the caller's public IP (absent for calls through a VPC endpoint) | office or VPN ranges |
| `aws:SourceVpce` | the VPC endpoint ID | "only through our endpoint" |
| `aws:SecureTransport` | whether TLS was used | refuse plain HTTP |
| `aws:MultiFactorAuthPresent`, `aws:MultiFactorAuthAge` | MFA used, seconds since | MFA gates |
| `aws:CurrentTime` | time of the request | access windows |
| `aws:SourceAccount`, `aws:SourceArn` | who a service acts for | protecting against the confused deputy, covered in the Roles & federation section |

Service-specific keys come from the service's page in the Service Authorization Reference; the Actions table lists which keys each action honors. An unsupported key in a condition is simply absent, which means false for a positive test.

## Four guardrails to copy

Refuse plain HTTP to the images bucket (a bucket policy):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::shop-images-prod",
        "arn:aws:s3:::shop-images-prod/*"
      ],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    }
  ]
}
```

Only accounts of the organization may read the bucket (also a bucket policy; the ID shown is an example):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OrgReadOnly",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::shop-images-prod/*",
      "Condition": { "StringEquals": { "aws:PrincipalOrgID": "o-exampleorgid" } }
    }
  ]
}
```

Stay in one Region, except for global services that always answer from `us-east-1` (an identity policy):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideShopRegion",
      "Effect": "Deny",
      "NotAction": ["cloudfront:*", "iam:*", "organizations:*", "route53:*", "support:*"],
      "Resource": "*",
      "Condition": { "StringNotEquals": { "aws:RequestedRegion": ["eu-central-1", "eu-west-1"] } }
    }
  ]
}
```

Refuse calls from outside the office or VPN ranges:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideOffice",
      "Effect": "Deny",
      "Action": "*",
      "Resource": "*",
      "Condition": { "NotIpAddress": { "aws:SourceIp": ["203.0.113.0/24", "198.51.100.0/24"] } }
    }
  ]
}
```

None of the four grants anything; they sit on top of the allow policies. Check each one against the missing-key rule before you roll it out.

> **Note:** The IP guardrail is the dangerous one. A `Deny` with a negated test is "deny everything except", so it also hits CI runners with other egress addresses and every request through a VPC endpoint, where `aws:SourceIp` is absent and the negated test is therefore true. Calls that an AWS service makes with its own role come from AWS addresses, not yours, and are caught too unless you exempt them. Apply it to human identities only, or add exemptions, and try it on a non-production role first.

> **Key idea:** A condition compares request facts with your values, ANDing operators and keys and ORing values; always ask what happens when the key is missing, use `BoolIfExists` for MFA and `Null` next to `ForAllValues`, and keep negated denies narrow.
