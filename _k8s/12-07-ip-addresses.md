---
title: "IP addresses"
order: 7
level: services
summary: "How cluster IPs are allocated (the static and dynamic bands, choosing your own) and how dual-stack Services use ipFamilyPolicy, ipFamilies and clusterIPs."
topics: ["clusterIP", "static band", "dual-stack", "ipFamilyPolicy"]
takeaways:
  - "Every cluster IP is unique, taken from `--service-cluster-ip-range`, either dynamically or by writing `spec.clusterIP`."
  - "The lower band of the range is kept for static choices; dynamic picks start in the upper band to avoid collisions."
  - "`ipFamilyPolicy` is `SingleStack`, `PreferDualStack` or `RequireDualStack`, and `ipFamilies` sets the order."
  - "`clusterIPs` holds one address per family, and `clusterIP` is just the first."
  - "You may add or remove the secondary IP family later, never change the primary one."
---

## Where cluster IPs come from

Every Service with a cluster IP gets one from the range given to the API server by `--service-cluster-ip-range`. Two things follow from that:

- Every cluster IP is **unique** across the whole cluster. Asking for one that is already used returns an error.
- There are two ways to get one: **dynamically** (the control plane picks a free address) or **statically** (you write `spec.clusterIP` with an address from the range).

Static addresses are useful for things that must have a well-known address. The classic case is the cluster DNS Service: by habit installers give it the tenth address of the range (10.96.0.10 in a range of 10.96.0.0/16), and every Pod's `resolv.conf` points there.

The risk is a race. If some other Service takes that address dynamically before you create the DNS Service, creating it fails with a conflict. Kubernetes avoids this by splitting the range into two **bands**.

## Static and dynamic bands

The lower part of the range is kept for static choices. The control plane picks dynamic addresses from the **upper** band first and only uses the lower band when the upper one is full. So if you choose addresses in the lower band, a dynamic allocation will almost never collide with them.

The size of the lower band follows this formula:

`min( max(16, range size / 16), 256 )`

It is never smaller than 16 or larger than 256, with a gradual step between.

| Service range | Size | Static band | Dynamic band |
|---|---|---|---|
| `10.96.0.0/24` | 254 usable | 16 addresses (`10.96.0.1` to `10.96.0.16`) | 238 |
| `10.96.0.0/20` | 4094 usable | 256 addresses (`10.96.0.1` to `10.96.1.0`) | 3838 |
| `10.96.0.0/16` | 65534 usable | 256 addresses (`10.96.0.1` to `10.96.1.0`) | 65278 |

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="A bar that represents a Service IP range of 10.96.0.0/16 from 10.96.0.1 to 10.96.255.254. The first 256 addresses at the left form the static band for addresses you choose. The rest of the bar is the dynamic band, where the control plane allocates first from the top end and only falls back to the static band when the dynamic band is full.">
    <defs><marker id="svc7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="5" y="40" width="130" height="44" rx="8" /><text x="70" y="62">static 256</text></g>
    <g class="node node--proc"><rect x="135" y="40" width="600" height="44" rx="8" /><text x="435" y="62">dynamic 65278</text></g>
    <text class="edge-label" x="70" y="28">10.96.0.1</text>
    <text class="edge-label" x="680" y="28">10.96.255.254</text>
    <text class="edge-label" x="70" y="108">you choose</text>
    <path class="edge" d="M700 126H220" marker-end="url(#svc7-head)" />
    <text class="edge-label" x="460" y="144">automatic allocation starts at the top</text>
  </svg>
  <figcaption>The static band is the small lower part of the range; automatic allocation starts at the top</figcaption>
</figure>

## Dual-stack Services

A cluster can run IPv4 only, IPv6 only, or **both**. Dual-stack is stable since v1.23 and has been on by default since v1.21. A Service on a dual-stack cluster can have an address from each family.

The cluster has to be set up for it first; the Pod network lesson in the Cluster architecture section explains the three address ranges. The dual-stack settings are lists of two CIDRs, IPv4 and IPv6 (in either order, the first is the primary):

| Component | Setting |
|---|---|
| kube-apiserver | `--service-cluster-ip-range=<IPv4 CIDR>,<IPv6 CIDR>` |
| kube-controller-manager | `--cluster-cidr=<IPv4 CIDR>,<IPv6 CIDR>` and `--service-cluster-ip-range=<IPv4 CIDR>,<IPv6 CIDR>` |
| kube-proxy | `--cluster-cidr=<IPv4 CIDR>,<IPv6 CIDR>` |
| kubelet | `--node-ip=<IPv4 IP>,<IPv6 IP>` (required on bare metal nodes with no cloud provider) |

You also need a network plugin and a provider that support dual-stack. The Service then chooses its behaviour with three fields:

| Field | Meaning |
|---|---|
| `ipFamilyPolicy` | `SingleStack` (one family), `PreferDualStack` (both if the cluster can, else one) or `RequireDualStack` (both, or creation fails) |
| `ipFamilies` | the families and their order: `["IPv4"]`, `["IPv6"]`, `["IPv4","IPv6"]` or `["IPv6","IPv4"]` |
| `clusterIPs` | the addresses assigned, one per family: the primary field. `clusterIP` is derived from it (the address of the first family) |

```yaml
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: shop
spec:
  selector:
    app: api
  ports:
    - port: 80
      targetPort: 8080
  ipFamilyPolicy: PreferDualStack
  ipFamilies:
    - IPv6
    - IPv4
```

If you leave `ipFamilyPolicy` unset, the Service is `SingleStack` in the family of the first configured range. Here the first family is IPv6, so `clusterIP` becomes the IPv6 address and `clusterIPs` holds both.

Some rules to remember:

- `ipFamilies` is only **conditionally mutable**: you may add or remove the secondary family, never change the primary one.
- To switch an existing Service between single-stack and dual-stack, edit `ipFamilyPolicy`. Going to dual-stack allocates the missing address; going back keeps only the first entry of `clusterIPs`.
- When a cluster becomes dual-stack, existing Services are set to `SingleStack` with the family they already had.
- A headless Service **without** a selector and without `ipFamilyPolicy` defaults to `RequireDualStack`; other Services without a selector, and headless ones with a selector, default to `SingleStack`.
- A dual-stack `LoadBalancer` needs `ipFamilyPolicy` set to `PreferDualStack` or `RequireDualStack`, and a provider with IPv4 and IPv6 load balancers.
- An EndpointSlice holds one family, so a dual-stack Service has at least two slices.
- To reach the internet from Pods with non-routable IPv6 addresses, the cluster needs transparent proxying or IP masquerading; the ip-masq-agent project does the latter. Your network plugin must support IPv6.

> **Key idea:** a cluster IP is unique per cluster, and the lower band of the Service range is kept for addresses you choose; on a dual-stack cluster `ipFamilyPolicy` and `ipFamilies` decide whether a Service has one address or two.
