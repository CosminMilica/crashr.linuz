---
title: "Extension map"
order: 1
level: extending
summary: "Configuration versus extensions, the three extension patterns (controller, webhook, binary plugin) and the seven places where a cluster can be extended."
topics: ["extension points", "webhook", "controller", "plugin"]
takeaways:
  - "Try policy APIs and configuration first; policy APIs like RBAC and NetworkPolicy also work on hosted clusters."
  - "Extensions come in three shapes: a controller calling the API, a webhook Kubernetes calls, or a binary plugin the kubelet runs."
  - "Seven extension points run from clients and the request path through scheduling and controllers to the network and node."
  - "A new custom resource always creates a new API group; you cannot change a built-in group like `apps`."
  - "To change how built-in objects are treated, use admission hooks, not a new kind."
---

## Change settings, or add software

Kubernetes expects you to adapt it. You almost never need to fork it or patch its source. There are two ways to customize a cluster, and you should try them in this order.

| Way | What you change | Who can do it | Watch out for |
|---|---|---|---|
| **Configuration** | command-line flags and config files of the components, or built-in policy APIs | flags and files: the cluster operator, and not on most hosted services; policy APIs: anyone with RBAC rights | flags and files change between versions and need a restart |
| **Extension** | you run extra programs, extra network services, or both, that plug into the cluster | whoever installs them | every extension is one more thing that can fail, be attacked and need upgrades |

Prefer the **policy APIs** (ResourceQuota, NetworkPolicy, RBAC) to flags and files whenever one fits. They are ordinary API objects, so they work on hosted clusters too, and a stable one comes with the usual deprecation promise.

The rest of this section is about extensions. Most people only install them (a CNI plugin, a CSI driver, an operator); fewer write one.

## Three patterns

Every extension uses one of three shapes.

| Pattern | Who calls whom | Example | Cost |
|---|---|---|---|
| **Controller** (client program) | your program calls the API server: reads `.spec`, does work, writes `.status` | an operator, a custom autoscaler, a tool that syncs DNS records | runs inside or outside the cluster; if it stops, nothing reconciles |
| **Webhook** | Kubernetes calls your HTTPS service over the network | an admission check, an authorization decision, a scheduler extender | a new point of failure on the request path |
| **Binary plugin** | the kubelet (or kubectl) runs a program on the local machine | CNI network plugins, CSI storage drivers, kubectl plugins | must be installed on every node or workstation that needs it |

> **Note:** in the Kubernetes world "webhook" also covers synchronous calls where the caller waits for an answer. It is not only the one-way notification that the word means elsewhere.

The **controller** pattern is the heart of Kubernetes itself: a loop that compares desired and actual state. The cluster architecture section explains it; here it is the thing you copy when you extend the cluster.

## Seven extension points

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 260" role="img" aria-label="Map of the extension points. kubectl, with client plugins as point 1, talks to the kube-apiserver. The API server offers point 2, access hooks for authentication, authorization and admission, and point 3, new resource kinds from CRDs and aggregated APIs. Controllers and operators, point 5, watch the API server. The scheduler, point 4, and the kubelet also watch it. The kubelet calls node plugins: network, storage and device plugins, points 6 and 7.">
    <defs><marker id="ext-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="20" width="200" height="60" rx="8" /><text x="110" y="42">kubectl</text><text x="110" y="64">1 client plugins</text></g>
    <g class="node node--call"><rect x="260" y="20" width="200" height="60" rx="8" /><text x="360" y="42">kube-apiserver</text><text x="360" y="64">2 hooks · 3 new kinds</text></g>
    <g class="node node--proc"><rect x="510" y="20" width="200" height="60" rx="8" /><text x="610" y="42">controllers</text><text x="610" y="64">5 operators</text></g>
    <g class="node node--call"><rect x="10" y="180" width="200" height="60" rx="8" /><text x="110" y="202">kube-scheduler</text><text x="110" y="224">4 plugins, extender</text></g>
    <g class="node node--call"><rect x="260" y="180" width="200" height="60" rx="8" /><text x="360" y="202">kubelet</text><text x="360" y="224">on every node</text></g>
    <g class="node node--muted"><rect x="510" y="180" width="200" height="60" rx="8" /><text x="610" y="202">node plugins</text><text x="610" y="224">6 network · 7 storage</text></g>
    <path class="edge" d="M210 50H258" marker-end="url(#ext-head)" />
    <path class="edge" d="M510 50H462" marker-end="url(#ext-head)" />
    <path class="edge" d="M150 178L300 82" marker-end="url(#ext-head)" />
    <path class="edge" d="M360 178V82" marker-end="url(#ext-head)" />
    <path class="edge" d="M462 210H508" marker-end="url(#ext-head)" />
    <text class="edge-label" x="234" y="40">calls</text>
    <text class="edge-label" x="486" y="40">watch</text>
    <text class="edge-label" x="380" y="135">watch</text>
    <text class="edge-label" x="190" y="115">watch</text>
    <text class="edge-label" x="485" y="200">runs</text>
  </svg>
  <figcaption>Everything outside the API server is a client of it; the numbers match the table below</figcaption>
</figure>

| # | Where | What you can add | Module |
|---|---|---|---|
| 1 | clients | kubectl plugins, credential plugins | Request hooks |
| 2 | API request path | custom authentication, authorization and admission webhooks | Request hooks |
| 3 | the API itself | new resource kinds: custom resources and aggregated APIs | Custom resources, Schemas, API aggregation |
| 4 | scheduling | extra scheduler plugins, other schedulers, an extender webhook | Request hooks |
| 5 | controllers | your own control loops, often paired with custom resources | Operators |
| 6 | the pod network | CNI network plugins | Node plugins |
| 7 | the node | CSI storage drivers, device plugins, image credential providers | Node plugins |

Point 3 deserves a remark. Adding a custom resource always creates a **new API group**: you cannot replace or change a built-in group such as `apps`. A new kind does not change how Pods behave. To change how built-in objects are treated, you use point 2: admission hooks can reject a Pod or edit it on its way in.

## Choosing a point

| You want to... | Use |
|---|---|
| give your application a declarative API (`kubectl get databases`) | a custom resource (CRD), plus a controller if something must happen |
| expose an API with its own storage or its own logic per request | an aggregated API server |
| run the day-to-day care of a stateful app | an operator |
| reject or fix objects at creation | an admission webhook (or built-in admission policy) |
| plug in a different network or storage system | a CNI plugin or a CSI driver |
| add a command for your own workstation | a kubectl plugin |
| change where Pods land | scheduler configuration first; plugins or a second scheduler last |

Cluster flags and component config files stay the last resort. If you use a hosted service, you may not be able to touch them at all.

> **Key idea:** first try policy APIs and configuration, then extend with a controller, a webhook or a binary plugin; extensions attach at seven points, and the biggest one, new resource kinds, always lives in a new API group.
