---
title: "PR environments"
order: 5
level: argo-advanced
summary: "Deploy a preview of every labeled pull request with the Pull Request generator, and remove it on close."
topics: ["ApplicationSet", "pull request", "preview"]
takeaways:
  - "The Pull Request generator renders one Application per open PR and removes it when the PR closes."
  - "Name Applications and namespaces with `number` or `branch_slug`, since they must be valid DNS names."
  - "Polling defaults to 30 minutes; use the ApplicationSet webhook for instant previews."
  - "A PR runs whatever manifests its author wrote, so use a limited project and a maintainer-set label."
  - "The image must already exist, so build and push it in CI before labelling the PR."
---

## Idea

Reviewers can read a diff, but they trust a running page more. The **Pull Request generator** of an ApplicationSet asks the Git host for open pull requests and renders one Application per PR. When the PR closes, the Application disappears.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 146" role="img" aria-label="A pull request labeled preview is found by the ApplicationSet pull request generator, which creates an Application named after the pull request. The Application deploys into its own namespace. When the pull request is closed, the Application and its namespace contents are removed.">
    <defs><marker id="g0805-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 21H286" marker-end="url(#g0805-arrow)" />
    <path class="edge" d="M476 21H571" marker-end="url(#g0805-arrow)" />
    <path class="edge" d="M666 41V101" marker-end="url(#g0805-arrow)" />
    <path class="edge" d="M476 121H571" marker-end="url(#g0805-arrow)" />
    <text class="edge-label" x="238" y="13">polls</text>
    <text class="edge-label" x="523" y="13">creates</text>
    <text class="edge-label" x="711" y="76">deploys</text>
    <text class="edge-label" x="523" y="113">removes</text>
    <g class="node node--muted"><rect x="1" y="1" width="190" height="40" rx="8" /><text x="96" y="21">PR labeled preview</text></g>
    <g class="node node--proc"><rect x="286" y="1" width="190" height="40" rx="8" /><text x="381" y="21">ApplicationSet</text></g>
    <g class="node node--ok"><rect x="571" y="1" width="190" height="40" rx="8" /><text x="666" y="21">Application pr-42</text></g>
    <g class="node node--call"><rect x="286" y="101" width="190" height="40" rx="8" /><text x="381" y="121">PR closed</text></g>
    <g class="node node--ok"><rect x="571" y="101" width="190" height="40" rx="8" /><text x="666" y="121">namespace pr-42</text></g>
  </svg>
  <figcaption>One short-lived Application per open pull request, removed when the pull request closes</figcaption>
</figure>

It works with GitHub, GitLab, Gitea, Bitbucket (Server and Cloud, without label filters) and Azure DevOps. Check the [generator page](https://argo-cd.readthedocs.io/en/stable/operator-manual/applicationset/Generators-Pull-Request/) for the exact list in your version.

## The ApplicationSet

{% raw %}
```yaml
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: shop-preview
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
    - pullRequest:
        github:
          owner: acme
          repo: shop
          labels:
            - preview
          tokenRef:
            secretName: github-token
            key: token
        requeueAfterSeconds: 300
  template:
    metadata:
      name: 'shop-pr-{{.number}}'
    spec:
      project: previews
      source:
        repoURL: https://github.com/acme/shop.git
        targetRevision: '{{.head_sha}}'
        path: deploy/preview
      destination:
        server: https://kubernetes.default.svc
        namespace: 'pr-{{.number}}'
      syncPolicy:
        automated:
          prune: true
        syncOptions: [CreateNamespace=true]
```
{% endraw %}

## Parameters you can use in the template

| Parameter | Value |
|---|---|
| `number` | the PR number (unique, good for names) |
| `branch` | source branch name |
| `branch_slug` | the branch made safe for DNS names |
| `head_sha` | the commit to deploy |
| `head_short_sha` | the same, 8 characters |
| `author` | who opened the PR |
| `labels` | the PR labels |

Names and namespaces must be valid DNS names, so prefer `number` or `branch_slug` over a raw branch name.

## Try it

1. Apply the ApplicationSet. No Applications exist yet.
2. Open a pull request and add the label `preview`.
3. After the next poll the Application `shop-pr-N` appears and syncs.
4. Push another commit: `head_sha` changes and the preview updates.
5. Close the PR: the Application is removed.

## Make it fast and safe

- **Polling:** the default interval is 30 minutes. Lower `requeueAfterSeconds`, or better, set up the ApplicationSet webhook so PR events trigger generation at once ([webhooks]({{ site.baseurl }}{% link _gitops/08-03-webhooks.md %})). Enable pull request events in the Git host.
- **Token:** without `tokenRef`, requests are anonymous with a low rate limit and no private repos. Store the token as a secret ([Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %})).
- **Trust:** a PR runs whatever manifests its author wrote. Use a dedicated Argo CD project with a limited destination, require the label to be set by a maintainer, and never template `project` from PR data unless only admins can open PRs. The docs warn about this.
- **Cost:** every preview is a real workload. Set small resource requests and clean up on close.

> **Note:** The manifests come from the PR's own commit, but the image must already exist. Build and push it in CI first ([GitHub Actions]({{ site.baseurl }}{% link _gitops/06-12-github-actions.md %})), then label the PR.

> **Key idea:** The Pull Request generator turns "open PR with a label" into "running Application", and the Application goes away when the PR does.
