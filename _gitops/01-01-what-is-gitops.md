---
title: "What it is"
order: 1
level: introduction
summary: "GitOps in one page: Git as the source of truth, the four OpenGitOps principles, and an agent that pulls and reconciles."
topics: ["GitOps", "OpenGitOps", "pull model"]
takeaways:
  - "GitOps means Git holds the desired state and an agent keeps the real system equal to it."
  - "Declarative, versioned and immutable, pulled automatically, continuously reconciled: those are the four principles."
  - "If a person or pipeline still runs `kubectl apply`, you have version control, not GitOps."
  - "Argo CD and Flux are the two graduated CNCF tools; both need plain YAML, Kustomize or Helm to render."
---

## The idea

GitOps is a way to run systems where **Git holds the description of what should run**, and software keeps the real system equal to that description. You do not log in and change things. You change a file, review it, merge it, and an agent does the rest.

Three habits make it work:

| Habit | In practice |
|---|---|
| Git is the single source of truth | the question "what is deployed?" is answered by reading a branch |
| Everything is code | manifests, Helm values, cluster add-ons, even the GitOps tool's own setup |
| Changes go through Git workflows | pull request, review, merge, revert |

## The four principles

The OpenGitOps working group (a CNCF project) wrote them down. Version 1.0 has four. Check [opengitops.dev](https://opengitops.dev) if a newer version exists.

| Principle | What it means for you | Example |
|---|---|---|
| **Declarative** | you describe the result, not the steps | a Deployment with `replicas: 3`, not a script that starts three pods |
| **Versioned and immutable** | history is kept and cannot be silently rewritten | protected `main`, signed commits, tags |
| **Pulled automatically** | an agent fetches the desired state itself | a controller in the cluster reads the repo |
| **Continuously reconciled** | the agent keeps comparing and correcting | a manual edit is undone in minutes |

The last two are what separate GitOps from "we keep YAML in Git". If a person or a pipeline still runs `kubectl apply`, you have version control, not GitOps.

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 124" role="img" aria-label="Three boxes in a row: a Git repository on the left, a GitOps agent in the middle, a cluster on the right. The agent pulls the desired state from Git, applies it to the cluster, and observes the cluster state back.">
    <defs><marker id="g0101-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M291 40H171" marker-end="url(#g0101-arrow)" />
    <path class="edge" d="M461 40H581" marker-end="url(#g0101-arrow)" />
    <path class="edge" d="M581 80H461" marker-end="url(#g0101-arrow)" />
    <text class="edge-label" x="231" y="28">pull</text>
    <text class="edge-label" x="521" y="28">apply</text>
    <text class="edge-label" x="521" y="104">observe</text>
    <g class="node node--proc"><rect x="1" y="1" width="170" height="118" rx="8" /><text x="86" y="60">Git repository</text></g>
    <g class="node node--ok"><rect x="291" y="1" width="170" height="118" rx="8" /><text x="376" y="60">GitOps agent</text></g>
    <g class="node node--proc"><rect x="581" y="1" width="170" height="118" rx="8" /><text x="666" y="60">cluster</text></g>
  </svg>
  <figcaption>The agent sits next to the cluster: it reads from Git and writes to the cluster</figcaption>
</figure>

## Where the tools fit

You can build the agent yourself, but nobody should. Two CNCF **graduated** projects do it:

| Tool | Shape | Start here |
|---|---|---|
| **Argo CD** | an `Application` object plus a web UI and CLI | [Argo CD first application]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %}) |
| **Flux** | a set of small controllers (the GitOps Toolkit), CLI first | [Flux architecture]({{ site.baseurl }}{% link _gitops/09-01-flux-architecture.md %}) |

They need something to render YAML: plain files, [Kustomize]({{ site.baseurl }}{% link _gitops/04-01-kustomize-basics.md %}) or [Helm]({{ site.baseurl }}{% link _gitops/05-01-charts.md %}).

> **Key idea:** GitOps means the desired state lives in Git, and an agent pulls it and keeps reconciling the system to match, so Git, not a person with a terminal, decides what runs.
