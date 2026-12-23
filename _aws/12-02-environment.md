---
title: "Environment"
order: 2
level: serverless
summary: "The execution environment lifecycle (init, invoke, freeze), cold starts and how to shrink them, what survives between invocations, and where function logs go."
topics: ["cold start", "init phase", "SnapStart", "logs"]
takeaways:
  - "An execution environment handles one request at a time; a new request while all are busy starts a new one."
  - "Code outside the handler runs once per environment (init), so create SDK clients and connections there."
  - "The init phase is billed, is limited to 10 seconds, and is the part of a cold start you can shorten."
  - "`/tmp` and globals survive between invocations of one environment, but never rely on them or keep user data in them."
  - "Logs go to `/aws/lambda/<function>` by default; the `REPORT` line shows duration, billed duration and `Max Memory Used`."
---

## One environment, many invocations

Lambda does not start your code for every event. It builds an **execution environment** (a small isolated sandbox with your code, the runtime and your settings), runs the handler in it, and then **freezes** it, ready for the next event. An environment serves **one request at a time**. Ten requests at the same moment need ten environments; that number is the function's *concurrency* (the Concurrency lesson).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 176" role="img" aria-label="Timeline of an execution environment. The first request is a cold start: Lambda runs the init phase, which has a limit of 10 seconds, then the invoke phase, then freezes the environment. A later request thaws the same environment, skips init, runs the invoke phase and freezes it again.">
    <defs><marker id="a1202-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="130" height="56" rx="8" /><text x="65" y="28">request 1</text></g>
    <g class="node node--call"><rect x="180" y="0" width="190" height="56" rx="8" /><text x="275" y="28">init, 10 s max</text></g>
    <g class="node node--proc"><rect x="420" y="0" width="140" height="56" rx="8" /><text x="490" y="28">invoke</text></g>
    <g class="node node--muted"><rect x="610" y="0" width="130" height="56" rx="8" /><text x="675" y="28">frozen</text></g>
    <g class="node node--muted"><rect x="0" y="116" width="130" height="56" rx="8" /><text x="65" y="144">request 2</text></g>
    <g class="node node--ok"><rect x="180" y="116" width="190" height="56" rx="8" /><text x="275" y="144">thaw, no init</text></g>
    <g class="node node--proc"><rect x="420" y="116" width="140" height="56" rx="8" /><text x="490" y="144">invoke</text></g>
    <g class="node node--muted"><rect x="610" y="116" width="130" height="56" rx="8" /><text x="675" y="144">frozen</text></g>
    <path class="edge" d="M130 28H180" marker-end="url(#a1202-arrow)" />
    <path class="edge" d="M370 28H420" marker-end="url(#a1202-arrow)" />
    <path class="edge" d="M560 28H610" marker-end="url(#a1202-arrow)" />
    <path class="edge" d="M675 56V86H65V116" marker-end="url(#a1202-arrow)" />
    <path class="edge" d="M130 144H180" marker-end="url(#a1202-arrow)" />
    <path class="edge" d="M370 144H420" marker-end="url(#a1202-arrow)" />
    <path class="edge" d="M560 144H610" marker-end="url(#a1202-arrow)" />
    <text class="edge-label" x="370" y="78">next event, same environment</text>
  </svg>
  <figcaption>The first request pays for init (a cold start); later requests on the same environment start at invoke</figcaption>
</figure>

| Phase | What happens | Limit and cost |
|---|---|---|
| **Init** | Lambda starts extensions and the runtime, then runs your code outside the handler (imports, clients, config) | 10 seconds; billed. Provisioned concurrency, SnapStart and Managed Instances may initialize longer |
| **Invoke** | the handler runs with one event | the function timeout |
| **Freeze** | the environment waits, with memory, `/tmp` and global variables intact | no cost while frozen |
| **Shutdown** | Lambda ends the environment, sometimes after a long idle time, and in any case every few hours for maintenance | do not assume an environment lives long |

If the init phase fails or times out, Lambda retries it on the first invocation, this time under the function timeout. If an invocation crashes or times out, Lambda resets the environment, and the next invocation starts it again (you see the extra time in the duration).

## A cold start in numbers

A **cold start** is the first two steps in the table: getting the code and building the environment, plus your init code. Lambda's own figure is that cold starts hit under 1% of invocations in typical production traffic, and last from under 100 ms to over 1 second. They are more common in dev and test, where traffic is thin. Init time is billed like handler time.

What shortens it:

| Lever | Effect | Watch out for |
|---|---|---|
| less to load | smaller package, fewer imports, lazy-load rarely used libraries inside the branch that needs them | the first request that needs it pays instead |
| more memory | more CPU for init as well as for the handler | costs more per millisecond; measure |
| SnapStart | Lambda runs init when you publish a version, snapshots the initialized environment, and resumes from the snapshot | Java (11+), Python (3.12+) and .NET (8+); only published versions and aliases, not `$LATEST`; not with provisioned concurrency or EFS; code must survive being cloned (unique IDs, random seeds, open connections) |
| provisioned concurrency | environments are initialized ahead of time and kept ready | an extra charge for as long as it is configured; see the Concurrency lesson |

```
aws lambda update-function-configuration --function-name shop-api --snap-start ApplyOn=PublishedVersions
aws lambda publish-version --function-name shop-api
```

Do not optimize first. For a queue worker or a nightly job, a cold start of a second is noise. For an API in front of people, check the p99 latency before you spend money on it.

## What to put where

Code outside the handler runs once per environment and is reused. Code inside runs every time.

```python
import os

import boto3

s3 = boto3.client("s3")
CACHE = "/tmp/price-list.json"


def lambda_handler(event, context):
    if not os.path.exists(CACHE):
        s3.download_file(os.environ["CONFIG_BUCKET"], "price-list.json", CACHE)
    with open(CACHE) as f:
        return {"bytes": len(f.read())}
```

The client is built once and its connections are reused. `/tmp` holds the file between invocations of this environment, so only the first request pays for the download. The rules that keep this safe:

- **Treat it as a cache, never as storage.** Another environment has its own empty `/tmp`, and Lambda can discard yours at any time. `/tmp` is not cleared when an environment is reset.
- **No user data in globals or `/tmp`.** The next request on that environment may belong to someone else. Keep per-request data in local variables.
- **Finish background work before you return.** A thread or callback still running when the handler returns is frozen with the environment and resumes on the next request.
- **Reuse connections, but expect them to go stale.** Idle connections are dropped while the environment is frozen; enable keep-alive in your client and reconnect on error. For databases, this is why a function that opens a connection per environment can exhaust the database: see RDS Proxy in the RDS & Aurora section, and reserved concurrency in this section as the cap.
- **Make the handler idempotent.** The same event can be delivered more than once (the Invocation lesson).

## Logs

Anything the function writes to standard output or error goes to CloudWatch Logs, as long as the execution role allows it (`AWSLambdaBasicExecutionRole` does). The defaults:

| Item | Default | Change it with |
|---|---|---|
| log group | `/aws/lambda/<function name>`, created at the first invocation | `--logging-config LogGroup=...` (the name may not start with `aws/`) |
| log stream | one per environment, named with the date and the function version | not changeable |
| format | plain text | `LogFormat=JSON` for structured logs |
| level filter | everything | `ApplicationLogLevel` (`TRACE` to `FATAL`) and `SystemLogLevel` (`DEBUG`, `INFO`, `WARN`), JSON format only |
| retention | never expires | set it on the log group |

```
aws lambda update-function-configuration --function-name shop-thumbnailer --logging-config LogFormat=JSON,ApplicationLogLevel=INFO,SystemLogLevel=WARN
aws logs put-retention-policy --log-group-name /aws/lambda/shop-thumbnailer --retention-in-days 30
aws logs tail /aws/lambda/shop-thumbnailer --follow
```

Every invocation ends with a `REPORT` line. It is the first thing to read when a function is slow, expensive or killed:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>Duration: 133.61 ms</code><small>handler time</small></span>
    <span class="part part--2"><code>Billed Duration: 214 ms</code><small>duration plus init, rounded</small></span>
    <span class="part part--3"><code>Memory Size: 128 MB</code><small>the setting</small></span>
    <span class="part part--4"><code>Max Memory Used: 31 MB</code><small>peak actually used</small></span>
    <span class="part part--plain"><code>Init Duration: 80.00 ms</code><small>cold start only</small></span>
  </div>
  <figcaption>The <code>REPORT</code> line of one cold-start invocation (newer logs add <code>Status</code> and <code>Error Type</code> at the end)</figcaption>
</figure>

`Max Memory Used` close to `Memory Size` means you are near an out-of-memory kill; far below it means you may be paying for memory you do not use (but remember CPU comes with memory). `Status: timeout` means the function hit its timeout. Metrics, alarms and Logs Insights queries over these logs are in the CloudWatch section.

> **Key idea:** an execution environment is reused, so do expensive setup once outside the handler, treat `/tmp` as a cache, and read the `REPORT` line before changing memory or paying to avoid cold starts.
