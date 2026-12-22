---
title: "First Task"
order: 2
level: cloud-native-cicd
summary: "Write a one-step Task, run it with tkn or with a TaskRun, and read the log."
topics: ["Task", "TaskRun", "steps", "tkn"]
takeaways:
  - "Steps run one after another in the same pod, so they share its volumes."
  - "`tkn task start hello --showlog` creates a TaskRun and streams the log."
  - "Create a TaskRun with `generateName` using `kubectl create`, not `apply`."
  - "Pass params through `env` and use `$WHO` in the script so a value cannot become shell code."
  - "In `v1` a step's `resources` is called `computeResources`."
---

## A Task is a list of steps

Every step is a container. The steps run **one after another in the same pod**, so they share the pod's volumes. Here is the smallest useful Task:

```yaml
apiVersion: tekton.dev/v1
kind: Task
metadata:
  name: hello
spec:
  params:
    - name: who
      type: string
      default: world
  steps:
    - name: greet
      image: alpine:3.22
      env:
        - name: WHO
          value: $(params.who)
      script: |
        #!/bin/sh
        echo "Hello, $WHO"
```

<figure class="flow" style="--w: 730px">
  <svg viewBox="-2 -2 730 150" role="img" aria-label="The Task hello is applied to the cluster. Starting it creates a TaskRun, and the TaskRun creates a pod with one container per step.">
    <defs><marker id="g0602-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H239" marker-end="url(#g0602-arrow)" />
    <path class="edge" d="M391 40H479" marker-end="url(#g0602-arrow)" />
    <text class="edge-label" x="190" y="30">start</text>
    <text class="edge-label" x="435" y="30">creates</text>
    <g class="node node--proc"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">Task hello</text></g>
    <g class="node node--proc"><rect x="241" y="20" width="150" height="40" rx="8" /><text x="316" y="40">TaskRun</text></g>
    <g class="node node--muted"><rect x="481" y="1" width="244" height="130" rx="10" /><text x="603" y="20">pod</text></g>
    <g class="node node--ok"><rect x="501" y="40" width="204" height="40" rx="8" /><text x="603" y="60">container: greet</text></g>
    <g class="node node--muted"><rect x="501" y="86" width="204" height="36" rx="8" /><text x="603" y="104">more steps...</text></g>
  </svg>
  <figcaption>A Task is only a definition; the TaskRun is what actually runs</figcaption>
</figure>

## Run it

```
$ kubectl apply -f hello-task.yaml
$ tkn task start hello --param who=Tekton --showlog
```

`tkn` creates a TaskRun for you and streams the log, prefixed with the step name. The same thing as a manifest:

```yaml
apiVersion: tekton.dev/v1
kind: TaskRun
metadata:
  generateName: hello-run-
spec:
  taskRef:
    name: hello
  params:
    - name: who
      value: Tekton
```

Create it with `kubectl create -f` (not `apply`, because of `generateName`). Then list and read runs:

```
$ tkn taskrun list
$ tkn taskrun logs --last -f
```

## Good habits

| Do | Why |
|---|---|
| Pass parameters through `env`, then use `$WHO` in the script | A value like `a; rm -rf /` cannot become shell code |
| Pin the image tag (or digest) | A floating tag changes your build without a commit |
| Prefer `script` for several lines, `command` and `args` for one | Both work; `script` is easier to read |

> **Note:** In `tekton.dev/v1` a step's `resources` field is called `computeResources`. If you copy an old Task and the apply fails on `resources`, rename it.

> **Key idea:** A Task is a reusable recipe of container steps; each execution is a separate TaskRun that you start by hand or from a Pipeline.
