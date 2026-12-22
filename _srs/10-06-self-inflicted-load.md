---
title: "Self-inflicted load"
order: 6
level: denial-of-service
summary: "Traffic spikes with no attacker: synchronised users, retry storms, backoff with jitter, retry budgets, and what to do when you do not control the client."
topics: ["retries", "exponential backoff", "jitter", "thundering herd"]
takeaways:
  - "Before hunting an adversary, check whether the surge is your own synchronised users or misbehaving clients."
  - "If requests come from the browsers and places you expect and look like real actions, suspect your own product first."
  - "Retry with exponential backoff, full jitter and a cap on attempts, so clients do not return together in waves."
  - "Retries multiply across layers: three layers retrying three times can mean 27 attempts per click."
  - "Retry at one layer, use a retry budget and circuit breakers, and honour `Retry-After`."
---

## Not every flood is an attack

In the middle of an outage it is natural to hunt for an adversary. Often there is none, and treating a self-inflicted surge as an attack wastes the first hour. Two common sources:

**Synchronised users.** People normally behave independently, so demand averages out. An outside event makes them act together: a nighttime earthquake, a televised quiz, a sale or a push notification sent to all phones, a cron job on every client at `:00`. One famous case was a search service seeing odd bursts of requests that all began with the same few letters, from the expected browsers in one country. It looked like a botnet; it was viewers playing along with a TV game show. The fix was a product change (suggest completions while typing), not a filter.

**Misbehaving clients.** A client that gets an error and retries immediately, in a loop, turns one failure into a flood. When many clients do it, the extra load keeps the service down and recovery becomes hard.

> **Note:** a quick test: do the requests come from the browsers and places you expect, and do they look like real user actions? If so, suspect your own product or your own clients before a botnet.

## Retry with backoff and jitter

Every client that retries should do three things:

1. **Back off exponentially**: wait longer after each failure (for example double the wait).
2. **Add jitter**: wait a *random* time, not the exact computed one. Without it, an outage synchronises all clients and they return together in waves.
3. **Stop**: cap the number of attempts and the total time.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 250" role="img" aria-label="Two bar charts of requests per second against time after an outage starts. Left, without jitter: 10,000 clients retry in synchronised waves at seconds 0, 2, 6 and 14, far above the server's capacity line. Right, with full jitter: the same clients spread out; the load is high at the start, then falls steadily and dies away.">
    <text class="edge-label" x="190" y="16">no jitter</text>
    <text class="edge-label" x="556" y="16">full jitter</text>
    <g class="node node--call">
      <rect x="10" y="30" width="16" height="170" rx="2" /><rect x="54" y="30" width="16" height="170" rx="2" /><rect x="142" y="30" width="16" height="170" rx="2" /><rect x="318" y="55" width="16" height="145" rx="2" />
    </g>
    <g class="node node--proc">
      <rect x="376" y="30" width="16" height="170" rx="2" /><rect x="398" y="115" width="16" height="85" rx="2" /><rect x="420" y="94" width="16" height="106" rx="2" /><rect x="442" y="154" width="16" height="46" rx="2" /><rect x="464" y="149" width="16" height="51" rx="2" /><rect x="486" y="143" width="16" height="57" rx="2" /><rect x="508" y="162" width="16" height="38" rx="2" /><rect x="530" y="181" width="16" height="19" rx="2" /><rect x="552" y="180" width="16" height="20" rx="2" /><rect x="574" y="183" width="16" height="17" rx="2" /><rect x="596" y="182" width="16" height="18" rx="2" /><rect x="618" y="184" width="16" height="16" rx="2" /><rect x="640" y="190" width="16" height="10" rx="2" /><rect x="662" y="195" width="16" height="5" rx="2" /><rect x="684" y="197" width="16" height="3" rx="2" />
    </g>
    <path class="edge" style="stroke-dasharray:6 5" d="M0 174H358" />
    <path class="edge" style="stroke-dasharray:6 5" d="M366 174H744" />
    <path class="edge" d="M0 201H358" />
    <path class="edge" d="M366 201H744" />
    <text class="edge-label" x="190" y="224">seconds after the outage starts, 0 to 14</text>
    <text class="edge-label" x="556" y="224">seconds after the outage starts, 0 to 14</text>
    <text class="edge-label" x="236" y="166">capacity</text>
  </svg>
  <figcaption>Toy simulation: 10,000 clients, a server that handles 1,500 requests per second and is back at second 5. The dashed line is capacity</figcaption>
</figure>

A common, safe form is "full jitter": wait a random time between zero and the current backoff ceiling.

```python
import random, time

def call_with_retries(fn, attempts=5, base=0.5, cap=30.0):
    for n in range(attempts):
        try:
            return fn()
        except TransientError:
            if n == attempts - 1:
                raise
            time.sleep(random.uniform(0, min(cap, base * 2 ** n)))
```

Retries also **multiply**: if a request passes through three layers that each retry three times, the bottom service sees up to 27 attempts for one user click. Defences that scale:

| Mechanism | What it does |
|---|---|
| retry only at one layer | usually the edge or the client, never every hop |
| **retry budget** | allow retries only as a fraction of normal traffic (for example 10 percent), so retries cannot double the load; gRPC retry throttling and Envoy's retry budgets work this way |
| **circuit breaker** | stop calling a dependency that keeps failing, and probe it occasionally |
| **`Retry-After`** | the server tells clients when to come back; clients must honour it |
| idempotency keys | make retrying a write safe |

## When you don't control the client

You cannot fix clients you did not write. Authoritative DNS servers are the textbook case: after an outage, resolvers around the world retry together, and the load can reach about 30 times normal. That can look like a DDoS and hide the real cause.

What works is to **serve the largest share of requests the server can take without tipping over**, and throttle the rest in front of it. Every answer lets one client leave its retry loop, so the surge drains by itself. The same idea applies to mobile apps in the field: ship a server-controlled kill switch and a backoff setting in config, so you can slow old clients without an app release.

> **Key idea:** before fighting an adversary, check whether the surge is your own users or your own clients. Make every client retry with exponential backoff, jitter and a limit, cap retries with a budget, and when you cannot change the client, serve as many requests as you can so the loops end.
