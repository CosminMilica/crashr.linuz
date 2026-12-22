---
title: "Pod Security Admission"
order: 4
level: pod-security
summary: "The built-in guard that replaced PodSecurityPolicy: the three Pod Security Standards, the namespace labels for enforce, audit and warn, and a safe way to roll them out."
topics: ["Pod Security Standards", "PSA", "namespace labels", "PodSecurityPolicy"]
takeaways:
  - "PodSecurityPolicy was removed in 1.25; Pod Security Admission with three standards replaced it."
  - "`privileged` is open, `baseline` blocks known escapes, and `restricted` adds non-root, dropped capabilities and seccomp."
  - "A namespace label sets the mode: `enforce` rejects, `audit` annotates the audit log, `warn` tells the user."
  - "PSA checks Pods only, skips static pods, and cannot mutate or add custom rules; whoever edits namespace labels can turn it off."
  - "Roll out with `warn` and `audit` first, test with `--dry-run=server`, then enforce where the namespace passes."
---

## What replaced PodSecurityPolicy

Early Kubernetes books describe **PodSecurityPolicy** (PSP): a cluster object that said which pod specs were allowed, and RBAC that said who could "use" a policy. It was hard to reason about, easy to get wrong (a pod was matched against whichever allowed policy happened to fit), and hard to roll out. It was deprecated in 1.21 and **removed in Kubernetes 1.25**. If a guide tells you to create a `PodSecurityPolicy`, it is out of date.

Two things replaced it:

| Need | Replacement |
|---|---|
| Three ready-made levels, switched on per namespace with a label | **Pod Security Standards** (PSS) enforced by the built-in **Pod Security Admission** (PSA) controller: stable and on by default since 1.25 |
| Anything custom: your own rules, mutation, exceptions | an admission policy engine: ValidatingAdmissionPolicy, Kyverno or Gatekeeper (next module) |

## The three standards

The standards are a fixed list of checks, from open to strict. They are defined by the Kubernetes project, so every cluster means the same by "restricted".

| Level | For | What it forbids (short version) |
|---|---|---|
| `privileged` | trusted system workloads: CNI, storage drivers, node agents | nothing: unrestricted |
| `baseline` | most workloads that you cannot rewrite today | known privilege escalations: `privileged`, host namespaces (`hostNetwork`, `hostPID`, `hostIPC`), `hostPath` volumes, host ports, capabilities beyond a short default list, `Unconfined` seccomp, non-default AppArmor and SELinux settings, unmasked `/proc`, unsafe sysctls |
| `restricted` | security-critical apps and new workloads | everything in baseline, **plus**: only safe volume types, `runAsNonRoot: true` and no UID 0, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]` (only `NET_BIND_SERVICE` may be added), and a `seccompProfile` of `RuntimeDefault` or `Localhost` |

Restricted is exactly the hardened pod of the previous module, minus `readOnlyRootFilesystem` and `appArmorProfile`, which the standard does not require. Baseline is what a pod looks like when it only avoids the obvious escape settings. The baseline capability list contains `CHOWN`, `DAC_OVERRIDE`, `KILL`, `SETUID`, `SETGID`, `NET_BIND_SERVICE` and a few more of the runtime defaults; anything like `SYS_ADMIN` is refused.

## Namespace labels

PSA is configured with labels on the **namespace**. Each label sets a **mode** and the level to check against:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>pod-security.kubernetes.io/</code><small>fixed prefix</small></span>
    <span class="part part--1"><code>enforce</code><small>mode</small></span>
    <span class="part part--plain"><code>=</code><small>is</small></span>
    <span class="part part--2"><code>restricted</code><small>level</small></span>
  </div>
  <figcaption>One label = one mode + one level; a namespace can carry all three modes with different levels</figcaption>
</figure>

| Mode | When a pod breaks the level | Use it for |
|---|---|---|
| `enforce` | the API server **rejects** the pod | the level you require now |
| `audit` | the pod is allowed; an annotation is added to the audit-log event | finding violations without telling users |
| `warn` | the pod is allowed; the user gets a warning in the API response (visible in `kubectl`) | letting developers see the problem as they deploy |

Each mode also has a `-version` label (`pod-security.kubernetes.io/enforce-version: v1.31`, or `latest`). Pin a version so that a cluster upgrade does not suddenly tighten the rules for a namespace.

```
apiVersion: v1
kind: Namespace
metadata:
  name: shop
  labels:
    pod-security.kubernetes.io/enforce: baseline
    pod-security.kubernetes.io/enforce-version: v1.31
    pod-security.kubernetes.io/audit: restricted
    pod-security.kubernetes.io/warn: restricted
```

This namespace requires baseline today, while auditing and warning at restricted, so teams see how far they are from the next step.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="A create-Pod request reaches the Pod Security Admission controller. The controller reads the labels of the pod's namespace and checks the pod against the level in each mode. If the enforce level is broken the request is rejected. If the audit level is broken an annotation is added to the audit log. If the warn level is broken a warning is returned to the user.">
    <defs><marker id="psa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 94H181" marker-end="url(#psa-head)" />
    <path class="edge" d="M381 94L481 32" marker-end="url(#psa-head)" />
    <path class="edge" d="M381 94H481" marker-end="url(#psa-head)" />
    <path class="edge" d="M381 94L481 156" marker-end="url(#psa-head)" />
    <g class="node node--proc"><rect x="1" y="72" width="130" height="44" rx="8" /><text x="66" y="94">create Pod</text></g>
    <g class="node node--call"><rect x="181" y="64" width="200" height="60" rx="8" /><text x="281" y="82">PSA reads</text><text x="281" y="106">namespace labels</text></g>
    <g class="node node--call"><rect x="481" y="10" width="218" height="44" rx="8" /><text x="590" y="32">enforce: reject</text></g>
    <g class="node node--muted"><rect x="481" y="72" width="218" height="44" rx="8" /><text x="590" y="94">audit: log it</text></g>
    <g class="node node--muted"><rect x="481" y="134" width="218" height="44" rx="8" /><text x="590" y="156">warn: tell user</text></g>
  </svg>
  <figcaption>The three modes are independent checks of the same pod</figcaption>
</figure>

## What PSA does and does not cover

- It checks **Pods**. For Deployments, Jobs and other controllers, `enforce` cannot reject the Deployment (the controller creates the pod later), so only `audit` and `warn` run on the template. The Deployment is accepted and then its ReplicaSet fails to create pods: look at the ReplicaSet's events if a rollout is stuck. Use `warn` too, so that the error appears at apply time.
- It applies to **new and updated pods** only. Existing pods keep running; changing a label does not evict anything.
- It does not see **static pods**: the kubelet starts them from a file on the node, with no API admission.
- It has a **fixed rule list**. You cannot add a rule ("images only from our registry"), mutate a pod ("add the default seccomp profile") or make one exception for one pod. A namespace with a PSA label that breaks one agent gets a more open label, or the agent moves to another namespace.
- It can be given **exemptions** in the API server's `AdmissionConfiguration`: by user name, by namespace or by RuntimeClass name. Keep this list short and reviewed: an exempt namespace is an unprotected one.
- Whoever can **edit namespace labels** can turn PSA off. Restrict `update` and `patch` on namespaces with RBAC (the Authorization section), and watch for it in the audit log.

## Rolling it out

1. **Inventory.** Find the system namespaces that need `privileged` (CNI, CSI, node agents, the cluster's own add-ons) and label those `privileged` explicitly, so the decision is visible.
2. **Warn first.** For application namespaces, add only `warn` and `audit` at `restricted` (or `baseline` for old workloads). Deploy as usual and collect the warnings.
3. **Dry-run the label.** The API server can evaluate a label without applying it; the output lists the existing pods that would violate it:

```
kubectl label --dry-run=server --overwrite ns shop \
  pod-security.kubernetes.io/enforce=restricted
```

4. **Fix the workloads** with the securityContext of the previous module, in a shared chart or template.
5. **Enforce** at the level the namespace can pass; start with `baseline` if `restricted` is still far away, and write down who owns each namespace left at `privileged`.
6. **Set a cluster default** for new namespaces in the API server's `AdmissionConfiguration` (for example: enforce `baseline`, warn and audit `restricted`), so a namespace created with no labels is not wide open.

> **Note:** PSA treats the pod spec only. It does not check images, RBAC, network exposure or what a pod's service account may do. It is one layer, and the cheapest one to switch on.

> **Key idea:** PSA is the built-in, label-driven replacement for PodSecurityPolicy: `privileged`, `baseline` and `restricted` standards, checked in `enforce`, `audit` and `warn` modes per namespace. Roll out with warn and audit, enforce where the namespace passes, and guard who may edit the labels.
