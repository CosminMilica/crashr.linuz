---
title: "Flux vs Argo CD"
order: 7
level: flux-in-practice
summary: "A side-by-side table of Flux and Argo CD, and a short list for choosing between them."
topics: ["Flux", "Argo CD", "comparison"]
takeaways:
  - "Both tools run in the cluster and pull from Git; the differences are in shape, not idea."
  - "Flux runs real Helm releases with remediation; Argo CD only uses `helm template`."
  - "Flux has built-in image automation and SOPS; Argo CD uses Image Updater and an operator for secrets."
  - "Flux tenancy is Kubernetes RBAC; Argo CD uses `AppProject`, its own RBAC and SSO."
  - "Pick Flux for composable controllers, Argo CD for the UI and central multi-cluster control; never run both on the same objects."
---

Both tools run **inside** the cluster and **pull** from Git (or an OCI registry), compare, and apply. Neither needs a CI job with cluster credentials. The differences are in shape, not in the idea. Part II covers Argo CD from [your first Application]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %}); the Flux basics start at [Flux architecture]({{ site.baseurl }}{% link _gitops/09-01-flux-architecture.md %}).

## 1. The biggest design difference: Helm

<figure class="flow" style="--w: 647px">
  <svg viewBox="-2 -2 647 145" role="img" aria-label="Two rows. Flux: chart, helm-controller, a real Helm release in the cluster. Argo CD: chart, helm template, Argo CD applies the rendered objects and tracks them itself.">
    <defs><marker id="g1007-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="127" height="40" rx="8" /><text x="64.5" y="21">Flux: chart</text></g>
    <g class="node node--proc"><rect x="238" y="1" width="163" height="40" rx="8" /><text x="319.5" y="21">helm-controller</text></g>
    <g class="node node--ok"><rect x="480" y="1" width="136" height="40" rx="8" /><text x="548" y="21">Helm release</text></g>
    <path class="edge" d="M128 21H238" marker-end="url(#g1007-arrow)" />
    <text class="edge-label" x="183" y="13">HelmRelease</text>
    <path class="edge" d="M401 21H480" marker-end="url(#g1007-arrow)" />
    <text class="edge-label" x="440.5" y="13">install</text>
    <g class="node node--muted"><rect x="1" y="101" width="154" height="40" rx="8" /><text x="78" y="121">Argo CD: chart</text></g>
    <g class="node node--proc"><rect x="226" y="101" width="145" height="40" rx="8" /><text x="298.5" y="121">helm template</text></g>
    <g class="node node--ok"><rect x="434" y="101" width="208" height="40" rx="8" /><text x="538" y="121">objects Argo CD owns</text></g>
    <path class="edge" d="M155 121H226" marker-end="url(#g1007-arrow)" />
    <text class="edge-label" x="190.5" y="113">render</text>
    <path class="edge" d="M371 121H434" marker-end="url(#g1007-arrow)" />
    <text class="edge-label" x="402.5" y="113">apply</text>
  </svg>
  <figcaption>Same chart, two lifecycles</figcaption>
</figure>

Argo CD uses Helm only as a template engine (`helm template`) and then manages the resulting objects itself. Flux's helm-controller performs real Helm actions: install, upgrade, test, rollback, uninstall. So with Flux a Helm release exists in the cluster, `helm list` sees it, and `HelmRelease` has remediation settings for failed upgrades. With Argo CD the unit is the Application and its resources, and Argo CD's own sync, hooks and health apply.

## 2. Comparison

| Topic | Flux | Argo CD |
|---|---|---|
| Shape | toolkit of small controllers (source, kustomize, helm, notification, image) with their own CRDs | API server, repo server and application controller around one `Application` CRD |
| UI | none from the project; community UIs exist (Flux Operator, Headlamp plugin, others) | built-in web UI, CLI and API through the API server |
| Pull model | controllers in the cluster pull sources and apply | application controller in the cluster compares live state with the repo server's rendered manifests |
| Multi-tenancy | Kubernetes RBAC: namespaces, `serviceAccountName` impersonation, lockdown flags | `AppProject` objects and Argo CD's own RBAC and SSO, plus Applications in any namespace |
| Helm | real Helm releases through helm-controller | `helm template`, then Argo CD applies the result |
| Image updates | built in: `ImageRepository`, `ImagePolicy`, `ImageUpdateAutomation` | separate project, Argo CD Image Updater (argoproj-labs) |
| Secrets | SOPS decryption built into kustomize-controller; ESO and others also work | no built-in decryption of Git content: its Secret Management page recommends operators that create the Secret in the cluster (Sealed Secrets, External Secrets) over manifest-generation plugins |
| Multi-cluster | one Flux per cluster, or `kubeConfig` on a Kustomization or HelmRelease | one Argo CD with cluster credentials stored as Secrets, scaled out with ApplicationSets |
| Ordering | `dependsOn`, health checks, `wait` | sync waves and hooks |
| Progressive delivery | Flagger | Argo Rollouts |
| Webhooks and alerts | `Receiver`, `Alert`, `Provider` | webhook endpoint on the API server, notifications |
| Artifacts | OCI artifacts as a first-class source, with cosign verification | OCI images and OCI Helm charts as an Application source (`repoURL: oci://…`); check the docs for signature checks |

Versions current in December 2026: Flux 2.10 (Flagger 1.45), Argo CD 3.6, Argo Rollouts 1.11. Both are CNCF **graduated** projects: Flux since 30 November 2022, Argo (with Argo CD) since 6 December 2022.

## 3. When to pick which

Pick **Flux** when:

- you want everything as Kubernetes objects and Git, with no API server or UI to operate;
- many teams share clusters and you want plain RBAC impersonation as the tenant model;
- you need real Helm releases, with rollback and tests;
- you want image automation and SOPS without extra projects;
- you like building a platform out of small APIs.

Pick **Argo CD** when:

- people want a UI to see sync state, diffs and resource trees;
- one central place should manage many clusters and give teams self-service;
- you want Argo CD's own SSO and RBAC for who may see and sync what;
- you want ApplicationSets to generate apps per cluster or pull request.

Either choice is sound. Switching later means rewriting the CRDs that describe delivery, because your manifests, Helm charts and Kustomize overlays stay the same. Do not run both on the same objects: two controllers would fight over them.

> **Note:** features and projects around both tools change quickly. Treat the table as a map for 2026 and check each project's docs before a big decision.

> **Key idea:** Flux and Argo CD both pull from Git in the cluster; choose Flux for composable controllers, real Helm releases and RBAC-based tenancy, and Argo CD for its UI and central multi-cluster control.
