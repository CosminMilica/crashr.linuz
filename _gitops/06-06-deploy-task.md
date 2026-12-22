---
title: "Deploy Task"
order: 6
level: cloud-native-cicd
summary: "Run kubectl from a Task with a ServiceAccount that has only the permissions a deployment needs."
topics: ["kubectl", "RBAC", "ServiceAccount", "array params"]
takeaways:
  - "The deploy Task is just `kubectl` in a pod; the ServiceAccount's Role decides what it may do."
  - "An array param keeps arguments separate, so no shell parses them."
  - "Bind a narrow `Role` (a few verbs on deployments and services), not `*` on Secrets."
  - "`kubectl create` is imperative: a second run fails and Git shows nothing, so push the change to Git instead."
  - "Give each Task its own ServiceAccount, apart from the one that pushes images."
---

## A Task that runs kubectl

CI covered building. Now the CD half: a step that talks to the Kubernetes API. The pod authenticates with the token of its ServiceAccount, so the **Role** you bind decides what the pipeline may do.

<figure class="flow" style="--w: 654px">
  <svg viewBox="-2 -2 654 160" role="img" aria-label="A RoleBinding connects a Role to a ServiceAccount. The TaskRun runs as that ServiceAccount and creates a pod whose kubectl step calls the API server; the API server allows only what the Role grants.">
    <defs><marker id="g0606-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 30H153" marker-end="url(#g0606-arrow)" />
    <path class="edge" d="M391 30H459" marker-end="url(#g0606-arrow)" />
    <path class="edge" d="M556 110V52" marker-end="url(#g0606-arrow)" />
    <path class="edge" d="M459 130H391" marker-end="url(#g0606-arrow)" />
    <path class="edge" d="M221 130H153" marker-end="url(#g0606-arrow)" />
    <text class="edge-label" x="187" y="22">grants</text>
    <text class="edge-label" x="425" y="22">to</text>
    <text class="edge-label" x="598" y="86">runs as</text>
    <text class="edge-label" x="425" y="122">creates</text>
    <text class="edge-label" x="187" y="122">calls</text>
    <g class="node node--ok"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">Role</text></g>
    <g class="node node--proc"><rect x="221" y="10" width="170" height="40" rx="8" /><text x="306" y="30">RoleBinding</text></g>
    <g class="node node--proc"><rect x="461" y="10" width="190" height="40" rx="8" /><text x="556" y="30">ServiceAccount</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="150" height="40" rx="8" /><text x="76" y="130">API server</text></g>
    <g class="node node--proc"><rect x="221" y="110" width="170" height="40" rx="8" /><text x="306" y="130">pod: kubectl</text></g>
    <g class="node node--proc"><rect x="461" y="110" width="190" height="40" rx="8" /><text x="556" y="130">TaskRun</text></g>
  </svg>
  <figcaption>The API server checks the ServiceAccount's Role on every request</figcaption>
</figure>

## The Task

An **array** parameter keeps the arguments separate, so nothing is parsed by a shell:

```yaml
apiVersion: tekton.dev/v1
kind: Task
metadata:
  name: kubectl
spec:
  params:
    - name: args
      type: array
      description: Arguments for kubectl
  steps:
    - name: kubectl
      image: registry.k8s.io/kubectl:v1.34.0
      command: ["kubectl"]
      args: ["$(params.args[*])"]
```

Pick an image tag that matches your cluster's minor version, within one version of it. This image has no shell, which is a feature.

## Least-privilege RBAC

The book gave the account `*` on Secrets. A deploy Task rarely needs that:

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: deployer
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: deployer
rules:
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "watch", "create", "patch", "update"]
  - apiGroups: [""]
    resources: ["services"]
    verbs: ["get", "list", "create", "patch", "update"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: deployer
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: deployer
subjects:
  - kind: ServiceAccount
    name: deployer
```

A `Role` works in one namespace only. More on the objects in [RBAC objects]({{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %}).

## Run it

```yaml
apiVersion: tekton.dev/v1
kind: TaskRun
metadata:
  generateName: deploy-run-
spec:
  serviceAccountName: deployer
  taskRef:
    name: kubectl
  params:
    - name: args
      value:
        - create
        - deployment
        - hello-app
        - --image=registry.example.com/acme/hello-app:1.0.0
```

```
$ kubectl create -f deploy-taskrun.yaml
$ tkn taskrun logs --last -f
$ kubectl get deploy hello-app
```

## The catch

`kubectl create` is imperative: a second run fails with "already exists", and nobody can see in Git what is deployed. That is the gap GitOps closes. Later modules change this Task's job from "deploy" to "write the new image into a Git repository" ([Kustomize push]({{ site.baseurl }}{% link _gitops/06-09-kustomize-push.md %})) and let [Argo CD]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %}) or Flux apply it.

> **Note:** A CI pipeline that holds cluster credentials is a high-value target. If a build step is compromised, it can use the same account as the deploy step. Give each Task its own ServiceAccount (next module) and do not reuse the one that can push images.

> **Key idea:** The deploy Task is just kubectl in a pod; its power comes from the ServiceAccount, so bind a narrow Role and prefer pushing the change to Git instead.
