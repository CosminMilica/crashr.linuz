---
title: "Network & time"
order: 8
level: functions
summary: "Carve address ranges with cidrsubnet and cidrsubnets, and handle timestamps with formatdate, timeadd and timecmp."
topics: ["cidrsubnets", "cidrhost", "formatdate", "timeadd"]
takeaways:
  - "`cidrsubnet(\"10.0.0.0/16\", 8, 2)` adds 8 bits to the prefix and picks subnet number 2, giving `10.0.2.0/24`."
  - "`cidrsubnets` allocates differently sized subnets back to back; never change a deployed argument, only append new ones."
  - "`zipmap(names, cidrsubnets(...))` gives a map ready for `for_each`."
  - "Times are RFC 3339 strings and durations have no day unit, so two days are `\"48h\"`."
  - "`timestamp()` shows a diff on every plan; use `plantimestamp()` for checks or `time_static` for a fixed creation time."
---

## Carving a network

A VPC or virtual network has one big range, and you split it into subnets. Doing that by hand means binary arithmetic and typos. The CIDR functions do it, and they work for IPv4 and IPv6.

| Function | Gives | Example | Result |
|---|---|---|---|
| `cidrsubnet(prefix, newbits, netnum)` | one subnet | `cidrsubnet("10.0.0.0/16", 8, 2)` | `"10.0.2.0/24"` |
| `cidrsubnets(prefix, newbits...)` | several, one after another | `cidrsubnets("10.0.0.0/16", 4, 4, 8, 8)` | four ranges |
| `cidrhost(prefix, hostnum)` | one address inside a range | `cidrhost("10.0.1.0/24", 5)` | `"10.0.1.5"` |
| `cidrnetmask(prefix)` | the netmask, IPv4 only | `cidrnetmask("10.0.0.0/20")` | `"255.255.240.0"` |

`newbits` is how many bits you add to the prefix: a `/16` plus 8 new bits is a `/24`. `netnum` picks which of the resulting subnets you want, counting from 0. A `netnum` that does not fit in `newbits` is an error: `cidrsubnet("10.0.0.0/16", 8, 300)` fails because 8 bits hold only 0 to 255.

`cidrhost` takes a negative `hostnum` to count from the end: `cidrhost("10.0.1.0/24", -2)` is `"10.0.1.254"`.

## `cidrsubnets`: a whole plan in one call

`cidrsubnets` is the better tool when subnets differ in size, because it allocates them in order, back to back, with no numbers to maintain.

```
> cidrsubnets("10.0.0.0/16", 4, 4, 8, 8)
["10.0.0.0/20", "10.0.16.0/20", "10.0.32.0/24", "10.0.33.0/24"]
```

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 140" role="img" aria-label="The address range 10.0.0.0/16 shown as a row of blocks, split by cidrsubnets with the arguments 4, 4, 8, 8. The first two blocks are /20 ranges starting at 10.0.0.0 and 10.0.16.0. The next two are /24 ranges, 10.0.32.0 and 10.0.33.0. The rest of the /16 is still free and available for appending more arguments later.">
    <g class="node node--muted"><rect x="1" y="6" width="698" height="36" rx="8" /><text x="350" y="24">10.0.0.0/16</text></g>
    <g class="node node--proc"><rect x="1" y="60" width="170" height="40" rx="8" /><text x="86" y="80">/20 first</text></g>
    <g class="node node--proc"><rect x="177" y="60" width="170" height="40" rx="8" /><text x="262" y="80">/20 second</text></g>
    <g class="node node--ok"><rect x="353" y="60" width="86" height="40" rx="8" /><text x="396" y="80">/24</text></g>
    <g class="node node--ok"><rect x="445" y="60" width="86" height="40" rx="8" /><text x="488" y="80">/24</text></g>
    <g class="node node--muted"><rect x="537" y="60" width="162" height="40" rx="8" /><text x="618" y="80">free</text></g>
    <text class="edge-label" x="86" y="124">10.0.0.0</text>
    <text class="edge-label" x="262" y="124">10.0.16.0</text>
    <text class="edge-label" x="396" y="124">10.0.32.0</text>
    <text class="edge-label" x="488" y="124">10.0.33.0</text>
  </svg>
  <figcaption>Each newbits argument takes the next free block of that size; the sizes are not to scale</figcaption>
</figure>

Two rules for stable addresses. **Never change an argument that is already deployed**, because every later range moves. **Append** new arguments at the end instead.

## Recipe: named subnets from a list

Pair the result with names using `zipmap`, and you have a map ready for `for_each`:

```hcl
variable "vpc_cidr" {
  type    = string
  default = "10.0.0.0/16"
}

locals {
  names   = ["public-a", "public-b", "private-a", "private-b"]
  ranges  = cidrsubnets(var.vpc_cidr, 8, 8, 4, 4)
  subnets = zipmap(local.names, local.ranges)
}

resource "terraform_data" "subnet" {
  for_each = local.subnets
  input    = each.value
}
```

`local.subnets` is `{ public-a = "10.0.0.0/24", public-b = "10.0.1.0/24", private-a = "10.0.16.0/20", private-b = "10.0.32.0/20" }`. A new subnet is a new name at the end of `names` plus a new number at the end of the `cidrsubnets` call.

## Timestamps

Terraform keeps times as strings in RFC 3339 form, such as `2026-12-22T10:00:00Z`. Four functions work with them.

| Function | Does | Example | Result |
|---|---|---|---|
| `formatdate(spec, ts)` | reformat | `formatdate("YYYY-MM-DD", "2026-12-22T10:00:00Z")` | `"2026-12-22"` |
| `timeadd(ts, duration)` | add or subtract | `timeadd("2026-12-22T10:00:00Z", "48h")` | `"2026-12-24T10:00:00Z"` |
| `timecmp(a, b)` | compare | `timecmp("2026-12-22T10:00:00Z", "2026-12-23T10:00:00Z")` | `-1` |
| `timestamp()` | now | `timestamp()` | unknown until apply |

A duration is a number with a unit: `ns`, `us`, `ms`, `s`, `m`, `h`. There is no day unit, so two days are `"48h"`. A leading minus subtracts: `"-30m"`. `timecmp` returns `-1`, `0` or `1`, and it compares the instants, so `10:00Z` and `11:00+01:00` are equal (`0`).

`formatdate` builds the output from these sequences:

| Sequence | Meaning | Sequence | Meaning |
|---|---|---|---|
| `YYYY` | four-digit year | `hh` | hour, 24-hour clock |
| `MM` | month number | `mm` | minute |
| `MMM` | month, three letters | `ss` | second |
| `DD` | day of month | `ZZZ` | zone name or offset |
| `EEE` | weekday, three letters | `'text'` | literal text in single quotes |

```
> formatdate("YYYYMMDD'T'hhmmss", "2026-12-22T10:00:00Z")
"20261222T100000"
> formatdate("EEE, DD MMM YYYY hh:mm:ss ZZZ", "2026-12-22T10:00:00Z")
"Tue, 22 Dec 2026 10:00:00 UTC"
```

Month and weekday names are always English, so use `formatdate` for machine formats (backup names, tags, HTTP dates), not for text read by people.

## The "now" problem

`timestamp()` changes every second, and Terraform cannot know it at plan time. Used in a resource argument, it shows a diff on every plan. Choose by what you need:

| You need | Use |
|---|---|
| the time at the start of the plan, for a check | `plantimestamp()`, stable within one plan |
| a time fixed when a resource is first created | `time_static` from the time provider (the Providers section) |
| a time offset such as "expires in 30 days" | `time_offset` or `timeadd` with a stored base time |
| only on creation, with `timestamp()` | add the argument to `ignore_changes` in `lifecycle` |

`plantimestamp()` suits checks that compare against data returned by a provider, for example whether a certificate expires soon:

```hcl
check "certificate_not_expired" {
  data "tls_certificate" "site" {
    url = "https://example.com"
  }

  assert {
    condition     = timecmp(plantimestamp(), data.tls_certificate.site.certificates[0].not_after) < 0
    error_message = "The certificate has expired."
  }
}
```

It is available from Terraform 1.5, and is not usable in the console. Do not store it in a resource argument: in a refresh-only plan the value is recomputed but not written to resources.

> **Key idea:** Let `cidrsubnets` allocate your address plan in one ordered call and only ever append to it; keep times as RFC 3339 strings, and pick `plantimestamp` or a time-provider resource instead of `timestamp()` when a value must stay stable.
