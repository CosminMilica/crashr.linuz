---
title: "Staying current"
order: 6
level: k8s-ops
summary: "Kubernetes releases about three times a year and supports each minor version for roughly 14 months. Version skew rules, upgrade order, managed upgrades and how to hear about security fixes."
topics: ["release cadence", "version skew", "upgrades", "CVE feed"]
takeaways:
  - "Fixes ship only for the newest three minor versions, about 14 months each, so an idle cluster falls out of support."
  - "Read the release notes and find removed APIs first, using the deprecation metric or tools like pluto and kubent."
  - "You cannot skip a minor on the control plane; upgrade it first, then nodes within version skew."
  - "Add-ons and webhooks have their own version matrices, and a broken fail-closed webhook can block every deploy."
  - "On managed clusters the provider upgrades the control plane, but node pools, add-ons and images stay yours."
---

## Why upgrades are a security control

Kubernetes has security bugs like any large project: API server flaws, kubelet and runtime issues, bugs in storage and network components. Fixes are released only for the **newest few minor versions**. Run a version that is out of support and a published CVE becomes a bug you can only live with. The books' advice, to subscribe to the announce list, is still right, but the job is bigger now: a steady upgrade habit, not a yearly project.

## The release rhythm

| Fact | Value |
|---|---|
| New minor version (1.N) | about three a year |
| Supported minor versions | the three most recent |
| Support length of one minor | roughly 14 months: about a year of patch releases plus a couple of months to finish upgrading |
| Patch releases | `1.N.x`, regular, carry bug and security fixes |
| Deprecations | an API is deprecated, then removed some releases later, with warnings in between |

Check the exact dates on the release page of kubernetes.io before you plan: the rule is stable, the calendar is not. Practical consequence: a cluster left alone for a year falls out of support, and by then it is several minors behind, each of which must be crossed in turn.

## Version skew: what may differ

Components talk to each other across versions, within limits. Roughly (check the "version skew policy" page for the version you run):

| Component | Allowed difference from the API server |
|---|---|
| other API servers in an HA setup | at most one minor |
| `kubelet` | not newer; up to three minors older in current versions (two before) |
| `kube-proxy` | not newer; up to three minors older, and within three minors of the kubelet on its node |
| controller manager, scheduler | not newer; up to one minor older |
| `kubectl` | one minor either way |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 170" role="img" aria-label="Upgrade order for one minor version. Step one: back up etcd and read the release notes and deprecations. Step two: upgrade the control plane, API servers first and then controller manager, scheduler and add-ons. Step three: upgrade nodes, one pool or batch at a time, by cordoning, draining and replacing each node. Step four: test and watch. Nodes may run older than the control plane within the skew limit but never newer.">
    <defs><marker id="sc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="160" height="60" rx="8" /><text x="81" y="52">1 prepare</text><text x="81" y="72">notes, backup</text></g>
    <g class="node node--call"><rect x="201" y="30" width="170" height="60" rx="8" /><text x="286" y="52">2 control plane</text><text x="286" y="72">API server first</text></g>
    <g class="node node--proc"><rect x="411" y="30" width="170" height="60" rx="8" /><text x="496" y="52">3 nodes</text><text x="496" y="72">drain, replace</text></g>
    <g class="node node--ok"><rect x="621" y="30" width="138" height="60" rx="8" /><text x="690" y="52">4 verify</text><text x="690" y="72">watch, test</text></g>
    <path class="edge" d="M161 60H201" marker-end="url(#sc-head)" />
    <path class="edge" d="M371 60H411" marker-end="url(#sc-head)" />
    <path class="edge" d="M581 60H621" marker-end="url(#sc-head)" />
    <text class="edge-label" x="380" y="130">nodes may lag the control plane within the skew limit, never lead it</text>
  </svg>
  <figcaption>One minor version at a time: control plane first, then nodes</figcaption>
</figure>

## Upgrade order

1. **Read first.** Release notes and the deprecation guide for each minor you cross. Find removed APIs your manifests, Helm charts and operators still use: the API server reports requests to deprecated APIs in a metric (`apiserver_requested_deprecated_apis`), and tools such as pluto and kubent scan manifests and clusters for them.
2. **Back up** etcd and your declarative configuration, and test a restore somewhere harmless.
3. **Control plane first**, one minor at a time. You cannot skip a minor version on the control plane. In an HA control plane, upgrade the API servers one at a time.
4. **Then the nodes**, within skew. Cordon, drain (respecting PodDisruptionBudgets), replace, uncordon; or better, roll **new** nodes from a newer image and delete the old ones, which is what managed pools and autoscalers do. This is the same node rotation as in [Updating]({{ site.baseurl }}{% link _ctr/06-02-updating.md %}).
5. **Add-ons and components**: CNI, CSI drivers, ingress controller, admission webhooks and policy engines, the metrics stack and the security agents. They have their own version matrices against Kubernetes. A webhook that fails closed and is broken by an API change can block every deploy.
6. **Verify** with your tests and the dashboards from the earlier modules, and re-run the audit and detection checks: does the audit log still arrive, does the agent still start?

> **Note:** an upgrade is also a security regression test. New versions turn on safer defaults and remove old features, and sometimes an object you relied on stops working. Test in a non-production cluster that mirrors production, and practise the upgrade often enough that it is boring.

## Managed clusters

A provider upgrades the **control plane** for you, on your trigger or on an auto-upgrade schedule, and publishes how long each version is supported. Some charge extra for versions beyond standard support. What stays yours:

- **Node pools.** Node images come with the OS, runtime and kubelet; patched images are published often, but nodes already running keep the old one until they are replaced. Set up automatic node image upgrades or a maximum node age, with surge capacity and PodDisruptionBudgets so the rollout is safe.
- **Add-ons** you installed yourself (ingress, policy engine, agents).
- **Your workloads' images** (see Part I [Scanning & patching]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %})).
- **Knowing the end-of-support date** for your version, and tracking it as a work item like any deadline.

## Hearing about vulnerabilities

| Source | What you get |
|---|---|
| The Kubernetes security announcements list (`kubernetes-security-announce`) | mail when the project publishes a security fix |
| The official CVE feed on kubernetes.io | a machine-readable list of Kubernetes CVEs: feed it to a dashboard or ticket bot |
| Release notes of each patch release | security fixes are labelled |
| Your distribution or cloud provider's bulletins | their fix schedule and affected node images |
| CNCF and vendor advisories for components such as the container runtime, the CNI, the ingress controller | everything outside the core repository |

Vulnerabilities in Kubernetes are reported privately to the project's security team, fixed, and announced with a patch release, the same life cycle as in [Vulnerability cycle]({{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %}). Decide in advance what your service levels are: for instance, a critical flaw reachable from the network is patched in days, others in the next regular cycle. Decide who reads the feed and who owns the action.

> **Key idea:** with about three releases a year and roughly 14 months of support, upgrading is routine work: read the notes, control plane first, then nodes within skew, add-ons after, and watch the CVE feed so a security fix is a patch, not a project.
