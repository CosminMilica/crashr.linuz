---
title: "Notifications"
order: 3
level: flux-in-practice
summary: "Send Flux events out with Provider and Alert, and let Git or registry webhooks trigger reconciliation with Receiver."
topics: ["Provider", "Alert", "Receiver", "webhooks"]
takeaways:
  - "A `Provider` says where to send and an `Alert` says which events; `eventSeverity: error` limits it to failures."
  - "Git-host provider types set the commit status and accept only a `Kustomization` as event source."
  - "A `Receiver` turns a webhook into an immediate reconcile; read `status.webhookPath` and expose the `webhook-receiver` Service."
  - "Point a Receiver at a source (`GitRepository`, `OCIRepository`, `ImageRepository`), not at a `Kustomization`."
  - "Keep the polling `interval` as the safety net."
---

Flux is pull based, so it needs two extra pieces to feel instant and to talk to people. **Alerts** push events out. **Receivers** let the outside world say "something changed, look now". The Argo CD side is in [Argo CD webhooks]({{ site.baseurl }}{% link _gitops/08-03-webhooks.md %}). All of this is notification-controller, part of the default install.

## 1. Two directions

<figure class="flow" style="--w: 674px">
  <svg viewBox="-2 -2 674 145" role="img" aria-label="Two flows. Top row, events out: Flux controllers send events to notification-controller, which sends them through an Alert and Provider to chat or a Git commit status. Bottom row, events in: Git host or registry sends a webhook to a Receiver, which tells the source to reconcile now.">
    <defs><marker id="g1003-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="127" height="40" rx="8" /><text x="64.5" y="21">controllers</text></g>
    <g class="node node--proc"><rect x="199" y="1" width="235" height="40" rx="8" /><text x="316.5" y="21">notification-controller</text></g>
    <g class="node node--ok"><rect x="497" y="1" width="172" height="40" rx="8" /><text x="583" y="21">chat, Git status</text></g>
    <path class="edge" d="M128 21H199" marker-end="url(#g1003-arrow)" />
    <text class="edge-label" x="163.5" y="13">events</text>
    <path class="edge" d="M434 21H497" marker-end="url(#g1003-arrow)" />
    <text class="edge-label" x="465.5" y="13">Alert</text>
    <g class="node node--muted"><rect x="1" y="101" width="190" height="40" rx="8" /><text x="96" y="121">Git host, registry</text></g>
    <g class="node node--proc"><rect x="270" y="101" width="100" height="40" rx="8" /><text x="320" y="121">Receiver</text></g>
    <g class="node node--ok"><rect x="465" y="101" width="145" height="40" rx="8" /><text x="537.5" y="121">GitRepository</text></g>
    <path class="edge" d="M191 121H270" marker-end="url(#g1003-arrow)" />
    <text class="edge-label" x="230.5" y="113">webhook</text>
    <path class="edge" d="M370 121H465" marker-end="url(#g1003-arrow)" />
    <text class="edge-label" x="417.5" y="113">reconcile</text>
  </svg>
  <figcaption>Alert and Provider send events out, a Receiver lets a webhook wake a source</figcaption>
</figure>

## 2. Provider and Alert (events out)

Every Flux controller emits Kubernetes events. A `Provider` says where to send, an `Alert` says which events.

```yaml
apiVersion: notification.toolkit.fluxcd.io/v1
kind: Provider
metadata:
  name: team-chat
  namespace: flux-system
spec:
  type: slack
  channel: deploys
  address: https://slack.com/api/chat.postMessage
  secretRef:
    name: slack-bot-token      # Secret with a "token" key
---
apiVersion: notification.toolkit.fluxcd.io/v1
kind: Alert
metadata:
  name: failures
  namespace: flux-system
spec:
  providerRef:
    name: team-chat
  eventSeverity: error
  eventSources:
    - kind: GitRepository
      name: '*'
    - kind: Kustomization
      name: '*'
```

| Field | Meaning |
|---|---|
| `eventSeverity` | `info` (default, everything) or `error` (only failures) |
| `eventSources` | kinds and names to watch; `'*'` is every object in the namespace |
| `eventMetadata` | extra key-values added to each message (cluster, env, region) |
| `inclusionList` / `exclusionList` | regular expressions on the message; exclusion wins |
| `suspend` | stop sending without deleting |

Use `exclusionList` to mute known noise, such as a flaky Git network error. Many provider types exist (Slack, Teams, Discord, PagerDuty, a generic webhook, and more): see the `Provider` `spec.type` list in the docs. Check what is registered with `flux get alerts`.

## 3. Commit status: close the loop

The `github`, `gitlab`, `gitea`, `bitbucket`, `bitbucketserver` and `azuredevops` provider types do not post a chat message. They set the **commit status** on the commit Flux just reconciled, so the Git host shows a green check or a red cross. Rules:

- `address` is the URL of the **same** repository the source reads.
- the token needs write access to that repository.
- the only valid event source is a `Kustomization`, because only its events carry the commit hash.

Types such as `githubpullrequestcomment` comment on pull requests instead.

## 4. Receiver (events in)

```yaml
apiVersion: notification.toolkit.fluxcd.io/v1
kind: Receiver
metadata:
  name: shop-repo
  namespace: flux-system
spec:
  type: github
  events: ["ping", "push"]
  secretRef:
    name: webhook-token        # Secret with a "token" key
  resources:
    - kind: GitRepository
      name: flux-system
```

Steps:

1. Create the token Secret with a random `token` value.
2. Apply the Receiver. Read `status.webhookPath` (`kubectl get receiver`): it looks like `/hook/<hash>`.
3. Expose the `webhook-receiver` Service (port 80, forwards to port 9292 of notification-controller) with a LoadBalancer, Ingress or HTTPRoute.
4. In GitHub add a webhook: payload URL = your host + the path, secret = the token.

On a push the controller checks the HMAC signature, then asks source-controller to fetch now. The change then flows on to kustomize-controller. Other types: `gitlab`, `bitbucket`, `harbor`, `dockerhub`, `quay`, `acr`, `gcr`, `generic`, `generic-hmac`, `generic-oidc`. For a registry push, point a Receiver at an `ImageRepository` (GitHub uses the `package` event).

> **Note:** point a Receiver at a **source** (`GitRepository`, `OCIRepository`, `ImageRepository`), not at a `Kustomization`. When a source finds a new revision, everything downstream is told automatically. A polling `interval` stays as the safety net.

> **Key idea:** a `Provider` plus an `Alert` carry Flux events out to chat or to the Git commit status, and a `Receiver` turns a webhook into an immediate reconcile of a source.
