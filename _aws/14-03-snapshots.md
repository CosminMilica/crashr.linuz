---
title: "Snapshots"
order: 3
level: block-and-file
summary: "How incremental EBS snapshots work and are billed, taking consistent ones, restoring with lazy loading and fast snapshot restore, copying, sharing and archiving."
topics: ["EBS snapshot", "fast snapshot restore", "copy-snapshot", "archive"]
takeaways:
  - "Only the first snapshot is full; later ones store changed blocks, so you pay for changed data, not for volume size."
  - "A snapshot holds only what was written to disk, so pause writes or use `create-snapshots` for crash-consistent sets."
  - "A volume restored from a snapshot loads blocks lazily, so first reads are slow until FSR or initialization."
  - "Fast snapshot restore bills per snapshot per AZ per hour while on, with a default of 5 enabled snapshots per Region."
  - "Copying is how snapshots reach another Region or key; re-encrypting with a different key makes a full copy."
---

## Incremental, but each one restores whole

A **snapshot** is a point-in-time copy of a volume, stored by AWS, outside your volume and not as objects in a bucket you can see. The first snapshot of a volume is **full**: it holds every block that was ever written. Each later snapshot holds only the blocks that **changed** since the one before, and points at the older snapshots for the rest. You can still create a complete volume from any single snapshot, because the chain of pointers is followed for you.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 134" role="img" aria-label="Three snapshots of one volume. Snap A stores 10 GiB, the whole first state. Snap B stores 4 GiB that changed and refers back to A for the other 6 GiB. Snap C stores 2 GiB of new data and refers back to B and A. Below them, the bill is the sum of what each stores: 10 plus 4 plus 2, which is 16 GiB.">
    <defs><marker id="a1403-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="200" height="44" rx="6" /><text x="100" y="22">Snap A: 10 GiB</text></g>
    <g class="node node--proc"><rect x="270" y="0" width="200" height="44" rx="6" /><text x="370" y="22">Snap B: 4 GiB</text></g>
    <g class="node node--proc"><rect x="540" y="0" width="200" height="44" rx="6" /><text x="640" y="22">Snap C: 2 GiB</text></g>
    <path class="edge" d="M270 22H200" marker-end="url(#a1403-arrow)" />
    <path class="edge" d="M540 22H470" marker-end="url(#a1403-arrow)" />
    <text class="edge-label" x="235" y="14">refers</text>
    <text class="edge-label" x="505" y="14">refers</text>
    <g class="node node--ok"><rect x="110" y="86" width="520" height="44" rx="6" /><text x="370" y="108">billed: 10 + 4 + 2 = 16 GiB</text></g>
  </svg>
  <figcaption>Each snapshot stores only new or changed blocks; the bill is the sum of what each one stores</figcaption>
</figure>

Three consequences for operations:

- **Size and cost follow data, not volume size.** A 200 GiB volume holding 50 GiB gives a 50 GiB first snapshot.
- **Deleting one snapshot frees only the blocks nobody else uses.** Blocks it shares with later snapshots move to their account. Deleting an old snapshot therefore may not lower the bill, and you never need the older ones to restore from the newest. The only costly mistake is deleting a snapshot an AMI uses (that is blocked) or one you still need.
- **The first snapshot after a change of KMS key, or one shared from another account, is full again.** The chain breaks where the encryption key changes.

Frequent snapshots are cheap because each holds little. What costs money is churn: a volume that rewrites most of its blocks every day makes full-sized snapshots every day.

TRIM helps: when the guest operating system trims deleted blocks (Linux does it with `fstrim` or the `discard` mount option), later snapshots leave them out.

## Taking one

Snapshot creation is asynchronous. The call returns at once with the state `pending`, and the snapshot becomes `completed` when all blocks have been copied, which can take hours for a busy volume. You can keep using the volume during that time, and the snapshot still reflects the moment of the request.

```
aws ec2 create-snapshot --volume-id vol-0abc123def456789a --description "shop-worker data" --tag-specifications 'ResourceType=snapshot,Tags=[{Key=Name,Value=shop-worker-data},{Key=backup,Value=daily}]'
aws ec2 wait snapshot-completed --snapshot-ids snap-0abc123def456789a
```

A snapshot contains **only what has reached the volume**. Data an application or the page cache still holds in memory is not in it, so a database may restore to a state that needs crash recovery. The documentation's advice:

- Pause writes, or unmount the file system, before the snapshot is requested; you can resume once it is `pending`.
- For the root volume of an instance, stop the instance first if you can.
- For a database, use the database's own flush or backup mode (the RDS section covers the managed way) and take the snapshot inside that window.

For an instance with several volumes, `create-snapshots` takes one **crash-consistent set** at the same moment, so that a data volume and a log volume agree with each other:

```
aws ec2 create-snapshots --instance-specification InstanceId=i-0abc123def456789a,ExcludeBootVolume=true --copy-tags-from-source volume --tag-specifications 'ResourceType=snapshot,Tags=[{Key=set,Value=shop-worker}]'
```

If any snapshot in the set fails, all the others in it are put in the `error` state too. Tag the set so you can find and copy its members together. AWS Backup makes the same multi-volume, crash-consistent snapshot by default when it backs up an instance (see the AWS Backup modules).

## Restoring and the first-read penalty

You restore by creating a volume from the snapshot, in any AZ of the Region, and you can make it bigger or change its type at the same time:

```
aws ec2 create-volume --snapshot-id snap-0abc123def456789a --availability-zone eu-central-1b --volume-type gp3
```

The volume is usable at once, but its blocks are **loaded lazily** from the snapshot. The first read of each block waits for the download, so the new volume can be several times slower than its provisioned speed until every block has been touched. This is what makes a "restored" database feel sick for an hour, or a fleet launched from one AMI slow on boot. An empty volume has no such effect. Three ways to deal with it:

| Option | How it works | Cost shape | Best when |
|---|---|---|---|
| **Initialization rate** | `create-volume --volume-initialization-rate 300` sets a steady load speed from 100 to 300 MiB/s | none beyond the volume | you restore a few volumes and need a predictable finish time |
| **Fast snapshot restore (FSR)** | volumes created from the snapshot in the enabled AZs are fully initialized at creation | per snapshot, per AZ, per hour enabled, at least one hour | many volumes from one golden snapshot, or an Auto Scaling group launching from one AMI |
| **Manual initialization** | read every block of the device once (for example with `fio` or `dd`) | the I/O only | one-off, and you can wait |

FSR is the expensive one, so it is switched on for specific snapshots and AZs and off again when done:

```
aws ec2 enable-fast-snapshot-restores --availability-zones eu-central-1a eu-central-1b --source-snapshot-ids snap-0abc123def456789a
aws ec2 describe-fast-snapshot-restores --filters Name=state,Values=enabled
aws ec2 disable-fast-snapshot-restores --availability-zones eu-central-1a eu-central-1b --source-snapshot-ids snap-0abc123def456789a
```

Rules to remember: it is enabled per snapshot **and** AZ, a copy or a new snapshot taken from a restored volume does not inherit it, it works for snapshots up to 16 TiB, and you may enable at most 5 snapshots per Region by default. A restore is also limited by the snapshot's volume creation credits, so FSR does not mean an unlimited burst of volumes. For volumes above 64,000 IOPS or 1,000 MiB/s, initialize manually as well.

## Copy, share, archive

**Copy.** `copy-snapshot` runs in the **destination** Region and names the source. It is the tool for disaster recovery in a second Region, for re-encrypting with another key, and for encrypting an unencrypted snapshot.

```
aws ec2 copy-snapshot --region eu-west-1 --source-region eu-central-1 --source-snapshot-id snap-0abc123def456789a --encrypted --kms-key-id alias/shop-backup --description "shop-worker data, DR copy"
```

A copy has its own ID, does not carry your tags (add them in the call), and the first copy to a Region is full; later ones from the same chain are incremental if the key is unchanged. A copy with a different key is a complete copy and costs accordingly. There is a limit of 20 concurrent copies per destination.

**Share.** You can share a snapshot with named accounts, which can then create volumes from it:

```
aws ec2 modify-snapshot-attribute --snapshot-id snap-0abc123def456789a --attribute createVolumePermission --operation-type add --user-ids 123456789012
```

An encrypted snapshot can be shared only with specific accounts (never public), and its key must be a customer managed one that you also allow them to use, because an AWS managed key cannot be shared. Making a snapshot public is almost always a leak; the Guardrails module shows how to block it for the whole Region.

**Archive.** Snapshots you keep for compliance and almost never restore can move to the **archive tier**, which offers up to 75% lower storage cost. When you archive, the incremental snapshot becomes a full one, which is why it only pays off for snapshots kept 90 days or longer (the tier has a 90-day minimum, billed pro rata if you delete earlier) and why you archive monthly or yearly points, not daily ones. Restoring one back to the standard tier is billed per GB. You can archive at most 25 snapshots per volume.

```
aws ec2 modify-snapshot-tier --snapshot-id snap-0abc123def456789a --storage-tier archive
```

Snapshots tie in with images too: an AMI keeps its root snapshot alive, and deregistering the AMI does not remove it unless you ask, as the [AMI module]({{ site.baseurl }}{% link _aws/09-03-amis.md %}) showed.

> **Key idea:** Snapshots are cheap because they are incremental, but they hold only what is on disk, a restored volume is slow until its blocks load, and every Region, key or account change makes a copy you pay for.
