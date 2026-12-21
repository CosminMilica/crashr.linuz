---
title: "Cheat sheet"
order: 7
level: devices
summary: "Section 3 on one page: device files, sysfs, dd, device names, udev and SCSI."
topics: ["cheat sheet"]
---

## Devices on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/03-01-device-files.md %}">Device files</a></h3>
    <dl>
      <dt><code>/dev</code></dt><dd>where device files live</dd>
      <dt><code>ls -l /dev/x</code></dt><dd>type, then major, minor instead of size</dd>
      <dt><code>b</code> / <code>c</code></dt><dd>block (random access, has a size) / character (stream)</dd>
      <dt><code>p</code> / <code>s</code></dt><dd>named pipe / socket</dd>
      <dt>major, minor</dt><dd>which driver, which device</dd>
      <dt><code>/dev/null</code></dt><dd>throws away what you write</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/03-02-sysfs.md %}">sysfs</a></h3>
    <dl>
      <dt><code>/sys/devices</code></dt><dd>devices by how they are attached</dd>
      <dt><code>/sys/block</code></dt><dd>links to every block device</dd>
      <dt><code>cat .../dev</code></dt><dd>major:minor, e.g. <code>8:0</code></dd>
      <dt><code>/dev</code> vs <code>/sys</code></dt><dd>use the device / inspect it</dd>
      <dt><code>udevadm info</code></dt><dd>from a <code>/dev</code> name to its sysfs path</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/03-03-dd.md %}">dd</a></h3>
    <dl>
      <dt><code>if=</code> / <code>of=</code></dt><dd>input / output (default stdin / stdout)</dd>
      <dt><code>bs=1k</code></dt><dd>block size; <code>b</code> = 512, <code>k</code> = 1024</dd>
      <dt><code>count=n</code></dt><dd>copy <code>n</code> blocks, then stop</dd>
      <dt><code>skip=n</code></dt><dd>skip <code>n</code> input blocks first</dd>
      <dt><code>/dev/zero</code></dt><dd>endless zeros: always set <code>count</code></dd>
      <dt><code>of=</code></dt><dd>check it twice, no undo</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/03-04-device-names.md %}">Device names</a></h3>
    <dl>
      <dt><code>sda</code> / <code>sda1</code></dt><dd>first SCSI-layer disk / its partition 1</dd>
      <dt><code>nvme*</code>, <code>vd*</code></dt><dd>NVMe drives, virtual disks</dd>
      <dt><code>sr0</code> / <code>sg0</code></dt><dd>CD/DVD (read) / SCSI generic</dd>
      <dt><code>tty1</code> / <code>pts/0</code></dt><dd>virtual console / pseudoterminal</dd>
      <dt><code>ttyS0</code>, <code>ttyUSB0</code></dt><dd>serial port (COM1), USB serial</dd>
      <dt><code>cat /proc/devices</code></dt><dd>drivers and their major numbers</dd>
      <dt><code>mknod f b 8 1</code></dt><dd>make a device file by hand</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/03-05-udev.md %}">udev</a></h3>
    <dl>
      <dt>devtmpfs</dt><dd>kernel creates <code>/dev</code> files at once</dd>
      <dt>udevd</dt><dd>permissions, symlinks, notifications</dd>
      <dt><code>/dev/disk/by-id</code></dt><dd>stable names for disks</dd>
      <dt><code>/etc/udev/rules.d</code></dt><dd>your rules (defaults in <code>/lib/udev/rules.d</code>)</dd>
      <dt><code>==</code> / <code>=</code> <code>+=</code></dt><dd>test / action</dd>
      <dt><code>udevadm info -q all -n /dev/sda</code></dt><dd>everything udev knows</dd>
      <dt><code>udevadm monitor</code></dt><dd>watch events live</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/03-06-scsi.md %}">SCSI inside</a></h3>
    <dl>
      <dt><code>lsscsi</code></dt><dd>SCSI devices and their files; <code>-g</code> adds <code>sg</code></dd>
      <dt><code>[h:b:t:l]</code></dt><dd>host adapter, bus, target, LUN</dd>
      <dt>top layer</dt><dd><code>sd</code>, <code>sr</code>: one per device kind</dd>
      <dt>middle layer</dt><dd>routing, tracks buses and devices</dd>
      <dt>bottom layer</dt><dd>adapters and bridges (ATA, USB)</dd>
      <dt>libata</dt><dd>makes SATA disks look like SCSI</dd>
    </dl>
  </section>
</div>
