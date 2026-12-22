---
title: "Why use it"
order: 2
level: introduction
summary: "What you gain from GitOps (audit, review, drift control, many clusters) and what you pay for it."
topics: ["drift", "audit", "benefits"]
takeaways:
  - "Every change is a reviewed commit, so `git log` is your audit trail and `git revert` is your rollback."
  - "Drift is any gap between Git and the cluster; the agent can undo it or only report it."
  - "People need write access to Git, not to the cluster API, so less access is handed out."
  - "The costs: every change needs a merge, secrets cannot sit in plain text, and repo write access equals cluster write access."
---

## What you gain

| Benefit | Why it follows from Git + an agent |
|---|---|
| **Familiar workflow** | developers already know branches, pull requests and reviews |
| **Audit trail** | `git log` answers who changed what, when, and (in the PR) why |
| **Safer changes** | review and CI checks run before anything reaches a cluster |
| **Fast rollback** | `git revert` is a rollback, and the agent applies it |
| **Drift correction** | manual edits are detected and undone, or at least reported |
| **Many clusters, one way** | ten clusters read the same repo layout, so they stay alike |
| **Less access** | people need write access to Git, not to the cluster API |
| **Disaster recovery** | a new cluster pointed at the repo rebuilds itself |

## Drift

**Drift** is any difference between what Git says and what the cluster runs. It comes from a hotfix at 3 a.m., a debugging session, or another tool writing to the same object.

<figure class="flow" style="--w: 763px">
  <svg viewBox="-2 -2 763 62" role="img" aria-label="Four steps in a row. Git says replicas 3. Someone edits the cluster by hand to 5. The agent sees the difference. The agent sets the cluster back to 3.">
    <defs><marker id="g0102-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M159 28H201" marker-end="url(#g0102-arrow)" />
    <path class="edge" d="M359 28H401" marker-end="url(#g0102-arrow)" />
    <path class="edge" d="M559 28H601" marker-end="url(#g0102-arrow)" />
    <g class="node node--proc"><rect x="1" y="1" width="158" height="54" rx="8" /><text x="80" y="28">Git: replicas 3</text></g>
    <g class="node node--call"><rect x="201" y="1" width="158" height="54" rx="8" /><text x="280" y="28">manual edit: 5</text></g>
    <g class="node node--proc"><rect x="401" y="1" width="158" height="54" rx="8" /><text x="480" y="28">agent sees diff</text></g>
    <g class="node node--ok"><rect x="601" y="1" width="158" height="54" rx="8" /><text x="680" y="28">cluster: 3 again</text></g>
  </svg>
  <figcaption>Drift is caught by comparing, not by trust</figcaption>
</figure>

What the agent does with drift is a setting. Argo CD marks the app **OutOfSync** and, with self-heal on, fixes it. Flux reverts it on the next reconcile unless you suspend the object. Both can also only report. See [automatic sync]({{ site.baseurl }}{% link _gitops/07-02-auto-sync.md %}).

## What it costs

| Cost | Mitigation |
|---|---|
| A real change needs a merge, even in an emergency | keep PRs small, add a fast path for hotfixes, still through Git |
| Secrets must not sit in plain text in Git | see [Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}) and [external stores]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}) |
| Write access to the repo is write access to the cluster | protect branches, require reviews, sign commits |
| Team habits must change | start with one non-critical app |

> **Note:** Git history shows what was *asked for*. Whether it actually worked is shown by the agent's status, so watch both.

> **Key idea:** GitOps turns every change into a reviewed, recorded commit and keeps clusters equal to Git by catching drift, in exchange for a merge step and strict repo protection.
