---
title: "Static analysis"
order: 4
level: k8s-ops
summary: "Catch a privileged Pod or a missing limit in a pull request instead of in production: manifest and Helm scanners in CI, and how they fit with admission control."
topics: ["shift left", "kube-linter", "Trivy", "Helm"]
takeaways:
  - "A static analyser reads manifests in the pull request, with no cluster needed, when a fix is cheapest."
  - "Pick one or two scanners such as kube-linter, Trivy `config` or Kubescape, plus `kubeconform` for schema typos."
  - "Run `helm template` with each environment's values and scan the rendered output, not the raw chart."
  - "Start with a short mandatory list, and review every suppression like code."
  - "Static analysis sees only what is declared, so keep admission control as the enforcing gate behind it."
---

## Fix it before it ships

A manifest is code that decides how risky a workload is: `privileged: true`, no resource limits, a `latest` tag, a service account token nobody needs. The author may not know the organisation's rules, or may simply slip. A **static analyser** reads the YAML (no cluster needed) and reports such issues in the pull request, when the fix is cheapest. This is the same "shift left" idea as image scanning in [Scanning & patching]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %}).

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="A pull request with manifests or a Helm chart goes to CI. CI renders the chart to plain YAML, then runs a schema check and one or more scanners. A failure blocks the merge. A pass lets the change reach the cluster, where admission control makes the same kind of check again as the enforcing gate.">
    <defs><marker id="sa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="120" height="44" rx="8" /><text x="61" y="52">pull request</text></g>
    <g class="node node--proc"><rect x="161" y="30" width="150" height="44" rx="8" /><text x="236" y="52">render YAML</text></g>
    <g class="node node--call"><rect x="351" y="30" width="170" height="44" rx="8" /><text x="436" y="52">schema + scan</text></g>
    <g class="node node--muted"><rect x="351" y="100" width="170" height="40" rx="8" /><text x="436" y="120">merge blocked</text></g>
    <g class="node node--ok"><rect x="561" y="30" width="198" height="44" rx="8" /><text x="660" y="52">admission control</text></g>
    <path class="edge" d="M121 52H161" marker-end="url(#sa-head)" />
    <path class="edge" d="M311 52H351" marker-end="url(#sa-head)" />
    <path class="edge" d="M521 52H561" marker-end="url(#sa-head)" />
    <path class="edge" d="M436 74V100" marker-end="url(#sa-head)" />
    <text class="edge-label" x="541" y="22">pass</text>
    <text class="edge-label" x="472" y="92">fail</text>
  </svg>
  <figcaption>CI gives fast feedback to the author; admission is the gate that cannot be skipped</figcaption>
</figure>

## The tools

All of these are open source, run in CI as a single command and exit non-zero when a check fails.

| Tool | What it checks | Example |
|---|---|---|
| **kube-linter** | security and best-practice checks on manifests and Helm charts (privileged, root, missing limits, writable root filesystem, `latest`) | `kube-linter lint ./deploy` |
| **kubesec** | scores a Pod or workload against a list of hardening features, with advice | `kubesec scan pod.yaml` |
| **Trivy** (`config`) | misconfiguration scanning of Kubernetes YAML, Helm, Terraform and Dockerfiles with built-in checks; the same tool you may already use for images | `trivy config ./deploy` |
| **Checkov** | policy checks over Kubernetes, Helm, Terraform, CloudFormation and more | `checkov -d ./deploy` |
| **Kubescape** | checks against frameworks such as NSA-CISA hardening and the CIS benchmark, on files, Helm charts or a live cluster | `kubescape scan ./deploy` |
| **kubeconform** | not security: validates manifests against the API schema, so typos in field names are caught | `kubeconform -strict -summary ./deploy` |
| **Conftest** (OPA) | your own rules in Rego, for house policy such as "every Deployment has an owner label" | `conftest test ./deploy` |

Pick one or two. They overlap, and each ships hundreds of checks: the work is not installing but **choosing which checks are mandatory**.

> **Note:** the older Kubernetes manifest validator `kubeval` is archived; `kubeconform` is the usual replacement. Tools come and go: what stays is the habit of one scan step in CI that fails the build.

## Helm charts: scan what will be applied

A chart is a template. Scanning the template files misses everything that depends on `values.yaml`, and one chart may yield a hardened Pod in dev and a root Pod in prod. So **render first, with each environment's values**, and scan the output:

```
helm template myapp ./chart -f values-prod.yaml > rendered-prod.yaml
kubeconform -strict -summary rendered-prod.yaml
trivy config rendered-prod.yaml
```

Several scanners can also read the chart directory directly and render it themselves. Either way, check that the values used in CI are the ones used to deploy.

A minimal pipeline step might look like this (the same idea fits any CI system):

```yaml
- name: Lint manifests
  run: |
    kubeconform -strict -summary k8s/
    kube-linter lint k8s/
    trivy config --exit-code 1 --severity HIGH,CRITICAL k8s/
```

## Make the results useful

- **Fail on a short, agreed list first**: privileged containers, host namespaces, `hostPath`, running as root, no resource limits, mutable tags. Add checks as teams catch up. A scanner that fails on 400 findings on day one gets turned off.
- **Suppressions are reviewed code.** Every tool lets you ignore a check with an annotation or a config entry. Require a reason and a reviewer, and search for them now and then.
- **Same rules as admission.** If CI allows what Pod Security Admission or your policy engine denies, developers merge a change that fails at deploy time. Share the intent: for example, test with the same Pod Security Standard (`restricted`) level you enforce in the cluster. The Pod security section covers admission and policy engines.
- **Scan the cluster too.** Files in Git are what was *meant*; the live cluster is what *is*. Tools such as Kubescape or Trivy can also scan running resources, which catches objects made by hand or by an operator, and drift from Git. This is the Kubernetes form of the "compare running with planned" check in Part I.
- **Scan more than Pods.** RBAC objects, Services of type `LoadBalancer`, Ingresses without TLS, and NetworkPolicies (or their absence) matter as much as a securityContext.

## What static analysis cannot see

It reads what is *declared*. It does not know that a base image contains a vulnerable library (image scanning), that a mutating webhook changes the Pod after CI, that a Helm chart pulls a subchart at deploy time, or that someone applied a different manifest by hand. It is cheap, fast and early: a good first filter, never the only control.

> **Key idea:** render every chart with its real values, run one or two scanners and a schema check in CI with a short set of mandatory checks, review every suppression, and keep admission control as the enforcing gate behind it.
