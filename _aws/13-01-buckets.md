---
title: "Buckets & keys"
order: 1
level: s3
summary: "What a general purpose bucket is, how to name one safely, how keys and prefixes really work, the consistency model, size limits and the request rates to design for."
topics: ["bucket", "object key", "prefix", "multipart upload"]
takeaways:
  - "A bucket name and Region are fixed for life; create buckets in your account regional namespace so nobody else can take the name."
  - "An account regional name ends in `-ACCOUNTID-REGION-an`, which leaves 34 characters for your own part in `eu-central-1`."
  - "S3 is flat: `images/logo.png` is one key, and a prefix plus `Delimiter=/` only gives a folder view when listing."
  - "Reads after a PUT or DELETE are strongly consistent, but two concurrent writers to one key are last writer wins."
  - "One PUT is capped at 5 GB; use multipart upload above 100 MB, and clean up uploads that never finish."
---

## What S3 gives you

**Amazon S3** stores **objects** (a file plus its metadata) in **buckets**. You do not mount it and you do not manage disks. You call an HTTPS API (`PutObject`, `GetObject`, `ListObjectsV2`, `DeleteObject`), and S3 keeps the data on many servers in at least three Availability Zones. The capacity is unlimited: a bucket has no maximum size and no limit on the number of objects.

S3 has four kinds of bucket: general purpose, directory (S3 Express One Zone, single-digit millisecond latency in one AZ), table and vector buckets. This section is about **general purpose buckets**, the original type and the right default. The shop uses one for product images and one for exports and backups.

Where S3 fits among the other storage services, and how it differs from a disk, is simple. An EBS volume is a block device that one instance mounts. EFS is a shared filesystem. S3 is an API for whole objects: you can replace an object, but you cannot append to it or edit a byte in the middle.

## Naming a bucket

By default a bucket lives in a **global namespace**: the name must be unique across every account and every Region of the partition (the standard Regions are one partition, China and GovCloud are others). The first account to create a name owns it. When that account deletes the bucket, anyone can create the same name, and they will receive requests that were meant for the old bucket. The default rules:

| Rule | Value |
|---|---|
| length | 3 to 63 characters |
| allowed | lowercase letters, digits, hyphens, periods |
| start and end | a letter or a digit |
| not allowed | two periods in a row, an IP address format, the prefixes `xn--`, `sthree-`, `amzn-s3-demo-`, and the suffixes `-s3alias`, `--ol-s3`, `.mrap`, `--x-s3`, `--table-s3` |
| fixed after creation | the name and the Region, so a rename means a new bucket and a copy |

Avoid periods in names: the wildcard TLS certificate of the virtual-hosted URL does not match a bucket name with dots, and Transfer Acceleration refuses them. Never put anything sensitive in the name, because it shows in URLs and logs.

### The account regional namespace

The global namespace has a security problem: an attacker can register a bucket name that your template or script expects to create later, or grab a name after you delete it. The fix is the **account regional namespace**. You choose a prefix and S3 appends your account ID and the Region, then `-an`. Only your account can create names with that suffix, and no other account can ever re-create one.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>shop-images</code><small>your prefix</small></span>
    <span class="part part--2"><code>-123456789012</code><small>account ID</small></span>
    <span class="part part--3"><code>-eu-central-1</code><small>Region</small></span>
    <span class="part part--4"><code>-an</code><small>marks the namespace</small></span>
  </div>
  <figcaption>A bucket name in the account regional namespace: the suffix is 29 characters here, so your prefix can use 34 of the 63</figcaption>
</figure>

```
aws s3api create-bucket \
  --bucket shop-images-123456789012-eu-central-1-an \
  --bucket-namespace account-regional \
  --region eu-central-1 \
  --create-bucket-configuration LocationConstraint=eu-central-1
```

In a CloudFormation template the same thing is `BucketNamespace: account-regional` plus `BucketNamePrefix`, and the pseudo parameters `AWS::AccountId` and `AWS::Region` build the full name if you prefer to spell it out. The namespace works in every Region except Middle East (Bahrain) and Middle East (UAE), and every S3 feature and every AWS service accepts these buckets as usual. Use it for new buckets. For old global buckets that you must keep, the SDK and CLI option **expected bucket owner** (`--expected-bucket-owner` on `s3api` commands) makes a call fail if the bucket belongs to a different account than you think.

To make it the only way, add a statement that denies `s3:CreateBucket` when the condition key `s3:x-amz-bucket-namespace` is not `account-regional`. Put it in an identity policy, or for the whole organization in an SCP ([Service control policies]({{ site.baseurl }}{% link _aws/05-05-service-control-policies.md %})) or an RCP.

> **Note:** Outside `us-east-1` the create call needs the `LocationConstraint` of the Region, as above. A bucket name you try to create that already exists gives `BucketAlreadyExists` (someone else owns it) or `BucketAlreadyOwnedByYou` (you do). Each account starts with a quota of 10,000 general purpose buckets, which you can raise.

Create buckets with Terraform or CloudFormation, not by hand, and decide the permanent settings (name, Region, Object Lock) before the first object. Buckets are cheap, so split by purpose and by lifecycle: one bucket per data class (public images, private exports, logs), not one bucket with folder rules. The other modules in this section set the policies, encryption and lifecycle per bucket, and the accounts section explains why the production data sits in its own account.

## Objects, keys and prefixes

An object is addressed by **bucket + key** (plus a version ID if the bucket is versioned). The key is a UTF-8 string of up to 1,024 bytes, case sensitive. There is no directory tree. The slash in `images/products/p-1001.jpg` is just a character, and `images/products/` is a **prefix**: the beginning of the key. The console draws folders by splitting keys at `/`, and "creating a folder" there writes a zero-byte object whose key ends in `/`.

You still get a folder view when you list, with two parameters of `ListObjectsV2`:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 128" role="img" aria-label="Four keys in a bucket are listed with prefix images/ and delimiter slash. The result has one entry in Contents, images/logo.png, and one entry in CommonPrefixes, images/products/, which stands for all keys below it.">
    <defs><marker id="a1301-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="262" height="124" rx="8" /><text x="131" y="24">images/logo.png</text><text x="131" y="50">images/products/p-1001.jpg</text><text x="131" y="76">images/products/p-1002.jpg</text><text x="131" y="102">exports/orders-2026-12.csv</text></g>
    <g class="node node--call"><rect x="306" y="30" width="150" height="64" rx="8" /><text x="381" y="52">prefix images/</text><text x="381" y="76">delimiter /</text></g>
    <g class="node node--ok"><rect x="500" y="0" width="244" height="56" rx="8" /><text x="622" y="20">Contents</text><text x="622" y="40">images/logo.png</text></g>
    <g class="node node--proc"><rect x="500" y="68" width="244" height="56" rx="8" /><text x="622" y="88">CommonPrefixes</text><text x="622" y="108">images/products/</text></g>
    <path class="edge" d="M262 62H306" marker-end="url(#a1301-arrow)" />
    <path class="edge" d="M456 52H478V28H500" marker-end="url(#a1301-arrow)" />
    <path class="edge" d="M456 72H478V96H500" marker-end="url(#a1301-arrow)" />
  </svg>
  <figcaption>The delimiter rolls every key below the next slash into one common prefix, so one request browses one level, however many millions of keys sit below it</figcaption>
</figure>

Some rules that follow from a flat key space:

- **There is no rename and no move.** `aws s3 mv` copies the object to the new key and deletes the old one. A copy of an object over 5 GB must itself be multipart. Metadata like `Content-Type` also cannot be edited in place: you copy the object onto itself with new metadata.
- **A key is not a path.** `a//b` and `a/b` are different keys, and `a/../b` is just a key with dots in it. Keep keys to letters, digits, `/`, `-`, `_` and `.`; other characters need URL encoding in some tools.
- **Listing is the slow, paid operation.** Each list call returns at most 1,000 keys. Plan keys so that you can list a narrow prefix (`orders/2026/12/`) instead of the whole bucket, or use an S3 Inventory report (the Events module) for audits.
- **Dates and IDs make good key parts, a hash is rarely needed.** S3 spreads load by itself.

## Consistency, concurrency and conditional writes

S3 is **strongly consistent** for objects in every Region. After a successful `PUT` or `DELETE` returns, any `GET`, `HEAD` or `LIST` sees the result: the new object is in the listing, an overwritten object returns the new bytes, a deleted one is gone. Tags, ACLs and metadata reads are consistent as well. Writes to one key are atomic, so a reader gets the old object or the new one, never half of each.

Two things are not covered. **Bucket configuration** (versioning, policies, lifecycle) is eventually consistent: after you first turn on versioning, wait about 15 minutes before depending on it, and a freshly deleted bucket may still show in a bucket list for a short time. And **there is no locking between writers**: if two clients write the same key at the same moment, the later timestamp wins, and an update across two keys is never atomic.

When two writers can race, make the request conditional. `If-None-Match: *` on a `PutObject` succeeds only if no object with that key exists, which gives you a safe "create once" for lock files and idempotent jobs. `If-Match` with an ETag replaces an object only if it is still the one you read. A failed condition returns `412 Precondition Failed`, and a delete that races the write gives `409 Conflict`; your code decides whether to retry or give up. Conditional writes need Signature Version 4, which every current SDK uses.

## Size limits and the request rate

| Item | Limit |
|---|---|
| one `PUT` or one `CopyObject` | up to 5 GB |
| object, with multipart upload | up to about 50 TB (48.8 TiB) |
| multipart: parts per upload | 1 to 10,000 |
| multipart: part size | 5 MiB to 5 GiB (the last part can be smaller) |
| key length | 1,024 bytes |
| general purpose buckets per account | 10,000 by default |
| request rate | at least 3,500 write (PUT, COPY, POST, DELETE) and 11,000 read (GET, HEAD) requests per second **per partitioned prefix** |

The request rate is per prefix and it grows by itself as traffic grows. You can add more prefixes to spread a very hot workload, and S3 answers `503 Slow Down` while it scales. The fix for `503` is retry with backoff, which the SDKs and CLI already do (see the retries module in the CLI section), and for large objects a client that uses parallel byte ranges. Use the current SDK or the CLI for transfers: their **transfer manager** splits big files into parts, uploads them in parallel and retries single parts.

### Multipart uploads leave bills behind

A multipart upload has three calls: create (you get an upload ID), upload parts, complete. Until you complete or abort it, S3 keeps and bills the parts you sent, and **no listing of the bucket shows them**. A job that crashes halfway leaves invisible gigabytes. Find them and abort them:

```
aws s3api list-multipart-uploads --bucket shop-images-123456789012-eu-central-1-an
aws s3api abort-multipart-upload \
  --bucket shop-images-123456789012-eu-central-1-an --key exports/orders-2026-12.csv \
  --upload-id EXAMPLE-UPLOAD-ID
```

The permanent fix is a lifecycle rule with `AbortIncompleteMultipartUpload`, in the Lifecycle module. Put it on every bucket.

## Addresses

The same bucket has two URL styles. **Virtual-hosted style** puts the bucket in the host name: `https://shop-images-123456789012-eu-central-1-an.s3.eu-central-1.amazonaws.com/images/logo.png`. **Path style** puts it in the path: `https://s3.eu-central-1.amazonaws.com/shop-images-123456789012-eu-central-1-an/images/logo.png`. Both work today, but use virtual-hosted style, which the SDKs choose by default, and do not publish path-style links in a web page. Inside a VPC, the traffic should use a gateway endpoint ([Gateway endpoints]({{ site.baseurl }}{% link _aws/07-03-gateway-endpoints.md %})), and an S3 ARN is `arn:aws:s3:::BUCKET` for the bucket and `arn:aws:s3:::BUCKET/KEY` for objects, with no account ID or Region in it.

When an upload checks integrity, current SDKs compute a checksum (CRC64NVME by default, others such as SHA-256 on request) and S3 verifies it, so a corrupted upload fails instead of being stored.

> **Key idea:** A bucket is a permanent, globally named container of flat key-value objects: pick the name in your account regional namespace, treat prefixes as a listing convenience, and expect strong consistency but no locking.
