---
title: "User timers"
order: 8
level: system-config
summary: "Schedule jobs as a regular user with systemd, and keep them running after you log out."
topics: ["--user", "loginctl", "linger"]
takeaways:
  - "Add `--user` to `systemd-run` and `systemctl` to run timers under your own user manager, no root needed."
  - "Permanent user units go in `~/.config/systemd/user/`; run `systemctl --user daemon-reload` after changes."
  - "The user manager stops when your last session ends, so a timer then never fires and a running job is killed."
  - "`loginctl enable-linger` keeps your user manager running from boot; check with `Linger=yes`."
---

## Timers without root

Every timer so far ran as root. A regular user can have timers too, managed by their own **user manager**, a systemd instance that runs as that user. Add `--user`:

```
$ systemd-run --user --on-active=30m /home/ana/bin/backup
$ systemctl --user list-timers
```

Permanent user units go in `~/.config/systemd/user/`, with the same format as the system ones from [Recurring jobs]({{ site.baseurl }}{% link _modules/07-06-recurring-jobs.md %}):

```
$ systemctl --user daemon-reload
$ systemctl --user enable --now backup.timer
$ journalctl --user -u backup.service
```

## The logout problem

The user manager (`user@1001.service` for UID 1001) starts when you log in and stops when your **last** session ends. Its timers and services stop with it:

- log out before the timer fires, and the job never runs
- log out while the job runs, and it gets killed

**Lingering** keeps your user manager running from boot to shutdown, logged in or not:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="Without lingering, the user manager runs only from login to logout. With lingering, it runs from boot to shutdown.">
    <rect class="band" x="0" y="30" width="760" height="56" rx="10" />
    <rect class="band" x="0" y="96" width="760" height="56" rx="10" />
    <path class="edge" d="M150 24V150M320 24V150M540 24V150M710 24V150" />
    <text class="edge-label" x="150" y="16">boot</text>
    <text class="edge-label" x="320" y="16">login</text>
    <text class="edge-label" x="540" y="16">logout</text>
    <text class="edge-label" x="710" y="16">shutdown</text>
    <text class="band-label" x="16" y="58">no linger</text>
    <text class="band-label" x="16" y="124">linger</text>
    <g class="node node--muted"><rect x="320" y="38" width="220" height="40" rx="8" /><text x="430" y="58">user manager</text></g>
    <g class="node node--ok"><rect x="150" y="104" width="560" height="40" rx="8" /><text x="430" y="124">user manager</text></g>
  </svg>
  <figcaption>Your timers can only fire while your user manager is running</figcaption>
</figure>

| Command | What it does |
|---|---|
| `loginctl enable-linger` | keep your own user manager running |
| `loginctl enable-linger ion` | the same for user `ion` (as root) |
| `loginctl disable-linger` | back to the default |
| `loginctl show-user ana -p Linger` | check: `Linger=yes` |

> **Key idea:** `--user` timers run under your own user manager, which normally lives only while you're logged in. `loginctl enable-linger` keeps it alive so your jobs run anyway.
