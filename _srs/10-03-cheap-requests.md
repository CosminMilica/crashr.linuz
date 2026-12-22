---
title: "Cheap requests"
order: 3
level: denial-of-service
summary: "Design the service so each request costs little: caching, fewer requests, small responses, and limits on the expensive endpoints."
topics: ["caching", "rate limiting", "request cost", "egress"]
takeaways:
  - "Lower cost per request and an attacker must buy far more traffic, so fast and cheap also means hard to knock over."
  - "Even a home page cached for a few seconds turns a flood of identical requests into one backend call per interval."
  - "Attackers can fill your outbound bandwidth too, so shrink responses and limit big downloads."
  - "Rate limit by logged-in user or API token where you can; an IP address may be a whole office or a botnet."
  - "Do the cheap check before the costly work, cap page, export and batch sizes, and limit fan-out."
---

## Cost per request is a security property

An attack that cannot raise your **cost per request** has to buy a lot more traffic. So the same changes that make a service fast and cheap also make it harder to knock over. Four habits do most of the work.

| Habit | Why it helps | How |
|---|---|---|
| serve repeats from a cache | a request answered at the edge never touches your backend | `Cache-Control` headers, a CDN or caching proxy in front |
| need fewer requests per page | every request costs server time; fewer real requests also makes bots easier to spot | bundle assets, use HTTP/2 or HTTP/3 multiplexing, inline small icons |
| send smaller responses | attackers can also fill your **outbound** bandwidth by asking for big files | resize images, compress, rate limit or deprioritise unavoidably large downloads |
| bound the expensive endpoints | search, export, report and login endpoints cost most per call | limits per client, query cost limits, authenticate before the costly part |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="A client request first reaches an edge cache. A hit is answered there at almost no cost. A miss goes to the application, where a per-client rate limit applies, and then to the database. Each step inward costs more.">
    <defs><marker id="dos3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 30H199" marker-end="url(#dos3-head)" />
    <path class="edge" d="M341 30H399" marker-end="url(#dos3-head)" />
    <path class="edge" d="M541 30H599" marker-end="url(#dos3-head)" />
    <path class="edge" d="M270 52V108" marker-end="url(#dos3-head)" />
    <text class="edge-label" x="170" y="20">in</text>
    <text class="edge-label" x="370" y="20">miss</text>
    <text class="edge-label" x="570" y="20">ok</text>
    <text class="edge-label" x="310" y="84" style="text-anchor:start">hit: nearly free</text>
    <g class="node node--muted"><rect x="1" y="10" width="140" height="40" rx="8" /><text x="71" y="30">client</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="140" height="40" rx="8" /><text x="271" y="30">edge cache</text></g>
    <g class="node node--proc"><rect x="401" y="10" width="140" height="40" rx="8" /><text x="471" y="30">app + limit</text></g>
    <g class="node node--call"><rect x="601" y="10" width="138" height="40" rx="8" /><text x="670" y="30">database</text></g>
    <g class="node node--ok"><rect x="201" y="110" width="140" height="40" rx="8" /><text x="271" y="130">served</text></g>
  </svg>
  <figcaption>The cheaper the layer that answers, the less an attack can cost you</figcaption>
</figure>

## Cache and limit in practice

Static assets get a long lifetime. Even a home page can be cached for a few seconds, which turns a flood of identical requests into one backend call per interval:

```
Cache-Control: public, max-age=3600       # static assets
Cache-Control: public, max-age=5, stale-while-revalidate=30   # busy home page
```

For a per-client limit, a reverse proxy is the usual place. This nginx configuration allows 10 requests per second per client address with a burst of 20 and answers the rest with `429 Too Many Requests` (tested: 60 simultaneous requests gave 21 answers and 39 rejections):

```nginx
limit_req_zone $binary_remote_addr zone=perip:10m rate=10r/s;
limit_req_status 429;

server {
  location = /search {
    limit_req zone=perip burst=20 nodelay;
    proxy_pass http://app;
  }
}
```

> **Note:** an address is a poor identity. Many users share one address behind a company or mobile network, and a botnet has thousands. Prefer the key of a **logged-in user or API token** where you have one, and use the address as the fallback. The next lessons cover what to do about false positives.

## Make the expensive path hard to reach

- Put the **cheap check before the costly work**: validate the request, check the token, then run the query.
- Cap what a client can ask for: page size, query depth, export size, upload size, number of items per batch call.
- Give heavy endpoints their own, smaller limit and, where possible, run them on separate workers so they cannot starve the rest.
- Treat anything that fans out (one request that triggers dozens of backend calls) as expensive, and limit the fan-out.

> **Key idea:** make the common request cheap to answer (cache it, shrink it, avoid repeating it) and cap what a client can ask for on the expensive paths. Every unit of cost you remove per request is a unit of attack the adversary has to buy back.
