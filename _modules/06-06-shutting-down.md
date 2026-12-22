---
title: "Shutting down"
order: 6
level: startup
summary: "shutdown and its systemctl equivalents, scheduled shutdowns, and the steps init follows to stop safely."
topics: ["shutdown", "reboot", "poweroff", "/run/nologin"]
takeaways:
  - "`shutdown -h now` powers off, `-r` reboots, a time like `+10` or `22:30` schedules it, and `-c` cancels."
  - "`systemctl poweroff` and `reboot` do the same the systemd way, and never use the power button during shutdown."
  - "A scheduled shutdown warns users and shortly before the time creates a nologin file, so only root can log in."
  - "Services stop, stragglers get `TERM` then `KILL`, filesystems unmount, root goes read-only, data syncs, then the kernel stops."
  - "`reboot -f` skips the orderly steps, and giving `-f` twice on systemd goes down at once and can lose data."
---

## The commands

init also controls how the system stops. The commands are the same whichever init you run, and they need root:

| Command | What it does |
|---|---|
| `shutdown -h now` | power off now (`-h` stands for halt) |
| `shutdown -r now` | reboot now |
| `shutdown -r +10` | reboot in 10 minutes |
| `shutdown -h 22:30` | power off at 22:30 |
| `shutdown -c` | cancel a scheduled shutdown |
| `systemctl poweroff` / `reboot` | the same, the systemd way. `poweroff` and `reboot` alone also work |
| `systemctl halt` / `halt` | stop the system but leave the power on |

The time argument says when: `now`, `+minutes` or `hh:mm`. The classic `shutdown` required it; systemd's version defaults to `+1`, one minute from now.

A shutdown takes a few seconds. Don't cut the power or reset the machine while it runs.

## Scheduled shutdowns

`shutdown` with a time warns everyone who is logged in. Shortly before the time comes (5 minutes before, on systemd) it creates a **nologin** file: while it exists, only root can log in. systemd uses `/run/nologin`; older systems used `/etc/nologin`.

## What happens

When the time arrives, `shutdown` asks init to do the work. systemd activates its shutdown targets; System V init switches to runlevel 0 (halt) or 6 (reboot). Either way the steps are about the same:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="Shutdown steps: stop the services, send TERM and then KILL to what is left, unmount the filesystems, remount root read-only, sync buffered data to disk, and finally the reboot system call tells the kernel to halt or restart.">
    <defs><marker id="shutdown-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M230 40H268" marker-end="url(#shutdown-head)" />
    <path class="edge" d="M490 40H528" marker-end="url(#shutdown-head)" />
    <path class="edge" d="M640 60V108" marker-end="url(#shutdown-head)" />
    <path class="edge" d="M530 130H492" marker-end="url(#shutdown-head)" />
    <path class="edge" d="M270 130H232" marker-end="url(#shutdown-head)" />
    <g class="node node--proc"><rect x="10" y="20" width="220" height="40" rx="8" /><text x="120" y="40">1 stop services</text></g>
    <g class="node node--proc"><rect x="270" y="20" width="220" height="40" rx="8" /><text x="380" y="40">2 TERM, then KILL</text></g>
    <g class="node node--muted"><rect x="530" y="20" width="220" height="40" rx="8" /><text x="640" y="40">3 unmount</text></g>
    <g class="node node--muted"><rect x="530" y="110" width="220" height="40" rx="8" /><text x="640" y="130">4 root read-only</text></g>
    <g class="node node--muted"><rect x="270" y="110" width="220" height="40" rx="8" /><text x="380" y="130">5 sync to disk</text></g>
    <g class="node node--call"><rect x="10" y="110" width="220" height="40" rx="8" /><text x="120" y="130">6 reboot(2)</text></g>
  </svg>
  <figcaption>Processes first, then filesystems, then the kernel</figcaption>
</figure>

| Step | What happens |
|---|---|
| 1 | init asks every service to stop cleanly (systemd stops units in reverse dependency order) |
| 2 | processes that don't respond get `TERM`, and stragglers then get `KILL` (see [Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %})) |
| 3 | every filesystem except the root is unmounted |
| 4 | the root filesystem is remounted read-only |
| 5 | buffered data is written to disk (`sync`) |
| 6 | the `reboot()` system call tells the kernel to power off, halt or restart |

## Forcing it

`reboot -f` (or `poweroff -f`) skips stopping the services one by one and goes straight to the end. On systemd, giving `-f` twice doesn't even ask init: the machine goes down at once, so you can lose data. Keep it for a system that hangs during a normal shutdown.

> **Key idea:** use `shutdown` or `systemctl poweroff`/`reboot`, never the power button. init stops processes, unmounts and syncs the filesystems, and only then asks the kernel to stop.
