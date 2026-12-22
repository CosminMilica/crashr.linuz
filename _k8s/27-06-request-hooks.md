---
title: "Request hooks"
order: 6
level: extending
summary: "Extension points on the request path and around it: authentication, authorization and admission webhooks, kubectl and credential plugins, and scheduler extensions."
topics: ["admission webhook", "authorization webhook", "kubectl plugin", "scheduler extender"]
takeaways:
  - "Each request stage has a hook: a token webhook or proxy for authentication, an authorization webhook, and admission webhooks."
  - "Authorization sees whole resources and verbs, not object fields; \"no `hostNetwork`\" is an admission job."
  - "A webhook backend sits on the request path, so keep it redundant and fast or guarded requests fail or stall."
  - "kubectl and credential plugins live on one machine, so they help but cannot enforce a site rule."
  - "A scheduler extender webhook can only filter and prioritize nodes; reach for profiles and plugins before a second scheduler."
---

## Hooks along the request path

Custom resources add new kinds. Request hooks change how requests for **any** kind are handled, built-in ones included. A request to the API server is first authenticated, then authorized, and, if it writes data, goes through admission. Each stage has a place for your code.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 230" role="img" aria-label="The path of a write request through the API server: authentication, authorization, mutating admission, schema validation, validating admission, then storage in etcd. Under authentication sits the option of an authenticating proxy or a token webhook. Under authorization sits an authorization webhook. Under both admission steps sit admission webhooks.">
    <defs><marker id="hook-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="20" width="108" height="50" rx="8" /><text x="59" y="50">authn</text></g>
    <g class="node node--proc"><rect x="133" y="20" width="108" height="50" rx="8" /><text x="187" y="50">authz</text></g>
    <g class="node node--call"><rect x="261" y="20" width="108" height="50" rx="8" /><text x="315" y="50">mutating</text></g>
    <g class="node node--proc"><rect x="389" y="20" width="108" height="50" rx="8" /><text x="443" y="50">schema</text></g>
    <g class="node node--call"><rect x="517" y="20" width="108" height="50" rx="8" /><text x="571" y="50">validating</text></g>
    <g class="node node--muted"><rect x="645" y="20" width="70" height="50" rx="8" /><text x="680" y="50">etcd</text></g>
    <g class="node node--muted"><rect x="5" y="140" width="108" height="70" rx="8" /><text x="59" y="165">proxy or</text><text x="59" y="187">token hook</text></g>
    <g class="node node--muted"><rect x="133" y="140" width="108" height="70" rx="8" /><text x="187" y="165">authz</text><text x="187" y="187">webhook</text></g>
    <g class="node node--muted"><rect x="261" y="140" width="364" height="70" rx="8" /><text x="443" y="165">admission webhooks</text><text x="443" y="187">mutating and validating</text></g>
    <path class="edge" d="M113 45H131" marker-end="url(#hook-head)" />
    <path class="edge" d="M241 45H259" marker-end="url(#hook-head)" />
    <path class="edge" d="M369 45H387" marker-end="url(#hook-head)" />
    <path class="edge" d="M497 45H515" marker-end="url(#hook-head)" />
    <path class="edge" d="M625 45H643" marker-end="url(#hook-head)" />
    <path class="edge" d="M59 138V72" marker-end="url(#hook-head)" />
    <path class="edge" d="M187 138V72" marker-end="url(#hook-head)" />
    <path class="edge" d="M315 138V72" marker-end="url(#hook-head)" />
    <path class="edge" d="M571 138V72" marker-end="url(#hook-head)" />
  </svg>
  <figcaption>A write request passes five stages before it is stored; the lower boxes are where your services can join in</figcaption>
</figure>

| Stage | Built in | Your extension |
|---|---|---|
| **Authentication**: who is calling | client certificates, tokens, OIDC | an **authenticating proxy** in front of the API server, or a **token webhook** that receives the bearer token and tells the API server who it belongs to |
| **Authorization**: may they do this | RBAC, Node authorization | an **authorization webhook** that returns allow or deny |
| **Admission**: is the content acceptable | built-in controllers and policies | **admission webhooks** that can reject a write, and mutating ones that can edit it |

Two limits to remember:

- Authorization works on **whole resources and verbs**. It cannot decide based on arbitrary object fields. "Allow Deployments but not with `hostNetwork`" is a job for admission.
- A webhook backend is on the request path. If it is down or slow, the requests it guards fail or stall, depending on the failure policy you configure. Keep backends redundant and fast. The Running the API server section has the good-practice checklist, and the Container & Kubernetes Security course covers [admission policy]({{ site.baseurl }}{% link _ctr/11-05-admission-policy.md %}) and [who is calling]({{ site.baseurl }}{% link _ctr/09-01-who-is-calling.md %}) in depth.

For admission, the built-in **ImagePolicyWebhook** admission controller limits which images may run. A general admission webhook can make any decision. Mutating webhooks can set defaults or inject a sidecar; validating ones only accept or refuse.

## On the client side

| Plugin | What it is | Reach |
|---|---|---|
| **kubectl plugin** | an executable file called `kubectl-<name>` on your `PATH`; `kubectl <name>` runs it | only your workstation |
| **Credential plugin** | a program that kubectl and other clients run to obtain a token or certificate for a cluster (used by cloud logins and SSO) | only the machine it is configured on |

```
$ kubectl plugin list
```

Because they live on one person's machine, client plugins can make work easier but **cannot enforce a rule** for the site. Enforcement belongs in the cluster, in policy APIs and admission.

## On the node: image credentials

The kubelet can call an **image credential provider** plugin (stable since v1.26) to fetch registry credentials on demand. It is configured with the registries it applies to. This replaces long-lived registry passwords on every node: each pull can use a short-lived credential from the provider. How pulls work is in the Containers section.

## Changing the scheduler

The scheduler is a controller that watches unscheduled Pods and assigns them to nodes. You can adapt it at several depths, from light to heavy:

| Level | What you do |
|---|---|
| **Profiles and plugins** | switch built-in scheduling plugins on or off, and bundle them into named **scheduler profiles**; Pods pick a profile by name |
| **Your own plugin** | write a plugin for one of the kube-scheduler's extension points and build it into the scheduler |
| **A second scheduler** | run another scheduler beside the default one; Pods choose it by name |
| **Replace the scheduler** | swap the default scheduler for your own and keep the other components |
| **Extender webhook** | kube-scheduler calls a remote HTTP backend that can filter or prioritize the candidate nodes |

> **Note:** an extender can only affect **filtering and prioritization of nodes**. Other extension points are not reachable through the webhook. Writing scheduler code is a big undertaking and almost nobody needs it; the Scheduling section covers the built-in controls and the plugin framework.

> **Key idea:** you can hook authentication, authorization and admission with webhooks (each one a new point of failure on the request path), extend kubectl and credentials on a single machine without any power to enforce, and adapt the scheduler from profiles up to a replacement.
