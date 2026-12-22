---
title: "Cluster DNS"
order: 4
level: services
summary: "How a Pod finds a Service by name: the DNS name layout, the search list in resolv.conf, record types, Pod DNS records, dnsPolicy and dnsConfig, and the Service environment variables."
topics: ["DNS", "resolv.conf", "dnsPolicy", "SRV"]
takeaways:
  - "Every Service gets the name `service.namespace.svc.cluster-domain`, with an A record that points to its cluster IP."
  - "A bare name finds only Services in the Pod own namespace; use `name.namespace` to reach another namespace."
  - "`ndots:5` makes names with fewer than five dots try every search suffix first; a trailing dot skips the search list."
  - "`dnsPolicy` defaults to `ClusterFirst`; `Default` means the node resolver, and `hostNetwork` Pods need `ClusterFirstWithHostNet`."
  - "Service environment variables exist only for Services created before the Pod started, so prefer DNS."
---

## Names instead of addresses

The cluster runs a DNS server (CoreDNS in most clusters) as an add-on. It watches the API and creates records for Services. The kubelet writes the address of that server and a search list into the `/etc/resolv.conf` of every Pod, so a container can look up a Service by its name.

A normal Service gets an **A** record (and an **AAAA** record for IPv6) that points to its cluster IP:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>api</code><small>Service</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--2"><code>shop</code><small>namespace</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--3"><code>svc</code><small>fixed</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--4"><code>cluster.local</code><small>cluster domain</small></span>
  </div>
  <figcaption>The full name of the Service api in the namespace shop (the cluster domain is cluster.local unless the cluster was built with another one)</figcaption>
</figure>

You rarely type the whole name. The search list in `/etc/resolv.conf` completes it.

## Short names and the search list

The kubelet generates a file like this for a Pod in the namespace `shop`:

```
nameserver 10.32.0.10
search shop.svc.cluster.local svc.cluster.local cluster.local
options ndots:5
```

The resolver tries a short name with each `search` suffix in turn until one answers. A query for `api` becomes `api.shop.svc.cluster.local`, which exists, so it works. The same query from a Pod in the namespace `test` becomes `api.test.svc.cluster.local`, which does not exist: a bare name only finds Services in the **Pod's own namespace**.

| A Pod in `test` asks for | Expands to | Result |
|---|---|---|
| `data` | `data.test.svc.cluster.local` | nothing, unless `test` has a Service `data` |
| `data.prod` | `data.prod.svc.cluster.local` | the Service `data` in `prod` |
| `data.prod.svc.cluster.local` | itself | the same Service, with no guessing |

Use the short name for Services in your own namespace and `name.namespace` for the rest. (The namespaces themselves come from the Objects section.)

> **Note:** `ndots:5` means a name with fewer than five dots is first tried with every search suffix, and only afterwards as it is. So a lookup of `example.com` from a Pod first asks for `example.com.shop.svc.cluster.local` and two more names that fail. That is normal, but it adds queries. Ending the name with a dot (`example.com.`) skips the search list.

## Record types

| Record | Name | Gives |
|---|---|---|
| A / AAAA | `my-svc.my-ns.svc.cluster-domain` | the cluster IP of a normal Service; the Pod IPs of a headless one |
| SRV | `_port-name._protocol.my-svc.my-ns.svc.cluster-domain` | port number and host name, for every **named** port |
| CNAME | the name of an `ExternalName` Service | the external host name |
| A / AAAA | Pod records, below | a Pod IP |

An SRV query is how you find the port number as well as the address, for example `_http._tcp.api.shop` for the port named `http` of the Service `api`. For a headless Service it returns one answer per Pod.

The layout above is the only one you may rely on. Other names that happen to resolve are implementation details and can change without notice.

## Pod records

Pods have records too, but you will use them far less than Service records:

- A Pod can be reached as `172-17-0-3.default.pod.cluster.local` (its IP with dots turned into dashes). CoreDNS also answers for `172-17-0-3.api.shop.svc.cluster.local`, a record scoped to a Service the Pod belongs to.
- A Pod with `spec.hostname` and `spec.subdomain` gets a stable name when a **headless** Service named like the subdomain exists. That is the next lesson.

## dnsPolicy

`spec.dnsPolicy` chooses how the Pod's resolver is built:

| Value | Behaviour |
|---|---|
| `ClusterFirst` (**the default**) | names inside the cluster domain go to the cluster DNS; everything else is forwarded to the upstream servers that the DNS server is configured with |
| `Default` | the Pod inherits the resolver settings of the node. Despite the name, this is not the default |
| `ClusterFirstWithHostNet` | for Pods with `hostNetwork: true`; without it, such a Pod falls back to `Default` behaviour |
| `None` | ignore the cluster; everything comes from `dnsConfig` |

If you set `hostNetwork: true` and want to resolve Services, set `dnsPolicy: ClusterFirstWithHostNet`.

## dnsConfig

`spec.dnsConfig` adds to the settings that the policy produced. With `dnsPolicy: None` it is the only source, and then it must contain at least one name server.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: custom-dns
  namespace: shop
spec:
  containers:
    - name: test
      image: busybox:1.37
      command: ["sleep", "3600"]
  dnsPolicy: None
  dnsConfig:
    nameservers:
      - 192.0.2.1
    searches:
      - ns1.svc.cluster.local
      - my.dns.search.suffix
    options:
      - name: ndots
        value: "2"
      - name: edns0
```

| Field | Limit |
|---|---|
| `nameservers` | at most 3 addresses; merged with the ones from the policy, duplicates removed |
| `searches` | merged into the generated list; Kubernetes accepts up to 32 domains and 2048 characters in total |
| `options` | name and optional value, merged; a common use is lowering `ndots` for workloads that mostly call outside names |

The Pod above gets `nameserver 192.0.2.1`, a `search` line with both domains and `options ndots:2 edns0`.

> **Note:** some older container runtimes (containerd 1.5.5 and earlier, CRI-O 1.21 and earlier) have their own limit on search domains, and Pods with many of them can stay `Pending`.

## Environment variables, the older way

Besides DNS, the kubelet injects variables for each Service that exists **when the Pod starts**: `{NAME}_SERVICE_HOST` and `{NAME}_SERVICE_PORT`, with the name upper-cased and dashes turned into underscores. The Service `redis-primary` on port 6379 gives `REDIS_PRIMARY_SERVICE_HOST` and `REDIS_PRIMARY_SERVICE_PORT`, plus Docker-compatible variables such as `REDIS_PRIMARY_PORT=tcp://10.0.0.11:6379`.

The catch is the order. A Pod created **before** the Service never gets the variables. DNS has no such problem, which is why it is the better way. (The Containers section shows the variables in a container's environment.)

> **Key idea:** the cluster DNS gives every Service the name `service.namespace.svc.cluster-domain`; the search list lets you use the bare name inside your namespace and `name.namespace` from outside it, and `dnsPolicy` and `dnsConfig` tune the Pod's resolver.
