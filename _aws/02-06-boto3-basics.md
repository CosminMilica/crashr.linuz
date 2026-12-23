---
title: "boto3 basics"
order: 6
level: cli-and-sdks
summary: "boto3 for scripts: sessions, clients and resources, the same credential chain as the CLI, paginators, waiters, Config, and a first script that lists instances by tag."
topics: ["boto3", "Session", "paginator", "waiter"]
takeaways:
  - "boto3 sits on botocore, the library that holds the service models, signing, the credential chain and retries."
  - "Use clients: they map one to one to API operations and get every new feature; the resource interface is frozen."
  - "Method names are the API operations in snake_case, arguments are the API parameters in PascalCase, keyword only."
  - "Create the session and client once, outside loops; share clients across threads but not sessions or resources."
  - "A paginator hides the next-token loop; its `search()` method takes the same JMESPath as `--query`."
---

## Why a script and not the CLI

The CLI is perfect for one-liners. A script in Python is better once you need a loop with a decision in it, error handling you control, or data you want to join from two calls (for example, instances and their volumes). It is also the language DevOps teams most often use for glue, Lambda functions and small tools.

**boto3** is the AWS SDK for Python. It needs Python 3.10 or later. Install it into a virtual environment, never into the system Python:

```
$ python3 -m venv .venv
$ source .venv/bin/activate
$ pip install boto3
```

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Your script</span><span class="stack-mode">your code</span></div>
    <ul><li>Session</li><li>client("ec2")</li><li>paginators</li><li>waiters</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">boto3 and botocore</span><span class="stack-mode">the SDK</span></div>
    <ul><li>service models (JSON files)</li><li>credential chain</li><li>request signing</li><li>retries</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">AWS API</span><span class="stack-mode">HTTPS</span></div>
    <ul><li>one regional endpoint per service</li></ul>
  </div>
  <figcaption>The AWS CLI v2 is built on the same botocore layer, so it behaves the same way</figcaption>
</figure>

botocore reads a **service model** for each API, and generates the client methods from it. That is why boto3 supports a new API operation as soon as the model is updated, and why the method names and parameters match the API reference exactly.

## Session, client, resource

A **session** holds the state: which credentials, which Region, which profile. A **client** talks to one service through it.

```python
import boto3

session = boto3.Session(profile_name="shop-dev", region_name="eu-central-1")
ec2 = session.client("ec2")

response = ec2.describe_regions()
for region in response["Regions"]:
    print(region["RegionName"])
```

| Thing | What it is | Created by |
|---|---|---|
| `boto3.Session` | credentials, Region and profile | `boto3.Session(...)` |
| client | low-level, one method per API operation, returns plain dicts | `session.client("sqs")` |
| resource | object-oriented wrapper (`s3.Bucket(...)`, `queue.send_message(...)`) | `session.resource("s3")` |

Calling `boto3.client("sqs")` directly uses a **default session** that boto3 creates for you; that is fine in a small script. Passing no `profile_name` means "use the default chain", so leave it out unless you want a specific profile.

**Use clients.** The AWS team has said the resource interface gets no new features. Clients cover every operation and every new service. Code that only uses clients also looks like the CLI and the API reference, which makes it easier to read next to both.

### The mapping to the API

- The API action `DescribeInstances` is the method `describe_instances`.
- Parameters keep the API names in PascalCase (`InstanceIds`, `Filters`) and are **keyword arguments only**.
- The return value is a dict that mirrors the API response, plus `ResponseMetadata` (request id, HTTP status, retry count).
- A key may be missing when the value is empty, so read optional fields with `.get("Tags", [])`.
- Timestamps arrive as Python `datetime` objects with a time zone.

### Credentials and Region

boto3 uses the credential chain from the previous lesson, in the same order as the CLI with a few additions. Passing keys as arguments to `client()` or `Session()` is possible, but it is only meant for credentials you got somewhere else, such as from `sts.assume_role`, or an OS keychain. Never type keys into code.

An assumed-role profile or an Identity Center profile works as it does in the CLI: boto3 makes the STS call, keeps the credentials in memory (it does not write them to disk), and refreshes them. If the profile uses `mfa_serial`, the script blocks waiting for a code, which breaks unattended runs.

The Region comes from `region_name`, the `AWS_DEFAULT_REGION` variable, or the profile. A client is **bound to one Region**; to look at three Regions you create three clients.

## Client settings with Config

Per-client settings go into a `botocore.config.Config` object, which beats environment variables and the config file:

```python
from botocore.config import Config

cfg = Config(
    region_name="eu-central-1",
    connect_timeout=5,
    read_timeout=30,
    retries={"mode": "standard", "total_max_attempts": 5},
)
sqs = session.client("sqs", config=cfg)
```

Retries and timeouts get their own lesson next. The lookup order for configuration is: `Config` object, then environment variable, then `~/.aws/config`; one setting can come from one place and another from a different one.

## Paginators

List operations return one page at a time. A **paginator** loops over the pages for you:

```python
paginator = ec2.get_paginator("describe_instances")
for page in paginator.paginate(Filters=[{"Name": "tag:Service", "Values": ["shop-api"]}]):
    for reservation in page["Reservations"]:
        for instance in reservation["Instances"]:
            print(instance["InstanceId"])
```

`paginate()` takes the operation's own parameters (filters are applied at AWS, as with `--filters`) plus `PaginationConfig={"MaxItems": 100, "PageSize": 50, "StartingToken": token}`, the same three ideas as the CLI options. The result also has `.search(expression)`, which applies a JMESPath expression to each page and yields the items one by one:

```python
ids = paginator.paginate().search("Reservations[].Instances[].InstanceId")
```

Not every operation can be paginated; `client.can_paginate("describe_regions")` tells you. Without a paginator, loop on the token yourself (`NextToken`, `Marker` or `ContinuationToken`, depending on the API). Forgetting this is the classic bug: a script that works on a small test account and silently misses items on the big one.

## Waiters

A waiter polls an operation until a state is reached, like `aws ec2 wait`:

```python
waiter = ec2.get_waiter("instance_running")
waiter.wait(
    InstanceIds=["i-0abc123def456789a"],
    WaiterConfig={"Delay": 15, "MaxAttempts": 40},
)
```

When it gives up, it raises `botocore.exceptions.WaiterError`. `ec2.waiter_names` lists the waiters of a client (an empty list means the service has none).

## Threads and processes

| Object | Threads | Processes |
|---|---|---|
| client | safe to share | do not share; create one per process |
| session | not safe: one per thread | one per process |
| resource | not safe: one per thread | one per process |

Create the session and the client **once**, outside any loop. Building a client loads the service model and is slow compared with a call. The shortcut `boto3.client()` uses a shared default session, so inside threads build your own session first.

## First script: instances by tag

The shop's API servers carry the tag `Service=shop-api`. This script lists them, one line each. It takes the tag as an argument, uses a paginator with server-side filters, and prints plain tab-separated text so you can pipe it to `sort` or `awk`:

```python
#!/usr/bin/env python3
"""List EC2 instances that carry a tag, one line per instance."""
import argparse
import sys

import boto3
from botocore.exceptions import BotoCoreError, ClientError


def name_of(tags):
    for tag in tags or []:
        if tag["Key"] == "Name":
            return tag["Value"]
    return "-"


def main():
    parser = argparse.ArgumentParser(description="List EC2 instances by tag")
    parser.add_argument("tag", help="KEY=VALUE, for example Service=shop-api")
    parser.add_argument("--profile", help="profile from ~/.aws/config")
    parser.add_argument("--region", help="Region; default comes from the profile")
    parser.add_argument("--state", default="running", help="instance state to match")
    args = parser.parse_args()

    key, _, value = args.tag.partition("=")
    session = boto3.Session(profile_name=args.profile, region_name=args.region)
    ec2 = session.client("ec2")
    pages = ec2.get_paginator("describe_instances").paginate(
        Filters=[
            {"Name": f"tag:{key}", "Values": [value]},
            {"Name": "instance-state-name", "Values": [args.state]},
        ]
    )

    count = 0
    try:
        for page in pages:
            for reservation in page["Reservations"]:
                for instance in reservation["Instances"]:
                    count += 1
                    print(
                        instance["InstanceId"],
                        instance["InstanceType"],
                        instance.get("PrivateIpAddress", "-"),
                        name_of(instance.get("Tags")),
                        sep="\t",
                    )
    except (BotoCoreError, ClientError) as err:
        print(f"error: {err}", file=sys.stderr)
        return 1

    print(f"{count} instance(s)", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

```
$ python3 by_tag.py Service=shop-api --profile shop-dev
i-0abc123def456789a	t3.small	10.0.1.10	shop-api-1
1 instance(s)
```

Notes on the design:

- Results go to standard output and the summary to standard error, so `by_tag.py ... | wc -l` still works.
- A reservation is a launch request, and one reservation can hold several instances: hence two loops.
- The `try` wraps the whole loop, because the paginator makes its API calls while you iterate, not when you call `paginate()`.
- The only permission needed is `ec2:DescribeInstances`, which cannot be limited to single resources, so the policy's `Resource` is `"*"`.
- The exit code is 0 or 1, so a Jenkins step or a cron wrapper can act on it.

> **Key idea:** boto3 is the CLI's engine with Python control flow: build one session and client, call operations with the API's own names, let paginators and waiters do the looping, and treat the response as a plain dict.
