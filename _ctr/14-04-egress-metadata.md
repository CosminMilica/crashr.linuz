---
title: "Egress & metadata"
order: 4
level: network
summary: "Controlling what Pods can reach outwards: default-deny egress, the cloud metadata endpoint, egress proxies and gateways, and why DNS is an exfiltration path."
topics: ["egress", "metadata endpoint", "egress gateway", "exfiltration"]
takeaways:
  - "Ingress rules protect the app; egress rules limit what an attacker can do after getting in."
  - "The metadata address `169.254.169.254` can hand node credentials to any Pod, the classic SSRF route to a cloud account."
  - "Block it in egress, require IMDSv2 with hop limit 1 on AWS, and give Pods their own narrow cloud identity."
  - "`hostNetwork` Pods usually escape Pod-level policy, so block them for ordinary workloads."
  - "Send external traffic through one logged exit such as an egress proxy or gateway, and remember DNS is an exit too."
---

## Why egress matters

Ingress policy protects what you run. **Egress** policy limits what an attacker can do after getting in: download tools, call a command-and-control server, send data out, scan the network, reach cloud credentials. NIST SP 800-190 calls the default "unbounded network access from containers" (3.4.2) and asks for control of outbound flows, which are harder to see in a virtual network.

Many clusters apply ingress rules and leave egress wide open, because egress rules break more things on day one. That is the half that stops reverse shells and exfiltration.

## The cloud metadata endpoint

On AWS, GCP and Azure, a VM can fetch information, and often **credentials**, from a link-local address, `169.254.169.254` (AWS also has an IPv6 address for it). A Pod's traffic leaves through the node's network, so a Pod can reach it too. If the node's role is generous, any code execution in a Pod becomes cloud access: this is the classic route from a web-app flaw (SSRF) to a cloud account.

Defence in three layers:

| Layer | Setting |
|---|---|
| Network | block `169.254.169.254` (and the IPv6 metadata address) in egress for every Pod that does not need it |
| Cloud | AWS: require IMDSv2 and set the hop limit to 1, so a request relayed from a container does not get an answer; GCP and Azure: use their metadata-concealment or workload-identity features. Give nodes a minimal role |
| Identity | give Pods their own narrow cloud identity (IRSA or EKS Pod Identity on AWS, Workload Identity on GKE, Workload Identity on AKS) instead of letting them borrow the node's |

The egress rule, after a default deny, is an allow for the Internet that carves out private ranges and the metadata address:

```
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: egress-internet-only
  namespace: shop
spec:
  podSelector:
    matchLabels: {app: web}
  policyTypes: [Egress]
  egress:
  - to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except:
        - 10.0.0.0/8
        - 172.16.0.0/12
        - 192.168.0.0/16
        - 169.254.0.0/16
```

Use your real Pod, node and VPC ranges in `except`. Pods that must reach other services get their own allow rules.

> **Note:** Pods with `hostNetwork: true` use the node's own network stack, so Pod-level policy usually does not apply to them. Block `hostNetwork` for ordinary workloads with admission policy (Pod security section).

## Channels that survive a default deny

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="A Pod's egress traffic goes through policy. Allowed: DNS to the cluster resolver, and web traffic to an egress proxy or gateway that holds a list of allowed domains. Blocked: the metadata address, other namespaces and the open Internet. The proxy is the only path to the Internet and logs every request.">
    <defs><marker id="eg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="95" width="110" height="40" rx="8" /><text x="56" y="115">Pod</text></g>
    <g class="node node--ok"><rect x="261" y="20" width="190" height="40" rx="8" /><text x="356" y="40">egress proxy</text></g>
    <g class="node node--muted"><rect x="261" y="95" width="190" height="40" rx="8" /><text x="356" y="115">kube-dns</text></g>
    <g class="node node--call"><rect x="261" y="170" width="190" height="40" rx="8" /><text x="356" y="190">metadata, other ns</text></g>
    <g class="node node--muted"><rect x="571" y="20" width="168" height="40" rx="8" /><text x="655" y="40">allowed domains</text></g>
    <path class="edge" d="M111 105L259 45" marker-end="url(#eg-head)" />
    <path class="edge" d="M111 115H259" marker-end="url(#eg-head)" />
    <path class="edge" d="M111 125L259 188" style="stroke-dasharray: 6 5; stroke: var(--amber-500);" />
    <path class="edge" d="M451 40H569" marker-end="url(#eg-head)" />
    <text class="edge-label" x="165" y="68">HTTPS</text>
    <text class="edge-label" x="190" y="108">DNS</text>
    <text class="edge-label" x="150" y="186" style="fill: var(--amber-300);">dropped</text>
    <text class="edge-label" x="510" y="82">allowlist</text>
  </svg>
  <figcaption>One logged exit to the Internet with an allowlist; DNS stays open to the cluster resolver only</figcaption>
</figure>

| Option | How it works | Trade-off |
|---|---|---|
| CNI FQDN policy | allow `api.example.com:443` per workload | easy, but IP-based underneath (see the previous module) |
| Egress proxy | Pods may only reach the proxy; it applies a domain allowlist and logs | one more component to run; apps must use `HTTPS_PROXY`, or a transparent redirect does it |
| Egress gateway | Pods' external traffic leaves through a fixed set of nodes or IPs (Cilium, Calico, Istio egress gateway) | gives stable source IPs for partners' firewalls and one place to log; does not filter content by itself |
| NAT and VPC firewall | the cloud layer drops what the cluster does not | coarse: sees node or NAT IPs unless the Pod IPs are routable ([NAT]({{ site.baseurl }}{% link _modules/09-23-nat.md %})) |

## DNS is an exit too

Allowing DNS to `kube-dns` still lets a compromised Pod encode data in lookups (`secret.attacker.example`) that the resolver forwards upstream. Mitigations: let CoreDNS forward only to resolvers you control, log queries, alert on odd volumes or very long names, and use FQDN-aware policy so only the names a workload needs resolve at all.

## Checklist

- Default-deny egress in every namespace, then allow DNS, then each real destination.
- Block metadata and private ranges unless a Pod needs them.
- Prefer one logged path to the Internet over many open ones.
- Remember Part I: the same idea at host level is `docker network create --internal` ([Container networking]({{ site.baseurl }}{% link _ctr/04-03-container-networking.md %})).

> **Key idea:** inbound rules protect the app, outbound rules limit the attacker, so default-deny egress, block the metadata address, and send external traffic through one logged, allowlisted exit.
