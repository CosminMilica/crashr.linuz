---
title: "The device model"
order: 6
level: devices-and-modules
summary: "The structures that describe every device in the machine: device, driver, bus and class, how a driver binds to a device, and the kobject underneath."
topics: ["struct device", "bus_type", "probe", "kobject"]
takeaways:
  - "The device model gives every device a place in a tree, which power management, hotplug and sysfs all depend on."
  - "A bus groups devices by where they plug in, a class by what they do: one network card is on `pci` and in `net`."
  - "The bus `match` pairs a device with a driver, then `probe` binds it; `-EPROBE_DEFER` means a resource is not ready, so try later."
  - "Module load only registers the driver; existing devices get bound from `driver_attach()`."
  - "A kobject sits inside a bigger struct, and `container_of()` takes you back to the whole object."
---

## Why a device model

Early Linux drivers didn't know about each other. Each found its own hardware and nobody kept a map of the whole machine. That breaks down in three places:

| Problem | What the kernel needs |
|---|---|
| **Power management** | suspend a USB disk before the USB controller it hangs off, resume in the reverse order: it needs the **tree** of devices |
| **Hotplug** | a device appears at any time: something must match it to a driver, then tell user space |
| **Visibility** | tools like `lsusb` and udev need to see every device and its attributes without a special syscall for each |

The **device model** is one set of structures that every subsystem shares. It gives each device a place in a tree, each driver a way to find its devices, and everything an entry in sysfs (see [sysfs]({{ site.baseurl }}{% link _modules/03-02-sysfs.md %}) for the user's view).

## Four objects

Start with what a driver author touches. Each is a struct in `include/linux/device.h` or a file next to it in `include/linux/device/`.

| Object | Struct | Means |
|---|---|---|
| a device | `struct device` | one piece of hardware (or a virtual one): has a `parent`, a `bus`, a `driver` once bound, a `class` |
| a driver | `struct device_driver` | code that can handle some devices: `name`, `probe`, `remove`, match tables |
| a bus | `struct bus_type` | a way devices connect (PCI, USB, platform): knows how to `match` a device to a driver |
| a class | `struct class` | a **function** instead of a connection: "net", "block", "input", whatever the hardware is |

A bus groups devices by *where* they plug in. A class groups them by *what they do*. One network card is on the `pci` bus and in the `net` class at the same time. This is why `/sys/bus/pci/devices/` and `/sys/class/net/` both list it.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 290" role="img" aria-label="A bus brings together new devices and new drivers. The bus's match function pairs a device with a driver. If it matches, the bus's probe or the driver's probe runs, and the device points to the driver. A device is also a member of a class.">
    <defs><marker id="dm-flow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="740" height="290" rx="10" />
    <text class="band-label" x="14" y="16">bus_type, for example pci</text>
    <path class="edge" d="M180 100H248" marker-end="url(#dm-flow-head)" />
    <path class="edge" d="M540 100H492" marker-end="url(#dm-flow-head)" />
    <path class="edge" d="M370 140V168" marker-end="url(#dm-flow-head)" />
    <path class="edge" d="M370 208V236" marker-end="url(#dm-flow-head)" />
    <path class="edge" d="M95 120V236" marker-end="url(#dm-flow-head)" />
    <text class="edge-label" x="214" y="68">new device</text>
    <text class="edge-label" x="516" y="68">new driver</text>
    <text class="edge-label" x="400" y="159">yes</text>
    <text class="edge-label" x="590" y="227">dev-&gt;driver = drv</text>
    <text class="edge-label" x="160" y="188">dev-&gt;class</text>
    <g class="node node--proc"><rect x="10" y="80" width="170" height="40" rx="8" /><text x="95" y="100">struct device</text></g>
    <g class="node node--proc"><rect x="540" y="80" width="190" height="40" rx="8" /><text x="635" y="100">struct device_driver</text></g>
    <g class="node node--call"><rect x="250" y="80" width="240" height="60" rx="8" /><text x="370" y="100">bus-&gt;match(dev, drv)</text><text x="370" y="122">same ID?</text></g>
    <g class="node node--call"><rect x="270" y="170" width="200" height="40" rx="8" /><text x="370" y="190">probe(dev)</text></g>
    <g class="node node--ok"><rect x="270" y="238" width="200" height="40" rx="8" /><text x="370" y="258">device is bound</text></g>
    <g class="node node--muted"><rect x="20" y="238" width="150" height="40" rx="8" /><text x="95" y="258">struct class</text></g>
  </svg>
  <figcaption>Devices and drivers wait on the bus; <code>match</code> pairs them, <code>probe</code> binds them</figcaption>
</figure>

## Match, then probe

The bus decides whether a driver fits a device. For PCI, `match` compares vendor and device IDs. For platform devices it compares names or device-tree `compatible` strings (`of_match_table` in `struct device_driver`).

| When | What runs |
|---|---|
| a device is added: `device_add()` | `bus_probe_device()`: try every driver on this bus (`__device_attach()` in `drivers/base/dd.c`) |
| a driver is registered: `driver_register()` | `driver_attach()`: try this driver on every device (`__driver_attach()`) |
| either way | `driver_match_device()` calls `bus->match`; on success `really_probe()` runs |

`really_probe()` calls `call_driver_probe()`: if the bus has its own `probe`, that one runs (and calls the driver's from inside it); else the driver's `probe`. On success it sets `dev->driver`, adds the driver's `dev_groups` attributes to sysfs and sends a `bind` event. The return value matters:

| `probe` returns | Meaning |
|---|---|
| `0` | bound |
| `-ENODEV` or `-ENXIO` | "not mine after all": silent, another driver may try |
| `-EPROBE_DEFER` | a resource I need (clock, regulator) isn't ready: try again later |
| other negative | real failure: logged with `dev_err` |

A driver's `probe` is the only place where it touches *a* device. Nothing happens at module load except registering the driver: devices that already exist get bound from `driver_attach()`.

> **Note:** the book describes class, bus and device as three separate ideas with their own struct kobject. They still are, but the book's `struct class_device` is gone: a class member is now a plain `struct device` with `dev->class` set.

## Kobjects underneath

Every `struct device` has a **kobject**, and so do drivers (in `struct driver_private`) and buses (in `struct subsys_private`). It is the smallest common part: a name, a parent and a reference count.

<figure class="anatomy">
  <span class="part part--1"><code>name</code><small>the directory name in sysfs</small></span>
  <span class="part part--2"><code>parent</code><small>the kobject one level up in the tree</small></span>
  <span class="part part--3"><code>kset</code><small>the collection it belongs to</small></span>
  <span class="part part--4"><code>ktype</code> + <code>kref</code><small>how to show and free it; how many users</small></span>
</figure>

A kobject lives **inside** a bigger struct, and nobody allocates one alone. The device struct has a `kobj` field, and code that is handed the kobject gets back to the device with `container_of()`:

```c
/* simplified: the helper in include/linux/device.h */
#define kobj_to_dev(__kobj) container_of(__kobj, struct device, kobj)
```

`container_of()` subtracts the field's offset from the pointer. Embedding gives C a poor man's inheritance: sysfs and the reference counting see only `struct kobject`, the subsystem sees the whole object. The next module explains ktypes, ksets and the reference rules.

## Try it

The bus and class views of the same loopback device. The device itself sits under `/sys/devices/virtual`, and both views are symlinks to it:

```
$ ls -l /sys/class/net/ | grep ' lo '
lrwxrwxrwx 1 root root 0 Dec 22 08:05 lo -> ../../devices/virtual/net/lo
$ readlink -f /sys/class/net/lo/subsystem
/sys/class/net
```

Drivers per bus. Each name is a `struct device_driver` registered on that bus (the exact list depends on your machine; this is an arm64 board):

```
$ ls /sys/bus/*/drivers | head -8
/sys/bus/amba/drivers:
amba-proxy
kmi-pl050
mhu
uart-pl011
--snip--
```

A bound device points to its driver. On a PCI machine, for example (x86-64, in your lab VM):

```
$ readlink /sys/bus/pci/devices/0000:00:03.0/driver
../../../bus/pci/drivers/e1000
```

> **Key idea:** the device model gives every device a parent in a tree and a bus, class and driver. A bus matches devices to drivers, `probe` binds them, and a kobject embedded in each struct provides the name, parent and reference count.
