---
title: "Dashboard & add-ons"
order: 5
level: cluster
summary: "How an open Kubernetes Dashboard became the classic way into a cluster, what a safe web UI looks like today, and the same lesson for every add-on you install."
topics: ["Dashboard", "Tesla 2018", "add-ons", "kubectl proxy"]
takeaways:
  - "The Tesla 2018 breach combined three things: no login, a powerful identity and a public address."
  - "Remove any one of the three and the attack fails; remove all three for every UI and add-on."
  - "A web UI should authenticate each user with SSO, act as the user, stay `ClusterIP`, and sit behind a NetworkPolicy."
  - "Never run `kubectl proxy --address=0.0.0.0 --accept-hosts='.*'`; it opens your credentials to everyone."
  - "Anything with a web port and a strong service account is an entry point; list yours with `kubectl get svc -A`."
---

## A history lesson that repeats

The Kubernetes Dashboard is a web UI for the API. Early versions had three properties that made them the classic way in:

- **No login required.** The Dashboard had a "Skip" button on its login page, and in the oldest versions no login at all.
- **A powerful identity.** Without a login it used its **own service account**, which in many install guides was bound to `cluster-admin`, and before Kubernetes 1.7 had full admin rights by default.
- **A public address.** Guides exposed it through a LoadBalancer or NodePort "to try it out".

The best-known case is **Tesla, in early 2018**: researchers from the security firm RedLock found a Kubernetes console with no password. Inside it, a Pod held cloud credentials, and attackers had used the cluster to mine cryptocurrency, hiding their traffic behind a CDN and keeping CPU use low so the cost would not show up. The same pattern has been reported many times since: an exposed web UI, cluster-admin rights and a miner.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="Two paths to the API server. The top path is unsafe: the internet reaches a dashboard with no login, which uses its own cluster-admin service account to call the API server. The bottom path is safer: a user logs in through single sign-on at a proxy, and the dashboard calls the API server with the user's own token, so RBAC limits what the user sees and does.">
    <defs><marker id="db-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H199" marker-end="url(#db-head)" />
    <path class="edge" d="M381 40H449" marker-end="url(#db-head)" />
    <path class="edge" d="M131 180H199" marker-end="url(#db-head)" />
    <path class="edge" d="M381 180H449" marker-end="url(#db-head)" />
    <path class="edge" d="M611 40H695V89" marker-end="url(#db-head)" />
    <path class="edge" d="M611 180H695V151" marker-end="url(#db-head)" />
    <text class="edge-label" x="165" y="28">open</text>
    <text class="edge-label" x="415" y="28">SA</text>
    <text class="edge-label" x="165" y="168">SSO</text>
    <text class="edge-label" x="415" y="168">user</text>
    <g class="node node--call"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">internet</text></g>
    <g class="node node--call"><rect x="200" y="20" width="180" height="40" rx="8" /><text x="290" y="40">dashboard</text></g>
    <g class="node node--call"><rect x="450" y="20" width="160" height="40" rx="8" /><text x="530" y="40">cluster-admin</text></g>
    <g class="node node--ok"><rect x="1" y="160" width="130" height="40" rx="8" /><text x="66" y="180">user</text></g>
    <g class="node node--ok"><rect x="200" y="160" width="180" height="40" rx="8" /><text x="290" y="180">proxy + UI</text></g>
    <g class="node node--ok"><rect x="450" y="160" width="160" height="40" rx="8" /><text x="530" y="180">user's RBAC</text></g>
    <g class="node node--proc"><rect x="630" y="90" width="130" height="60" rx="8" /><text x="695" y="120">API server</text></g>
  </svg>
  <figcaption>The difference is whose identity the UI uses and who may reach it</figcaption>
</figure>

## The Dashboard today

Current Dashboard versions are not installed by default and no longer let you skip the login: you sign in with a bearer token or a kubeconfig, and the UI sends that token to the API server, so RBAC decides what you see. The old "Skip" path now needs an explicit flag. The upstream project has also been winding down in favour of other UIs (Headlamp is the one the Kubernetes project points to); check the project's status before you adopt it, and prefer a UI that is maintained.

If you run any web UI for the cluster:

| Do | Why |
|---|---|
| Authenticate every user with SSO or the API server's own tokens; no shared login, no skip | audit logs name a person |
| Make the UI act **as the user**, not as its own service account | the user's RBAC then limits the damage |
| Give the UI's own service account almost nothing | it is the fallback identity |
| Keep the Service `ClusterIP`; reach it with `kubectl port-forward` or `kubectl proxy`, or through an ingress that does authentication | a LoadBalancer or NodePort is a public listing |
| NetworkPolicy: allow only the ingress or proxy to the UI | a compromised Pod in the cluster can otherwise open it |
| Check that no `ClusterRoleBinding` gives `cluster-admin` to the UI's service account | the classic mistake |

> **Note:** `kubectl proxy` listens on `127.0.0.1` and applies **your** credentials to every request that arrives. Never run it with `--address=0.0.0.0` and `--accept-hosts='.*'`: that turns your laptop into an open, authenticated door to the cluster.

## The same pattern in every add-on

The Dashboard is one example of an old rule: **anything installed in the cluster with its own web port and a powerful service account is an entry point.** Review these as carefully as the API server.

| Add-on | What went wrong, or could | What to do |
|---|---|---|
| Kubernetes Dashboard, Weave Scope, other UIs | open, with admin rights | as in the table above |
| Helm 2's Tiller (port 44134) | in-cluster gRPC with cluster-admin and no authentication; any Pod could install anything. History: Helm 3 (2019) removed it | use Helm 3 or later; no server-side component |
| Argo CD, Flux, Jenkins, Grafana, Prometheus UI | a login page on the internet, with cluster credentials behind it | SSO, least privilege, private ingress |
| Operators and Helm charts | ClusterRoles written for convenience, such as `*` on `*` | read the rendered YAML before you install; scope RBAC to a namespace where you can |
| Metrics and debug endpoints (`/metrics`, `pprof`) | information and sometimes control | authentication, or a NetworkPolicy |
| Ingress controllers and service meshes | they hold TLS keys and can read many Secrets | keep them patched; limit their RBAC |

A quick way to find your own doors: list the Services of type `LoadBalancer` and `NodePort` in every namespace, and the ingress hosts. Each entry is something reachable from outside the cluster, and each should have a named owner and a reason.

```
kubectl get svc -A | grep -E 'LoadBalancer|NodePort'
kubectl get ingress -A
```

> **Key idea:** The Dashboard story is about three things at once: no login, a powerful identity and a public address. Remove any one and the attack fails; remove all three for every UI and add-on you run.
