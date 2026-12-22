---
title: "Time series"
order: 12
level: methods
summary: "Record metrics over time to see cycles, growth and peaks, and what to check when nobody recorded anything."
topics: ["monitoring", "patterns", "agents", "sar"]
takeaways:
  - "A single reading means little; record time series to compare with the same hour yesterday."
  - "Cycles come from cron jobs, working hours, weekends and seasons, plus irregular launches and outages."
  - "Zooming out averages over longer intervals, so the same burst looks smaller on a 30-day chart."
  - "Agents or exporters collect, a store keeps, and a UI draws graphs and alerts."
  - "With no history, the first `vmstat` line and the first `iostat` report are averages since boot."
---

## Why record history

**Monitoring** records performance metrics over time, as a **time series**. With history you can:

- compare now with the past: is this value normal for this hour?
- see usage patterns and peaks, the input for capacity planning
- measure growth, week over week and month over month

A single reading tells you little. "Disk at 40% busy" only means something next to what it was yesterday at the same time.

## Patterns over time

Zoom out from a day to a week or a month and cycles appear:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 205" role="img" aria-label="One week of disk reads. Each weekday rises from the morning, dips a little after lunch and falls at night. Saturday and Sunday are lower. A small bump appears every night at 2 a.m., and one short spike stands out on Wednesday afternoon.">
    <rect class="band" x="20" y="16" width="680" height="156" rx="8" />
    <path class="edge" d="M117.1 16V172" stroke-dasharray="2 6" />
    <path class="edge" d="M214.3 16V172" stroke-dasharray="2 6" />
    <path class="edge" d="M311.4 16V172" stroke-dasharray="2 6" />
    <path class="edge" d="M408.6 16V172" stroke-dasharray="2 6" />
    <path class="edge" d="M505.7 16V172" stroke-dasharray="2 6" />
    <path class="edge" d="M602.9 16V172" stroke-dasharray="2 6" />
    <path class="edge" d="M20 161.6L22 161.6L24 161.6L26.1 161.6L28.1 144.8L30.1 144.8L32.1 144.8L34.2 161.6L36.2 161.6L38.2 161.6L40.2 161.6L42.3 161.6L44.3 161.6L46.3 161.6L48.3 161.6L50.4 154.6L52.4 145.7L54.4 135.9L56.4 125.9L58.5 115.9L60.5 106.1L62.5 96.8L64.5 88.1L66.5 80.3L68.6 73.9L70.6 69.7L72.6 68.5L74.6 70.5L76.7 73.9L78.7 75.5L80.7 73.9L82.7 70.5L84.8 68.5L86.8 69.7L88.8 73.9L90.8 80.3L92.9 88.1L94.9 96.8L96.9 106.1L98.9 115.9L101 125.9L103 135.9L105 145.7L107 154.6L109 161.6L111.1 161.6L113.1 161.6L115.1 161.6L117.1 161.6L119.2 161.6L121.2 161.6L123.2 161.6L125.2 144.8L127.3 144.8L129.3 144.8L131.3 161.6L133.3 161.6L135.4 161.6L137.4 161.6L139.4 161.6L141.4 161.6L143.5 161.6L145.5 161.6L147.5 154.6L149.5 145.7L151.5 135.9L153.6 125.9L155.6 115.9L157.6 106.1L159.6 96.8L161.7 88.1L163.7 80.3L165.7 73.9L167.7 69.7L169.8 68.5L171.8 70.5L173.8 73.9L175.8 75.5L177.9 73.9L179.9 70.5L181.9 68.5L183.9 69.7L186 73.9L188 80.3L190 88.1L192 96.8L194 106.1L196.1 115.9L198.1 125.9L200.1 135.9L202.1 145.7L204.2 154.6L206.2 161.6L208.2 161.6L210.2 161.6L212.3 161.6L214.3 161.6L216.3 161.6L218.3 161.6L220.4 161.6L222.4 144.8L224.4 144.8L226.4 144.8L228.5 161.6L230.5 161.6L232.5 161.6L234.5 161.6L236.5 161.6L238.6 161.6L240.6 161.6L242.6 161.6L244.6 154.6L246.7 145.7L248.7 135.9L250.7 125.9L252.7 115.9L254.8 106.1L256.8 96.8L258.8 88.1L260.8 80.3L262.9 73.9L264.9 69.7L266.9 68.5L268.9 70.5L271 73.9L273 75.5L275 73.9L277 70.5L279 32.8L281.1 69.7L283.1 73.9L285.1 80.3L287.1 88.1L289.2 96.8L291.2 106.1L293.2 115.9L295.2 125.9L297.3 135.9L299.3 145.7L301.3 154.6L303.3 161.6L305.4 161.6L307.4 161.6L309.4 161.6L311.4 161.6L313.5 161.6L315.5 161.6L317.5 161.6L319.5 144.8L321.5 144.8L323.6 144.8L325.6 161.6L327.6 161.6L329.6 161.6L331.7 161.6L333.7 161.6L335.7 161.6L337.7 161.6L339.8 161.6L341.8 154.6L343.8 145.7L345.8 135.9L347.9 125.9L349.9 115.9L351.9 106.1L353.9 96.8L356 88.1L358 80.3L360 73.9L362 69.7L364 68.5L366.1 70.5L368.1 73.9L370.1 75.5L372.1 73.9L374.2 70.5L376.2 68.5L378.2 69.7L380.2 73.9L382.3 80.3L384.3 88.1L386.3 96.8L388.3 106.1L390.4 115.9L392.4 125.9L394.4 135.9L396.4 145.7L398.5 154.6L400.5 161.6L402.5 161.6L404.5 161.6L406.5 161.6L408.6 161.6L410.6 161.6L412.6 161.6L414.6 161.6L416.7 144.8L418.7 144.8L420.7 144.8L422.7 161.6L424.8 161.6L426.8 161.6L428.8 161.6L430.8 161.6L432.9 161.6L434.9 161.6L436.9 161.6L438.9 154.6L441 145.7L443 135.9L445 125.9L447 115.9L449 106.1L451.1 96.8L453.1 88.1L455.1 80.3L457.1 73.9L459.2 69.7L461.2 68.5L463.2 70.5L465.2 73.9L467.3 75.5L469.3 73.9L471.3 70.5L473.3 68.5L475.4 69.7L477.4 73.9L479.4 80.3L481.4 88.1L483.5 96.8L485.5 106.1L487.5 115.9L489.5 125.9L491.5 135.9L493.6 145.7L495.6 154.6L497.6 161.6L499.6 161.6L501.7 161.6L503.7 161.6L505.7 161.6L507.7 161.6L509.8 161.6L511.8 161.6L513.8 144.8L515.8 144.8L517.9 144.8L519.9 161.6L521.9 161.6L523.9 161.6L526 161.6L528 161.6L530 161.6L532 161.6L534 161.6L536.1 158.3L538.1 154.2L540.1 149.6L542.1 145L544.2 140.3L546.2 135.7L548.2 131.3L550.2 127.3L552.3 123.7L554.3 120.7L556.3 118.7L558.3 118.2L560.4 119.1L562.4 120.7L564.4 121.4L566.4 120.7L568.5 119.1L570.5 118.2L572.5 118.7L574.5 120.7L576.5 123.7L578.6 127.3L580.6 131.3L582.6 135.7L584.6 140.3L586.7 145L588.7 149.6L590.7 154.2L592.7 158.3L594.8 161.6L596.8 161.6L598.8 161.6L600.8 161.6L602.9 161.6L604.9 161.6L606.9 161.6L608.9 161.6L611 144.8L613 144.8L615 144.8L617 161.6L619 161.6L621.1 161.6L623.1 161.6L625.1 161.6L627.1 161.6L629.2 161.6L631.2 161.6L633.2 158.3L635.2 154.2L637.3 149.6L639.3 145L641.3 140.3L643.3 135.7L645.4 131.3L647.4 127.3L649.4 123.7L651.4 120.7L653.5 118.7L655.5 118.2L657.5 119.1L659.5 120.7L661.5 121.4L663.6 120.7L665.6 119.1L667.6 118.2L669.6 118.7L671.7 120.7L673.7 123.7L675.7 127.3L677.7 131.3L679.8 135.7L681.8 140.3L683.8 145L685.8 149.6L687.9 154.2L689.9 158.3L691.9 161.6L693.9 161.6L696 161.6L698 161.6L700 161.6" />
    <text class="edge-label" x="68.6" y="196">Mon</text>
    <text class="edge-label" x="165.7" y="196">Tue</text>
    <text class="edge-label" x="262.9" y="196">Wed</text>
    <text class="edge-label" x="360" y="196">Thu</text>
    <text class="edge-label" x="457.1" y="196">Fri</text>
    <text class="edge-label" x="554.3" y="196">Sat</text>
    <text class="edge-label" x="651.4" y="196">Sun</text>
    <g class="node node--call"><rect x="274" y="27.8" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="247" y="34">spike</text>
  </svg>
  <figcaption>A week of reads: daily and weekly cycles, a nightly backup and one spike</figcaption>
</figure>

| Cycle | Typical cause |
|---|---|
| Minutes or hourly | cron jobs, monitoring and reporting tasks, often every 5, 10 or 60 minutes |
| Daily | working hours, stretched over several time zones; nightly backups and log rotation |
| Weekly | workdays versus weekends |
| Quarterly | financial reporting |
| Yearly | holidays, school terms, seasonal sales |

Some changes follow no schedule:

| Irregular | Examples |
|---|---|
| Increases | a product launch, a new release, a big sale, a link from a popular site |
| Decreases | a regional power or internet outage, a major sports final that everyone is watching |

> **Note:** check the interval before you trust a monitoring graph. A daily chart may plot 1-minute averages while a 30-day chart plots 1-hour averages, so the same burst looks smaller the further you zoom out.

## Monitoring products

Most products work the same way: an **agent** (also called an **exporter**) on each host collects metrics, a central store keeps them, and a web UI draws graphs and fires alerts.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 170" role="img" aria-label="Agents on many hosts send metrics to one central time-series database, which feeds dashboards and alerts.">
    <defs><marker id="mon-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 30L298 68" marker-end="url(#mon-head)" />
    <path class="edge" d="M170 85L298 85" marker-end="url(#mon-head)" />
    <path class="edge" d="M170 140L298 102" marker-end="url(#mon-head)" />
    <path class="edge" d="M480 75L558 40" marker-end="url(#mon-head)" />
    <path class="edge" d="M480 95L558 130" marker-end="url(#mon-head)" />
    <text class="edge-label" x="234" y="78">metrics</text>
    <g class="node node--muted"><rect x="1" y="10" width="168" height="40" rx="8" /><text x="85" y="30">host + agent</text></g>
    <g class="node node--muted"><rect x="1" y="65" width="168" height="40" rx="8" /><text x="85" y="85">host + agent</text></g>
    <g class="node node--muted"><rect x="1" y="120" width="168" height="40" rx="8" /><text x="85" y="140">host + agent</text></g>
    <g class="node node--proc"><rect x="300" y="65" width="178" height="40" rx="8" /><text x="389" y="85">time-series DB</text></g>
    <g class="node node--ok"><rect x="560" y="20" width="158" height="40" rx="8" /><text x="639" y="40">dashboards</text></g>
    <g class="node node--call"><rect x="560" y="110" width="158" height="40" rx="8" /><text x="639" y="130">alerts</text></g>
  </svg>
  <figcaption>Centralized monitoring: one place to look at a whole fleet</figcaption>
</figure>

| Part | Typical examples |
|---|---|
| Agent | Prometheus `node_exporter`, Telegraf, the OpenTelemetry Collector, vendor agents |
| Store | Prometheus, Mimir, VictoriaMetrics, InfluxDB |
| UI and alerts | Grafana, Alertmanager, hosted services |

Good agents read kernel interfaces such as `/proc` and `/sys` directly. Agents that run tools like `iostat` and parse their text output work too, but cost more CPU. Extra agents or plugins export metrics from specific software: web servers, databases, language runtimes.

With hundreds or thousands of hosts, a central product becomes essential: you look at the whole fleet from one place and drill down to a single host.

## No history? Start from boot

If nothing was recorded, many tools can still show a **summary since boot** to compare with the current values:

| Command | What it shows |
|---|---|
| `vmstat 1` | the first line averages CPU, paging and I/O rates since boot. The lines after it are live |
| `iostat -x 1` | the first report covers the time since boot. Add `-y` to skip it |
| `cat /proc/stat` | CPU time counters since boot, per CPU |
| `cat /proc/diskstats` | per-disk I/O counters since boot |
| `sar -u` | today's CPU history, if the `sysstat` collector is enabled |

```
$ uptime
 10:42:17 up 23 days,  4:11,  2 users,  load average: 3.12, 2.87, 2.65
$ vmstat 1 3
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0      0 812344 102928 912340    0    0    21    64  412  780  6  2 91  1  0  0
 4  0      0 811920 102928 912408    0    0     0  1240 3988 7211 38  9 51  2  0  0
 3  0      0 811604 102936 912436    0    0     0   980 3801 6930 35  8 55  2  0  0
```

The first line says this host averages 6% user CPU since boot; right now it runs at 35–38%. See [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}) for reading `vmstat` and `iostat`.

> **Note:** `sar` only has history if collection was turned on before the problem. Install `sysstat` and run `systemctl enable --now sysstat` (older Debian and Ubuntu releases also need `ENABLED="true"` in `/etc/default/sysstat`). It then samples every 10 minutes into `/var/log/sysstat/` (Debian, Ubuntu) or `/var/log/sa/` (RHEL, Fedora).

> **Key idea:** a metric means little without its history. Record time series to see cycles, growth and peaks, and when nothing was recorded, compare with the since-boot summaries.
