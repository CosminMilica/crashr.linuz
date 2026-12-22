---
title: "Install Tekton"
order: 1
level: cloud-native-cicd
summary: "Install Tekton Pipelines, Triggers, the Dashboard and the tkn CLI, and learn the five objects you will use."
topics: ["Tekton", "install", "Dashboard", "tkn"]
takeaways:
  - "A Task is a pod whose containers are the steps; a Pipeline orders Tasks; a TaskRun or PipelineRun is one execution."
  - "Tekton is modular: Pipelines, Triggers, Dashboard, `tkn` CLI and an Operator."
  - "Use `tekton.dev/v1` in every manifest; Triggers now needs `release.yaml` plus `interceptors.yaml`."
  - "`latest` is fine for a lab; pin a version in a real cluster, since release files create cluster-wide RBAC."
---

## What Tekton is

Tekton adds CI/CD objects to Kubernetes. A build is not a server job; it is a **pod** that the cluster schedules like any other. You describe the work in YAML and apply it, so the pipeline itself can live in Git.

<figure class="flow" style="--w: 656px">
  <svg viewBox="-2 -2 656 160" role="img" aria-label="A Task runs as a TaskRun, which becomes one pod. A Pipeline lists Tasks and runs as a PipelineRun, which creates one TaskRun per Task.">
    <defs><marker id="g0601-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30H259" marker-end="url(#g0601-arrow)" />
    <path class="edge" d="M431 30H539" marker-end="url(#g0601-arrow)" />
    <path class="edge" d="M151 130H259" marker-end="url(#g0601-arrow)" />
    <path class="edge" d="M346 110V52" marker-end="url(#g0601-arrow)" />
    <path class="edge" d="M76 110V52" marker-end="url(#g0601-arrow)" />
    <text class="edge-label" x="205" y="22">run</text>
    <text class="edge-label" x="485" y="22">is a</text>
    <text class="edge-label" x="205" y="122">run</text>
    <text class="edge-label" x="400" y="86">creates</text>
    <text class="edge-label" x="118" y="86">lists</text>
    <g class="node node--proc"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">Task</text></g>
    <g class="node node--proc"><rect x="261" y="10" width="170" height="40" rx="8" /><text x="346" y="30">TaskRun</text></g>
    <g class="node node--muted"><rect x="541" y="10" width="110" height="40" rx="8" /><text x="596" y="30">pod</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="150" height="40" rx="8" /><text x="76" y="130">Pipeline</text></g>
    <g class="node node--proc"><rect x="261" y="110" width="170" height="40" rx="8" /><text x="346" y="130">PipelineRun</text></g>
  </svg>
  <figcaption>Definitions on the left, executions in the middle; each step of a Task is a container in the pod</figcaption>
</figure>

| Object | Role |
|---|---|
| `Task` | Ordered **steps**; each step is a container |
| `Pipeline` | Tasks plus the order between them |
| `TaskRun`, `PipelineRun` | One execution, with its parameters, status and logs |
| `Trigger` objects | Start a run when an event arrives (see [Triggers]({{ site.baseurl }}{% link _gitops/06-08-triggers.md %})) |

## The components

Tekton is modular. Install only what you need:

| Component | Gives you |
|---|---|
| Pipelines | Task, Pipeline, TaskRun, PipelineRun |
| Triggers | EventListener, TriggerTemplate, TriggerBinding |
| Dashboard | Web UI for runs and logs |
| `tkn` CLI | Start runs and read logs from the terminal |
| Operator | Installs and upgrades all of the above for you |

## Install

Tekton Pipelines is on the 1.x line. The release files now live on `infra.tekton.dev` (the book used a Google storage bucket):

```
$ kubectl apply -f https://infra.tekton.dev/tekton-releases/pipeline/latest/release.yaml
$ kubectl apply -f https://infra.tekton.dev/tekton-releases/triggers/latest/release.yaml
$ kubectl apply -f https://infra.tekton.dev/tekton-releases/triggers/latest/interceptors.yaml
$ kubectl apply -f https://infra.tekton.dev/tekton-releases/dashboard/latest/release.yaml
$ kubectl get pods -n tekton-pipelines --watch
```

Triggers now ships its interceptors as a **second file**. Wait until every pod shows `1/1 Running`.

> **Note:** `latest` is fine for a lab. In a real cluster, pin a version (`.../pipeline/previous/<version>/release.yaml`) or use the Operator. A release file creates cluster-wide RBAC and webhooks, so read it first and see [CI and infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}) before you point it at anything important.

## Dashboard and CLI

The Dashboard is not exposed outside the cluster. Forward its port:

```
$ kubectl -n tekton-pipelines port-forward svc/tekton-dashboard 9097:9097
```

Then open `http://localhost:9097`. It shows live runs and logs, and can import resources from a Git repository.

Install `tkn` with your package manager (for example `brew install tektoncd-cli`), then check it:

```
$ tkn version
```

It prints the client version and the Pipelines, Triggers and Dashboard versions it finds in the cluster.

## What changed since the book

| Book (2022) | Now |
|---|---|
| Pipelines v0.37, `tekton.dev/v1beta1` | Pipelines 1.x, use **`tekton.dev/v1`** in every manifest of this section |
| One Triggers manifest | `release.yaml` plus `interceptors.yaml` |
| `ClusterTask`, PipelineResources | Deprecated and removed; see [Pipelines]({{ site.baseurl }}{% link _gitops/06-07-pipelines.md %}) |

> **Key idea:** Tekton turns CI into Kubernetes objects: a Task is a pod whose containers are the steps, a Pipeline orders Tasks, and a run object is one execution.
