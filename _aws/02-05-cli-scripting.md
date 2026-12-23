---
title: "CLI scripting"
order: 5
level: cli-and-sdks
summary: "Make CLI commands safe to script: pagination options, waiters, exit codes, retries, timeouts, dry runs and a fail-fast script skeleton."
topics: ["pagination", "aws wait", "exit codes", "retries"]
takeaways:
  - "List commands page automatically; `--max-items` trims the output and prints a `NextToken` you pass to `--starting-token`."
  - "Give `--page-size` and `--max-items` the same value, or items can repeat or go missing between pages."
  - "`aws SERVICE wait ...` polls until a state is reached and exits with 255 when it gives up."
  - "Exit codes: 0 ok, 252 or 253 your command or setup, 254 the service said no, 255 other failure."
  - "Start every script with `set -euo pipefail`, no pager and an `sts get-caller-identity` check."
---

## Pagination

An API never returns an unlimited list. It returns a **page** (for S3 `list-objects-v2` up to 1000 items), plus a token that says where the next page starts. The CLI hides this: by default it follows the tokens and returns everything, one API call per page.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 744 112" role="img" aria-label="Three API calls in a row. Each response carries a token that starts the next call. The last response has no token, and the CLI merges all pages into one result.">
    <defs><marker id="a0205-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="26" width="130" height="60" rx="8" /><text x="65" y="46">call 1</text><text x="65" y="66">page 1</text></g>
    <g class="node node--proc"><rect x="205" y="26" width="130" height="60" rx="8" /><text x="270" y="46">call 2</text><text x="270" y="66">page 2</text></g>
    <g class="node node--proc"><rect x="410" y="26" width="130" height="60" rx="8" /><text x="475" y="46">call 3</text><text x="475" y="66">page 3</text></g>
    <g class="node node--ok"><rect x="610" y="26" width="130" height="60" rx="8" /><text x="675" y="46">one</text><text x="675" y="66">result</text></g>
    <path class="edge" d="M132 56H203" marker-end="url(#a0205-arrow)" />
    <path class="edge" d="M337 56H408" marker-end="url(#a0205-arrow)" />
    <path class="edge" d="M542 56H608" marker-end="url(#a0205-arrow)" />
    <text class="edge-label" x="167" y="46">token</text>
    <text class="edge-label" x="372" y="46">token</text>
    <text class="edge-label" x="575" y="46">no token</text>
  </svg>
  <figcaption>The CLI keeps calling until a response comes back without a token</figcaption>
</figure>

| Option | Effect | Use it when |
|---|---|---|
| (none) | follow every token, return everything | normal scripting |
| `--no-paginate` | one call, the first page only | you only need a sample, or the first page is enough |
| `--page-size N` | ask for N items per call; still returns everything | calls time out because pages are huge |
| `--max-items N` | print at most N items and a `NextToken` | you process in chunks |
| `--starting-token T` | continue from a token | the next chunk |

```
$ aws s3api list-objects-v2 --bucket shop-images-prod --max-items 100
$ aws s3api list-objects-v2 --bucket shop-images-prod --max-items 100 --starting-token "$TOKEN"
```

If a response has no `NextToken`, there is nothing more, and `--starting-token` must not be empty. Services may not return items in the same order every time, so when you use both `--page-size` and `--max-items`, **give them the same number**; otherwise items can appear twice or be skipped between chunks.

> **Note:** Not every operation paginates. Those that do list it in their reference under "paginated". Operations that do not (for example `describe-regions`) return everything in one response.

## Waiters

Many AWS operations are asynchronous: the API answers "started" and the resource is not ready yet. A **waiter** is a command that polls a describe call until the resource reaches a state, then returns. It saves you a sleep loop.

```
$ aws ec2 wait instance-running --instance-ids i-0abc123def456789a
$ aws rds wait db-instance-available --db-instance-identifier shop-db
$ aws cloudformation wait stack-create-complete --stack-name shop-network
```

| Waiter | Polls | Gives up after |
|---|---|---|
| `ec2 wait instance-running` | `describe-instances` every 15 seconds | 40 failed checks (10 minutes) |
| `rds wait db-instance-available` | `describe-db-instances` every 30 seconds | 60 failed checks |
| `cloudformation wait stack-create-complete` | `describe-stacks` every 30 seconds | 120 failed checks |

A waiter that gives up exits with code **255**, which fails a `set -e` script, exactly what a pipeline wants. `aws SERVICE wait help` lists the waiters of a service. The same idea exists in boto3 (`get_waiter`), where you can set the delay and the number of attempts yourself.

## Exit codes

A script decides what to do by the exit status ([Exit status]({{ site.baseurl }}{% link _modules/11-04-exit-status.md %}) covers the shell side). The CLI uses these:

| Code | Meaning | Typical cause |
|---|---|---|
| 0 | success | |
| 1 | an S3 transfer failed (`aws s3 ...` only) | one of the files could not be copied |
| 2 | the command could not be parsed; for `aws s3` also "some files were skipped" | missing argument, unknown option; a file that does not exist |
| 130 | interrupted with Ctrl+C | |
| 252 | invalid syntax or parameter value | a bad option or value |
| 253 | environment or configuration problem | no credentials, no Region |
| 254 | the request reached the service, and it returned an error | AccessDenied, not found, throttled after all retries |
| 255 | any other failure | including a waiter that timed out |

The useful split is **253 against 254**: with 253 nothing was sent, so fix the machine; with 254 AWS answered, so read the error message. Standard error carries it, so never hide it with `2>/dev/null` unless you handle the code:

```
if aws s3api head-bucket --bucket shop-images-prod 2>/dev/null; then
  echo "bucket exists and is reachable"
else
  echo "missing, or not allowed"
fi
```

## A script skeleton

Most CLI scripts should start the same way. Fail on any error, do not wait on a pager, and make sure you are in the account you think you are in before you change anything:

```
#!/usr/bin/env bash
set -euo pipefail
export AWS_PAGER=""

profile="${1:?usage: inventory.sh PROFILE}"
export AWS_PROFILE="$profile"

aws sts get-caller-identity --query Account --output text > /dev/null

for region in $(aws ec2 describe-regions --query 'Regions[].RegionName' --output text); do
  count=$(aws ec2 describe-instances --region "$region" \
    --filters Name=instance-state-name,Values=running \
    --query 'length(Reservations[].Instances[])' --output json)
  echo "$region $count"
done
```

Three details in this script come from the previous lessons. The count uses `--output json`, because `--output text` would run the `length` query once per page. `describe-regions` returns the Regions enabled for the account. The identity check fails with exit code 253 when you are not signed in, and `set -e` stops the script before it does any work.

`set -u` makes an unset variable an error, and `pipefail` makes a pipeline fail if any stage fails, not only the last one. Together with `set -e` they cover the usual silent failures.

## Retries and timeouts

AWS throttles callers that send too many requests, and networks drop packets. The CLI retries such failures for you with exponential backoff, in **standard mode**: it makes up to 3 attempts in total, retries throttling errors, timeouts, connection errors and HTTP 500, 502, 503 and 504, and waits at most 20 seconds between attempts. Change it with a profile setting or an environment variable (the number counts the first call too):

```
$ export AWS_RETRY_MODE=standard
$ export AWS_MAX_ATTEMPTS=5
```

| Setting | Default | Notes |
|---|---|---|
| `retry_mode` / `AWS_RETRY_MODE` | `standard` | `adaptive` adds client-side rate limiting but is experimental; `legacy` is the old handler |
| `max_attempts` / `AWS_MAX_ATTEMPTS` | 3 in standard mode | includes the first call |
| `--cli-connect-timeout` | 60 seconds | `0` waits forever |
| `--cli-read-timeout` | 60 seconds | `0` waits forever |

A loop that hammers the API from a script is the usual cause of `ThrottlingException`. Ask for fewer calls (filters, bigger pages, one call that returns many items) before you raise attempts. `--debug` shows each retry in the log.

## Dry runs

Most EC2 operations that change something accept `--dry-run`. AWS checks your permissions and the parameters, **does not run the action**, and answers with an error code: `DryRunOperation` means "this would have worked", `UnauthorizedOperation` means "you may not". It is the cheapest way to test a policy:

```
$ aws ec2 delete-snapshot --snapshot-id snap-0abc123def456789a --dry-run
```

Other services mostly have no dry run. There you test on a throwaway resource, or build a dry run into your own script by printing what it would do (the cleanup lesson shows this).

> **Key idea:** A good CLI script follows pages and waits for states instead of sleeping, reads exit codes (253 is your setup, 254 is AWS), and opens with `set -euo pipefail` and an identity check.
