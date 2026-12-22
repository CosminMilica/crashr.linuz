---
title: "Hardware events"
order: 4
level: perf
summary: "PMC events by name or raw code, event modifiers, and how perf record samples them by frequency or by period."
topics: ["PMCs", "raw events", "-F", "-c"]
takeaways:
  - "Hardware events are PMCs; name them generically (`cycles`), by vendor name, raw code (`r00c4`) or `cpu/event=.../`."
  - "Modifiers restrict events: `:u` user only, `:k` kernel only, `:pp` less skid."
  - "Ask for more events than counters and the kernel multiplexes; the percentage at line end shows the counted share."
  - "`perf record` samples by default at 4000 Hz; `-F 99` sets a rate and `-c N` samples every N events."
  - "With no PMCs (common in VMs), `perf record` falls back to `cpu-clock`."
---

## Names and raw codes

Hardware events are CPU performance counters (PMCs). The CPU knows them only by numeric codes from the vendor's manuals; perf adds readable names on top. On Intel, "branch instructions retired" is event select `0xc4` with unit mask `0x00`, and perf's raw syntax packs both into one hex number:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> r </code><small>raw</small></span>
    <span class="part part--2"><code>  00  </code><small>umask</small></span>
    <span class="part part--3"><code>  c4  </code><small>event</small></span>
  </div>
  <figcaption><code>perf stat -e r00c4</code> counts the same thing as <code>-e branch-instructions</code> on an Intel CPU</figcaption>
</figure>

Four ways to name the same counter:

| Form | Example | Use when |
|---|---|---|
| generic name | `branches`, `cycles`, `LLC-load-misses` | the common events; perf maps them for your CPU |
| vendor name | `br_inst_retired.all_branches` | deeper events listed under `perf list pmu` |
| raw code | `r00c4` | the event has no name in your perf version |
| PMU syntax | `cpu/event=0xc4,umask=0x00/` | you need extra fields such as `cmask` or `inv` |

`ls /sys/bus/event_source/devices/` lists the PMUs (`cpu`, `msr`, `power`, uncore units...), and each one's `format/` directory shows which fields it accepts. Intel publishes all its event codes as JSON files (github.com/intel/perfmon); perf ships them built in.

> **Note:** name mappings can be missing for a CPU newer than your perf, and they have had bugs. If a counter gives a suspicious number, check it again with the raw code from the vendor's manual.

## Modifiers

Add a colon and letters after an event to restrict it:

| Modifier | Meaning |
|---|---|
| `:u` / `:k` | count only user mode / only kernel mode |
| `:p`, `:pp`, `:ppp` | ask for more precise instruction addresses (less **skid**); uses Intel PEBS or AMD IBS |
| `:P` | the most precise level the CPU supports |
| `:G` / `:H` | only in a KVM guest / only on the host |

`perf record -e cycles:up` samples user-mode instructions precisely. On hybrid Intel CPUs, events exist once per core type: `cpu_core/cycles/` and `cpu_atom/cycles/`.

CPUs have only a few counter registers (often 4 to 8 per core). Ask `perf stat` for more events than that and the kernel **multiplexes**: it rotates the events and scales the counts up. perf then prints the share of time each event was really counted, like `(62.51%)`, at the end of its line. Fewer events give exact numbers.

## Sampling: frequency or period

`perf stat` counts every event. `perf record` cannot record every CPU cycle (billions per second), so it **samples**: the counter interrupts the CPU after N events and perf saves where the CPU was. You choose N directly or let the kernel pick it:

| Option | Meaning |
|---|---|
| (none) | frequency mode at **4000 Hz**: about 4,000 samples per second per CPU |
| `-F 99` | frequency mode at 99 Hz; the kernel keeps adjusting N to hit that rate |
| `-F max` | the highest rate the kernel allows |
| `-c 100000` | period mode: one sample every 100,000 events, also called overflow sampling |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="A row of events that arrive in a dense burst and then sparsely. With -c 5, a sample is taken at every fifth event, so samples bunch up in the burst and thin out after it. With -F, samples are spread evenly in time, whatever the event rate.">
    <text class="edge-label" x="55" y="34">events</text>
    <text class="edge-label" x="55" y="94">-c 5</text>
    <text class="edge-label" x="55" y="154">-F</text>
    <path class="edge" d="M130 22v16M138 22v16M146 22v16M154 22v16M162 22v16M170 22v16M178 22v16M186 22v16M194 22v16M202 22v16M210 22v16M218 22v16M226 22v16M234 22v16M242 22v16M250 22v16M258 22v16M266 22v16M274 22v16M282 22v16M290 22v16M298 22v16M306 22v16M314 22v16M322 22v16M350 22v16M390 22v16M430 22v16M470 22v16M510 22v16M550 22v16M590 22v16M630 22v16M670 22v16M710 22v16" />
    <path class="edge" d="M120 90H750M120 150H750" />
    <g class="node node--ok"><rect x="156" y="84" width="12" height="12" rx="2" /></g>
    <g class="node node--ok"><rect x="196" y="84" width="12" height="12" rx="2" /></g>
    <g class="node node--ok"><rect x="236" y="84" width="12" height="12" rx="2" /></g>
    <g class="node node--ok"><rect x="276" y="84" width="12" height="12" rx="2" /></g>
    <g class="node node--ok"><rect x="316" y="84" width="12" height="12" rx="2" /></g>
    <g class="node node--ok"><rect x="504" y="84" width="12" height="12" rx="2" /></g>
    <g class="node node--ok"><rect x="704" y="84" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="144" y="144" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="219" y="144" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="294" y="144" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="369" y="144" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="444" y="144" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="519" y="144" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="594" y="144" width="12" height="12" rx="2" /></g>
    <g class="node node--proc"><rect x="669" y="144" width="12" height="12" rx="2" /></g>
  </svg>
  <figcaption>Period mode follows the event rate; frequency mode keeps a steady number of samples per second</figcaption>
</figure>

`-vv` shows the mode perf chose. `freq 1` with `sample_freq 4000` means frequency mode:

```
# perf record -vv -e cycles -a -- sleep 1
[...]
perf_event_attr:
  size                             136
  { sample_period, sample_freq }   4000
  sample_type                      IP|TID|TIME|CPU|PERIOD
  freq                             1
[...]
[ perf record: Captured and wrote 2.914 MB perf.data (31872 samples) ]
```

> **Note:** nothing in the normal output says you got samples rather than every event. With hardware and software events, `perf record` always samples unless you set `-c 1`.

With no `-e` at all, `perf record` samples `cycles`, or the `cpu-clock` software event when the CPU exposes no PMCs (common in cloud VMs). The CPU profiling one-liners rely on this.

## Kernel limits

The kernel protects itself from too many sampling interrupts:

| sysctl | Default | Meaning |
|---|---|---|
| `kernel.perf_event_max_sample_rate` | 100000 | highest sample rate per CPU; higher `-F` values are cut down to it |
| `kernel.perf_cpu_time_max_percent` | 25 | CPU share that sampling interrupts may use before the kernel lowers the rate |

When interrupts take too long, the kernel lowers `perf_event_max_sample_rate` itself and logs `perf: interrupt took too long ... lowering kernel.perf_event_max_sample_rate` in `dmesg`. It can also throttle and drop samples: perf warns about lost or throttled events at the end of a run, and `perf report --stats` shows the counts.

> **Key idea:** hardware events are PMCs, named by perf or by raw code. `perf stat` counts them all; `perf record` samples them, by default at 4000 Hz, or every N events with `-c N`.
