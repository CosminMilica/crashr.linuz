---
title: "Releases"
order: 6
level: serverless
summary: "Versions and aliases for safe releases and rollback, weighted aliases for canaries, layers for shared libraries, container images for big or custom packages, and runtime updates and deprecation."
topics: ["versions", "aliases", "layers", "container images"]
takeaways:
  - "`$LATEST` is the one editable copy; a published version is immutable and its number is never reused."
  - "Point triggers at an alias, not at `$LATEST` or a number: a release or rollback is then one `update-alias`."
  - "A weighted alias sends a small share of traffic to a second version; both need the same role and DLQ setting."
  - "A function takes at most 5 layers, and code plus layers must stay under 250 MB unzipped."
  - "A container image function can be up to 10 GB, lives in ECR in the same Region, and you rebuild it for base image patches."
---

## Versions

Every function has one editable copy, **`$LATEST`**. Each time you deploy code, you overwrite it. When you **publish** a version, Lambda takes a snapshot of `$LATEST`: code, runtime, architecture, memory, layers, environment variables and most other settings. The snapshot is **immutable**, and the number it gets (1, 2, 3 ...) is never reused, even if you delete the function and create it again. Publishing when nothing changed since the last version is refused.

A name with a version or alias on the end is a **qualified ARN**, and without one it is unqualified (meaning `$LATEST`):

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>arn:aws:lambda</code><small>service</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--1"><code>eu-central-1</code><small>Region</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--2"><code>123456789012</code><small>account</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--3"><code>function:shop-api</code><small>function</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--4"><code>live</code><small>version or alias</small></span>
  </div>
  <figcaption>A qualified function ARN: drop the last field and you address <code>$LATEST</code></figcaption>
</figure>

Some things can still change on a published version: its triggers, destinations, provisioned concurrency and asynchronous invocation settings. Everything else needs a new version. That makes versions the right unit for a release: what you tested is exactly what runs.

## Aliases

An **alias** is a named pointer to one version, with its own ARN. You can move it with one call. Event sources, rules, API integrations and resource policies that name the alias never have to change when you ship a new version.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 190" role="img" aria-label="The editable $LATEST copy is published as immutable versions 6, 7 and 8. An event source calls the alias live. The alias sends 95 percent of requests to version 7 and 5 percent to version 8, a canary release.">
    <defs><marker id="a1206-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="140" height="56" rx="8" /><text x="70" y="28">$LATEST</text></g>
    <g class="node node--muted"><rect x="230" y="0" width="100" height="56" rx="8" /><text x="280" y="28">v6</text></g>
    <g class="node node--proc"><rect x="360" y="0" width="100" height="56" rx="8" /><text x="410" y="28">v7</text></g>
    <g class="node node--ok"><rect x="490" y="0" width="100" height="56" rx="8" /><text x="540" y="28">v8</text></g>
    <g class="node node--muted"><rect x="0" y="130" width="160" height="56" rx="8" /><text x="80" y="158">event source</text></g>
    <g class="node node--call"><rect x="300" y="130" width="290" height="56" rx="8" /><text x="445" y="158">alias live</text></g>
    <path class="edge" d="M140 28H230" marker-end="url(#a1206-arrow)" />
    <path class="edge" d="M410 130V56" marker-end="url(#a1206-arrow)" />
    <path class="edge" d="M540 130V56" marker-end="url(#a1206-arrow)" />
    <path class="edge" d="M160 158H300" marker-end="url(#a1206-arrow)" />
    <text class="edge-label" x="185" y="20">publish</text>
    <text class="edge-label" x="438" y="100">95%</text>
    <text class="edge-label" x="568" y="100">5%</text>
    <text class="edge-label" x="230" y="150">calls the alias</text>
  </svg>
  <figcaption>Publishing makes a new immutable version; moving the alias decides who runs it</figcaption>
</figure>

A release is three small steps, and a rollback is the last one in reverse:

```
aws lambda update-function-code --function-name shop-api --zip-file fileb://function.zip --publish --query Version --output text
aws lambda create-alias --function-name shop-api --name live --function-version 7
aws lambda update-alias --function-name shop-api --name live --function-version 8
aws lambda update-alias --function-name shop-api --name live --function-version 7
```

`--publish` publishes the new code as a version in the same call; the command prints the version number. `create-alias` is run once per alias, and the later calls move it. An alias points to a **version**, never to another alias. Features that need a published version, such as provisioned concurrency and a weighted split, work only on aliases that point to numbered versions.

An alias also scopes permissions. A resource-based policy added with `--qualifier live` applies to the alias ARN, and a caller who invokes the function without the alias, or by the version number behind it, is refused. Use the alias ARN everywhere a service calls the function.

### Canary with a weighted alias

An alias can point at **two** versions and split traffic by weight. The alias's main version gets the rest.

```
aws lambda update-alias --function-name shop-api --name live --function-version 7 --routing-config AdditionalVersionWeights={"8"=0.05}
aws lambda update-alias --function-name shop-api --name live --function-version 8 --routing-config AdditionalVersionWeights={}
```

The first command sends 5% of requests to version 8 while 95% still run version 7. If the error metrics for version 8 stay clean, the second command promotes it and clears the split. To abort, set the alias back to version 7 with an empty weight map. The rules and limits:

- Both versions must be **published**, have the **same execution role**, and have the same dead-letter queue setting (or none).
- The split is probabilistic: at low traffic the real share can differ a lot from the setting.
- To see which version handled a call, read the `ExecutedVersion` field of a synchronous `invoke` response, or the `Version` on the `START` log line. For an alias, CloudWatch metrics can be filtered by the `ExecutedVersion` dimension, so you can compare `Errors` per version.
- With provisioned concurrency on the alias, give it extra capacity while the split is on, or the share going to the other version spills over.

For automatic canaries with alarms and rollback, CodeDeploy can drive these alias shifts (the Deploying to AWS section).

## Layers

A **layer** is a zip of libraries or data that Lambda unpacks into `/opt` of the environment, so several functions share it without repackaging it each time. Typical contents are Python or Node dependencies, a binary, an extension or a config file.

```
aws lambda publish-layer-version --layer-name shop-common --zip-file fileb://layer.zip --compatible-runtimes python3.14 --compatible-architectures arm64
aws lambda update-function-configuration --function-name shop-api --layers arn:aws:lambda:eu-central-1:123456789012:layer:shop-common:3
```

| Rule | Detail |
|---|---|
| folder layout | each runtime looks in fixed paths under `/opt`: `python/` (or `python/lib/python3.x/site-packages`), `nodejs/node_modules`, `java/lib`, `bin`, `lib` |
| versions | a layer version is immutable; the function names a **version** ARN, so updating a library means publishing a new layer version and updating each function |
| limit | at most 5 layers per function; code plus all layers must be under 250 MB unzipped |
| scope | Regional; can be shared with other accounts or an organization by a layer permission |
| build | compile native libraries on Linux for the function's architecture (a container build works well) |
| order | layers merge in the order listed; a later layer overwrites a file of an earlier one |

Layers do not make a function start faster and they do not bypass the size limit; they only keep a shared dependency in one place. Many teams skip layers and put the dependencies in each package or image, because an immutable package is simpler to reason about. Remember that a function that already uses a layer version keeps working if that version is later deleted, but you cannot create a new function with it.

## Container images

Instead of a zip you can deploy a **container image** of up to 10 GB (uncompressed, all layers), which suits large dependencies such as machine learning libraries, custom system packages, or a team that already builds images.

```
FROM public.ecr.aws/lambda/python:3.14
COPY requirements.txt .
RUN pip install -r requirements.txt --target "${LAMBDA_TASK_ROOT}"
COPY app.py ${LAMBDA_TASK_ROOT}
CMD ["app.lambda_handler"]
```

| Point | Detail |
|---|---|
| base | an AWS base image (a language runtime plus the runtime client), an AWS OS-only image for compiled programs, or any image to which you add the Lambda runtime interface client |
| where | a **private ECR repository in the same Region** as the function (the Containers section covers ECR) |
| runtime | the image must run on a read-only file system; only `/tmp` is writable |
| package type | fixed at creation; you cannot convert a zip function to an image function or back |
| patching | Lambda publishes patched base images, but **you** rebuild and redeploy. Lambda does not push runtime updates to image functions, and it sends no deprecation notice for them |

```
aws lambda create-function --function-name shop-report --package-type Image --code ImageUri=123456789012.dkr.ecr.eu-central-1.amazonaws.com/shop-report:2026-12-23 --role arn:aws:iam::123456789012:role/shop-report
```

Pin the image by digest or a unique tag, never `latest`, so a version always means the same bytes. A function from an image can also go `Inactive` if the image is deleted from ECR or its permissions are revoked, so keep the lifecycle rules of the repository from removing images that functions still use.

## Runtimes and their end of life

A runtime identifier such as `python3.14` or `nodejs24.x` is one language release on one Amazon Linux generation. Lambda patches the runtime for you, in **Auto** mode by default; **Function update** mode applies patches only when you update the function, and **Manual** pins a runtime version (an escape hatch for a rare regression).

Every language release is **deprecated** when the community stops supporting it, on a published date. After that Lambda stops patching it and offers no support; you can still invoke the function. Some time later (at least 30 days) creating new functions is blocked, and later still (at least 60 days) so is updating existing ones, which means a function on a dead runtime cannot even get a bug fix. Notices go to the account's email and the Health Dashboard at least 180 days ahead. Amazon Linux 2 reached its end of life in June 2026, so runtimes still based on it, such as `python3.11`, carry earlier dates than the Amazon Linux 2023 ones.

Make this a routine task, not a surprise:

```
aws lambda list-functions --query "Functions[?Runtime=='python3.11'].[FunctionName,Runtime]" --output text
```

Run it per Region, for each runtime on the supported-runtimes page whose date is near, and move functions to a newer runtime through a version and an alias so that you can roll back. Bundle your own copy of the AWS SDK instead of relying on the one the runtime ships, because the bundled version changes underneath you.

> **Key idea:** ship a published version, point everything at an alias, and move the alias to release, canary or roll back; use layers or images for big dependencies, and track runtime end-of-life dates like any other expiry.
