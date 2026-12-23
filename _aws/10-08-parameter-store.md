---
title: "Parameter Store"
order: 8
level: scaling-and-fleet
summary: "Keep configuration and small secrets in a hierarchy: parameter types, tiers, versions and labels, KMS, IAM by path, throughput limits, and when to pick Secrets Manager instead."
topics: ["Parameter Store", "SecureString", "hierarchy", "versions and labels"]
takeaways:
  - "Parameter names form a hierarchy like `/shop/prod/db/host`; IAM can grant a whole path with one resource ARN."
  - "`SecureString` encrypts only the value with KMS; the name and metadata stay readable."
  - "The standard tier holds 10,000 parameters up to 4 KB; the advanced tier holds 100,000 up to 8 KB and adds policies."
  - "Each change makes a new version; a label such as `prod` is a movable pointer to one version."
  - "The default read limit is 40 requests per second shared by get calls, so read at start-up and cache."
---

## Config that is not in the image

The first module put the AMI in a launch template. Settings that change per environment (database host, feature flags, a queue name) should not be baked into it. **Parameter Store**, a Systems Manager capability, keeps them outside, as named values that instances and pipelines read at run time. The same image then runs in `dev` and in `prod`.

## Types and tiers

| Type | Holds |
|---|---|
| `String` | plain text |
| `StringList` | comma-separated values |
| `SecureString` | a value encrypted with a KMS key |

`SecureString` encrypts only the **value**. The name, type, tags and description are stored in the clear, so never put a secret in a name.

| | Standard | Advanced |
|---|---|---|
| Parameters per account and Region | 10,000 | 100,000 |
| Value size | 4 KB | 8 KB |
| Parameter policies (expiration and notifications) | no | yes |
| Price | no charge for storage | charged per parameter |

A standard parameter can be promoted to advanced; going back needs the parameter to be deleted and created again.

## Names are a hierarchy

```
aws ssm put-parameter --name /shop/prod/db/host --type String --value db.shop.internal
aws ssm put-parameter --name /shop/prod/db/password --type SecureString \
  --key-id alias/shop-config --value "$DB_PASSWORD"

aws ssm get-parameter --name /shop/prod/db/password --with-decryption \
  --query Parameter.Value --output text

aws ssm get-parameters-by-path --path /shop/prod/ --recursive --with-decryption \
  --query 'Parameters[].[Name,Value]' --output table
```

A name can have up to 15 levels. One call to `get-parameters-by-path` returns a branch of the tree, so a start-up script needs one request for all of `/shop/prod/`. Pass the password from a variable, not as a literal in the script.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 186" role="img" aria-label="A parameter tree. The root is slash shop. It has two branches, prod and dev. Under prod are db host as a String and db password as a SecureString. An instance role is allowed to read slash shop slash prod slash star, so it can read both prod parameters and none of the dev branch.">
    <defs><marker id="a1008-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="66" width="120" height="50" rx="8" /><text x="60" y="91">/shop</text></g>
    <g class="node node--proc"><rect x="180" y="0" width="140" height="50" rx="8" /><text x="250" y="25">prod</text></g>
    <g class="node node--muted"><rect x="180" y="130" width="140" height="50" rx="8" /><text x="250" y="155">dev</text></g>
    <g class="node node--ok"><rect x="380" y="0" width="170" height="50" rx="8" /><text x="465" y="25">db/host</text></g>
    <g class="node node--ok"><rect x="580" y="0" width="160" height="50" rx="8" /><text x="660" y="25">db/password</text></g>
    <g class="node node--call"><rect x="400" y="130" width="250" height="50" rx="8" /><text x="525" y="155">role: /shop/prod/*</text></g>
    <path class="edge" d="M120 91H150V25H180" marker-end="url(#a1008-arrow)" />
    <path class="edge" d="M120 91H150V155H180" marker-end="url(#a1008-arrow)" />
    <path class="edge" d="M320 25H380" marker-end="url(#a1008-arrow)" />
    <path class="edge" d="M550 25H580" marker-end="url(#a1008-arrow)" />
    <path class="edge" d="M525 130V70H465V50" marker-end="url(#a1008-arrow)" />
    <text class="edge-label" x="565" y="104">grant</text>
  </svg>
  <figcaption>One IAM resource on a path covers every parameter below it; dev stays out of reach</figcaption>
</figure>

## Versions and labels

Every change to a parameter creates a new **version**; Parameter Store keeps the last 100. A **label** is a movable pointer to a version: `prod`, `previous`. A label can sit on one version of a parameter at a time, and up to 10 labels can be on one version.

```
aws ssm label-parameter-version --name /shop/ami/web --parameter-version 3 --labels prod
aws ssm get-parameter --name /shop/ami/web:prod
aws ssm get-parameter --name /shop/ami/web:2
```

Rolling back is moving the label back; the code that reads `:prod` does not change. Parameters that hold an AMI ID work with launch templates too: `resolve:ssm:/shop/ami/web:prod` in `ImageId` (first module).

Label names can have letters, digits, `.`, `-` and `_`, up to 100 characters, and cannot start with `aws` or `ssm` or with a digit.

A change is visible on the next read, for every reader at once. There is no gradual rollout; for feature flags with staged deployment and validation, AppConfig is the tool made for it.

## Access and encryption

Grant by path. A policy for instances of the shop prod fleet:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"],
      "Resource": "arn:aws:ssm:eu-central-1:123456789012:parameter/shop/prod/*"
    },
    {
      "Effect": "Allow",
      "Action": "kms:Decrypt",
      "Resource": "arn:aws:kms:eu-central-1:123456789012:key/1234abcd-12ab-34cd-56ef-1234567890ab"
    }
  ]
}
```

Rules to know:

- The path ARN has no slash before `parameter` for names that start with a slash: `parameter/shop/prod/*`.
- The default key `aws/ssm` can be used by every principal of the account, so access to the parameter alone decides. For anything sensitive, create a customer managed key (as `alias/shop-config` above) and give `kms:Decrypt` only to the roles that need it.
- Updating parameters needs `ssm:PutParameter`; keep it away from instance roles.

## Limits you hit in production

The default throughput is **40 requests per second** for `GetParameter`, `GetParameters` and `GetParametersByPath` together, per account and Region. When 200 instances start at once and each makes a dozen calls, you receive `ThrottlingException`. Remedies in order of preference: fetch one path with `get-parameters-by-path` instead of many single calls; read at start-up only and cache in the process; add jitter and retry (the SDKs retry by default); and, if you really need it, turn on higher throughput in Parameter Store settings, which costs money.

You can also set a policy on advanced parameters: `Expiration` removes a parameter at a date, `ExpirationNotification` and `NoChangeNotification` send an EventBridge event beforehand, or when nobody changed it for a period (up to ten policies on one parameter).

```python
import boto3

ssm = boto3.client("ssm", region_name="eu-central-1")
pages = ssm.get_paginator("get_parameters_by_path").paginate(
    Path="/shop/prod/", Recursive=True, WithDecryption=True
)
config = {
    p["Name"].removeprefix("/shop/prod/"): p["Value"]
    for page in pages
    for p in page["Parameters"]
}
```

## Parameter Store or Secrets Manager

| | Parameter Store | Secrets Manager |
|---|---|---|
| Best for | configuration, flags, AMI IDs, small secrets that you rotate by hand | credentials that need automatic rotation, cross-Region replication |
| Rotation | none built in | built in (for example RDS passwords) |
| Cost | standard tier has no charge | charged per secret and per call |

The Secrets section covers the choice in full. A good default is to keep configuration here and anything that needs rotation in Secrets Manager. Many AWS services can read both: ECS tasks and Lambda functions take a parameter value as an environment variable or through an extension, so the application never calls the API itself.

> **Note:** A `SecureString` read needs the key as well as the parameter. A `kms:Decrypt` denial looks like an access error on the parameter, so check the key policy first.

> **Key idea:** Put what changes per environment in Parameter Store under a path per environment, grant IAM and KMS by path, read it once at start-up and cache it, and use labels to move a parameter between versions.
