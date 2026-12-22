---
title: "Mesh & mTLS"
order: 5
level: network
summary: "What a service mesh adds to Pod networking: workload identity, mutual TLS and service-level authorization; sidecar versus node-level (ambient) designs; and what mTLS does not protect."
topics: ["service mesh", "mTLS", "Istio", "Linkerd"]
takeaways:
  - "A mesh gives each workload a short-lived certificate tied to its service account; mTLS proves who calls and encrypts the link."
  - "Authorization follows identity, not an IP that changes on every reschedule."
  - "Istio defaults to permissive mode; switch to `STRICT` once everything is meshed."
  - "Node-level meshes cost less per Pod, but a shared node agent holds many identities, so harden it like the CNI."
  - "mTLS does not stop a compromised `api` Pod from calling `db` or make the request legitimate, so keep NetworkPolicy underneath."
---

## What a mesh gives you

A service mesh moves cross-cutting network work out of application code. For security it adds three things that NetworkPolicy does not have:

- **Identity.** Each workload gets a certificate tied to its Kubernetes service account, usually a SPIFFE ID such as `spiffe://cluster.local/ns/shop/sa/api`. Certificates are short-lived and rotated automatically.
- **Mutual TLS (mTLS).** Both sides prove their identity and the connection is encrypted. An attacker who gets onto the network cannot read or tamper with the traffic, and cannot call a service by pretending to be another one without that service's key.
- **Authorization by identity.** "Only the `api` service account may call `db`", and with L7 rules, "only `GET /report`". The rule follows the identity, not an IP that changes with every reschedule.

Istio and Linkerd are the two most common meshes. Cilium also has a mesh-style mode. Their policies live in their own resources, not in NetworkPolicy.

## Sidecar and node-level designs

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 294" role="img" aria-label="Two designs. Sidecar: each Pod has its application container and a proxy container; the proxies set up mTLS between the Pods. Node-level, also called ambient: Pods contain only the application; a per-node agent called ztunnel on each node carries mTLS between nodes, and an optional waypoint proxy handles layer 7 rules.">
    <defs><marker id="sm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="16" y="16" style="fill: var(--text-dimmed);">sidecar</text>
    <rect class="band" x="1" y="28" width="738" height="104" rx="10" />
    <g class="node node--proc"><rect x="21" y="44" width="110" height="34" rx="8" /><text x="76" y="61">app</text></g>
    <g class="node node--ok"><rect x="161" y="44" width="110" height="34" rx="8" /><text x="216" y="61">proxy</text></g>
    <g class="node node--ok"><rect x="471" y="44" width="110" height="34" rx="8" /><text x="526" y="61">proxy</text></g>
    <g class="node node--proc"><rect x="611" y="44" width="110" height="34" rx="8" /><text x="666" y="61">app</text></g>
    <path class="edge" d="M131 61H159" marker-end="url(#sm-head)" />
    <path class="edge" d="M271 61H469" marker-end="url(#sm-head)" style="stroke: var(--teal-400);" />
    <path class="edge" d="M581 61H609" marker-end="url(#sm-head)" />
    <text class="edge-label" x="370" y="52">mTLS</text>
    <text class="edge-label" x="370" y="112">one proxy per Pod, in the Pod network namespace</text>
    <text class="band-label" x="16" y="152" style="fill: var(--text-dimmed);">node-level (ambient)</text>
    <rect class="band" x="1" y="164" width="738" height="120" rx="10" />
    <g class="node node--proc"><rect x="21" y="180" width="110" height="34" rx="8" /><text x="76" y="197">app</text></g>
    <g class="node node--ok"><rect x="161" y="180" width="110" height="34" rx="8" /><text x="216" y="197">ztunnel</text></g>
    <g class="node node--ok"><rect x="471" y="180" width="110" height="34" rx="8" /><text x="526" y="197">ztunnel</text></g>
    <g class="node node--proc"><rect x="611" y="180" width="110" height="34" rx="8" /><text x="666" y="197">app</text></g>
    <path class="edge" d="M131 197H159" marker-end="url(#sm-head)" />
    <path class="edge" d="M271 197H469" marker-end="url(#sm-head)" style="stroke: var(--teal-400);" />
    <path class="edge" d="M581 197H609" marker-end="url(#sm-head)" />
    <text class="edge-label" x="370" y="188">mTLS</text>
    <text class="edge-label" x="370" y="262">one shared agent per node; L7 rules only where a waypoint proxy is added</text>
  </svg>
  <figcaption>The sidecar puts a proxy in every Pod; the node-level design shares one agent per node and adds a proxy only where L7 policy is needed</figcaption>
</figure>

| | Sidecar | Node-level (Istio ambient, Cilium) |
|---|---|---|
| Proxy location | container in every Pod | agent per node, optional waypoint proxy per service or namespace |
| Cost | CPU and memory per Pod; Pod restart to upgrade | far less per Pod; node agent upgraded like a CNI |
| Isolation | the proxy shares the Pod's fate and network namespace | a shared agent on the node is a bigger prize: it holds many workloads' identities, so patch and harden it like the CNI |
| L7 features | always available | only through a waypoint (Istio) or the CNI proxy |

Linkerd uses lightweight sidecars and turns on mTLS for meshed Pods by default. Istio supports sidecars and ambient mode, which reached general availability in Istio 1.24 (late 2024). Designs keep changing, so choose by the properties above rather than by version.

## Strict mTLS and authorization

Istio, for example, accepts plaintext as well as mTLS in its default **permissive** mode, to ease migration. Turn on strict mode once everything is meshed, then add allow rules:

```
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: istio-system
spec:
  mtls:
    mode: STRICT
---
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata:
  name: db-from-api
  namespace: shop
spec:
  selector:
    matchLabels: {app: db}
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/shop/sa/api"]
```

Once an ALLOW policy selects a workload, everything not matched is denied: the same "selection isolates" idea as NetworkPolicy, now keyed on identity.

## What mTLS does not give you

| It does | It does not |
|---|---|
| encrypt Pod-to-Pod traffic and detect tampering | stop a compromised `api` Pod from calling `db`: it holds a valid identity. Authorization policy limits that, and only to what you wrote |
| prove which workload is on the other end | prove the **request** is legitimate: SQL injection and stolen end-user tokens pass straight through |
| make rogue Pods unable to join the mesh | cover traffic outside the mesh: Pods without a proxy, ports excluded from interception, `hostNetwork` Pods, node agents |
| give you cluster-internal identity | replace NetworkPolicy: a mesh proxy sits in or beside the Pod, so a compromised container can sometimes bypass it by sending packets on a path the proxy does not intercept; NetworkPolicy is enforced outside the Pod |

So run both: NetworkPolicy to close the paths at the network layer, mesh policy for identity and L7 decisions. NetworkPolicy knows IPs, ports and labels; mesh policy knows workload identities and requests. Without a mesh, node-to-node encryption in the CNI (WireGuard or IPsec in Cilium and Calico) protects traffic on the wire, but gives no per-workload identity.

Cost of a mesh: another control plane to patch, certificate authority roots to protect (an attacker with the mesh CA can mint any identity), extra latency and a harder debugging story. Add one when you need workload identity, encryption everywhere, or L7 authorization, not by default. For the wider ideas of encrypting links and authenticating peers, see [SSH, Wi-Fi & VPNs]({{ site.baseurl }}{% link _sec/21-08-ssh-wifi-vpns.md %}).

> **Key idea:** a mesh gives workloads identities, encryption and identity-based rules, but mTLS only says who is calling, not whether the call is legitimate, so keep NetworkPolicy under it and write real authorization rules.
