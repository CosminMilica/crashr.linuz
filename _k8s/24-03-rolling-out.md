---
title: "Rolling out"
order: 3
level: pod-security
summary: "Introducing Pod Security levels to a live cluster without breaking it: warn first, dry-run the label, set cluster defaults and exemptions, and when to use something else."
topics: ["AdmissionConfiguration", "dry-run", "exemptions", "migration"]
takeaways:
  - "Roll out in steps: add `warn` and `audit`, dry-run the enforce label, fix the workloads, then enforce."
  - "`kubectl label --dry-run=server --overwrite` on a namespace warns about existing pods that would break the new level."
  - "A namespace with no labels gets no checks unless `defaults` are set in the API server's `AdmissionConfiguration`."
  - "Whoever can patch Namespaces can change these labels and switch protection off, so keep that away from tenants."
  - "Fixed levels cannot add rules or mutate pods; add a policy engine alongside Pod Security, never instead of it."
---

## Start quiet, end strict

Switching on `enforce: restricted` in a namespace full of old workloads would block every restart. The three modes exist so that you can go in steps. Each step is reversible by changing a label.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="Four steps in a row. Step one: set warn and audit at the target level. Step two: dry-run the enforce label and list existing pods that would fail. Step three: fix the workloads. Step four: set enforce, pinned to a version.">
    <defs><marker id="roll-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 55H185" marker-end="url(#roll-head)" />
    <path class="edge" d="M345 55H365" marker-end="url(#roll-head)" />
    <path class="edge" d="M525 55H545" marker-end="url(#roll-head)" />
    <g class="node node--muted"><rect x="5" y="20" width="160" height="70" rx="8" /><text x="85" y="42">1 warn and</text><text x="85" y="64">audit first</text></g>
    <g class="node node--call"><rect x="185" y="20" width="160" height="70" rx="8" /><text x="265" y="42">2 dry-run the</text><text x="265" y="64">enforce label</text></g>
    <g class="node node--proc"><rect x="365" y="20" width="160" height="70" rx="8" /><text x="445" y="42">3 fix the</text><text x="445" y="64">workloads</text></g>
    <g class="node node--ok"><rect x="545" y="20" width="150" height="70" rx="8" /><text x="620" y="42">4 enforce,</text><text x="620" y="64">pinned</text></g>
    <text class="edge-label" x="350" y="130">no pod is rejected until step 4</text>
  </svg>
  <figcaption>Nothing is blocked until the last step, and by then the violations are known and fixed</figcaption>
</figure>

1. **Warn and audit.** Add `warn` and `audit` labels at the level you want (`restricted` for new apps, `baseline` for old ones). Deploy as usual, read the warnings, and check the audit log.
2. **Dry-run the enforce label.** Ask the API server to evaluate a label without applying it. For existing pods that would break the level, it prints a warning:

    kubectl label --dry-run=server --overwrite namespace shop pod-security.kubernetes.io/enforce=restricted

3. **Fix the workloads.** Add the `securityContext` fields to the pod templates (the previous modules show a pod that passes), in a shared chart or kustomize base so every team gets the same result.
4. **Enforce.** Set `enforce` and `enforce-version`, and keep `warn` on.

System namespaces are the exception: CNI plugins, storage drivers and node agents need host access. Label those `privileged` explicitly, so the decision is visible and reviewed rather than a gap.

## Cluster defaults and exemptions

A namespace with no labels gets no checks. To close that gap, and to list exemptions, configure the controller in the API server's admission configuration file (passed to the API server with `--admission-control-config-file`):

```yaml
apiVersion: apiserver.config.k8s.io/v1
kind: AdmissionConfiguration
plugins:
  - name: PodSecurity
    configuration:
      apiVersion: pod-security.admission.config.k8s.io/v1
      kind: PodSecurityConfiguration
      defaults:
        enforce: baseline
        enforce-version: latest
        audit: restricted
        audit-version: latest
        warn: restricted
        warn-version: latest
      exemptions:
        usernames: []
        runtimeClasses: []
        namespaces: ["kube-system"]
```

| Part | Meaning |
|---|---|
| `defaults` | level and version used for a mode when the namespace has no label for it |
| `exemptions.namespaces` | namespaces the controller ignores completely |
| `exemptions.usernames` | users whose direct pod requests are ignored |
| `exemptions.runtimeClasses` | runtime classes (for example a sandboxed one) whose pods are ignored |

Labels on a namespace always beat the defaults. On a managed cluster you usually cannot edit this file; the provider may offer a setting instead, or you can use labels on every namespace and a policy that requires them.

> **Note:** Whoever can `update` or `patch` Namespace objects can change these labels and so switch the protection off. Keep that permission away from tenants, and watch for label changes in the audit log.

## When labels are not enough

The standards are a fixed list. You cannot add a rule ("images only from our registry"), change a pod ("add the default seccomp profile") or allow one exception for one pod. Two ways out:

| Need | Use |
|---|---|
| a stricter or different rule set, or exceptions per workload | an admission policy engine alongside Pod Security (ValidatingAdmissionPolicy, Kyverno, OPA Gatekeeper, Kubewarden), as covered in the Container & Kubernetes Security course |
| a default the pod did not ask for, such as seccomp on every pod | the kubelet's `seccompDefault` setting (see [Kernel layers]({{ site.baseurl }}{% link _k8s/24-04-kernel-layers.md %})), or a mutating policy |

Do not remove Pod Security when you add an engine. The two work together, and Pod Security costs nothing to keep.

The removed PodSecurityPolicy API is the thing to avoid: it was deprecated in v1.21 and removed in v1.25. If you inherit a cluster that migrated late, map each old policy to the closest standard, label namespaces in warn mode first, and delete the policies and their RBAC bindings.

> **Key idea:** Roll out Pod Security in steps: warn and audit, dry-run the enforce label, fix the workloads, then enforce with a pinned version. Set defaults and exemptions in the API server's admission configuration, keep exemptions short, and add a policy engine only for what the three fixed levels cannot say.
