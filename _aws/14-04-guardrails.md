---
title: "Guardrails"
order: 4
level: block-and-file
summary: "Make every new volume encrypted, keep deleted snapshots recoverable with Recycle Bin, lock the ones that must not go, and stop public sharing."
topics: ["EBS encryption", "Recycle Bin", "snapshot lock", "block public access"]
takeaways:
  - "Encryption by default is per Region: it covers new volumes and snapshot copies, never existing ones."
  - "You cannot encrypt or re-key a volume in place: snapshot, copy with the new key, create a volume."
  - "Recycle Bin keeps deleted volumes 1 to 7 days and snapshots or AMIs up to 365, only if a rule matched."
  - "A snapshot locked in compliance mode, after its cooling-off period, can be deleted by nobody, short of closing the account."
  - "Block public access for snapshots is a Regional, account-level setting; set `block-all-sharing` in every Region."
---

## Four settings that prevent a bad day

Snapshots are your last line of defense, so they need defenses of their own. Four features cover the usual accidents and attacks. Each is a setting you make once per Region (or per snapshot) and then forget.

| Risk | Control | What it does |
|---|---|---|
| An unencrypted disk or copy gets created | **encryption by default** | every new volume and copy is encrypted |
| Someone deletes the wrong volume or snapshot | **Recycle Bin** | a deleted resource waits N days and can be restored |
| A compromised or careless admin deletes backups | **snapshot lock** | a locked snapshot cannot be deleted until the lock ends |
| A snapshot is shared with the world | **block public access** | public sharing is refused in that Region |

## Encryption by default

EBS encryption protects the data on the volume, the traffic between volume and instance, every snapshot made from it and every volume restored from those snapshots. Encryption and decryption happen on the host that runs the instance, with AES-256 data keys that AWS KMS generates and wraps with a KMS key. Your only decision is which key to use (the KMS section of this course covers key policies and rotation).

| Choice | Detail |
|---|---|
| **AWS managed key** `aws/ebs` | created for you in each Region; the default; cannot be shared with other accounts |
| **Customer managed key** | you control the policy, rotation and who can use it; needed to share encrypted snapshots or AMIs with other accounts |

You can make encryption the account default for a Region. Do it in every Region you use, including those you do not, because someone can launch there:

```
aws ec2 enable-ebs-encryption-by-default --region eu-central-1
aws ec2 modify-ebs-default-kms-key-id --kms-key-id alias/shop-ebs --region eu-central-1
aws ec2 get-ebs-encryption-by-default --region eu-central-1
```

What this does and does not do:

- It applies to **new** volumes and to snapshot copies. Existing volumes and snapshots are left alone.
- Once on in a Region, you cannot create an unencrypted volume there on purpose, and a volume or copy made from an unencrypted snapshot comes out encrypted.
- It is set per Region and per account, so repeat it for every Region and every account.
- The identity that launches instances needs permission to use the key, which matters with a customer managed key. EBS checks a key ID, alias or ARN only after the call returns, so a wrong one can look fine at first and fail a moment later.

You **cannot** turn an existing volume into an encrypted one, remove encryption, or change the key of a volume or snapshot. The way is always a copy:

```
aws ec2 create-snapshot --volume-id vol-0abc123def456789a
aws ec2 copy-snapshot --source-region eu-central-1 --source-snapshot-id snap-0abc123def456789a --encrypted --kms-key-id alias/shop-ebs
aws ec2 create-volume --snapshot-id snap-0def456abc123789b --availability-zone eu-central-1a --volume-type gp3
```

Then stop the instance, swap the volumes and delete the old one. Copying with a different key is a full copy, so expect a bigger snapshot bill for a while. Because an encrypted snapshot is encrypted forever, snapshots of encrypted volumes can never be public.

## Recycle Bin

Without a rule, a deleted snapshot, volume or EBS-backed AMI is gone at once. **Recycle Bin** retention rules change that: when something matching a rule is deleted (by a person, a script, an instance termination, or even AWS Backup and Data Lifecycle Manager), it moves to the bin for the retention period and can be restored.

| Setting | Values |
|---|---|
| Resource type | `EBS_VOLUME`, `EBS_SNAPSHOT`, `EC2_IMAGE` |
| Retention | volumes: 1 to 7 days; snapshots and AMIs: 1 to 365 days |
| Rule level | **Region-level** (everything of that type, minus resources with an exclusion tag) or **tag-level** (only resources with given tags) |
| Lock | a locked rule cannot be changed or deleted until a set unlock delay has passed |

```
aws rbin create-rule --resource-type EBS_SNAPSHOT --retention-period RetentionPeriodValue=7,RetentionPeriodUnit=DAYS --description "keep deleted snapshots a week" --lock-configuration 'UnlockDelay={UnlockDelayUnit=DAYS,UnlockDelayValue=7}'
aws ec2 list-snapshots-in-recycle-bin
aws ec2 restore-snapshot-from-recycle-bin --snapshot-id snap-0abc123def456789a
```

The first command makes a Region-level rule and locks it: changing it later takes 7 days of notice, which protects against an attacker who deletes the rule and then the snapshots. The second and third show and restore deleted snapshots.

Things to know before relying on it:

- Only resources that match a rule **at the moment of deletion** are kept. If there is no rule, there is no bin. The first rule for a type in a Region can take a short while to become active.
- Several matching rules: the longest retention wins. You cannot empty the bin by hand; items leave when their time is up.
- While in the bin you can view, restore and re-tag a resource, nothing else. Volumes in the bin count against your quotas.
- If you protect AMIs, give their snapshots a retention at least as long, or a restored AMI will have no snapshot.
- Volumes deleted by instance termination are covered. Volumes of failed launches are not.

## Snapshot lock

A locked snapshot cannot be deleted by anyone, whatever their IAM permissions. It still works for restores and copies. You choose a **mode** and a **duration** (1 to 36,500 days, or an end date).

| Mode | Who can undo it | Use for |
|---|---|---|
| **Governance** | users with the right IAM permission can unlock or change it at any time | your own retention rules; also a way to try the lock |
| **Compliance** | nobody, once the optional **cooling-off period** (1 to 72 hours) has passed; the duration can only be lengthened | regulated data and protection against a compromised admin |

```
aws ec2 lock-snapshot --snapshot-id snap-0abc123def456789a --lock-mode compliance --cool-off-period 24 --lock-duration 30
```

During the 24-hour cooling-off period, the lock can still be removed, so a mistake is fixable. After it, the only way to delete the snapshot before day 30 is to close the AWS account. Treat compliance mode like a one-way door and test the whole flow in governance mode first. Locking has no extra cost, but you pay storage for as long as the lock lasts.

## Block public access

A public snapshot can be copied by anyone in the world. One wrong `modify-snapshot-attribute` call is a classic cause of data leaks. The block is a Regional, account-wide setting with two modes:

```
aws ec2 enable-snapshot-block-public-access --state block-all-sharing --region eu-central-1
aws ec2 get-snapshot-block-public-access-state --region eu-central-1
```

`block-all-sharing` refuses new public shares and also hides any snapshot that is already public (the attribute still says public, so turning the block off brings it back). `block-new-sharing` only stops new ones. Private sharing with named accounts keeps working. The block does **not** cover public AMIs: block those separately. Because it applies to administrators too, it is a good fit for the organization-wide policies described in the Organizations section.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 142" role="img" aria-label="What happens on a delete-snapshot request. First the snapshot lock is checked: if it is locked, the request is denied. If not, the Recycle Bin is checked: if a retention rule matches, the snapshot is held in the bin and can be restored. If no rule matches, the snapshot is gone for good.">
    <defs><marker id="a1404-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="160" height="44" rx="6" /><text x="80" y="22">delete-snapshot</text></g>
    <g class="node node--call"><rect x="194" y="0" width="160" height="44" rx="6" /><text x="274" y="22">snapshot lock?</text></g>
    <g class="node node--call"><rect x="388" y="0" width="160" height="44" rx="6" /><text x="468" y="22">retention rule?</text></g>
    <g class="node node--muted"><rect x="582" y="0" width="160" height="44" rx="6" /><text x="662" y="22">gone for good</text></g>
    <g class="node node--ok"><rect x="194" y="94" width="160" height="44" rx="6" /><text x="274" y="116">request denied</text></g>
    <g class="node node--ok"><rect x="388" y="94" width="160" height="44" rx="6" /><text x="468" y="116">held in the bin</text></g>
    <path class="edge" d="M160 22H194" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M354 22H388" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M548 22H582" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M274 44V94" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M468 44V94" marker-end="url(#a1404-arrow)" />
    <text class="edge-label" x="371" y="14">no</text>
    <text class="edge-label" x="565" y="14">no</text>
    <text class="edge-label" x="292" y="73">yes</text>
    <text class="edge-label" x="486" y="73">yes</text>
  </svg>
  <figcaption>A lock stops the delete; a retention rule only delays it, and with neither the snapshot is gone</figcaption>
</figure>

> **Key idea:** Switch on encryption by default, a locked Recycle Bin rule, snapshot lock for the backups that matter and public-access blocking in every Region, because none of them can be added after the damage is done.
