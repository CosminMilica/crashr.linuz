---
title: "Errors & retries"
order: 7
level: cli-and-sdks
summary: "Handle failures in boto3: ClientError and its error code, botocore exceptions, retry modes and the max_attempts trap, timeouts, plus a bucket encryption audit script."
topics: ["ClientError", "botocore exceptions", "retry mode", "timeouts"]
takeaways:
  - "Service errors are all `ClientError`; read `err.response[\"Error\"][\"Code\"]`, never the message text."
  - "Failures before a request leaves your machine are `BotoCoreError` subclasses such as `NoCredentialsError`."
  - "Standard retry mode is the default: 3 attempts in total, exponential backoff, throttling and 5xx included."
  - "`max_attempts` counts retries in a `Config` object but total attempts in the config file; `total_max_attempts` is unambiguous."
  - "Do not wrap SDK calls in your own retry loop; use `Config` and keep your code for decisions."
---

## What can go wrong

A call fails in one of two places, and boto3 uses two exception families to tell you which.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 306" role="img" aria-label="A boto3 call passes four steps. Step 1 validates parameters and can raise ParamValidationError. Step 2 signs and sends, and can raise ConnectTimeoutError or EndpointConnectionError. Step 3 is the reply from the service; an error reply is raised as ClientError. Step 4 is a response dict.">
    <defs><marker id="a0207-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="290" height="56" rx="8" /><text x="145" y="28">1 validate parameters</text></g>
    <g class="node node--proc"><rect x="0" y="82" width="290" height="56" rx="8" /><text x="145" y="110">2 sign and send</text></g>
    <g class="node node--proc"><rect x="0" y="164" width="290" height="56" rx="8" /><text x="145" y="192">3 service replies</text></g>
    <g class="node node--ok"><rect x="0" y="246" width="290" height="56" rx="8" /><text x="145" y="274">4 you get a dict</text></g>
    <path class="edge" d="M145 58V80" marker-end="url(#a0207-arrow)" />
    <path class="edge" d="M145 140V162" marker-end="url(#a0207-arrow)" />
    <path class="edge" d="M145 222V244" marker-end="url(#a0207-arrow)" />
    <text class="edge-label" x="180" y="73">valid</text>
    <text class="edge-label" x="180" y="155">reply</text>
    <text class="edge-label" x="180" y="237">2xx</text>
    <g class="node node--call"><rect x="420" y="0" width="300" height="56" rx="8" /><text x="570" y="28">ParamValidationError</text></g>
    <g class="node node--call"><rect x="420" y="76" width="300" height="68" rx="8" /><text x="570" y="98">ConnectTimeoutError</text><text x="570" y="122">EndpointConnectionError</text></g>
    <g class="node node--call"><rect x="420" y="164" width="300" height="56" rx="8" /><text x="570" y="192">ClientError</text></g>
    <path class="edge" d="M292 28H418" marker-end="url(#a0207-arrow)" />
    <path class="edge" d="M292 110H418" marker-end="url(#a0207-arrow)" />
    <path class="edge" d="M292 192H418" marker-end="url(#a0207-arrow)" />
    <text class="edge-label" x="355" y="20">bad input</text>
    <text class="edge-label" x="355" y="102">no reply</text>
    <text class="edge-label" x="355" y="184">4xx 5xx</text>
  </svg>
  <figcaption>Throttling, 5xx errors and timeouts are retried before the exception reaches your code</figcaption>
</figure>

| Exception | Raised when | Usual fix |
|---|---|---|
| `NoCredentialsError`, `PartialCredentialsError` | the credential chain found nothing, or only half a key | sign in, set the profile, fix the role |
| `ProfileNotFound` | `profile_name` is not in the files | check `aws configure list-profiles` |
| `NoRegionError` | no Region anywhere | set `region_name` or `AWS_DEFAULT_REGION` |
| `ParamValidationError` | a parameter has the wrong type or is missing, caught before sending | fix the code |
| `EndpointConnectionError`, `ConnectTimeoutError`, `ReadTimeoutError` | no network path, a firewall, a wrong Region | network, proxy, timeouts |
| `WaiterError` | a waiter gave up | raise `MaxAttempts`, or look at why the state never comes |
| `ClientError` | the service answered with an error | read the error code |

All except `ClientError` are subclasses of `BotoCoreError`. They are **bugs or environment problems**: usually there is nothing to catch except to print a clear message and stop. `ClientError` is **the answer from AWS** and often deserves a decision.

## Reading a ClientError

A service error always becomes a `ClientError`, and the details are in a dict on the exception:

```python
from botocore.exceptions import ClientError

try:
    ec2.delete_snapshot(SnapshotId=snap_id)
except ClientError as err:
    code = err.response["Error"]["Code"]
    status = err.response["ResponseMetadata"]["HTTPStatusCode"]
    request_id = err.response["ResponseMetadata"]["RequestId"]
    if code == "InvalidSnapshot.InUse":
        print(f"{snap_id} is used by an image, skipping")
    else:
        raise
```

- Compare on **`Error.Code`**. The text in `Error.Message` can change at any time and is meant for people.
- Re-raise what you do not handle. A bare `except Exception: pass` turns a permissions problem into a silently incomplete result.
- Log the `RequestId` with the error; AWS Support and CloudTrail can use it to find the exact request.
- `client.exceptions.NoSuchBucket` also works as a class for codes the model knows. Catching `ClientError` and comparing the code is the one form that works for every service, so use it.

| Code (examples) | What it means | What to do |
|---|---|---|
| `AccessDenied`, `UnauthorizedOperation` | the identity may not do this | fix the policy; check the account with `get_caller_identity` |
| `ThrottlingException`, `Throttling`, `RequestLimitExceeded` | too many calls | make fewer calls, spread them out; the SDK already retried |
| `ExpiredToken`, `ExpiredTokenException` | the credentials ended | sign in again; a long-running script should use a refreshing source (profile or role) |
| `NoSuchBucket`, `ResourceNotFoundException` and similar | the thing is not there, or is in another Region | check the name and the Region |
| `DryRunOperation` | a dry run that would have succeeded | not an error: it is the "yes" |
| `InvalidParameterValue`, `ValidationException` | the service rejected a value | fix the input |

## Retries

The SDK retries failures that are likely to go away: throttling, timeouts, connection errors and HTTP 500, 502, 503 and 504. It waits longer each time (exponential backoff, base 2, a cap of 20 seconds, starting at 50 milliseconds for transient errors and 1 second for throttling). It also has a **circuit breaker**: when many retries have failed lately, it stops retrying so it does not pile onto an outage.

| Mode | Default attempts | Notes |
|---|---|---|
| `standard` | 3 in total (DynamoDB: 4) | the default; same rules as other AWS SDKs |
| `legacy` | 5 in total | the old handler; keep only to match old behavior |
| `adaptive` | as standard | adds client-side rate limiting; marked experimental, can change |

Set the mode and the attempts in a `Config`:

```python
from botocore.config import Config

cfg = Config(retries={"mode": "standard", "total_max_attempts": 6})
s3 = session.client("s3", config=cfg)
```

> **Note:** `max_attempts` means different things in different places. In `~/.aws/config` and in `AWS_MAX_ATTEMPTS` it is the **total** number of requests, the first call included. In a `Config` object it is the number of **retries**, so `max_attempts=3` there means up to 4 requests. `total_max_attempts` exists only in `Config` and always counts the first call. Prefer it, so the number means what it says.

Things to know before you add retry logic of your own:

- **Do not stack retry loops.** A loop of 5 around a call that already tries 3 times makes 15 requests under load, which makes throttling worse. Raise `total_max_attempts` instead.
- **Retries are safe for reads.** For operations that create something, an AWS API often takes a **client token** (EC2 `ClientToken`, for example) that makes a repeated request return the first result instead of creating a second resource.
- To see retries happen, count them: `response["ResponseMetadata"]["RetryAttempts"]`, or turn on debug logging with `boto3.set_stream_logger("botocore", logging.DEBUG)` and look for lines that say a retry is needed.

### Timeouts

The default connect and read timeouts are 60 seconds. A script that waits a minute for a hung connection, three times, hides an outage for three minutes. Set shorter values for calls that should be quick:

```python
cfg = Config(connect_timeout=5, read_timeout=20, retries={"mode": "standard"})
```

Long-polling calls (SQS `receive_message` with a wait time) are the exception: the read timeout must be longer than the wait.

## Second script: buckets without KMS

Since January 5, 2023 every S3 bucket encrypts new objects with SSE-S3 by default, so "which buckets are unencrypted?" has the answer "none". The question that still matters for a security review is **which buckets do not use a KMS key by default**, because a KMS key gives you key policies, an audit trail and the ability to revoke access. This script lists every bucket with its default encryption and exits with 1 when any bucket is not SSE-KMS, so a pipeline can fail on it.

```python
#!/usr/bin/env python3
"""Report S3 buckets whose default encryption is not SSE-KMS."""
import argparse
import sys

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

NO_CONFIG = "ServerSideEncryptionConfigurationNotFoundError"


def default_encryption(s3, bucket):
    """Return (algorithm, key id) of the default encryption of one bucket."""
    try:
        response = s3.get_bucket_encryption(Bucket=bucket)
    except ClientError as err:
        code = err.response["Error"]["Code"]
        if code == NO_CONFIG:
            return "none", "-"
        if code == "AccessDenied":
            return "no-access", "-"
        raise
    rules = response["ServerSideEncryptionConfiguration"]["Rules"]
    default = rules[0].get("ApplyServerSideEncryptionByDefault", {})
    return default.get("SSEAlgorithm", "none"), default.get("KMSMasterKeyID", "-")


def main():
    parser = argparse.ArgumentParser(description="Find buckets without SSE-KMS by default")
    parser.add_argument("--profile", help="profile from ~/.aws/config")
    args = parser.parse_args()

    config = Config(retries={"mode": "standard", "total_max_attempts": 5})
    session = boto3.Session(profile_name=args.profile)
    home = session.client("s3", config=config)
    clients = {}
    flagged = 0

    try:
        for bucket in home.get_paginator("list_buckets").paginate().search("Buckets[]"):
            name = bucket["Name"]
            region = bucket.get("BucketRegion", home.meta.region_name)
            if region not in clients:
                clients[region] = session.client("s3", region_name=region, config=config)
            algorithm, key = default_encryption(clients[region], name)
            if algorithm != "aws:kms":
                flagged += 1
            print(name, region, algorithm, key, sep="\t")
    except (BotoCoreError, ClientError) as err:
        print(f"error: {err}", file=sys.stderr)
        return 2

    print(f"{flagged} bucket(s) without SSE-KMS default", file=sys.stderr)
    return 1 if flagged else 0


if __name__ == "__main__":
    sys.exit(main())
```

Reading it as a lesson in error handling:

- **One bucket must not stop the audit.** `AccessDenied` on a bucket becomes a row `no-access` and the loop goes on. Every other error is re-raised and stops the run, because a wrong answer is worse than no answer.
- **The expected error is handled by code, not text.** A bucket without an encryption configuration raises `ServerSideEncryptionConfigurationNotFoundError`; the branch is rarely taken now, but the API still defines the error, so the script handles it.
- **Region-aware clients.** `list_buckets` returns each bucket's Region, and calls to a bucket work best through a client for that Region, so the script keeps one client per Region and creates it only when needed.
- **Exit codes mean something.** 0 clean, 1 findings, 2 the script itself failed. A CI step can tell "a bucket is wrong" from "the audit did not run".
- **Retries are set once** in a shared `Config`, not in a loop.

The permissions needed are `s3:ListAllMyBuckets` and `s3:GetEncryptionConfiguration` on the buckets. For continuous checking across an organization, the AWS Config and Security Hub services (see the Audit & cost and Keys, secrets & threats sections) can run this kind of check without a script.

> **Key idea:** Catch `ClientError` and decide on its error code, leave `BotoCoreError` to fail loudly, and let `Config` do the retrying once instead of wrapping calls in loops of your own.
