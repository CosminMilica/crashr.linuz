---
title: "Cleanup jobs"
order: 8
level: cli-and-sdks
summary: "Write a safe cleanup script: tag opt-in, age cutoff, skip what is in use, dry run by default, least-privilege policy, and run it across profiles and Regions. Example: old EBS snapshots."
topics: ["dry run", "EBS snapshots", "tags", "least privilege"]
takeaways:
  - "A cleanup script lists, filters, checks, and only then deletes; print the plan first and delete only with `--apply`."
  - "Opt in by tag: touch only resources that carry your tag, never everything that is old."
  - "A snapshot used by a registered image cannot be deleted; deregister the image first."
  - "`DryRun=True` on EC2 raises `DryRunOperation` when the call would work: that error is the success signal."
  - "Give the job its own role that may delete only tagged snapshots, using `ec2:ResourceTag/KEY` in the condition."
---

## Why clean up, and why scripts go wrong

Forgotten resources are a steady cost: old snapshots, unattached volumes, stopped instances nobody will start again. A cleanup script is the standard answer, and also the standard cause of incidents, because a bug in a script that deletes things deletes the wrong things quickly. The design rules below are what make such a script boring and safe.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 196" role="img" aria-label="A cleanup script in five steps: list tagged snapshots, keep those older than the cutoff, skip snapshots that an image uses, test with DryRun, then delete only when --apply is given. Without --apply the script only prints its plan.">
    <defs><marker id="a0208-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="124" height="60" rx="8" /><text x="62" y="20">1 list</text><text x="62" y="42">tagged</text></g>
    <g class="node node--proc"><rect x="154" y="0" width="124" height="60" rx="8" /><text x="216" y="20">2 filter</text><text x="216" y="42">old enough</text></g>
    <g class="node node--call"><rect x="308" y="0" width="124" height="60" rx="8" /><text x="370" y="20">3 skip</text><text x="370" y="42">in use</text></g>
    <g class="node node--ok"><rect x="462" y="0" width="124" height="60" rx="8" /><text x="524" y="20">4 check</text><text x="524" y="42">DryRun</text></g>
    <g class="node node--call"><rect x="616" y="0" width="124" height="60" rx="8" /><text x="678" y="20">5 delete</text><text x="678" y="42">--apply</text></g>
    <path class="edge" d="M126 30H152" marker-end="url(#a0208-arrow)" />
    <path class="edge" d="M280 30H306" marker-end="url(#a0208-arrow)" />
    <path class="edge" d="M434 30H460" marker-end="url(#a0208-arrow)" />
    <path class="edge" d="M588 30H614" marker-end="url(#a0208-arrow)" />
    <g class="node node--muted"><rect x="308" y="120" width="124" height="60" rx="8" /><text x="370" y="140">report</text><text x="370" y="162">skipped</text></g>
    <g class="node node--muted"><rect x="462" y="120" width="278" height="60" rx="8" /><text x="601" y="140">default: print plan,</text><text x="601" y="162">delete nothing</text></g>
    <path class="edge" d="M370 62V118" marker-end="url(#a0208-arrow)" />
    <path class="edge" d="M524 62V118" marker-end="url(#a0208-arrow)" />
  </svg>
  <figcaption>Every stage can only remove candidates; nothing is deleted before the last one</figcaption>
</figure>

| Rule | Why |
|---|---|
| **Dry run by default.** Delete only with an explicit `--apply` | the first run on a new account is always a surprise |
| **Opt in by tag.** Act on resources with `Project=shop`, not on "everything older than 30 days" | other teams' resources in the same account stay safe |
| **Age cutoff.** Never touch a resource younger than N days | recent snapshots may be the only restore point |
| **Check usage.** Skip anything another resource depends on | the API refuses some deletes, but not all |
| **Report.** Print one line per decision and a summary on stderr | the output is your audit log |
| **Fail visibly.** Exit non-zero if any delete failed | a scheduler can alert on it |
| **Own identity.** Run as a role that can only do this | a bug cannot reach other resources |

## What to know about snapshots

Snapshots are the best example because they cost money quietly and have rules that surprise people:

- Snapshots are **incremental**. Deleting one removes only the data nothing else refers to, so it may not shrink the bill at all; the cost shifts to the next snapshot that holds the shared blocks.
- You **cannot delete a snapshot of the root device of an image** while the image is registered, even if the image is deprecated or disabled. Deregister the image first.
- A snapshot **managed by AWS Backup** must be deleted through AWS Backup, not through EC2.
- If you delete a snapshot that **you shared**, every account that had access loses it.
- A **Recycle Bin** retention rule can keep a deleted snapshot for a while, so "deleted" is not always instant.
- For snapshots that follow a regular schedule, a lifecycle policy (Data Lifecycle Manager or AWS Backup, covered in the EBS, EFS & backups section) is better than any script. A script is for the exceptions: old manual snapshots, leftovers from a migration.

## The script

It lists snapshots that carry a tag, skips those that are too new or still in progress, protects every snapshot an image points to, and calls `DeleteSnapshot` with `DryRun` set unless you pass `--apply`. EC2 accepts a dry-run flag on most calls; the SDK reports the outcome as an exception.

```python
#!/usr/bin/env python3
"""Delete old tagged EBS snapshots that no image uses. Dry run unless --apply."""
import argparse
import sys
from datetime import datetime, timedelta, timezone

import boto3
from botocore.exceptions import BotoCoreError, ClientError


def image_snapshot_ids(ec2):
    """Snapshot ids that images owned by this account point to."""
    ids = set()
    for page in ec2.get_paginator("describe_images").paginate(Owners=["self"]):
        for image in page["Images"]:
            for mapping in image.get("BlockDeviceMappings", []):
                snapshot_id = mapping.get("Ebs", {}).get("SnapshotId")
                if snapshot_id:
                    ids.add(snapshot_id)
    return ids


def delete_snapshot(ec2, snapshot_id, apply):
    """Return 'deleted', 'allowed' (dry run would work) or 'in-use'."""
    try:
        ec2.delete_snapshot(SnapshotId=snapshot_id, DryRun=not apply)
    except ClientError as err:
        code = err.response["Error"]["Code"]
        if code == "DryRunOperation":
            return "allowed"
        if code == "InvalidSnapshot.InUse":
            return "in-use"
        raise
    return "deleted"


def main():
    parser = argparse.ArgumentParser(description="Clean up old tagged snapshots")
    parser.add_argument("--profile", help="profile from ~/.aws/config")
    parser.add_argument("--region", help="Region; default comes from the profile")
    parser.add_argument("--tag", default="Project=shop", help="only snapshots with KEY=VALUE")
    parser.add_argument("--days", type=int, default=30, help="minimum age in days")
    parser.add_argument("--apply", action="store_true", help="really delete")
    args = parser.parse_args()

    key, _, value = args.tag.partition("=")
    cutoff = datetime.now(timezone.utc) - timedelta(days=args.days)
    session = boto3.Session(profile_name=args.profile, region_name=args.region)
    ec2 = session.client("ec2")
    counts = {"deleted": 0, "allowed": 0, "in-use": 0, "failed": 0}

    try:
        protected = image_snapshot_ids(ec2)
        pages = ec2.get_paginator("describe_snapshots").paginate(
            OwnerIds=["self"],
            Filters=[{"Name": f"tag:{key}", "Values": [value]}],
        )
        for page in pages:
            for snapshot in page["Snapshots"]:
                snapshot_id = snapshot["SnapshotId"]
                if snapshot["State"] != "completed" or snapshot["StartTime"] > cutoff:
                    continue
                if snapshot_id in protected:
                    status = "in-use"
                else:
                    try:
                        status = delete_snapshot(ec2, snapshot_id, args.apply)
                    except ClientError as err:
                        status = "failed"
                        print(f"error {snapshot_id}: {err}", file=sys.stderr)
                counts[status] += 1
                print(status, snapshot_id, snapshot["StartTime"].date(), snapshot["VolumeSize"], sep="\t")
    except (BotoCoreError, ClientError) as err:
        print(f"error: {err}", file=sys.stderr)
        return 2

    mode = "applied" if args.apply else "dry run"
    print(f"{mode}: {counts}", file=sys.stderr)
    return 1 if counts["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())
```

Run it twice: first the plan, then the real thing.

```
$ python3 clean_snapshots.py --profile shop-dev --days 45
$ python3 clean_snapshots.py --profile shop-dev --days 45 --apply
```

Why it is built this way:

- **Two layers of dry run.** Without `--apply` the script still calls `DeleteSnapshot` with `DryRun=True`, so AWS checks that your role is allowed to delete that snapshot. `DryRunOperation` means "yes", and `UnauthorizedOperation` shows up as a failed row. You find permission problems before the real run.
- **Protection is computed, not hoped for.** The set of snapshot ids used by your images comes from `describe_images`. The API would refuse those deletes anyway (`InvalidSnapshot.InUse`), but the script knows ahead of time and reports it as a normal decision, not as an error.
- **The filter is server side.** `Filters` with `tag:Project` and `OwnerIds=["self"]` keep AWS from sending the snapshots of other accounts and untagged ones. The age check happens in Python, because the API has no "older than" filter.
- **One failure does not abort the run.** The inner `try` turns an error on one snapshot into a `failed` row and an exit code of 1, and the loop continues. The outer `try` stops the run for errors in listing, with exit code 2.
- **One run at a time.** The script keeps no lock, so let the scheduler prevent two runs from overlapping.

## The policy for the job

The role that runs this script needs three actions. The two `Describe` calls cannot be limited to a resource, so their `Resource` is `*`. `DeleteSnapshot` can be limited to snapshots, and a condition on the tag means that even a bug or a wrong `--tag` cannot delete an untagged snapshot:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadOnlyLookups",
      "Effect": "Allow",
      "Action": ["ec2:DescribeSnapshots", "ec2:DescribeImages"],
      "Resource": "*"
    },
    {
      "Sid": "DeleteTaggedSnapshots",
      "Effect": "Allow",
      "Action": "ec2:DeleteSnapshot",
      "Resource": "arn:aws:ec2:eu-central-1::snapshot/*",
      "Condition": {
        "StringEquals": { "ec2:ResourceTag/Project": "shop" }
      }
    }
  ]
}
```

The snapshot ARN has no account id (`::snapshot/ID`), a detail that confuses people. The policy language and how conditions are evaluated are the subject of the IAM section.

## Many accounts, many Regions

Resources live in one Region of one account, so a real cleanup runs a loop. Keep the script single-purpose and let the shell drive it, one profile and Region at a time:

```
for profile in shop-dev shop-staging; do
  for region in eu-central-1 eu-west-1; do
    echo "== $profile $region"
    python3 clean_snapshots.py --profile "$profile" --region "$region" --days 45
  done
done
```

Sign in to every profile first (`aws sso login` covers all of them when they share an `sso-session`). Add `--apply` only after you have read the plan for every pair.

## Running it unattended

Once the plan looks right, run the script on a schedule, with no one logged in:

- **Where:** a scheduled job in your pipeline tool (see the CI/CD course), or a Lambda function on a schedule (the Lambda & events section).
- **As whom:** an IAM role, never a stored key. In a pipeline that is an OIDC role, on EC2 or ECS an instance or task role; the credential chain finds it without code changes.
- **Alerting:** the exit code is the signal. A non-zero exit should page or at least post to chat.
- **Review:** keep the output of each run. It is the record of what was deleted and when.

> **Key idea:** A script that deletes resources should be a dry run until told otherwise, act only on tagged and old enough items, skip what is in use, and run under a role that cannot touch anything else.
