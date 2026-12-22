---
title: "Hostnames"
order: 3
level: pods
summary: "How a Pod gets its hostname and FQDN: the default, the hostname and subdomain fields, setHostnameAsFQDN, hostnameOverride and the 64-character limit."
topics: ["hostname", "subdomain", "setHostnameAsFQDN", "hostnameOverride"]
takeaways:
  - "By default a Pod hostname and FQDN are its `metadata.name`."
  - "`spec.hostname` and `spec.subdomain` change the name inside the Pod and the DNS records the cluster creates."
  - "`setHostnameAsFQDN: true` puts the full name in the hostname, and an FQDN over 64 characters keeps the Pod from starting."
  - "`hostnameOverride` changes only what the Pod sees, DNS records still come from `hostname` and `subdomain`."
  - "`hostnameOverride` cannot be combined with `hostNetwork` or `setHostnameAsFQDN`."
---

## The default

Inside a Pod, the hostname is the Pod's `metadata.name`, and so is its fully qualified domain name (FQDN). A Pod named `busybox-1` sees `busybox-1` from both `hostname` and `hostname --fqdn`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: busybox-1
spec:
  containers:
    - name: busybox
      image: busybox:1.37
      command:
        - sleep
        - "3600"
```

This is the name seen from inside the Pod. What other Pods can look up in DNS is a separate matter, set by Services and by the two fields below.

## hostname and subdomain

Two optional fields in the Pod spec change both the name inside the Pod and the DNS records the cluster creates for it:

| Field | Effect |
|---|---|
| `spec.hostname` | replaces `metadata.name` as the hostname seen from inside the Pod |
| `spec.subdomain` | puts the Pod in a subdomain of its namespace, which makes its FQDN longer |

When both are set, the cluster DNS server creates A and/or AAAA records for the Pod from them. (How these records are used is part of the Services section; a headless Service named like the subdomain is the usual partner.)

The FQDN is built from five parts, from left to right:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>db</code><small>hostname</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--2"><code>data</code><small>subdomain</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--3"><code>shop</code><small>namespace</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--4"><code>svc</code><small>fixed</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--1"><code>cluster-domain.example</code><small>cluster domain</small></span>
  </div>
  <figcaption>The FQDN of a Pod with hostname db and subdomain data in namespace shop</figcaption>
</figure>

The first part is `spec.hostname` if it is set, otherwise `metadata.name`. The last part is the cluster's DNS domain, set when the cluster is built (the docs write it as `cluster-domain.example`).

## Short name or FQDN inside the Pod

By default the hostname is the short name. For the Pod above, `hostname` prints `db` and `hostname --fqdn` prints the full name.

Set `setHostnameAsFQDN: true` and the kubelet writes the FQDN into the Pod's hostname, so both commands print the full name:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: db-0
  namespace: shop
spec:
  hostname: db
  subdomain: data
  setHostnameAsFQDN: true
  containers:
    - name: db
      image: busybox:1.37
      command:
        - sleep
        - "3600"
```

> **Note:** the Linux kernel limits a hostname to 64 characters. With `setHostnameAsFQDN: true`, a FQDN longer than that makes the Pod fail to start. It stays `Pending` (shown as `ContainerCreating` by kubectl) and its events complain that the FQDN could not be built. Keep the name plus the subdomain short enough, counting the namespace and the cluster domain too.

## hostnameOverride

`spec.hostnameOverride` forces the hostname and the FQDN inside the Pod to one value, whatever the other fields say. It is a valid DNS subdomain of at most 64 characters (RFC 1123), so unlike `hostname` it can contain dots.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: legacy-app
spec:
  hostnameOverride: legacy.app.example.org
  containers:
    - name: app
      image: busybox:1.37
      command:
        - sleep
        - "3600"
```

It is stable since v1.37. Then:

- It only changes what the Pod sees. The DNS records for the Pod are still built from `hostname` and `subdomain`.
- You cannot set it together with `hostNetwork` or `setHostnameAsFQDN`: the API server rejects the create request.

## Which field wins

| You set | Hostname inside the Pod | DNS records for the Pod |
|---|---|---|
| nothing | `metadata.name` | none from these fields |
| `hostname` | that value | created when `subdomain` is also set |
| `hostname` and `subdomain` | that value, short form | from `hostname` and `subdomain` |
| `setHostnameAsFQDN: true` with a subdomain | the full FQDN | unchanged |
| `hostnameOverride` | that value, always | still from `hostname` and `subdomain` |

> **Key idea:** a Pod's hostname is its name unless `hostname`, `setHostnameAsFQDN` or `hostnameOverride` say otherwise, and `hostname` plus `subdomain` also decide its DNS records. Keep names short: an FQDN over 64 characters stops the Pod from starting when it is used as the hostname.
