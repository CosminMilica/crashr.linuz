---
title: "Runlevels"
order: 4
level: startup
summary: "System V's numbered machine states, and the systemd targets that replaced them."
topics: ["runlevel", "who -r", "targets", "isolate"]
takeaways:
  - "A System V runlevel is a number from 0 to 6, each with its own set of running services."
  - "0 is halt, 1 is single-user, 3 is text multi-user, 5 is graphical, and 6 is reboot."
  - "systemd replaces runlevels with targets: `multi-user.target` is the old 3 and `graphical.target` the old 5."
  - "`systemctl isolate multi-user.target` replaces `telinit 3`, and `systemctl set-default` replaces `/etc/inittab`."
  - "Newer systemd removed `runlevel`, `telinit` and the `runlevelN.target` aliases, so use real target names."
---

## A number for the machine's state

System V init describes what the machine is doing with a **runlevel**, a number from 0 to 6. Each runlevel has its own set of running services, such as `crond` and `udevd`. The system spends nearly all its time in one runlevel; to shut down, init switches to another one that stops the services in order and then tells the kernel to stop.

| Runlevel | Usual meaning | systemd target |
|---|---|---|
| 0 | halt, power off | `poweroff.target` |
| 1 (or `S`) | single-user mode, for repairs | `rescue.target` |
| 2, 3, 4 | multi-user, text console (3 on Red Hat style systems) | `multi-user.target` |
| 5 | multi-user with a graphical login | `graphical.target` |
| 6 | reboot | `reboot.target` |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="Runlevel 0 maps to poweroff.target, 1 to rescue.target, 2, 3 and 4 to multi-user.target, 5 to graphical.target and 6 to reboot.target.">
    <defs><marker id="runlvl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M76 50V78" marker-end="url(#runlvl-head)" />
    <path class="edge" d="M228 50V78" marker-end="url(#runlvl-head)" />
    <path class="edge" d="M380 50V78" marker-end="url(#runlvl-head)" />
    <path class="edge" d="M532 50V78" marker-end="url(#runlvl-head)" />
    <path class="edge" d="M684 50V78" marker-end="url(#runlvl-head)" />
    <g class="node node--muted"><rect x="6" y="10" width="140" height="40" rx="8" /><text x="76" y="30">0</text></g>
    <g class="node node--muted"><rect x="158" y="10" width="140" height="40" rx="8" /><text x="228" y="30">1</text></g>
    <g class="node node--muted"><rect x="310" y="10" width="140" height="40" rx="8" /><text x="380" y="30">2, 3, 4</text></g>
    <g class="node node--muted"><rect x="462" y="10" width="140" height="40" rx="8" /><text x="532" y="30">5</text></g>
    <g class="node node--muted"><rect x="614" y="10" width="140" height="40" rx="8" /><text x="684" y="30">6</text></g>
    <g class="node node--call"><rect x="6" y="80" width="140" height="40" rx="8" /><text x="76" y="100">poweroff</text></g>
    <g class="node node--ok"><rect x="158" y="80" width="140" height="40" rx="8" /><text x="228" y="100">rescue</text></g>
    <g class="node node--proc"><rect x="310" y="80" width="140" height="40" rx="8" /><text x="380" y="100">multi-user</text></g>
    <g class="node node--proc"><rect x="462" y="80" width="140" height="40" rx="8" /><text x="532" y="100">graphical</text></g>
    <g class="node node--call"><rect x="614" y="80" width="140" height="40" rx="8" /><text x="684" y="100">reboot</text></g>
  </svg>
  <figcaption>Runlevels on top; below, the systemd targets that do the same job (each name ends in .target)</figcaption>
</figure>

## Checking it

On a System V system, `who -r` (or `runlevel`) shows the current runlevel and when it began:

```
$ who -r
         run-level 5  2026-12-18 08:02
```

## Runlevels on systemd

systemd treats runlevels as obsolete and uses **targets** instead. Older systemd versions keep `runlevel3.target` and similar names as aliases, so old scripts and habits still work.

| Old way | systemd way |
|---|---|
| `runlevel`, `who -r` | `systemctl get-default`, `systemctl list-units --type=target` |
| default runlevel in `/etc/inittab` | `systemctl set-default multi-user.target` |
| `telinit 3` | `systemctl isolate multi-user.target` |
| `telinit 1` | `systemctl rescue` |

`isolate` starts the given target and stops every unit it doesn't need, just like switching runlevels.

> **Note:** systemd 258 (2025) removed the `runlevel` and `telinit` commands and the `runlevelN.target` aliases. If an old setting such as `default.target` still points to `runlevel5.target`, a newer systemd can't find it: use the real target names.

> **Key idea:** a runlevel is a numbered machine state from System V. systemd replaced the numbers with named targets: `multi-user.target` is the old 3, `graphical.target` the old 5.
