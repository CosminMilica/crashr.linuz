---
title: "RED and USE"
order: 6
level: monitoring
summary: "Use RED for services and USE for resources, how they map to the golden signals, and how to chain them from alert to cause."
topics: ["RED", "USE", "dashboards", "recording rules"]
takeaways:
  - "RED (rate, errors, duration) is for services and shows what users feel; USE (utilization, saturation, errors) is for resources."
  - "RED is the golden signals without saturation, and USE covers the part RED leaves out."
  - "Page on RED, order dashboard rows in call order, then check USE on the resources of the first red service."
  - "Record RED once as recording rules named `level:metric:operations` and reuse them in dashboards and alerts."
  - "`node_pressure_*` series come from the kernel's PSI and give a direct saturation signal."
---

The golden signals are one answer to "what do I measure?". Two shorter recipes split the same ground by what you are looking at.

| Method | For | Letters | Reports |
|---|---|---|---|
| **RED** | services (anything that handles requests) | Rate, Errors, Duration | what users feel: mostly symptoms |
| **USE** | resources (CPU, memory, disks, links, pools) | Utilization, Saturation, Errors | the health of the machinery: mostly causes |

The USE method and a Linux checklist are already taught in [USE and RED]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}), so this module only shows how to wire them into monitoring.

## How the three recipes line up

| Golden signal | RED | USE |
|---|---|---|
| Traffic | Rate | |
| Errors | Errors | Errors |
| Latency | Duration | |
| Saturation | | Utilization and Saturation |

RED is the golden signals without saturation, USE is the part RED leaves out. Run RED on every service and USE on the resources those services lean on.

## One chain from alert to cause

<figure class="flow" style="--w: 752px">
  <svg viewBox="-2 -2 752 45" role="img" aria-label="A RED alert opens a dashboard that shows which service is hurt, and then you drill down to the USE panels to find which resource is the cause.">
    <defs><marker id="o0306-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="105" height="40" rx="8" /><text x="53.5" y="22">RED alert</text></g>
    <g class="node node--proc"><rect x="246" y="1" width="186" height="40" rx="8" /><text x="339" y="22">RED: which service</text></g>
    <g class="node node--ok"><rect x="552" y="1" width="195" height="40" rx="8" /><text x="649.5" y="22">USE: which resource</text></g>
    <path class="edge" d="M106 21H246" marker-end="url(#o0306-arrow)" />
    <text class="edge-label" x="176" y="13">dashboard link</text>
    <path class="edge" d="M432 21H552" marker-end="url(#o0306-arrow)" />
    <text class="edge-label" x="492" y="13">drill down</text>
  </svg>
  <figcaption>Alert on what users feel (RED), then diagnose with resources (USE)</figcaption>
</figure>

1. **Alert on RED.** Rate, error ratio and duration are symptoms, so they are what you page on.
2. **Dashboard per service, rows in call order.** One row per service, request and error rate on the left, duration on the right, ordered like the data flow. The first red row is the culprit or points at it.
3. **USE for the resources of that service.** Pods, nodes, connection pools, queues.

## RED as recording rules

Compute the three once, name them clearly, and reuse them in dashboards and alerts. The naming style is `level:metric:operations` (see [recording rules]({{ site.baseurl }}{% link _obs/08-08-recording-rules.md %})).

```yaml
groups:
  - name: red
    rules:
      - record: job:http_server_requests:rate5m
        expr: sum by (job) (rate(http_server_request_duration_seconds_count[5m]))
      - record: job:http_server_errors:ratio_rate5m
        expr: |
          sum by (job) (rate(http_server_request_duration_seconds_count{http_response_status_code=~"5.."}[5m]))
          /
          sum by (job) (rate(http_server_request_duration_seconds_count[5m]))
      - record: job:http_server_request_duration_seconds:p99_5m
        expr: |
          histogram_quantile(0.99,
            sum by (job, le) (rate(http_server_request_duration_seconds_bucket[5m])))
```

## USE with node_exporter

For each machine resource pick a utilization, a saturation and an error series:

| Resource | Utilization | Saturation | Errors |
|---|---|---|---|
| CPU | `1 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m]))` | `rate(node_pressure_cpu_waiting_seconds_total[5m])` | none usually |
| Memory | `1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes` | `rate(node_pressure_memory_waiting_seconds_total[5m])` | OOM kills |
| Disk | `rate(node_disk_io_time_seconds_total[5m])` | `rate(node_pressure_io_waiting_seconds_total[5m])` | device errors |
| Network | bytes against link speed | drops and retransmits | `rate(node_network_receive_errs_total[5m])` |

The `node_pressure_*` series come from the kernel's pressure stall information (PSI), which is a direct saturation signal; see [Linux and BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}) for the tools behind it.

## Where each one belongs

- **Pager:** RED (or the SLO built from it).
- **Service dashboard, top:** RED. **Below it:** USE for its dependencies.
- **Capacity planning and tickets:** USE.

Grafana's own dashboard guidance says the same: USE reports the health of machines, RED reports the happiness of users, so alert from RED. More on layout in [dashboard design]({{ site.baseurl }}{% link _obs/10-05-dashboard-design.md %}).

> **Key idea:** put RED on every service and page from it, put USE on the resources underneath, and use the first to find the service and the second to find the cause.
