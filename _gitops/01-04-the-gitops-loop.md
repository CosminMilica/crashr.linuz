---
title: "The loop"
order: 4
level: introduction
summary: "The GitOps loop (deploy, monitor, detect drift, act) and the usual layout: app repo, CI, registry, manifests repo, agent."
topics: ["reconcile loop", "repositories", "multicluster"]
takeaways:
  - "The agent loops forever: deploy, monitor, detect drift, take action."
  - "A rollback is just applying an older commit."
  - "Agents re-check on an interval of minutes; a webhook can wake them sooner."
  - "Keep application code and deployment config in separate repos so a code commit is not a deploy."
  - "Adding a cluster means adding a folder or an object in the manifests repo."
---

## Four steps, forever

The agent repeats one cycle. It does not matter whether a commit arrives or someone edits the cluster: the cycle compares and acts.

<figure class="flow" style="--w: 755px">
  <svg viewBox="-2 -2 755 95" role="img" aria-label="Four steps in a row: deploy, monitor, detect drift, take action. An arrow leads from take action back to monitor, so the cycle repeats.">
    <defs><marker id="g0104a-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 26H201" marker-end="url(#g0104a-arrow)" />
    <path class="edge" d="M351 26H401" marker-end="url(#g0104a-arrow)" />
    <path class="edge" d="M551 26H601" marker-end="url(#g0104a-arrow)" />
    <path class="edge" d="M676 51V89H276V51" marker-end="url(#g0104a-arrow)" />
    <text class="edge-label" x="476" y="78">repeat</text>
    <g class="node node--proc"><rect x="1" y="1" width="150" height="50" rx="8" /><text x="76" y="26">Deploy</text></g>
    <g class="node node--proc"><rect x="201" y="1" width="150" height="50" rx="8" /><text x="276" y="26">Monitor</text></g>
    <g class="node node--call"><rect x="401" y="1" width="150" height="50" rx="8" /><text x="476" y="26">Detect drift</text></g>
    <g class="node node--ok"><rect x="601" y="1" width="150" height="50" rx="8" /><text x="676" y="26">Take action</text></g>
  </svg>
  <figcaption>Monitor, compare, act, repeat</figcaption>
</figure>

| Step | What happens |
|---|---|
| **Deploy** | apply the manifests found in Git |
| **Monitor** | watch the repo (new commits) and the cluster (live objects) |
| **Detect drift** | diff desired state against live state |
| **Take action** | apply Git's version again, or report; a rollback is just an older commit |

Agents do not poll the repo only: Argo CD and Flux re-check on an interval (minutes) and can be woken by a webhook for speed. See [webhooks]({{ site.baseurl }}{% link _gitops/08-03-webhooks.md %}).

## Two repositories

Keep **application code** and **deployment config** apart. A code commit is not a deploy, and a config change should not rebuild the image.

<figure class="flow" style="--w: 763px">
  <svg viewBox="-2 -2 763 145" role="img" aria-label="Top row: app repo, CI pipeline, registry. Bottom row: manifests repo, GitOps engine, clusters. App repo pushes code to the CI pipeline, which pushes an image to the registry and commits the new tag to the manifests repo. The GitOps engine pulls from the manifests repo and applies to the clusters.">
    <defs><marker id="g0104b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M159 26H301" marker-end="url(#g0104b-arrow)" />
    <path class="edge" d="M459 26H601" marker-end="url(#g0104b-arrow)" />
    <path class="edge" d="M420 51V71H680V91" marker-end="url(#g0104b-arrow)" />
    <path class="edge" d="M601 116H459" marker-end="url(#g0104b-arrow)" />
    <path class="edge" d="M301 116H159" marker-end="url(#g0104b-arrow)" />
    <text class="edge-label" x="230" y="16">code push</text>
    <text class="edge-label" x="530" y="16">push image</text>
    <text class="edge-label" x="550" y="64">commit new tag</text>
    <text class="edge-label" x="530" y="106">pull</text>
    <text class="edge-label" x="230" y="106">apply</text>
    <g class="node node--proc"><rect x="1" y="1" width="158" height="50" rx="8" /><text x="80" y="26">app repo</text></g>
    <g class="node node--proc"><rect x="301" y="1" width="158" height="50" rx="8" /><text x="380" y="26">CI pipeline</text></g>
    <g class="node node--muted"><rect x="601" y="1" width="158" height="50" rx="8" /><text x="680" y="26">registry</text></g>
    <g class="node node--proc"><rect x="601" y="91" width="158" height="50" rx="8" /><text x="680" y="116">manifests repo</text></g>
    <g class="node node--ok"><rect x="301" y="91" width="158" height="50" rx="8" /><text x="380" y="116">GitOps engine</text></g>
    <g class="node node--proc"><rect x="1" y="91" width="158" height="50" rx="8" /><text x="80" y="116">clusters</text></g>
  </svg>
  <figcaption>Image goes to the registry, the new tag goes to Git, the engine does the rest</figcaption>
</figure>

## One engine, many clusters

The engine can run **inside** the cluster it manages, or run in one hub cluster and manage others. Either way every cluster ends up with a path in the manifests repo, so adding a cluster means adding a folder or an object. Layouts are in [overlays]({{ site.baseurl }}{% link _gitops/04-04-overlays.md %}) and [multi-cluster]({{ site.baseurl }}{% link _gitops/08-04-multi-cluster.md %}).

> **Key idea:** the engine endlessly deploys, monitors, detects drift and acts; feed it from a separate manifests repository, so that CI only changes an image tag there and never touches the cluster.
