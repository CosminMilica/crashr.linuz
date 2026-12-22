---
title: "Hub and spoke"
order: 6
level: architecture
summary: "Who talks to whom: every call ends at the API server, how nodes and Pods reach it, how it reaches the kubelet and the Pods, and the different proxies you will meet."
topics: ["API server", "kubelet", "Konnectivity", "proxy"]
takeaways:
  - "The API server is the hub: kubelets, Pods, the scheduler and controllers all call it, and only it talks to etcd."
  - "A Pod reaches the API server through the `kubernetes` Service in the `default` namespace, using its service account token."
  - "By default the API server does not verify the kubelet serving certificate; set `--kubelet-certificate-authority`."
  - "API server proxying to nodes, Pods and Services is plain HTTP by default; Konnectivity replaces deprecated SSH tunnels."
  - "\"Proxy\" means five things: `kubectl proxy`, the API server proxy, `kube-proxy`, an API load balancer and a cloud load balancer."
---

## Everything goes through the API server

Kubernetes has a **hub-and-spoke** pattern. The API server is the hub. All API traffic from nodes, and from the Pods running on them, ends there. None of the other control plane components is built to offer a service to remote callers: the scheduler and the controller manager are clients of the API server too, and etcd is reached only by the API server.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 290" role="img" aria-label="The API server is in the centre. On the left, the kubelet connects to it to watch Pods and report status, and the API server connects back to the kubelet for logs, exec and port-forward. Pods connect with a service account token and the cluster certificate, and kubectl connects with HTTPS and credentials. On the right, the scheduler and the controller manager connect to it as clients, and the API server reads and writes etcd.">
    <defs><marker id="hub-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 62H330" marker-end="url(#hub-head)" />
    <path class="edge" d="M330 92H120" marker-end="url(#hub-head)" />
    <path class="edge" d="M120 155H330" marker-end="url(#hub-head)" />
    <path class="edge" d="M120 235H330" marker-end="url(#hub-head)" />
    <path class="edge" d="M540 67H490" marker-end="url(#hub-head)" />
    <path class="edge" d="M540 137H490" marker-end="url(#hub-head)" />
    <path class="edge" d="M490 200H540" marker-end="url(#hub-head)" />
    <path class="edge" d="M540 214H490" marker-end="url(#hub-head)" />
    <text class="edge-label" x="225" y="50">watch, report</text>
    <text class="edge-label" x="225" y="110">logs, exec, port-forward</text>
    <text class="edge-label" x="225" y="143">token + CA</text>
    <text class="edge-label" x="225" y="223">HTTPS + auth</text>
    <g class="node node--call"><rect x="330" y="30" width="160" height="240" rx="8" /><text x="410" y="140">kube-apiserver</text><text x="410" y="166">HTTPS</text></g>
    <g class="node node--proc"><rect x="10" y="35" width="110" height="70" rx="8" /><text x="65" y="70">kubelet</text></g>
    <g class="node node--proc"><rect x="10" y="130" width="110" height="50" rx="8" /><text x="65" y="155">Pods</text></g>
    <g class="node node--proc"><rect x="10" y="210" width="110" height="50" rx="8" /><text x="65" y="235">kubectl</text></g>
    <g class="node node--muted"><rect x="540" y="45" width="210" height="44" rx="8" /><text x="645" y="67">kube-scheduler</text></g>
    <g class="node node--muted"><rect x="540" y="115" width="210" height="44" rx="8" /><text x="645" y="137">controller manager</text></g>
    <g class="node node--muted"><rect x="540" y="185" width="210" height="44" rx="8" /><text x="645" y="207">etcd</text></g>
  </svg>
  <figcaption>Every arrow touches the API server; the control plane components are its clients, not servers</figcaption>
</figure>

## Node to control plane

The API server accepts remote connections only on a secure HTTPS port, normally 443, and you enable at least one way for clients to authenticate. Turn on authorization too, especially if anonymous requests or service account tokens are accepted. For the model, see [The API server]({{ site.baseurl }}{% link _ctr/08-02-api-server.md %}). The result is that the default mode of the node-to-control-plane path is secured and can cross untrusted or public networks.

| Caller | How it connects |
|---|---|
| **kubelet** | has the cluster's public root certificate and valid client credentials, best as a client certificate. Kubelet TLS bootstrapping can provision these automatically |
| **Pod** | uses a service account: Kubernetes injects the public root certificate and a bearer token when it creates the Pod |
| **control plane components** | also use the secure port |

A Pod finds the API server through the `kubernetes` Service in the `default` namespace. It has a virtual IP that kube-proxy redirects to the HTTPS endpoint of the API server.

## Control plane to node

There are two main paths back. The first goes from the API server to the **kubelet** on each node. The second reaches any node, Pod or Service through the **proxy** function built into the API server.

### API server to kubelet

This connection is used for three things: fetching Pod logs (`kubectl logs`), attaching to running containers, and port-forwarding (`kubectl port-forward`). It ends at the kubelet's HTTPS endpoint.

> **Note:** out of the box the API server does **not** check the serving certificate of the kubelet, so a man in the middle can hijack the connection, which makes it unsafe on an untrusted or public network. Give the API server a CA bundle with `--kubelet-certificate-authority` so that it verifies the certificate. If you cannot, use an SSH tunnel or keep the network private. In both cases enable kubelet authentication and authorization.

### API server to nodes, Pods and Services

When the API server proxies to a node, Pod or Service, the hop is plain HTTP by default: neither authenticated nor encrypted. You can prefix the name with `https:` to get encryption, but the API server then neither checks the certificate nor presents credentials, so there is no integrity guarantee. These connections are **not safe** on untrusted or public networks.

### Protecting the path

| Option | How it works | Status |
|---|---|---|
| **SSH tunnels** | the API server opens an SSH tunnel to every node (port 22) and sends all traffic for kubelets, nodes, Pods and Services through it | deprecated; use only if you know what you are doing |
| **Konnectivity service** | a TCP-level proxy in two parts: a Konnectivity server in the control plane network and agents on the nodes. The agents start the connections and keep them open, and after you enable it all control-plane-to-node traffic uses them | beta since v1.18; the replacement for SSH tunnels |

## Five proxies, one word

The word "proxy" is used for several unrelated things in a cluster. Tell them apart:

| Proxy | Runs | Does | Used by |
|---|---|---|---|
| **kubectl proxy** | on your machine or in a Pod | listens on a local address, finds the API server, adds your credentials and forwards: HTTP from you, HTTPS to the API server | you, for local access to the API |
| **API server proxy** | inside the API server process | a bastion that lets a user outside the cluster reach cluster IPs that are not otherwise reachable: a node, Pod or Service, with load balancing for a Service | you, occasionally |
| **kube-proxy** | on every node | forwards TCP, UDP and SCTP, does not understand HTTP, load-balances, only for Services | the Service machinery |
| **Load balancer in front of the API servers** | varies by cluster, for example nginx | sits between all clients and the API servers and balances them; it can use load metrics the API server reports | everything that calls the API |
| **Cloud load balancer** | at the cloud provider | created when a Service has `type: LoadBalancer`; usually supports only TCP and UDP, and SCTP only if the provider does | outside users |

Users normally only deal with the first two; the cluster operator takes care of the others. Old redirect features have been replaced by proxies and are deprecated.

```
$ kubectl proxy --port=8001
```

> **Key idea:** the API server is the only door: nodes, Pods and components call it with certificates or tokens, and it calls back into kubelets and, through its proxy, into nodes, Pods and Services. The way back is safe on an untrusted network only if you verify the kubelet certificate and tunnel the rest, for example with Konnectivity.
