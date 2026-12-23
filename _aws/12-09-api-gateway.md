---
title: "API Gateway"
order: 9
level: serverless
summary: "Put an HTTP front door on a function: HTTP API versus REST API, the Lambda proxy event and response, routes and stages, function URLs, and the limits that decide between them."
topics: ["API Gateway", "HTTP API", "proxy integration", "function URL"]
takeaways:
  - "HTTP APIs are cheaper and simpler; REST APIs add API keys, per-client throttling, request validation, WAF and caching."
  - "With a proxy integration the function receives the whole request and must return statusCode, headers and body itself."
  - "The integration timeout caps at 29 s for REST APIs and 30 s for HTTP APIs, whatever the function timeout says."
  - "API Gateway needs permission in the function's resource policy, or every request fails with a 500."
  - "A function URL is the smallest option: one HTTPS endpoint with IAM or no auth, but none of the gateway features."
---

## Three ways in

A function has no address of its own. To call it from a browser or a partner system you put something in front of it. There are three choices:

| Option | What you get | Pick it when |
|---|---|---|
| **function URL** | one HTTPS endpoint per function or alias, auth `AWS_IAM` or `NONE`, CORS | a webhook or a single internal endpoint; no gateway features needed |
| **HTTP API** | routes, JWT authorizers, CORS, automatic deployment, lower price | the default for a new JSON API in front of Lambda |
| **REST API** | everything above plus API keys and usage plans, per-client throttling, request validation, WAF, caching, canary stages, private endpoints | you need one of those features |

All of them call the function **synchronously**, so the event-source rules from the Invocation lesson apply: the caller waits, and the caller's timeout is the real limit.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 150" role="img" aria-label="A client sends HTTPS requests to API Gateway, which matches a route in a stage and invokes the Lambda function synchronously using the function's resource policy. The function returns an object with statusCode, headers and body, and API Gateway turns it into the HTTP response. A function URL is a shorter path that reaches the function directly.">
    <defs><marker id="a1209-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="130" height="56" rx="8" /><text x="65" y="28">client</text></g>
    <g class="node node--call"><rect x="230" y="0" width="200" height="56" rx="8" /><text x="330" y="28">API Gateway</text></g>
    <g class="node node--ok"><rect x="530" y="0" width="150" height="56" rx="8" /><text x="605" y="28">function</text></g>
    <g class="node node--muted"><rect x="230" y="92" width="200" height="50" rx="8" /><text x="330" y="117">function URL</text></g>
    <path class="edge" d="M130 20H230" marker-end="url(#a1209-arrow)" />
    <path class="edge" d="M430 20H530" marker-end="url(#a1209-arrow)" />
    <path class="edge" d="M65 56V117H230" marker-end="url(#a1209-arrow)" />
    <path class="edge" d="M430 117H605V56" marker-end="url(#a1209-arrow)" />
    <text class="edge-label" x="180" y="12">HTTPS</text>
    <text class="edge-label" x="480" y="12">invoke</text>
  </svg>
  <figcaption>The gateway adds routing, auth and throttling; a function URL skips straight to the function</figcaption>
</figure>

## HTTP API or REST API

The names are confusing: both serve REST-style HTTP. They are two products with different feature sets and different CLI namespaces (`apigatewayv2` for HTTP APIs, `apigateway` for REST APIs).

| | HTTP API | REST API |
|---|---|---|
| price | lower | higher |
| authorizers | JWT, Lambda, IAM | Cognito, Lambda, IAM |
| API keys, usage plans | no | yes |
| request validation, caching | no | yes |
| WAF, private endpoints | no | yes |
| deployment | can deploy automatically | explicit deployment to a stage |
| payload sent to Lambda | format 1.0 or 2.0 | 1.0 style |
| integration timeout | up to 30 s | up to 29 s |

Decide by the missing feature, not by habit: if the design needs none of the right-hand column, use an HTTP API.

## Build an HTTP API

The quick path attaches a function directly:

```
aws apigatewayv2 create-api --name shop-api --protocol-type HTTP --target arn:aws:lambda:eu-central-1:123456789012:function:shop-orders:live
```

This creates one catch-all route (`$default`), one integration and an auto-deployed `$default` stage. The response contains `ApiEndpoint`, such as `https://abc123xyz0.execute-api.eu-central-1.amazonaws.com`. The command does **not** give the gateway permission to call the function, so the first request returns a 500 until you add it to the function's resource policy:

```
aws lambda add-permission --function-name shop-orders --qualifier live --statement-id apigw-shop-api --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn 'arn:aws:execute-api:eu-central-1:123456789012:abc123xyz0/*'
```

The `source-arn` limits the permission to this one API. (The Console adds this permission for you; the CLI and infrastructure code do not.) For real routes, create the pieces explicitly:

```
aws apigatewayv2 create-api --name shop-api --protocol-type HTTP
aws apigatewayv2 create-integration --api-id abc123xyz0 --integration-type AWS_PROXY --integration-uri arn:aws:lambda:eu-central-1:123456789012:function:shop-orders:live --payload-format-version 2.0
aws apigatewayv2 create-route --api-id abc123xyz0 --route-key 'GET /orders/{id}' --target integrations/k9x2m1
aws apigatewayv2 create-route --api-id abc123xyz0 --route-key 'POST /orders' --target integrations/k9x2m1
aws apigatewayv2 create-stage --api-id abc123xyz0 --stage-name prod --auto-deploy
```

A route key is `METHOD /path`. A segment in braces is a variable, `{proxy+}` swallows the rest of the path, and `ANY` matches every method. The most specific route wins, and `$default` catches what nothing else matches. Because the integration points at the alias `:live`, a release is just an alias move from the Releases lesson, with no API change.

## The proxy contract

With a **proxy integration** (`AWS_PROXY`) the gateway does not translate anything. It sends the whole request as the event and expects one object back. With payload format 2.0 the event looks like this (trimmed):

```json
{
  "version": "2.0",
  "routeKey": "GET /orders/{id}",
  "rawPath": "/orders/1042",
  "rawQueryString": "expand=items",
  "headers": { "content-type": "application/json" },
  "queryStringParameters": { "expand": "items" },
  "pathParameters": { "id": "1042" },
  "requestContext": { "http": { "method": "GET", "path": "/orders/1042" } },
  "body": null,
  "isBase64Encoded": false
}
```

The function returns the response, which the gateway turns into HTTP:

```python
import json


def lambda_handler(event, context):
    order_id = event["pathParameters"]["id"]
    if not order_id.isdigit():
        return {
            "statusCode": 400,
            "headers": {"content-type": "application/json"},
            "body": json.dumps({"error": "order id must be a number"}),
        }
    order = {"id": int(order_id), "status": "paid"}
    return {
        "statusCode": 200,
        "headers": {"content-type": "application/json"},
        "body": json.dumps(order),
        "isBase64Encoded": False,
    }
```

Rules that cause most first-day bugs:

- **`body` is a string.** Return `json.dumps(...)`, not a dict. A request body also arrives as a string, base64 encoded when `isBase64Encoded` is true.
- **An exception is a 502 or 500, not a clean error.** Catch what you expect and return a `statusCode`; an unhandled error gives the client a generic message and leaves the detail in the function's logs.
- **The error status is yours.** A malformed response (a missing `statusCode`, a non-string body) also fails as a gateway error.
- A REST API in proxy mode uses the older format 1.0 event and needs the same response fields.

> **Note:** a 502 or 500 from the gateway with no log line in the function usually means the permission is missing or the response is malformed. Check the function's resource policy with `aws lambda get-policy` before you look at the code.

## Limits and failure

| Limit | Value | Effect |
|---|---|---|
| integration timeout | 29 s (REST), 30 s (HTTP) | the client gets a gateway timeout even though the function may still be running |
| payload size | 10 MB through the gateway; 6 MB for the function | larger uploads go straight to S3 with a presigned URL |
| throttling | account and per-route rate limits | the client gets 429; set limits per stage or route |
| routes | up to 300 per HTTP API | split by domain when you approach it |

A function timeout of 30 minutes behind a 30-second gateway is a trap: long work belongs in an async path (return 202 and queue the job), not behind a synchronous door. Cold starts add to every limit above, so the gateway timeout also bounds your Init time.

CORS is a gateway setting for HTTP APIs:

```
aws apigatewayv2 update-api --api-id abc123xyz0 --cors-configuration '{"AllowOrigins": ["https://shop.example.com"], "AllowMethods": ["GET", "POST"], "AllowHeaders": ["content-type"], "MaxAge": 600}'
```

With a proxy integration and a REST API, the function itself must return the CORS headers.

## Function URLs

A function URL is a built-in endpoint with the form `https://<url-id>.lambda-url.<region>.on.aws`. It needs no gateway:

```
aws lambda create-function-url-config --function-name shop-orders --qualifier live --auth-type AWS_IAM
aws lambda get-function-url-config --function-name shop-orders --qualifier live --query FunctionUrl
```

With `AWS_IAM`, callers sign requests with SigV4 and need `lambda:InvokeFunctionUrl`. With `NONE`, anyone on the internet can call it, so you must also add a resource-policy statement that allows it, and the function must authenticate by itself. The URL reaches the public internet only. It supports CORS but has no throttling per client, no WAF and no custom domain; a CDN or a gateway in front of it adds those. The event uses the same format 2.0 shape as an HTTP API.

> **Key idea:** pick the thinnest front door that has the features you need, give the gateway permission in the function's resource policy, and make the function return a complete response object inside the timeout.
