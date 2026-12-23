---
title: "CloudFront"
order: 9
level: dns-and-load-balancing
summary: "How CloudFront caches content at edge locations, distributions, origins and behaviors, locking an S3 bucket or an ALB so that only CloudFront can reach it, TTLs, invalidation, HTTPS and the Route 53 alias."
topics: ["CloudFront", "origin access control", "cache behavior", "invalidation"]
takeaways:
  - "CloudFront answers from an edge cache on a hit and goes to the origin only on a miss; the default TTL is 24 hours."
  - "A distribution has origins and ordered cache behaviors; the first path pattern that matches picks the behavior."
  - "Use origin access control so an S3 bucket serves only your distribution, and a secret header or a VPC origin to lock an ALB."
  - "Versioned file names beat invalidation; the first 1,000 invalidation paths a month are free and a wildcard counts as one path."
  - "A certificate for CloudFront must be in `us-east-1`; the DNS name is an alias to the distribution with zone ID `Z2FDTNDATAQYW2`."
---

## What it does

**Amazon CloudFront** is a content delivery network. You put it in front of an **origin** (an S3 bucket, or an ALB or other HTTP server) and viewers connect to the nearest **edge location** instead. If the edge holds the object, it answers at once: lower latency for the viewer and less load on the origin. Only a miss goes to the origin. For the shop it serves product images from S3 and can also front the API for TLS closer to the user, connection reuse and a place to add protections.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="A viewer sends a request to the nearest edge location. If the edge location has the object it answers. On a miss the request goes to a regional edge cache, which answers if it has the object. On a second miss the request goes to the origin, an S3 bucket or a load balancer, and the object is stored on the way back.">
    <defs><marker id="a0809-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="150" height="56" rx="8" /><text x="75" y="28">viewer</text></g>
    <g class="node node--ok"><rect x="280" y="0" width="200" height="56" rx="8" /><text x="380" y="28">edge location</text></g>
    <g class="node node--call"><rect x="280" y="112" width="200" height="56" rx="8" /><text x="380" y="140">regional cache</text></g>
    <g class="node node--proc"><rect x="590" y="112" width="150" height="56" rx="8" /><text x="665" y="132">origin</text><text x="665" y="152">S3 or ALB</text></g>
    <path class="edge" d="M150 28H280" marker-end="url(#a0809-arrow)" />
    <path class="edge" d="M380 56V112" marker-end="url(#a0809-arrow)" />
    <path class="edge" d="M480 140H590" marker-end="url(#a0809-arrow)" />
    <text class="edge-label" x="215" y="18">1 request</text>
    <text class="edge-label" x="428" y="90">2 miss</text>
    <text class="edge-label" x="535" y="130">3 miss</text>
    <text class="edge-label" x="614" y="28">hit: answered here</text>
    <text class="edge-label" x="140" y="146">hit: answered here</text>
  </svg>
  <figcaption>Each layer keeps what it fetched; regional edge caches are bigger, so an object stays close even when it is not popular enough for the edge</figcaption>
</figure>

Proxy methods (`PUT`, `POST`, `PATCH`, `OPTIONS`, `DELETE`) and dynamic requests go straight to the origin and skip the regional cache. CloudFront keeps persistent connections to the origin, so even uncached traffic can be faster.

## Distributions, origins, behaviors

You create a **distribution**, which has its own domain name like `d111111abcdef8.cloudfront.net`. It holds:

| Part | What it is |
|---|---|
| **Origin** | where the content really lives: an S3 bucket, an ALB or NLB, an EC2 host or any HTTP server, an API Gateway or Lambda function URL |
| **Cache behavior** | rules for a **path pattern**: which origin, which methods, the cache policy, whether to force HTTPS |
| **Default behavior** | the pattern `*`; it exists from the start and catches everything else |
| **Alternate domain names** | your own names (`img.shop.example.com`), which need a matching certificate |
| **Price class** | which edge locations may serve (fewer is cheaper) |
| **WAF web ACL** | optional protection at the edge (Security section) |
| **Default root object** | what `/` returns, for example `index.html` |

Behaviors are **ordered**: CloudFront compares the path with the patterns in the order listed and the first match wins. Query strings and cookies are not part of the match, and a pattern like `images/*.jpg` applies in sub-directories as well. A mis-ordered pair can give an unprotected path the rules of a protected one.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A distribution with three cache behaviors checked in order. The pattern slash images slash star uses the caching optimized policy and goes to the S3 images bucket origin through origin access control. The pattern slash api slash star uses the caching disabled policy and goes to the shop load balancer origin. The default pattern star goes to the same load balancer with a short cache time.">
    <defs><marker id="a0809-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="78" width="130" height="56" rx="8" /><text x="65" y="97">viewer</text><text x="65" y="119">request</text></g>
    <g class="node node--call"><rect x="190" y="0" width="250" height="52" rx="8" /><text x="315" y="26">1 /images/*</text></g>
    <g class="node node--call"><rect x="190" y="80" width="250" height="52" rx="8" /><text x="315" y="106">2 /api/*</text></g>
    <g class="node node--call"><rect x="190" y="160" width="250" height="52" rx="8" /><text x="315" y="186">3 default *</text></g>
    <g class="node node--ok"><rect x="540" y="0" width="200" height="52" rx="8" /><text x="640" y="26">S3 images</text></g>
    <g class="node node--proc"><rect x="540" y="112" width="200" height="52" rx="8" /><text x="640" y="138">shop ALB</text></g>
    <path class="edge" d="M130 96L190 30" marker-end="url(#a0809-arrow2)" />
    <path class="edge" d="M315 52V80" marker-end="url(#a0809-arrow2)" />
    <path class="edge" d="M315 132V160" marker-end="url(#a0809-arrow2)" />
    <path class="edge" d="M440 26H540" marker-end="url(#a0809-arrow2)" />
    <path class="edge" d="M440 106L540 132" marker-end="url(#a0809-arrow2)" />
    <path class="edge" d="M440 186L540 148" marker-end="url(#a0809-arrow2)" />
    <text class="edge-label" x="490" y="16">cache</text>
    <text class="edge-label" x="355" y="72">no match</text>
    <text class="edge-label" x="355" y="152">no match</text>
  </svg>
  <figcaption>Images are cached for a long time from S3, API calls pass through uncached, and everything else goes to the web tier</figcaption>
</figure>

## Caching

What stays in the cache and for how long is set by a **cache policy** on the behavior. It also defines the **cache key**: the parts of the request (query strings, headers, cookies) that make two requests different. Everything in the key splits the cache, so keep it small: forward only the query strings, headers and cookies that change the response. An **origin request policy** lets you send extra values to the origin without adding them to the key. Managed policies cover the common cases:

| Managed cache policy | Use it for |
|---|---|
| `CachingOptimized` | static files that change rarely: images, scripts, styles |
| `CachingDisabled` | APIs and anything that must reach the origin each time |
| `CachingOptimizedForUncompressedObjects` | the same, when the origin does not compress |

**TTL** per object comes from the origin's `Cache-Control: max-age` (or `s-maxage`, or `Expires`). The behavior's Minimum, Default and Maximum TTL bound it: the **default is 86,400 seconds (24 hours)** and applies only if the origin sends no header. Changing a TTL does not change objects already in the cache. `stale-while-revalidate` and `stale-if-error` let viewers get a slightly old copy while CloudFront refreshes it or while the origin is down.

To raise the **hit ratio**: set long `max-age` values, keep query strings in the same case and order, forward only needed cookies and headers, and consider **Origin Shield**, an extra cache layer in front of the origin so that one request per object reaches it.

### Updating cached files

| Way | How | Cost |
|---|---|---|
| **Versioned names** | `app.3f9c2e.js`, `/v42/logo.png`: a new name is a new object | free; users and browsers cannot hold the old one |
| **Invalidation** | ask CloudFront to drop paths such as `/index.html` or `/static/*` from all edge and regional caches | the first **1,000 paths per month** (all distributions of the account) are free; after that per path; a path with `*` counts as **one** |

The batch file is `{"Paths": {"Quantity": 2, "Items": ["/index.html", "/static/*"]}, "CallerReference": "deploy-2026-12-23-1"}`. Prefer versioned names for assets, and let HTML (which names the versions) have a short TTL or be invalidated at deploy. Invalidation takes a short time, and browsers and company proxies may still hold their own copy.

```
aws cloudfront create-invalidation --distribution-id E1ABC2DEF3GHIJ --invalidation-batch file://invalidation.json
aws cloudfront list-invalidations --distribution-id E1ABC2DEF3GHIJ --query "InvalidationList.Items[].[Id,Status]" --output table
```

## Locking the origin

CloudFront is only a safe front door if nobody can walk around it.

- **S3 origin: origin access control (OAC).** CloudFront signs its requests to S3, and the bucket policy lets only your distribution read. Use OAC, not the old origin access identity (OAI), which lacks support for newer Regions and SSE-KMS buckets. The bucket must be a normal bucket (not a website endpoint), keep Block Public Access on, and Object Ownership `Bucket owner enforced`. Choose the option to **always sign** requests; that is what also forces HTTPS to S3.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontRead",
      "Effect": "Allow",
      "Principal": { "Service": "cloudfront.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::shop-images-123456789012/*",
      "Condition": {
        "StringEquals": { "AWS:SourceArn": "arn:aws:cloudfront::123456789012:distribution/E1ABC2DEF3GHIJ" }
      }
    }
  ]
}
```

- **ALB origin, internet-facing.** CloudFront adds a **custom header** with a secret value to each origin request, and a listener rule on the ALB forwards only requests that carry it (all others get a fixed 403). Keep the header name and value secret, rotate it, and use HTTPS to the origin. You can also limit the balancer's security group to the AWS-managed **prefix list for CloudFront** addresses.
- **ALB, NLB or EC2 in a private subnet: VPC origins.** CloudFront reaches an internal balancer privately, so the origin has no public path at all. This is the cleanest answer.

The **origin protocol policy** is `HTTPS only`, `HTTP only` or `Match viewer`. Use `HTTPS only` for a balancer origin (S3 website endpoints only speak HTTP). Content that needs per-user access, such as paid downloads, can use **signed URLs or signed cookies**.

**Origin groups** give failover at the CDN layer: a primary and a secondary origin, and CloudFront retries the secondary when the primary returns the status codes you list (or cannot connect or times out). It applies only to `GET`, `HEAD` and `OPTIONS`. The shop can use two buckets in two Regions for images.

## HTTPS and your domain

Two TLS hops exist: viewer to CloudFront, and CloudFront to origin.

- **Viewer protocol policy** per behavior: `HTTP and HTTPS`, `Redirect HTTP to HTTPS` (a `301` for `GET` and `HEAD`, a `307` for other methods) or `HTTPS only`. Use the redirect.
- **Certificate.** An alternate domain name needs a certificate that covers it, from ACM in **`us-east-1`** (or imported there). One certificate per distribution. Serve it with **SNI** (recommended; all modern clients). A dedicated IP address per edge location for old clients without SNI costs extra every month.
- A minimum TLS protocol version (a security policy) can be set for viewers and for the origin connection.

Then point the name at the distribution with an alias:

```json
{
  "Comment": "img.shop.example.com to CloudFront",
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "img.shop.example.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "Z2FDTNDATAQYW2",
          "DNSName": "d111111abcdef8.cloudfront.net",
          "EvaluateTargetHealth": false
        }
      }
    }
  ]
}
```

The zone must be public, the record name must be one of the distribution's alternate domain names, and if the distribution has IPv6 turned on, add the same record with type `AAAA`. Evaluate Target Health is not allowed for CloudFront targets.

## Cost shape

CloudFront bills for data sent **out to viewers** and for **requests**, at rates that depend on the region of the viewers; a price class limits which edge locations may serve. Data from an AWS origin (S3, a load balancer, API Gateway) **to** CloudFront is free, so putting CloudFront in front of S3 often costs less than serving from S3 directly, and a high hit ratio cuts both origin load and bill. Invalidation beyond the free paths, dedicated-IP certificates and some add-ons cost extra.

Static website hosting from S3 through CloudFront is covered in the S3 section, and the WAF web ACL for the edge in the Security services section.

> **Key idea:** CloudFront serves from the nearest cache and calls the origin on a miss; give each path a behavior with a tight cache key, lock the origin so that only the distribution can reach it, ship assets under versioned names, and use a `us-east-1` certificate with an alias to the distribution.
