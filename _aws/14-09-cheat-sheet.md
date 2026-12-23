---
title: "Cheat sheet"
order: 9
level: block-and-file
summary: "Section 14 on one page: EBS types and resizing, snapshots, guardrails, EFS modes and mounts, AWS Backup plans, vaults and restore testing."
topics: ["cheat sheet"]
---

## EBS, EFS & backups on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-01-volume-types.md %}">Volume types</a></h3>
    <dl>
      <dt>gp3</dt><dd>default; 3,000 IOPS and 125 MiB/s included; up to 80,000 IOPS, 2,000 MiB/s</dd>
      <dt>gp3 ratios</dt><dd>500 IOPS per GiB; 0.25 MiB/s per IOPS</dd>
      <dt>gp2</dt><dd>3 IOPS per GiB, burst credits; convert to gp3 online</dd>
      <dt>io2</dt><dd>up to 256,000 IOPS, 4,000 MiB/s, 99.999% durable</dd>
      <dt>st1, sc1</dt><dd>HDD, sequential only, 500 and 250 MiB/s, no boot</dd>
      <dt>limits</dt><dd>one AZ; the instance's EBS limit caps the volume</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-02-attach-and-grow.md %}">Attach &amp; grow</a></h3>
    <dl>
      <dt>attach</dt><dd><code>aws ec2 attach-volume ...</code> then <code>wait volume-in-use</code></dd>
      <dt>find disk</dt><dd><code>lsblk -o +SERIAL</code>; serial is the volume ID</dd>
      <dt>mount</dt><dd><code>mkfs -t xfs</code>; fstab by UUID with <code>nofail</code></dd>
      <dt>resize</dt><dd><code>aws ec2 modify-volume --size N</code>; grow only, 4 per 24 h</dd>
      <dt>XFS</dt><dd><code>growpart DISK 1</code> then <code>xfs_growfs -d /mount</code></dd>
      <dt>ext4</dt><dd><code>growpart DISK 1</code> then <code>resize2fs /dev/PART</code></dd>
      <dt>leaks</dt><dd>list <code>status=available</code> volumes; they still bill</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-03-snapshots.md %}">Snapshots</a></h3>
    <dl>
      <dt>model</dt><dd>first full, then changed blocks; billed on data stored</dd>
      <dt>take</dt><dd><code>create-snapshot</code>, <code>wait snapshot-completed</code></dd>
      <dt>set</dt><dd><code>create-snapshots</code>: all volumes of an instance, same moment</dd>
      <dt>consistency</dt><dd>only data already on disk; pause writes first</dd>
      <dt>restore</dt><dd>lazy load; slow first reads; fix with FSR or initialization rate</dd>
      <dt>FSR</dt><dd>per snapshot per AZ per hour; default 5 snapshots per Region</dd>
      <dt>archive</dt><dd>up to 75% cheaper, 90-day minimum, becomes a full snapshot</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-04-guardrails.md %}">Guardrails</a></h3>
    <dl>
      <dt>encrypt by default</dt><dd><code>enable-ebs-encryption-by-default</code> per Region</dd>
      <dt>encrypt old disk</dt><dd>snapshot, <code>copy-snapshot --encrypted</code>, create volume</dd>
      <dt>Recycle Bin</dt><dd><code>aws rbin create-rule</code>; volumes 1-7 days, snapshots 1-365</dd>
      <dt>lock</dt><dd><code>lock-snapshot</code>: governance, or compliance with 1-72 h cooling-off</dd>
      <dt>public</dt><dd><code>enable-snapshot-block-public-access --state block-all-sharing</code></dd>
      <dt>sharing</dt><dd>encrypted snapshots need a customer managed key, never public</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-05-efs.md %}">EFS</a></h3>
    <dl>
      <dt>what</dt><dd>managed NFS 4.x, Linux only, grows by itself</dd>
      <dt>reach</dt><dd>one mount target per AZ; security group allows TCP 2049</dd>
      <dt>types</dt><dd>Regional (multi-AZ, default) or One Zone</dd>
      <dt>mount</dt><dd><code>mount -t efs -o tls fs-ID:/ /mnt/x</code> (<code>amazon-efs-utils</code>)</dd>
      <dt>fstab</dt><dd><code>_netdev,noresvport,tls,iam,nofail</code></dd>
      <dt>access point</dt><dd>forces a POSIX user and a root directory</dd>
      <dt>encryption</dt><dd>at rest always on for new file systems; in transit needs <code>tls</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-06-efs-tuning.md %}">EFS tuning</a></h3>
    <dl>
      <dt>performance</dt><dd>General Purpose; Max I/O is legacy and fixed at creation</dd>
      <dt>throughput</dt><dd>Elastic by default; Provisioned if steady and known</dd>
      <dt>Bursting</dt><dd>50 MiB/s per TiB baseline, burst to 100; credits run out</dd>
      <dt>lock-in</dt><dd>raising Provisioned: wait 24 h before the next change</dd>
      <dt>lifecycle</dt><dd>IA after 30 days, Archive after 90, Archive needs Elastic</dd>
      <dt>watch</dt><dd><code>PercentIOLimit</code>, <code>BurstCreditBalance</code>, <code>MeteredIOBytes</code></dd>
      <dt>protect</dt><dd>AWS Backup, or replication with a 15 minute RPO</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-07-backup-plans.md %}">Backup plans</a></h3>
    <dl>
      <dt>objects</dt><dd>plan, rules, selection, job, recovery point, vault</dd>
      <dt>select</dt><dd>by tag condition, e.g. <code>aws:ResourceTag/backup</code> = <code>daily</code></dd>
      <dt>retention</dt><dd><code>DeleteAfterDays</code>; cold needs 90 days more than the move</dd>
      <dt>overlap</dt><dd>the rule with the longer retention keeps the backup</dd>
      <dt>opt in</dt><dd><code>update-region-settings</code> per service, per Region</dd>
      <dt>DLM</dt><dd>EBS snapshots and AMIs only; AWS Backup for the rest</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/14-08-vaults-and-restores.md %}">Vaults &amp; restores</a></h3>
    <dl>
      <dt>vault policy</dt><dd>no wildcard actions; deny <code>backup:DeleteRecoveryPoint</code></dd>
      <dt>Vault Lock</dt><dd><code>--changeable-for-days</code> (3 or more) means compliance, frozen after</dd>
      <dt>copy</dt><dd>copy action to another Region; org account with <code>CopyIntoBackupVault</code></dd>
      <dt>air-gapped</dt><dd>compliance lock built in, min 7 days, shareable with RAM</dd>
      <dt>restore</dt><dd>always new: volume, instance, or EFS recovery folder</dd>
      <dt>test</dt><dd>restore testing plan: random recovery point, validate, auto-delete</dd>
    </dl>
  </section>
</div>
