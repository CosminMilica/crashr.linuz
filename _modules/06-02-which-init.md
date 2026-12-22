---
title: "Which init?"
order: 2
level: startup
summary: "Find out in a few seconds whether your system runs systemd, Upstart or System V init."
topics: ["ps -p 1", "/sbin/init", "/etc/inittab"]
takeaways:
  - "`ps -p 1 -o comm=` names your init, and `ls -l /sbin/init` shows where it points."
  - "`/usr/lib/systemd` plus `/etc/systemd` means systemd, and only `/etc/inittab` means System V init."
  - "`/etc/init` with several `.conf` files means Upstart, which systemd has replaced everywhere."
---

## Ask process 1

The quickest test is to ask the kernel what process 1 is:

```
$ ps -p 1 -o comm=
systemd
$ ls -l /sbin/init
lrwxrwxrwx 1 root root 20 Mar 12 09:41 /sbin/init -> /lib/systemd/systemd
```

If you see `systemd` in both places, you are done. The `init(1)` manual page usually tells you too.

## Look at the configuration

On an unfamiliar or older system, check which configuration directories exist:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="Decision steps. If /usr/lib/systemd and /etc/systemd exist, the system runs systemd. If not, and /etc/init holds .conf files, it is probably Upstart. If not, and /etc/inittab exists, it is probably System V init.">
    <defs><marker id="whichinit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M330 30H468" marker-end="url(#whichinit-head)" />
    <path class="edge" d="M330 100H468" marker-end="url(#whichinit-head)" />
    <path class="edge" d="M330 170H468" marker-end="url(#whichinit-head)" />
    <path class="edge" d="M170 50V78" marker-end="url(#whichinit-head)" />
    <path class="edge" d="M170 120V148" marker-end="url(#whichinit-head)" />
    <text class="edge-label" x="399" y="20">yes</text>
    <text class="edge-label" x="399" y="90">yes</text>
    <text class="edge-label" x="399" y="160">yes</text>
    <text class="edge-label" x="190" y="69">no</text>
    <text class="edge-label" x="190" y="139">no</text>
    <g class="node node--muted"><rect x="10" y="10" width="320" height="40" rx="8" /><text x="170" y="30">/etc/systemd exists?</text></g>
    <g class="node node--muted"><rect x="10" y="80" width="320" height="40" rx="8" /><text x="170" y="100">/etc/init/*.conf?</text></g>
    <g class="node node--muted"><rect x="10" y="150" width="320" height="40" rx="8" /><text x="170" y="170">/etc/inittab exists?</text></g>
    <g class="node node--ok"><rect x="470" y="10" width="220" height="40" rx="8" /><text x="580" y="30">systemd</text></g>
    <g class="node node--proc"><rect x="470" y="80" width="220" height="40" rx="8" /><text x="580" y="100">Upstart</text></g>
    <g class="node node--proc"><rect x="470" y="150" width="220" height="40" rx="8" /><text x="580" y="170">System V init</text></g>
  </svg>
  <figcaption>Check from the top and stop at the first yes</figcaption>
</figure>

| If you find | You probably have |
|---|---|
| `/usr/lib/systemd` and `/etc/systemd` | **systemd** |
| `/etc/init` with several `.conf` files | **Upstart** (or System V on Debian 7 and older) |
| only `/etc/inittab` | **System V init**, see [SysV init]({{ site.baseurl }}{% link _modules/06-05-sysv-init.md %}) |

Upstart has been replaced by systemd everywhere, so this course doesn't cover it.

> **Key idea:** `ps -p 1` names your init. On anything current the answer is systemd.
