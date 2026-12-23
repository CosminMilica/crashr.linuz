---
title: "Attach & grow"
order: 2
level: block-and-file
summary: "Attach a volume, find its device on a Nitro instance, mount it safely at boot, then resize it online and grow the partition and file system."
topics: ["attach-volume", "modify-volume", "growpart", "fstab"]
takeaways:
  - "A volume attaches only to an instance in the same AZ; on Nitro the device shows up as `/dev/nvme1n1`, whatever name you gave."
  - "Mount by UUID with `nofail` in `/etc/fstab`, and test with `mount -a` before you reboot."
  - "`modify-volume` grows a volume, changes its type or IOPS online, but it can never shrink and has a limit of four changes per day."
  - "After the volume grows, you still run `growpart` for a partition, then `xfs_growfs` or `resize2fs` for the file system."
  - "Detached `available` volumes keep billing until you delete them, so list and tag them regularly."
---

## Attach a volume

The volume and the instance must be in the **same Availability Zone**. Attaching takes one call and a waiter:

```
aws ec2 attach-volume --volume-id vol-0abc123def456789a --instance-id i-0abc123def456789a --device /dev/sdf
aws ec2 wait volume-in-use --volume-ids vol-0abc123def456789a
```

The `--device` name is a request, not a promise. On current (Nitro) instances EBS volumes are NVMe devices, named in the order the kernel finds them: `/dev/nvme0n1` is usually the root disk and the new one may be `/dev/nvme1n1` today and a different name after a reboot. Do not hard-code it. Two stable handles exist: the **volume ID**, which the NVMe driver exposes as the device serial number, and the **file system UUID**.

```
lsblk -o NAME,SIZE,TYPE,MOUNTPOINT,SERIAL
```

The `SERIAL` column holds the volume ID without the dash (`vol0abc123def456789a`), so you can match a disk to the volume you attached. How many volumes one instance can take depends on its type; an attach beyond the limit fails with `AttachmentLimitExceeded`.

## Format and mount

A new empty volume has no file system. A volume made from a snapshot usually does, and running `mkfs` on it would wipe the data, so look first. If you need a refresher on file systems and `fstab`, the Linux course covers [file systems and mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}).

```
sudo file -s /dev/nvme1n1
sudo mkfs -t xfs /dev/nvme1n1
sudo mkdir /data
sudo mount /dev/nvme1n1 /data
sudo blkid /dev/nvme1n1
```

`file -s` prints just `data` for an empty device and names the file system otherwise. `blkid` prints the UUID. Put it in `/etc/fstab`:

```
UUID=3f0a5c1e-2b7d-4e8a-9c1d-5a6b7c8d9e0f  /data  xfs  defaults,nofail  0  2
```

Two details protect the boot. The UUID, not `/dev/nvme1n1`, survives a device renumbering. And `nofail` lets the instance finish booting if the volume is missing, for example after someone detached it; without it, boot drops to emergency mode and you need the console to fix it. Always run `sudo mount -a` after editing the file: an error shows up now, not at the next reboot.

## Resize online

**Elastic Volumes** lets you change a volume's size, type, IOPS and throughput while it is attached and in use, on every current instance type. Take a snapshot first as a way back, because a volume cannot shrink afterwards:

```
aws ec2 create-snapshot --volume-id vol-0abc123def456789a --description "before resize"
aws ec2 modify-volume --volume-id vol-0abc123def456789a --size 200
aws ec2 describe-volumes-modifications --volume-ids vol-0abc123def456789a --query 'VolumesModifications[0].[ModificationState,Progress]' --output text
```

A modification moves through three states: `modifying`, then `optimizing`, then `completed`. A larger size is available as soon as it reaches `optimizing`, usually within seconds. A change of type or performance can take from minutes to hours (about six hours for a full 1 TiB volume), and performance during `optimizing` sits between the old and new settings but never below the old one.

| Rule | Detail |
|---|---|
| Grow only | A volume can never shrink. To go smaller, create a smaller volume and copy the data with `rsync`. |
| Rate limit | One change at a time per volume, and at most four changes in a rolling 24 hours. |
| No cancel | A request cannot be cancelled once submitted. |
| Cost | The change is free; you pay the new configuration from the start of the modification. |
| New limits | Size and performance must fit the limits of the (new) type: for example `gp3` needs 500 IOPS per GiB at most. |
| Boot volume over 2 TiB | The disk needs a GPT partition table and GRUB 2; many older Linux images use MBR and stop at 2 TiB. |

Changing `gp2` to `gp3` is the same call: `aws ec2 modify-volume --volume-id vol-0abc123def456789a --volume-type gp3`. TRIM settings can change with some type changes and take effect after the next detach and attach.

## Grow the partition and the file system

The volume is bigger now, but the layers above it are not. Work from the bottom up:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 104" role="img" aria-label="Four steps to grow a disk, left to right. Two steps use the AWS API: take a snapshot, then run modify-volume until it is optimizing. Two steps run inside the instance: growpart extends the partition, then xfs_growfs or resize2fs extends the file system.">
    <defs><marker id="a1402-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="-2" y="0" width="342" height="102" rx="8" />
    <rect class="band" x="404" y="0" width="340" height="102" rx="8" />
    <text class="band-label" x="10" y="14">AWS API</text>
    <text class="band-label" x="416" y="14">inside the instance</text>
    <g class="node node--call"><rect x="10" y="36" width="130" height="44" rx="6" /><text x="75" y="58">snapshot</text></g>
    <g class="node node--call"><rect x="204" y="36" width="130" height="44" rx="6" /><text x="269" y="58">modify-vol</text></g>
    <g class="node node--proc"><rect x="414" y="36" width="130" height="44" rx="6" /><text x="479" y="58">growpart</text></g>
    <g class="node node--proc"><rect x="604" y="36" width="130" height="44" rx="6" /><text x="669" y="58">xfs_growfs</text></g>
    <path class="edge" d="M140 58H204" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M334 58H414" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M544 58H604" marker-end="url(#a1402-arrow)" />
    <text class="edge-label" x="172" y="50">undo</text>
    <text class="edge-label" x="374" y="50">resized</text>
    <text class="edge-label" x="574" y="50">grow</text>
  </svg>
  <figcaption>The API step makes the disk bigger; the instance steps make the partition and the file system use it</figcaption>
</figure>

First see what you have. If the disk has a partition, its size is smaller than the disk. If the file system sits directly on the disk, there is no partition and you can skip `growpart`. (Partition tables are explained in [Partition tables]({{ site.baseurl }}{% link _modules/04-01-partitions.md %}); with LVM you also extend the physical volume and the logical volume, see [LVM]({{ site.baseurl }}{% link _modules/04-04-lvm.md %}).)

```
lsblk
sudo growpart /dev/nvme0n1 1
sudo xfs_growfs -d /
df -hT
```

`growpart` takes the **disk** and the partition **number**, with a space between them (`/dev/nvme0n1` and `1`, not `nvme0n1p1`). `xfs_growfs` takes the **mount point**. For ext4 use `resize2fs` on the **device**:

| File system | Command | Argument |
|---|---|---|
| XFS | `sudo xfs_growfs -d /data` | the mount point |
| ext4 | `sudo resize2fs /dev/nvme0n1p1` | the partition or device |

Both grow a mounted file system online. XFS can never be shrunk, which fits the volume rule above.

> **Note:** `growpart` needs a little free space to create a temporary directory. On a root disk that is 100% full it fails with "No space left on device"; free a few megabytes first.

## Detach, delete and the cost of forgetting

Unmount the file system first, then detach, and delete the volume if you no longer need it:

```
aws ec2 detach-volume --volume-id vol-0abc123def456789a
aws ec2 wait volume-available --volume-ids vol-0abc123def456789a
aws ec2 delete-volume --volume-id vol-0abc123def456789a
```

A volume in the `available` state is attached to nothing and still billed for its full size and any extra IOPS. They pile up after terminated instances (the root volume goes with the instance by default, but volumes you attached later stay, as the [lifecycle module]({{ site.baseurl }}{% link _aws/09-07-lifecycle.md %}) explains). A periodic report catches them:

```
aws ec2 describe-volumes --filters Name=status,Values=available --query 'Volumes[].[VolumeId,Size,VolumeType,CreateTime]' --output table
```

Snapshot anything you are not sure about before deleting it. The [cleanup scripts module]({{ site.baseurl }}{% link _aws/02-08-cleanup-jobs.md %}) shows how to make such a sweep safe (opt-in tag, age cutoff, dry run).

## Multi-Attach

A `io1`, `io2` or `io2a` volume with **Multi-Attach** turned on can be attached to up to 16 Nitro instances in the same AZ at once, each with full read and write access. XFS and ext4 are not made for that and will corrupt data when two hosts write. Use it only with a cluster-aware file system or an application that coordinates writes, and not as a poor man's shared folder: for that, the file system service in the next modules is the right tool. A Multi-Attach volume cannot be a boot volume and cannot be enabled at instance launch.

> **Key idea:** A resize has two halves: the API makes the volume bigger (online, grow-only, four times a day), then you grow the partition and file system yourself, and an unattached volume keeps billing until someone deletes it.
