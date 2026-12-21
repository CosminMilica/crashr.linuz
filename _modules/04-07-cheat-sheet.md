---
title: "Cheat sheet"
order: 7
level: disks
summary: "Section 4 on one page: partitions, filesystems, fstab, swap, LVM and inodes."
topics: ["cheat sheet"]
---

## Disks on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/04-01-partitions.md %}">Partitions</a></h3>
    <dl>
      <dt><code>lsblk</code></dt><dd>disks and partitions as a tree</dd>
      <dt><code>parted -l</code></dt><dd>every partition table, MBR (<code>msdos</code>) or GPT</dd>
      <dt><code>fdisk -l</code></dt><dd>exact sizes in 512-byte sectors, MBR type IDs</dd>
      <dt><code>fdisk /dev/sdX</code></dt><dd><code>p</code> print, <code>n</code> new, <code>d</code> delete, <code>w</code> write, <code>q</code> quit</dd>
      <dt><code>83 82 8e</code></dt><dd>MBR types: Linux, swap, LVM</dd>
      <dt><code>blockdev --rereadpt</code></dt><dd>make the kernel reread the table</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/04-02-filesystems.md %}">Filesystems &amp; mounts</a></h3>
    <dl>
      <dt><code>mkfs -t ext4 dev</code></dt><dd>create a filesystem (erases the partition)</dd>
      <dt><code>mount</code></dt><dd>list mounted filesystems</dd>
      <dt><code>mount dev dir</code></dt><dd>attach; <code>-o ro</code>, <code>-t type</code></dd>
      <dt><code>umount dir</code></dt><dd>detach, writing pending data first</dd>
      <dt><code>blkid</code></dt><dd>devices, types and UUIDs</dd>
      <dt><code>mount -o remount,rw /</code></dt><dd>make root writable again</dd>
      <dt><code>sync</code></dt><dd>flush pending writes to disk</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/04-02-filesystems.md %}#etcfstab">/etc/fstab</a></h3>
    <dl>
      <dt>6 fields</dt><dd>device, mount point, type, options, dump, fsck order</dd>
      <dt><code>UUID=...</code></dt><dd>preferred over <code>/dev/sdX</code> names</dd>
      <dt><code>0 1</code> / <code>0 2</code></dt><dd>check <code>/</code> first, then other disks; <code>0 0</code> no check</dd>
      <dt><code>defaults</code></dt><dd>no special options</dd>
      <dt><code>noauto</code>, <code>user</code></dt><dd>not at boot; users may mount it</dd>
      <dt><code>mount -a</code></dt><dd>mount every line without <code>noauto</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/04-02-filesystems.md %}#capacity-df-and-du">Space and repair</a></h3>
    <dl>
      <dt><code>df -h</code></dt><dd>size and free space per filesystem</dd>
      <dt><code>df .</code></dt><dd>only the one holding this directory</dd>
      <dt><code>du -s *</code></dt><dd>total per item here</dd>
      <dt><code>fsck -n dev</code></dt><dd>check, change nothing. Never on a mounted filesystem</dd>
      <dt><code>fsck -p dev</code></dt><dd>fix routine problems automatically</dd>
      <dt><code>fsck -b num</code></dt><dd>use a backup superblock</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/04-03-swap.md %}">Swap</a></h3>
    <dl>
      <dt><code>free</code></dt><dd>RAM and swap usage</dd>
      <dt><code>mkswap dev</code></dt><dd>mark a partition or file as swap</dd>
      <dt><code>swapon dev</code></dt><dd>start using it</dd>
      <dt><code>swapoff dev</code></dt><dd>stop using it</dd>
      <dt><code>dd if=/dev/zero</code></dt><dd>create an empty swap file first</dd>
      <dt>OOM killer</dt><dd>kills a process when RAM and swap are full</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/04-04-lvm.md %}">LVM</a></h3>
    <dl>
      <dt>PV → VG → LV</dt><dd>disks, pooled into a group, carved into volumes</dd>
      <dt><code>pvs vgs lvs</code></dt><dd>short listings; <code>*display</code> for detail</dd>
      <dt><code>vgcreate vg pv</code></dt><dd>new group; <code>vgextend</code> adds a PV</dd>
      <dt><code>lvcreate --size 10g -n lv vg</code></dt><dd>new logical volume</dd>
      <dt><code>lvresize -r -l +100%FREE vg/lv</code></dt><dd>grow LV and filesystem together</dd>
      <dt><code>lvremove vg/lv</code></dt><dd>delete; mind the slash</dd>
      <dt><code>dmsetup table</code></dt><dd>the device mapper's view</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/04-06-inodes.md %}">Inodes</a></h3>
    <dl>
      <dt>inode</dt><dd>a file's data and metadata, without its name</dd>
      <dt>directory</dt><dd>a list of name → inode number</dd>
      <dt><code>ls -i</code></dt><dd>show inode numbers</dd>
      <dt><code>stat f</code></dt><dd>inode, link count and more</dd>
      <dt><code>ln a b</code></dt><dd>hard link: second name, same inode</dd>
      <dt><code>rm</code></dt><dd>unlink; data goes at link count 0</dd>
    </dl>
  </section>
</div>
