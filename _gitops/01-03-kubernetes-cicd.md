---
title: "CI and CD"
order: 3
level: introduction
summary: "How CI and CD split in a GitOps setup, and why pull-based delivery beats a pipeline that pushes to the cluster."
topics: ["CI/CD", "push vs pull", "pipeline"]
takeaways:
  - "CI ends at the registry and Git; CD is the agent reconciling the cluster to Git."
  - "The pipeline builds the image, then commits the new tag to the manifests repo and never touches the cluster."
  - "Pull keeps cluster credentials inside the cluster; push stores them in CI and hides drift."
  - "After a failed push run the state is unknown; with pull it still equals the last good commit."
---

## Two jobs, two owners

| | CI (continuous integration) | CD (continuous delivery) |
|---|---|---|
| Question | does this change build and pass tests? | is the cluster running the approved version? |
| Input | source code | manifests in Git |
| Output | a tested **container image** in a registry | a cluster that matches Git |
| Runs in | a pipeline runner | the GitOps agent |
| Typical tools | GitHub Actions, Tekton, Jenkins | Argo CD, Flux |

In GitOps the pipeline **stops at the registry and Git**. It builds the image, then changes the image tag in the manifests repository (a commit or a PR). It never talks to the cluster. Delivery is the agent's job.

## Push or pull

<figure class="flow" style="--w: 565px">
  <svg viewBox="-2 -2 565 145" role="img" aria-label="Two rows. Top row, push model: a CI pipeline pushes to the cluster, using credentials stored in CI. Bottom row, pull model: an agent inside the cluster pulls from the Git repository, using an outbound connection only.">
    <defs><marker id="g0103-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 34H391" marker-end="url(#g0103-arrow)" />
    <path class="edge" d="M171 124H391" marker-end="url(#g0103-arrow)" />
    <text class="edge-label" x="281" y="20">push, credentials in CI</text>
    <text class="edge-label" x="281" y="110">pulls, outbound only</text>
    <g class="node node--call"><rect x="1" y="1" width="170" height="50" rx="8" /><text x="86" y="26">CI pipeline</text></g>
    <g class="node node--proc"><rect x="391" y="1" width="170" height="50" rx="8" /><text x="476" y="26">cluster</text></g>
    <g class="node node--ok"><rect x="1" y="91" width="170" height="50" rx="8" /><text x="86" y="116">agent in cluster</text></g>
    <g class="node node--proc"><rect x="391" y="91" width="170" height="50" rx="8" /><text x="476" y="116">Git repository</text></g>
  </svg>
  <figcaption>Push needs a way in; pull only needs a way out</figcaption>
</figure>

| | Push (pipeline runs `kubectl apply`) | Pull (agent reconciles) |
|---|---|---|
| Cluster credentials | stored in the CI system | stay inside the cluster |
| Cluster API exposure | must be reachable from CI | can be private |
| Drift | unseen until the next run | detected continuously |
| After a failed run | state is unknown | state still equals the last good commit |
| Many clusters | many credentials in CI | each cluster pulls for itself |

Pull is the GitOps default. Push still works for a first bootstrap or a tiny cluster, but you give up the last two properties of the [principles]({{ site.baseurl }}{% link _gitops/01-01-what-is-gitops.md %}).

> **Note:** a CI system that can write to the manifests repo is still powerful. Use a scoped token, and see [CI and infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}) for hardening.

## Where this course goes

- Building images: [Dockerfiles]({{ site.baseurl }}{% link _gitops/03-01-dockerfiles.md %}).
- Pipelines in the cluster: [Tekton]({{ site.baseurl }}{% link _gitops/06-01-tekton.md %}).
- Delivery: [Argo CD]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %}) and [Flux]({{ site.baseurl }}{% link _gitops/09-01-flux-architecture.md %}).

> **Key idea:** CI builds and tests an image and records the new version in Git; a pull-based CD agent inside the cluster deploys it, so the pipeline never needs cluster credentials.
