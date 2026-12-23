---
title: "Failing gracefully"
order: 4
level: well-architected
summary: "How clients and services behave when a dependency is slow or down: timeouts, capped retries with backoff and jitter, throttling, bounded queues, degraded modes and emergency levers."
topics: ["timeouts", "retries", "jitter", "throttling"]
takeaways:
  - "Set explicit client timeouts on every remote call; defaults know nothing about your workload."
  - "Retry only idempotent calls and retriable errors, with exponential backoff, random jitter and a maximum number of attempts."
  - "Retry at one layer only: retries at every layer multiply into a retry storm that keeps the dependency down."
  - "Throttle at the edge and cap consumer concurrency, so demand above capacity gets a fast refusal instead of a slow collapse."
  - "Decide in advance what the shop still does when a dependency is gone, and build an emergency lever to switch features off."
---

## One slow dependency can take everything down

A dependency rarely fails cleanly. It gets slow, or fails one call in ten. Naive callers make it worse: they wait for a long time, hold a connection and a thread each, retry at once, and pile more load onto the thing that is struggling. Soon the callers are as sick as the dependency.

The reliability pillar answers with a small set of habits. Each one limits how much a failure can grow:

| Habit | What it limits | The shop example |
|---|---|---|
| **Timeouts** | how long a caller waits and holds resources | API to payment provider: 3 seconds |
| **Capped retries with backoff and jitter** | extra load from callers | retry the quote call 3 times at most |
| **Idempotent operations** | the harm of a repeated request | an order id makes a second submit a no-op |
| **Throttling** | total demand reaching a service | rate limit per client at the edge |
| **Fail fast, bounded queues** | stale work and resource build-up | alarm when the oldest order job is old |
| **Graceful degradation** | the part of the product that breaks | hide recommendations, keep checkout |
| **Emergency levers** | how fast you can shed non-critical load | a flag that turns recommendations off |

## Timeouts

Every network call needs a connect timeout and a request timeout that **you** chose. Defaults are generic, and some are very long or absent. Pick them from what a normal call costs: if the 99th percentile is 400 ms, a timeout of 2 or 3 seconds frees resources early enough, while 60 seconds ties up a worker for a minute per failure.

- A timeout **too high** holds threads, memory and connections during an incident.
- A timeout **too low** invents failures and, with retries, extra load.
- After a timeout you cannot know whether the other side did the work. That is why retried writes must be safe to repeat.

Watch the latency outliers and the error rate per dependency. They tell you whether the timeouts are too aggressive or too generous.

## Retries: backoff, jitter and a cap

A retry helps with a short blip and hurts with a long outage. Three rules make it safe:

1. **Exponential backoff**: wait longer after each failure.
2. **Jitter**: add randomness, so a thousand clients that failed together do not all come back at the same millisecond.
3. **A maximum number of attempts**, and a cap on the wait.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 200" role="img" aria-label="Flow of a safe retry. A call is made with a timeout. On success the result is returned. On an error, if the error is retriable and attempts are left, the caller sleeps a random time up to base times two to the attempt number, then calls again. Otherwise it fails fast or degrades.">
    <defs><marker id="a2204-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="40" width="180" height="56" rx="8" /><text x="90" y="59">call with</text><text x="90" y="81">a timeout</text></g>
    <g class="node node--call"><rect x="250" y="40" width="200" height="56" rx="8" /><text x="350" y="59">retriable and</text><text x="350" y="81">attempts left?</text></g>
    <g class="node node--proc"><rect x="520" y="40" width="220" height="56" rx="8" /><text x="630" y="59">sleep random</text><text x="630" y="81">0 to base x 2^n</text></g>
    <g class="node node--ok"><rect x="0" y="140" width="180" height="56" rx="8" /><text x="90" y="159">success</text><text x="90" y="181">return result</text></g>
    <g class="node node--muted"><rect x="250" y="140" width="200" height="56" rx="8" /><text x="350" y="159">fail fast or</text><text x="350" y="181">degrade</text></g>
    <path class="edge" d="M180 68H248" marker-end="url(#a2204-arrow)" />
    <text class="edge-label" x="214" y="58">error</text>
    <path class="edge" d="M450 68H518" marker-end="url(#a2204-arrow)" />
    <text class="edge-label" x="484" y="58">yes</text>
    <path class="edge" d="M630 40V10H90V38" marker-end="url(#a2204-arrow)" />
    <text class="edge-label" x="360" y="28">try again</text>
    <path class="edge" d="M90 96V138" marker-end="url(#a2204-arrow)" />
    <text class="edge-label" x="112" y="122">ok</text>
    <path class="edge" d="M350 96V138" marker-end="url(#a2204-arrow)" />
    <text class="edge-label" x="376" y="122">no</text>
  </svg>
  <figcaption>The wait is random between zero and a growing, capped ceiling; the loop ends after a fixed number of attempts</figcaption>
</figure>

For calls to AWS, do not write this yourself. The SDKs and the CLI retry with exponential backoff by default, and [Errors & retries]({{ site.baseurl }}{% link _aws/02-07-errors-and-retries.md %}) shows how to tune them. For other calls, such as a payment or shipping API, a short helper does the job:

```python
import random
import time


def call_with_retries(func, retriable, attempts=4, base=0.2, cap=5.0):
    for attempt in range(attempts):
        try:
            return func()
        except retriable:
            if attempt == attempts - 1:
                raise
            time.sleep(random.uniform(0, min(cap, base * 2 ** attempt)))
```

```python
import urllib.request


def fetch_quote():
    url = "https://rates.example.com/v1/quote"
    with urllib.request.urlopen(url, timeout=3) as resp:
        return resp.read()


body = call_with_retries(fetch_quote, (TimeoutError, ConnectionError))
```

Rules that keep retries from becoming the outage:

| Rule | Why |
|---|---|
| Retry only errors that can pass (timeouts, `429`, `503`), never `403` or a validation error | a permission or configuration error will fail the same way every time |
| Retry only operations that are **idempotent**, or give them an idempotency key | a repeated charge or order is worse than a failed one |
| Retry in **one layer** of the stack | three layers with three attempts each make 27 calls for one user click |
| Alert on repeated failures, do not hide them behind success | a retry that works still shows a sick dependency |
| Test the retry path | an assumed built-in retry that does not exist is a common surprise |

An SQS queue is another way to retry: a message that failed is received again later, and after a set number of tries it goes to a dead-letter queue. [Dead letters]({{ site.baseurl }}{% link _aws/17-03-dead-letters.md %}) covers it, including why handlers must tolerate duplicates.

## Throttling and bounded queues

**Throttling** means refusing extra demand quickly so that accepted work still succeeds. A typical rule is a token bucket: each request takes a token, tokens refill at a steady rate, and an empty bucket gets a `429` with a hint to retry later.

- Put limits **at the edge** and **per caller** (per API key, per IP address), so one noisy client cannot use up everyone's share. API Gateway has usage plans ([API Gateway]({{ site.baseurl }}{% link _aws/12-09-api-gateway.md %})); a WAF rate-based rule does it per IP (Keys, secrets & threats section).
- Load test the limits, and size the backend to the limit you set. A limit above what the backend can serve protects nothing.
- Cap the **concurrency** of workers that scale with a queue, for example a function's reserved concurrency ([Concurrency]({{ site.baseurl }}{% link _aws/12-05-concurrency.md %})), or they flatten the database behind them.

Queues smooth bursts, but only if you bound them:

| Practice | Reason |
|---|---|
| Alarm on the **age of the oldest message**, not only on depth | age is the delay your customers feel |
| Alarm on the dead-letter queue | messages there are failures nobody is looking at |
| Drop or skip work nobody needs any more | processing a request whose client gave up wastes capacity |
| Do not expose the queue to clients | give them an API that puts work into it |
| Separate queues for slow and fast work | one slow kind should not delay the quick ones |

## Degrade on purpose

Name the **core function**, then decide what each dependency failure does to it. This is as much a business question as a technical one: for payments, being correct matters more than being available; for a product page, showing something beats showing an error.

| If this is down | The shop still | Mechanism |
|---|---|---|
| cache | serves pages, slower | cache-aside falls back to the database; cap its connections so the fallback does not flatten it ([Using the cache]({{ site.baseurl }}{% link _aws/16-06-using-the-cache.md %})) |
| recommendations | shows the page without that block | a short timeout and an empty default |
| image bucket or CDN | shows names and prices | placeholder image |
| order worker | accepts orders; they wait in the queue | SQS buffers, alarm on message age |
| payment provider | lets people browse and fill the cart | clear error at pay time; no half-paid orders |
| parameter store | runs with defaults baked into the image | cached last-good values |

A **circuit breaker** is the automatic form: after enough timeouts, stop calling for a while and use the fallback, then probe again. The general principle is in the Secure & Reliable Systems course, [Degrading gracefully]({{ site.baseurl }}{% link _srs/08-02-degrading-gracefully.md %}).

## Emergency levers

An **emergency lever** is a fast, tested switch that disables, throttles or changes a non-critical part when the system is struggling. It is different from a deploy: it takes seconds and needs no build.

- Decide the **trigger** in advance (queue age over 10 minutes, error rate over 5%), not during the incident.
- Keep the switch in a place that works when things are bad, such as a Parameter Store value the app re-reads every minute ([Parameter Store]({{ site.baseurl }}{% link _aws/10-08-parameter-store.md %})).
- **Exercise it** on a normal Tuesday, in a game day, or it will not work when needed.

> **Note:** Constant work is a cousin of these habits. A job that does the same amount of work every minute, whatever the input, has no surge to fail under. Prefer it where it is cheap.

> **Key idea:** Bound every call with a timeout, retry only safe operations with capped backoff and jitter in one layer, refuse excess load early, and write down what the shop does without each dependency, with a lever to switch it off.
