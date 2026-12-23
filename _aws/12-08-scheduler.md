---
title: "Scheduler"
order: 8
level: serverless
summary: "EventBridge Scheduler as the replacement for cron on a server: rate, cron and one-time schedules, time zones, the execution role, universal targets, and the two separate layers of failure handling."
topics: ["EventBridge Scheduler", "cron expression", "execution role", "universal target"]
takeaways:
  - "A Scheduler cron has six fields, ends with a year, and needs `?` in one of the two day fields; a crontab line does not paste in."
  - "Expressions run in UTC unless you set `--schedule-expression-timezone`; daylight saving is handled for named zones."
  - "The schedule assumes its own execution role (trust `scheduler.amazonaws.com`), which needs permission to call the target."
  - "Schedule retries and its DLQ cover failing to invoke; an error inside the function is Lambda's async problem."
  - "A universal target calls any AWS API on a timetable, so a nightly `stopInstances` needs no function."
---

## Why not a crontab

A cron job on a server stops when the server does, is visible only to someone who logs in, and leaves no trace of a run that did not happen. **EventBridge Scheduler** is the managed replacement: a schedule is a resource with a name, a tag set, an IAM role, retries and a dead-letter queue, and it needs no host. It supports three kinds of schedule, can call a Lambda function or any of thousands of API actions, and scales to millions of schedules. (The older **scheduled rules** on the event bus are still there but are legacy; use Scheduler for anything new.)

| Type | Expression | Runs |
|---|---|---|
| rate | `rate(15 minutes)`, `rate(1 days)` | every N minutes, hours or days, counted from the start time |
| cron | `cron(0 2 * * ? *)` | at a clock time, in UTC or a time zone you name |
| one-time | `at(2026-12-31T23:00:00)` | once, at a date and time |

Invocations happen with 60-second precision: a schedule for 02:00 fires sometime between 02:00:00 and 02:00:59.

## The cron expression

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>cron(</code><small></small></span>
    <span class="part part--1"><code>0</code><small>minute</small></span>
    <span class="part part--2"><code>2</code><small>hour</small></span>
    <span class="part part--3"><code>*</code><small>day of month</small></span>
    <span class="part part--4"><code>*</code><small>month</small></span>
    <span class="part part--1"><code>?</code><small>day of week</small></span>
    <span class="part part--2"><code>*</code><small>year</small></span>
    <span class="part part--plain"><code>)</code><small></small></span>
  </div>
  <figcaption>Six fields: this runs at 02:00 every day. Exactly one of the two day fields must be <code>?</code></figcaption>
</figure>

A Unix crontab line has five fields, so it does not convert one to one. The differences are the usual source of silent mistakes:

| crontab | Scheduler | What changed |
|---|---|---|
| `0 2 * * *` | `cron(0 2 * * ? *)` | add the year field; `?` in day of week because day of month is set |
| `*/15 * * * *` | `cron(0/15 * * * ? *)` | `0/15` keeps the quarter-hour marks; `rate(15 minutes)` counts from the start time instead |
| `30 8 * * 1-5` | `cron(30 8 ? * MON-FRI *)` | days of week are `1-7` for `SUN-SAT` here, but `0-6` in crontab; use the names |
| `0 0 1 * 1` | not possible as one schedule | crontab runs when **either** day field matches; Scheduler rejects a restriction on both. Make two schedules |
| `@daily`, `@reboot` | `cron(0 0 * * ? *)`, none | no `@` macros; there is no host to reboot |

Extra wildcards that crontab lacks: `L` (last day), `W` (nearest weekday) and `#` (the Nth weekday, such as `6#3` for the third Friday).

**Time zones.** A cron or one-time schedule runs in **UTC** unless you pass an IANA zone. A crontab you migrate ran in the server's local time, so name the zone or every job shifts by the offset. For a named zone, Scheduler follows daylight saving: when the clock jumps forward over your time, that run is **skipped**; when it falls back, the run happens once. A job that must run every day should not sit at 02:30 in a zone that skips it, or should be set in UTC.

## Create a schedule

You need a function, an execution role and a schedule. The **execution role** is what Scheduler assumes to make the call, so it is separate from the function's own role. Its trust policy names the scheduler service, and the condition keeps another customer from using your role through the service (the confused deputy problem from the Roles & federation section):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "scheduler.amazonaws.com" },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": {
          "aws:SourceAccount": "123456789012",
          "aws:SourceArn": "arn:aws:scheduler:eu-central-1:123456789012:schedule-group/shop-jobs"
        }
      }
    }
  ]
}
```

The permission policy allows the one call the schedule makes. For a Lambda target:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "lambda:InvokeFunction",
      "Resource": [
        "arn:aws:lambda:eu-central-1:123456789012:function:shop-cleanup:live",
        "arn:aws:lambda:eu-central-1:123456789012:function:shop-cleanup:live:*"
      ]
    }
  ]
}
```

The condition's `aws:SourceArn` must be the **schedule group**, not a single schedule. Then create the group and the schedule:

```
aws scheduler create-schedule-group --name shop-jobs
aws scheduler create-schedule --name nightly-cleanup --group-name shop-jobs --schedule-expression 'cron(0 2 * * ? *)' --schedule-expression-timezone Europe/Berlin --flexible-time-window '{"Mode": "OFF"}' --target '{"Arn": "arn:aws:lambda:eu-central-1:123456789012:function:shop-cleanup:live", "RoleArn": "arn:aws:iam::123456789012:role/shop-scheduler", "Input": "{\"job\": \"nightly-cleanup\", \"scheduledTime\": \"<aws.scheduler.scheduled-time>\", \"attempt\": \"<aws.scheduler.attempt-number>\"}", "RetryPolicy": {"MaximumRetryAttempts": 3, "MaximumEventAgeInSeconds": 3600}, "DeadLetterConfig": {"Arn": "arn:aws:sqs:eu-central-1:123456789012:scheduler-dlq"}}'
aws scheduler get-schedule --group-name shop-jobs --name nightly-cleanup --query '[State, ScheduleExpression]'
```

Points on the command:

- The target `Arn` is the function (use an alias). A function target is templated, so no more parameters are needed. `Input` is the event your function receives; the `<aws.scheduler...>` words are replaced at invocation time with the scheduled time, the attempt number, the execution ID or the schedule ARN. **Pass the scheduled time**: the function can use it as an idempotency key, and it shows which run a log line belongs to.
- `--flexible-time-window` is mandatory. `OFF` means on time. `{"Mode": "FLEXIBLE", "MaximumWindowInMinutes": 15}` spreads the start over the next 15 minutes, which is kinder to downstream systems when many jobs share a minute. It is not a catch-up mechanism.
- `update-schedule` **replaces** the whole schedule, so send the full target (including `Input`) again, or the input quietly disappears.
- Schedules are `ENABLED` by default; `--state DISABLED` creates one that does nothing yet. For a migration, create the schedules disabled, then switch them on one by one while turning the crontab entries off.

A **one-time** schedule uses `at(...)` and can delete itself:

```
aws scheduler create-schedule --name launch-banner-off --group-name shop-jobs --schedule-expression 'at(2026-12-31T23:00:00)' --schedule-expression-timezone Europe/Berlin --flexible-time-window '{"Mode": "OFF"}' --action-after-completion DELETE --target '{"Arn": "arn:aws:lambda:eu-central-1:123456789012:function:shop-banner:live", "RoleArn": "arn:aws:iam::123456789012:role/shop-scheduler", "Input": "{\"banner\": \"off\"}"}'
```

Finished one-time schedules still count toward the quota of 10,000,000 schedules per Region unless they are deleted, so set `ActionAfterCompletion`.

## Targets without code

A **templated target** is a ready-made call to Lambda, SQS, SNS, EventBridge or Step Functions, among others. A **universal target** calls any API action of most services, with the ARN form `arn:aws:scheduler:::aws-sdk:<service>:<action>` and the action's request as `Input`. Read-only actions (names starting with `get`, `describe`, `list` and so on) are not allowed. A nightly stop of a development instance needs no function at all:

```
aws scheduler create-schedule --name stop-dev-box --group-name shop-jobs --schedule-expression 'cron(0 20 ? * MON-FRI *)' --schedule-expression-timezone Europe/Berlin --flexible-time-window '{"Mode": "OFF"}' --target '{"Arn": "arn:aws:scheduler:::aws-sdk:ec2:stopInstances", "RoleArn": "arn:aws:iam::123456789012:role/shop-scheduler-ec2", "Input": "{\"InstanceIds\": [\"i-0abc123def456789a\"]}"}'
```

The role of this schedule allows `ec2:StopInstances` on that instance and nothing else. Use a function when the job needs logic: find the snapshots older than the retention period, check a tag, call two services.

A cleanup function is an ordinary handler. The one thing that is new is that it should be safe to run twice, because a retry or a manual rerun will happen:

```python
import datetime as dt
import os

import boto3
from botocore.exceptions import ClientError

ec2 = boto3.client("ec2")
MAX_AGE_DAYS = int(os.environ.get("MAX_AGE_DAYS", "30"))
DRY_RUN = os.environ.get("DRY_RUN", "true") == "true"


def lambda_handler(event, context):
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=MAX_AGE_DAYS)
    pages = ec2.get_paginator("describe_snapshots").paginate(
        OwnerIds=["self"],
        Filters=[{"Name": "tag:Purpose", "Values": ["temp"]}],
    )
    matched = 0
    for page in pages:
        for snap in page["Snapshots"]:
            if snap["StartTime"] >= cutoff:
                continue
            matched += 1
            try:
                ec2.delete_snapshot(SnapshotId=snap["SnapshotId"], DryRun=DRY_RUN)
            except ClientError as err:
                if err.response["Error"]["Code"] != "DryRunOperation":
                    raise
    return {"window": event.get("scheduledTime"), "matched": matched, "dryRun": DRY_RUN}
```

It deletes only snapshots tagged for it, starts in dry-run mode, and an already deleted snapshot is simply not found on the next run. The general approach to cleanup jobs is in [Cleanup jobs]({{ site.baseurl }}{% link _aws/02-08-cleanup-jobs.md %}).

## When a run fails

There are **two independent layers**, and people mix them up.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="A schedule invokes Lambda, which runs the function asynchronously. If the schedule cannot invoke Lambda, for example because of a missing permission or a throttle, its retry policy applies and then its dead-letter queue receives the event. If the function itself raises an error, Lambda retries twice and then sends the event to the function's on-failure destination.">
    <defs><marker id="a1208-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="190" height="56" rx="8" /><text x="95" y="28">schedule</text></g>
    <g class="node node--call"><rect x="270" y="0" width="140" height="56" rx="8" /><text x="340" y="28">Lambda</text></g>
    <g class="node node--ok"><rect x="490" y="0" width="150" height="56" rx="8" /><text x="565" y="28">function</text></g>
    <g class="node node--muted"><rect x="0" y="146" width="190" height="56" rx="8" /><text x="95" y="174">schedule DLQ</text></g>
    <g class="node node--muted"><rect x="454" y="146" width="290" height="56" rx="8" /><text x="599" y="174">function on-failure target</text></g>
    <path class="edge" d="M190 28H270" marker-end="url(#a1208-arrow)" />
    <path class="edge" d="M410 28H490" marker-end="url(#a1208-arrow)" />
    <path class="edge" d="M95 56V146" marker-end="url(#a1208-arrow)" />
    <path class="edge" d="M565 56V146" marker-end="url(#a1208-arrow)" />
    <text class="edge-label" x="230" y="20">role</text>
    <text class="edge-label" x="450" y="20">async</text>
    <text class="edge-label" x="107" y="106" style="text-anchor:start">cannot invoke</text>
    <text class="edge-label" x="577" y="106" style="text-anchor:start">code error</text>
  </svg>
  <figcaption>Scheduler only owns the hand-off to Lambda; what the code does afterwards is Lambda's business</figcaption>
</figure>

| Layer | Catches | Configure | Defaults |
|---|---|---|---|
| **schedule** retry policy and DLQ | failing to deliver: missing `lambda:InvokeFunction`, a deleted function, a throttle | `RetryPolicy` (0 to 185 attempts, event age 60 seconds to 24 hours) and a standard SQS `DeadLetterConfig` on the target | retried with backoff, then dropped unless a DLQ is set |
| **function** async settings | an exception, a timeout or a crash in your code | `put-function-event-invoke-config` with retries and an on-failure destination (the Invocation lesson) | 2 retries, then dropped |

Because Scheduler calls Lambda asynchronously, a function that throws is a **success** from the schedule's point of view: the schedule's error metric and DLQ stay empty. A job that fails in code is found only through the function's own metrics, logs and destination, so set that destination and alarm on it.

**What ran?** Scheduler keeps no per-run history. Use the sources you control:

- the function's logs and `Errors` metric, with the scheduled time in every log line;
- the `AWS/Scheduler` metrics (`InvocationAttemptCount`, `TargetErrorCount`, `InvocationThrottleCount`, `InvocationDroppedCount`), which are grouped by schedule group and delivered on a best-effort basis, so treat them as a heartbeat, not an audit;
- the schedule DLQ, which holds the details of every delivery that gave up.

A schedule that was disabled, or did not exist during a deployment, leaves a hole that nothing reports and nothing replays. A job that must not miss a window needs a heartbeat check (an alarm on "no successful run in 25 hours") or a catch-up step that looks at a run record. A flexible window spreads the start; it does not recover a missed one.

> **Key idea:** a schedule is a managed cron entry with its own IAM role; convert crontab lines by the rules, name the time zone, pass the scheduled time to the function, and monitor both failure layers.
