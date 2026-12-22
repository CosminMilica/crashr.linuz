---
title: "Flux architecture"
order: 1
level: flux-basics
summary: "Flux is a set of small controllers, the GitOps Toolkit, each owning one job and talking through custom resources."
topics: ["Flux", "GitOps Toolkit", "controllers", "CNCF"]
takeaways:
  - "Flux is a toolkit of small controllers that share only the Kubernetes API, each with its own custom resources."
  - "A source fetches and packages an artifact; a `Kustomization` or `HelmRelease` consumes it through `sourceRef`."
  - "One source can feed many consumers, so a repo is cloned once, not once per app."
  - "Objects reconcile on `spec.interval` and at once when spec or revision changes; manual edits are undone by default."
  - "`OCIRepository` makes Git optional at runtime, since controllers read only a registry."
---

## Many small controllers

Argo CD ships as one product with one `Application` kind. Flux is split into **controllers**, each one with its own custom resources. Together they are called the **GitOps Toolkit**. They share nothing except the Kubernetes API: one controller writes a status, the next one reads it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Flow from left to right. External sources are fetched by source-controller, which stores an artifact. Kustomize-controller and helm-controller read the artifact and apply it to the cluster. At the bottom, notification-controller sends a webhook trigger up to source-controller and receives events from the helm and kustomize controllers.">
    <defs><marker id="g0901-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 80H209" marker-end="url(#g0901-arrow)" />
    <path class="edge" d="M389 80H408V40H427" marker-end="url(#g0901-arrow)" />
    <path class="edge" d="M389 80H408V120H427" marker-end="url(#g0901-arrow)" />
    <path class="edge" d="M631 40H650V70H669" marker-end="url(#g0901-arrow)" />
    <path class="edge" d="M631 120H650V90H669" marker-end="url(#g0901-arrow)" />
    <path class="edge" d="M299 170V100" marker-end="url(#g0901-arrow)" />
    <path class="edge" d="M480 140V190H440" marker-end="url(#g0901-arrow)" />
    <text class="edge-label" x="345" y="135">webhook</text>
    <text class="edge-label" x="527" y="165">events</text>
    <g class="node node--muted"><rect x="1" y="60" width="170" height="40" rx="8" /><text x="86" y="80">external sources</text></g>
    <g class="node node--proc"><rect x="209" y="60" width="180" height="40" rx="8" /><text x="299" y="80">source-controller</text></g>
    <g class="node node--proc"><rect x="427" y="20" width="204" height="40" rx="8" /><text x="529" y="40">kustomize-controller</text></g>
    <g class="node node--proc"><rect x="427" y="100" width="204" height="40" rx="8" /><text x="529" y="120">helm-controller</text></g>
    <g class="node node--ok"><rect x="669" y="60" width="90" height="40" rx="8" /><text x="714" y="80">cluster</text></g>
    <g class="node node--call"><rect x="209" y="170" width="231" height="40" rx="8" /><text x="324" y="190">notification-controller</text></g>
  </svg>
  <figcaption>Sources are fetched once; the other controllers consume the result</figcaption>
</figure>

| Controller | Owns these kinds | Job |
|---|---|---|
| source-controller | `GitRepository`, `OCIRepository`, `HelmRepository`, `HelmChart`, `Bucket` | fetch, verify and package the desired state into an **artifact** |
| kustomize-controller | `Kustomization` | build manifests from an artifact and apply them |
| helm-controller | `HelmRelease` | install, upgrade, test, roll back Helm releases |
| notification-controller | `Provider`, `Alert`, `Receiver` | send events out (chat), take webhooks in |
| image-reflector and image-automation controllers | `ImageRepository`, `ImagePolicy`, `ImageUpdateAutomation` | scan registries and commit new tags to Git |

The first three are the core of this section. Notifications and image automation come in [Notifications]({{ site.baseurl }}{% link _gitops/10-03-notifications.md %}) and [Image automation]({{ site.baseurl }}{% link _gitops/10-01-image-automation.md %}). The docs also list newer pieces such as `ExternalArtifact` and the source-watcher controller (`ArtifactGenerator`); read their pages when you need to compose or split sources.

## Source, then apply

Two steps, two objects, always:

1. A **source** says where the files live and how to log in. It checks the origin on its `interval` and, when the revision changes, publishes a new artifact (a `.tar.gz` or an index file) inside the cluster.
2. A **consumer** (`Kustomization` or `HelmRelease`) points at the source with `sourceRef` and applies what is in the artifact.

One source can feed many consumers, so a repository is cloned once, not once per application. If you know Argo CD, an [`Application`]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %}) bundles both steps in one object; Flux keeps them apart.

## Reconciliation

Flux uses the word **reconcile** for "make the cluster equal to the desired state". Every Flux object reconciles on its `spec.interval` and also right away when its spec or its source revision changes. A `Kustomization` also **undoes manual edits** (`kubectl edit`) when it next runs; you either push to Git or suspend the object. This is the same job as [auto-sync with self-heal]({{ site.baseurl }}{% link _gitops/07-02-auto-sync.md %}), except it is the default.

All Flux CRDs carry a resource category, so one command lists them all (written here, not run):

```bash
kubectl get fluxcd -A
```

## Gitless GitOps

Git is the usual source, but not required. With `OCIRepository` the controllers read only a container registry, so the Git server is no longer a production dependency. You still write in Git; CI pushes the result as an OCI artifact. See [OCI artifacts]({{ site.baseurl }}{% link _gitops/10-05-oci-artifacts.md %}).

## The project

| Fact | Detail |
|---|---|
| Status | CNCF **Graduated** (accepted July 2019, incubating March 2021, graduated 30 November 2022) |
| Version | the docs show Flux 2.10 |
| Origin | created at Weaveworks; the company shut down in early 2024, the project carried on under the CNCF with maintainers from several companies |
| UIs | the docs list several (Flux Operator, Capacitor, Headlamp plugin, Freelens, a VS Code extension, Weave GitOps) |

> **Note:** Weave GitOps, the UI Weaveworks built, is still on that list, but check that it is maintained before you adopt it. In 2024 the Flux blog announced new corporate backers, and cloud providers such as Microsoft (Azure Arc) and AWS (EKS Anywhere) ship Flux as their GitOps engine.

> **Key idea:** Flux is not one program but a toolkit of controllers: sources fetch and package, `Kustomization` and `HelmRelease` apply, and every step is a custom resource you can read.
