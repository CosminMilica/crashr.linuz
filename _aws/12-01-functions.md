---
title: "Functions"
order: 1
level: serverless
summary: "What a Lambda function is: handler, event and context, the settings that matter (memory, timeout, architecture, environment), the two kinds of permission, and how to create and update one from the CLI."
topics: ["Lambda", "handler", "memory and timeout", "execution role"]
takeaways:
  - "A function is code plus settings; Lambda runs the handler once per event and gives it `event` and `context`."
  - "Memory (128 to 10,240 MB) is the only speed knob: CPU grows with it, and 1,769 MB is about one vCPU."
  - "The default timeout is 3 seconds and the maximum is 1,800 seconds (30 minutes), so set it on purpose."
  - "The execution role says what the function may call; a resource-based policy says who may call the function."
  - "While an update is `InProgress`, a second update fails: wait with `function-updated-v2` in scripts."
---

## What you deploy

A **Lambda function** is your code plus a small configuration. You do not run a server: an event arrives, Lambda finds or starts an **execution environment** with your code in it, calls your **handler** with the event, and bills for the time it ran. The shape of the bill is a charge per request plus a charge per unit of duration, scaled by the memory you chose. When nothing happens, nothing runs and nothing is billed.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="An event source invokes the Lambda service, which calls the handler in your function. The function calls AWS APIs such as S3 and SQS. A resource-based policy decides who may invoke the function, and the execution role gives the function its credentials for the AWS APIs.">
    <defs><marker id="a1201-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="150" height="56" rx="8" /><text x="75" y="28">event source</text></g>
    <g class="node node--call"><rect x="200" y="0" width="150" height="56" rx="8" /><text x="275" y="28">Lambda</text></g>
    <g class="node node--proc"><rect x="400" y="0" width="170" height="56" rx="8" /><text x="485" y="28">your handler</text></g>
    <g class="node node--ok"><rect x="620" y="0" width="124" height="56" rx="8" /><text x="682" y="28">AWS APIs</text></g>
    <g class="node node--call"><rect x="160" y="146" width="190" height="56" rx="8" /><text x="255" y="174">resource policy</text></g>
    <g class="node node--call"><rect x="400" y="146" width="170" height="56" rx="8" /><text x="485" y="174">execution role</text></g>
    <path class="edge" d="M150 28H200" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M350 28H400" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M570 28H620" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M255 146V56" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M485 146V56" marker-end="url(#a1201-arrow)" />
    <text class="edge-label" x="175" y="20">invoke</text>
    <text class="edge-label" x="375" y="20">event</text>
    <text class="edge-label" x="595" y="20">SDK</text>
    <text class="edge-label" x="320" y="106">who may call</text>
    <text class="edge-label" x="552" y="106">what it may do</text>
  </svg>
  <figcaption>Two permission documents guard a function: one on the way in, one on the way out</figcaption>
</figure>

For the shop, one function turns an uploaded product photo into thumbnails, another works through order jobs from a queue, and a third runs a nightly cleanup. All three are small, short and triggered by something else, which is what Lambda is good at. Long-running or always-on services belong on containers (the Containers section) or EC2.

## The handler

The **handler** is the one function Lambda calls. Its location is a setting: `app.lambda_handler` means "the function `lambda_handler` in the file `app.py`". It receives two things.

| Argument | What it is |
|---|---|
| `event` | the input, as parsed JSON (a dict in Python). Its shape depends on who invoked the function: an S3 notification, an SQS batch, an API request or whatever you sent yourself |
| `context` | facts about this invocation: `aws_request_id`, `function_name`, `function_version`, `memory_limit_in_mb`, and `get_remaining_time_in_millis()` |

Whatever the handler returns is serialized to JSON and handed back to a synchronous caller (the next lessons say who ignores it). An exception ends the invocation as an error.

```python
import logging
import os

log = logging.getLogger()
log.setLevel("INFO")

BUCKET = os.environ["IMAGES_BUCKET"]


def lambda_handler(event, context):
    log.info("request %s, %d ms left", context.aws_request_id,
             context.get_remaining_time_in_millis())
    records = event.get("Records", [])
    return {"bucket": BUCKET, "records": len(records)}
```

Everything above `lambda_handler` runs once per execution environment, not once per event. Put clients, configuration and connections there (the Environment lesson explains why).

## Create one from the CLI

A function needs a role before it exists. The trust policy names the Lambda service as the principal; the credential side of this is in [Workload roles]({{ site.baseurl }}{% link _aws/04-04-workload-roles.md %}).

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "lambda.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

```
aws iam create-role --role-name shop-thumbnailer --assume-role-policy-document file://trust.json
aws iam attach-role-policy --role-name shop-thumbnailer --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
zip function.zip app.py
aws lambda create-function --function-name shop-thumbnailer --runtime python3.14 --architectures arm64 --handler app.lambda_handler --role arn:aws:iam::123456789012:role/shop-thumbnailer --zip-file fileb://function.zip --memory-size 512 --timeout 30 --environment "Variables={IMAGES_BUCKET=shop-images}"
aws lambda wait function-active-v2 --function-name shop-thumbnailer
aws lambda invoke --function-name shop-thumbnailer --cli-binary-format raw-in-base64-out --payload '{"Records": []}' out.json
```

A new role can take a few seconds to become usable, so a `create-function` right after `create-role` sometimes fails with a message that the role cannot be assumed; wait and retry. `AWSLambdaBasicExecutionRole` only lets the function write its logs. Everything else it touches (the images bucket, a queue) you add to the role, as narrow as the job. A function inside a VPC also needs `AWSLambdaVPCAccessExecutionRole`, which lets Lambda manage the network interfaces.

Do not call `sts:AssumeRole` for the execution role from your code. Lambda has already assumed it and puts the temporary credentials in the environment, so the SDK finds them by itself ([the credential chain]({{ site.baseurl }}{% link _aws/02-03-credential-chain.md %})).

## Settings that matter

| Setting | Range | Default | Notes |
|---|---|---|---|
| memory | 128 to 10,240 MB, 1 MB steps | 128 MB | CPU is proportional to it; about one vCPU at 1,769 MB. The main performance lever |
| timeout | 1 to 1,800 s | 3 s | covers the whole invocation. For an SQS source keep the queue's visibility timeout above it (the Event sources lesson) |
| ephemeral storage (`/tmp`) | 512 to 10,240 MB | 512 MB | scratch space per environment, encrypted at rest, kept between invocations of the same environment |
| architecture | `arm64` or `x86_64` | `x86_64` | arm64 (Graviton) is usually cheaper per unit of work; every dependency with native code needs an arm64 build |
| environment variables | 4 KB in total | none | plain strings, not expanded, stored with the function configuration |
| runtime | `python3.14`, `nodejs24.x`, `java25`, `dotnet10`, `ruby4.0`, `provided.al2023` ... | none | a managed language runtime, or the OS-only runtime for compiled programs such as Go and Rust |

Choose the memory by measuring, not by guessing. The `REPORT` line in the logs shows `Max Memory Used` and the duration; a CPU-bound function can run several times faster at 1,024 MB than at 128 MB, and because you pay for memory times time, the bill may hardly change while the latency drops. The open-source Lambda Power Tuning project runs the same function at several sizes and plots cost against speed.

> **Note:** Environment variables are fine for a bucket name or a log level. A database password in a variable is visible to anyone who can read the function configuration. Read secrets at start-up from Secrets Manager or Parameter Store instead (the Keys, secrets & threats section).

## Who may invoke it

The execution role covers calls the function makes. The other direction, who may call the function, is a **resource-based policy** on the function. Console triggers write it for you; from the CLI you add a statement yourself. This one lets the shop's images bucket in this account invoke the function:

```
aws lambda add-permission --function-name shop-thumbnailer --statement-id images-bucket --principal s3.amazonaws.com --action lambda:InvokeFunction --source-arn arn:aws:s3:::shop-images --source-account 123456789012
```

Always set `--source-arn` (and for S3 also `--source-account`, because bucket names are global): without them any bucket with that name, in any account, could be pointed at your function. Callers in your own account who use IAM identities need `lambda:InvokeFunction` in their identity policy instead.

## Update and inspect

```
aws lambda update-function-code --function-name shop-thumbnailer --zip-file fileb://function.zip
aws lambda wait function-updated-v2 --function-name shop-thumbnailer
aws lambda update-function-configuration --function-name shop-thumbnailer --memory-size 1024
aws lambda get-function --function-name shop-thumbnailer --query 'Configuration.[State, LastUpdateStatus]'
```

A function has a `State` (`Pending` while Lambda builds network resources, `Active` when it can run, `Failed`, and `Inactive` after a long idle period when external resources were reclaimed) and a `LastUpdateStatus` (`InProgress`, `Successful`, `Failed`). During an update the old code keeps serving, and a second update call fails until the first has finished. In a pipeline, put a `wait` between steps, as above.

`update-function-configuration` with `--environment` replaces the **whole** set of variables, so send every variable each time. Deploying by hand is fine for learning; real deployments go through infrastructure as code and a pipeline (the Deploying to AWS section).

> **Key idea:** a function is a handler plus a handful of settings; memory sets speed, timeout sets the leash, the execution role limits what it can reach, and a resource policy limits who can start it.
