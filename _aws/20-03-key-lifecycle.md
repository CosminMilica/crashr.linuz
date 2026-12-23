---
title: "Key lifecycle"
order: 3
level: security-services
summary: "Envelope encryption in your own code with data keys, encryption context, automatic and on-demand rotation, and the safe way to retire a key: disable first, then schedule deletion and watch for callers."
topics: ["data keys", "encryption context", "key rotation", "key deletion"]
takeaways:
  - "`Encrypt` takes at most 4,096 bytes; for anything bigger ask for a data key and encrypt locally, then store the encrypted key with the data."
  - "Encryption context is plaintext, not secret: it is bound to the ciphertext, must match on decrypt, and shows in CloudTrail."
  - "Rotating a symmetric key adds new key material under the same key ID; old ciphertext still decrypts and nothing is re-encrypted."
  - "`schedule-key-deletion` waits 7 to 30 days (30 by default) and the key is unusable meanwhile; `cancel-key-deletion` returns it Disabled."
  - "Disable a key first and watch for failures: deleting a key makes everything encrypted under it unrecoverable."
---

## Envelope encryption in your own code

KMS `Encrypt` works only on small inputs (up to 4,096 bytes), every byte travels to KMS, and each call is a billed request. For files, exports and database dumps you use **envelope encryption**, the same idea S3 and EBS use inside:

1. Ask KMS for a **data key**: `GenerateDataKey` returns it twice, in plaintext and encrypted under your KMS key.
2. Encrypt the data locally with the plaintext key (AES-GCM), then drop the plaintext key from memory.
3. Store the **encrypted data key** next to the ciphertext. Nothing secret sits on disk.
4. To read, send the encrypted data key to `Decrypt`, get the plaintext key back and decrypt locally.

KMS never sees your data and never stores your data keys; you manage them. The S3 section draws the same exchange from the S3 side.

| Operation | Returns | Use it when |
|---|---|---|
| `GenerateDataKey` | plaintext key and encrypted key | you encrypt right now |
| `GenerateDataKeyWithoutPlaintext` | only the encrypted key | you prepare keys now and use them later (each use then needs `Decrypt`) |
| `Encrypt` / `Decrypt` | ciphertext / plaintext, at most 4,096 bytes in | small values such as a token; or `Decrypt` for an encrypted data key |

From the shell, the two KMS calls look like this. Blobs come back base64 encoded.

```
aws kms generate-data-key \
  --key-id alias/shop-data \
  --key-spec AES_256 \
  --encryption-context app=shop,purpose=order-export
aws kms decrypt \
  --ciphertext-blob fileb://export.key.enc \
  --encryption-context app=shop,purpose=order-export \
  --query Plaintext --output text
```

In a script you do the encryption itself with a library. This sketch seals and unseals a byte string with `boto3` and the `cryptography` package; the AWS Encryption SDK does the same with more care (key caching, algorithm suites, multi-key support) and is the better choice for production code.

```python
import os

import boto3
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

kms = boto3.client("kms", region_name="eu-central-1")
KEY = "alias/shop-data"
CONTEXT = {"app": "shop", "purpose": "order-export"}
AAD = b"shop-order-export"


def seal(plaintext: bytes) -> bytes:
    dk = kms.generate_data_key(KeyId=KEY, KeySpec="AES_256", EncryptionContext=CONTEXT)
    nonce = os.urandom(12)
    body = AESGCM(dk["Plaintext"]).encrypt(nonce, plaintext, AAD)
    blob = dk["CiphertextBlob"]
    return len(blob).to_bytes(2, "big") + blob + nonce + body


def unseal(data: bytes) -> bytes:
    n = int.from_bytes(data[:2], "big")
    blob = data[2 : 2 + n]
    nonce = data[2 + n : 14 + n]
    body = data[14 + n :]
    key = kms.decrypt(CiphertextBlob=blob, EncryptionContext=CONTEXT)["Plaintext"]
    return AESGCM(key).decrypt(nonce, body, AAD)
```

The result of `seal` is one self-describing blob:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>2 bytes</code><small>length of the encrypted key</small></span>
    <span class="part part--2"><code>encrypted data key</code><small>from KMS, safe to store</small></span>
    <span class="part part--3"><code>12 bytes</code><small>nonce, never reused with a key</small></span>
    <span class="part part--4"><code>ciphertext + tag</code><small>AES-GCM output</small></span>
  </div>
  <figcaption>The only secret needed to read the file is the right to call <code>kms:Decrypt</code> on the key</figcaption>
</figure>

A new data key per object keeps one leaked key small. Do not reuse one data key for millions of messages; and remember that rotating the KMS key does not re-wrap a data key you already stored.

## Encryption context

Every symmetric KMS operation accepts an **encryption context**: a few key-value strings that describe the data. KMS binds them to the ciphertext as additional authenticated data, so `Decrypt` must present exactly the same pairs, or it fails. That gives you two things:

- **Integrity of meaning.** A ciphertext meant for `purpose=order-export` cannot be swapped into a place that expects `purpose=invoice` and still decrypt.
- **A handle for policy and audit.** The context appears in CloudTrail in plaintext, and conditions such as `kms:EncryptionContext:app` and grant constraints can require it.

> **Note:** Encryption context is not secret and is not encrypted. Put names and ids in it, never passwords or personal data. AWS services fill it in themselves, for example EBS uses the volume id and Secrets Manager the secret's ARN.

## Rotation

Rotation replaces the key material inside a customer managed key. The key ID, ARN, alias and policy stay the same.

| Rotation | Applies to | How it works |
|---|---|---|
| **Automatic** | symmetric keys with KMS-generated material | every 365 days by default, or a period you choose |
| **On demand** | the same, plus symmetric keys with imported material | you trigger it now; the schedule does not move |
| **Manual** | asymmetric, HMAC and custom key store keys | create a new key and move the alias to it |
| AWS managed keys | all of them | yearly, fixed by AWS |

```
aws kms enable-key-rotation --key-id alias/shop-data --rotation-period-in-days 180
aws kms get-key-rotation-status --key-id alias/shop-data
aws kms rotate-key-on-demand --key-id alias/shop-data
aws kms list-key-rotations --key-id alias/shop-data
```

What rotation does and does not do:

- New encryptions use the current material; decryption automatically picks the material that encrypted each ciphertext. Applications need no change.
- KMS keeps all old material, so old data stays readable and nothing is re-encrypted. If you need the data itself under a new key, you must re-encrypt it.
- It does **not** rotate data keys that were already generated and it does not help after a data key leaks. It limits exposure of the wrapping key over time, which is mostly a compliance control.
- KMS bills a little extra for the first two rotations of a key, then no more. A key pending deletion is not rotated.

Rotation by replacement (the manual route) is what the alias is for: create the new key, `update-alias` to point `alias/shop-data` at it, and keep the old key enabled until nothing needs it.

## Retiring a key

Deleting a key destroys its key material, and everything encrypted under it becomes unreadable. KMS makes this slow on purpose.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 226" role="img" aria-label="Life cycle of a customer managed key. An Enabled key can be disabled and re-enabled. Scheduling deletion from Enabled moves it to PendingDeletion. After 7 to 30 days the key is Deleted for good. Cancelling deletion returns it to Disabled, not Enabled.">
    <defs><marker id="a2003-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="0" width="150" height="64" rx="8" /><text x="75" y="32">Enabled</text></g>
    <g class="node node--call"><rect x="330" y="0" width="200" height="64" rx="8" /><text x="430" y="32">PendingDeletion</text></g>
    <g class="node node--muted"><rect x="630" y="0" width="114" height="64" rx="8" /><text x="687" y="32">Deleted</text></g>
    <g class="node node--muted"><rect x="330" y="150" width="200" height="64" rx="8" /><text x="430" y="182">Disabled</text></g>
    <path class="edge" d="M150 32H330" marker-end="url(#a2003-arrow)" />
    <path class="edge" d="M530 32H630" marker-end="url(#a2003-arrow)" />
    <path class="edge" d="M430 64V150" marker-end="url(#a2003-arrow)" />
    <path class="edge" d="M60 64V182H330" marker-start="url(#a2003-arrow)" marker-end="url(#a2003-arrow)" />
    <text class="edge-label" x="240" y="22">schedule-key-deletion</text>
    <text class="edge-label" x="580" y="22">7-30 d</text>
    <text class="edge-label" x="440" y="112" style="text-anchor:start">cancel-key-deletion</text>
    <text class="edge-label" x="195" y="172">disable-key / enable-key</text>
  </svg>
  <figcaption>Cancelling a pending deletion leaves the key Disabled; enable it again by hand</figcaption>
</figure>

```
aws kms disable-key --key-id alias/old-shop-data
aws kms get-key-last-usage --key-id alias/old-shop-data
aws kms schedule-key-deletion --key-id alias/old-shop-data --pending-window-in-days 30
aws kms cancel-key-deletion --key-id alias/old-shop-data
```

A safe retirement runs in this order:

1. **Find the users.** Read the key policy, list the grants, and check `get-key-last-usage` (the last successful cryptographic call, with up to an hour of delay) and CloudTrail for `Decrypt` and `GenerateDataKey` calls. A service may use a key only when something happens: an encrypted EBS volume calls KMS only when it is attached, so a quiet key can still be needed.
2. **Disable the key.** Callers now fail with `DisabledException`. Wait a full business cycle (month-end jobs, restores from backup) and watch for errors. Enabling it again fixes everything.
3. **Schedule deletion** with the longest window you can stand. The window is 7 to 30 days, 30 by default; the key is unusable at once, and the real deletion can come up to 24 hours later. A condition on `kms:ScheduleKeyDeletionPendingWindowInDays` lets you enforce a minimum.
4. **Alarm on use during the window.** KMS writes a "key pending deletion" error to CloudTrail when someone tries; a CloudWatch Logs metric filter on that message plus an alarm tells you to cancel in time.
5. **Let it go.** After the window the key and its aliases are gone, with no undo.

> **Note:** Disabling or deleting a key does not break data keys you already hold in memory, and an EBS volume that is already attached keeps working. The failure arrives later, the next time the data key must be decrypted: a volume attach, an RDS restore, a restore from a backup. That delay is why a "nothing broke" test one hour after disabling a key proves little. Public keys of an asymmetric key used outside AWS keep working and keep producing ciphertext nobody will be able to decrypt.

A key that protects an RDS instance or a snapshot is covered in the RDS section: a disabled key puts the instance into an inaccessible-encryption state. Alarms and CloudTrail details are in the CloudWatch and audit sections.

> **Key idea:** Encrypt large data with a data key you get from KMS, keep the encrypted key next to the data, rotate for compliance knowing it does not re-encrypt anything, and retire a key by disabling it, waiting, scheduling deletion with the longest window and alarming on use.
