---
title: "Webhooks"
order: 3
level: argo-advanced
summary: "Cut the three-minute polling delay: let Git tell Argo CD about a push."
topics: ["webhooks", "refresh", "polling"]
takeaways:
  - "By default Argo CD polls each repo about every three minutes; a webhook triggers a refresh at once."
  - "A webhook only refreshes; whether it syncs depends on the sync policy."
  - "The endpoint is `/api/webhook`, with content type `application/json` and a secret in `argocd-secret`."
  - "Set a secret on an internet-facing endpoint, and lower `webhook.maxPayloadSizeMB` since there is no rate limit."
  - "The ApplicationSet controller has its own webhook server and needs its own ingress rule."
---

## Polling versus pushing

By default Argo CD asks each repository for changes about every **three minutes**. A webhook flips this: the Git host calls Argo CD right after a push, so the refresh starts at once.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 166" role="img" aria-label="A Git host sends a push event to the Argo CD API server at /api/webhook. The server verifies the shared secret and asks for a refresh of every Application that uses that repository, which then shows as OutOfSync or is synced. Polling every three minutes remains as the fallback.">
    <defs><marker id="g0803-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 21H291" marker-end="url(#g0803-arrow)" />
    <path class="edge" d="M471 21H581" marker-end="url(#g0803-arrow)" />
    <path class="edge" d="M671 121V41" marker-end="url(#g0803-arrow)" />
    <text class="edge-label" x="236" y="13">push event</text>
    <text class="edge-label" x="236" y="60">/api/webhook</text>
    <text class="edge-label" x="526" y="13">refresh</text>
    <g class="node node--proc"><rect x="1" y="1" width="180" height="40" rx="8" /><text x="91" y="21">Git host</text></g>
    <g class="node node--proc"><rect x="291" y="1" width="180" height="40" rx="8" /><text x="381" y="21">argocd-server</text></g>
    <g class="node node--ok"><rect x="581" y="1" width="180" height="40" rx="8" /><text x="671" y="21">Application</text></g>
    <g class="node node--muted"><rect x="501" y="121" width="260" height="40" rx="8" /><text x="631" y="141">poll every 3 min</text></g>
  </svg>
  <figcaption>The webhook only triggers an early refresh; polling stays as the safety net</figcaption>
</figure>

A webhook only triggers a refresh. Whether Argo CD then syncs depends on the sync policy ([automatic sync]({{ site.baseurl }}{% link _gitops/07-02-auto-sync.md %})).

## Set it up

1. **Expose the endpoint.** The API server listens on `/api/webhook`, for example `https://argocd.example.com/api/webhook`. The Git host must be able to reach it.
2. **Create the webhook in the Git host.** Payload URL as above, content type `application/json` (the form-encoded default is not supported), event type "push". Invent a random shared secret.
3. **Give Argo CD the same secret.** Put it in `argocd-secret` under the key for your provider.

| Provider | Key in `argocd-secret` |
|---|---|
| GitHub | `webhook.github.secret` |
| GitLab | `webhook.gitlab.secret` |
| Bitbucket Cloud | `webhook.bitbucket.uuid` |
| Bitbucket Server | `webhook.bitbucketserver.secret` |
| Gogs | `webhook.gogs.secret` |
| Azure DevOps | `webhook.azuredevops.username` and `.password` |

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: argocd-secret
  namespace: argocd
stringData:
  webhook.github.secret: "a-long-random-string"
```

Do not hand-edit this Secret in a GitOps setup. Keep the value in a sealed or external secret ([Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}), [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %})). The docs also allow a separate Secret: write `$name:key` as the value and label that Secret `app.kubernetes.io/part-of: argocd`.

## Good to know

- The secret is optional. Without it Argo CD still refreshes the matching apps, because payloads are treated as untrusted and only cause a refresh. With the endpoint on the open internet, set a secret anyway.
- The endpoint has no rate limit. Lower `webhook.maxPayloadSizeMB` in `argocd-cm` (default 50) to blunt abuse.
- A push to branch `x` also refreshes apps that track a tag named `x`. The handler does not tell them apart.
- Argo CD can also take webhooks from OCI registries, to refresh on a new artifact.
- The **ApplicationSet controller has its own webhook server** (a separate ClusterIP service), used by the Git and Pull Request generators. It needs its own ingress rule ([PR environments]({{ site.baseurl }}{% link _gitops/08-05-pr-environments.md %})).
- On a laptop cluster there is no public URL. Use a tunnel, or just wait for polling.

The Flux equivalent is a `Receiver` ([notifications]({{ site.baseurl }}{% link _gitops/10-03-notifications.md %})).

> **Note:** Check the current [webhook page](https://argo-cd.readthedocs.io/en/stable/operator-manual/webhook/) for the key names of your Argo CD version.

> **Key idea:** A webhook turns "refresh in up to three minutes" into "refresh now"; add a shared secret so strangers cannot trigger refreshes.
