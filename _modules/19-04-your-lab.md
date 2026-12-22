---
title: "Your lab"
order: 4
level: kernel-source
summary: "A throwaway VM where you build kernels and boot them in seconds with virtme-ng, plus a first module as a smoke test."
topics: ["lab VM", "virtme-ng", "QEMU", "insmod"]
takeaways:
  - "Never test kernel code on a machine you need: build in a disposable lab VM and snapshot it once the tools are installed."
  - "A QEMU guest inside the lab VM boots each new kernel, so a crash kills only the guest and you keep your shell."
  - "`vng --build` makes a small VM config and builds; `vng` boots it in seconds, using the lab VM's own files with writes thrown away."
  - "Use `vng --user root` when you need `insmod`; plain QEMU with a busybox initramfs is the fallback."
  - "A hello module built with `make -C ~/linux M=$PWD` and loaded in the guest proves the whole chain works."
---

## Why a lab

From here on you will build kernels, load modules and sometimes crash them. A bug in kernel code doesn't kill one process, it can take the whole machine down or corrupt a filesystem. So every "Try it" in Part II that builds or loads kernel code says **in your lab VM**, and means this setup:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="Three nested layers. Your computer stays untouched. Inside it runs the lab VM, a disposable Linux virtual machine that holds the kernel source and the compiler. Inside the lab VM, virtme-ng starts a QEMU guest that boots the kernel you just built, sharing the lab VM's files.">
    <defs><marker id="src-lab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="738" height="228" rx="12" /><text x="370" y="22">your computer: never runs test kernels</text></g>
    <g class="node node--proc"><rect x="30" y="42" width="680" height="170" rx="10" /><text x="370" y="64">lab VM: disposable Linux, snapshot it</text></g>
    <g class="node node--muted"><rect x="60" y="95" width="260" height="90" rx="8" /><text x="190" y="128">~/linux: source,</text><text x="190" y="152">compiler, build</text></g>
    <g class="node node--call"><rect x="420" y="95" width="260" height="90" rx="8" /><text x="550" y="128">QEMU guest:</text><text x="550" y="152">your new kernel</text></g>
    <path class="edge" d="M320 140H418" marker-end="url(#src-lab-head)" />
    <text class="edge-label" x="369" y="130">vng</text>
  </svg>
  <figcaption>Two layers of protection: the lab VM is disposable, and the test kernel runs one level deeper still</figcaption>
</figure>

| Layer | What it is for | If it breaks |
|---|---|---|
| **your computer** | your normal work; it only hosts the lab VM | nothing reaches it |
| **lab VM** | the source tree, the compiler, the tools | roll back to a snapshot |
| **QEMU guest** | boots each kernel you build, seconds after the build | you get your shell back in the lab VM |

## The lab VM

Create a VM with any hypervisor you like (see [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %})): VirtualBox, VMware, UTM or Parallels on a laptop, KVM with `virt-manager` on Linux, or a cloud VM. The examples use **Ubuntu 24.04 LTS** (server is enough), with at least 4 vCPUs, 8 GB of RAM and 60 GB of disk: kernel builds are CPU-hungry and leave gigabytes of object files behind.

- **Same architecture as your computer.** On an Apple Silicon Mac or another arm64 machine, install the arm64 (aarch64) edition. Everything below works the same, except the QEMU package (`qemu-system-arm`) and the image path (`arch/arm64/boot/Image`).
- **Nested virtualization helps.** If your hypervisor can pass hardware virtualization into the VM, turn it on: the QEMU guest then runs with KVM at full speed. Without it, it still works through emulation, only slower.
- **Take a snapshot** once the tools are installed, and roll back whenever the VM gets into a strange state.

Inside the VM, install the build tools and virtme-ng:

```
$ sudo apt update
$ sudo apt install git build-essential flex bison bc libelf-dev libssl-dev dwarves \
      libncurses-dev cpio busybox-static virtme-ng qemu-system-x86
$ sudo usermod -aG kvm $USER          # then log out and back in
$ ls -l /dev/kvm                       # present: the guest gets KVM
crw-rw---- 1 root kvm 10, 232 Dec 21 10:02 /dev/kvm
```

Then get the source as in [Getting the source]({{ site.baseurl }}{% link _modules/19-01-getting-the-source.md %}): `git clone --depth 1 https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git ~/linux`.

## virtme-ng

**virtme-ng** (`vng`) is a small tool that builds a kernel with a config made for virtual machines and boots it in QEMU in a couple of seconds. There is no disk image and nothing to install: the guest mounts the lab VM's own filesystem as its root, through copy-on-write overlays, so your files and tools are all there, and anything the guest writes to `/etc`, `/home` or `/usr` is thrown away when it exits. Your current directory comes along.

```
$ cd ~/linux
$ vng --build                       # no .config yet: vng makes a small one, then builds
...
Kernel: arch/x86/boot/bzImage is ready  (#1)
$ vng                               # boot it; you get a shell inside the guest
you@virtme-ng:~/linux$ uname -r
7.4.0-gaf48817af8c2
you@virtme-ng:~/linux$ exit         # or Ctrl-D: back in the lab VM
$ vng -- uname -r                   # boot, run one command, shut down
7.4.0-gaf48817af8c2
```

| Command | What it does |
|---|---|
| `vng --build` (`-b`) | build the tree in the current directory; creates a minimal `.config` if there is none |
| `vng --kconfig` | only write that minimal `.config`, so you can adjust it before building |
| `vng --build --configitem CONFIG_FOO=y` | build with one extra option |
| `vng` | boot the kernel built in the current directory, as your user |
| `vng --user root` | the same, but your guest shell is root (needed for `insmod`) |
| `vng -- CMD` / `vng -e "CMD"` | run `CMD` in the guest (as root) and exit |
| `vng -r` | boot the lab VM's *own* installed kernel instead |

That gives you a tight loop: edit a file, `vng -b` rebuilds only what changed, `vng` boots the result. If the new kernel crashes, only the guest dies.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 120" role="img" aria-label="The development loop: edit the source, rebuild with vng -b, boot with vng, test, and go back to editing.">
    <defs><marker id="src-loop-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 30H158" marker-end="url(#src-loop-head)" />
    <path class="edge" d="M280 30H318" marker-end="url(#src-loop-head)" />
    <path class="edge" d="M440 30H478" marker-end="url(#src-loop-head)" />
    <path class="edge" d="M559 50V95H61V52" marker-end="url(#src-loop-head)" />
    <text class="edge-label" x="310" y="88">fix and try again</text>
    <g class="node node--muted"><rect x="1" y="10" width="120" height="40" rx="8" /><text x="61" y="30">edit</text></g>
    <g class="node node--call"><rect x="160" y="10" width="120" height="40" rx="8" /><text x="220" y="30">vng -b</text></g>
    <g class="node node--call"><rect x="320" y="10" width="120" height="40" rx="8" /><text x="380" y="30">vng</text></g>
    <g class="node node--ok"><rect x="480" y="10" width="158" height="40" rx="8" /><text x="559" y="30">test</text></g>
  </svg>
  <figcaption>Rebuild and reboot in seconds, without touching any real installation</figcaption>
</figure>

> **Note:** Ubuntu 24.04 packages an older virtme-ng. If an option here is missing, install the current one with `pip install virtme-ng` (or use the package of a newer release), and check `vng --help`.

## Fallback: plain QEMU

If virtme-ng doesn't work for you, boot the kernel with QEMU yourself. You need a config that suits a VM and a tiny root filesystem. A static busybox in an initramfs is enough to get a shell:

```
$ cd ~/linux
$ make defconfig kvm_guest.config && make -j$(nproc)
$ mkdir -p ~/initramfs/bin && cp "$(command -v busybox)" ~/initramfs/bin/
$ cat > ~/initramfs/init <<'EOF'
#!/bin/busybox sh
/bin/busybox --install -s /bin
mkdir -p /proc /sys && mount -t proc proc /proc && mount -t sysfs sys /sys
echo "booted $(uname -r)"
exec sh
EOF
$ chmod +x ~/initramfs/init
$ (cd ~/initramfs && find . | cpio -o -H newc | gzip) > ~/initramfs.cpio.gz
$ qemu-system-x86_64 -enable-kvm -m 1G -smp 2 -nographic \
      -kernel arch/x86/boot/bzImage -initrd ~/initramfs.cpio.gz -append "console=ttyS0"
```

The kernel unpacks the archive into memory and runs `/init` as PID 1 (the same mechanism as a distribution [initramfs]({{ site.baseurl }}{% link _modules/06-07-initramfs.md %})). Press `Ctrl-A` then `X` to quit QEMU. Drop `-enable-kvm` if `/dev/kvm` is missing. On arm64, use `qemu-system-aarch64 -M virt -cpu max`, the image `arch/arm64/boot/Image` and `console=ttyAMA0`.

## Try it

A smoke test for the whole lab, in your lab VM: build a tiny module against the kernel you just built and load it into that kernel. A later section explains modules properly; for now, it only has to say hello.

```c
// ~/hello/hello.c
#include <linux/init.h>
#include <linux/module.h>
#include <linux/printk.h>

static int __init hello_init(void)
{
	pr_info("hello: loaded\n");
	return 0;			/* nonzero would make insmod fail */
}

static void __exit hello_exit(void)
{
	pr_info("hello: unloaded\n");
}

module_init(hello_init);
module_exit(hello_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Lab smoke test");
```

The `Makefile` is one line, because Kbuild does the rest: `-C ~/linux` uses the kernel tree's build system, `M=$PWD` says where your module is.

```
$ cd ~/hello
$ echo 'obj-m := hello.o' > Makefile
$ make -C ~/linux M=$PWD
  CC [M]  hello.o
  ...
  LD [M]  hello.ko
$ cd ~/linux
$ vng --user root
root@virtme-ng:/home/you/linux# insmod ../hello/hello.ko
root@virtme-ng:/home/you/linux# rmmod hello
root@virtme-ng:/home/you/linux# dmesg | tail -3
[    3.912047] hello: loading out-of-tree module taints kernel.
[    3.913380] hello: loaded
[    7.208815] hello: unloaded
root@virtme-ng:/home/you/linux# exit
```

If you see both messages, the whole chain works: source, build, boot and module loading. The "taints kernel" line is normal for a module built outside the tree; the next modules explain what it means.

> **Key idea:** never test kernel code on a machine you need. Build in a disposable lab VM, boot each new kernel one level deeper with `vng` (or plain QEMU), and confirm the setup with a hello module before you trust it.
