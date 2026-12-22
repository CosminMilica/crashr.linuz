---
title: "SysV init"
order: 5
level: startup
summary: "inittab, the rc scripts and their link farm, run-parts, telinit, and how systemd ran old init scripts."
topics: ["/etc/inittab", "/etc/init.d", "rc5.d", "telinit"]
takeaways:
  - "`/etc/inittab` has colon-separated fields; `initdefault` sets the default runlevel and `respawn` restarts a command when it exits."
  - "`rc` runs the links in `/etc/rcN.d` in numeric order, and they point to the real scripts in `/etc/init.d`."
  - "`S` links run the script with `start` and `K` links run it with `stop`; the number is the position in the sequence."
  - "Start or stop a service with `/etc/init.d/httpd start`, and disable one by renaming its link, like `_S99httpd`."
  - "`telinit 3` switches runlevel and `telinit q` rereads `/etc/inittab`; systemd 260 dropped support for `init.d` scripts."
---

You will rarely meet System V init today: mostly on old servers (RHEL before 7) and some embedded devices such as routers. It is still worth knowing, because old packages and habits come from it. It has two parts: one configuration file, `/etc/inittab`, and a set of boot scripts reached through a "farm" of symbolic links.

## /etc/inittab

Every line has four fields separated by colons. This one sets the default runlevel:

```
id:5:initdefault:
```

This one does most of the work at boot:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>l5</code><small>unique id</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>5</code><small>runlevels</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>wait</code><small>action</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>/etc/rc.d/rc 5</code><small>command</small></span>
  </div>
  <figcaption>On entering runlevel 5, run rc 5 once and wait for it to finish</figcaption>
</figure>

| Action | What init does |
|---|---|
| `initdefault` | sets the default runlevel (no command) |
| `sysinit` | runs the command first, before entering any runlevel |
| `wait` | runs the command once when entering the runlevel, and waits for it |
| `respawn` | runs the command and starts it again whenever it exits |
| `ctrlaltdel` | what to do on `Ctrl-Alt-Del` at a console, usually a `shutdown` |

`respawn` is how login prompts come back after you log out:

```
1:2345:respawn:/sbin/mingetty tty1
```

`man 5 inittab` lists the other actions.

## From rc to the services

`rc 5` runs the commands in `/etc/rc5.d` (or `/etc/rc.d/rc5.d`); each runlevel has its own `rcN.d`. Those entries are symbolic links to the real scripts in `/etc/init.d`:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 70" role="img" aria-label="init reads /etc/inittab, which runs rc 5. rc runs every link in /etc/rc5.d in order, such as S99sshd, which points to the script /etc/init.d/sshd.">
    <defs><marker id="sysv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M82 45H110" marker-end="url(#sysv-head)" />
    <path class="edge" d="M252 45H280" marker-end="url(#sysv-head)" />
    <path class="edge" d="M362 45H390" marker-end="url(#sysv-head)" />
    <path class="edge" d="M572 45H600" marker-end="url(#sysv-head)" />
    <text class="edge-label" x="96" y="16">reads</text>
    <text class="edge-label" x="266" y="16">runs</text>
    <text class="edge-label" x="377" y="16">in order</text>
    <text class="edge-label" x="587" y="16">link to</text>
    <g class="node node--ok"><rect x="2" y="25" width="80" height="40" rx="8" /><text x="42" y="45">init</text></g>
    <g class="node node--muted"><rect x="112" y="25" width="140" height="40" rx="8" /><text x="182" y="45">/etc/inittab</text></g>
    <g class="node node--muted"><rect x="282" y="25" width="80" height="40" rx="8" /><text x="322" y="45">rc 5</text></g>
    <g class="node node--call"><rect x="392" y="25" width="180" height="40" rx="8" /><text x="482" y="45">rc5.d/S99sshd</text></g>
    <g class="node node--proc"><rect x="602" y="25" width="156" height="40" rx="8" /><text x="680" y="45">init.d/sshd</text></g>
  </svg>
  <figcaption>The links decide when a script runs; the scripts do the work</figcaption>
</figure>

```
$ ls -l /etc/rc5.d
lrwxrwxrwx ... S10sysklogd -> ../init.d/sysklogd
lrwxrwxrwx ... S12kerneld -> ../init.d/kerneld
--snip--
lrwxrwxrwx ... S99sshd -> ../init.d/sshd
```

| Part of the link name | Meaning |
|---|---|
| `S` | run the script with `start` |
| `K` | run it with `stop` ("kill"). Common in the shutdown runlevels 0 and 6 |
| `10`, `99` | position in the sequence, 00 to 99 |
| `sshd` | the service |

So `rc 5` runs `S10sysklogd start`, then `S12kerneld start`, and so on up to `S99sshd start`. Many links across many directories like this are called a **link farm**: it lets every runlevel share the same scripts in `init.d`.

## Managing services by hand

| Task | How |
|---|---|
| start or stop a service | `/etc/init.d/httpd start` (or `stop`), not through the `rcN.d` link |
| keep a service from starting in a runlevel | rename its link: `mv S99httpd _S99httpd`. `rc` skips names that don't start with `S` or `K`, and you keep the original name |
| add a service | copy a similar script in `init.d`, adapt it, then link it into the right `rcN.d`. Pick a number in the 90s so it starts after the system's own services |

> **Note:** deleting a link instead of renaming it works too, but then you have to remember its exact name and number to put it back.

## run-parts

The "run every program in this directory, in a predictable order" idea lives on as the **run-parts** utility, also on systems without System V init (cron uses it for `/etc/cron.daily`, for example). Debian's version can filter names with a pattern and pass arguments to every program. You rarely run it yourself; just recognize it when you see it in a script.

## telinit

You control a running System V init with `telinit`:

| Command | Effect |
|---|---|
| `telinit 3` | switch to runlevel 3. init stops processes that the new runlevel doesn't list, so be careful |
| `telinit q` | reread `/etc/inittab` after you edit it |
| `telinit s` | switch to single-user mode |

## Old scripts on systemd

For packages that ship only an `init.d` script, systemd had a compatibility layer:

1. It reads the links in `/etc/rcN.d` for the runlevel it emulates.
2. It turns each script `/etc/init.d/foo` into a generated unit, `foo.service`.
3. It runs the script with `start` or `stop` and tracks the processes it creates.

So `systemctl status foo` worked for old scripts too, though the scripts still ran one by one.

> **Note:** this compatibility was deprecated and finally removed in systemd 260 (2026). Distributions with older systemd still run `init.d` scripts; on newer ones a service needs a real unit file.

> **Key idea:** System V init reads `/etc/inittab`, then `rc` runs the `S` and `K` links of the runlevel's `rcN.d` directory in numeric order. The links point to the real scripts in `/etc/init.d`.
