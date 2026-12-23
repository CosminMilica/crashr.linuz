---
title: "Encryption"
order: 6
level: s3
summary: "Encryption in S3: the SSE-S3 default, SSE-KMS and what it asks of KMS, Bucket Keys, DSSE-KMS, SSE-C and client-side options, default encryption settings, and enforcing them with policy."
topics: ["SSE-S3", "SSE-KMS", "Bucket Keys", "default encryption"]
takeaways:
  - "Every new object is encrypted at rest with SSE-S3 for free, and you cannot turn that off."
  - "Changing a bucket's default encryption affects only new objects; old ones must be copied to be re-encrypted."
  - "SSE-KMS needs `kms:GenerateDataKey` to write and `kms:Decrypt` to read, and a customer managed key for cross-account sharing."
  - "S3 Bucket Keys cut KMS request cost by up to 99 percent; they apply to new objects and not to DSSE-KMS."
  - "SSE-C is blocked by default on buckets since April 2026, and S3 does not check the KMS key ID you put in a default."
---

## Two layers of protection

**In transit**, S3 is reachable over HTTPS, and every SDK uses it. Make it a rule: the bucket policy in the Access control module denies any request where `aws:SecureTransport` is `false`, and the condition key `s3:TlsVersion` can set a minimum TLS version.

**At rest**, S3 encrypts the object on the storage servers. You choose who holds the keys. Since January 2023 every bucket encrypts every new object with the free default, so the question is no longer "is it encrypted?" but "whose key, and what do I want to audit or share?".

| Method | Header value | Key held by | Pick it when |
|---|---|---|---|
| **SSE-S3** | `AES256` | S3 (a unique key per object, wrapped by rotating S3 root keys) | the default; no extra cost, nothing to manage |
| **SSE-KMS** | `aws:kms` | AWS KMS: AWS managed key `aws/s3` or your customer managed key | you need key policies, rotation control, per-use audit in CloudTrail, or the ability to revoke access with the key |
| **DSSE-KMS** | `aws:kms:dsse` | AWS KMS, with two independent encryption layers | a compliance rule asks for layered encryption |
| **SSE-C** | customer key sent with every request | you | rare; see below |
| **Client-side** | none (S3 sees ciphertext) | your application | the data must never be readable by AWS in plaintext |

The three server-side kinds are mutually exclusive on one object, and reading an encrypted object looks the same to the caller: the same `GetObject` call, the same presigned URL, the same listing.

## Default encryption

The bucket's **default encryption** applies to every upload that does not name an encryption itself. It starts as SSE-S3. You can set it to SSE-KMS or DSSE-KMS (SSE-C cannot be a default):

```
aws s3api put-bucket-encryption \
  --bucket shop-exports-123456789012-eu-central-1-an --server-side-encryption-configuration file://encryption.json
aws s3api get-bucket-encryption --bucket shop-exports-123456789012-eu-central-1-an
```

```json
{
  "Rules": [
    {
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "aws:kms",
        "KMSMasterKeyID": "arn:aws:kms:eu-central-1:123456789012:key/01234567-89ab-cdef-0123-456789abcdef"
      },
      "BucketKeyEnabled": true
    }
  ]
}
```

What to remember about it:

- It changes only **new** objects. Objects already in the bucket keep their old encryption. To re-encrypt them, copy them onto themselves (an S3 Batch Operations copy job, driven by an Inventory report, does this for millions of objects). A per-request header overrides the default for that object.
- S3 **does not check the key ID** you pass. A typo or a key you cannot use is accepted, and uploads fail later with an access error. After you set it, upload a test object.
- Use the **full key ARN**, not an alias. An alias is resolved in the account of the caller, so a cross-account writer can end up with a key from the wrong account.
- Terraform's AWS provider needs a current version, or it reports drift between "no encryption block" and the SSE-S3 default.
- The bucket that receives **server access logs** must use SSE-S3, not SSE-KMS, or the log delivery writes objects you cannot read.
- If the Inventory or a scan finds buckets whose default is not SSE-KMS, that is the audit script of the errors module in the CLI section.

## SSE-KMS, as S3 sees it

SSE-KMS adds a call to a second service for the key. The key itself, its policy, grants, rotation and the other KMS rules belong to the KMS lesson in the Security services section; here is only what S3 asks of KMS. S3 uses **envelope encryption**: KMS never sees your data, it only hands out small data keys.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 232" role="img" aria-label="Envelope encryption with SSE-KMS. On upload, S3 asks KMS to GenerateDataKey for the KMS key, KMS returns a plaintext data key and the same key encrypted under the KMS key, and S3 encrypts the object with the plaintext key and stores the encrypted key with the object. On download, S3 sends the encrypted data key to KMS in a Decrypt call and receives the plaintext key, which it uses to decrypt the object.">
    <defs><marker id="a1306-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="200" height="228" rx="8" /><text x="100" y="114">Amazon S3</text></g>
    <g class="node node--call"><rect x="544" y="0" width="200" height="228" rx="8" /><text x="644" y="114">AWS KMS</text></g>
    <path class="edge" d="M200 34H544" marker-end="url(#a1306-arrow)" />
    <path class="edge" d="M544 70H200" marker-end="url(#a1306-arrow)" />
    <path class="edge" d="M200 170H544" marker-end="url(#a1306-arrow)" />
    <path class="edge" d="M544 206H200" marker-end="url(#a1306-arrow)" />
    <text class="edge-label" x="372" y="24">1 GenerateDataKey</text>
    <text class="edge-label" x="372" y="60">2 plaintext key + encrypted key</text>
    <text class="edge-label" x="372" y="104">S3 encrypts the object with the plaintext</text>
    <text class="edge-label" x="372" y="122">key and stores the encrypted key with it</text>
    <text class="edge-label" x="372" y="160">3 Decrypt (the encrypted key)</text>
    <text class="edge-label" x="372" y="196">4 plaintext key, S3 decrypts</text>
  </svg>
  <figcaption>Upload is steps 1 and 2, a later download is steps 3 and 4; without a Bucket Key, every object pays this round trip</figcaption>
</figure>

What it means for you:

| Topic | Rule |
|---|---|
| permissions to write | the caller needs `kms:GenerateDataKey` on the key (and `kms:Decrypt` for a multipart upload) |
| permissions to read | `kms:Decrypt` on the key |
| where permissions live | the key policy must allow the principal, directly or by delegating to IAM; an identity policy alone is not enough |
| Region | the key must be in the bucket's Region, and symmetric (S3 cannot use asymmetric keys) |
| AWS managed key (`aws/s3`) | zero setup, but it cannot be shared across accounts; reader and writer must be in the same account |
| customer managed key | the choice for cross-account access, key-policy control and auditing; costs a monthly key fee |
| price | each use of the key is a KMS request, billed by KMS, and counted against the KMS requests-per-second quotas (throttling shows as errors under load) |
| audit | CloudTrail records `GenerateDataKey` and `Decrypt` with the object or bucket ARN as the **encryption context** |
| website hosting | a bucket website endpoint cannot serve SSE-KMS objects, because anonymous callers cannot use a key; use CloudFront with OAC, whose service principal needs `kms:Decrypt` in the key policy |

### Bucket Keys

Without help, a bucket that serves millions of small SSE-KMS objects makes millions of KMS calls. An **S3 Bucket Key** turns that into a handful: KMS issues a short-lived key for the bucket, S3 keeps it for a while and derives the data keys of many objects from it. It can cut KMS request cost by up to 99 percent. Enable it in the default encryption (`BucketKeyEnabled: true`, as above) or per request (`--bucket-key-enabled` on `s3api put-object` and `s3api copy-object`).

- It applies to **new objects** only; copy an old object to give it a Bucket Key.
- The encryption context becomes the **bucket ARN** instead of the object ARN, so any key-policy condition on the object ARN must change.
- A cached Bucket Key means S3 does not call KMS for every read, so there are fewer KMS events in CloudTrail and the key policy is checked less often. A key is fetched at least once per requester (a role, or a role with another session policy), so the saving is biggest when few roles read many objects.
- It is not available for DSSE-KMS.

## Requiring encryption

Defaults handle most cases. To make clients prove they use your key, add a policy that checks the request headers:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOtherKeys",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::shop-exports-123456789012-eu-central-1-an/*",
      "Condition": {
        "StringNotEquals": {
          "s3:x-amz-server-side-encryption-aws-kms-key-id": "arn:aws:kms:eu-central-1:123456789012:key/01234567-89ab-cdef-0123-456789abcdef"
        }
      }
    }
  ]
}
```

> **Note:** The condition looks at the **request headers**, not at the result. An upload that sends no encryption header and relies on the bucket default has no key ID header and is denied by this policy, even though the default would have used the right key. Roll such a rule out only after every uploader sends the header, or use the default alone plus the audit script.

## SSE-C and client-side encryption

With **SSE-C** you send the 256-bit key with every request and S3 forgets it after use. Nothing is stored, so a lost key means lost data, and presigned URLs, CloudFront and most services cannot use it. Since April 2026, SSE-C is **blocked by default** on new buckets, and on existing buckets of accounts without SSE-C objects: a write with SSE-C returns `403 AccessDenied`. If a workload truly needs it, you unblock it with the `BlockedEncryptionTypes` setting of `put-bucket-encryption` (`NONE` allows SSE-C, `SSE-C` blocks it). New designs should not choose it.

With **client-side encryption** the application, usually an SDK encryption client with a KMS key, encrypts before upload. S3 stores ciphertext and adds its own SSE-S3 layer on top. You get end-to-end secrecy, and you also lose every feature that needs to read the data: lifecycle and replication still work, but Athena and any other tool that opens the objects see only ciphertext.

> **Key idea:** All S3 data is encrypted at rest by default; choose SSE-KMS with a customer managed key and a Bucket Key when you need key control, sharing or an audit trail, and test uploads and downloads after changing it, because S3 does not validate the key.
