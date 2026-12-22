---
title: "A real module"
order: 2
level: devices-and-modules
summary: "A module with a misc character device: the init and exit pair, __init and __exit, pr_fmt, MODULE_* tags, what a license taints, and the taint flags."
topics: ["module_init()", "MODULE_LICENSE", "pr_fmt", "taint"]
takeaways:
  - "`module_init` runs at load and a negative errno aborts it; `module_exit` runs at `rmmod`, and without it you can never unload."
  - "`__init` code is freed after it runs, so never call an `__init` function from code that can run later."
  - "`.owner = THIS_MODULE` pins the module while the file is open, so `rmmod` fails with \"in use\" instead of unmapping running code."
  - "A non-GPL or missing `MODULE_LICENSE` sets the `P` taint, and a taint stays until reboot."
  - "`/proc/sys/kernel/tainted` holds the taint mask; an out-of-tree module like `greet` sets `O` (4096)."
---

## Beyond hello

The hello module in [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %}) printed two lines. This one does something a user can see: it creates `/dev/greet`, and reading the file gives you a string. It is built from the pieces of this module, and the next three modules build, load and tune it.

## The pieces

| Piece | What it does | Where |
|---|---|---|
| `module_init(fn)` | marks `fn` as the entry point; it runs when the module loads. Returns 0 or a negative errno, and an error aborts the load | `include/linux/module.h` |
| `module_exit(fn)` | marks the cleanup function, run at `rmmod`. A module with no exit function can never be unloaded | same |
| `__init`, `__exit` | put the function in the section `.init.text` or `.exit.text` | `include/linux/init.h` |
| `MODULE_LICENSE` | records the license as a string in the `.modinfo` section | `include/linux/module.h` |
| `MODULE_AUTHOR`, `MODULE_DESCRIPTION` | more `.modinfo` strings; `modinfo` prints them | same |
| `pr_fmt`, `pr_info` | `pr_info()` is `printk` at level 6; a `pr_fmt` defined **before** the includes prefixes every message | `include/linux/printk.h` |

`__init` pays off twice. The init code runs once, so after it returns the kernel frees the whole init section of the module. And for code built into the kernel (not a module), the same marker puts the function in memory released at the end of boot, the "Freeing unused kernel memory" line in `dmesg`. The catch: never call an `__init` function from code that can run later.

## The source

The top of the file sets the message prefix, then the device operations. `simple_read_from_buffer()` (from `fs/libfs.c`) does the bookkeeping of `*pos` and of copying to user space, so `read` is two lines:

```c
#define pr_fmt(fmt) KBUILD_MODNAME ": " fmt	/* before any #include */
#include <linux/fs.h>
#include <linux/init.h>
#include <linux/miscdevice.h>
#include <linux/module.h>

static ssize_t greet_read(struct file *f, char __user *buf,
			  size_t len, loff_t *pos)
{
	static const char msg[] = "hello from the kernel\n";

	return simple_read_from_buffer(buf, len, pos, msg, sizeof(msg) - 1);
}
```

Then the file operations and the device:

```c
static const struct file_operations greet_fops = {
	.owner = THIS_MODULE,	/* pins the module while the file is open */
	.read  = greet_read,
};

static struct miscdevice greet_dev = {
	.minor = MISC_DYNAMIC_MINOR,
	.name  = "greet",
	.fops  = &greet_fops,
	.mode  = 0444,
};
```

The init and exit pair registers and removes it:

```c
static int __init greet_init(void)
{
	int err = misc_register(&greet_dev);

	if (err)
		return err;
	pr_info("registered /dev/%s\n", greet_dev.name);
	return 0;
}

static void __exit greet_exit(void)
{
	misc_deregister(&greet_dev);
	pr_info("unregistered\n");
}
```

Last, the entry points and the tags:

```c
module_init(greet_init);
module_exit(greet_exit);
MODULE_LICENSE("GPL");
MODULE_AUTHOR("You <you@example.com>");
MODULE_DESCRIPTION("Prints a greeting from /dev/greet");
```

Save the three pieces in one file, `~/greet/greet.c`. The `.owner = THIS_MODULE` line matters: while someone has `/dev/greet` open, the VFS holds a reference on your module, and `rmmod` fails with "Module greet is in use" instead of unmapping code that is still running.

## The life of a module

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Module life cycle: build produces a .ko file, modprobe or insmod hands it to the kernel, load_module runs, init runs, the module is running and serving requests, then rmmod triggers exit and the memory is freed.">
    <defs><marker id="mod-life-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 30H158" marker-end="url(#mod-life-head)" />
    <path class="edge" d="M281 30H318" marker-end="url(#mod-life-head)" />
    <path class="edge" d="M441 30H478" marker-end="url(#mod-life-head)" />
    <path class="edge" d="M559 50V90H441" marker-end="url(#mod-life-head)" />
    <path class="edge" d="M320 110H281" marker-end="url(#mod-life-head)" />
    <path class="edge" d="M160 110H121" marker-end="url(#mod-life-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="120" height="40" rx="8" /><text x="61" y="30">build</text></g>
    <g class="node node--proc"><rect x="160" y="10" width="120" height="40" rx="8" /><text x="220" y="30">.ko file</text></g>
    <g class="node node--call"><rect x="320" y="10" width="120" height="40" rx="8" /><text x="380" y="30">load_module</text></g>
    <g class="node node--call"><rect x="480" y="10" width="140" height="40" rx="8" /><text x="550" y="30">init runs</text></g>
    <g class="node node--ok"><rect x="320" y="90" width="120" height="40" rx="8" /><text x="380" y="110">running</text></g>
    <g class="node node--call"><rect x="160" y="90" width="120" height="40" rx="8" /><text x="220" y="110">exit runs</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="120" height="40" rx="8" /><text x="61" y="110">freed</text></g>
  </svg>
  <figcaption><code>rmmod</code> turns running into exit; loading is the work of <code>load_module()</code>, unloading of <code>delete_module</code>; the rest of this section opens each box</figcaption>
</figure>

## Licenses and taint

`MODULE_LICENSE()` is not decoration. The kernel compares the string with a list of GPL-compatible ones (`"GPL"`, `"GPL v2"`, `"Dual MIT/GPL"`, and so on, in `include/linux/module.h`). If yours is not on the list, `module_license_taint_check()` in `kernel/module/main.c` prints "module license 'X' taints kernel" and sets the **proprietary** taint. A module with no license tag gets the same treatment, and it can only link against symbols exported without `_GPL` (see the last module of this part).

A **taint** is a bit set in a global mask: a note on the kernel that says "something happened that makes bug reports less reliable". It is never cleared before reboot. Oops messages print the flags, and many developers ignore reports from a tainted kernel. `/proc/sys/kernel/tainted` holds the mask as a number, and `Documentation/admin-guide/tainted-kernels.rst` lists the bits. The ones you meet most:

| Bit | Letter | Value | Set when |
|---|---|---|---|
| 0 | `P` | 1 | a module with a non-GPL license was loaded |
| 1 | `F` | 2 | a module was force-loaded (`modprobe --force`) |
| 3 | `R` | 8 | a module was force-unloaded |
| 4 | `M` | 16 | the CPU reported a machine check |
| 7 | `D` | 128 | the kernel had an oops or BUG |
| 9 | `W` | 512 | the kernel printed a warning (`WARN()`) |
| 12 | `O` | 4096 | an out-of-tree module was loaded |
| 13 | `E` | 8192 | an unsigned module was loaded |
| 15 | `K` | 32768 | the kernel was live-patched |

Your `greet` module will set `O`, because a module built outside the tree lacks the `intree` marker in its `.modinfo`: that is the "taints kernel" line you saw in the lab.

## Try it

Read the mask on the host. Zero is a clean kernel; the container used here already has out-of-tree modules loaded:

```
$ cat /proc/sys/kernel/tainted
4096
$ for i in $(seq 0 19); do echo $i $(($(cat /proc/sys/kernel/tainted)>>$i&1)); done | grep ' 1$'
12 1
```

Oops lines show the letters, as in `Tainted: G   O`. In your lab VM, put the source in `~/greet/greet.c` and build it the way the lab did. Building and loading is covered properly in the next two modules:

```
$ cd ~/greet && echo 'obj-m := greet.o' > Makefile
$ make -C ~/linux M=$PWD
$ cd ~/linux && vng --user root
root@virtme-ng:~/linux# insmod ../greet/greet.ko
root@virtme-ng:~/linux# cat /dev/greet
hello from the kernel
root@virtme-ng:~/linux# ls -l /dev/greet
cr--r--r-- 1 root root 10, 259 Dec 22 10:31 /dev/greet
root@virtme-ng:~/linux# rmmod greet; dmesg | tail -3
[   11.204118] greet: loading out-of-tree module taints kernel.
[   11.204930] greet: registered /dev/greet
[   18.771205] greet: unregistered
```

The numbers are `10, 259`: the misc major and a dynamic minor. Your minor will differ.

> **Key idea:** a module is an init function that registers things and an exit function that undoes it, plus tags in `.modinfo`. The license string decides which symbols you may use and whether the kernel is marked tainted, and a taint stays until reboot.
