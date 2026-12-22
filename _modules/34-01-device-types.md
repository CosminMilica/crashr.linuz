---
title: "Device types"
order: 1
level: devices-and-modules
summary: "Block, character and network devices, the dev_t behind major and minor numbers, pseudo devices, and misc_register() as the easy way to get a character device."
topics: ["dev_t", "major/minor", "misc_register()", "char devices"]
takeaways:
  - "Network devices have no `/dev` node; you find them with `ip link` or in `/sys/class/net`."
  - "A `dev_t` packs major (picks the driver) and minor (picks the device); use `major()` and `minor()`, never shift by hand."
  - "`/dev/null` reads end of file, `/dev/zero` reads zeros, and `/dev/full` always fails writes with \"No space left on device\"."
  - "For a small driver, fill a `struct miscdevice` and call `misc_register()`: major 10, and the kernel picks a free minor."
---

## Three kinds, one rule

Part I showed [device files]({{ site.baseurl }}{% link _modules/03-01-device-files.md %}) from the outside: `b` and `c` in `ls -l`, two numbers where the size should be. This section looks at the same thing from the kernel side. Every device driver belongs to one of three families:

| Family | How you reach it | Access pattern | Kernel side |
|---|---|---|---|
| **block** | a node in `/dev`, usually mounted as a filesystem | fixed-size blocks, random access, cached | the block layer: see [Block devices]({{ site.baseurl }}{% link _modules/31-01-block-devices.md %}) |
| **character** | a node in `/dev` | a stream of bytes; the driver decides what `read` and `write` mean | `struct file_operations`, called straight from the VFS |
| **network** | **no node**: an interface name such as `eth0`, used through sockets | packets, not bytes | `struct net_device`: see [The network stack]({{ site.baseurl }}{% link _modules/09-03-network-stack.md %}) |

Network devices are the odd one out. There is no `/dev/eth0`, because a network card doesn't fit the open, read, write, close model: data arrives as packets nobody asked for, addressed to some socket. You find them with `ip link` or in `/sys/class/net`, not in `/dev`.

A character device is the simplest to write, and the rest of this section uses one. It is also the catch-all: anything that is neither a disk nor a network card ends up here, from terminals to GPUs to a driver that exists to be poked by a test program.

## dev_t: one number, two halves

A device node is just an inode that stores a **device number**, the type `dev_t`. It packs two values into 32 bits:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>  12 bits  </code><small>major</small></span>
    <span class="part part--2"><code>  20 bits  </code><small>minor</small></span>
  </div>
  <figcaption>The major picks the driver, the minor the device. In the kernel: <code>MAJOR(dev)</code> is <code>dev &gt;&gt; 20</code>, <code>MINOR(dev)</code> is <code>dev &amp; 0xfffff</code></figcaption>
</figure>

The macros live in `include/linux/kdev_t.h`: `MINORBITS` is 20, and `MAJOR()`, `MINOR()` and `MKDEV(major, minor)` split and join the two halves. The book describes the same 12-bit and 20-bit split, so this part hasn't changed. What user space sees is another encoding again: `stat()` reports a 64-bit `st_rdev`, and glibc's `major()`, `minor()` and `makedev()` hide the translation (the kernel side is `new_encode_dev()` in the same header). Always use those functions, never shift by hand.

The **major** picks the driver, the **minor** is handed to that driver to say which of its devices you mean: `sda1` is major 8, minor 1, and `sdb1` is major 8, minor 17. A driver asks for numbers with `alloc_chrdev_region()` (the kernel picks a free major) or `register_chrdev_region()` (you name one). Registered majors show up in `/proc/devices`.

> **Note:** a few majors are fixed by history and listed in `include/uapi/linux/major.h`: 1 is `mem` (the memory pseudo devices), 4 is terminals, 10 is `misc`. New drivers should never claim a fixed number.

## Pseudo devices

Not every device file has hardware behind it. Major 1 holds the classic **pseudo devices**, all in one file, `mm/char-mem.c` (the book calls it `drivers/char/mem.c`; the file moved):

| Node | Minor | Read gives | Write does |
|---|---|---|---|
| `/dev/null` | 3 | end of file at once | throws the data away |
| `/dev/zero` | 5 | endless zero bytes | throws the data away |
| `/dev/full` | 7 | zero bytes | always fails with "No space left on device" |
| `/dev/random`, `/dev/urandom` | 8, 9 | random bytes from the kernel's generator (`drivers/char/random.c`) | mixes your data into the pool |

The table `devlist[]` in `mm/char-mem.c` maps each minor to a name, a `file_operations` and a default mode. `null_fops` is tiny: `read_null()` returns 0 (end of file) and `write_null()` returns the length it was given. That is the whole driver behind `> /dev/null`.

## The easy way in: misc devices

Registering a character device by hand means getting a number, setting up a `cdev`, and creating a node. For a small driver with one device, the kernel offers a shortcut: **major 10, the misc class**. You fill a `struct miscdevice` and call `misc_register()` (`drivers/char/misc.c`, declared in `include/linux/miscdevice.h`):

```c
/* simplified: the fields you normally set */
static struct miscdevice dev = {
	.minor = MISC_DYNAMIC_MINOR,	/* let the kernel pick */
	.name  = "greet",		/* becomes /dev/greet */
	.fops  = &greet_fops,		/* your read/write/... */
	.mode  = 0444,
};
/* in init: misc_register(&dev);  in exit: misc_deregister(&dev); */
```

`misc_register()` picks a free minor, registers the device in the class, and the device manager creates the node (devtmpfs in the kernel, then [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %}) for ownership and extra links). `misc_deregister()` removes it. Drivers that do nothing else at init time can replace both functions with one line, `module_misc_device(dev);`.

## Try it

On the host, look at the numbers the kernel hands out (this output is from a container; on a real machine the lists are longer):

```
$ head -8 /proc/devices
Character devices:
  1 mem
  4 /dev/vc/0
  4 tty
  4 ttyS
  5 /dev/tty
  5 /dev/console
  5 /dev/ptmx
$ ls -l /dev/null /dev/zero /dev/random
crw-rw-rw- 1 root root 1, 3 Dec 22 08:05 /dev/null
crw-rw-rw- 1 root root 1, 5 Dec 22 08:05 /dev/zero
crw-rw-rw- 1 root root 1, 8 Dec 22 08:05 /dev/random
```

Disks have no node in a container, but on a normal host `ls -l /dev/sda* /dev/nvme*` shows `b` entries with major 8 or 259. The misc devices are registered under major 10, and `/proc/misc` lists their minors:

```
$ grep misc /proc/devices
 10 misc
$ head -3 /proc/misc
234 btrfs-control
260 cpu_dma_latency
259 vsock
```

Minors above 255 are dynamic ones: they come from the 20-bit minor space. The next module writes a misc device of your own, in your lab VM (see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})).

> **Key idea:** a device node is a `dev_t`: major picks the driver, minor picks the device. Block and character devices get a node, network devices don't, and `misc_register()` is the quickest way to give your own code a character device.
