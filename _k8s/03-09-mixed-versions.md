---
title: "Mixed versions"
order: 9
level: architecture
summary: "Upgrading a highly available control plane: the mixed version proxy and peer-aggregated discovery that hide version differences from clients, and the emulated version that holds a binary at an older behaviour."
topics: ["mixed version proxy", "peer-aggregated discovery", "--emulated-version", "upgrade"]
takeaways:
  - "During an upgrade two API server versions sit behind one load balancer, so a request for a new API can hit an old one: `404`."
  - "The mixed version proxy forwards such a request to a peer that serves the API, or answers `503` if the peer does not respond."
  - "Peer-aggregated discovery makes `/apis` list every resource served by any API server, so controllers see the full set."
  - "`--emulated-version` makes a new binary behave like an older release, so you replace binaries first and move the version later."
  - "The proxy needs servers to authenticate to each other with the aggregation layer flags plus `--peer-ca-file`."
---

## The problem: for a while, the API servers disagree

A highly available control plane has several `kube-apiserver` instances behind a load balancer. When you upgrade, you replace them one at a time, so during the rollout the cluster contains API servers of two versions. A client talks to whichever one the load balancer picks. If the new version has an API (say a new resource) that the old one does not, then one request works and the next, sent to an old server, fails with `404 Not Found`. Controllers that list resources through **discovery** may see only part of the picture and act on it.

Kubernetes has tools to make this safer. Two are described here; coordinated leader election, a related one, is in the Leases module.

| Tool | Solves | Stage |
|---|---|---|
| **Mixed version proxy** | a request lands on a server that cannot serve that API | beta since v1.36, on by default |
| **Peer-aggregated discovery** | discovery shows only what the one server you asked knows | beta, same feature as the proxy |
| **Emulated version** | a new binary behaves like an old release until you are ready | option since v1.32 |

## The mixed version proxy

With this feature on, an API server that cannot serve the requested API (the API is newer than the server, or turned off there) sends the request to a **peer** API server that can. The client never sees the difference. The same feature is behind peer-aggregated discovery, described below. It is beta since v1.36 and on by default, behind the `UnknownVersionInteroperabilityProxy` feature gate.

When an API server gets a resource request, it asks which servers can serve it, using the ordinary discovery document, not the peer-aggregated one:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 300" role="img" aria-label="How an API server routes a resource request when the mixed version proxy is on. A request reaches server A. If A's own discovery lists the resource, A handles it. If not, A looks for a peer that serves the resource. If a peer is found, A proxies the request to it; if the peer then fails to answer, A returns 503 Service Unavailable. If no peer serves it, A passes the request to its own handler chain, which ends in 404 Not Found.">
    <defs><marker id="mvp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M250 55H300" marker-end="url(#mvp-head)" />
    <path class="edge" d="M490 55H540" marker-end="url(#mvp-head)" />
    <path class="edge" d="M395 80V130" marker-end="url(#mvp-head)" />
    <path class="edge" d="M490 155H540" marker-end="url(#mvp-head)" />
    <path class="edge" d="M395 180V230" marker-end="url(#mvp-head)" />
    <path class="edge" d="M640 180V230" marker-end="url(#mvp-head)" />
    <text class="edge-label" x="515" y="43">yes</text>
    <text class="edge-label" x="415" y="108">no</text>
    <text class="edge-label" x="515" y="143">yes</text>
    <text class="edge-label" x="415" y="208">no</text>
    <text class="edge-label" x="690" y="208">peer fails</text>
    <g class="node node--proc"><rect x="10" y="30" width="240" height="50" rx="8" /><text x="130" y="55">request at server A</text></g>
    <g class="node node--call"><rect x="300" y="30" width="190" height="50" rx="8" /><text x="395" y="55">A serves it?</text></g>
    <g class="node node--ok"><rect x="540" y="30" width="200" height="50" rx="8" /><text x="640" y="55">A handles it</text></g>
    <g class="node node--call"><rect x="300" y="130" width="190" height="50" rx="8" /><text x="395" y="155">peer serves it?</text></g>
    <g class="node node--proc"><rect x="540" y="130" width="200" height="50" rx="8" /><text x="640" y="155">proxy to peer</text></g>
    <g class="node node--muted"><rect x="300" y="230" width="190" height="50" rx="8" /><text x="395" y="255">404 Not Found</text></g>
    <g class="node node--muted"><rect x="540" y="230" width="200" height="50" rx="8" /><text x="640" y="255">503 Unavailable</text></g>
  </svg>
  <figcaption>The 404 only appears when no server in the cluster knows the API; a failing peer gives a 503</figcaption>
</figure>

For example, `GET /api/v1/pods/some-pod` is found in A's own list and handled locally. `GET /apis/resource.k8s.io/v1beta1/resourceclaims` may not be in the list of an older server A, because that API was added in a newer version. A then checks the discovery documents of its peers, picks one that serves it and proxies the request. If it picked a peer but the peer does not answer (a network problem, or a race with the controller that registers peers), A answers `503 Service Unavailable`.

### Turning it on

The gate alone is not enough, because servers must be able to authenticate to each other. They reuse the aggregation layer's client flags. The source server presents a certificate and key (`--proxy-client-cert-file`, `--proxy-client-key-file`), which the destination verifies against `--requestheader-client-ca-file`. The source verifies the destination's serving certificate against the CA bundle in `--peer-ca-file`.

```
kube-apiserver \
  --feature-gates=UnknownVersionInteroperabilityProxy=true \
  --peer-ca-file=/etc/kubernetes/pki/ca.crt \
  --proxy-client-cert-file=/etc/kubernetes/pki/front-proxy-client.crt \
  --proxy-client-key-file=/etc/kubernetes/pki/front-proxy-client.key \
  --requestheader-client-ca-file=/etc/kubernetes/pki/front-proxy-ca.crt \
  --requestheader-allowed-names=front-proxy-client \
  --peer-advertise-ip=10.0.0.11 \
  --peer-advertise-port=6443
```

The last two flags (also available in the API server's configuration file) say where peers should send proxied requests. They are optional: without them peers use `--advertise-address`, then `--bind-address`, then the host's default interface. `--requestheader-allowed-names` may be left blank to accept any common name.

## Peer-aggregated discovery

**Discovery** is how a client learns what the cluster serves, at the `/apis` endpoint. With the feature on, discovery returns a comprehensive document listing every resource served by *any* API server in the cluster, by default. A controller that decides what exists from discovery then sees the complete set, instead of one server's partial view.

If you want the plain document of the server you asked, add this `Accept` header to the request:

```
application/json;g=apidiscovery.k8s.io;v=v2;as=APIGroupDiscoveryList;profile=nopeer
```

> **Note:** peer-aggregated discovery only works for aggregated discovery requests to `/apis`, not for the older unaggregated discovery requests.

## Emulated version

The second tool works on the binary. Since v1.32, control plane components can be given `--emulated-version`: they then behave like an earlier release.

| Direction | Effect of emulating an earlier version |
|---|---|
| a capability added after the emulated version | not available, even though the binary contains it |
| a capability removed after the emulated version | available again |

The binary can emulate a version no newer than itself (`--emulated-version` must be less than or equal to the binary version), and the `--help` of the flag lists the supported range. The point is that other components can define what they expect from a component in terms of the emulated version rather than the binary version, with enough fidelity to interoperate.

```
kube-apiserver --emulated-version=1.37
```

In practice this lets you take an upgrade in smaller steps: first replace binaries, while they still behave as before, and move the emulated version forward later. Coordinated leader election (Leases module) also looks at the emulation version when it picks a leader.

> **Key idea:** during a control plane upgrade the mixed version proxy forwards requests to a peer that knows the API, peer-aggregated discovery gives every client the full list of resources, and `--emulated-version` lets a new binary act like the old release until you move it forward.
