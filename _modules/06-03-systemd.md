---
title: "systemd"
order: 3
level: startup
summary: "Units and targets, unit files, systemctl, dependencies, enabling, and starting services on demand."
topics: ["systemctl", "unit files", "WantedBy", "targets"]
takeaways:
  - "systemd activates units and dependencies in parallel; boot means activating `default.target`, like `graphical.target`."
  - "Put your own units in `/etc/systemd/system`, which wins over `/usr/lib`, and use `systemctl edit` drop-ins instead of copying."
  - "After editing a unit file run `systemctl daemon-reload`, then restart; `enable` alone does not start it, `enable --now` does."
  - "`Wants=` is the gentle dependency to prefer, and it sets no order, so pair it with `After=`."
  - "`Type=` tells systemd when a service counts as started, and a socket unit starts the service only when someone connects."
---

## Goals, not scripts

systemd doesn't run a fixed list of scripts. You describe **goals**, called **units**, and what each one depends on. To start (**activate**) a unit, systemd first activates its dependencies, then does the unit's own work. Anything that is ready starts at once, in parallel. After boot, systemd keeps reacting to events, such as a new device or a connection on a socket, by activating more units.

systemd also **tracks every process** of every service it starts, so it always knows what is running and why.

## Unit types

Each kind of job is a **unit type**. The file name's extension tells you the type:

| Type | Example | What it does |
|---|---|---|
| service | `ssh.service` | runs a daemon (a background service) |
| target | `multi-user.target` | groups other units, like a milestone |
| socket | `dbus.socket` | listens on a socket and starts a service when someone connects |
| mount | `home.mount` | attaches a filesystem |
| timer | `fstrim.timer` | starts a unit on a schedule, like cron |
| path, device, slice, ... | | see `man 1 systemd` for the full list |

Services and targets are the ones you will touch most.

## Boot is a graph of targets

At boot systemd activates one unit, **`default.target`**. It is usually a symbolic link to `graphical.target` (desktop) or `multi-user.target` (server). That target pulls in others, which pull in services and mounts:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 340" role="img" aria-label="default.target points to graphical.target. graphical.target pulls in multi-user.target and gdm.service. multi-user.target pulls in basic.target, cron.service, ssh.service and dbus.service. gdm.service also needs dbus.service. basic.target pulls in sysinit.target.">
    <defs><marker id="sysd-graph-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M380 50V78" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M340 120L230 148" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M420 120L530 148" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M140 190L95 218" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M190 190L240 218" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M230 190L395 218" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M270 190L560 218" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M560 190L590 218" marker-end="url(#sysd-graph-head)" />
    <path class="edge" d="M85 260V288" marker-end="url(#sysd-graph-head)" />
    <text class="edge-label" x="420" y="69">link</text>
    <g class="node node--call"><rect x="285" y="10" width="190" height="40" rx="8" /><text x="380" y="30">default.target</text></g>
    <g class="node node--proc"><rect x="285" y="80" width="190" height="40" rx="8" /><text x="380" y="100">graphical.target</text></g>
    <g class="node node--proc"><rect x="100" y="150" width="190" height="40" rx="8" /><text x="195" y="170">multi-user.target</text></g>
    <g class="node node--muted"><rect x="470" y="150" width="160" height="40" rx="8" /><text x="550" y="170">gdm.service</text></g>
    <g class="node node--proc"><rect x="10" y="220" width="150" height="40" rx="8" /><text x="85" y="240">basic.target</text></g>
    <g class="node node--muted"><rect x="175" y="220" width="150" height="40" rx="8" /><text x="250" y="240">cron.service</text></g>
    <g class="node node--muted"><rect x="340" y="220" width="150" height="40" rx="8" /><text x="415" y="240">ssh.service</text></g>
    <g class="node node--muted"><rect x="520" y="220" width="150" height="40" rx="8" /><text x="595" y="240">dbus.service</text></g>
    <g class="node node--proc"><rect x="5" y="290" width="160" height="40" rx="8" /><text x="85" y="310">sysinit.target</text></g>
  </svg>
  <figcaption>A tiny part of the real graph: dbus.service has two parents, so it is not a tree</figcaption>
</figure>

| Command | Shows |
|---|---|
| `systemctl get-default` | what `default.target` points to |
| `systemctl list-dependencies default.target` | the units it pulls in, as an indented list |
| `systemd-analyze blame` | which units took longest to start |
| `systemd-analyze dot` | the whole graph in Graphviz format. Huge: filter it |

## Where unit files live

| Directory | Who owns it |
|---|---|
| `/usr/lib/systemd/system` | the distribution's packages. **Don't edit** (on Debian also `/lib/systemd/system`) |
| `/etc/systemd/system` | you, the administrator. Wins over `/usr/lib` |
| `/run/systemd/system` | units created at runtime, gone after reboot |

The rule extends to the whole system: when you can change something in `/usr` or in `/etc`, change `/etc`. Package upgrades overwrite `/usr`. `systemctl show -p UnitPath` prints the full search path in order of precedence.

To change a packaged unit, don't copy it. Add a **drop-in** that overrides only the lines you need:

```
# systemctl edit ssh.service       # opens /etc/systemd/system/ssh.service.d/override.conf
$ systemctl cat ssh.service        # the unit plus all its drop-ins
```

## A unit file

Unit files are text files with `[Section]` headers and `Option=value` lines, like `.ini` files:

```
[Unit]
Description=My web app
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
EnvironmentFile=-/etc/default/myapp
ExecStart=/usr/local/bin/myapp --port 8080 $OPTIONS
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

| Section | Holds |
|---|---|
| `[Unit]` | description, documentation and **dependencies**, for any unit type |
| `[Service]` | how to start, reload and stop the program (see `man 5 systemd.service` and `systemd.exec`) |
| `[Install]` | what `systemctl enable` should hook the unit into |

The type-specific section changes with the unit: `[Socket]`, `[Mount]`, `[Timer]`, and so on.

### Variables and specifiers

| Syntax | Example | Meaning |
|---|---|---|
| `$NAME` from a file | `$OPTIONS` | set in the `EnvironmentFile` (the `-` means "ignore if missing") |
| `$MAINPID` | `kill -HUP $MAINPID` | the PID systemd tracks as the service's main process |
| `%n` | `ssh.service` | the full unit name |
| `%H` | `web1` | the host name |
| `%i` / `%I` | `tty1` | the **instance** name, see below |

A unit file with `@` right before the type, such as `getty@.service`, is a **template**. Start it with a name after the `@` and systemd creates an **instance**, putting that name wherever `%i` appears. One `getty@.service` file gives you a login prompt on each console:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>getty</code><small>template</small></span>
    <span class="part part--plain"><code>@</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>tty1</code><small>instance, %i</small></span>
    <span class="part part--3"><code>.service</code><small>unit type</small></span>
  </div>
  <figcaption>getty@tty1.service and getty@tty2.service both come from getty@.service</figcaption>
</figure>

## systemctl

`systemctl` is how you talk to systemd. Most commands that change something need root.

| Command | What it does |
|---|---|
| `systemctl status unit` | state, main PID, processes and the latest log lines |
| `systemctl start` / `stop unit` | activate / deactivate now |
| `systemctl restart unit` | stop, then start |
| `systemctl reload unit` | ask the service to reread its own configuration |
| `systemctl daemon-reload` | make systemd reread **unit files** after you edit them |
| `systemctl enable` / `disable unit` | start / don't start it at boot (see below) |
| `systemctl list-units` | active units (`--all` for every loaded one, `--full` for long names) |
| `systemctl --failed` | units that failed |
| `systemctl list-unit-files` | every installed unit and whether it is enabled |
| `journalctl -u unit` | all log messages of a unit (`-f` to follow, `-b` this boot only) |

`systemctl` with no command is the same as `systemctl list-units`:

```
$ systemctl list-units
UNIT                 LOAD   ACTIVE SUB     DESCRIPTION
-.mount              loaded active mounted Root Mount
cron.service         loaded active running Regular background program processing daemon
ssh.service          loaded active running OpenBSD Secure Shell server
--snip--
```

`status` gives you everything at once:

```
$ systemctl status ssh.service
● ssh.service - OpenBSD Secure Shell server
     Loaded: loaded (/usr/lib/systemd/system/ssh.service; enabled; preset: enabled)
     Active: active (running) since Mon 2026-12-14 08:15:41 UTC; 1 week ago
   Main PID: 1110 (sshd)
      Tasks: 1 (limit: 18884)
     CGroup: /system.slice/ssh.service
             └─1110 /usr/sbin/sshd -D
Dec 14 08:15:41 web1 sshd[1110]: Server listening on 0.0.0.0 port 22.
```

The `CGroup` line is the **control group** that holds the service's processes (more below). The journal itself is covered in the System config section.

> **Note:** `reload` and `daemon-reload` are different things. After editing a unit file, run `systemctl daemon-reload`, then `restart` the unit.

### Jobs

Each start, stop or restart request is a **job**: a pending change of state. On a running system the job list is empty. Right after boot you may catch slow units:

```
$ systemctl list-jobs
JOB UNIT               TYPE  STATE
  1 graphical.target   start waiting
  2 multi-user.target  start waiting
 76 postfix.service    start running
```

Here everything waits for job 76. These jobs have nothing to do with the shell's job control.

### Adding and removing a unit

1. Put your unit file in `/etc/systemd/system`, never in `/usr/lib`.
2. Run `systemctl daemon-reload`, then `systemctl start unit`.
3. If it has an `[Install]` section, `systemctl enable unit` to start it at every boot.

To remove it: `systemctl stop`, then `systemctl disable` (if it has `[Install]`), then delete the file and run `daemon-reload`.

## Service types and process tracking

A daemon can start in many ways: fork, detach, spawn children. systemd puts every service in its own **cgroup**, a kernel feature that keeps all processes of a group together, so none can escape. `systemd-cgls` shows the tree. The Monitoring section explains cgroups.

What systemd needs to know is when the service counts as **started**, so it can start the units that wait for it. You tell it with `Type=`:

| Type | Started when... |
|---|---|
| `simple` | the process is launched. The default |
| `exec` | the program has actually been executed (catches a missing binary) |
| `forking` | the first process forks and exits; the child is the daemon |
| `notify` | the program itself tells systemd it is ready |
| `dbus` | the program takes its name on D-Bus |
| `oneshot` | the program has **exited**. For setup tasks |
| `idle` | like `simple`, but launched only after all other jobs finish |

> **Note:** a `oneshot` service becomes inactive again as soon as it exits. Add `RemainAfterExit=yes` if it should stay "active" afterwards (the default is `no`).

`Restart=on-failure` makes systemd restart a service that crashes.

## Dependencies

Strict dependencies make a system fragile: if a login prompt *required* a database, a broken database would lock you out. So systemd offers several strengths:

| Option | Meaning |
|---|---|
| `Wants=b` | start `b` too, but carry on if it fails. **Prefer this** |
| `Requires=b` | start `b` too. If `b` fails to start this unit doesn't start; if `b` stops, so does this one |
| `Requisite=b` | `b` must already be active, otherwise fail at once |
| `Conflicts=b` | never both: starting one stops the other |
| `Before=b` / `After=b` | **order only**: start this before / after `b` |

> **Note:** `Wants` and `Requires` don't set an order. Without `After=`, both units start at the same time. You usually need both lines, as in `Wants=network-online.target` plus `After=network-online.target`.

| More options | |
|---|---|
| default dependencies | systemd adds some on its own, for example an `After=` for every unit a target `Wants`. `DefaultDependencies=no` turns them off |
| `ConditionPathExists=p` | start only if path `p` exists. Also `ConditionPathIsDirectory`, `ConditionFileNotEmpty`, ... A false condition skips this unit only; its dependencies still start |
| `systemctl show -p Wants,Requires unit` | the dependencies systemd actually uses |
| `systemctl list-dependencies --reverse unit` | who depends on this unit |

### [Install] and enabling

`[Install]` declares a dependency **in reverse**: `WantedBy=multi-user.target` in `myapp.service` means "multi-user.target wants me". It does nothing until you **enable** the unit, which creates a symbolic link:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 220" role="img" aria-label="systemctl enable reads WantedBy equals multi-user.target and creates a symbolic link in /etc/systemd/system/multi-user.target.wants, named myapp.service, pointing to the unit file /etc/systemd/system/myapp.service.">
    <defs><marker id="sysd-enable-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M350 50V88" marker-end="url(#sysd-enable-head)" />
    <path class="edge" d="M350 130V168" marker-end="url(#sysd-enable-head)" />
    <text class="edge-label" x="438" y="74">systemctl enable</text>
    <text class="edge-label" x="410" y="154">points to</text>
    <g class="node node--muted"><rect x="190" y="10" width="320" height="40" rx="8" /><text x="350" y="30">WantedBy=multi-user.target</text></g>
    <g class="node node--ok"><rect x="150" y="90" width="400" height="40" rx="8" /><text x="350" y="110">multi-user.target.wants/myapp.service</text></g>
    <g class="node node--proc"><rect x="170" y="170" width="360" height="40" rx="8" /><text x="350" y="190">/etc/systemd/system/myapp.service</text></g>
  </svg>
  <figcaption>At boot, multi-user.target starts everything linked in its .wants directory</figcaption>
</figure>

```
# systemctl enable myapp.service
Created symlink /etc/systemd/system/multi-user.target.wants/myapp.service → /etc/systemd/system/myapp.service.
```

| Command or state | Meaning |
|---|---|
| `enable --now` | enable and start in one go. Plain `enable` does **not** start the unit |
| `disable` | removes the link |
| `static` | no `[Install]` section: it only starts as another unit's dependency. `disable` does nothing |
| `mask` | links the unit to `/dev/null` so nothing can start it. `unmask` undoes it |

`RequiredBy=` works the same way, with a `.requires` directory. You can also add links to `.wants` directories by hand, but they are hard to trace later.

## Starting on demand

systemd can create the **resource** a service offers, such as a network port, before the service runs, and start the service only when someone uses it. Meanwhile the kernel queues the incoming data, so nothing is lost.

The classic example is a tiny echo service on TCP port 22222. `echo.socket`:

```
[Unit]
Description=echo socket

[Socket]
ListenStream=22222
Accept=yes
```

And the service it starts, `echo@.service`. The two are linked by their common name, `echo`:

```
[Unit]
Description=echo service

[Service]
ExecStart=/bin/cat
StandardInput=socket
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="A client connects to port 22222. systemd listens there through echo.socket, accepts each connection, and starts a separate instance of echo@.service for each one.">
    <defs><marker id="sysd-sock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 75H243" marker-end="url(#sysd-sock-head)" />
    <path class="edge" d="M425 65L528 37" marker-end="url(#sysd-sock-head)" />
    <path class="edge" d="M425 85L528 113" marker-end="url(#sysd-sock-head)" />
    <text class="edge-label" x="192" y="65">port 22222</text>
    <text class="edge-label" x="470" y="36">accept</text>
    <text class="edge-label" x="470" y="124">accept</text>
    <g class="node node--muted"><rect x="10" y="55" width="130" height="40" rx="8" /><text x="75" y="75">client</text></g>
    <g class="node node--call"><rect x="245" y="55" width="180" height="40" rx="8" /><text x="335" y="75">echo.socket</text></g>
    <g class="node node--ok"><rect x="530" y="15" width="220" height="40" rx="8" /><text x="640" y="35">echo@… instance 1</text></g>
    <g class="node node--ok"><rect x="530" y="95" width="220" height="40" rx="8" /><text x="640" y="115">echo@… instance 2</text></g>
  </svg>
  <figcaption>With Accept=yes, every connection gets its own service instance</figcaption>
</figure>

```
# systemctl start echo.socket
$ nc localhost 22222
Hi there.
Hi there.
```

| Setting | Effect |
|---|---|
| `Accept=yes` | systemd accepts each connection and starts one instance per connection, so the service needs `@` in its name. The instance reads the connection as stdin |
| `Accept=no` (default) | systemd hands the listening socket itself to one normal service, which accepts connections on its own |
| `Service=other.service` | in the socket unit: link to a service with a different name |

Stop it with `systemctl stop echo.socket`. Path units (`systemd.path`) and device units work on the same idea. The details are in `man 5 systemd.socket` and `systemd.exec`.

### A faster boot with the same trick

Many units depend on a few slow, essential services, such as the logger `systemd-journald`. systemd opens their sockets first, which takes almost no time, then starts the essential service **and** everything that depends on it at the same time. The dependents can write to the socket right away; the messages wait until the service takes over.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 370" role="img" aria-label="Two timelines. One at a time: journald starts first, and services A, B and C start one after another only once it is ready. With systemd: the journal socket is ready almost immediately, and journald and services A, B and C all start at the same time, so everything is up much sooner.">
    <rect class="band" x="0" y="10" width="760" height="150" rx="10" />
    <rect class="band" x="0" y="180" width="760" height="184" rx="10" />
    <text class="band-label" x="16" y="85">One at a time</text>
    <text class="band-label" x="16" y="272">systemd</text>
    <g class="node node--proc"><rect x="170" y="22" width="230" height="28" rx="6" /><text x="285" y="36">journald</text></g>
    <g class="node node--muted"><rect x="400" y="56" width="110" height="28" rx="6" /><text x="455" y="70">svc A</text></g>
    <g class="node node--muted"><rect x="510" y="90" width="110" height="28" rx="6" /><text x="565" y="104">svc B</text></g>
    <g class="node node--muted"><rect x="620" y="124" width="110" height="28" rx="6" /><text x="675" y="138">svc C</text></g>
    <g class="node node--call"><rect x="170" y="192" width="70" height="28" rx="6" /><text x="205" y="206">sock</text></g>
    <g class="node node--proc"><rect x="170" y="226" width="230" height="28" rx="6" /><text x="285" y="240">journald</text></g>
    <g class="node node--muted"><rect x="170" y="260" width="110" height="28" rx="6" /><text x="225" y="274">svc A</text></g>
    <g class="node node--muted"><rect x="170" y="294" width="110" height="28" rx="6" /><text x="225" y="308">svc B</text></g>
    <g class="node node--muted"><rect x="170" y="328" width="110" height="28" rx="6" /><text x="225" y="342">svc C</text></g>
    <text class="edge-label" x="710" y="174">time →</text>
  </svg>
  <figcaption>Same services, but with the socket ready early they all start together</figcaption>
</figure>

> **Note:** starting everything at once can make the machine sluggish for a moment during boot.

## systemd's helpers

systemd has grown to include services that have little to do with startup. Their programs live in `/usr/lib/systemd` and are named `systemd-something`:

| Program | Job |
|---|---|
| `systemd-udevd` | device events (see [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %})) |
| `systemd-journald` | the logging service, the **journal** |
| `systemd-logind` | user logins and sessions |
| `systemd-resolved` | DNS name resolution with a cache |
| `systemd-networkd`, `systemd-timesyncd` | network setup, clock sync (not used on every distribution) |

Some are thin wrappers, such as `systemd-fsck`, which runs `fsck` and reports the result to systemd. For any unknown `systemd-*` program, try its manual page.

> **Key idea:** units describe goals and their dependencies, and boot is just activating `default.target`. Put your own units and drop-ins in `/etc/systemd/system`, manage them with `systemctl`, and use `WantedBy=` plus `enable` to start them at boot.
