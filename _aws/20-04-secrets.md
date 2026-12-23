---
title: "Secrets"
order: 4
level: security-services
summary: "AWS Secrets Manager for operators: what a secret holds, versions and staging labels, access control, reading secrets from apps and CI without long-lived keys, and Secrets Manager versus Parameter Store."
topics: ["Secrets Manager", "staging labels", "GetSecretValue", "Parameter Store"]
takeaways:
  - "A secret has versions marked by staging labels; `AWSCURRENT` is what readers get and `AWSPREVIOUS` is the one before."
  - "Grant `secretsmanager:GetSecretValue` on `secret:name-*`: the ARN ends in six random characters, so the wildcard is required."
  - "The name, description and tags of a secret are not encrypted: never put a secret in them."
  - "Read secrets at run time with a role and cache them; pass `file://` to the CLI so the value stays out of shell history."
  - "Pick Secrets Manager when you need rotation or cross-account sharing; Parameter Store fits configuration and simple secrets."
---

## What a secret is

A **secret** in AWS Secrets Manager is a value plus metadata. The value is a string or binary blob of up to 64 KB; for anything with several parts (a database login) store one JSON text with keys, so a single secret holds `username`, `password`, `host` and so on.

```json
{
  "engine": "postgres",
  "host": "shop-db.cluster-abc123.eu-central-1.rds.amazonaws.com",
  "port": 5432,
  "dbname": "shop",
  "username": "shop_app",
  "password": "generated-by-secrets-manager"
}
```

Metadata is the ARN, name, description, tags, resource policy, rotation settings and the KMS key. The ARN ends in **six random characters** (`arn:aws:secretsmanager:eu-central-1:123456789012:secret:shop/prod/db-AbCdEf`). If you delete a secret and create another with the same name, the new one gets a different suffix, so old permissions do not follow it.

The value is encrypted under a KMS key by envelope encryption: Secrets Manager asks KMS for a data key for each new value, encrypts with it, and stores the encrypted data key with the secret. You pick the key:

| Key | When |
|---|---|
| `aws/secretsmanager` (AWS managed, the default) | most secrets; free, but only your account can read the secret |
| A customer managed key | cross-account access, a key policy of your own, separate audit per group of secrets |

> **Note:** The secret's **name, description, rotation settings, tags and the key ARN are stored unencrypted.** Never put a password in a name or a tag, and do not use a secret name that reveals more than it should (for example a customer name).

## Versions and staging labels

Every change to the value makes a new **version**. Secrets Manager does not keep a numbered history; it keeps **labels** on versions.

| Label | Meaning |
|---|---|
| `AWSCURRENT` | the version readers get by default; there is always exactly one |
| `AWSPREVIOUS` | the version that was current before the last change |
| `AWSPENDING` | the new version during a rotation, before it is promoted |
| your own labels | up to 20 per secret, each on one version only |

Unlabeled versions are deprecated and removed in the background once a secret has more than 100 of them, but never within 24 hours of creation. Labeled versions are never removed. Because of that, do not call `put-secret-value` or `update-secret` more than about once per ten minutes in a loop; you would create versions faster than they are cleaned up and reach the version quota.

Moving a label is also the rollback. Swapping `AWSCURRENT` back to the previous version takes one command and reverts every reader that asks for the current value:

```
aws secretsmanager update-secret-version-stage \
  --secret-id shop/prod/db \
  --version-stage AWSCURRENT \
  --move-to-version-id 11111111-2222-3333-4444-555555555555 \
  --remove-from-version-id 66666666-7777-8888-9999-000000000000
```

## Create, read, delete

```
aws secretsmanager get-random-password --password-length 32 --exclude-punctuation
aws secretsmanager create-secret \
  --name shop/prod/db \
  --description "shop API database login" \
  --secret-string file://db-secret.json \
  --kms-key-id alias/shop-data \
  --tags Key=Project,Value=shop Key=Env,Value=prod
aws secretsmanager get-secret-value --secret-id shop/prod/db \
  --query SecretString --output text
aws secretsmanager get-secret-value --secret-id shop/prod/db --version-stage AWSPREVIOUS
aws secretsmanager list-secret-version-ids --secret-id shop/prod/db
```

Passing the value on the command line (`--secret-string '{...}'`) leaves it in your shell history and in the process list. Write it to a file with tight permissions, pass `file://`, then shred the file; or create the secret from a pipeline step or Terraform with a generated value so no person ever types it. Secrets in Terraform arguments still end up in the state file: the [Terraform course]({{ site.baseurl }}{% link _tf/14-01-where-secrets-leak.md %}) shows how to keep them out.

Deleting is slow on purpose. `delete-secret` makes a secret unreadable and schedules removal after a **recovery window of 7 to 30 days**, and you can `restore-secret` meanwhile. `--force-delete-without-recovery` skips the window; avoid it in production. A secret marked for deletion costs nothing, and a CloudWatch alarm on attempts to read it during the window tells you if something still depends on it. You cannot delete a primary secret that has replicas in other Regions until you delete the replicas first.

## Who may read a secret

Two layers, like any resource, plus the key.

An **identity policy** on the role that reads the secret:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:DescribeSecret"
      ],
      "Resource": "arn:aws:secretsmanager:eu-central-1:123456789012:secret:shop/prod/db-*"
    },
    {
      "Effect": "Allow",
      "Action": "kms:Decrypt",
      "Resource": "arn:aws:kms:eu-central-1:123456789012:key/1234abcd-12ab-34cd-56ef-1234567890ab",
      "Condition": {
        "StringEquals": { "kms:ViaService": "secretsmanager.eu-central-1.amazonaws.com" }
      }
    }
  ]
}
```

The trailing `-*` matches the random suffix; without it the policy never matches. The second statement is only needed for a customer managed key, and it uses the `kms:ViaService` condition from the Key access module so the role cannot call KMS directly. Name the secrets with a path (`shop/prod/db`, `shop/staging/db`) and you can grant a whole environment with `shop/prod/*`, or use tags with the `aws:ResourceTag` condition.

A **resource policy** on the secret is how you share it with a role in another account, or deny everyone outside the organization. When you save one through the API, ask Secrets Manager to refuse policies that open the secret to a wide audience:

```
aws secretsmanager put-resource-policy \
  --secret-id shop/prod/db \
  --resource-policy file://secret-policy.json \
  --block-public-policy
```

For cross-account reads the secret must use a customer managed key, with a key policy that also allows the other account, because the AWS managed key cannot be shared.

## Getting secrets into applications

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="Four consumers read the secret shop slash prod slash db from Secrets Manager: an ECS task whose agent injects it as an environment variable at start, a Lambda function through the Parameters and Secrets extension, an application using the SDK with a cache, and a CI job that assumed a role. Secrets Manager asks KMS to decrypt the data key.">
    <defs><marker id="a2004-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="250" height="44" rx="8" /><text x="125" y="22">ECS task (injected)</text></g>
    <g class="node node--proc"><rect x="0" y="56" width="250" height="44" rx="8" /><text x="125" y="78">Lambda (extension)</text></g>
    <g class="node node--proc"><rect x="0" y="112" width="250" height="44" rx="8" /><text x="125" y="134">app (SDK + cache)</text></g>
    <g class="node node--proc"><rect x="0" y="168" width="250" height="44" rx="8" /><text x="125" y="190">CI job (assumed role)</text></g>
    <g class="node node--call"><rect x="350" y="48" width="200" height="116" rx="8" /><text x="450" y="96">Secrets Manager</text><text x="450" y="124">shop/prod/db</text></g>
    <g class="node node--muted"><rect x="640" y="76" width="104" height="60" rx="8" /><text x="692" y="106">KMS</text></g>
    <path class="edge" d="M250 22L350 80" marker-end="url(#a2004-arrow)" />
    <path class="edge" d="M250 78L350 100" marker-end="url(#a2004-arrow)" />
    <path class="edge" d="M250 134L350 116" marker-end="url(#a2004-arrow)" />
    <path class="edge" d="M250 190L350 136" marker-end="url(#a2004-arrow)" />
    <path class="edge" d="M550 106H640" marker-end="url(#a2004-arrow)" />
    <text class="edge-label" x="595" y="96">Decrypt</text>
    <text class="edge-label" x="450" y="190">GetSecretValue with an IAM role</text>
  </svg>
  <figcaption>Every consumer authenticates with a role, never with a stored key, and the value is decrypted by KMS on the way out</figcaption>
</figure>

| Consumer | How it reads | Remember |
|---|---|---|
| **ECS or Fargate task** | `secrets` in the task definition (`valueFrom`), read by the task execution role at task start | the value is read once; after rotation start new tasks. Covered in the Containers section |
| **EKS pod** | the AWS Secrets and Configuration Provider (ASCP) or the Workload Credentials Provider, with Pod Identity or IRSA | mounted as files or synced to Kubernetes secrets; see the external stores lesson in [Container & Kubernetes Security]({{ site.baseurl }}{% link _ctr/13-04-external-stores.md %}) |
| **Lambda** | the AWS Parameters and Secrets Lambda Extension, a layer with a local cache | a Lambda in a VPC needs a Secrets Manager VPC endpoint or a NAT path |
| **Your code** | SDK `GetSecretValue`, behind a cache | one call per process start, not per request |
| **EC2 or a shell script** | `aws secretsmanager get-secret-value` with the instance role | do not `echo` the value or enable `set -x` |
| **CI** | a role assumed with OIDC, then the CLI or an action | no stored access keys, see below |

The cache matters because each read is a billed API call, adds latency and counts against the account's rate limits. The Secrets Manager cache component for Python refreshes a secret every hour by default; the sketch below shortens that to five minutes so rotation takes effect sooner.

```python
import json

import boto3
from aws_secretsmanager_caching import SecretCache, SecretCacheConfig

client = boto3.client("secretsmanager", region_name="eu-central-1")
cache = SecretCache(config=SecretCacheConfig(secret_refresh_interval=300), client=client)


def db_credentials() -> dict:
    return json.loads(cache.get_secret_string("shop/prod/db"))
```

The cache has no way to invalidate an entry, so make the application re-read when a login suddenly fails (build a new cache or client, then retry once). That behaviour plus a short refresh interval is what lets rotation run without a restart. Rotation itself is the next module.

### In CI

A pipeline job should never hold a long-lived AWS key to fetch a secret. Assume a role with OpenID Connect (the OIDC lesson of the Roles section sets up the trust, and [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %}) in the CI/CD course explains why it beats stored keys), then read what the job needs. In GitHub Actions the AWS action turns secrets into masked environment variables:

```yaml
permissions:
  id-token: write
  contents: read
steps:
  - uses: aws-actions/configure-aws-credentials@v6
    with:
      role-to-assume: arn:aws:iam::123456789012:role/shop-ci-deploy
      aws-region: eu-central-1
  - uses: aws-actions/aws-secretsmanager-get-secrets@v4
    with:
      secret-ids: |
        SHOP_DB, shop/prod/db
      parse-json-secrets: true
```

On Jenkins, give the agent an instance profile (or an OIDC-assumed role) that may read only the secrets that job needs, and fetch inside the `sh` step without echoing it:

```
set +x
DB_PASSWORD=$(aws secretsmanager get-secret-value --secret-id shop/prod/db \
  --query SecretString --output text | jq -r .password)
export DB_PASSWORD
./run-migrations.sh
```

> **Note:** Whatever reads a secret can leak it: through a log line, a build artifact, a crash dump or `docker inspect`. Mask values in the CI system, keep secrets out of image layers and command arguments, and grant each job its own role limited to its own secrets.

## Secrets Manager or Parameter Store

The Systems Manager section already covers Parameter Store as configuration storage. The decision:

| Question | Parameter Store | Secrets Manager |
|---|---|---|
| Does it need automatic rotation? | no built-in rotation | yes, built in |
| What is it? | configuration, flags, AMI ids, small secrets (`SecureString`) | credentials, API keys, tokens |
| Value size | 4 KB standard, 8 KB advanced | 64 KB |
| Copy to other Regions | no | replication to chosen Regions |
| Generate a random password | no | `get-random-password` and generated secrets |
| Cost | no charge for standard parameters | a monthly fee per secret plus a fee per API call |
| Versions | numbered versions and labels | staging labels |

A common split: keep configuration in Parameter Store under `/shop/prod/`, keep credentials in Secrets Manager, and when a parameter must point at a secret use the reference path `/aws/reference/secretsmanager/shop/prod/db`, so the same Parameter Store reads work for both. Many AWS integrations (ECS, Lambda, CloudFormation dynamic references) accept either.

## Keeping an eye on secrets

- **CloudTrail** logs every `GetSecretValue`; a read from an unexpected role or address is a signal. GuardDuty looks at the same stream, as the threat findings module shows.
- **AWS Config** has managed rules that find secrets without rotation, without a recent successful rotation, or not rotated within a number of days.
- **EventBridge** events for secret changes let you notify on `PutSecretValue` or deletion.
- **Cost**: a secret is billed per month and per API calls, so a thousand forgotten secrets are a real line item; check with a tag report and delete what nobody reads.

> **Key idea:** Store credentials as JSON in Secrets Manager, give each workload a role that can read only its own secrets, fetch at run time behind a cache, and choose Parameter Store for plain configuration and Secrets Manager whenever you need rotation or sharing.
