---
title: "Recurring jobs"
order: 6
level: system-config
summary: "Run programs on a schedule with cron or with systemd timer units, and when to pick which."
topics: ["cron", "crontab", "OnCalendar", "list-timers"]
takeaways:
  - "A crontab line is minute, hour, day of month, month, day of week, then the command; `*/15` means every 15th value."
  - "Edit yours with `crontab -e`; `crontab -r` removes it without asking, and cron output is mailed, so redirect it."
  - "`/etc/crontab` and `/etc/cron.d/` have an extra user field before the command."
  - "A timer unit only activates a service unit, so each job needs a `.timer` and a `.service` file."
  - "Timers log to the journal and `Persistent=true` catches up missed runs; cron skips them."
---

## cron

**cron** runs programs on a repeating schedule: backups, cleanups, log rotation. Each scheduled program is a **cron job**, one line in a **crontab** file:

```
15 09 * * * /home/ana/bin/backup
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>15</code><small>minute</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>09</code><small>hour</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>*</code><small>day of month</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>*</code><small>month</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>*</code><small>day of week</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>/home/ana/bin/backup</code><small>command</small></span>
  </div>
  <figcaption>Every day at 9:15, local time</figcaption>
</figure>

| Field | Range |
|---|---|
| minute | 0-59 |
| hour | 0-23 |
| day of month | 1-31 |
| month | 1-12 |
| day of week | 0-7 (0 and 7 are both Sunday) |

| In a field | Means |
|---|---|
| `*` | every value |
| `5,14` | a list |
| `1-5` | a range |
| `*/15` | every 15th value |
| `@daily`, `@reboot` | shortcuts that replace all five fields |

```
15 09 14 * *     /home/ana/bin/backup     # 9:15 on the 14th of each month
15 09 5,14 * *   /home/ana/bin/backup     # ...on the 5th and the 14th
*/10 * * * 1-5   /home/ana/bin/check      # every 10 minutes, Monday to Friday
```

> **Note:** cron mails a job's output to its owner, which usually goes nowhere on modern systems. Redirect it yourself: `... > /dev/null 2>&1`, or to a log file. Full syntax in `crontab(5)`.

## Your crontab

Each user has their own crontab, stored under `/var/spool/cron/`. You can't write there directly; the `crontab` command does it and checks the syntax first:

| Command | What it does |
|---|---|
| `crontab -e` | edit your crontab in your editor, then install it |
| `crontab -l` | list it |
| `crontab file` | install `file` as your crontab |
| `crontab -r` | remove it, without asking |

## System crontabs

System jobs don't live in root's crontab but in files under `/etc`:

| Path | What's there |
|---|---|
| `/etc/crontab` | the system crontab. It has one extra field, the **user**, before the command |
| `/etc/cron.d/` | more files in the same format, often added by packages |
| `/etc/cron.daily/`, `cron.weekly/`, ... | plain scripts, run by a job in one of the files above |

```
42 6 * * * root /usr/local/bin/cleansystem > /dev/null 2>&1
```

## Timer units

A systemd **timer unit** is the other way to schedule work. A timer does nothing by itself: it activates a **service unit** that runs the command. So a new task needs two files, both in `/etc/systemd/system`:

<figure class="flow" style="--w: 704px">
  <svg viewBox="0 0 704 80" role="img" aria-label="backup.timer activates backup.service at the scheduled time, and backup.service runs /usr/local/bin/backup.">
    <defs><marker id="cron-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 55H229" marker-end="url(#cron-head)" />
    <path class="edge" d="M391 55H479" marker-end="url(#cron-head)" />
    <text class="edge-label" x="185" y="25">activates</text>
    <text class="edge-label" x="435" y="25">runs</text>
    <g class="node node--call"><rect x="1" y="35" width="140" height="40" rx="8" /><text x="71" y="55">backup.timer</text></g>
    <g class="node node--proc"><rect x="231" y="35" width="160" height="40" rx="8" /><text x="311" y="55">backup.service</text></g>
    <g class="node node--ok"><rect x="481" y="35" width="220" height="40" rx="8" /><text x="591" y="55">/usr/local/bin/backup</text></g>
  </svg>
  <figcaption>The timer says when, the service says what</figcaption>
</figure>

`backup.timer`:

```
[Unit]
Description=Back up every 20 minutes

[Timer]
OnCalendar=*-*-* *:00/20
Persistent=true

[Install]
WantedBy=timers.target
```

`backup.service`:

```
[Unit]
Description=Back up home directories

[Service]
Type=oneshot
ExecStart=/usr/local/bin/backup
```

- The timer activates the service with the same name; `Unit=` picks another one.
- `OnCalendar=` reads `year-month-day hour:minute:second`. `*` matches anything, `,` lists values, `/20` means "every 20". Shortcuts like `daily` or `Mon *-*-* 09:00` work too (`systemd.time(7)`).
- `Persistent=true` runs a missed job as soon as the machine is back on.
- `Type=oneshot` means "run and exit". It also allows several `ExecStart=` lines, run in order.

| Command | What it does |
|---|---|
| `systemctl enable --now backup.timer` | start the timer now and at every boot |
| `systemctl list-timers` | all timers, with their last and next run |
| `systemd-analyze calendar '*:00/20'` | check an `OnCalendar` value before using it |
| `journalctl -u backup.service` | output and result of each run |

## cron or a timer?

| cron | Timer units |
|---|---|
| one line per job | two files per job |
| any user can add jobs with `crontab -e` | users need `--user` units (see [User timers]({{ site.baseurl }}{% link _modules/07-08-user-timers.md %})) |
| output is mailed or lost | output goes to the journal |
| runs a command | can use every systemd feature: dependencies, limits, cgroups |
| missed jobs are skipped | missed jobs can catch up (`Persistent=`) |

Many distributions now run their own maintenance with timers (`logrotate.timer`, `fstrim.timer`), and some don't install cron at all. cron isn't going away, though: it's simple and everyone knows it.

> **Key idea:** a crontab line is five time fields and a command. A timer unit does the same job with two files and gets logging and systemd features in return.
