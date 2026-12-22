---
title: "Cluster map"
order: 1
level: cluster
summary: "Which components make up the control plane, which ports an attacker can reach, and why NIST calls the orchestrator the most foundational node."
topics: ["attack surface", "ports", "node trust", "NIST 3.3.5"]
takeaways:
  - "The API server is the hub and only talks to etcd; the kubelet API and etcd are side doors that skip it."
  - "Know the listeners: 6443 API server, 10250 kubelet, 10255 read-only kubelet, 2379 and 2380 etcd, NodePorts 30000-32767."
  - "A Pod can usually reach what an outside attacker can, so only reachable inside the cluster is a weak defence."
  - "NIST orchestrator risks: unauthorized hosts joining, shared keys across nodes, and unencrypted or unauthenticated links."
  - "To remove a bad node: cordon, drain, delete the node object, revoke its credentials, replace from a clean image."
---

## Hub and spoke

A cluster looks like many programs, but security-wise it is one hub with spokes. The **API server** is the hub. It is the only component that talks to **etcd**, the database that holds all state. The scheduler, the controller manager, every kubelet and every `kubectl` talk to the API server and to nobody else. (Kubernetes in one page, with the full component list, is in the Threat modelling section.)

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 264" role="img" aria-label="The API server sits in the centre. kubectl and CI, the scheduler and the controller manager connect to it from the left. It connects to etcd on the upper right. The API server and the kubelet talk to each other in both directions on the lower right: the kubelet watches pods and reports status, the API server asks the kubelet for logs and exec.">
    <defs><marker id="cm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H279V90" marker-end="url(#cm-head)" />
    <path class="edge" d="M171 120H279" marker-end="url(#cm-head)" />
    <path class="edge" d="M191 200H279V150" marker-end="url(#cm-head)" />
    <path class="edge" d="M471 100H529V40H590" marker-end="url(#cm-head)" />
    <path class="edge" d="M440 151V200H590" marker-end="url(#cm-head)" />
    <path class="edge" d="M590 222H400V151" marker-end="url(#cm-head)" />
    <text class="edge-label" x="540" y="24">gRPC + mTLS</text>
    <text class="edge-label" x="495" y="244">watch, status</text>
    <text class="edge-label" x="515" y="188">logs, exec</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">kubectl, CI</text></g>
    <g class="node node--muted"><rect x="1" y="100" width="170" height="40" rx="8" /><text x="86" y="120">scheduler</text></g>
    <g class="node node--muted"><rect x="1" y="180" width="190" height="40" rx="8" /><text x="96" y="200">controller mgr</text></g>
    <g class="node node--ok"><rect x="280" y="90" width="190" height="60" rx="8" /><text x="375" y="120">API server</text></g>
    <g class="node node--call"><rect x="591" y="20" width="110" height="40" rx="8" /><text x="646" y="40">etcd</text></g>
    <g class="node node--call"><rect x="591" y="190" width="130" height="40" rx="8" /><text x="656" y="210">kubelet</text></g>
  </svg>
  <figcaption>Every request goes through the API server: it is also the one place to authenticate, authorize and log</figcaption>
</figure>

Two consequences:

- Whoever controls the API server controls the cluster. A user with full rights on it is root on every node, because they can start a privileged Pod on any of them.
- The other doors matter only because they let an attacker **skip the hub**: the kubelet's own API runs Pods without asking the API server, and etcd holds the same data the API server guards.

## What an attacker can reach

Think of a port scan from inside your network, or a leaked IP. These are the listeners on a typical kubeadm-style cluster, and what each one gives if it is open and weakly protected.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 264" role="img" aria-label="A network attacker on the left can try three doors. The API server on port 6443 gives control of the cluster if it accepts anonymous or stolen credentials. The kubelet on port 10250 gives code execution in pods on that node if anonymous access is on. etcd on port 2379 gives read and write access to all cluster state if it has no client certificate check.">
    <defs><marker id="cm2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 130C160 130 160 40 209 40" marker-end="url(#cm2-head)" />
    <path class="edge" d="M121 130H209" marker-end="url(#cm2-head)" />
    <path class="edge" d="M121 130C160 130 160 220 209 220" marker-end="url(#cm2-head)" />
    <path class="edge" d="M441 40H529" marker-end="url(#cm2-head)" />
    <path class="edge" d="M441 130H529" marker-end="url(#cm2-head)" />
    <path class="edge" d="M441 220H529" marker-end="url(#cm2-head)" />
    <text class="edge-label" x="485" y="28">if open</text>
    <text class="edge-label" x="485" y="118">if open</text>
    <text class="edge-label" x="485" y="208">if open</text>
    <g class="node node--call"><rect x="1" y="110" width="120" height="40" rx="8" /><text x="61" y="130">attacker</text></g>
    <g class="node node--proc"><rect x="210" y="20" width="230" height="40" rx="8" /><text x="325" y="40">API server :6443</text></g>
    <g class="node node--proc"><rect x="210" y="110" width="230" height="40" rx="8" /><text x="325" y="130">kubelet :10250</text></g>
    <g class="node node--proc"><rect x="210" y="200" width="230" height="40" rx="8" /><text x="325" y="220">etcd :2379</text></g>
    <g class="node node--muted"><rect x="530" y="20" width="220" height="40" rx="8" /><text x="640" y="40">cluster control</text></g>
    <g class="node node--muted"><rect x="530" y="110" width="220" height="40" rx="8" /><text x="640" y="130">code on that node</text></g>
    <g class="node node--muted"><rect x="530" y="200" width="220" height="40" rx="8" /><text x="640" y="220">all state, Secrets</text></g>
  </svg>
  <figcaption>Three doors, three outcomes: the next three modules close them one by one</figcaption>
</figure>

| Port | Component | Who should reach it | If an attacker can |
|---|---|---|---|
| 6443 | API server (HTTPS) | users, CI, nodes, in-cluster Pods | try credentials and anonymous requests; with any valid token, act as that identity |
| 10250 | kubelet API (HTTPS) | the API server only | `exec` into Pods on that node if anonymous access is on |
| 10255 | kubelet read-only (HTTP) | nobody | list Pods and their specs without authentication, if the port is on |
| 2379 | etcd client | the API server only | read every Secret, write any object |
| 2380 | etcd peer | other etcd members | join or impersonate a member |
| 10257, 10259 | controller manager, scheduler (HTTPS) | monitoring | metrics, and the same rules as any authenticated endpoint |
| 30000 to 32767 | NodePort Services | whoever you intended | reach the exposed app, and sometimes an add-on you forgot |

Old Kubernetes also had an **unauthenticated API port** (8080, the "insecure port") and unauthenticated ports on the scheduler and controller manager. They are removed in current versions, but you will still meet them in old clusters and in old blog posts.

> **Note:** A Pod can usually reach the same addresses as an outside attacker, and often a node's own IP too. "It is only reachable inside the cluster" is a weak defence: see the Network section for NetworkPolicy and why a compromised Pod is the usual starting point.

## Orchestrator node trust

NIST SP 800-190 calls the orchestrator "the most foundational node". If its configuration is weak, every other container component is at risk. It lists three failures:

| NIST risk | In Kubernetes terms | Countermeasure (module) |
|---|---|---|
| Unauthorized hosts join the cluster and run containers | a stolen bootstrap token, or a CSR approver that approves everything | short-lived bootstrap tokens, controlled CSR approval ([Kubelet]({{ site.baseurl }}{% link _ctr/08-03-kubelet-and-nodes.md %})) |
| One compromised host means a compromised cluster, for example shared key pairs | one kubelet credential for all nodes, or a kubelet that can read every Secret | one identity per node, the Node authorizer and NodeRestriction |
| Unencrypted, unauthenticated links between the orchestrator, people and hosts | HTTP ports, etcd without TLS, `--insecure-skip-tls-verify` in scripts | TLS and client certificates on every link ([etcd]({{ site.baseurl }}{% link _ctr/08-04-etcd.md %})) |

NIST adds what a good orchestrator must offer: nodes introduced securely, a persistent identity for each node, an accurate inventory of nodes and their state, mutual authentication with end-to-end encryption inside the cluster, and the ability to **isolate and remove a compromised node** without hurting the rest. In practice that last point means: cordon it, drain it, delete the node object, revoke or let expire its credentials, and replace the machine from a clean image. The host-level side of this is in [Container hosts]({{ site.baseurl }}{% link _ctr/06-01-container-hosts.md %}); the course's [risk map]({{ site.baseurl }}{% link _ctr/01-04-risk-map.md %}) shows where the orchestrator sits among the five risk areas.

For the certificates behind all these links see [Certificates & TLS]({{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %}) and [PKI & topology]({{ site.baseurl }}{% link _sec/21-09-pki-and-topology.md %}).

> **Key idea:** A cluster is one hub, the API server, plus two side doors, the kubelet API and etcd, that skip it. Know every listener, close the side doors, and give each node its own identity so one stolen node is not the whole cluster.
