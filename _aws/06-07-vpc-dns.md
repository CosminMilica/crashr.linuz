---
title: "VPC DNS"
order: 7
level: vpc
summary: "The Amazon DNS resolver at the .2 address, the two VPC DNS attributes and what depends on them, DHCP option sets, hostnames, and the 1,024 packets-per-second limit that causes mysterious lookup failures."
topics: ["Route 53 Resolver", "enableDnsSupport", "DHCP options", "DNS limit"]
takeaways:
  - "Every VPC has a resolver at the VPC base address plus 2, also at `169.254.169.253`; it cannot be filtered by security groups or ACLs."
  - "`enableDnsSupport` defaults to `true`; `enableDnsHostnames` defaults to `false` except in the default VPC."
  - "Private hosted zones and private DNS for interface endpoints need both attributes set to `true`."
  - "Each network interface may send at most 1,024 packets per second to DNS, metadata and time services combined; the limit cannot be raised."
  - "A custom DHCP option set replaces the resolver for your instances; then your own servers must answer."
---

## The resolver every VPC has

A VPC comes with a DNS resolver, the **Route 53 Resolver**, also called the Amazon DNS server or `AmazonProvidedDNS`. It is built into every AZ, and instances reach it at one of three addresses:

| Address | Where it comes from |
|---|---|
| VPC base address plus 2, e.g. `10.20.0.2` | the first IPv4 block of the VPC (this is the reserved `.2` of the subnets) |
| `169.254.169.253` | a fixed link-local address, the same in every VPC |
| `fd00:ec2::253` | the IPv6 link-local equivalent |

Queries to it travel privately and never appear on the network. You **cannot filter them** with security groups or network ACLs, so there is no firewall rule to open for DNS. The resolver is **recursive only** and answers three kinds of question:

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="An instance in the VPC sends DNS queries to the Route 53 Resolver at the VPC base address plus 2. The resolver answers three kinds of names: AWS-provided private hostnames of instances, names in Route 53 private hosted zones attached to the VPC, and public names, which it resolves recursively on the internet.">
    <defs><marker id="a0607-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="62" width="160" height="56" rx="6" /><text x="80" y="82">instance</text><text x="80" y="104">10.20.16.5</text></g>
    <g class="node node--call"><rect x="240" y="62" width="200" height="56" rx="6" /><text x="340" y="82">Route 53 Resolver</text><text x="340" y="104">10.20.0.2</text></g>
    <g class="node node--ok"><rect x="540" y="10" width="216" height="44" rx="6" /><text x="648" y="32">AWS private names</text></g>
    <g class="node node--ok"><rect x="540" y="68" width="216" height="44" rx="6" /><text x="648" y="90">private hosted zone</text></g>
    <g class="node node--muted"><rect x="540" y="126" width="216" height="44" rx="6" /><text x="648" y="148">public DNS</text></g>
    <path class="edge" d="M160 90H240" marker-end="url(#a0607-arrow)" />
    <path class="edge" d="M440 80L540 34" marker-end="url(#a0607-arrow)" />
    <path class="edge" d="M440 90H540" marker-end="url(#a0607-arrow)" />
    <path class="edge" d="M440 100L540 148" marker-end="url(#a0607-arrow)" />
    <text class="edge-label" x="200" y="52">query</text>
  </svg>
  <figcaption>One resolver, three kinds of answer; the first two exist only inside your VPCs</figcaption>
</figure>

- **AWS-provided private names** of your instances, which resolve to their private IPv4 address.
- Names from **Route 53 private hosted zones** attached to the VPC (the DNS & load balancing section builds them): `db.shop.internal` for the database, say.
- **Public names**, resolved on the internet like any resolver would.

For how a Linux host uses a resolver (stub, search list, `/etc/resolv.conf`) see [Ping & DNS]({{ site.baseurl }}{% link _modules/09-08-ping-and-dns.md %}) in the Linux course.

## The two VPC attributes

Two settings on the VPC control everything above.

| Attribute | Default | What it does |
|---|---|---|
| `enableDnsSupport` | `true` | the Amazon DNS server answers queries |
| `enableDnsHostnames` | `false` (`true` in the default VPC) | instances with a public IPv4 address get a public DNS name |

With both `true`: instances with a public address get a public hostname, and the resolver resolves Amazon-provided private hostnames. If either is `false`, neither happens, and instances get custom private hostnames only if a custom domain is in the DHCP options.

**Set both to `true` whenever you use** custom domain names in a Route 53 private hosted zone, or private DNS for an interface endpoint (Securing & connecting VPCs section). A VPC created by script keeps `enableDnsHostnames` at `false` unless you set it.

```
aws ec2 modify-vpc-attribute --vpc-id vpc-0abc123def456789a --enable-dns-hostnames
aws ec2 describe-vpc-attribute --vpc-id vpc-0abc123def456789a --attribute enableDnsHostnames
aws ec2 describe-vpc-attribute --vpc-id vpc-0abc123def456789a --attribute enableDnsSupport
```

An instance with a public address gets two names. The **public DNS name** resolves to the public IP from outside the VPC, and to the **private IP from inside it**, so instances can use public names without hairpinning through the internet gateway. Over a peering connection that only works if you enable DNS resolution on the peering connection.

## DHCP option sets

How an instance learns which DNS server to use is **DHCP**. Every VPC has a **DHCP option set** attached, with these settings:

| Option | Default | Notes |
|---|---|---|
| domain name servers | `AmazonProvidedDNS` | the resolver above |
| domain name | set by AWS | the suffix clients use for short names |
| NTP servers | not used; instances use the Amazon Time Sync Service | |
| IPv6 preferred lease time | 140 seconds | raise it for long-lived IPv6 hosts |

You may create a **custom option set** (for example to point at your own DNS servers, for a hybrid setup) and attach it to a VPC. Rules:

- a VPC has exactly one option set; one set can serve many VPCs;
- you cannot edit a set: create a new one and associate it;
- with no set at all, Nitro instances still get `169.254.169.253`, while Xen instances get no DNS and therefore no internet;
- when you replace `AmazonProvidedDNS` with your own servers, **those servers** must resolve everything, including Route 53 private zones and AWS names. Route 53 Resolver endpoints are the AWS way to forward queries between your own servers and the VPC resolver.

## The 1,024 packets per second limit

Every network interface can send at most **1,024 packets per second** in total to the services that live on link-local addresses: the DNS resolver, the instance metadata service, the Amazon Time Sync Service and Windows licensing. The limit cannot be raised. If you exceed it, the resolver drops the traffic.

The symptoms look like network faults: intermittent `Temporary failure in name resolution`, slow requests that wait for a DNS timeout, only on busy hosts. Typical causes:

| Cause | Fix |
|---|---|
| an application that does a lookup per request and no caching | cache in the app or HTTP client; reuse connections |
| many containers or pods on one host sharing its single interface | a node-local DNS cache; [Cluster DNS]({{ site.baseurl }}{% link _k8s/12-04-cluster-dns.md %}) in the Kubernetes course explains how pods resolve names |
| lookups with long search lists (each name tried with several suffixes) | use fully qualified names ending with a dot, or trim the search list |
| heavy IMDS polling from agents | cache credentials; the SDKs already do |

The quota is per interface, so spreading traffic across more hosts helps; "DNS quotas" in the docs also warn that the number of queries per second the resolver handles depends on the query and response type. On a Linux instance, the ENA driver counter `linklocal_allowance_exceeded` (from `ethtool -S eth0`) counts packets dropped by this limit.

> **Note:** Check the name before you suspect the network. From an instance, `getent hosts db.shop.internal` goes through the same path as your application; `dig @169.254.169.253 db.shop.internal` asks the VPC resolver directly and shows who answers.

> **Key idea:** The VPC resolver at the base address plus 2 answers private, private-zone and public names for free, as long as both DNS attributes are on; its one real limit is 1,024 packets per second per interface, so cache lookups before you blame the network.
