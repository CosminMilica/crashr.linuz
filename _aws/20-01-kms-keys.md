---
title: "KMS keys"
order: 1
level: security-services
summary: "What an AWS KMS key is, the three kinds you meet (customer managed, AWS managed, AWS owned), key types, ARNs and aliases, and creating a key from the CLI."
topics: ["KMS", "customer managed key", "alias", "key spec"]
takeaways:
  - "A KMS key never leaves KMS in plaintext; services and your code ask KMS to encrypt, decrypt or hand out data keys."
  - "Customer managed keys cost a monthly fee and give you policy, rotation and deletion control; AWS managed keys (`aws/ebs`) are free to hold but fixed."
  - "AWS managed keys cannot be shared across accounts, so anything that crosses an account needs a customer managed key."
  - "Point code and config at an alias such as `alias/shop-data`: you can move it to a new key without changing the callers."
  - "Keys are Regional: the key must live in the same Region as the resource it protects."
---

## What KMS is for

Almost every AWS storage service can encrypt data at rest, and almost all of them do it with **AWS Key Management Service (KMS)**. KMS keeps keys inside hardware security modules and exposes only operations: encrypt this, decrypt that, generate a data key, sign this. The key material of a KMS key is not something you can download. You never carry a master key around; you carry *permission to call KMS*.

That changes how you think about secrets: protecting the data means protecting two things, the ciphertext and the right to call `kms:Decrypt` on its key. The first is storage security. The second is IAM and the key policy, which the next module covers. How S3, EBS, RDS and DynamoDB use KMS is in their own sections; here we look at the key itself. Why keys and hardware tamper resistance matter in general is in [guarding keys]({{ site.baseurl }}{% link _sec/18-01-guarding-keys.md %}) in the Security Engineering course.

## Three kinds of key

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="Three kinds of KMS key. Inside your account sit customer managed keys such as alias shop-data, where you control the policy, rotation and deletion, and AWS managed keys such as aws slash ebs, which a service creates and you can only view. Outside your account, in a service account, sit AWS owned keys that you cannot see or audit.">
    <rect x="0" y="0" width="500" height="210" rx="10" fill="none" stroke="#4b5563" stroke-dasharray="6 5" />
    <text class="edge-label" x="250" y="22">your account</text>
    <g class="node node--proc"><rect x="16" y="40" width="228" height="76" rx="8" /><text x="130" y="64">customer managed</text><text x="130" y="92">alias/shop-data</text></g>
    <g class="node node--call"><rect x="256" y="40" width="228" height="76" rx="8" /><text x="370" y="64">AWS managed</text><text x="370" y="92">aws/ebs</text></g>
    <g class="node node--muted"><rect x="528" y="40" width="216" height="76" rx="8" /><text x="636" y="64">AWS owned</text><text x="636" y="92">service account</text></g>
    <text class="edge-label" x="130" y="146">you write the policy</text>
    <text class="edge-label" x="130" y="168">you rotate and delete</text>
    <text class="edge-label" x="370" y="146">service creates it</text>
    <text class="edge-label" x="370" y="168">you can only view it</text>
    <text class="edge-label" x="636" y="146">invisible to you</text>
    <text class="edge-label" x="636" y="168">no CloudTrail trace</text>
  </svg>
  <figcaption>Two kinds of key live in your account and are visible to you; the third lives in the service's own account</figcaption>
</figure>

| | Customer managed | AWS managed | AWS owned |
|---|---|---|---|
| Created by | you | an AWS service, in your account, the first time you use it | the service, in its own account |
| Name | your alias, for example `alias/shop-data` | `aws/<service>`, for example `aws/ebs` | none you can see |
| Key policy | you write it | the service writes it; you can read it | the service |
| Rotation | optional, you switch it on | every year, fixed | the service decides |
| Use shows in CloudTrail | yes | yes | no |
| Share across accounts | yes | no | not applicable |
| Cost | a monthly fee per key plus a fee per request | no monthly fee; requests are billed to the caller (some services pay it for you) | none |

AWS has not added new AWS managed keys for new services since 2021. New services encrypt by default with an AWS owned key instead, which is free but gives you no control and no audit trail. Choose by what you need:

- **Convenience and nothing to prove**: the default (AWS owned or AWS managed).
- **Auditing who decrypts what, a policy of your own, revoking access by disabling the key, or sharing encrypted data with another account**: a customer managed key.

> **Note:** Anything encrypted with an AWS managed key can only be read inside your account, by principals of your account. A snapshot or a bucket you must share with another account has to use a customer managed key from the start. Re-encrypting later means copying the data.

## Key types

When you create a customer managed key you pick what it can do. The choice is permanent.

| Key type | Used for | Notes |
|---|---|---|
| **Symmetric encryption** (the default, `SYMMETRIC_DEFAULT`, AES-256-GCM) | encrypt, decrypt, generate data keys | the only type AWS services use for encryption at rest; supports automatic rotation and encryption context |
| **Asymmetric** (RSA or elliptic curve) | encrypt and decrypt, or sign and verify (you choose one at creation) | the public half can be downloaded and used outside AWS; no automatic rotation |
| **HMAC** | generate and verify message authentication codes | no automatic rotation |

If you are not building signing or token software, create symmetric keys. Two more details you may meet. **Multi-Region keys** are related keys in several Regions that share key material and key ID (the ID starts with `mrk-`); you manage each replica separately, you cannot turn an existing key into one, and most AWS services still treat them as single-Region keys. **Imported key material** and keys in a CloudHSM or external key store exist for strict compliance cases and bring their own operational duties: they are outside the scope of this course.

## Names: ID, ARN, alias

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>arn:aws:kms</code><small>service</small></span>
    <span class="part part--2"><code>:eu-central-1:123456789012</code><small>Region and account</small></span>
    <span class="part part--3"><code>:key/1234abcd-12ab-34cd-56ef-1234567890ab</code><small>key ID</small></span>
  </div>
  <figcaption>A key ARN names exactly one key; an alias ARN has the same start and ends in <code>:alias/shop-data</code></figcaption>
</figure>

| Identifier | Looks like | Notes |
|---|---|---|
| Key ID | `1234abcd-12ab-34cd-56ef-1234567890ab` | unique in an account and Region; multi-Region keys start `mrk-` |
| Key ARN | `arn:aws:kms:eu-central-1:123456789012:key/1234abcd-...` | the full, unambiguous name |
| Alias name | `alias/shop-data` | a friendly name you choose; `alias/aws/` is reserved for AWS managed keys |
| Alias ARN | `arn:aws:kms:eu-central-1:123456789012:alias/shop-data` | points at one key at a time |

An **alias** is a separate resource, not a property of the key. You can repoint it with `update-alias`, or delete it, without touching the key. That is what makes it the right name for code and Terraform: the application says `alias/shop-data`, and a later rotation by replacement only moves the alias. The same alias name can exist in every Region with a different key behind it, so the same code runs everywhere. A policy that names an alias as the `Resource` refers to the alias, not to the key behind it. Deleting a key deletes its aliases.

## Create a key

```
aws kms create-key \
  --description "shop application data" \
  --tags TagKey=Project,TagValue=shop
aws kms create-alias \
  --alias-name alias/shop-data \
  --target-key-id 1234abcd-12ab-34cd-56ef-1234567890ab
aws kms describe-key --key-id alias/shop-data \
  --query 'KeyMetadata.[KeyId,KeyManager,KeyState,KeySpec,KeyUsage]' --output text
aws kms list-aliases --query 'Aliases[?starts_with(AliasName, `alias/shop`)].AliasName'
```

Without options, `create-key` makes a symmetric encryption key in the Region of your profile. `KeyManager` is `CUSTOMER` for your keys and `AWS` for AWS managed ones; `KeyState` is `Enabled` until you disable or delete it. A key created through the API with no policy gets the minimal default policy: one statement that lets the account's IAM policies decide. A key created in the console also gets a block for key administrators and one for key users. The Key access module compares the two.

Costs, in shape only: a customer managed key is billed per month (pro-rated per hour), every request is billed per call, and the first two key rotations add a charge. An AWS managed key has no monthly fee. A busy workload that calls KMS for every object or message can make the request line bigger than the key line; the S3 Bucket Key in the S3 section is the standard remedy there. KMS also applies per-second request quotas, which show up as throttling errors under load. Unused keys cost money and widen your audit scope, so tag every key with an owner and delete the ones nobody uses (the Key lifecycle module shows how).

Keep keys in code, not in the console. In Terraform a key is an `aws_kms_key` plus an `aws_kms_alias`, and the state that holds them is a secret store of its own: [where secrets leak]({{ site.baseurl }}{% link _tf/14-01-where-secrets-leak.md %}) in the Terraform course explains why, and the Terraform state backend can itself be encrypted with a customer managed key.

> **Key idea:** A KMS key is a permission-guarded handle to key material that never leaves KMS; use customer managed keys when you need your own policy, audit trail or cross-account sharing, and always address them by alias.
