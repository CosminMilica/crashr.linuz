---
title: "Security principles"
order: 2
level: k8s-threats
summary: "Defence in depth, least privilege and a small attack surface, applied to a cluster: the layers an attacker must cross, the blast radius of one Pod, and the Kubernetes defaults that go against each principle."
topics: ["defence in depth", "least privilege", "attack surface", "blast radius"]
takeaways:
  - "Three principles: defence in depth, least privilege (small blast radius) and small attack surface."
  - "Layers only count if they fail for different reasons; two controls sharing one weak point are one layer."
  - "Give people namespaced roles, one ServiceAccount per app with `automountServiceAccountToken: false`, and non-root Pods."
  - "Blast radius asks what else falls if this one thing is taken over; \"the whole cluster\" means least privilege failed."
  - "NetworkPolicy is allow-all and seccomp unconfined by default; PodSecurityPolicy was removed in 1.25, so check each default."
---

## Three ideas that explain most of the advice

Every control in the next sections is an application of one of three old principles. Learn them once and the long checklists become easier to remember.

| Principle | In one line | Kubernetes example |
|---|---|---|
| **Defence in depth** | no single control may be the only thing between an attacker and the goal | the Pod is exploited, but the token is useless (RBAC), the network is closed (NetworkPolicy) and the node is out of reach (seccomp, non-root) |
| **Least privilege** | each identity gets only what its job needs, so a compromise has a small **blast radius** | a ServiceAccount that can read one ConfigMap, not all Secrets |
| **Small attack surface** | less code, fewer open ports and fewer features means fewer bugs to find | a distroless image, no `kubelet` read-only port, no public API endpoint, few controllers and add-ons |

## Defence in depth: layers on the way in

The Kubernetes documentation talks about "the 4 Cs": **cloud** (or datacentre), **cluster**, **container** and **code**. Each layer protects the one inside it, and each can fail. A better working picture for an attacker is the path from a bug in your application to something valuable. Every control on the path is a chance to stop them:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="An attacker's path from a bug in the application to the cluster, with a Kubernetes control that can stop each step. The attacker finds a bug in the application (stopped by patching, input validation and a small image), gets code running in a container (stopped by non-root, dropped capabilities, seccomp and read-only root filesystem), tries to leave the container (stopped by Pod Security Admission, a sandbox runtime and user namespaces), tries to use the Pod's service-account token against the API (stopped by least-privilege RBAC and no token mounted), and tries to move to other Pods and nodes (stopped by NetworkPolicy, node pools and audit alerts).">
    <defs><marker id="prin-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="10" width="140" height="56" rx="8" /><text x="71" y="29">1 bug in</text><text x="71" y="49">the app</text></g>
    <g class="node node--call"><rect x="157" y="10" width="140" height="56" rx="8" /><text x="227" y="29">2 code in a</text><text x="227" y="49">container</text></g>
    <g class="node node--call"><rect x="313" y="10" width="140" height="56" rx="8" /><text x="383" y="29">3 leave the</text><text x="383" y="49">container</text></g>
    <g class="node node--call"><rect x="469" y="10" width="140" height="56" rx="8" /><text x="539" y="29">4 use the</text><text x="539" y="49">API token</text></g>
    <g class="node node--call"><rect x="625" y="10" width="134" height="56" rx="8" /><text x="692" y="29">5 move to</text><text x="692" y="49">other Pods</text></g>
    <path class="edge" d="M141 38H157" marker-end="url(#prin-head)" />
    <path class="edge" d="M297 38H313" marker-end="url(#prin-head)" />
    <path class="edge" d="M453 38H469" marker-end="url(#prin-head)" />
    <path class="edge" d="M609 38H625" marker-end="url(#prin-head)" />
    <path class="edge" d="M71 66V120" marker-end="url(#prin-head)" />
    <path class="edge" d="M227 66V120" marker-end="url(#prin-head)" />
    <path class="edge" d="M383 66V120" marker-end="url(#prin-head)" />
    <path class="edge" d="M539 66V120" marker-end="url(#prin-head)" />
    <path class="edge" d="M692 66V120" marker-end="url(#prin-head)" />
    <g class="node node--ok"><rect x="1" y="124" width="140" height="100" rx="8" /><text x="71" y="146">patch</text><text x="71" y="168">scan</text><text x="71" y="190">small image</text><text x="71" y="212">validate</text></g>
    <g class="node node--ok"><rect x="157" y="124" width="140" height="100" rx="8" /><text x="227" y="146">non-root</text><text x="227" y="168">drop caps</text><text x="227" y="190">seccomp</text><text x="227" y="212">read-only fs</text></g>
    <g class="node node--ok"><rect x="313" y="124" width="140" height="100" rx="8" /><text x="383" y="146">Pod Security</text><text x="383" y="168">no hostPath</text><text x="383" y="190">sandbox</text><text x="383" y="212">user ns</text></g>
    <g class="node node--ok"><rect x="469" y="124" width="140" height="100" rx="8" /><text x="539" y="146">RBAC</text><text x="539" y="168">no token</text><text x="539" y="190">short-lived</text><text x="539" y="212">audit log</text></g>
    <g class="node node--ok"><rect x="625" y="124" width="134" height="100" rx="8" /><text x="692" y="146">NetworkPol.</text><text x="692" y="168">node pools</text><text x="692" y="190">mTLS</text><text x="692" y="212">detection</text></g>
  </svg>
  <figcaption>One exploit has to pass five gates: a single missing control does not decide the outcome, but five missing ones do</figcaption>
</figure>

The Part I modules cover steps 1 to 3 on a single host; the Kubernetes sections build the rest: Pod security, Authorization, Network & multitenancy, Detection & operations.

> **Note:** defence in depth is not "buy more tools". Two controls that fail for the same reason (both rely on the same misconfigured admin account, both are off in the same namespace) are one layer. Ask of each pair: what has to be true for both to fail at once?

## Least privilege: who gets what

Least privilege has to be applied to **identities** and to **Pods**, and it is where Kubernetes needs the most work:

| Who | Typical excess | Better |
|---|---|---|
| people | everyone is `cluster-admin` | namespaced roles, short-lived access through the identity provider, break-glass accounts that alert |
| workloads | the `default` ServiceAccount with extra bindings, a token mounted into every Pod | one ServiceAccount per app, `automountServiceAccountToken: false` unless the app calls the API |
| Pods | root, writable root filesystem, all default capabilities | `runAsNonRoot`, drop `ALL` capabilities, read-only root filesystem |
| nodes | the node's cloud role can reach everything | minimal node role, block Pods from the cloud metadata service |
| controllers and operators | an operator that holds wildcard RBAC "to be safe" | list the verbs it really uses |

The **blast radius** is the answer to "if this one thing is taken over, what else falls?". Work it out for a Pod, a node, a namespace, a person. If the answer is "the whole cluster", least privilege has failed somewhere.

## Small attack surface

| Surface | How to shrink it |
|---|---|
| your code and images | minimal base images, remove shells and package managers (Images & registries) |
| the API server | no public endpoint unless needed, or an allow-list of source ranges; turn off anonymous access |
| the nodes | an immutable container-focused OS; no SSH where you can avoid it (Hosts & operations) |
| the kubelet | no read-only port, authentication on, authorisation on (Securing the cluster) |
| add-ons | install only what you use; every controller is a new privileged client |
| features | CRDs, admission webhooks and operators each add an API and a code base: treat them as part of the cluster |

## Insecure by default, and getting better

Kubernetes was long described as not secure by default: no NetworkPolicy, no Pod restrictions, open Secrets in etcd, service-account tokens mounted everywhere. Some of that has changed (RBAC is on, the old attribute-based authorisation is legacy, PodSecurityPolicy was **removed in 1.25** and replaced by Pod Security Admission, which is opt-in per namespace). Some has not: **NetworkPolicy is still allow-all until you write policies**, and the default seccomp profile is still unconfined unless you ask for `RuntimeDefault` in the Pod or enable the kubelet's `--seccomp-default`. Do not assume a secure default; check each one.

> **Key idea:** assume the first control fails. Layer controls that fail for different reasons, give every identity and Pod only what it needs so that one compromise stays small, and remove what you do not use.
