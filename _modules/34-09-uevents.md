---
title: "Uevents"
order: 9
level: devices-and-modules
summary: "How the kernel tells user space that something changed: kobject_uevent(), the variables an event carries, the netlink path to udev, and how to replay events by hand."
topics: ["kobject_uevent()", "netlink", "udev", "MODALIAS"]
takeaways:
  - "The kernel only announces; a uevent is a text message of `KEY=VALUE` lines, and user space (udev) decides what to do."
  - "`device_add()` sends `add`, `device_del()` sends `remove`, and `kobject_uevent_env()` adds your own variables to a `change`."
  - "`MODALIAS` encodes a device's IDs, so `modprobe $MODALIAS` loads the right module for new hardware."
  - "Events travel over a netlink socket that wakes `udevd`; `SEQNUM` lets a listener spot a lost event."
  - "`echo add > .../uevent` replays a synthetic event, which is what `udevadm trigger` does at boot."
---

## The kernel talks first

The kernel does not create `/dev/sda` or load the driver for a new USB stick by itself. It announces what happened, and a program in user space decides. That announcement is a **uevent**: a small text message about one kobject. The message layer is the book's "kernel events layer". [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %}) is the program that listens.

You send one from the kernel with:

```c
int kobject_uevent(struct kobject *kobj, enum kobject_action action);
```

Both live in `include/linux/kobject.h`, implemented in `lib/kobject_uevent.c`. The device model calls it for you: `device_add()` sends `add`, `device_del()` sends `remove`, and binding a driver sends `bind`.

## The actions

`enum kobject_action` has eight values, each with a lower-case name in the event:

| Action | Sent when |
|---|---|
| `KOBJ_ADD` | the object is ready for use |
| `KOBJ_REMOVE` | it is going away |
| `KOBJ_CHANGE` | something about it changed: a disk resized, a medium changed, a power state |
| `KOBJ_MOVE` | it got a new parent or name |
| `KOBJ_ONLINE`, `KOBJ_OFFLINE` | a CPU or memory block went online or offline |
| `KOBJ_BIND`, `KOBJ_UNBIND` | a driver was bound to or unbound from a device (newer than the book) |

`KOBJ_CHANGE` is the open-ended one. When you need extra data, use `kobject_uevent_env(kobj, action, envp)`: it adds your `KEY=VALUE` strings to the message. The block layer does this (`block/genhd.c`) to say "the capacity changed" with `RESIZE=1`.

## What an event says

The message is a list of `KEY=VALUE` variables. `kobject_uevent_env()` builds it in a `struct kobj_uevent_env` (at most 64 variables in 2048 bytes):

| Variable | Set by | Example |
|---|---|---|
| `ACTION` | the core | `add` |
| `DEVPATH` | the core, from the kobject's path | `/devices/pci0000:00/0000:00:03.0` |
| `SUBSYSTEM` | the core, from the bus or class | `net`, `pci`, `block` |
| `SEQNUM` | the core | a global counter: lets a listener spot a lost event or reorder |
| `MODALIAS` | the **bus**'s `uevent` hook | `pci:v00008086d0000100Esv...` |
| `MAJOR`, `MINOR`, `DEVNAME` | `dev_uevent()` in `drivers/base/core.c`, if the device has a node | `8`, `0`, `sda` |
| `DRIVER` | `dev_uevent()`, if the device is bound | `e1000` |

The `kset`'s `uevent_ops` supply the rest, which is the hook from the previous module: its `filter` can veto the event and its `uevent` adds the bus-specific variables, like `MODALIAS`. `MODALIAS` is how a driver is found for new hardware: a string that encodes the device's IDs. Each module carries matching aliases (see `modinfo`), so `modprobe $MODALIAS` loads the right one.

## The path to udev

The default route is **netlink**, a socket family for kernel-to-user messages. `uevent_net_init()` creates one kernel socket of type `NETLINK_KOBJECT_UEVENT` per network namespace. `kobject_uevent_env()` broadcasts the message to it (`netlink_broadcast()` in `lib/kobject_uevent.c`). `udevd` has the socket open and sleeps in `recv()`: no polling, the event wakes it.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 260" role="img" aria-label="Kernel code calls kobject_uevent. The kernel builds the environment and broadcasts it over a netlink socket. udevd in user space reads it, applies its rules, and then loads a module with modprobe or sets up the device node and its symlinks.">
    <defs><marker id="uev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="0" width="740" height="110" rx="10" />
    <rect class="band" x="0" y="130" width="740" height="130" rx="10" />
    <text class="band-label" x="14" y="16">kernel</text>
    <text class="band-label" x="14" y="146">user space</text>
    <path class="edge" d="M222 62H258" marker-end="url(#uev-head)" />
    <path class="edge" d="M458 62H500" marker-end="url(#uev-head)" />
    <path class="edge" d="M611 82V168" marker-end="url(#uev-head)" />
    <path class="edge" d="M500 188H458" marker-end="url(#uev-head)" />
    <path class="edge" d="M611 208V232H458" marker-end="url(#uev-head)" />
    <text class="edge-label" x="240" y="52">env</text>
    <text class="edge-label" x="660" y="130">netlink</text>
    <g class="node node--call"><rect x="20" y="42" width="200" height="40" rx="8" /><text x="120" y="62">kobject_uevent()</text></g>
    <g class="node node--call"><rect x="260" y="42" width="198" height="40" rx="8" /><text x="359" y="62">build ACTION=...</text></g>
    <g class="node node--call"><rect x="502" y="42" width="218" height="40" rx="8" /><text x="611" y="62">NETLINK_KOBJECT_UEVENT</text></g>
    <g class="node node--proc"><rect x="502" y="168" width="218" height="40" rx="8" /><text x="611" y="188">udevd: rules</text></g>
    <g class="node node--ok"><rect x="260" y="168" width="198" height="40" rx="8" /><text x="359" y="188">modprobe $MODALIAS</text></g>
    <g class="node node--ok"><rect x="260" y="212" width="198" height="40" rx="8" /><text x="359" y="232">/dev node, symlinks</text></g>
  </svg>
  <figcaption>The kernel only announces; the rules in <code>udevd</code> decide what to do about it</figcaption>
</figure>

Early in boot nobody listens yet, so those events are lost. When `udevd` starts it asks the kernel to **replay** them (see below). Meanwhile `SEQNUM` keeps counting.

Two details to know:

- **Device nodes.** With `CONFIG_DEVTMPFS`, the kernel itself makes a bare node in `/dev` for each device that has a `MAJOR`/`MINOR` (`devtmpfs` is described in [Device files]({{ site.baseurl }}{% link _modules/03-01-device-files.md %})). udev then sets permissions, names and symlinks from its rules.
- **The legacy helper.** With `CONFIG_UEVENT_HELPER`, the path in `/sys/kernel/uevent_helper` is run as a program for every event (`call_usermodehelper_exec()`). That is what the book also describes. It forks a process per event, so udev took over; modern kernels leave the file empty or compile the option out.

## Replaying events

Every device directory has a `uevent` file. Reading it shows the variables the kernel *would* send. Writing an action name to it makes the kernel **send a synthetic event** (`uevent_store()`, `kobject_synth_uevent()`):

| Action | Effect |
|---|---|
| `cat .../uevent` | list the variables, send nothing |
| `echo add > .../uevent` | send `add` as if the device had just appeared: this is what `udevadm trigger` does for every device at boot |
| `echo change > .../uevent` | ask udev to apply the rules again |

The events from `echo` carry `SYNTH_UUID=0` in the message, so a rule can tell them from real ones.

## Try it

Read the variables of one device, and the sequence counter. The counter counts every event since boot:

```
$ cat /sys/class/net/lo/uevent
INTERFACE=lo
IFINDEX=1
$ cat /sys/kernel/uevent_seqnum
249971
```

Watch events the way udev gets them. Open a second terminal. In the first, run the monitor; in the second, as root, replay one event:

```
$ udevadm monitor --kernel --property        # terminal 1
# echo change > /sys/class/net/lo/uevent     # terminal 2
KERNEL[392951.834110] change   /devices/virtual/net/lo (net)
ACTION=change
DEVPATH=/devices/virtual/net/lo
SUBSYSTEM=net
SYNTH_UUID=0
INTERFACE=lo
IFINDEX=1
SEQNUM=249819
```

Use `udevadm info /sys/class/net/lo` to see what udev has made of it. To see a real `add` and `remove` with `MODALIAS`, load and unload a module while the monitor runs: in your lab VM, see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %}).

> **Key idea:** a uevent is a text message of `KEY=VALUE` lines about one kobject, broadcast over a netlink socket by `kobject_uevent()`. The kernel only announces; udev reads the events and, using `MODALIAS` and its rules, loads modules and builds the nodes. The `uevent` file lets you replay any event.
