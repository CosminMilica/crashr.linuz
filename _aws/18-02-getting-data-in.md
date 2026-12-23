---
title: "Getting data in"
order: 2
level: cloudwatch
summary: "How memory, disk, log files and your own numbers reach CloudWatch: the CloudWatch agent and its three configuration models, PutMetricData, embedded metric format and OTLP, with the cost of each."
topics: ["CloudWatch agent", "put-metric-data", "OTLP", "custom metrics"]
takeaways:
  - "EC2 metrics come from the hypervisor, so memory and disk space used need the CloudWatch agent on the instance."
  - "The agent needs `CloudWatchAgentServerPolicy` on the instance role; keep its config in a parameter named `AmazonCloudWatch-...`."
  - "Classic agent config gives `CWAgent` metrics billed per metric; the `opentelemetry` section is queried with PromQL and billed per GB."
  - "Every dimension combination of a custom metric is billed, so never use request ids, IPs or user ids as dimensions."
  - "Use `--storage-resolution 1` only where sub-minute data pays off: it means more calls and dearer alarms."
---

## Three ways in

AWS services publish their own metrics without any work from you. Everything else reaches CloudWatch in one of three ways.

| Source | What it is for | Lands in |
|---|---|---|
| **AWS services** | the vended metrics (`AWS/EC2`, `AWS/RDS`, `AWS/ApplicationELB` and so on), vended logs | metrics and log groups, nothing to install |
| **CloudWatch agent** | what only the operating system knows (memory, disk space, processes) and log files on disk | metrics (`CWAgent` or OTLP) and log groups |
| **Your code** | business and application numbers: orders placed, queue age, cache hit ratio | metrics, through `PutMetricData`, embedded metric format or OTLP |

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 254" role="img" aria-label="How the CloudWatch agent gets its settings and credentials and where it sends data. A Parameter Store parameter named AmazonCloudWatch-shop-api gives the agent its configuration through fetch-config. The instance role gives it credentials. The agent on the EC2 instance sends memory and disk metrics to CloudWatch metrics and log files to CloudWatch Logs.">
    <defs><marker id="a1802-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="250" height="40" rx="8" /><text x="125" y="20">Parameter Store config</text></g>
    <path class="edge" d="M125 40V94" marker-end="url(#a1802-arrow)" />
    <text class="edge-label" x="200" y="72">fetch-config</text>
    <g class="node node--proc"><rect x="0" y="96" width="250" height="40" rx="8" /><text x="125" y="116">agent on the instance</text></g>
    <path class="edge" d="M125 210V138" marker-end="url(#a1802-arrow)" />
    <text class="edge-label" x="205" y="178">credentials</text>
    <g class="node node--muted"><rect x="0" y="212" width="250" height="40" rx="8" /><text x="125" y="232">instance role</text></g>
    <path class="edge" d="M250 108H300V40H380" marker-end="url(#a1802-arrow)" />
    <path class="edge" d="M250 124H300V172H380" marker-end="url(#a1802-arrow)" />
    <text class="edge-label" x="340" y="30">memory, disk</text>
    <text class="edge-label" x="340" y="164">log files</text>
    <g class="node node--ok"><rect x="382" y="20" width="320" height="40" rx="8" /><text x="542" y="40">CloudWatch metrics</text></g>
    <g class="node node--ok"><rect x="382" y="152" width="320" height="40" rx="8" /><text x="542" y="172">CloudWatch Logs</text></g>
  </svg>
  <figcaption>The agent reads its config, signs its calls with the instance role and writes to two services</figcaption>
</figure>

## What the instance does not tell you

`AWS/EC2` metrics are measured by the hypervisor: CPU, network, disk operations and status checks. Memory use and free space on a file system happen inside the operating system, which AWS cannot see. A host that is out of memory or out of disk can look fine on every built-in graph. The agent closes that gap, and it also ships the log files that applications write to disk (containers on ECS and Lambda have their own log paths, covered in their sections and in the Log groups module).

## The CloudWatch agent

The agent is a package for Linux, Windows and macOS. It is open source and built on the OpenTelemetry Collector. It supports three configuration models, which differ in format, where metrics go and how you query them.

| | Classic | Curated OpenTelemetry | Native OpenTelemetry (YAML) |
|---|---|---|---|
| You write | the `metrics`, `logs` and `traces` sections of the agent JSON | the `opentelemetry` section of the agent JSON | a standard collector YAML appended to the config |
| Metrics land in | a namespace, `CWAgent` by default | the CloudWatch OTLP metrics endpoint | the same endpoint |
| Query with | metric math, Metrics Insights | PromQL | PromQL |
| Billed | per custom metric | per GB ingested | per GB ingested |
| Wizard | yes | no, write the JSON | no |

Use classic while you have dashboards and alarms on `CWAgent` metrics; use curated OpenTelemetry for new workloads; use native YAML only if you need a collector receiver the curated section lacks, such as `statsd`. You can mix models in one file during a migration. Do not open the OTLP receiver in both the `opentelemetry` and the `metrics` section on the same port, or every data point is sent and charged twice.

### Prerequisites

1. **Permissions.** Attach the AWS managed policy `CloudWatchAgentServerPolicy` to the instance role (instance profiles are in the [workload roles module]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %})). It allows publishing metrics, writing log groups and streams, and reading Parameter Store parameters whose names begin with `AmazonCloudWatch-`. Setting `retention_in_days` from the agent also needs `logs:PutRetentionPolicy`.
2. **Network.** HTTPS (443) to `monitoring.<region>.amazonaws.com`, `logs.<region>.amazonaws.com` and `ec2.<region>.amazonaws.com` (tag lookups; if it is unreachable, `fetch-config` hangs before the agent starts). With Systems Manager add `ssm`, `ssmmessages` and `ec2messages`. Private subnets without a NAT gateway need interface endpoints for these, and a gateway endpoint for S3 to download the package; see [interface endpoints]({{ site.baseurl }}{% link _aws/07-04-interface-endpoints.md %}).

### Install, configure, start

The package is `amazon-cloudwatch-agent` on Amazon Linux. On a fleet, install it with Run Command and the `AWS-ConfigureAWSPackage` document (see [Run Command]({{ site.baseurl }}{% link _aws/10-07-run-command.md %}) for targets and pacing):

```
aws ssm send-command --document-name AWS-ConfigureAWSPackage --targets Key=tag:app,Values=shop-api --parameters action=Install,name=AmazonCloudWatchAgent --comment "install CloudWatch agent"
```

Keep the configuration in Parameter Store so every instance reads the same file (see [Parameter Store]({{ site.baseurl }}{% link _aws/10-08-parameter-store.md %})). The name must start with `AmazonCloudWatch-`:

```
aws ssm put-parameter --name AmazonCloudWatch-shop-api --type String --value file://cwagent.json --overwrite
```

On the instance, `fetch-config` loads a file or a parameter, and `-s` starts the agent. The `AmazonCloudWatch-ManageAgent` document runs the same step from Run Command. Re-run `fetch-config` after every change.

```
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s -c ssm:AmazonCloudWatch-shop-api
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a status
```

Typical failures: `AccessDenied` on `PutMetricData` or `PutLogEvents` means the policy is not on the role; `AccessDenied` on `GetParameter` means the parameter name lacks the `AmazonCloudWatch-` prefix.

### A classic configuration

Memory and disk for the shop API hosts, plus its log file, with the instance id and Auto Scaling group as dimensions:

```json
{
  "agent": {"metrics_collection_interval": 60},
  "metrics": {
    "namespace": "CWAgent",
    "append_dimensions": {
      "InstanceId": "${aws:InstanceId}",
      "AutoScalingGroupName": "${aws:AutoScalingGroupName}"
    },
    "metrics_collected": {
      "mem": {"measurement": ["mem_used_percent"]},
      "disk": {
        "measurement": ["used_percent"],
        "resources": ["/", "/var/lib/shop"],
        "drop_device": true
      }
    }
  },
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/shop/api.log",
            "log_group_name": "/shop/api",
            "log_stream_name": "{instance_id}",
            "retention_in_days": 30
          }
        ]
      }
    }
  }
}
```

The metrics appear as `mem_used_percent` and `disk_used_percent` in `CWAgent`. Disk metrics carry a dimension for each partition, so the number of custom metrics grows with the number of file systems. `drop_device` removes the device name, which changes on Nitro instances after a reboot. A collection interval below 60 seconds makes the metric high resolution. Without `retention_in_days` a new log group never expires; with it, setting retention on a group that exists deletes data older than that many days, so check the current value first.

### A curated OpenTelemetry configuration

The same host, collected with the `opentelemetry` section (agent version 1.300070.0 or later):

```json
{
  "opentelemetry": {
    "resource_attributes": {"deployment.environment.name": "production"},
    "collect": {
      "host_metrics": {},
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/shop/*.log",
            "log_group_name": "/shop/api",
            "log_stream_name": "{instance_id}"
          }
        ]
      },
      "otlp": {}
    }
  }
}
```

`host_metrics` collects CPU, memory, disk, file system, network and process metrics with OpenTelemetry names such as `system.memory.utilization`, every 30 seconds unless you change it. `otlp` opens a local receiver on `127.0.0.1:4317` (gRPC) and `4318` (HTTP) for your application's own telemetry. Each `resource_attributes` entry becomes a label you can filter on in PromQL. Verify by running a PromQL query for the metric on the instance (Grafana module) and check the log group for new streams. On servers outside EC2 set `host.name` yourself, otherwise metrics from different servers cannot be told apart.

## Metrics from your own code

| Path | Use it when | Notes |
|---|---|---|
| **OTLP** (SDK or collector to `https://monitoring.<region>.amazonaws.com/v1/metrics`, signed with SigV4, service `monitoring`) | new services, containers, anything already instrumented with OpenTelemetry | up to 150 labels per point; billed per GB; queried with PromQL |
| **`PutMetricData`** | a script or batch job that has one number to report | classic; one namespace per call; billed per metric |
| **Embedded metric format** | Lambda and other short-lived compute | write a structured JSON log line; CloudWatch extracts the metrics and you keep the full event for Logs Insights; needs only `logs:PutLogEvents` |

```
aws cloudwatch put-metric-data --namespace Shop --metric-data 'MetricName=OrdersPlaced,Value=1,Unit=Count,Dimensions=[{Name=Service,Value=api},{Name=Env,Value=prod}]'
aws cloudwatch put-metric-data --namespace Shop --metric-data 'MetricName=CheckoutSeconds,Unit=Seconds,StatisticValues={SampleCount=120,Sum=412.5,Minimum=0.4,Maximum=9.8},Dimensions=[{Name=Service,Value=api}]'
aws cloudwatch put-metric-data --namespace Shop --metric-data 'MetricName=QueueAgeSeconds,Value=12,Unit=Seconds,StorageResolution=1'
```

The second call sends a **statistic set**: a minute of requests pre-aggregated into four numbers, so a busy service makes one call per minute instead of one per request. The cost is that percentiles are no longer available for that metric. The third call is a high-resolution point.

### What it costs

- **Custom metrics** are billed per metric per month, prorated by the hour, and only while data arrives. Each dimension combination is its own metric. `Service=api,InstanceId=i-0abc` over 40 instances is 40 metrics.
- **Detailed monitoring** and **metric filters** (Log groups module) are billed as custom metrics.
- **API calls** are billed: `PutMetricData` for custom metrics, `GetMetricData` when you read (a Grafana dashboard with many panels adds up).
- **High-resolution** metrics mean more `PutMetricData` calls, and alarms with 10 or 30 second periods cost more.
- **OpenTelemetry metrics** are billed per GB ingested and keep 15 months included, so a high-cardinality label costs data volume, not an extra metric. Programmatic PromQL queries are billed per million samples scanned; queries in the console are free.

The rule that saves money on every path: dimensions and labels describe a bounded set (service, environment, route, status class). Never put a request id, user id, IP address or order id there. If you need to find one request, that is a log line, and Logs Insights finds it.

> **Key idea:** Put the CloudWatch agent on every host to get memory, disk and log files, store its config in an `AmazonCloudWatch-` parameter, choose classic or OpenTelemetry deliberately, and keep metric dimensions bounded because every combination is billed.
