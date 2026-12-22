---
title: "sysfs"
order: 8
level: devices-and-modules
summary: "How the kobject tree becomes a filesystem: one value per file, show and store, attribute groups, and the symlinks that tie buses, classes and devices together."
topics: ["sysfs", "DEVICE_ATTR_RW", "sysfs_emit()", "attribute groups"]
takeaways:
  - "Every kobject that is added gets a directory, and each device exists once under `/sys/devices`; all other paths are links."
  - "One value per file, as ASCII text ending in a newline; if you need a table, make a directory."
  - "Format with `sysfs_emit()`, never `sprintf()`; `store` returns `count` on success and parses with `kstrtoint()`."
  - "`DEVICE_ATTR_RW(foo)` expects `foo_show` and `foo_store` and defines `dev_attr_foo`."
  - "Put files in attribute groups (`dev_groups`) so they exist before the uevent; `sysfs_create_file()` races with it."
---

## The tree is the kobject tree

sysfs is a filesystem in memory, mounted at `/sys`. You saw it from the outside in [sysfs]({{ site.baseurl }}{% link _modules/03-02-sysfs.md %}). From the inside the rule is short: **every kobject that is added gets a directory**, placed under its parent's directory. `kobject_add()` creates it, `kobject_del()` removes it. There is no separate sysfs registry to fill in. Since the kernel moved sysfs onto `kernfs`, the nodes are `struct kernfs_node` (the `sd` field of a kobject); the glue is in `fs/sysfs/`.

| Top-level directory | What the tree under it is |
|---|---|
| `/sys/devices` | the **real** device tree: every `struct device` under its parent, root = the system bus |
| `/sys/bus` | one directory per `struct bus_type`, with `devices/` and `drivers/` as **symlinks** |
| `/sys/class` | one per `struct class`: symlinks again, grouped by function |
| `/sys/module` | one per loaded or built-in module, with its parameters |
| `/sys/kernel` | core kernel objects: `mm`, `slab`, `irq`, `tracing`, ... |

Each device exists once, under `/sys/devices`. Every other path to it is a link: that is why `/sys/class/net/lo` points to `../../devices/virtual/net/lo`.

## One value per file

The file contents are the attributes of the object. The rule from `Documentation/filesystems/sysfs.rst`: **one value per file**, as ASCII text, ending in a newline. If you need a table, make a directory. This keeps tools simple: `cat` reads it, `echo` writes it, no parser needed.

| Piece | Where | Does |
|---|---|---|
| `struct attribute` | `include/linux/sysfs.h` | a `name` and a `mode` (like `0644`) |
| `struct device_attribute` | `include/linux/device.h` | an attribute plus `show` and `store` for a device |
| `struct sysfs_ops` | `include/linux/sysfs.h` | the generic `show` and `store` that a ktype supplies for other kobjects |

When a process does `read()` on the file, sysfs finds the kobject, takes its ktype's `sysfs_ops->show()` and calls it with a page-sized buffer. A write calls `store()`. For devices, `dev_sysfs_ops` in `drivers/base/core.c` is that ktype entry: it casts the attribute to `struct device_attribute` and calls its `show` or `store`.

## Writing an attribute

The macros build the struct for you. They follow a naming rule: `DEVICE_ATTR_RO(foo)` defines `dev_attr_foo` and expects a function called `foo_show`; `DEVICE_ATTR_RW(foo)` also wants `foo_store`.

```c
/* simplified: a device attribute that exposes and sets one value */
static ssize_t speed_show(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct my_dev *md = dev_get_drvdata(dev);

	return sysfs_emit(buf, "%d\n", md->speed);
}

static ssize_t speed_store(struct device *dev, struct device_attribute *attr,
			   const char *buf, size_t count)
{
	struct my_dev *md = dev_get_drvdata(dev);

	if (kstrtoint(buf, 0, &md->speed))
		return -EINVAL;
	return count;
}
static DEVICE_ATTR_RW(speed);      /* creates dev_attr_speed, mode 0644 */
```

| Rule | Why |
|---|---|
| format with `sysfs_emit(buf, ...)`, not `sprintf()` | it knows the buffer is exactly one page and never writes past it; it also warns on a misaligned `buf`. Declared in `include/linux/sysfs.h`; use `sysfs_emit_at()` to append |
| `show` returns the number of bytes written | `sysfs_emit()` returns that for you |
| `store` returns `count` on success | returning less makes the caller write the rest again |
| parse with `kstrtoint()` and friends | the buffer ends in a newline, and may not be a number |
| lock what the value needs | any process can read at any time, in parallel with the driver |

> **Note:** the book shows `sprintf()` and `scnprintf()` in `show()` functions. New code must use `sysfs_emit()`; the sysfs documentation says so, and many old drivers were converted.

## Groups, the modern way

You rarely create one file at a time. The old call, `sysfs_create_file()`, races with the uevent: the `add` event may reach user space before your file exists, and udev rules that read it fail. The fix is to give the files to the core and let it create them **before** the event. Collect the attributes in an array, wrap them in a group:

```c
/* simplified: attribute group for a driver */
static struct attribute *my_attrs[] = {
	&dev_attr_speed.attr,
	NULL,
};
ATTRIBUTE_GROUPS(my);                 /* defines my_group and my_groups[] */

static struct platform_driver my_driver = {
	.driver = {
		.name       = "my-dev",
		.dev_groups = my_groups,  /* files appear when the driver binds */
	},
};
```

`ATTRIBUTE_GROUPS(my)` needs an array named `my_attrs` and defines `my_groups`, the NULL-ended array of group pointers that every `*_groups` field in the device model takes.

| Field | Files appear on |
|---|---|
| `driver.dev_groups` | the **device**, when this driver binds (and go when it unbinds) |
| `class.dev_groups` | every device in this class |
| `bus_type.dev_groups` | every device on this bus |
| `device->groups` | this one device, before its uevent is sent |
| `kobj_type.default_groups` | any kobject of this type |

The three `dev_groups` fields are why the `probe` function in a modern driver has no attribute code: `really_probe()` in `drivers/base/dd.c` adds them after a successful `probe`.

## Symlinks and binary files

`sysfs_create_link(kobj, target, name)` makes a symlink between two kobjects. The device model uses it for `subsystem` (device to its bus or class) and `driver` (device to its driver). A binary attribute (`struct bin_attribute`, with `read` and `write` taking an offset and a length) is the exception to "one text value": it exports raw data, like a PCI device's `config` space or firmware blobs.

## Try it

The mount, the top-level tree and one device. Values are one per file:

```
$ mount | grep sysfs
sysfs on /sys type sysfs (rw,nosuid,nodev,noexec,relatime)
$ ls /sys
block  bus  class  dev  devices  firmware  fs  kernel  module
$ cat /sys/class/net/lo/mtu
65536
$ cat /sys/devices/system/cpu/cpu0/topology/core_id
0
```

A device appears in the class and the real tree. The class entry is a symlink; its `subsystem` link leads back:

```
$ readlink -f /sys/class/net/lo
/sys/devices/virtual/net/lo
$ ls -l /sys/class/net/lo/subsystem
lrwxrwxrwx 1 root root 0 Dec 22 08:05 /sys/class/net/lo/subsystem -> ../../../../class/net
```

Writing an attribute calls `store()`: the MTU of an interface, as root (it changes the live setting, so do it in your lab VM; the same as `ip link set mtu`):

```
# echo 1400 > /sys/class/net/eth0/mtu
# cat /sys/class/net/eth0/mtu
1400
```

> **Key idea:** sysfs is the kobject tree as a filesystem: a directory per kobject, one value per file. A `show()` built on `sysfs_emit()` and a `store()` back each file, and attribute groups (`dev_groups` and friends) are how a driver adds its files.
