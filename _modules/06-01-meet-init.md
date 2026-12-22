---
title: "Meet init"
order: 1
level: startup
summary: "What init does as process 1, the order in which user space comes up, and why systemd replaced System V init."
topics: ["init", "PID 1", "systemd", "System V"]
takeaways:
  - "init is process ID 1, the first user process, and everything else in user space descends from it."
  - "Its job is to start and stop services, from low-level ones like `udevd` up to login prompts and servers."
  - "systemd is the init on every current major distribution; System V init and Upstart are older."
  - "System V runs scripts one at a time, while systemd starts independent services in parallel and tracks every process of a service."
  - "On systemd distributions `/sbin/init` is just a symbolic link to the systemd binary."
---

## Where user space starts

The kernel finishes its own startup by running one program: **init**, process ID 1. Everything else in user space descends from it. Unlike the kernel, this part is easy to read and change: it is configuration files and ordinary programs, no low-level code.

User space comes up in roughly this order:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="The kernel starts init, process 1. init starts low-level services such as udevd and journald, then network configuration, then mid-level services such as cron and printing, and finally login prompts, graphical sessions and servers.">
    <defs><marker id="meetinit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M230 40H268" marker-end="url(#meetinit-head)" />
    <path class="edge" d="M490 40H528" marker-end="url(#meetinit-head)" />
    <path class="edge" d="M640 60V108" marker-end="url(#meetinit-head)" />
    <path class="edge" d="M530 130H492" marker-end="url(#meetinit-head)" />
    <path class="edge" d="M270 130H232" marker-end="url(#meetinit-head)" />
    <g class="node node--call"><rect x="10" y="20" width="220" height="40" rx="8" /><text x="120" y="40">kernel</text></g>
    <g class="node node--ok"><rect x="270" y="20" width="220" height="40" rx="8" /><text x="380" y="40">1 init (PID 1)</text></g>
    <g class="node node--proc"><rect x="530" y="20" width="220" height="40" rx="8" /><text x="640" y="40">2 udevd, journald</text></g>
    <g class="node node--proc"><rect x="530" y="110" width="220" height="40" rx="8" /><text x="640" y="130">3 network</text></g>
    <g class="node node--proc"><rect x="270" y="110" width="220" height="40" rx="8" /><text x="380" y="130">4 cron, printing</text></g>
    <g class="node node--proc"><rect x="10" y="110" width="220" height="40" rx="8" /><text x="120" y="130">5 logins, GUI</text></g>
  </svg>
  <figcaption>Essential services first, the things people use last</figcaption>
</figure>

1. **init** itself.
2. Essential low-level services, such as `udevd` (devices) and the system logger.
3. Network configuration.
4. Mid- and high-level services: `cron`, printing, and so on.
5. Login prompts, graphical sessions, and servers such as a web server.

init's job is to **start and stop** these services, at boot, at shutdown and while the system runs.

## Kinds of init

init is a normal user-space program. Several implementations exist:

| init | Where you meet it |
|---|---|
| **systemd** | every current major distribution. The rest of this section is mostly about it |
| **System V init** | older systems: RHEL before 7, Debian before 8. Still found on some embedded devices |
| **Upstart** | Ubuntu before 15.04. Gone now |
| others | Android's own init, `runit` on small systems, the BSDs' init |

> **Note:** init traditionally lives in `/sbin`. On systemd distributions `/sbin/init` is just a symbolic link to the systemd binary, usually `/usr/lib/systemd/systemd`.

## Why System V init was replaced

System V init runs a list of scripts, **one at a time**, in a fixed order. Each script starts one service or sets up one piece of the system. That is simple and flexible, but it has limits that newer init systems fix:

| System V problem | What systemd does instead |
|---|---|
| one script at a time, so boot is slow | starts independent services in parallel |
| hard to know which processes belong to a service (PID files like `/var/run/sshd.pid`) | tracks every process of a service itself |
| long scripts full of boilerplate | short declarative unit files |
| almost everything starts at boot, needed or not | can start services on demand, when first used |

The fixes all come from changing three things: how services start, how they are supervised, and how their dependencies are declared. The [systemd]({{ site.baseurl }}{% link _modules/06-03-systemd.md %}) module shows how.

> **Key idea:** init is process 1, an ordinary program whose job is to start and stop services in a sensible order. On current distributions it is systemd.
