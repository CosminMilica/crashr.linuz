---
title: "Admission labels"
order: 2
level: pod-security
summary: "How the built-in Pod Security admission controller applies a level to a namespace: the enforce, audit and warn modes, version pins and what happens with Deployments."
topics: ["Pod Security admission", "namespace labels", "enforce", "warn"]
takeaways:
  - "Pod Security admission is configured purely by labels on a Namespace, such as `pod-security.kubernetes.io/enforce`."
  - "`enforce` rejects, `audit` records in the audit log, and `warn` prints a client warning; the modes are independent."
  - "Without a `-version` pin, rules follow the cluster version, so an upgrade can tighten an untouched namespace."
  - "It checks pods only: a violating Deployment is accepted and only its ReplicaSet events show the failure, so keep `warn` on."
  - "Never exempt built-in controller service accounts, or everyone who can create a Deployment is exempted too."
---

## A controller that reads labels

The Pod Security admission controller is built into the API server and has been stable since v1.25. It is on by default. It has no objects of its own: you configure it with **labels on a Namespace**. When a pod is created or updated, the controller reads the labels of the pod's namespace, compares the pod to the level they name, and acts on the result.

For a deeper look at where admission sits in a request and at the policy engines that go beyond it, see [Pod Security Admission]({{ site.baseurl }}{% link _ctr/11-04-pod-security-admission.md %}) and [Admission policy]({{ site.baseurl }}{% link _ctr/11-05-admission-policy.md %}) in the Container & Kubernetes Security course.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>pod-security.kubernetes.io/</code><small>fixed prefix</small></span>
    <span class="part part--1"><code>enforce</code><small>mode</small></span>
    <span class="part part--plain"><code>=</code><small>is</small></span>
    <span class="part part--2"><code>restricted</code><small>level</small></span>
  </div>
  <figcaption>One label names a mode and the level to check it against; a namespace can carry all three modes at different levels</figcaption>
</figure>

## Three modes

| Mode | If the pod breaks the level | Typical use |
|---|---|---|
| `enforce` | the pod is **rejected** | the level you require now |
| `audit` | the pod is accepted; an annotation lands on the event in the audit log | measure violations quietly |
| `warn` | the pod is accepted; the client prints a warning | show developers the problem as they deploy |

The modes are independent, so a namespace can enforce one level and warn about a stricter one. The level is one of `privileged`, `baseline` and `restricted`.

Each mode has an optional second label, `<mode>-version`, that pins the rules to the standard as it was in a given Kubernetes minor version (or `latest`). Without a pin, the rules follow the cluster version, so an upgrade can tighten a namespace that nobody touched. Pin the enforce version, and move the pin on purpose.

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: shop
  labels:
    pod-security.kubernetes.io/enforce: baseline
    pod-security.kubernetes.io/enforce-version: v1.38
    pod-security.kubernetes.io/audit: restricted
    pod-security.kubernetes.io/warn: restricted
```

This namespace refuses baseline violations, and warns and audits everything that would fail restricted: the next step is visible before it is mandatory.

## Pods made by controllers

Most pods come from a Deployment, Job or other workload object. The controller creates them later, not the user who applied the manifest. That decides which mode can act where:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="A Deployment is created first, and the controllers then create a ReplicaSet and a pod. The audit and warn modes check the pod template at the Deployment, so the user sees a warning at apply time. The enforce mode checks only the pod, so a violating pod is rejected later and the Deployment itself is accepted.">
    <defs><marker id="adm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 50H250" marker-end="url(#adm-head)" />
    <path class="edge" d="M410 50H470" marker-end="url(#adm-head)" />
    <text class="edge-label" x="220" y="34">creates</text>
    <text class="edge-label" x="440" y="34">creates</text>
    <g class="node node--proc"><rect x="10" y="20" width="180" height="60" rx="8" /><text x="100" y="42">Deployment</text><text x="100" y="64">pod template</text></g>
    <g class="node node--muted"><rect x="250" y="20" width="160" height="60" rx="8" /><text x="330" y="55">ReplicaSet</text></g>
    <g class="node node--proc"><rect x="470" y="20" width="220" height="60" rx="8" /><text x="580" y="55">Pod</text></g>
    <g class="node node--call"><rect x="10" y="110" width="180" height="44" rx="8" /><text x="100" y="132">warn, audit</text></g>
    <g class="node node--call"><rect x="470" y="110" width="220" height="44" rx="8" /><text x="580" y="132">warn, audit, enforce</text></g>
  </svg>
  <figcaption>Enforce acts only on pods; warn and audit also look at the template, so mistakes show up at apply time</figcaption>
</figure>

The result of a violation is therefore easy to miss: the Deployment is accepted, its ReplicaSet fails to create pods, and the only trace is in the ReplicaSet's events. Keep `warn` on next to `enforce`, so the same problem also shows up when the manifest is applied.

## Exemptions

The controller can be told to ignore some requests altogether (none of the three modes runs). An exemption is one of:

| Dimension | Ignored requests |
|---|---|
| Usernames | those from an exempt authenticated or impersonated user |
| RuntimeClass names | pods, and workload templates, naming an exempt runtime class |
| Namespaces | pods and workload templates in an exempt namespace |

Exemptions are listed in the API server's admission configuration (next module); they cannot be set with labels.

> **Note:** Do not exempt the service accounts of built-in controllers, such as the ReplicaSet controller. Exempting one would silently exempt everyone who is allowed to create a Deployment. Exempting an end user only helps when that user creates a bare pod, because their Deployments are still turned into pods by the controllers.

## What it does not recheck

Updates that touch only some fields are never denied, even if the pod already breaks the level: any metadata change except the seccomp and AppArmor annotations, valid changes to `activeDeadlineSeconds`, and valid changes to `tolerations`. The check runs on new pods and on updates that change the security-relevant parts, and it never evicts a running pod. Changing a label on a namespace therefore does not affect pods that already run.

The API server exports three counters for the controller: `pod_security_evaluations_total`, `pod_security_exemptions_total` and `pod_security_errors_total`. A non-fatal error makes it fall back to the latest restricted profile, so watch the error counter after an upgrade.

> **Key idea:** Pod Security admission turns a namespace label into a rule: `enforce` rejects, `audit` records and `warn` tells the user. Enforce acts on pods only, so keep warn and audit on for Deployments and Jobs, and pin a version so upgrades do not change the rules.
