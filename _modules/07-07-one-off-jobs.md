---
title: "One-off jobs"
order: 7
level: system-config
summary: "Run a command once at a later time with at, or with a transient systemd timer."
topics: ["at", "atq", "systemd-run"]
takeaways:
  - "`at 22:30` reads commands from input until `Ctrl-D`; `atq` lists waiting jobs and `atrm 7` cancels job 7."
  - "`at` may need the `at` package and `systemctl enable --now atd`."
  - "`systemd-run --on-calendar=...` or `--on-active=30m` makes a transient timer and service with no unit files."
  - "Always give `--on-calendar` a date: a bare `18:00` means every day at 18:00."
---

## at

To run something **once** later, without writing a crontab line, use `at`. Type the commands, then end the input with `Ctrl-D`:

```
$ at 22:30
at> /home/ana/bin/backup
at> <EOT>
job 7 at Mon Dec 21 22:30:00 2026
```

`at` reads the commands from standard input, so a pipe works too:

```
$ echo /home/ana/bin/backup | at now + 2 hours
```

| Command | What it does |
|---|---|
| `at 22:30` | tonight at 22:30 (tomorrow if that's already past) |
| `at 9am tomorrow` | words work too |
| `at 10:00 2027-01-15` | a given day |
| `at now + 30 minutes` | relative to now |
| `atq` | list waiting jobs with their numbers |
| `atrm 7` | cancel job 7 |

The job runs in the directory and environment you scheduled it from. Its output is mailed, like cron's.

> **Note:** `at` is often not installed. Install the `at` package and make sure the `atd` service runs (`systemctl enable --now atd`).

## The systemd way

`systemd-run` creates a **transient** timer and service on the fly, with no unit files to write:

```
# systemd-run --on-calendar='2027-01-15 18:00' /usr/local/bin/backup
Running timer as unit: run-r3f9c2a1d8e7b4c55.timer
Will run service as unit: run-r3f9c2a1d8e7b4c55.service
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="With at, the command is typed into at, waits in the queue shown by atq, and atd runs it once. With systemd-run, a transient timer unit is created, and it fires a transient service unit.">
    <defs><marker id="once-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="70" rx="10" />
    <rect class="band" x="0" y="90" width="760" height="70" rx="10" />
    <text class="band-label" x="16" y="45">at</text>
    <text class="band-label" x="16" y="125">systemd</text>
    <path class="edge" d="M260 45H338" marker-end="url(#once-head)" />
    <path class="edge" d="M490 45H568" marker-end="url(#once-head)" />
    <path class="edge" d="M260 125H338" marker-end="url(#once-head)" />
    <path class="edge" d="M490 125H568" marker-end="url(#once-head)" />
    <text class="edge-label" x="299" y="35">Ctrl-D</text>
    <text class="edge-label" x="529" y="35">atd</text>
    <text class="edge-label" x="299" y="115">creates</text>
    <text class="edge-label" x="529" y="115">fires</text>
    <g class="node node--proc"><rect x="110" y="25" width="150" height="40" rx="8" /><text x="185" y="45">at 22:30</text></g>
    <g class="node node--muted"><rect x="340" y="25" width="150" height="40" rx="8" /><text x="415" y="45">queue (atq)</text></g>
    <g class="node node--ok"><rect x="570" y="25" width="150" height="40" rx="8" /><text x="645" y="45">runs once</text></g>
    <g class="node node--proc"><rect x="110" y="105" width="150" height="40" rx="8" /><text x="185" y="125">systemd-run</text></g>
    <g class="node node--muted"><rect x="340" y="105" width="150" height="40" rx="8" /><text x="415" y="125">run-*.timer</text></g>
    <g class="node node--ok"><rect x="570" y="105" width="150" height="40" rx="8" /><text x="645" y="125">run-*.service</text></g>
  </svg>
  <figcaption>Two ways to run a command once, later</figcaption>
</figure>

| Option | Runs |
|---|---|
| `--on-calendar='2027-01-15 18:00'` | at that date and time; same syntax as `OnCalendar=` |
| `--on-active=30m` | 30 minutes from now |

The transient units show up in `systemctl list-timers` and disappear once they're done. Output goes to the journal.

> **Note:** always include a date with `--on-calendar`. A time alone, such as `'18:00'`, means "every day at 18:00", and the job repeats daily until the next reboot or until you stop the timer.

> **Key idea:** `at` queues a command for one later run; `atq` lists, `atrm` cancels. `systemd-run --on-calendar` or `--on-active` does the same with a temporary timer.
