---
title: "Cheat sheet"
order: 9
level: boot
summary: "Section 5 on one page: boot stages, kernel parameters, GRUB commands and boot internals."
topics: ["cheat sheet"]
---

## Boot on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-01-boot-at-a-glance.md %}">Boot at a glance</a></h3>
    <dl>
      <dt>order</dt><dd>firmware, boot loader, kernel, init, login</dd>
      <dt><code>journalctl -k</code></dt><dd>kernel messages, this boot</dd>
      <dt><code>-b -1</code></dt><dd>add it for the previous boot</dd>
      <dt><code>journalctl -b</code></dt><dd>the whole boot, user space included</dd>
      <dt><code>dmesg</code></dt><dd>kernel ring buffer, no systemd needed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-02-kernel-startup.md %}">Kernel startup</a></h3>
    <dl>
      <dt>1-2</dt><dd>inspect CPU and memory</dd>
      <dt>3-4</dt><dd>find buses, then devices</dd>
      <dt>5</dt><dd>subsystems such as networking</dd>
      <dt>6</dt><dd>mount the root filesystem</dd>
      <dt>7</dt><dd>start init (PID 1)</dd>
      <dt>initramfs</dt><dd>RAM filesystem with drivers needed to reach root</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %}">Kernel parameters</a></h3>
    <dl>
      <dt><code>/proc/cmdline</code></dt><dd>parameters of the running kernel</dd>
      <dt><code>root=UUID=…</code></dt><dd>the root filesystem. Required</dd>
      <dt><code>ro</code></dt><dd>mount root read-only first, for <code>fsck</code></dd>
      <dt><code>quiet splash</code></dt><dd>fewer messages, splash screen</dd>
      <dt><code>-s</code></dt><dd>unknown to the kernel: init gets it, single-user mode</dd>
      <dt><code>bootparam(7)</code></dt><dd>manual page of the basic parameters</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-04-boot-loaders.md %}">Boot loaders</a></h3>
    <dl>
      <dt>job</dt><dd>load the kernel and start it with parameters</dd>
      <dt>LBA</dt><dd>slow disk access through the firmware</dd>
      <dt><code>efibootmgr</code></dt><dd>lists entries on UEFI, errors on BIOS</dd>
      <dt>BIOS / UEFI</dt><dd>UEFI if <code>/sys/firmware/efi</code> exists</dd>
      <dt>GRUB</dt><dd>the standard; also systemd-boot, SYSLINUX, EFISTUB</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-05-grub.md %}">GRUB menu and prompt</a></h3>
    <dl>
      <dt><code>Shift</code> / <code>Esc</code></dt><dd>show the menu on BIOS / UEFI</dd>
      <dt><code>e</code></dt><dd>edit an entry for this boot</dd>
      <dt><code>Ctrl-X</code></dt><dd>boot the edited entry</dd>
      <dt><code>c</code></dt><dd>GRUB command line</dd>
      <dt><code>ls</code> / <code>ls -l</code></dt><dd>devices / with UUIDs</dd>
      <dt><code>ls ($root)/</code></dt><dd>files on the GRUB root</dd>
      <dt><code>(hd0,msdos1)</code></dt><dd>disk 0, first MBR partition</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-05-grub.md %}">GRUB config and install</a></h3>
    <dl>
      <dt><code>grub.cfg</code></dt><dd>in <code>/boot/grub</code>; generated, never edit</dd>
      <dt><code>/etc/grub.d/</code></dt><dd>scripts that build it</dd>
      <dt><code>grub-mkconfig</code></dt><dd>regenerate it with <code>-o /boot/grub/grub.cfg</code></dd>
      <dt><code>custom.cfg</code></dt><dd>your own entries, read at boot</dd>
      <dt>defaults</dt><dd>parameters and timeout in <code>/etc/default/grub</code></dd>
      <dt><code>grub-install</code></dt><dd>install on a disk, e.g. <code>/dev/sda</code>. Careful</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-06-secure-boot.md %}">Secure Boot</a></h3>
    <dl>
      <dt>secure boot</dt><dd>UEFI runs signed loaders only</dd>
      <dt>chain</dt><dd>firmware, shim, GRUB, sometimes kernel</dd>
      <dt><code>shimx64.efi</code></dt><dd>small signed loader that runs GRUB</dd>
      <dt>unsigned</dt><dd>refused; turn secure boot off or sign it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-07-chainloading.md %}">Chainloading</a></h3>
    <dl>
      <dt>idea</dt><dd>GRUB runs another loader, not a kernel</dd>
      <dt><code>insmod chain</code></dt><dd>load the module</dd>
      <dt><code>set root=…</code></dt><dd>pick the partition, e.g. <code>(hd0,3)</code></dd>
      <dt><code>chainloader +1</code></dt><dd>run its first sector</dd>
      <dt>UEFI</dt><dd>rarely needed: loaders share the ESP</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/05-08-under-the-hood.md %}">Under the hood</a></h3>
    <dl>
      <dt>MBR</dt><dd>first sector; 441 bytes of boot code</dd>
      <dt>GRUB core</dt><dd>in the gap after the MBR, on BIOS</dd>
      <dt>BIOS boot part.</dt><dd>holds the core on BIOS + GPT</dd>
      <dt>ESP</dt><dd>VFAT partition at <code>/boot/efi</code></dd>
      <dt><code>EFI/*/*.efi</code></dt><dd>UEFI boot loaders, e.g. <code>grubx64.efi</code></dd>
      <dt><code>$prefix</code></dt><dd>where GRUB finds <code>grub.cfg</code></dd>
    </dl>
  </section>
</div>
