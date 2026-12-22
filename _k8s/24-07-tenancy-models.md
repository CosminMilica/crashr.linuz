---
title: "Tenancy models"
order: 7
level: pod-security
summary: "Choosing between a namespace per tenant, a virtual control plane per tenant and a cluster per tenant, plus the extras a shared cluster needs: API fairness, service tiers and operators."
topics: ["namespace per tenant", "virtual control plane", "cluster per tenant", "service tiers"]
takeaways:
  - "Models run from namespace per tenant, to a virtual control plane per tenant, to a cluster per tenant: more isolation, more cost."
  - "Namespace per tenant suits teams that trust each other; CRDs, StorageClasses and webhooks are still shared."
  - "A virtual control plane gives tenants their own API and CRDs, but their pods still share nodes with others."
  - "Make namespace names unique across the whole fleet so a tenant can move between shared and dedicated clusters later."
  - "For customers running unreviewed code, use a sandboxed runtime on dedicated nodes at least, or a cluster each for sensitive data."
---

## Three ways to share

There is a scale from "cheap and shared" to "expensive and separate". The three usual positions, in order:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 190" role="img" aria-label="Three boxes from left to right. Namespace per tenant: one cluster, one API server, lowest cost and weakest isolation. Virtual control plane per tenant: shared nodes, one API server and store for each tenant, medium cost. Cluster per tenant: nothing shared, highest cost and strongest isolation. An arrow below runs from low cost to strong isolation.">
    <defs><marker id="ten-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M20 160H680" marker-end="url(#ten-head)" />
    <text class="edge-label" x="350" y="182">more isolation, more cost and work</text>
    <g class="node node--proc"><rect x="10" y="20" width="210" height="100" rx="8" /><text x="115" y="44">namespace</text><text x="115" y="66">per tenant</text><text x="115" y="98">one shared API</text></g>
    <g class="node node--call"><rect x="245" y="20" width="210" height="100" rx="8" /><text x="350" y="44">virtual control</text><text x="350" y="66">plane per tenant</text><text x="350" y="98">shared nodes</text></g>
    <g class="node node--ok"><rect x="480" y="20" width="210" height="100" rx="8" /><text x="585" y="44">cluster</text><text x="585" y="66">per tenant</text><text x="585" y="98">nothing shared</text></g>
  </svg>
  <figcaption>Each step to the right removes something the tenants share, and adds something you must run</figcaption>
</figure>

| Model | What is shared | Good fit | Weak spot |
|---|---|---|---|
| **Namespace per tenant** | API server, etcd, controllers, nodes (unless you add node isolation) | teams that mostly trust each other; many small tenants | cluster-scoped objects (CRDs, StorageClasses, webhooks) are shared; policy is easy to get wrong |
| **Virtual control plane per tenant** | the worker nodes, through a host (or "super") cluster | tenants who need their own API, CRDs and cluster-wide objects, but not their own hardware | you run an API server, controller manager and etcd per tenant; does not fix node-level isolation |
| **Cluster per tenant** | nothing (even hardware, if VMs are not trusted) | hostile tenants, regulation, very different needs | the highest cost and operational work; managed Kubernetes lowers it |

The Container & Kubernetes Security course covers the same choices from the attacker's side: [Tenancy models]({{ site.baseurl }}{% link _ctr/14-06-tenancy-models.md %}) and [Node separation]({{ site.baseurl }}{% link _ctr/14-07-node-separation.md %}).

A virtual control plane has its own API server, controller manager and etcd. A controller copies the objects that need real nodes (pods) to the host cluster. Pods of different tenants then share nodes, so everything in the data plane list of the previous module still applies. Even then, namespaces still pay off inside a virtual cluster.

## Namespace naming and hierarchy

Whatever model you use, give every workload its own namespace, and make namespace names unique across the whole fleet, including other clusters. That lets you move a tenant between a shared and a dedicated cluster later, and use multi-cluster tooling such as a service mesh.

You can also give a tenant a namespace for the whole team. That makes team-wide policy easy and per-workload policy hard, and "tenant" is often fuzzy (division, team, subteam). One answer is a hierarchy of namespaces that share labels, quotas, lifecycle and delegated access. A namespace management tool (an add-on, not part of Kubernetes) can do this.

## Extras for shared clusters

| Topic | The tool | Remember |
|---|---|---|
| API server fairness | API priority and fairness | matters when tenants run controllers or other heavy API clients; less so when customers never touch the API |
| Service tiers (free and paid) | pod priority and preemption, StorageClasses per tier, the CNI bandwidth plugin | the bandwidth plugin is experimental |
| DNS | restrict cross-namespace lookups in CoreDNS; one DNS service per virtual control plane | by default any pod can look up any Service |
| Operators | choose ones that create resources in tenant namespaces, set requests and limits, and support node isolation and sandboxes | an operator that only works in its own namespace does not fit a shared cluster |

## Choosing

| If | Then |
|---|---|
| tenants are teams of one company and you want it cheap | namespace per tenant, with the bundle from the previous module |
| tenants need their own CRDs or cluster-wide objects | virtual control plane |
| tenants are customers who run code you did not review | sandboxed runtime on a dedicated node pool at least; a cluster per tenant if the data is sensitive |
| tenants are customers and the workload is your own code | namespace per tenant, plus network policy, quotas and node isolation for sensitive tenants |
| you cannot afford to run one cluster per tenant but need more than namespaces | virtual control plane plus data plane isolation |

> **Note:** A hybrid is normal: shared services (monitoring, a database) in a shared cluster, and a dedicated workload or cluster for the one customer whose data is sensitive.

> **Key idea:** Choose how much tenants share by how much they trust each other: a namespace per tenant for friendly teams, a virtual control plane when tenants need cluster-wide objects, a cluster per tenant when they do not trust each other. Whatever the model, add data plane isolation: no model protects nodes by itself.
