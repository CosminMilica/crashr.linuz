---
title: "System time"
order: 5
level: system-config
summary: "The kernel clock, the hardware clock, time zones, and keeping time right with NTP."
topics: ["timedatectl", "hwclock", "TZ", "NTP"]
takeaways:
  - "The kernel keeps the system clock, the battery-powered RTC keeps time when off, and both drift."
  - "Keep the RTC in UTC; let an NTP daemon correct drift gradually instead of setting time by hand with `date`."
  - "`timedatectl` shows and sets time zone and NTP; run only one of `systemd-timesyncd`, `chronyd` or `ntpd`."
  - "The kernel counts seconds since 1 January 1970 UTC; `/etc/localtime` and `TZ` only change how it is displayed."
---

## Two clocks

| Clock | What it is |
|---|---|
| **system clock** | kept by the kernel while the machine runs; `date` reads it |
| **real-time clock** (RTC) | a battery-powered clock on the motherboard that keeps going when the machine is off |

At boot, the kernel sets the system clock from the RTC. After that, both drift away from the true time, the kernel clock usually more. A server that runs for months can be off by minutes. The fix is not to set the time by hand but to let a **network time** daemon correct it continuously:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="An NTP server on the network feeds timesyncd or chrony, which adjusts the kernel clock. The kernel clock is read by date and shown in the local time zone. At boot the kernel clock is set from the RTC, and hwclock --systohc copies the kernel clock back to the RTC.">
    <defs><marker id="time-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H189" marker-end="url(#time-head)" />
    <path class="edge" d="M361 40H419" marker-end="url(#time-head)" />
    <path class="edge" d="M571 40H629" marker-end="url(#time-head)" />
    <path class="edge" d="M470 118V62" marker-end="url(#time-head)" />
    <path class="edge" d="M520 62V118" marker-end="url(#time-head)" />
    <text class="edge-label" x="160" y="12">NTP</text>
    <text class="edge-label" x="390" y="12">adjust</text>
    <text class="edge-label" x="600" y="12">zone</text>
    <text class="edge-label" x="425" y="95">at boot</text>
    <text class="edge-label" x="600" y="95">hwclock --systohc</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">NTP server</text></g>
    <g class="node node--proc"><rect x="191" y="20" width="170" height="40" rx="8" /><text x="276" y="40">timesyncd/chrony</text></g>
    <g class="node node--call"><rect x="421" y="20" width="150" height="40" rx="8" /><text x="496" y="40">kernel clock</text></g>
    <g class="node node--ok"><rect x="631" y="20" width="127" height="40" rx="8" /><text x="694" y="40">date</text></g>
    <g class="node node--muted"><rect x="421" y="120" width="150" height="40" rx="8" /><text x="496" y="140">RTC</text></g>
  </svg>
  <figcaption>The network keeps the kernel clock right; the RTC only bridges the time the machine is off</figcaption>
</figure>

Keep the RTC in **UTC**, never in local time: then daylight saving changes never touch it. To copy the (correct) kernel time to the RTC:

```
# hwclock --systohc --utc
```

Most systems do this for you while NTP is active. Don't use `date` or `hwclock` to fix drift on a running system: a sudden jump in time can confuse programs and scheduled jobs.

## timedatectl

On systemd systems one command shows and sets it all:

```
$ timedatectl
               Local time: Mon 2026-12-21 10:15:42 EET
           Universal time: Mon 2026-12-21 08:15:42 UTC
                 RTC time: Mon 2026-12-21 08:15:42
                Time zone: Europe/Bucharest (EET, +0200)
System clock synchronized: yes
              NTP service: active
          RTC in local TZ: no
```

| Command | What it does |
|---|---|
| `timedatectl list-timezones` | all zone names |
| `timedatectl set-timezone Europe/Berlin` | change the system time zone |
| `timedatectl set-ntp true` | turn network time on |

## Time zones

The kernel counts **seconds since 1 January 1970, 00:00 UTC** (the Unix epoch) and knows nothing about time zones:

```
$ date +%s
1797840942
```

Programs turn that number into local time using the zone files in `/usr/share/zoneinfo`. The system zone is `/etc/localtime`, a symbolic link to one of them:

```
$ ls -l /etc/localtime
lrwxrwxrwx 1 root root 36 Mar  3  2026 /etc/localtime -> /usr/share/zoneinfo/Europe/Bucharest
```

For one session or one command, set the `TZ` variable to a zone name (`tzselect` helps you find it):

```
$ TZ=America/Chicago date
Mon Dec 21 02:15:42 AM CST 2026
```

> **Note:** use `Region/City` names. Old aliases such as `US/Central` are missing on some newer systems.

## Network time

The **Network Time Protocol** (NTP) asks time servers on the internet and adjusts the clock gradually. Your distribution runs one of these daemons, enabled by default:

| Daemon | Where | Check it with |
|---|---|---|
| `systemd-timesyncd` | Debian and many others; a simple client | `timedatectl timesync-status` |
| `chronyd` | Fedora, RHEL, newer Ubuntu; also copes with machines often offline | `chronyc sources` |
| `ntpd` | the classic daemon, now rare | `ntpq -p` |

Run only one of them. You rarely need to configure anything; the usual change is the server list (`NTP=` in `/etc/systemd/timesyncd.conf`, or `server` / `pool` lines in `chrony.conf`). [pool.ntp.org](https://www.ntppool.org/) offers free public servers.

> **Deeper:** how the kernel does this, in Part II: [Time of day]({{ site.baseurl }}{% link _modules/28-05-time-of-day.md %}).

> **Key idea:** the kernel keeps time as seconds since 1970 in UTC, an NTP daemon keeps it correct, and the time zone is only applied when the time is shown.
